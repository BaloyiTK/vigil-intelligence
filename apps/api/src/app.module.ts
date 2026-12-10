import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DevicesModule } from './devices.module';
import { HealthController } from './health.controller';
import { OwnerMfaModule } from './owner-mfa.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), DevicesModule, OwnerMfaModule],
  controllers: [HealthController],
})
export class AppModule {}
