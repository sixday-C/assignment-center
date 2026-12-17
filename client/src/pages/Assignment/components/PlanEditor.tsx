import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { beijingInput, type PlanRule } from '@shared/reminders';
import SectionCard from './SectionCard';

interface Props {
  rules: PlanRule[];
  change:(rules:PlanRule[])=>void;
  notify:boolean;
  onNotify:(v:boolean)=>void;
  editing:boolean;
}
const PlanEditor=({rules,change,notify,onNotify,editing}:Props)=>{
 const add=()=>change([...rules,{mode:'before',hours:rules.length+1}]);
 const replace=(i:number,r:PlanRule)=>change(rules.map((p,j)=>i===j?r:p));
 return <SectionCard index="04" title="飞书通知">
  <div className="mt-4 space-y-4 text-sm">
   {!editing&&<label className="flex items-center gap-2"><input className="size-4 accent-primary" type="checkbox" checked={notify} onChange={e=>onNotify(e.target.checked)}/>发布时发送首次通知</label>}
   <label className="flex items-center gap-2"><input className="size-4 accent-primary" type="checkbox" checked={rules.length>0} onChange={e=>e.target.checked?add():change([])}/>开启定时催报</label>
   {rules.length>0&&<div className="space-y-3 rounded-lg bg-muted/50 p-3">
    <p className="text-xs text-muted-foreground">按北京时间执行，只提醒届时仍未确认的成员。</p>
    {rules.map((r,i)=><div key={i} className="flex flex-wrap items-center gap-2">
     <select aria-label={`第 ${i+1} 次提醒方式`} className="h-9 rounded-md border bg-card px-2 text-[13px]" value={r.mode} onChange={e=>replace(i,e.target.value==='at'?{mode:'at',at:''}:{mode:'before',hours:1})}>
       <option value="before">截止前</option><option value="at">指定时间</option>
     </select>
     {r.mode==='at'?<Input aria-label="提醒时间" className="w-auto min-w-0 flex-1" type="datetime-local" value={r.at?beijingInput(r.at):''} onChange={e=>replace(i,{mode:'at',at:e.target.value?e.target.value+':00+08:00':''})}/>
     :<><Input type="number" min={0.25} step={0.25} value={r.hours||''} onChange={e=>replace(i,{mode:'before',hours:Number(e.target.value)})} aria-label="提前小时数" className="w-24"/><span className="text-sm">小时</span></>}
     <Button type="button" className="ml-auto" variant="ghost" size="icon" aria-label="移除提醒" onClick={()=>change(rules.filter((_,j)=>j!==i))}><Trash2 className="size-4"/></Button>
    </div>)}
    <Button type="button" variant="outline" size="sm" disabled={rules.length>=20} onClick={add}><Plus/>添加提醒时间</Button>
   </div>}
  </div>
 </SectionCard>
};
export default PlanEditor;
