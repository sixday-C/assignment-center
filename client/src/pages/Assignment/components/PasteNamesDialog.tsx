import { useEffect, useState } from 'react';
import { UserRoundPlus } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import { Label } from '@client/src/components/ui/label';
import { Textarea } from '@client/src/components/ui/textarea';

import type { NameMatchResult, RosterIndex } from '../lib/rosterIndex';

interface PasteNamesDialogProps {
  roster: RosterIndex;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedIds: string[];
  onAddPeople: (personIds: string[]) => void;
}

const PasteNamesDialog = ({
  roster,
  open,
  onOpenChange,
  selectedIds,
  onAddPeople,
}: PasteNamesDialogProps) => {
  const [text, setText] = useState('');
  const [result, setResult] = useState<NameMatchResult | null>(null);

  useEffect(() => {
    if (!open) return;
    setText('');
    setResult(null);
  }, [open]);

  const handleMatch = () => {
    const matched = roster.matchNames(text, selectedIds);
    setResult(matched);
    if (matched.added.length > 0) {
      onAddPeople(matched.added.map((person) => person.id));
    }
  };

  const handlePickCandidate = (personId: string) => {
    onAddPeople([personId]);
    setResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        ambiguous: prev.ambiguous
          .map((entry) => ({
            ...entry,
            candidates: entry.candidates.filter(
              (person) => person.id !== personId,
            ),
          }))
          .filter((entry) => entry.candidates.length > 0),
      };
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>粘贴姓名批量加入</DialogTitle>
          <DialogDescription>
            按换行、逗号或空格分隔；同名不同人会单独列出，需要你确认。
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[58vh] space-y-3 overflow-y-auto overscroll-contain pr-1">
          <div className="space-y-1.5">
            <Label htmlFor="paste-names" className="text-[12px]">
              姓名列表
            </Label>
            <Textarea
              id="paste-names"
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={5}
              placeholder={'李雨桐\n刘洋\n张敏'}
              className="text-[13px]"
            />
          </div>

          <Button
            type="button"
            className="w-full"
            disabled={text.trim().length === 0}
            onClick={handleMatch}
          >
            <UserRoundPlus className="size-3.5" aria-hidden="true" />
            匹配并加入名单
          </Button>

          {result ? (
            <div className="space-y-2">
              <p className="text-[12px] text-muted-foreground">
                共识别 {result.totalParsed} 个姓名 · 已加入{' '}
                <span className="tnum font-medium text-foreground">
                  {result.added.length}
                </span>{' '}
                人 · 已在名单{' '}
                <span className="tnum font-medium text-foreground">
                  {result.already.length}
                </span>{' '}
                人
              </p>

              {result.ambiguous.length > 0 ? (
                <div className="space-y-2">
                  {result.ambiguous.map((entry) => (
                    <div
                      key={entry.name}
                      className="rounded-md border border-border bg-muted/40 px-3 py-2"
                    >
                      <p className="text-[12px] font-medium">
                        「{entry.name}」有 {entry.candidates.length} 位同名小二
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {entry.candidates.map((person) => {
                          const already = selectedIds.includes(person.id);
                          return (
                            <button
                              key={person.id}
                              type="button"
                              disabled={already}
                              onClick={() => handlePickCandidate(person.id)}
                              className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] transition-colors duration-150 hover:border-primary/50 hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {roster.getPersonGroupNames(person).join(' / ')}
                              {already ? ' · 已在名单' : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {result.notFound.length > 0 ? (
                <div>
                  <p className="text-[12px] text-muted-foreground">
                    未找到 {result.notFound.length} 个姓名
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {result.notFound.map((name) => (
                      <span
                        key={name}
                        className="rounded-full border border-dashed border-border px-2 py-0.5 text-[11px] text-muted-foreground"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <DialogFooter className="border-t border-border pt-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            完成
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PasteNamesDialog;
