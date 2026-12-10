import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { getFirebaseAdminAuth } from './firebase-admin';

export type VigilOwnerClaims = {
  uid: string;
  email: string;
  name?: string;
};

type AuthenticatedRequest = Request & { user?: VigilOwnerClaims };
type MfaTokenClaims = { vigil_mfa?: unknown };

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const match = typeof authorization === 'string' ? /^Bearer ([^\s]+)$/.exec(authorization) : null;
    if (!match) throw new UnauthorizedException('A Firebase owner access token is required');

    const auth = getFirebaseAdminAuth();
    try {
      const decoded = await auth.verifyIdToken(match[1], true);
      if (!decoded.uid || !decoded.email || decoded.email_verified !== true) {
        throw new UnauthorizedException('A verified owner account is required');
      }
      const hasFirebaseMfa = Boolean(decoded.firebase?.sign_in_second_factor);
      const hasVigilMfa = (decoded as typeof decoded & MfaTokenClaims).vigil_mfa === true;
      if (process.env.REQUIRE_OWNER_MFA !== 'false' && !hasFirebaseMfa && !hasVigilMfa) {
        throw new UnauthorizedException('Multi-factor authentication is required for owner access');
      }
      request.user = {
        uid: decoded.uid,
        email: decoded.email.toLowerCase(),
        name: typeof decoded.name === 'string' ? decoded.name : undefined,
      };
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException || error instanceof ServiceUnavailableException) throw error;
      throw new UnauthorizedException('Owner access token is invalid or expired');
    }
  }
}
