import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { DecodedIdToken } from 'firebase-admin/auth';
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { PrismaService } from './prisma.service';
import { getFirebaseAdminAuth } from './firebase-admin';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;
const CODE_LENGTH = 6;
const PENDING_MINUTES = 10;
const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
const SETUP_AUTH_MAX_AGE_SECONDS = 5 * 60;
const LOGIN_AUTH_MAX_AGE_SECONDS = 15 * 60;

type OwnerToken = DecodedIdToken & { vigil_mfa?: unknown };

@Injectable()
export class OwnerMfaService {
  constructor(private readonly prisma: PrismaService) {}

  async beginSetup(idToken: string): Promise<{ secret: string; otpauthUrl: string; expiresAt: string }> {
    const decoded = await this.verifyBaseToken(idToken);
    this.requireRecentAuth(decoded, SETUP_AUTH_MAX_AGE_SECONDS);
    const email = this.verifiedEmail(decoded);
    const existing = await this.prisma.ownerMfaCredential.findUnique({
      where: { firebaseUid: decoded.uid },
      select: { status: true },
    });
    if (existing?.status === 'ENABLED') {
      throw new ConflictException('Owner MFA is already enabled. Contact an administrator to reset it.');
    }

    const secret = encodeBase32(randomBytes(20));
    const expiresAt = new Date(Date.now() + PENDING_MINUTES * 60_000);
    await this.prisma.ownerMfaCredential.upsert({
      where: { firebaseUid: decoded.uid },
      create: {
        firebaseUid: decoded.uid,
        encryptedSecret: encryptSecret(secret),
        status: 'PENDING',
        pendingExpiresAt: expiresAt,
        failedAttempts: 0,
        lockedUntil: null,
        lastAcceptedStep: -1n,
      },
      update: {
        encryptedSecret: encryptSecret(secret),
        status: 'PENDING',
        pendingExpiresAt: expiresAt,
        failedAttempts: 0,
        lockedUntil: null,
        lastAcceptedStep: -1n,
      },
    });

    const label = encodeURIComponent('VIGIL Intelligence:' + email);
    const issuer = encodeURIComponent('VIGIL Intelligence');
    const otpauthUrl = 'otpauth://totp/' + label + '?secret=' + secret
      + '&issuer=' + issuer + '&algorithm=SHA1&digits=6&period=30';
    return { secret, otpauthUrl, expiresAt: expiresAt.toISOString() };
  }

  async confirmSetup(idToken: string, code: string): Promise<{ firebaseCustomToken: string }> {
    const decoded = await this.verifyBaseToken(idToken);
    this.requireRecentAuth(decoded, SETUP_AUTH_MAX_AGE_SECONDS);
    this.verifiedEmail(decoded);
    const now = new Date();
    const credential = await this.prisma.ownerMfaCredential.findUnique({
      where: { firebaseUid: decoded.uid },
    });
    if (!credential || credential.status !== 'PENDING' || !credential.pendingExpiresAt
      || credential.pendingExpiresAt <= now) {
      throw new ConflictException('MFA setup expired. Start setup again.');
    }
    this.assertNotLocked(credential.lockedUntil, now);
    const secret = decryptSecret(credential.encryptedSecret);
    const matchedStep = verifyTotp(secret, code, now);
    if (matchedStep === null) {
      await this.recordFailure(decoded.uid);
      throw new UnauthorizedException('The one-time code is invalid or expired');
    }

    const activated = await this.prisma.ownerMfaCredential.updateMany({
      where: {
        firebaseUid: decoded.uid,
        status: 'PENDING',
        pendingExpiresAt: { gt: now },
        lastAcceptedStep: { lt: BigInt(matchedStep) },
      },
      data: {
        status: 'ENABLED',
        pendingExpiresAt: null,
        lastAcceptedStep: BigInt(matchedStep),
        failedAttempts: 0,
        lockedUntil: null,
      },
    });
    if (activated.count !== 1) {
      throw new ConflictException('MFA setup changed or expired. Start setup again.');
    }
    return { firebaseCustomToken: await this.issueMfaToken(decoded.uid) };
  }

  async completeChallenge(idToken: string, code: string): Promise<{ firebaseCustomToken: string }> {
    const decoded = await this.verifyBaseToken(idToken);
    this.requireRecentAuth(decoded, LOGIN_AUTH_MAX_AGE_SECONDS);
    const email = this.verifiedEmail(decoded);
    await this.assertOwnerActive(decoded.uid, email);

    const now = new Date();
    const credential = await this.prisma.ownerMfaCredential.findUnique({
      where: { firebaseUid: decoded.uid },
    });
    if (!credential || credential.status !== 'ENABLED') {
      throw new ConflictException('Owner MFA setup is required before privileged access');
    }
    this.assertNotLocked(credential.lockedUntil, now);
    const secret = decryptSecret(credential.encryptedSecret);
    const matchedStep = verifyTotp(secret, code, now);
    if (matchedStep === null) {
      await this.recordFailure(decoded.uid);
      throw new UnauthorizedException('The one-time code is invalid or expired');
    }

    const consumed = await this.prisma.ownerMfaCredential.updateMany({
      where: {
        firebaseUid: decoded.uid,
        status: 'ENABLED',
        lastAcceptedStep: { lt: BigInt(matchedStep) },
        OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }],
      },
      data: {
        lastAcceptedStep: BigInt(matchedStep),
        failedAttempts: 0,
        lockedUntil: null,
      },
    });
    if (consumed.count !== 1) {
      throw new UnauthorizedException('The one-time code is invalid, expired, or already used');
    }
    return { firebaseCustomToken: await this.issueMfaToken(decoded.uid) };
  }

  private async verifyBaseToken(idToken: string): Promise<OwnerToken> {
    try {
      const decoded = await getFirebaseAdminAuth().verifyIdToken(idToken, true);
      if (!decoded.uid) throw new UnauthorizedException('A valid Firebase owner token is required');
      return decoded as OwnerToken;
    } catch (error) {
      if (error instanceof UnauthorizedException || error instanceof ServiceUnavailableException) throw error;
      throw new UnauthorizedException('Firebase owner credentials are invalid or expired');
    }
  }

  private verifiedEmail(decoded: OwnerToken): string {
    if (!decoded.email || decoded.email_verified !== true) {
      throw new UnauthorizedException('A verified owner email account is required');
    }
    return decoded.email.toLowerCase();
  }

  private requireRecentAuth(decoded: OwnerToken, maxAgeSeconds: number): void {
    const now = Math.floor(Date.now() / 1000);
    if (!Number.isInteger(decoded.auth_time) || decoded.auth_time > now + 30
      || now - decoded.auth_time > maxAgeSeconds) {
      throw new UnauthorizedException('Sign in again before changing or using owner MFA');
    }
  }

  private async assertOwnerActive(firebaseUid: string, email: string): Promise<void> {
    const ownerByUid = await this.prisma.user.findUnique({
      where: { firebaseUid },
      select: { status: true },
    });
    const ownerByEmail = await this.prisma.user.findUnique({
      where: { email },
      select: { firebaseUid: true, status: true },
    });
    if (ownerByUid && ownerByUid.status !== 'ACTIVE') {
      throw new UnauthorizedException('This owner account is not active');
    }
    if (ownerByEmail && ownerByEmail.firebaseUid && ownerByEmail.firebaseUid !== firebaseUid) {
      throw new UnauthorizedException('This verified email is linked to a different owner identity');
    }
    if (ownerByEmail && ownerByEmail.status !== 'ACTIVE') {
      throw new UnauthorizedException('This owner account is not active');
    }
  }

  private assertNotLocked(lockedUntil: Date | null, now: Date): void {
    if (lockedUntil && lockedUntil > now) {
      throw new UnauthorizedException('Owner MFA is temporarily locked after repeated invalid codes');
    }
  }

  private async recordFailure(firebaseUid: string): Promise<void> {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const current = await tx.ownerMfaCredential.findUnique({
        where: { firebaseUid },
        select: { failedAttempts: true, lockedUntil: true },
      });
      if (!current || (current.lockedUntil && current.lockedUntil > now)) return;
      if (current.lockedUntil && current.lockedUntil <= now) {
        await tx.ownerMfaCredential.update({
          where: { firebaseUid },
          data: { failedAttempts: 0, lockedUntil: null },
        });
      }
      const updated = await tx.ownerMfaCredential.update({
        where: { firebaseUid },
        data: { failedAttempts: { increment: 1 } },
        select: { failedAttempts: true },
      });
      if (updated.failedAttempts >= MAX_FAILURES) {
        await tx.ownerMfaCredential.update({
          where: { firebaseUid },
          data: { lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000) },
        });
      }
    });
  }

  private async issueMfaToken(firebaseUid: string): Promise<string> {
    try {
      return await getFirebaseAdminAuth().createCustomToken(firebaseUid, { vigil_mfa: true });
    } catch {
      throw new ServiceUnavailableException('Unable to create the verified owner session');
    }
  }
}

function encryptionKey(): Buffer {
  const configured = process.env.OWNER_MFA_ENCRYPTION_KEY;
  const key = configured ? Buffer.from(configured, 'base64') : Buffer.alloc(0);
  if (key.length !== 32 || key.toString('base64') !== configured) {
    throw new ServiceUnavailableException('Owner MFA encryption is not configured');
  }
  return key;
}

function encryptSecret(secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((value) => value.toString('base64url')).join('.');
}

function decryptSecret(value: string): string {
  try {
    const parts = value.split('.');
    if (parts.length !== 3) throw new Error('invalid ciphertext');
    const [iv, tag, ciphertext] = parts.map((part) => Buffer.from(part, 'base64url'));
    if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) throw new Error('invalid ciphertext');
    const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch (error) {
    if (error instanceof ServiceUnavailableException) throw error;
    throw new ServiceUnavailableException('Stored owner MFA data cannot be decrypted');
  }
}

function encodeBase32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32[(value << (5 - bits)) & 31];
  return output;
}

function decodeBase32(secret: string): Buffer {
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const character of secret.replace(/=+$/g, '').toUpperCase()) {
    const digit = BASE32.indexOf(character);
    if (digit < 0) throw new BadRequestException('Stored owner MFA secret is invalid');
    value = (value << 5) | digit;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

function totp(secret: string, counter: number): string {
  const counterBytes = Buffer.alloc(8);
  counterBytes.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac('sha1', decodeBase32(secret)).update(counterBytes).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = ((digest[offset] & 0x7f) << 24)
    | ((digest[offset + 1] & 0xff) << 16)
    | ((digest[offset + 2] & 0xff) << 8)
    | (digest[offset + 3] & 0xff);
  return String(binary % (10 ** CODE_LENGTH)).padStart(CODE_LENGTH, '0');
}

function verifyTotp(secret: string, code: string, now: Date): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const currentStep = Math.floor(now.getTime() / 1000 / STEP_SECONDS);
  const supplied = Buffer.from(code, 'ascii');
  for (const step of [currentStep - 1, currentStep, currentStep + 1]) {
    if (step < 0) continue;
    const expected = Buffer.from(totp(secret, step), 'ascii');
    if (timingSafeEqual(supplied, expected)) return step;
  }
  return null;
}
