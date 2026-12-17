import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { NeedLogin } from '@lark-apaas/fullstack-nestjs-core';

import type {
  NotifyChannelStatusDto,
  SelfTestNotifyResponse,
  VerifyRosterResponse,
} from '@shared/api.interface';

import {normalizeBasePath} from './app-url';
import { AssignmentsService } from './assignments.service';
import { SelfTestNotifyDto } from './dto/self-test-notify.dto';
import { VerifyRosterDto } from './dto/verify-roster.dto';
import { PluginNotifyService } from './plugin-notify.service';

@Controller('api/notify')
@NeedLogin()
export class NotifyController {
  constructor(
    private readonly pluginNotify: PluginNotifyService,
    private readonly assignmentsService: AssignmentsService,
  ) {}

  @Get('channel')
  channel(): NotifyChannelStatusDto {
    return this.pluginNotify.getChannelStatus();
  }

  /**
   * 仅发给当前登录者本人：收件人强制取请求上下文，
   * DTO 不含任何收件人字段，不创建作业、不落库。
   */
  @Post('self-test')
  @HttpCode(HttpStatus.OK)
  async selfTest(
    @Req() req: Request,
    @Body() dto: SelfTestNotifyDto,
  ): Promise<SelfTestNotifyResponse> {
    const userId = req.userContext.userId ?? '';
    if (!userId) {
      throw new Error('当前登录上下文缺少用户身份，无法发送自测消息');
    }
    const userName = req.userContext.userName ?? '';
    const origin=process.env.ASSIGNMENT_ORIGIN||`${req.protocol}://${req.hostname}`;
    const formLink=process.env.ASSIGNMENT_APP_URL||origin+normalizeBasePath(process.env.CLIENT_BASE_PATH);
    return this.pluginNotify.sendSelfTest({...dto,formLink}, userId, userName);
  }

  /** 只读校验勾选人员的收件人解析，不发消息、不创建作业 */
  @Post('verify')
  @HttpCode(HttpStatus.OK)
  verify(@Body() dto: VerifyRosterDto): Promise<VerifyRosterResponse> {
    return this.assignmentsService.verifyNotifyTargets(dto.personKeys,dto.extraRecipientUserIds);
  }
}
