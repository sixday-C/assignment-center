import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

import type { SaveSubmissionRequest } from '@shared/api.interface';

/** 正文先去首尾空白再校验 1–10000 字；不接收提交人或代填对象 */
export class SaveSubmissionDto implements SaveSubmissionRequest {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: '请填写作业正文' })
  @Length(1, 10000, { message: '正文需在 1-10000 字之间' })
  content!: string;
}
