import dayjs from 'dayjs';
import { z } from 'zod';

/** 与后端契约一致：去掉首尾空白后 1–10000 字符 */
export const SUBMISSION_CONTENT_MAX = 10000;

export const submissionSchema = z.object({
  content: z
    .string()
    .refine((value: string) => value.trim().length > 0, {
      message: '请填写正文后再提交',
    })
    .refine(
      (value: string) => value.trim().length <= SUBMISSION_CONTENT_MAX,
      { message: `正文最多 ${SUBMISSION_CONTENT_MAX} 个字符，请精简后再提交` },
    ),
});

export type SubmissionFormValues = z.infer<typeof submissionSchema>;

export const formatSubmissionTime = (iso: string): string =>
  dayjs(iso).format('YYYY-MM-DD HH:mm');

/** 未设置截止时间视为不逾期 */
export const isDueOverdue = (dueAt: string | null): boolean => {
  if (!dueAt) return false;
  const value: number = dayjs(dueAt).valueOf();
  if (Number.isNaN(value)) return false;
  return value < dayjs().valueOf();
};
