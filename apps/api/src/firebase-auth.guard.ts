import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export type VigilOwnerClaims = {
  uid: string;
  email: string;
  name?: string;
};

type AuthenticatedRequest = Request & { user?: VigilOwnerClaims };

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const match = typeof authorization === 'string' ? /^Bearer ([^\s]+)$/.exec(authorization) : null;
    if (!match) throw new UnauthorizedException('A Firebase owner access token is required');

    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
    if (!projectId || !clientEmail || !privateKey) {
      throw new ServiceUnavailableException('Owner authentication is not configured');
    }

    try {
      const app = getApps()[0] ?? initializeApp({
        credential: cert({ projectId, clientEmail, privateKey }),
        projectId,
      });
      const decoded = await getAuth(app).verifyIdToken(match[1], true);
      if (!decoded.uid || !decoded.email || decoded.email_verified !== true) {
        throw new UnauthorizedException('A verified owner account is required');
      }
      // Require a Firebase MFA sign-in claim unless an explicit local-only override is set.
      if (process.env.REQUIRE_OWNER_MFA !== 'false' && !decoded.firebase?.sign_in_second_factor) {
        throw new UnauthorizedException('Multi-factor authentication is required for owner access');
      }
      request.user = {
        uid: decoded.uid,
        email: decoded.email.toLowerCase(),
        name: typeof decoded.name === 'string' ? decoded.name : undefined,
      };
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('Owner access token is invalid or expired');
    }
  }
}
