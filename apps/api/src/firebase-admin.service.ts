import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export type FirebaseDiagnosticStatus =
  | { status: 'not_configured' }
  | { status: 'checking' }
  | { status: 'connected'; projectId: string; checkedAt: string }
  | { status: 'error'; code: string; checkedAt: string };

@Injectable()
export class FirebaseAdminService implements OnModuleInit {
  private readonly logger = new Logger(FirebaseAdminService.name);
  private diagnostic: FirebaseDiagnosticStatus = { status: 'checking' };

  async onModuleInit(): Promise<void> {
    await this.runDiagnostic();
  }

  getDiagnosticStatus(): FirebaseDiagnosticStatus {
    return this.diagnostic;
  }

  private async runDiagnostic(): Promise<void> {
    const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

    if (!projectId || !clientEmail || !privateKey) {
      this.diagnostic = { status: 'not_configured' };
      this.logger.warn('Firebase Admin diagnostic: required credentials are not configured.');
      return;
    }

    try {
      const app: App = getApps().find((candidate) => candidate.name === 'vigil-admin')
        ?? initializeApp(
          {
            credential: cert({ projectId, clientEmail, privateKey }),
            projectId,
          },
          'vigil-admin',
        );

      // A real Firebase Authentication API call verifies the service-account credentials
      // and the project's Firebase Authentication access. The returned user data is discarded.
      await getAuth(app).listUsers(1);

      this.diagnostic = {
        status: 'connected',
        projectId,
        checkedAt: new Date().toISOString(),
      };
      this.logger.log('Firebase Admin diagnostic: Authentication API connection verified.');
    } catch (error) {
      const rawCode = typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : 'unknown';
      const code = rawCode.replace(/[^a-zA-Z0-9_/-]/g, '').slice(0, 80) || 'unknown';
      this.diagnostic = { status: 'error', code, checkedAt: new Date().toISOString() };
      this.logger.error(`Firebase Admin diagnostic failed (code: ${code}). Check service-account configuration and Firebase Auth permissions.`);
    }
  }
}
