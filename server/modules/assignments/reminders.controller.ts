import { Controller, Get, Param, ParseUUIDPipe, Post, Req, Body } from '@nestjs/common';
import { NeedLogin, Automation, BindTrigger } from '@lark-apaas/fullstack-nestjs-core';
import { IsUUID, ArrayMaxSize, ArrayNotEmpty, IsArray, IsString } from 'class-validator';
import type { Request } from 'express';
import { ReminderService } from './reminder.service';
import { toActor } from './assignments.controller';

class ManualReminder {
  @IsUUID() requestId!: string;
  @IsArray() @ArrayNotEmpty() @ArrayMaxSize(300) @IsString({each: true}) keys!: string[];
}

@Controller('api/assignments/:id/notices')
@NeedLogin()
export class RemindersController {
  constructor(private readonly reminders: ReminderService) {}
  @Get()
  history(@Param('id', ParseUUIDPipe) id:string) {
    return this.reminders.history(id);
  }
  @Post()
  manual(@Param('id', ParseUUIDPipe) id:string, @Req() req:Request, @Body() input:ManualReminder) {
    return this.reminders.manual(id, toActor(req), input.keys, input.requestId);
  }
  @Post(':job/retry')
  retry(@Param('id',ParseUUIDPipe) id:string, @Param('job',ParseUUIDPipe) job:string, @Req() req:Request) {
    return this.reminders.retry(id, toActor(req), job);
  }
}

@Automation()
export class ReminderAutomation {
  constructor(private readonly reminders: ReminderService) {}
  @BindTrigger('assignment_reminder_scan', {actionName:'DispatchAssignmentReminders',actionDesc:'每分钟领取发布人已启用且到点的提醒'})
  async dispatch() {
    return this.reminders.tick();
  }
}
