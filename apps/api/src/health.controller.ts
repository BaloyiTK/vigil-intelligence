import { Controller, Get } from '@nestjs/common';
import { FirebaseAdminService } from './firebase-admin.service';

@Controller('health')
export class HealthController {
  constructor(private readonly firebaseAdmin: FirebaseAdminService) {}

  @Get()
  getHealth(): {
    status: 'ok';
    service: 'vigil-api';
    timestamp: string;
    dependencies: { firebaseAuth: ReturnType<FirebaseAdminService['getDiagnosticStatus']> };
  } {
    return {
      status: 'ok',
      service: 'vigil-api',
      timestamp: new Date().toISOString(),
      dependencies: {
        firebaseAuth: this.firebaseAdmin.getDiagnosticStatus(),
      },
    };
  }
}
