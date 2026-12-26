import type {CSSProperties} from 'react';

export type AzureIconName='projects'|'tasks'|'ideas'|'waiting'|'finances'|'collection'|'archive'|'settings';
const paths:Record<AzureIconName,JSX.Element>={
 projects:<><path d="M5 9.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"/><path d="M3 12.5h18M7 9.5V7a2 2 0 0 1 2-2h6l2 2.5"/><path d="M9 16h6"/><path d="M7.5 3.5 9 1.8l1.5 1.7M13.5 3.5 15 1.8l1.5 1.7"/></>,
 tasks:<><rect x="4" y="4.5" width="16" height="18" rx="3"/><path d="M9 4.5V3a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M8 11l1.6 1.6L12 10M14 12h3M8 17l1.6 1.6L12 16M14 18h3"/></>,
 ideas:<><path d="M8 17.5c0-2-3-3.3-3-7a7 7 0 1 1 14 0c0 3.7-3 5-3 7"/><path d="M9 18h6M9.5 21h5M10 17.5v-2.2l2-2 2 2v2.2"/><path d="M12 0v2M2.8 4l1.5 1M21.2 4l-1.5 1"/></>,
 waiting:<><circle cx="12" cy="13" r="9"/><path d="M12 8v5l3.5 2M12 1v2M8 1h8"/><path d="M5 20 3.5 22M19 20l1.5 2"/></>,
 finances:<><path d="M4 5.5h15a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2h12"/><path d="M3 9h18M15 14h6v4h-6a2 2 0 0 1 0-4Z"/><path d="M7 1.5v3M11 1.5v3"/></>,
 collection:<><path d="M12 2.5c-4.5 0-8 3.4-8 8.2 0 5.2 3.4 10.8 8 10.8s8-5.6 8-10.8c0-4.8-3.5-8.2-8-8.2Z"/><path d="M7 8c1.2-1.2 2.2-1.2 3.4 0M13.6 8c1.2-1.2 2.2-1.2 3.4 0M9 14c1.8 1.5 4.2 1.5 6 0"/><path d="m8 2-1.5-1M16 2l1.5-1"/></>,
 archive:<><path d="M3 7h18v14H3zM2 3h20v4H2z"/><path d="M9 12h6M12 1v2M7 3 5.5 1.5M17 3l1.5-1.5"/></>,
 settings:<><path d="M12 2 14 4.2l3-.1.9 2.8 2.5 1.7-1 2.8 1 2.8-2.5 1.7-.9 2.8-3-.1L12 21l-2-2.2-3 .1-.9-2.8-2.5-1.7 1-2.8-1-2.8 2.5-1.7.9-2.8 3 .1Z"/><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/><path d="m12 0 1.3 2M4 4 6 5M20 4l-2 1"/></>
};
export function AzureIcon({name,size=28,className,style}:{name:AzureIconName;size?:number;className?:string;style?:CSSProperties}){
 return <svg className={className} style={style} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  <defs><linearGradient id="azure-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop stopColor="#75DDF8"/><stop offset=".55" stopColor="#7EA9F4"/><stop offset="1" stopColor="#B5A8F2"/></linearGradient></defs>
  <g stroke="url(#azure-icon-stroke)">{paths[name]}</g>
 </svg>;
}
