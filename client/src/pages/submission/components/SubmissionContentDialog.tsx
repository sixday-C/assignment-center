import type { ReactElement } from 'react';

import { Badge } from '@client/src/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { readErrorMessage } from '@client/src/api/http';
import type { SubmissionSummaryDto } from '@shared/api.interface';

import { useSubmissionDetail } from '../lib/queries';
import { formatSubmissionTime } from '../lib/submission';

interface SubmissionContentDialogProps {
  assignmentId: string;
  /** 当前要查看的提交 id，null 表示未选 */
  summary: SubmissionSummaryDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SubmissionContentDialog = ({
  assignmentId,
  summary,
  open,
  onOpenChange,
}: SubmissionContentDialogProps): ReactElement => {
  const detailQuery = useSubmissionDetail(
    assignmentId,
    open && summary ? summary.id : null,
  );
  const detail = detailQuery.data?.item ?? null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] max-w-2xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="font-display text-[16px] leading-6">
            {summary ? `${summary.name} 的填报记录` : '填报记录'}
          </DialogTitle>
          <DialogDescription className="text-[12px] break-words">
            {summary
              ? `${summary.kind === 'external' ? '本人确认已填报' : '历史正文'} · 填报于 ${formatSubmissionTime(summary.submittedAt)} · 只读`
              : '只读，不能修改他人填报记录'}
          </DialogDescription>
        </DialogHeader>

        {summary?.late ? (
          <Badge
            variant="outline"
            className="w-fit rounded-full border-destructive/40 bg-destructive/5 text-[11px] text-destructive"
          >
            首次确认已逾期
          </Badge>
        ) : null}

        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {detailQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-11/12" />
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : detailQuery.isError ? (
            <div className="space-y-2 py-4 text-center">
              <p className="text-[13px] break-words text-destructive">
                {readErrorMessage(detailQuery.error, '填报记录读取失败，请重试。')}
              </p>
              <p className="text-[12px] text-muted-foreground">
                你可能是该作业的非成员，填报记录仅成员与发布人可见。
              </p>
            </div>
          ) : detail && detail.kind === 'external' ? (
            <div className="space-y-2 rounded-md border border-border bg-muted/40 px-3 py-3">
              <p className="text-[13px] leading-6 break-words text-foreground">
                本人已在填报链接完成填写，并回到作业中心确认已填报。
              </p>
              <p className="text-[11px] break-words text-muted-foreground">
                外链确认只记录本人已填报，不保存外部表单内容，也不代表审批结果。
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="whitespace-pre-wrap break-words text-[13px] leading-6 text-foreground">
                {detail?.content ?? ''}
              </p>
              {detail ? (
                <p className="border-t border-border pt-2 text-[11px] text-muted-foreground">
                  最近修改：
                  <span className="tnum">{formatSubmissionTime(detail.modifiedAt)}</span>
                </p>
              ) : null}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SubmissionContentDialog;
