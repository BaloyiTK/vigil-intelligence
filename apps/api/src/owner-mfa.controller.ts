import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { OwnerMfaService } from './owner-mfa.service';

type CodePayload = { code?: unknown };

@Controller('auth/mfa')
export class OwnerMfaController {
  constructor(private readonly mfa: OwnerMfaService) {}

  @Post('setup')
  @HttpCode(HttpStatus.OK)
  async beginSetup(@Req() request: Request) {
    return this.mfa.beginSetup(this.bearerToken(request));
  }

  @Post('setup/confirm')
  @HttpCode(HttpStatus.OK)
  async confirmSetup(@Req() request: Request, @Body() body: CodePayload) {
    return this.mfa.confirmSetup(this.bearerToken(request), this.code(body));
  }

  @Post('challenge')
  @HttpCode(HttpStatus.OK)
  async challenge(@Req() request: Request, @Body() body: CodePayload) {
    return this.mfa.completeChallenge(this.bearerToken(request), this.code(body));
  }

  private bearerToken(request: Request): string {
    const authorization = request.headers.authorization;
    const match = typeof authorization === 'string'
      ? /^Bearer ([^\s]{1,8192})$/.exec(authorization)
      : null;
    if (!match) throw new BadRequestException('A Firebase sign-in token is required');
    return match[1];
  }

  private code(body: CodePayload): string {
    if (!body || typeof body.code !== 'string' || !/^\d{6}$/.test(body.code)) {
      throw new BadRequestException('A six-digit authenticator code is required');
    }
    return body.code;
  }
}
