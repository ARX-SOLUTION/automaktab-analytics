import {QueryClient} from '@tanstack/react-query';

// All dashboard reads share the ['api', path] key prefix; the path already carries the normalized filters.
export const apiQueryKey=(path:string|null)=>['api',path] as const;

export const queryClient=new QueryClient({defaultOptions:{queries:{retry:false,refetchOnWindowFocus:false,refetchOnReconnect:false,staleTime:0,gcTime:5*60*1000}}});

// Refresh button, billing commits and command recovery invalidate every cached dashboard read.
export function invalidateApiQueries():Promise<void>{return queryClient.invalidateQueries({queryKey:['api']});}
