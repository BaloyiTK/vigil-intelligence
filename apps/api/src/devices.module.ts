import { Module } from '@nestjs/common';
import { DevicesController } from './devices.controller';
import { OwnerDevicesController } from './owner-devices.controller';
import { FirebaseAuthGuard } from './firebase-auth.guard';
import { PrismaService } from './prisma.service';

@Module({
  controllers: [DevicesController, OwnerDevicesController],
  providers: [PrismaService, FirebaseAuthGuard],
})
export class DevicesModule {}
