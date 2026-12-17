import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

import {
  ASSIGNMENT_CATEGORIES,
  SUBMISSION_FILTERS,
  type MyAssignmentListParams,
  type SubmissionListParams,
} from '@shared/api.interface';

/** 列表分页：默认 page=1 / pageSize=20，pageSize 上限 50 */
export class SubmissionListQueryDto implements SubmissionListParams {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number = 20;
}

export class MyAssignmentQueryDto
  extends SubmissionListQueryDto
  implements MyAssignmentListParams
{
  @IsOptional()
  @IsIn(ASSIGNMENT_CATEGORIES)
  category?: 'promotion' | 'supply' | 'special' | 'city_research' | 'other';

  @IsOptional()
  @IsIn(SUBMISSION_FILTERS)
  submissionStatus?: 'all' | 'pending' | 'submitted';
}
