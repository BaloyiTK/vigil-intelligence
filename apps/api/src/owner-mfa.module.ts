import { Module } from '@nestjs/common';
import { OwnerMfaController } from './owner-mfa.controller';
import { OwnerMfaService } from './owner-mfa.service';
import { PrismaService } from './prisma.service';

@Module({
  controllers: [OwnerMfaController],
  providers: [OwnerMfaService, PrismaService],
})
export class OwnerMfaModule {}
