import { Users } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Checkbox } from '@client/src/components/ui/checkbox';
import { cn } from '@client/src/lib/utils';

import type { RosterIndex } from '../lib/rosterIndex';
import type { Person, TrackGroup } from '../types';

interface RosterListProps {
  roster: RosterIndex;
  groups: TrackGroup[];
  selectedIds: Set<string>;
  query: string;
  onTogglePerson: (personId: string) => void;
  onToggleGroup: (groupId: string) => void;
  onClearSearch: () => void;
}

const RosterList = ({
  roster,
  groups,
  selectedIds,
  query,
  onTogglePerson,
  onToggleGroup,
  onClearSearch,
}: RosterListProps) => {
  const keyword = query.trim();

  if (groups.length === 0) {
    return (
      <div className="px-5 py-10 text-center">
        <span className="mx-auto grid size-9 place-items-center rounded-full bg-muted text-muted-foreground">
          <Users className="size-4" aria-hidden="true" />
        </span>
        <p className="mt-3 text-[13px] font-medium">名单还是空的</p>
        <p className="mx-auto mt-1 max-w-[240px] text-[12px] leading-relaxed text-muted-foreground">
          先在左侧勾选三级子赛道，再点四级小组，组内小二会自动进入名单。
        </p>
      </div>
    );
  }

  const sections = groups.map((group: TrackGroup) => {
    const members = roster.getGroupMembers(group.id);
    return {
      group,
      members: members.filter(
        (person: Person) => !keyword || person.name.includes(keyword),
      ),
      selectedCount: members.filter((person: Person) =>
        selectedIds.has(person.id),
      ).length,
      total: members.length,
    };
  });
  const hasRows = sections.some((section) => section.members.length > 0);

  if (!hasRows) {
    return (
      <div className="px-5 py-10 text-center">
        <p className="text-[13px] font-medium">没有匹配「{keyword}」的姓名</p>
        <p className="mt-1 text-[12px] text-muted-foreground">
          名单里没有这个人，可以换个关键字再搜。
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-2 text-primary"
          onClick={onClearSearch}
        >
          清除搜索
        </Button>
      </div>
    );
  }

  return (
    <div>
      {sections
        .filter((section) => section.members.length > 0)
        .map((section) => {
          const allSelected = section.selectedCount === section.total;
          return (
            <div key={section.group.id}>
              <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-border bg-muted/80 px-5 py-1.5 backdrop-blur">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: section.group.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-[12px] font-medium">
                    {section.group.name}
                  </span>
                  <span className="tnum shrink-0 text-[11px] text-muted-foreground">
                    {section.selectedCount}/{section.total}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleGroup(section.group.id)}
                  className="shrink-0 rounded-sm px-1.5 py-0.5 text-[11px] text-primary transition-colors duration-150 hover:bg-primary/10"
                >
                  {allSelected ? '取消整组' : '整组勾选'}
                </button>
              </div>
              {section.members.map((person: Person, index: number) => {
                const checked = selectedIds.has(person.id);
                const groupNames = roster.getPersonGroupNames(person);
                return (
                  <div
                    key={person.id}
                    className={cn(
                      'flex items-center gap-2.5 border-l-2 border-l-transparent px-4 py-1.5 transition-colors duration-150 hover:bg-muted/70 sm:px-5',
                      checked && 'border-l-primary bg-accent/40',
                    )}
                  >
                    <span className="w-4 shrink-0 text-[11px] tabular-nums text-muted-foreground">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <Checkbox
                      id={`roster-${section.group.id}-${person.id}`}
                      checked={checked}
                      onCheckedChange={() => onTogglePerson(person.id)}
                      aria-label={`把 ${person.name} 加入名单`}                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className={cn(
                            'truncate text-[13px]',
                            checked
                              ? 'font-medium text-foreground'
                              : 'text-muted-foreground',
                          )}
                        >
                          {person.name}
                        </span>
                        <span
                          className="max-w-[110px] shrink-0 truncate rounded-full border border-border px-1.5 text-[10px] leading-4 text-muted-foreground sm:max-w-[150px]"
                          title={groupNames.join(' / ')}
                        >
                          {groupNames.join(' / ')}
                        </span>
                        {person.email ? null : (
                          <span className="shrink-0 rounded-full border border-destructive/40 bg-destructive/5 px-1.5 text-[10px] leading-4 text-destructive">
                            缺少企业邮箱
                          </span>
                        )}
                      </div>
                      <p
                        className="truncate text-[11px] text-muted-foreground"
                        title={person.department}
                      >
                        {person.department}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
    </div>
  );
};

export default RosterList;
