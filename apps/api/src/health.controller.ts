import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  getHealth(): { status: 'ok'; service: 'vigil-api'; timestamp: string } {
    return {
      status: 'ok',
      service: 'vigil-api',
      timestamp: new Date().toISOString(),
    };
  }
}
