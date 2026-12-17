import { Controller, Get } from '@nestjs/common';
import { NeedLogin } from '@lark-apaas/fullstack-nestjs-core';

import type { RosterResponse } from '@shared/api.interface';

import { AssignmentsService } from './assignments.service';

@Controller('api/roster')
@NeedLogin()
export class RosterController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Get()
  list(): Promise<RosterResponse> {
    return this.assignmentsService.listRoster();
  }
}
