import { useState } from 'react';
import {
  ClipboardPaste,
  Copy,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { UserDisplay } from '@client/src/components/business-ui/user-display';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import type {
  AssignmentExtraRecipientDto,
  NotifyChannelStatusDto,
  VerifyRosterResponse,
} from '@shared/api.interface';

import { copyTextToClipboard } from '../lib/clipboard';
import type { TrackCount } from '../lib/rosterIndex';
import type { RosterIndex } from '../lib/rosterIndex';
import type { TrackGroup } from '../types';
import RosterList from './RosterList';

interface RosterPanelProps {
  roster: RosterIndex;
  peopleCount: number;
  rosterCount: number;
  extraRecipients: AssignmentExtraRecipientDto[];
  groups: TrackGroup[];
  selectedIds: Set<string>;
  trackCounts: TrackCount[];
  copyText: string;
  peopleError: string | null;
  channel: NotifyChannelStatusDto | null;
  missingEmailCount: number;
  saving: boolean;
  selfTesting: boolean;
  verifying: boolean;
  verifyResult: VerifyRosterResponse | null;
  onTogglePerson: (personId: string) => void;
  onToggleGroup: (groupId: string) => void;
  onRemoveExtra: (userId: string) => void;
  onOpenPaste: () => void;
  onSaveDraft: () => void;
  onPublish: () => void;
  onSelfTest: () => void;
  onVerify: () => void;
}

const RosterPanel = ({
  roster,
  peopleCount,
  rosterCount,
  extraRecipients,
  groups,
  selectedIds,
  trackCounts,
  copyText,
  peopleError,
  channel,
  missingEmailCount,
  saving,
  selfTesting,
  verifying,
  verifyResult,
  onTogglePerson,
  onToggleGroup,
  onRemoveExtra,
  onOpenPaste,
  onSaveDraft,
  onPublish,
  onSelfTest,
  onVerify,
}: RosterPanelProps) => {
  const [query, setQuery] = useState('');

  const handleCopy = async () => {
    const copied = await copyTextToClipboard(copyText);
    if (copied) {
      toast.success('名单已复制', {
        description: `已复制 ${selectedIds.size} 个姓名，一人一行。`,
      });
      return;
    }
    toast.error('复制失败', {
      description: '浏览器拒绝了剪贴板访问，可以手动框选名单复制。',
    });
  };

  return (
    <aside className="min-w-0 lg:sticky lg:top-[76px] lg:self-start">
      <div className="workbench-panel overflow-hidden">
        <div className="workbench-zone-blue px-4 py-4 sm:px-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-accent-foreground">
              本次填报名单
            </span>
            <span className="tnum shrink-0 rounded-sm bg-card/80 px-1.5 py-0.5 text-[11px] text-muted-foreground">
              {groups.length} 组
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-display tnum text-[40px] leading-none text-accent-foreground">
              {peopleCount}
            </span>
            <span className="text-[13px] text-muted-foreground">人</span>
          </div>
          <p className="mt-1 text-[11px] break-words text-muted-foreground">
            赛道小组 {rosterCount} 人
            {extraRecipients.length > 0
              ? ` · 通讯录成员 ${extraRecipients.length} 人`
              : ''}
            <span className="block">两种来源都是填报名单成员，同样收到通知</span>
          </p>
          {trackCounts.length > 0 && rosterCount > 0 ? (
            <>
              <div
                className="mt-3 flex h-2 overflow-hidden rounded-full bg-card/70"
                role="img"
                aria-label={trackCounts
                  .map((track) => `${track.name} ${track.count} 人`)
                  .join('，')}
              >
                {trackCounts.map((track) => (
                  <span
                    key={track.id}
                    style={{
                      width: `${(track.count / rosterCount) * 100}%`,
                      backgroundColor: track.color,
                    }}
                  />
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                {trackCounts.map((track) => (
                  <span
                    key={track.id}
                    className="flex items-center gap-1 text-[11px] text-muted-foreground"
                  >
                    <i
                      className="size-1.5 rounded-full"
                      style={{ backgroundColor: track.color }}
                      aria-hidden="true"
                    />
                    {track.name}
                    <b className="tnum font-medium text-foreground">
                      {track.count}
                    </b>
                  </span>
                ))}
              </div>
            </>
          ) : null}
        </div>

        <div className="border-t border-border px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索姓名"
                aria-label="搜索名单中的姓名"
                className="h-8 pl-8 text-[12px]"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 shrink-0 gap-1.5"
              onClick={onOpenPaste}
            >
              <ClipboardPaste className="size-3.5" aria-hidden="true" />
              粘贴姓名
            </Button>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 px-1.5 text-[11px] text-primary"
              disabled={selectedIds.size === 0}
              onClick={() => void handleCopy()}
            >
              <Copy className="size-3.5" aria-hidden="true" />
              复制名单
            </Button>
            <span className="text-[11px] text-muted-foreground">
              按姓名复制，一人一行
            </span>
          </div>
        </div>

        {extraRecipients.length > 0 ? (
          <div className="border-t border-border px-4 py-3 sm:px-5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[12px] font-medium text-foreground">
                通讯录成员
              </span>
              <span className="tnum shrink-0 text-[11px] text-muted-foreground">
                {extraRecipients.length} 人
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {extraRecipients.map(
                (recipient: AssignmentExtraRecipientDto, index: number) => (
                  <span
                    key={recipient.userId}
                    className="flex items-center gap-1 rounded-full border border-border py-0.5 pr-1 pl-1.5"
                  >
                    {recipient.name ? (
                      <span className="text-[12px] text-foreground">
                        {recipient.name}
                      </span>
                    ) : (
                      <UserDisplay
                        value={[recipient.userId]}
                        size="small"
                        showUserProfile={false}
                      />
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-5 rounded-full text-muted-foreground"
                      aria-label={`移除第 ${index + 1} 位通讯录成员`}
                      onClick={() => onRemoveExtra(recipient.userId)}
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </Button>
                  </span>
                ),
              )}
            </div>
          </div>
        ) : null}

        <div className="max-h-[38vh] overflow-y-auto overscroll-contain lg:max-h-[46vh]">
          <RosterList
            roster={roster}
            groups={groups}
            selectedIds={selectedIds}
            query={query}
            onTogglePerson={onTogglePerson}
            onToggleGroup={onToggleGroup}
            onClearSearch={() => setQuery('')}
          />
        </div>

        <div className="border-t border-border px-4 py-3 sm:px-5">
          {peopleError ? (
            <p className="mb-2 text-[12px] text-destructive" role="alert">
              {peopleError}
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mb-2 w-full gap-1.5"
            disabled={selfTesting}
            onClick={onSelfTest}
          >
            <Send className="size-3.5" aria-hidden="true" />
            {selfTesting ? '发送中…' : '仅发给我测试'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mb-2 w-full gap-1.5"
            disabled={verifying || selectedIds.size === 0}
            onClick={onVerify}
          >
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            {verifying ? '校验中…' : '校验名单'}
          </Button>
          {verifyResult ? (
            <div
              className="mb-2 rounded-sm border border-border bg-muted/40 px-3 py-2"
              role="status"
              aria-live="polite"
            >
              <p className="text-[12px] font-medium text-foreground">
                精确匹配 {verifyResult.matched} / {verifyResult.total} 人
              </p>
              {verifyResult.unmatchedCount > 0 ? (
                <ul className="mt-1.5 max-h-28 space-y-1 overflow-y-auto">
                  {verifyResult.items
                    .filter((item) => item.recipientId === null)
                    .map((item) => (
                      <li
                        key={item.personKey}
                        className="text-[11px] leading-4 text-destructive"
                      >
                        {item.name}
                        {item.email ? `（${item.email}）` : ''}：
                        {item.reason ?? '未匹配'}
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="mt-1 text-[11px] text-status-published">
                  勾选人员全部可接收机器人消息。
                </p>
              )}
            </div>
          ) : null}
          <p className="mb-2 text-[11px] break-words text-muted-foreground">
            仅发给我测试只发你本人；校验只查勾选人员，不发消息。
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-w-0"
              disabled={saving}
              onClick={onSaveDraft}
            >
              {saving ? '保存中…' : '保存草稿'}
            </Button>
            <Button
              type="button"
              className="min-w-0"
              disabled={saving}
              onClick={onPublish}
            >
              {saving ? '处理中…' : '发布并通知'}
            </Button>
          </div>
          {channel?.available ? (
            <p className="mt-2 text-[11px] break-words text-muted-foreground">
              发布后立即给填报名单内 {peopleCount} 人发送飞书单聊提醒，成员填完后回站自己点「已填报」。
            </p>
          ) : null}
          {channel && !channel.available ? (
            <p
              className="mt-1 rounded-sm border border-destructive/40 bg-destructive/5 px-2 py-1.5 text-[11px] text-destructive"
              role="status"
            >
              发送通道未开通，仅保存名单
              <span className="mt-0.5 block text-[10px] leading-4 text-destructive/80">
                {channel.missingEnv.length > 0
                  ? `缺少环境变量 ${channel.missingEnv.join(' / ')}`
                  : channel.message}
              </span>
            </p>
          ) : null}
          {missingEmailCount > 0 ? (
            <p className="mt-1 text-[11px] text-status-mid">
              {missingEmailCount} 人缺少企业邮箱，发布会发送失败
            </p>
          ) : null}
        </div>
      </div>
    </aside>
  );
};

export default RosterPanel;
