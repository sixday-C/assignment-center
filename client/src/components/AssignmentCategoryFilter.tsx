import { ASSIGNMENT_CATEGORIES, ASSIGNMENT_CATEGORY_LABELS, type AssignmentCategory } from '@shared/api.interface';

interface Props { id:string;value:AssignmentCategory|'all';onChange:(v:AssignmentCategory|'all')=>void }
export default function AssignmentCategoryFilter({id,value,onChange}:Props){
 const options=['all',...ASSIGNMENT_CATEGORIES] as const;
 return <div id={id} role="group" aria-label="作业类型" className="flex min-w-0 flex-wrap items-center gap-1">
  {options.map(k=><button type="button" key={k} aria-pressed={value===k} data-assignment-category={k}
   className={`flex items-center gap-1.5 rounded-md px-2.5 py-2 text-[13px] transition-colors sm:px-3 ${k===value?'bg-accent font-semibold text-primary':'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
   onClick={()=>onChange(k)}>
   {k!=='all'&&<i className="size-1.5 rounded-full" style={{background:'var(--category-ink)'}}/>}
   {k==='all'?'全部类型':ASSIGNMENT_CATEGORY_LABELS[k]}
  </button>)}
 </div>
}
