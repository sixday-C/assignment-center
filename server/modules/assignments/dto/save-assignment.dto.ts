import {
  ArrayMaxSize,
  IsArray, IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import {
  ASSIGNMENT_CATEGORIES,
  ASSIGNMENT_PRIORITIES,
  ASSIGNMENT_STATUSES,
  type SaveAssignmentRequest,
} from '@shared/api.interface';

export class SaveAssignmentDto implements SaveAssignmentRequest {
  @IsOptional() @IsArray() @ArrayMaxSize(300) @IsString({each:true}) expectedIdentities?:string[];
  @IsOptional() @IsBoolean() priorityManual?:boolean;
  @IsOptional() @IsBoolean() notifyOnPublish?: boolean;
  @IsOptional() @IsArray() @ArrayMaxSize(20) reminders?: import('@shared/reminders').PlanRule[];
  @IsOptional() @IsArray() @ArrayMaxSize(300) @IsString({each:true}) expectedKeys?: string[];

  @IsOptional()
  @IsString()
  @IsIn(ASSIGNMENT_CATEGORIES)
  category?: 'promotion' | 'supply' | 'special' | 'city_research' | 'other';

  @IsString()
  @MaxLength(120)
  title!: string;

  @IsString()
  @MaxLength(32)
  period!: string;

  @IsOptional()
  @IsString()
  dueAt!: string | null;

  @IsIn(ASSIGNMENT_PRIORITIES)
  priority!: 'high' | 'medium' | 'low';

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  formLink?: string;

  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  l3Ids!: string[];

  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  personKeys!: string[];

  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  extraRecipientUserIds!: string[];

  @IsIn(ASSIGNMENT_STATUSES)
  status!: 'draft' | 'published';
}
