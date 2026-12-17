import dayjs from 'dayjs';
import { z } from 'zod';

import type {
  AssignmentPriority,
  AssignmentStatus,
  SaveAssignmentRequest,
} from '@shared/api.interface';

import { ASSIGNMENT_CATEGORIES } from '@shared/api.interface';

import { TIME_OPTIONS } from './format';

export const assignmentSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, '请填写作业名')
      .max(40, '作业名最多 40 字'),
    period: z.string().trim().min(1, '请填写期次').max(20, '期次最多 20 字'),
    dueDate: z.date().nullable().refine((value) => value !== null, {
      message: '请选择截止日期',
    }),
    dueTime: z.string().refine((value) => TIME_OPTIONS.includes(value), {
      message: '请选择截止时间',
    }),
    category: z.enum(ASSIGNMENT_CATEGORIES),
    priority: z.enum(['high', 'medium', 'low']),
    formLink: z
      .string()
      .trim()
      .max(2048, '填报链接最多 2048 字符')
      .refine(
        (value) => value === '' || /^https?:\/\/\S+$/i.test(value),
        { message: '填报链接需以 http(s):// 开头' },
      ),
  })
  .superRefine((values, ctx) => {
    if (!values.dueDate) return;
    const [hour, minute] = values.dueTime.split(':').map((part) => Number(part));
    const dueAt = dayjs(values.dueDate)
      .hour(hour)
      .minute(minute)
      .second(0)
      .millisecond(0);
    if (!dueAt.isAfter(dayjs())) {
      ctx.addIssue({
        code: 'custom',
        path: ['dueTime'],
        message: '截止时间需晚于当前时间',
      });
    }
  });

export type AssignmentFormValues = z.infer<typeof assignmentSchema>;

export const DEFAULT_FORM_VALUES: AssignmentFormValues = {
  category: 'other',
  title: '',
  period: '',
  dueDate: null,
  dueTime: '18:00',
  priority: 'medium' as AssignmentPriority,
  formLink: '',
};

export const composeDueAt = (date: Date | null, time: string): string | null => {
  if (!date) return null;
  const [hour, minute] = time.split(':').map((part) => Number(part));
  return dayjs(date)
    .hour(hour)
    .minute(minute)
    .second(0)
    .millisecond(0)
    .toISOString();
};

interface SaveRequestParams {
  values: AssignmentFormValues;
  l3Ids: string[];
  personKeys: string[];
  extraRecipientUserIds: string[];
  status: AssignmentStatus;
}

export const toSaveAssignmentRequest = ({
  values,
  l3Ids,
  personKeys,
  extraRecipientUserIds,
  status,
}: SaveRequestParams): SaveAssignmentRequest => ({
  title: values.title.trim() || '未命名作业',
  period: values.period.trim(),
  dueAt: composeDueAt(values.dueDate, values.dueTime),
  priority: values.priority,
  category: values.category,
  formLink: values.formLink.trim(),
  l3Ids,
  personKeys,
  extraRecipientUserIds,
  status,
});
