import { useMemo } from 'react';
import { Check } from 'lucide-react';

import { cn } from '@client/src/lib/utils';

import type { RosterIndex } from '../lib/rosterIndex';
import type { TrackGroup, TrackL3 } from '../types';
import SectionCard from './SectionCard';

interface TrackPickerProps {
  roster: RosterIndex;
  activeL3Ids: string[];
  selectedIds: Set<string>;
  onToggleL3: (l3Id: string) => void;
  onToggleGroup: (groupId: string) => void;
}

const TrackPicker = ({
  roster,
  activeL3Ids,
  selectedIds,
  onToggleL3,
  onToggleGroup,
}: TrackPickerProps) => {
  const trackStats = useMemo(
    () =>
      roster.l3s.map((track: TrackL3) => {
        const memberIds = roster.getL3MemberIds(track.id);
        return {
          ...track,
          total: memberIds.length,
          selected: memberIds.filter((id: string) => selectedIds.has(id)).length,
        };
      }),
    [roster, selectedIds],
  );

  const groupStats = useMemo(
    () =>
      roster.groups
        .filter((group: TrackGroup) => activeL3Ids.includes(group.l3Id))
        .map((group: TrackGroup) => ({
          ...group,
          total: roster.getGroupMemberIds(group.id).length,
          selection: roster.getGroupSelection(group.id, selectedIds),
        })),
    [roster, activeL3Ids, selectedIds],
  );

  return (
    <SectionCard
      index="02"
      title="赛道与小组"
      description="赛道与下方通讯录选的人都计入本次填报名单；取消赛道只移除本赛道成员"
    >
      <div>
        <p className="text-[11px] tracking-[0.08em] text-muted-foreground">
          三级子赛道
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {trackStats.map((track) => {
            const active = activeL3Ids.includes(track.id);
            return (
              <button
                key={track.id}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleL3(track.id)}
                className={cn(
                  'flex items-center gap-2 rounded-md border px-3 py-2 text-left transition-colors duration-150',
                  active
                    ? 'border-primary bg-accent text-accent-foreground shadow-xs'
                    : 'border-border bg-card text-foreground hover:border-primary/40 hover:bg-muted',
                )}
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: track.color }}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                  {track.name}
                </span>
                <span className="tnum shrink-0 text-[11px] text-muted-foreground">
                  {track.selected}/{track.total}
                </span>
                {active ? (
                  <Check
                    className="size-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[11px] tracking-[0.08em] text-muted-foreground">
            四级子赛道
          </p>
          <span className="tnum shrink-0 text-[11px] text-muted-foreground">
            已选 {groupStats.filter((item) => item.selection.state !== 'none').length} 组
          </span>
        </div>

        {groupStats.length === 0 ? (
          <div className="mt-2 rounded-md border border-dashed border-border bg-muted/40 px-4 py-5 text-center">
            <p className="text-[12px] font-medium">还没有展开小组</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              先勾选上面的三级子赛道，这里会列出它下面的小组。
            </p>
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            {groupStats.map((group) => {
              const state = group.selection.state;
              return (
                <button
                  key={group.id}
                  type="button"
                  aria-pressed={state === 'all'}
                  title={`${group.name} 共 ${group.total} 人，已选 ${group.selection.selected} 人`}
                  onClick={() => onToggleGroup(group.id)}
                  className={cn(
                    'flex items-center gap-2 rounded-md border px-3 py-1.5 transition-colors duration-150',
                    state === 'all' &&
                      'border-primary bg-accent text-accent-foreground',
                    state === 'partial' &&
                      'border-primary/40 bg-accent/60 text-foreground',
                    state === 'none' &&
                      'border-border bg-card text-foreground hover:border-primary/40 hover:bg-muted',
                  )}
                >
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: group.color }}
                    aria-hidden="true"
                  />
                  <span className="text-[13px]">{group.name}</span>
                  <span className="tnum text-[11px] text-muted-foreground">
                    {group.selection.selected > 0
                      ? `${group.selection.selected}/${group.total}`
                      : group.total}
                  </span>
                  {state === 'all' ? (
                    <Check
                      className="size-3.5 text-primary"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </SectionCard>
  );
};

export default TrackPicker;
