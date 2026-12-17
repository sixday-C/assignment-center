import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req, Query, ParseIntPipe, DefaultValuePipe, BadRequestException,
} from '@nestjs/common';
import type { Request } from 'express';
import { NeedLogin } from '@lark-apaas/fullstack-nestjs-core';

import type {
  AssignmentDetailResponse,
  AssignmentListResponse,
} from '@shared/api.interface';

import { AssignmentsService } from './assignments.service';
import { SaveAssignmentDto } from './dto/save-assignment.dto';
import type { AssignmentActor } from './types';

/** 身份只取 req.userContext；origin 只由请求推导，不读 headers.host、不手写域名 */
export const toActor = (req: Request): AssignmentActor => ({
  userId: req.userContext.userId ?? '',
  origin: process.env.ASSIGNMENT_ORIGIN || `${req.protocol}://${req.hostname}`,
});

@Controller('api/assignments')
@NeedLogin()
export class AssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Get()
  list(@Query('page',new DefaultValuePipe(1),ParseIntPipe) page:number): Promise<AssignmentListResponse> {
    if(page<1) throw new BadRequestException('页码错误');
    return this.assignmentsService.list(page);
  }

  @Get(':id')
  detail(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AssignmentDetailResponse> {
    return this.assignmentsService.getById(id);
  }

  @Post('preview')
  preview(@Body() dto: SaveAssignmentDto) {return this.assignmentsService.preview(dto);}

  @Post()
  create(
    @Req() req: Request,
    @Body() dto: SaveAssignmentDto,
  ): Promise<AssignmentDetailResponse> {
    return this.assignmentsService.create(dto, toActor(req));
  }

  @Put(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
    @Body() dto: SaveAssignmentDto,
  ): Promise<AssignmentDetailResponse> {
    return this.assignmentsService.update(id, dto, toActor(req));
  }

  @Post(':id/end')
  end(@Param('id',ParseUUIDPipe) id:string,@Req() req:Request) {return this.assignmentsService.setEnded(id,toActor(req),true);}

  @Post(':id/reopen')
  reopen(@Param('id',ParseUUIDPipe) id:string,@Req() req:Request) {return this.assignmentsService.setEnded(id,toActor(req),false);}

  @Post(':id/notify')
  @HttpCode(HttpStatus.OK)
  retryNotify(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ): Promise<AssignmentDetailResponse> {
    return this.assignmentsService.retryNotify(id, toActor(req));
  }
}
