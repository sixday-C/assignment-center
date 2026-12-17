import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, RotateCw } from 'lucide-react';

import { readErrorMessage } from '@client/src/api/http';
import AssignmentCompletion from '@client/src/components/AssignmentCompletion';
import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { cn } from '@client/src/lib/utils';
import { formatRecordTime } from '@client/src/pages/Assignment/lib/format';
import { useAssignmentDetail } from '@client/src/pages/Assignment/lib/queries';
import { useRecipientStatuses } from '@client/src/pages/submission/lib/queries';
import {
  NOTIFY_STATUS_LABELS,
  type AssignmentExtraRecipientDto,
  type AssignmentPersonDto,
  type AssignmentRecordDto,
  type AssignmentRecipientStatusDto,
  type NotifyRecipientDto,
} from '@shared/api.interface';

interface NotifiedRosterDialogProps {
  record: AssignmentRecordDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRetry: () => void;
  retrying: boolean;
}

interface RosterRow {
  key: string;
  name: string;
  /** 名册小二的所属组，通讯录接收人为空 */
  hint: string;
  /** 名册小二展示部门，通讯录接收人展示来源 */
  detail: string;
  order: number;
  result: NotifyRecipientDto | null;
}

interface RosterGroup {
  id: string;
  name: string;
  rows: RosterRow[];
}

/** 通讯录成员在通知结果里的 personKey 前缀：extra:<userId> */
const EXTRA_RECIPIENT_KEY_PREFIX = 'extra:';
const EXTRA_RECIPIENT_LABEL = '通讯录成员';
const RECIPIENT_PAGE_SIZE = 20;

interface RosterView {
  groups: RosterGroup[];
  total: number;
}

const buildRoster = (record: AssignmentRecordDto | null): RosterView => {
  if (!record) return { groups: [], total: 0 };

  const resultByKey = new Map<string, NotifyRecipientDto>(
    record.notify.recipients.map((item: NotifyRecipientDto) => [
      item.personKey,
      item,
    ]),
  );
  const extraNameByUserId = new Map<string, string>(
    record.extraRecipients.map((item: AssignmentExtraRecipientDto) => [
      item.userId,
      item.name,
    ]),
  );
  const groups: RosterGroup[] = [];
  const groupIndex = new Map<string, RosterGroup>();
  let order = 0;

  record.people.forEach((person: AssignmentPersonDto) => {
    const name = person.groupNames[0] ?? '未分组';
    let group = groupIndex.get(name);
    if (!group) {
      group = { id: `roster-${name}`, name, rows: [] };
      groupIndex.set(name, group);
      groups.push(group);
    }
    order += 1;
    group.rows.push({
      key: person.personKey,
      name: person.name,
      hint: person.groupNames.join('、'),
      detail: person.department,
      order,
      result: resultByKey.get(person.personKey) ?? null,
    });
  });

  // 通讯录成员在通知结果里的 personKey 形如 extra:<userId>，展示时还原姓名
  const extraRows: RosterRow[] = [];
  const seenExtraKeys = new Set<string>();
  const pushExtraRow = (personKey: string): void => {
    if (seenExtraKeys.has(personKey)) return;
    seenExtraKeys.add(personKey);
    order += 1;
    const userId = personKey.slice(EXTRA_RECIPIENT_KEY_PREFIX.length);
    extraRows.push({
      key: personKey,
      name: extraNameByUserId.get(userId) ?? EXTRA_RECIPIENT_LABEL,
      hint: '',
      detail: EXTRA_RECIPIENT_LABEL,
      order,
      result: resultByKey.get(personKey) ?? null,
    });
  };
  record.extraRecipients.forEach((item: AssignmentExtraRecipientDto) => {
    pushExtraRow(`${EXTRA_RECIPIENT_KEY_PREFIX}${item.userId}`);
  });
  record.notify.recipients
    .filter((item: NotifyRecipientDto) =>
      item.personKey.startsWith(EXTRA_RECIPIENT_KEY_PREFIX),
    )
    .forEach((item: NotifyRecipientDto) => {
      pushExtraRow(item.personKey);
    });
  if (extraRows.length > 0) {
    groups.push({
      id: 'extra-recipients',
      name: EXTRA_RECIPIENT_LABEL,
      rows: extraRows,
    });
  }

  const total: number = record.people.length + extraRows.length;
  return { groups, total };
};

/** 通知结果标签，只描述消息是否发出，不代表是否填报 */
const NotifyStatusTag = ({
  result,
}: {
  result: NotifyRecipientDto | null;
}): ReactElement => {
  if (!result) {
    return (
      <span className="shrink-0 rounded-full border border-border px-1.5 text-[10px] leading-4 text-muted-foreground">
        待发送
      </span>
    );
  }
  if (result.status === 'sent') {
    return (
      <span className="shrink-0 rounded-full border border-status-published/30 bg-status-published/10 px-1.5 text-[10px] leading-4 text-status-published">
        已发送
      </span>
    );
  }
  return (
    <span className="shrink-0 rounded-full border border-destructive/40 bg-destructive/5 px-1.5 text-[10px] leading-4 text-destructive">
      发送失败
    </span>
  );
};

const RosterGroups = ({ groups }: { groups: RosterGroup[] }): ReactElement => {
  return (
    <div className="space-y-4 pb-1">
      {groups.map((group: RosterGroup) => (
        <section key={group.id}>
          <h4 className="flex items-baseline justify-between gap-3 border-b border-border pb-1.5">
            <span className="text-[12px] font-medium text-foreground">
              {group.name}
            </span>
            <span className="text-[11px] text-muted-foreground">
              <span className="tnum">{group.rows.length}</span> 人
            </span>
          </h4>
          <div className="mt-1">
            {group.rows.map((row: RosterRow) => (
              <div
                key={`${group.id}-${row.key}`}
                className="flex items-start gap-3 rounded-sm px-2 py-2 transition-colors duration-150 hover:bg-muted"
              >
                <span className="tnum mt-px w-5 shrink-0 text-right text-[11px] text-muted-foreground">
                  {row.order}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[13px] font-medium break-words text-foreground">
                      {row.name}
                    </span>
                    {row.hint && (
                      <span className="text-[11px] text-muted-foreground">
                        {row.hint}
                      </span>
                    )}
                    <NotifyStatusTag result={row.result} />
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {row.detail}
                  </p>
                  {row.result?.error ? (
                    <p className="mt-0.5 text-[11px] break-words text-destructive">
                      {row.result.error}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};

const SubmissionTag = ({
  item,
}: {
  item: AssignmentRecipientStatusDto;
}): ReactElement => {
  if (item.submittedAt === null) {
    return (
      <span className="shrink-0 rounded-full border border-border px-1.5 text-[10px] leading-4 text-muted-foreground">
        待填报
      </span>
    );
  }
  return (
    <span className="shrink-0 rounded-full border border-status-published/30 bg-status-published/10 px-1.5 text-[10px] leading-4 text-status-published">
      已填报
    </span>
  );
};

const SubmissionRowsSkeleton = (): ReactElement => {
  return (
    <div className="mt-1 space-y-2">
      {Array.from({ length: 5 }).map((_, index: number) => (
        <div key={index} className="space-y-1.5 px-2 py-2">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-3 w-40" />
        </div>
      ))}
    </div>
  );
};

/** 真实应填名单与本人填报状态，分页读取，不参与通知状态展示 */
const SubmissionProgress = ({
  record,
}: {
  record: AssignmentRecordDto;
}): ReactElement => {
  const [page, setPage] = useState<number>(1);
  const statusQuery = useRecipientStatuses(record.id, {
    page,
    pageSize: RECIPIENT_PAGE_SIZE,
  });
  const items: AssignmentRecipientStatusDto[] = statusQuery.data?.items ?? [];
  const total: number =
    statusQuery.data?.total ?? record.completion.expectedCount;
  const totalPages: number = Math.max(
    1,
    Math.ceil(total / RECIPIENT_PAGE_SIZE),
  );

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-[12px] font-medium text-foreground">填报名单</h4>
        <span className="tnum text-[11px] text-muted-foreground">
          共 {total} 人
        </span>
      </div>

      {statusQuery.isLoading ? (
        <SubmissionRowsSkeleton />
      ) : statusQuery.isError ? (
        <div className="flex flex-col items-center gap-2 px-2 py-6 text-center">
          <p className="text-[12px] break-words text-muted-foreground">
            {readErrorMessage(statusQuery.error, '填报状态读取失败。')}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void statusQuery.refetch()}
          >
            重试
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="px-2 py-6 text-center text-[13px] text-muted-foreground">
          {total === 0 ? '这份作业没有应填名单。' : '本页暂无名单。'}
        </p>
      ) : (
        <ul className="mt-1">
          {items.map((item: AssignmentRecipientStatusDto) => (
            <li
              key={item.recipientKey}
              className="flex items-start gap-3 rounded-sm px-2 py-2 transition-colors duration-150 hover:bg-muted"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-[13px] font-medium break-words text-foreground">
                    {item.name}
                  </span>
                  {item.identityMapped ? null : (
                    <span className="shrink-0 rounded-full border border-status-mid/30 bg-status-mid/10 px-1.5 text-[10px] leading-4 text-status-mid">
                      身份待确认
                    </span>
                  )}
                  {item.late && item.submittedAt ? (
                    <span className="shrink-0 rounded-full border border-status-high/30 bg-status-high/10 px-1.5 text-[10px] leading-4 text-status-high">
                      逾期确认
                    </span>
                  ) : null}
                  <SubmissionTag item={item} />
                </div>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  {item.department}
                  {item.groupNames.length > 0
                    ? ` · ${item.groupNames.join('、')}`
                    : ''}
                </p>
                {item.submittedAt ? (
                  <p className="tnum mt-0.5 text-[11px] text-muted-foreground">
                    已填报 {formatRecordTime(item.submittedAt)}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {statusQuery.isLoading || totalPages <= 1 ? null : (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="tnum text-[11px] text-muted-foreground">
            第 {page} / {totalPages} 页
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || statusQuery.isFetching}
              onClick={() => setPage((value: number) => Math.max(1, value - 1))}
            >
              上一页
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || statusQuery.isFetching}
              onClick={() =>
                setPage((value: number) => Math.min(totalPages, value + 1))
              }
            >
              下一页
            </Button>
          </div>
        </div>
      )}
    </section>
  );
};

const NotifiedRosterDialog = ({
  record,
  open,
  onOpenChange,
  onRetry,
  retrying,
}: NotifiedRosterDialogProps): ReactElement => {
  const detailQuery = useAssignmentDetail(open ? record?.id ?? null : null);
  const roster = useMemo<RosterView>(() => buildRoster(record), [record]);
  const notify = record?.notify;
  const failedCount = notify?.failedCount ?? 0;
  const successCount = notify?.successCount ?? 0;
  const published = record?.status === 'published';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] max-w-2xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="font-display text-[16px] leading-6">
            名单与填报
          </DialogTitle>
          <DialogDescription className="text-[12px] break-words">
            {record
              ? `${record.title} · 第 ${record.period} 期`
              : '这份作业的名单'}
          </DialogDescription>
        </DialogHeader>

        {!record ? (
          <p className="py-6 text-center text-[13px] text-muted-foreground">
            这份作业没有名单。
          </p>
        ) : (
          <>
            {published ? (
              <div className="space-y-2 rounded-lg border border-border bg-muted/40 px-3 py-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-[12px] font-medium text-foreground">
                    填报统计
                  </h4>
                  <span className="text-[11px] text-muted-foreground">
                    按本人确认统计
                  </span>
                </div>
                {detailQuery.isError ? (
                  <div className="space-y-2" role="alert">
                    <p className="text-[13px] text-destructive">
                      {readErrorMessage(detailQuery.error, '填报统计读取失败，请重试。')}
                    </p>
                    <Button type="button" variant="outline" size="sm"
                      onClick={() => void detailQuery.refetch()}>重试统计</Button>
                  </div>
                ) : (
                  <AssignmentCompletion completion={detailQuery.data?.completion ?? record.completion} />
                )}
                <p className="text-[11px] break-words text-muted-foreground">
                  打开填报链接不计入；以本人点「已填报」为准，历史正文记录计入已填报。
                </p>
              </div>
            ) : null}

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
              {published ? (
                <SubmissionProgress key={record.id} record={record} />
              ) : null}

              <section className="space-y-2 border-t border-border pt-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-[12px] font-medium text-foreground">
                    通知明细
                  </h4>
                  {notify ? (
                    <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                      {NOTIFY_STATUS_LABELS[notify.status]}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[12px] text-muted-foreground">
                  <span>
                    应通知
                    <b className="tnum ml-1 font-medium text-foreground">
                      {roster.total}
                    </b>
                    人
                  </span>
                  <span>
                    · 成功
                    <b className="tnum ml-1 font-medium text-status-published">
                      {successCount}
                    </b>
                  </span>
                  <span>
                    · 失败
                    <b
                      className={cn(
                        'tnum ml-1 font-medium',
                        failedCount > 0
                          ? 'text-destructive'
                          : 'text-foreground',
                      )}
                    >
                      {failedCount}
                    </b>
                  </span>
                </div>

                {notify?.message ? (
                  <p className="text-[11px] break-words text-muted-foreground">
                    {notify.message}
                  </p>
                ) : null}

                {roster.total === 0 ? (
                  <p className="py-6 text-center text-[13px] text-muted-foreground">
                    这次发布没有名单。
                  </p>
                ) : (
                  <RosterGroups groups={roster.groups} />
                )}
              </section>
            </div>

            <DialogFooter className="shrink-0">
              {published ? (
                <Button asChild variant="outline" size="sm">
                  <Link to={`/assignments/${record.id}/submit`}>
                    查看填报
                  </Link>
                </Button>
              ) : null}
              {failedCount > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={retrying}
                  onClick={onRetry}
                >
                  {retrying ? (
                    <Loader2
                      className="size-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <RotateCw className="size-3.5" aria-hidden="true" />
                  )}
                  {retrying ? '重试中…' : `重试失败 ${failedCount} 人`}
                </Button>
              ) : null}
              <DialogClose asChild>
                <Button variant="outline" size="sm">
                  关闭
                </Button>
              </DialogClose>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default NotifiedRosterDialog;
