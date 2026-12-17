export type PlanRule = { mode: 'at'; at: string } | { mode: 'before'; hours: number };
export type NotificationKind = 'initial' | 'manual' | 'scheduled';
export type JobState = 'draft' | 'waiting' | 'running' | 'done' | 'cancelled';
export interface Delivery {
  key: string;
  name: string;
  status: 'sent' | 'failed' | 'skipped' | 'sending' | 'unknown' | 'queued';
  error?: string;
  attempts: number;
  at?: string;
}
export interface NotificationJob {
  id: string;
  kind: NotificationKind;
  state: JobState;
  rule: PlanRule | null;
  runAt: string;
  updatedAt: string;
  results: Delivery[];
}

export function planTimes(rules: PlanRule[], due: Date | null, now: number, draft = false) {
  if (!Array.isArray(rules) || rules.length > 20) throw Error('每份作业最多设置 20 个提醒时间');
  const seen = new Set<number>();
  return rules.map(rule => {
    let timestamp: number;
    if (rule?.mode === 'before' && Number.isFinite(rule.hours) && rule.hours > 0 && Number.isInteger(rule.hours * 60)) {
      timestamp = (due?.getTime() ?? NaN) - rule.hours * 3600000;
    } else if (rule?.mode === 'at' && typeof rule.at === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(rule.at)) {
      timestamp = Date.parse(rule.at);
    } else throw Error('请填写有效的提醒时间或提前小时数');
    if (!Number.isFinite(timestamp)) throw Error('请先选择截止时间和提醒时间');
    if (!draft && timestamp <= now) throw Error('提醒时间已过，请调整后再保存');
    if (!draft && due && timestamp >= due.getTime()) throw Error('提醒时间必须早于截止时间');
    const minute = Math.floor(timestamp / 60000);
    if (seen.has(minute)) throw Error('同一分钟内只保留一个提醒时间');
    seen.add(minute);
    return new Date(timestamp);
  });
}
export function beijingInput(time: string | Date) {
  return new Date(new Date(time).getTime()+28800000).toISOString().slice(0,16);
}
