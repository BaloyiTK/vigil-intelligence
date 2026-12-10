import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
  ConflictException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { Request } from 'express';
import { DevicePlatform, LocationSource } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { FirebaseAuthGuard, VigilOwnerClaims } from './firebase-auth.guard';

type AuthenticatedRequest = Request & { user: VigilOwnerClaims };
type LocationPayload = {
  eventId?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  accuracyMeters?: unknown;
  altitudeMeters?: unknown;
  speedMps?: unknown;
  headingDegrees?: unknown;
  source?: unknown;
  capturedAt?: unknown;
};
type EnrollmentPayload = { platform?: unknown; displayName?: unknown };

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const isOptionalNumber = (value: unknown): value is number | undefined =>
  value === undefined || isFiniteNumber(value);

@Controller('devices')
export class DevicesController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('enroll')
  @UseGuards(FirebaseAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async enroll(@Req() request: AuthenticatedRequest, @Body() body: EnrollmentPayload) {
    const platform = body.platform;
    const displayName = body.displayName;
    if (
      (platform !== DevicePlatform.ANDROID && platform !== DevicePlatform.IOS) ||
      typeof displayName !== 'string' ||
      displayName.trim().length < 2 ||
      displayName.trim().length > 80
    ) {
      throw new HttpException('A supported platform and device name are required', HttpStatus.BAD_REQUEST);
    }

    const claims = request.user;
    // Bind identity by immutable Firebase UID first. Never let an email match
    // silently transfer an account that is already linked to another UID.
    let owner = await this.prisma.user.findUnique({ where: { firebaseUid: claims.uid } });
    if (owner) {
      if (owner.status !== 'ACTIVE') {
        throw new HttpException('This owner account is not active', HttpStatus.FORBIDDEN);
      }
      if (owner.email !== claims.email) {
        const emailOwner = await this.prisma.user.findUnique({ where: { email: claims.email } });
        if (emailOwner && emailOwner.id !== owner.id) {
          throw new ConflictException('This verified email is already linked to another owner account');
        }
        owner = await this.prisma.user.update({
          where: { id: owner.id },
          data: { email: claims.email, displayName: claims.name || owner.displayName },
        });
      }
    } else {
      const emailOwner = await this.prisma.user.findUnique({ where: { email: claims.email } });
      if (emailOwner) {
        if (emailOwner.firebaseUid && emailOwner.firebaseUid !== claims.uid) {
          throw new ConflictException('This owner account is already linked to a different sign-in identity');
        }
        if (emailOwner.status !== 'ACTIVE') {
          throw new HttpException('This owner account is not active', HttpStatus.FORBIDDEN);
        }
        // A verified Firebase email may claim an unlinked legacy owner record.
        owner = await this.prisma.user.update({
          where: { id: emailOwner.id },
          data: { firebaseUid: claims.uid, displayName: claims.name || emailOwner.displayName },
        });
      } else {
        owner = await this.prisma.user.create({
          data: {
            firebaseUid: claims.uid,
            email: claims.email,
            displayName: claims.name || claims.email.split('@')[0],
          },
        });
      }
    }

    const deviceToken = randomBytes(32).toString('base64url');
    const deviceKeyHash = createHash('sha256').update(deviceToken, 'utf8').digest('hex');
    const device = await this.prisma.$transaction(async (tx) => {
      const created = await tx.device.create({
        data: {
          ownerId: owner.id,
          platform,
          displayName: displayName.trim(),
          status: 'ACTIVE',
          deviceKeyHash,
          enrollmentAt: new Date(),
        },
        select: { id: true, platform: true, displayName: true, status: true, enrollmentAt: true },
      });
      await tx.auditLog.create({
        data: {
          actorId: owner.id,
          action: 'DEVICE_ENROLLED',
          resourceType: 'DEVICE',
          resourceId: created.id,
          metadata: { platform, displayName: displayName.trim() },
        },
      });
      return created;
    });

    // The raw credential is returned once. Only its SHA-256 hash is persisted.
    return { device, deviceToken };
  }

  @Post(':deviceId/location')
  @HttpCode(HttpStatus.ACCEPTED)
  async ingestLocation(
    @Param('deviceId') deviceId: string,
    @Headers('x-vigil-device-token') deviceToken: string | undefined,
    @Body() body: LocationPayload,
  ) {
    if (!deviceToken || deviceToken.length < 32 || deviceToken.length > 512) {
      throw new HttpException('Device authentication required', HttpStatus.UNAUTHORIZED);
    }

    const tokenHash = createHash('sha256').update(deviceToken, 'utf8').digest('hex');
    const device = await this.prisma.device.findFirst({
      where: { id: deviceId, status: 'ACTIVE', deviceKeyHash: tokenHash },
      select: { id: true },
    });
    if (!device) throw new HttpException('Device authentication failed', HttpStatus.UNAUTHORIZED);

    const { eventId, latitude, longitude, accuracyMeters, altitudeMeters, speedMps, headingDegrees, source, capturedAt } = body;
    if (
      typeof eventId !== 'string' || eventId.length < 8 || eventId.length > 128 ||
      !isFiniteNumber(latitude) || latitude < -90 || latitude > 90 ||
      !isFiniteNumber(longitude) || longitude < -180 || longitude > 180 ||
      !isOptionalNumber(accuracyMeters) || !isOptionalNumber(altitudeMeters) ||
      !isOptionalNumber(speedMps) || !isOptionalNumber(headingDegrees) ||
      (accuracyMeters !== undefined && (accuracyMeters < 0 || accuracyMeters > 10000)) ||
      (speedMps !== undefined && speedMps < 0) ||
      (headingDegrees !== undefined && (headingDegrees < 0 || headingDegrees >= 360)) ||
      typeof capturedAt !== 'string' || !Number.isFinite(Date.parse(capturedAt)) ||
      Date.parse(capturedAt) > Date.now() + 5 * 60 * 1000 ||
      !Object.values(LocationSource).includes(source as LocationSource)
    ) {
      throw new HttpException('Invalid location event', HttpStatus.BAD_REQUEST);
    }

    const existing = await this.prisma.locationEvent.findUnique({ where: { eventId } });
    if (existing) {
      if (existing.deviceId !== device.id) throw new HttpException('Event identifier conflict', HttpStatus.CONFLICT);
      return { accepted: true, duplicate: true, eventId };
    }

    await this.prisma.$transaction([
      this.prisma.locationEvent.create({
        data: {
          deviceId: device.id, eventId, latitude, longitude, accuracyMeters,
          altitudeMeters, speedMps, headingDegrees, source: source as LocationSource,
          capturedAt: new Date(capturedAt),
        },
      }),
      this.prisma.device.update({ where: { id: device.id }, data: { lastSeenAt: new Date() } }),
    ]);
    return { accepted: true, duplicate: false, eventId };
  }
}
