import type {SVGProps} from 'react';

export type CategoryIconName='shopping'|'creative'|'comfort';

export function CategoryIcon({name,...props}:{name:CategoryIconName}&SVGProps<SVGSVGElement>){
 const common={viewBox:'0 0 64 64',fill:'none',stroke:'currentColor',strokeWidth:2.8,strokeLinecap:'round' as const,strokeLinejoin:'round' as const,...props};
 return <svg {...common}>
  <path d="M18 15 11 5q-2-3 2-3 9 1 13 11M46 15l7-10q2-3-2-3-9 1-13 11" fill="#75DFFF" stroke="#2485C2" strokeWidth="2.4"/>
  <path d="M22 14q-4-3-6-7M42 14q4-3 6-7" stroke="#F7FFFF" strokeWidth="1.8"/>
  <path d="M32 14c-10 0-17 7-17 17v13c0 8 7 13 17 13s17-5 17-13V31c0-10-7-17-17-17Z" fill="#EAF9FF" stroke="#399BCB" strokeWidth="2.2"/>
  <path d="M20 30c3-5 8-7 12-7s9 2 12 7" stroke="#9ADDF5" strokeWidth="2"/>
  {name==='shopping'&&<g stroke="#187FB8"><path d="M20 29h24l-2 24H22l-2-24Z" fill="#BDEBFA"/><path d="M26 30v-4a6 6 0 0 1 12 0v4"/><path d="m25 38 7 5 7-5"/></g>}
  {name==='creative'&&<g stroke="#187FB8"><path d="M32 27c-10 0-17 7-17 15 0 7 6 11 12 8 3-2 2-6 5-7 3-2 7 1 11-2 6-5 0-14-11-14Z" fill="#BDEBFA"/><circle cx="25" cy="38" r="2" fill="#55C9ED"/><circle cx="32" cy="34" r="2" fill="#7B9FEA"/><circle cx="39" cy="38" r="2" fill="#55C9ED"/><path d="m42 48 5 5"/></g>}
  {name==='comfort'&&<g stroke="#187FB8"><path d="m17 37 15-12 15 12v16H17V37Z" fill="#BDEBFA"/><path d="M27 53V41h10v12"/><path d="M13 37 32 22l19 15"/><path d="M42 26v-6h5v10"/></g>}
  <path d="m46 18 2-5 2 5 5 2-5 2-2 5-2-5-5-2z" fill="#FFF" stroke="#65CFF2" strokeWidth="1.5"/>
 </svg>;
}