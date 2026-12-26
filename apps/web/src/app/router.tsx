import {createRootRoute,createRoute,createRouter} from '@tanstack/react-router';
import {App} from './App.js';
import {routes} from './state.js';

// Keep plain URLSearchParams query strings (from=2026-10-01), not JSON-encoded search values.
export function parseDashboardSearch(searchStr:string):Record<string,string>{const result:Record<string,string>={};new URLSearchParams(searchStr).forEach((value,key)=>{if(!(key in result))result[key]=value;});return result;}
export function stringifyDashboardSearch(search:Record<string,unknown>):string{const params=new URLSearchParams();for(const [key,value] of Object.entries(search))if(value!==undefined&&value!==null&&value!=='')params.set(key,String(value));const text=params.toString();return text?`?${text}`:'';}

// Typed search params: the dashboard filters plus the one-time SSO handoff parameters.
export interface DashboardSearch {from?:string;to?:string;timezone?:string;companyId?:string;branchId?:string;surface?:string;environment?:string;code?:string;state?:string;}
const searchKeys=['from','to','timezone','companyId','branchId','surface','environment','code','state'] as const;
export function validateDashboardSearch(search:Record<string,unknown>):DashboardSearch{const result:Record<string,string>={};for(const key of searchKeys){const value=search[key];if(typeof value==='string'&&value)result[key]=value;else if(typeof value==='number')result[key]=String(value);}return result;}

const rootRoute=createRootRoute({validateSearch:validateDashboardSearch,component:App});
const indexRoute=createRoute({getParentRoute:()=>rootRoute,path:'/'});
const sectionRoute=createRoute({getParentRoute:()=>rootRoute,path:'$section'});
const detailRoute=createRoute({getParentRoute:()=>rootRoute,path:'$section/$id'});
const fallbackRoute=createRoute({getParentRoute:()=>rootRoute,path:'$'});
export const routeTree=rootRoute.addChildren([indexRoute,sectionRoute,detailRoute,fallbackRoute]);
export const router=createRouter({routeTree,parseSearch:parseDashboardSearch,stringifySearch:stringifyDashboardSearch,defaultPreload:false});
declare module '@tanstack/react-router' {interface Register {router:typeof router;}}
export const knownSections:readonly string[]=routes;
