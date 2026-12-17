import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { NeedLogin } from '@lark-apaas/fullstack-nestjs-core';

import type {
  AssignmentRecipientListResponse,
  CompletionOverviewDto,
  MarkFilledResponse,
  MyAssignmentListResponse,
  SaveSubmissionResponse,
  SubmissionContextDto,
  SubmissionDetailResponse,
  SubmissionListResponse,
} from '@shared/api.interface';

import { AssignmentCompletionService } from './assignment-completion.service';
import { AssignmentFilledService } from './assignment-filled.service';
import { AssignmentRecipientService } from './assignment-recipient.service';
import { AssignmentSubmissionService } from './assignment-submission.service';
import {
  MyAssignmentQueryDto,
  SubmissionListQueryDto,
} from './dto/submission-query.dto';
import { SaveSubmissionDto } from './dto/save-submission.dto';
import type { AssignmentActor } from './types';

const toActor = (req: Request): AssignmentActor => ({
  userId: req.userContext.userId ?? '',
  origin: `${req.protocol}://${req.hostname}`,
});

/**
 * 站内填报与完成统计。
 * 全部为 `api/assignments` 下的静态 / 多段路由，模块内注册在旧动态路由 controller 之前。
 */
@Controller('api/assignments')
@NeedLogin()
export class AssignmentSubmissionController {
  constructor(
    private readonly completionService: AssignmentCompletionService,
    private readonly filledService: AssignmentFilledService,
    private readonly submissionService: AssignmentSubmissionService,
    private readonly recipientService: AssignmentRecipientService,
  ) {}

  @Get('completion-overview')
  overview(): Promise<CompletionOverviewDto> {
    return this.completionService.getOverview();
  }

  @Get('my')
  my(
    @Req() req: Request,
    @Query() query: MyAssignmentQueryDto,
  ): Promise<MyAssignmentListResponse> {
    return this.submissionService.listMyAssignments(toActor(req), query);
  }

  @Get(':id/submission-context')
  context(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ): Promise<SubmissionContextDto> {
    return this.submissionService.getContext(id, toActor(req));
  }

  @Put(':id/submission')
  save(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
    @Body() dto: SaveSubmissionDto,
  ): Promise<SaveSubmissionResponse> {
    return this.submissionService.saveSubmission(id, toActor(req), dto.content);
  }

  /** 本人确认外链已填报：无请求体，重复请求返回原记录 */
  @Post(':id/filled')
  markFilled(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ): Promise<MarkFilledResponse> {
    return this.filledService.markFilled(id, toActor(req));
  }

  @Get(':id/submissions')
  submissions(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
    @Query() query: SubmissionListQueryDto,
  ): Promise<SubmissionListResponse> {
    return this.submissionService.listSubmissions(id, toActor(req), query);
  }

  @Get(':id/submissions/:submissionId')
  submission(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Req() req: Request,
  ): Promise<SubmissionDetailResponse> {
    return this.submissionService.getSubmission(
      id,
      submissionId,
      toActor(req),
    );
  }

  @Get(':id/recipient-statuses')
  recipientStatuses(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: SubmissionListQueryDto,
  ): Promise<AssignmentRecipientListResponse> {
    return this.recipientService.listStatuses(id, query);
  }
}
