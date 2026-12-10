import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DevicesModule } from './devices.module';
import { FirebaseAdminService } from './firebase-admin.service';
import { HealthController } from './health.controller';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), DevicesModule],
  controllers: [HealthController],
  providers: [FirebaseAdminService],
})
export class AppModule {}
