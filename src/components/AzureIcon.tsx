import type {CSSProperties,ComponentType} from 'react';

export type AzureIconName='home'|'projects'|'tasks'|'ideas'|'waiting'|'finances'|'collection'|'archive'|'trash'|'settings'|'export';
type IconProps={size?:number;className?:string;style?:CSSProperties};

function Horns(){return <><path d="M17 19C8 18 6 11 9 5c6 1 10 5 11 12M47 19c9-1 11-8 8-14-6 1-10 5-11 12" fill="url(#horn)" stroke="#26305f" strokeWidth="3" strokeLinejoin="round"/><path d="M12 8l8 8M52 8l-8 8" stroke="#b9f4ff" strokeWidth="2.2" strokeLinecap="round"/></>}
function SvgArt({name}:{name:AzureIconName}){
 const common=<defs>
  <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f8fbff"/><stop offset=".48" stopColor="#cbd9ff"/><stop offset="1" stopColor="#7789d0"/></linearGradient>
  <linearGradient id="deep" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#697fc7"/><stop offset=".52" stopColor="#353d79"/><stop offset="1" stopColor="#20264e"/></linearGradient>
  <linearGradient id="cyan" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#9af5ff"/><stop offset=".48" stopColor="#35c9f4"/><stop offset="1" stopColor="#2384d4"/></linearGradient>
  <linearGradient id="horn" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#a8f6ff"/><stop offset=".5" stopColor="#37c8f3"/><stop offset="1" stopColor="#2585cf"/></linearGradient>
  <linearGradient id="pink" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffc4e2"/><stop offset="1" stopColor="#ee65b5"/></linearGradient>
  <filter id="shadow" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur in="SourceAlpha" stdDeviation="1.7"/><feOffset dy="2"/><feComponentTransfer><feFuncA type="linear" slope=".35"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 </defs>;
 const spot=<path d="M23 35c-5-4-9 1-8 7 1 4 7 5 11 2 3-3 1-7-3-9zm20 8c-4-3-8 0-8 4 0 4 5 6 9 3 3-2 2-5-1-7z" fill="#353b72" opacity=".9"/>;
 const art:Record<AzureIconName,any>={
 home:<><Horns/><path d="M8 31 32 12l24 19v24H8z" fill="url(#glass)" stroke="#27305f" strokeWidth="4" strokeLinejoin="round"/><path d="M6 31 32 10l26 21-5 6-21-17L11 37z" fill="#fff" stroke="#27305f" strokeWidth="3" strokeLinejoin="round"/><path d="M26 55V39h12v16" fill="url(#deep)" stroke="#27305f" strokeWidth="3"/><rect x="40" y="34" width="9" height="9" rx="2" fill="url(#cyan)" stroke="#fff" strokeWidth="1.5"/>{spot}<path d="M16 18l5-4M43 20l5 4" stroke="#fff" strokeWidth="2.5" strokeLinecap="round"/></>,
 projects:<><Horns/><path d="M8 20h19l5 6h24v28H8z" fill="url(#glass)" stroke="#27305f" strokeWidth="4" strokeLinejoin="round"/><path d="M8 28h48v7H8z" fill="url(#cyan)" stroke="#27305f" strokeWidth="2.5"/>{spot}<path d="M20 40h23" stroke="#fff" strokeWidth="3" strokeLinecap="round"/><path d="M20 46h15" stroke="#d8f7ff" strokeWidth="2.5" strokeLinecap="round"/></>,
 tasks:<><Horns/><rect x="13" y="13" width="38" height="46" rx="7" fill="url(#glass)" stroke="#27305f" strokeWidth="4"/><rect x="23" y="8" width="18" height="10" rx="4" fill="url(#cyan)" stroke="#27305f" strokeWidth="3"/><path d="m20 29 3 3 6-7m-9 16 3 3 6-7" fill="none" stroke="#238fc9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><path d="M34 29h10m-10 15h10" stroke="#fff" strokeWidth="3" strokeLinecap="round"/>{spot}</>,
 ideas:<><Horns/><path d="M22 40c-1-5-7-8-7-17a17 17 0 0 1 34 0c0 9-6 12-7 17l-3 5H25z" fill="url(#glass)" stroke="#27305f" strokeWidth="4"/><path d="M25 45h14v7H25z" fill="url(#cyan)" stroke="#27305f" strokeWidth="3"/><path d="M27 56h10" stroke="#fff" strokeWidth="3" strokeLinecap="round"/><path d="M32 14v13m-7-7 7 7 7-7" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></>,
 waiting:<><Horns/><circle cx="32" cy="34" r="21" fill="url(#glass)" stroke="#27305f" strokeWidth="4"/><circle cx="32" cy="34" r="15" fill="url(#deep)" stroke="#fff" strokeWidth="2"/><path d="M32 23v12l8 5" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/><path d="M11 26 7 23m46 3 4-3" stroke="#65e6ff" strokeWidth="3" strokeLinecap="round"/></>,
 finances:<><Horns/><path d="M22 15h20l-2 7 7 7v27c0 4-3 6-7 6H24c-4 0-7-2-7-6V29l7-7z" fill="url(#glass)" stroke="#27305f" strokeWidth="4" strokeLinejoin="round"/><path d="M24 14h16v7H24z" fill="url(#cyan)" stroke="#27305f" strokeWidth="3"/>{spot}<path d="M42 31c8 1 11 8 7 15-3 5-10 3-13-2-3-6 0-12 6-13z" fill="url(#pink)" stroke="#fff" strokeWidth="2.5"/><path d="M43 36c2 3 4 4 6 5" stroke="#fff" strokeWidth="2" strokeLinecap="round"/></>,
 collection:<><Horns/><rect x="9" y="27" width="46" height="29" rx="7" fill="url(#glass)" stroke="#27305f" strokeWidth="4"/><path d="M15 28v-7h34v7" fill="url(#cyan)" stroke="#27305f" strokeWidth="3"/><path d="M22 54V42c0-7 4-12 10-12s10 5 10 12v12" fill="url(#deep)" stroke="#fff" strokeWidth="2.5"/><circle cx="32" cy="40" r="5" fill="url(#glass)"/><path d="M15 34h6m22 0h6" stroke="#fff" strokeWidth="2.5" strokeLinecap="round"/></>,
 archive:<><Horns/><path d="M9 25h46v29a5 5 0 0 1-5 5H14a5 5 0 0 1-5-5z" fill="url(#glass)" stroke="#27305f" strokeWidth="4"/><path d="M6 19h52v12H6z" fill="url(#cyan)" stroke="#27305f" strokeWidth="3"/><path d="M26 32h12v8H26z" fill="url(#deep)" stroke="#fff" strokeWidth="2"/>{spot}</>,
 trash:<><Horns/><path d="M15 20h34l-3 38H18z" fill="url(#glass)" stroke="#27305f" strokeWidth="4" strokeLinejoin="round"/><path d="M11 20h42M24 13h16l3 7H21z" fill="url(#cyan)" stroke="#27305f" strokeWidth="3" strokeLinejoin="round"/><path d="M25 29v19m7-19v19m7-19v19" stroke="#fff" strokeWidth="3.5" strokeLinecap="round"/><path d="M18 26h28" stroke="#fff" strokeWidth="1.5" opacity=".8"/></>,
 settings:<><Horns/><path d="m32 10 6 3 6-2 5 6-2 6 4 5-2 7 2 6-5 6-6-2-6 4-6-4-6 2-5-6 2-6-4-6 2-7-2-5 5-6 6 2z" fill="url(#glass)" stroke="#27305f" strokeWidth="3.5" strokeLinejoin="round"/><circle cx="32" cy="34" r="13" fill="url(#deep)" stroke="#fff" strokeWidth="2.5"/><path d="M32 24c-5 7-8 10-8 14a8 8 0 0 0 16 0c0-4-3-7-8-14z" fill="url(#cyan)" stroke="#27305f" strokeWidth="2"/><path d="M29 40c1 2 3 3 5 2" stroke="#fff" strokeWidth="2" strokeLinecap="round"/></>,
 export:<><Horns/><path d="M13 26h38v29a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5z" fill="url(#glass)" stroke="#27305f" strokeWidth="4"/><path d="M32 10v31m-12-12 12 12 12-12" fill="none" stroke="url(#cyan)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/><path d="M20 48h24" stroke="#fff" strokeWidth="3" strokeLinecap="round"/>{spot}</>
 };
 return <>{common}{art[name]}</>;
}
export function AzureIcon({name,size=24,className,style}:{name:AzureIconName}&IconProps){
 return <svg className={className} width={size} height={size} viewBox="0 0 64 64" fill="none" role="img" aria-label={name} style={{display:'block',flex:'0 0 auto',overflow:'visible',filter:'drop-shadow(0 1px 1.5px rgba(37,47,91,.28))',...style}}><SvgArt name={name}/></svg>;
}
const make=(name:AzureIconName):ComponentType<IconProps>=>function AzureNamedIcon(props){return <AzureIcon name={name} {...props}/>};
export const AzureHomeIcon=make('home');
export const AzureProjectsIcon=make('projects');
export const AzureTasksIcon=make('tasks');
export const AzureIdeasIcon=make('ideas');
export const AzureWaitingIcon=make('waiting');
export const AzureFinancesIcon=make('finances');
export const AzureCollectionIcon=make('collection');
export const AzureArchiveIcon=make('archive');
export const AzureTrashIcon=make('trash');
export const AzureSettingsIcon=make('settings');
export const AzureExportIcon=make('export');
