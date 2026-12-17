import type { ReactNode } from 'react';

import { cn } from '@client/src/lib/utils';

interface SectionCardProps {
  index: string;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

const SectionCard = ({
  index,
  title,
  description,
  action,
  children,
  className,
}: SectionCardProps) => {
  return (
    <section
      className={cn(
        'workbench-panel min-w-0 px-4 py-4 sm:px-5',
        className,
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="inline-flex size-5 shrink-0 items-center justify-center rounded-sm bg-accent text-[11px] leading-none text-accent-foreground"
              aria-hidden="true"
            >
              {index}
            </span>
            <h2 className="workbench-card-title truncate">{title}</h2>
          </div>
          {description ? (
            <p className="mt-1 text-[12px] break-words text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        {action}
      </header>
      <div className="mt-3">{children}</div>
    </section>
  );
};

export default SectionCard;
