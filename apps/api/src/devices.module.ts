import { Module } from '@nestjs/common';
import { DevicesController } from './devices.controller';
import { FirebaseAuthGuard } from './firebase-auth.guard';
import { PrismaService } from './prisma.service';

@Module({
  controllers: [DevicesController],
  providers: [PrismaService, FirebaseAuthGuard],
})
export class DevicesModule {}
