import {
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { Request } from 'express';
import { DeviceStatus } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { FirebaseAuthGuard, VigilOwnerClaims } from './firebase-auth.guard';

type AuthenticatedRequest = Request & { user: VigilOwnerClaims };

@Controller('devices')
@UseGuards(FirebaseAuthGuard)
export class OwnerDevicesController {
  constructor(private readonly prisma: PrismaService) {}

  private async ownerIdFor(claims: VigilOwnerClaims): Promise<string> {
    const owner = await this.prisma.user.findUnique({
      where: { firebaseUid: claims.uid },
      select: { id: true, status: true },
    });
    if (!owner || owner.status !== 'ACTIVE') {
      throw new HttpException('Active owner account not found', HttpStatus.FORBIDDEN);
    }
    return owner.id;
  }

  @Get()
  async list(@Req() request: AuthenticatedRequest) {
    const ownerId = await this.ownerIdFor(request.user);
    const devices = await this.prisma.device.findMany({
      where: { ownerId },
      orderBy: [{ createdAt: 'desc' }],
      select: {
        id: true,
        platform: true,
        status: true,
        displayName: true,
        enrollmentAt: true,
        lastSeenAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return { devices };
  }

  @Delete(':deviceId')
  async revoke(@Req() request: AuthenticatedRequest, @Param('deviceId') deviceId: string) {
    const ownerId = await this.ownerIdFor(request.user);
    const result = await this.prisma.$transaction(async (tx) => {
      const changed = await tx.device.updateMany({
        where: {
          id: deviceId,
          ownerId,
          status: { not: DeviceStatus.REVOKED },
        },
        data: {
          status: DeviceStatus.REVOKED,
          deviceKeyHash: null,
        },
      });
      if (changed.count !== 1) throw new NotFoundException('Device not found or already revoked');
      await tx.auditLog.create({
        data: {
          actorId: ownerId,
          action: 'DEVICE_REVOKED',
          resourceType: 'DEVICE',
          resourceId: deviceId,
          metadata: { reason: 'OWNER_REQUEST' },
        },
      });
      return { deviceId, status: DeviceStatus.REVOKED };
    });
    return result;
  }

  @Post(':deviceId/rotate-token')
  async rotateToken(@Req() request: AuthenticatedRequest, @Param('deviceId') deviceId: string) {
    const ownerId = await this.ownerIdFor(request.user);
    const deviceToken = randomBytes(32).toString('base64url');
    const deviceKeyHash = createHash('sha256').update(deviceToken, 'utf8').digest('hex');

    const result = await this.prisma.$transaction(async (tx) => {
      const changed = await tx.device.updateMany({
        where: { id: deviceId, ownerId, status: DeviceStatus.ACTIVE },
        data: { deviceKeyHash },
      });
      if (changed.count !== 1) throw new NotFoundException('Active device not found');
      await tx.auditLog.create({
        data: {
          actorId: ownerId,
          action: 'DEVICE_TOKEN_ROTATED',
          resourceType: 'DEVICE',
          resourceId: deviceId,
          metadata: { credentialReturnedOnce: true },
        },
      });
      return { deviceId };
    });

    // The previous credential is invalid as soon as this transaction commits.
    // Return the replacement exactly once; never persist the raw token.
    return { ...result, deviceToken };
  }
}
