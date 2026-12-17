/* 前后端共享的类型写在这里 */

export const ASSIGNMENT_CATEGORIES = [
  'promotion',
  'supply',
  'special',
  'city_research',
  'other',
] as const;
export type AssignmentCategory = (typeof ASSIGNMENT_CATEGORIES)[number];
export const isAssignmentCategory = (v: string): v is AssignmentCategory =>
  (ASSIGNMENT_CATEGORIES as readonly string[]).includes(v);
export const ASSIGNMENT_CATEGORY_LABELS: Record<AssignmentCategory, string> = {
  promotion: '大促作业',
  supply: '供给作业',
  special: '专项作业',
  city_research: '市占调研',
  other: '其他作业',
};

export const ASSIGNMENT_PRIORITIES = ['high', 'medium', 'low'] as const;
export type AssignmentPriority = (typeof ASSIGNMENT_PRIORITIES)[number];
export const isAssignmentPriority = (v: string): v is AssignmentPriority =>
  (ASSIGNMENT_PRIORITIES as readonly string[]).includes(v);
export const ASSIGNMENT_PRIORITY_LABELS: Record<AssignmentPriority, string> = {
  high: '高',
  medium: '中',
  low: '低',
};

export const ASSIGNMENT_PRIORITY_CODES: Record<AssignmentPriority, string> = {
  high: 'P0',
  medium: 'P1',
  low: 'P2',
};

export const ASSIGNMENT_STATUSES = ['draft', 'published'] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];
export const isAssignmentStatus = (v: string): v is AssignmentStatus =>
  (ASSIGNMENT_STATUSES as readonly string[]).includes(v);
export const ASSIGNMENT_STATUS_LABELS: Record<AssignmentStatus, string> = {
  draft: '草稿',
  published: '已发布',
};

export const NOTIFY_STATUSES = [
  'not_requested',
  'pending',
  'sent',
  'partial',
  'failed',
  'channel_unavailable',
  'no_recipient',
] as const;
export type NotifyStatus = (typeof NOTIFY_STATUSES)[number];
export const isNotifyStatus = (v: string): v is NotifyStatus =>
  (NOTIFY_STATUSES as readonly string[]).includes(v);
export const NOTIFY_STATUS_LABELS: Record<NotifyStatus, string> = {
  not_requested: '未发送',
  pending: '待发送',
  sent: '已全部发送',
  partial: '部分失败',
  failed: '发送失败',
  channel_unavailable: '通道未开通',
  no_recipient: '无可发账号',
};

export const NOTIFY_CHANNELS = ['app_bot', 'user_identity'] as const;
export type NotifyChannel = (typeof NOTIFY_CHANNELS)[number];
export const isNotifyChannel = (v: string): v is NotifyChannel =>
  (NOTIFY_CHANNELS as readonly string[]).includes(v);
export const NOTIFY_CHANNEL_LABELS: Record<NotifyChannel, string> = {
  app_bot: '应用机器人',
  user_identity: '当前用户身份',
};

export const NOTIFY_RECIPIENT_STATUSES = ['sent', 'failed', 'skipped'] as const;
export type NotifyRecipientStatus =
  (typeof NOTIFY_RECIPIENT_STATUSES)[number];
export const isNotifyRecipientStatus =
  (v: string): v is NotifyRecipientStatus =>
    (NOTIFY_RECIPIENT_STATUSES as readonly string[]).includes(v);

/** 单个收件人的发送结果 */
export interface NotifyRecipientDto {
  personKey: string;
  name: string;
  /** 历史字段：旧飞书密钥链路的 open_id，插件链路恒为 null */
  openId: string | null;
  /** 插件收件人妙搭 userId（数字字符串），未解析成功为 null */
  recipientId: string | null;
  status: NotifyRecipientStatus;
  error: string | null;
}

/** 一次发布/重试的通知汇总；失败原因逐人记录，可重试 */
export interface NotifySummaryDto {
  status: NotifyStatus;
  channel: NotifyChannel | null;
  /** 通道不可用、无可发账号等确定性错误码，便于界面与调用方区分 */
  errorCode: string | null;
  message: string | null;
  successCount: number;
  failedCount: number;
  sentAt: string | null;
  recipients: NotifyRecipientDto[];
}

/** 发送通道探测结果，前端据此展示「发送通道未开通，仅保存名单」 */
export interface NotifyChannelStatusDto {
  available: boolean;
  channel: NotifyChannel | null;
  message: string;
  missingEnv: string[];
}

/** 名册一行：某位小二在某个四级组里的归属，一人多组时有多行 */
export interface RosterEntryDto {
  accountId?: string | null;
  personKey: string;
  name: string;
  trackL3Id: string;
  trackL3Name: string;
  trackGroupId: string;
  trackGroupName: string;
  department: string;
  /** 企业邮箱，唯一键；发送前用它换当前应用的 open_id，为空表示邮箱待核对 */
  email: string | null;
  /** 已缓存的飞书 open_id（按发送应用视角），首次发送时解析并回填 */
  openId: string | null;
  sortOrder: number;
}

export interface RosterResponse {
  entries: RosterEntryDto[];
}

/** 当前登录用户（服务端 req.userContext 解析，用于大厅「我发布的作业」与作业台本人匹配） */
export interface CurrentUserDto {
  userId: string;
  name: string;
}

/** 「仅发给我测试」入参：全部可选，空表单由服务端兜底测试内容；不接收任何收件人字段 */
export interface SelfTestNotifyRequest {
  title?: string;
  period?: string;
  dueAt?: string | null;
  priority?: AssignmentPriority;
  formLink?: string;
}

/** 「仅发给我测试」结果：不创建作业、不落库，只回执本次发送情况 */
export interface SelfTestNotifyResponse {
  success: boolean;
  recipientId: string;
  recipientName: string;
  error: string | null;
  body: string;
  formUrl: string;
}

/** 「校验名单」入参：只传勾选人员的 personKey，服务端只读解析，不发消息 */
export interface VerifyRosterRequest {
  extraRecipientUserIds?:string[];
  personKeys: string[];
}

export interface VerifyRosterItemDto {
  personKey: string;
  name: string;
  email: string | null;
  /** 解析出的妙搭 userId，未命中为 null */
  recipientId: string | null;
  /** 未命中原因，命中为 null */
  reason: string | null;
}

export interface VerifyRosterResponse {
  total: number;
  matched: number;
  unmatchedCount: number;
  items: VerifyRosterItemDto[];
}

/** 发布/草稿记录里的名单快照，按人去重 */
export interface AssignmentPersonDto {
  personKey: string;
  name: string;
  department: string;
  groupNames: string[];
  l3Ids: string[];
}

/** 通讯录临时添加的接收人（非名册小二），按 userId 去重；同样需要填报 */
export interface AssignmentExtraRecipientDto {
  /** 妙搭 userId（数字字符串），发送插件收件人 */
  userId: string;
  /** 保存时由平台通讯录回查的真实姓名 */
  name: string;
}

export interface AssignmentRecordDto {
  ended:boolean;
  priorityManual:boolean;
  id: string;
  category: AssignmentCategory;
  title: string;
  period: string;
  dueAt: string | null;
  priority: AssignmentPriority;
  formLink: string;
  l3Ids: string[];
  personKeys: string[];
  people: AssignmentPersonDto[];
  /** 通讯录临时添加的接收人，与 people 合并去重后即本次应填报名单 */
  extraRecipients: AssignmentExtraRecipientDto[];
  status: AssignmentStatus;
  /** 应通知人数 = 名册小二人数 + 通讯录接收人数 */
  notifiedCount: number;
  /** 发布人（妙搭 userId），用于大厅「我发布的作业」 */
  notify: NotifySummaryDto;
  createdByUserId: string | null;
  createdAt: string;
  publishedAt: string | null;
  completion: AssignmentCompletionDto;
}

export interface AssignmentListResponse {
  more?:boolean;
  items: AssignmentRecordDto[];
}

export interface AssignmentDetailResponse {
  item: AssignmentRecordDto;
}

/** 后端按 personKeys / extraRecipientUserIds 解析并落快照，前端只提交名单键与表单字段 */
export interface SaveAssignmentRequest {
  priorityManual?:boolean;
  notifyOnPublish?: boolean;
  reminders?: import('./reminders').PlanRule[];
  expectedKeys?: string[];
  expectedIdentities?:string[];

  /** 省略时归入其他作业，兼容旧版保存请求 */
  category?: AssignmentCategory;
  title: string;
  period: string;
  dueAt: string | null;
  priority: AssignmentPriority;
  /** 外部填报链接，草稿可省略，发布必填 */
  formLink?: string;
  l3Ids: string[];
  personKeys: string[];
  /** 通讯录临时添加的接收人妙搭 userId，服务端回查姓名后落快照 */
  extraRecipientUserIds: string[];
  status: AssignmentStatus;
}

export interface AssignmentCompletionDto {
  expectedCount: number;
  submittedCount: number;
  pendingCount: number;
  /** 应填为0时为null；其余为0–100，保留一位小数 */
  rate: number | null;
  unmappedCount: number;
}

export const SUBMISSION_FILTERS = ['all', 'pending', 'submitted'] as const;
export type SubmissionFilter = (typeof SUBMISSION_FILTERS)[number];
export const isSubmissionFilter = (value: string): value is SubmissionFilter =>
  (SUBMISSION_FILTERS as readonly string[]).includes(value);
export const SUBMISSION_FILTER_LABELS: Record<SubmissionFilter, string> = {
  all: '全部状态', pending: '待填报', submitted: '已填报',
};

export const SUBMISSION_KINDS = ['content', 'external'] as const;
export type SubmissionKind = (typeof SUBMISSION_KINDS)[number];
export const isSubmissionKind = (value: string): value is SubmissionKind =>
  (SUBMISSION_KINDS as readonly string[]).includes(value);
export const SUBMISSION_KIND_LABELS: Record<SubmissionKind, string> = {
  content: '历史正文', external: '外链填报确认',
};

export interface SubmissionSummaryDto {
  kind: SubmissionKind;
  id: string;
  assignmentId: string;
  recipientKey: string;
  name: string;
  submittedAt: string;
  modifiedAt: string;
  late: boolean;
  isMine: boolean;
}

export interface SubmissionDto extends SubmissionSummaryDto {
  /** 历史正文原样保留；external确认记录为空字符串，不代表抓取外部填报结果 */
  content: string;
}

export interface SubmissionContextDto {
  assignment: AssignmentRecordDto;
  canSubmit: boolean;
  canViewSubmissions: boolean;
  recipientName: string | null;
  mySubmission: SubmissionDto | null;
}

export interface MarkFilledResponse {
  item: SubmissionDto;
  completion: AssignmentCompletionDto;
}

/** POST /api/assignments/:id/filled，无请求体；仅本人确认，重复请求保留原记录和首次时间 */


export interface SubmissionListResponse {
  items: SubmissionSummaryDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface SubmissionDetailResponse {
  item: SubmissionDto;
}

export interface SubmissionListParams {
  page?: number;
  pageSize?: number;
}

export interface MyAssignmentListParams extends SubmissionListParams {
  category?: AssignmentCategory;
  submissionStatus?: SubmissionFilter;
}

export interface MyAssignmentDto {
  assignment: AssignmentRecordDto;
  recipientName: string;
  submittedAt: string | null;
  modifiedAt: string | null;
  late: boolean;
}

export interface MyAssignmentListResponse {
  items: MyAssignmentDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AssignmentRecipientStatusDto {
  recipientKey: string;
  name: string;
  department: string;
  groupNames: string[];
  identityMapped: boolean;
  submittedAt: string | null;
  late: boolean;
}

export interface AssignmentRecipientListResponse {
  items: AssignmentRecipientStatusDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CompletionOverviewDto extends AssignmentCompletionDto {
  publishedCount: number;
  dueTodayCount: number;
}
