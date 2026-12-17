import {useState} from 'react';
import { QueryClientProvider,QueryClient } from '@tanstack/react-query';
import axios from 'axios';
import users from './directory.json';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@client/src/components/ui/dialog';
import {Button} from '@client/src/components/ui/button';

const cache=new QueryClient({defaultOptions:{queries:{retry:false}}});
const userId=sessionStorage.getItem('demo-user')||'100';
export const axiosForBackend=axios.create({headers:{'x-demo-user':userId}});
export const UniversalLink=({to,...rest})=><a href={to} {...rest}/>;
export const NotFoundRender=()=> <a href="/">找不到作业，返回大厅</a>;
export const ErrorRender=({error})=><div>{String(error)}</div>;
export const AppContainer=({children})=><QueryClientProvider client={cache}>
  <div className="flex flex-wrap items-center justify-center gap-2 bg-accent px-2 py-1 text-xs text-accent-foreground">
    <span>本地预览 · 飞书消息仅模拟</span>
    <select value={userId} aria-label="切换演示身份" onChange={e=>{sessionStorage.setItem('demo-user',e.target.value);location.assign('/')}}>
      {Object.entries(users).map(([id,name])=><option value={id} key={id}>{name} · {id}</option>)}
    </select>
  </div>{children}
</QueryClientProvider>;
export const UserDisplay=({value})=><span>{value.map(id=>users[id]).join('、')}</span>;
export function UserSelect({value,onChange,renderTrigger,disabled}){
 const [open,setOpen]=useState(false);
 return <><div onClick={()=>!disabled&&setOpen(true)}>{renderTrigger({disabled})}</div>
 <Dialog open={open} onOpenChange={setOpen}><DialogContent>
 <DialogHeader><DialogTitle>演示通讯录</DialogTitle><DialogDescription>按虚构账号选择成员</DialogDescription></DialogHeader>
 <div className="grid grid-cols-2 gap-3">{Object.entries(users).map(([id,name])=>
  <label className="flex items-center gap-2 text-sm" key={id}><input type="checkbox" checked={value.includes(id)}
    onChange={e=>onChange(e.target.checked?[...value,id]:value.filter(other=>other!==id))}/>{name} · {id}</label>)}</div>
 <Button type="button" onClick={()=>setOpen(false)}>完成</Button></DialogContent></Dialog></>;
}
