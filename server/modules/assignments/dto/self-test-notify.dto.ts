import { Type } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import {
  ASSIGNMENT_PRIORITIES,
  type AssignmentPriority,
  type SelfTestNotifyRequest,
} from '@shared/api.interface';

export class SelfTestNotifyDto implements SelfTestNotifyRequest {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  period?: string;

  @IsOptional()
  @Type(() => String)
  @IsString()
  dueAt?: string | null;

  @IsOptional()
  @IsIn(ASSIGNMENT_PRIORITIES)
  priority?: AssignmentPriority;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  formLink?: string;
}
