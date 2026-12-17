import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import { NeedLogin } from '@lark-apaas/fullstack-nestjs-core';

import type { CurrentUserDto } from '@shared/api.interface';

@Controller('api/me')
@NeedLogin()
export class MeController {
  @Get()
  get(@Req() req: Request): CurrentUserDto {
    return {
      userId: req.userContext.userId ?? '',
      name: req.userContext.userName ?? '',
    };
  }
}
