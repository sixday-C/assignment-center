import type { ReactElement } from 'react';

interface StatCardProps {
  label: string;
  value: string;
  hint: string;
}

const StatCard = ({ label, value, hint }: StatCardProps): ReactElement => {
  return (
    <div className="workbench-panel rise p-4 transition duration-150 hover:border-primary/30 hover:shadow-sm sm:p-5">
      <p className="text-[12px] text-muted-foreground">{label}</p>
      <p className="tnum mt-2 text-[28px] leading-none text-foreground">{value}</p>
      <p className="mt-2 text-[12px] break-words text-muted-foreground">{hint}</p>
    </div>
  );
};

export default StatCard;
