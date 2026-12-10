import {
  Controller,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Body,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import { LocationSource } from '@prisma/client';
import { PrismaService } from './prisma.service';

type LocationPayload = {
  eventId?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  accuracyMeters?: unknown;
  altitudeMeters?: unknown;
  speedMps?: unknown;
  headingDegrees?: unknown;
  source?: unknown;
  capturedAt?: unknown;
};

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isOptionalNumber = (value: unknown): value is number | undefined =>
  value === undefined || isFiniteNumber(value);

@Controller('devices')
export class DevicesController {
  constructor(private readonly prisma: PrismaService) {}

  @Post(':deviceId/location')
  @HttpCode(HttpStatus.ACCEPTED)
  async ingestLocation(
    @Param('deviceId') deviceId: string,
    @Headers('x-vigil-device-token') deviceToken: string | undefined,
    @Body() body: LocationPayload,
  ) {
    if (!deviceToken || deviceToken.length < 32 || deviceToken.length > 512) {
      throw new HttpException('Device authentication required', HttpStatus.UNAUTHORIZED);
    }

    const tokenHash = createHash('sha256').update(deviceToken, 'utf8').digest('hex');
    const device = await this.prisma.device.findFirst({
      where: { id: deviceId, status: 'ACTIVE', deviceKeyHash: tokenHash },
      select: { id: true },
    });

    if (!device) {
      throw new HttpException('Device authentication failed', HttpStatus.UNAUTHORIZED);
    }

    const { eventId, latitude, longitude, accuracyMeters, altitudeMeters, speedMps, headingDegrees, source, capturedAt } = body;
    if (
      typeof eventId !== 'string' ||
      eventId.length < 8 ||
      eventId.length > 128 ||
      !isFiniteNumber(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !isFiniteNumber(longitude) ||
      longitude < -180 ||
      longitude > 180 ||
      !isOptionalNumber(accuracyMeters) ||
      !isOptionalNumber(altitudeMeters) ||
      !isOptionalNumber(speedMps) ||
      !isOptionalNumber(headingDegrees) ||
      (accuracyMeters !== undefined && (accuracyMeters < 0 || accuracyMeters > 10000)) ||
      (speedMps !== undefined && speedMps < 0) ||
      (headingDegrees !== undefined && (headingDegrees < 0 || headingDegrees >= 360)) ||
      typeof capturedAt !== 'string' ||
      !Number.isFinite(Date.parse(capturedAt)) ||
      Date.parse(capturedAt) > Date.now() + 5 * 60 * 1000 ||
      !Object.values(LocationSource).includes(source as LocationSource)
    ) {
      throw new HttpException('Invalid location event', HttpStatus.BAD_REQUEST);
    }

    const existing = await this.prisma.locationEvent.findUnique({ where: { eventId } });
    if (existing) {
      if (existing.deviceId !== device.id) {
        throw new HttpException('Event identifier conflict', HttpStatus.CONFLICT);
      }
      return { accepted: true, duplicate: true, eventId };
    }

    await this.prisma.$transaction([
      this.prisma.locationEvent.create({
        data: {
          deviceId: device.id,
          eventId,
          latitude,
          longitude,
          accuracyMeters,
          altitudeMeters,
          speedMps,
          headingDegrees,
          source: source as LocationSource,
          capturedAt: new Date(capturedAt),
        },
      }),
      this.prisma.device.update({
        where: { id: device.id },
        data: { lastSeenAt: new Date() },
      }),
    ]);

    return { accepted: true, duplicate: false, eventId };
  }
}
