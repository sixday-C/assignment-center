import { AlertTriangle, Info } from 'lucide-react';

import AssignmentCategoryBadge from '@client/src/components/AssignmentCategoryBadge';
import { Alert, AlertDescription } from '@client/src/components/ui/alert';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import { cn } from '@client/src/lib/utils';
import type { NotifyChannelStatusDto } from '@shared/api.interface';

import { composeDueAt, type AssignmentFormValues } from '../lib/assignment';
import {
  PRIORITY_BADGE_CLASS,
  PRIORITY_LABELS,
  formatDueAt,
} from '../lib/format';
import type { Person, TrackGroup } from '../types';

interface PublishConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  values: AssignmentFormValues | null;
  people: Person[];
  extraRecipientIds: string[];
  groups: TrackGroup[];
  channel: NotifyChannelStatusDto | null;
  missingEmailCount: number;
  saving: boolean;
  onConfirm: () => void;
}

const PublishConfirmDialog = ({
  open,
  onOpenChange,
  values,
  people,
  extraRecipientIds,
  groups,
  channel,
  missingEmailCount,
  saving,
  onConfirm,
}: PublishConfirmDialogProps) => {
  if (!values) return null;

  const dueAt = composeDueAt(values.dueDate, values.dueTime);
  const previewNames = people.slice(0, 10).map((person) => person.name);
  const extraCount = extraRecipientIds.length;
  const totalCount = people.length + extraCount;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>确认发布</DialogTitle>
          <DialogDescription>
            请核对作业名、截止时间和名单人数，确认后立即发送通知。
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[58vh] space-y-3 overflow-y-auto overscroll-contain pr-1">
          <div className="rounded-md border border-border bg-muted/40 px-4 py-3">
            <p className="text-[14px] font-medium">{values.title}</p>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12px]">
              <div className="flex gap-1.5">
                <dt className="text-muted-foreground">期次</dt>
                <dd className="truncate">{values.period}</dd>
              </div>
              <div className="flex items-center gap-1.5">
                <dt className="text-muted-foreground">类型</dt>
                <dd>
                  <AssignmentCategoryBadge category={values.category} />
                </dd>
              </div>
              <div className="flex items-center gap-1.5">
                <dt className="text-muted-foreground">优先级</dt>
                <dd>
                  <Badge
                    variant="outline"
                    className={cn(
                      'h-5 px-1.5 text-[11px]',
                      PRIORITY_BADGE_CLASS[values.priority],
                    )}
                  >
                    {PRIORITY_LABELS[values.priority]}
                  </Badge>
                </dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-muted-foreground">截止</dt>
                <dd className="tnum">{formatDueAt(dueAt)}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-muted-foreground">名单人数</dt>
                <dd className="tnum font-medium">{totalCount} 人</dd>
              </div>
              {extraCount > 0 ? (
                <div className="flex gap-1.5">
                  <dt className="text-muted-foreground">其中通讯录成员</dt>
                  <dd className="tnum">{extraCount} 人</dd>
                </div>
              ) : null}
            </dl>
          </div>

          <div className="space-y-1.5">
            {groups.length > 0 ? (
              <>
                <p className="text-[12px] font-medium">
                  涉及 {groups.length} 个小组
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {groups.map((group) => (
                    <span
                      key={group.id}
                      className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground"
                    >
                      {group.name}
                    </span>
                  ))}
                </div>
              </>
            ) : null}
            <p className="text-[12px] text-muted-foreground">
              {previewNames.length > 0
                ? `名单：${previewNames.join('、')}${
                    people.length > previewNames.length
                      ? ` 等 ${people.length} 人`
                      : ''
                  }`
                : '名单：未选赛道小组的小二'}
              {extraCount > 0 ? `，通讯录成员 ${extraCount} 人` : ''}
            </p>
          </div>

          <Alert variant="warning">
            <AlertTriangle className="size-4" aria-hidden="true" />
            <AlertDescription>
              本次填报名单{' '}
              <span className="tnum font-semibold">{totalCount}</span>{' '}
              位成员，请确认名单与截止时间无误；成员在填报链接填写后回站自己点「已填报」。
            </AlertDescription>
          </Alert>

          {channel && !channel.available ? (
            <Alert variant="destructive">
              <AlertTriangle className="size-4" aria-hidden="true" />
              <AlertDescription>
                发送通道未开通，仅保存名单
                <span className="mt-1 block text-[11px] leading-4">
                  {channel.message}
                </span>
              </AlertDescription>
            </Alert>
          ) : channel?.available ? (
            <Alert>
              <Info className="size-4" aria-hidden="true" />
              <AlertDescription>
                发布后立即用邮箱换取飞书账号，给 {totalCount} 人发送单聊提醒
                {missingEmailCount > 0
                  ? `，其中 ${missingEmailCount} 人缺少企业邮箱会发送失败`
                  : ''}
                。
              </AlertDescription>
            </Alert>
          ) : (
            <Alert>
              <Info className="size-4" aria-hidden="true" />
              <AlertDescription>正在检测发送通道…</AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="border-t border-border pt-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            再检查一下
          </Button>
          <Button type="button" disabled={saving} onClick={onConfirm}>
            {saving ? '保存中…' : '确认发布'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PublishConfirmDialog;
