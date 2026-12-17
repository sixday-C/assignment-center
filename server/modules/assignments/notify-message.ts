import {
  ASSIGNMENT_PRIORITY_CODES,
  ASSIGNMENT_PRIORITY_LABELS,
  type AssignmentPriority,
} from '@shared/api.interface';

export interface NotifyBodyInput {
  title: string;
  period: string;
  dueAt: Date | null;
  priority: AssignmentPriority;
}

export const APP_HOME_URL = process.env.ASSIGNMENT_APP_URL?.trim() || '';

export const formatBeijing = (date: Date | null): string => {
  if (!date) return '未设置';
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(date)
    .replace(/\//g, '-');
};

export const buildNotifyBody = (input: NotifyBodyInput): string => {
  const priorityCode = ASSIGNMENT_PRIORITY_CODES[input.priority];
  const priorityLabel = ASSIGNMENT_PRIORITY_LABELS[input.priority];
  return [
    `**作业名**：${input.title}`,
    `**期次**：${input.period || '未填写'}`,
    `**优先级**：${priorityCode}（${priorityLabel}）`,
    `**截止时间**：${formatBeijing(input.dueAt)}（北京时间）`,
  ].join('\n');
};

/** 插件 output 运行时收窄：只认布尔 success，禁止把异常/缺字段当成功 */
export const narrowSendOutput = (
  output: unknown,
): { ok: boolean; error: string | null } => {
  if (
    typeof output === 'object' &&
    output !== null &&
    'success' in output &&
    typeof (output as { success: unknown }).success === 'boolean'
  ) {
    const ok = (output as { success: boolean }).success;
    return ok
      ? { ok: true, error: null }
      : { ok: false, error: 'MESSAGE_SEND_FAILED 插件返回发送失败' };
  }
  return {
    ok: false,
    error: 'MESSAGE_SEND_FAILED 插件返回结构不符合合同，未确认送达',
  };
};
