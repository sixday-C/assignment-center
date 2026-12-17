import type {LucideIcon} from 'lucide-react';

export default function StatCard({label,value,hint,icon:Icon,tone}:{label:string;value:string;hint:string;icon:LucideIcon;tone:string}){
 return <div className="workbench-panel rise flex min-w-0 items-start justify-between gap-2 p-3 sm:p-5">
   <div className="min-w-0">
    <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
    <p className="tnum mt-2 text-[26px] leading-none font-semibold tracking-tight">{value}</p>
    <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
   </div>
   <div className={`hidden size-9 shrink-0 place-items-center rounded-lg sm:grid ${tone}`}><Icon className="size-[18px]"/></div>
 </div>
}
