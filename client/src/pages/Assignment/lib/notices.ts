import { useQuery } from '@tanstack/react-query';
import { requestApi } from '@client/src/api/http';
import type { NotificationJob } from '@shared/reminders';

export const useNotices=(id:string|null,poll=false)=>useQuery({
 queryKey:['notices',id],enabled:Boolean(id),refetchOnWindowFocus:poll,refetchInterval:poll?15000:false,
 queryFn:()=>requestApi<NotificationJob[]>({url:`/api/assignments/${id}/notices`,method:'GET'})
});
