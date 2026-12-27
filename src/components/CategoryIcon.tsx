import type {SVGProps} from 'react';

export type CategoryIconName='shopping'|'creative'|'comfort';

export function CategoryIcon({name,...props}:{name:CategoryIconName}&SVGProps<SVGSVGElement>){
 return <svg {...props} viewBox="0 0 96 96" fill="none" role="img" aria-hidden="true">
  <defs>
   <linearGradient id="hornOuter" x1="16" y1="8" x2="39" y2="38" gradientUnits="userSpaceOnUse"><stop stopColor="#F7FFFF"/><stop offset=".32" stopColor="#58E5FF"/><stop offset=".72" stopColor="#087FCB"/><stop offset="1" stopColor="#252F83"/></linearGradient>
   <linearGradient id="hornInner" x1="20" y1="12" x2="34" y2="34" gradientUnits="userSpaceOnUse"><stop stopColor="#FFFFFF"/><stop offset=".48" stopColor="#A7F4FF"/><stop offset="1" stopColor="#20A7E7"/></linearGradient>
   <linearGradient id="body" x1="22" y1="28" x2="76" y2="82" gradientUnits="userSpaceOnUse"><stop stopColor="#FFFFFF"/><stop offset=".28" stopColor="#EAFBFF"/><stop offset=".68" stopColor="#9BDDF5"/><stop offset="1" stopColor="#398EC9"/></linearGradient>
   <linearGradient id="bodySide" x1="30" y1="38" x2="72" y2="79" gradientUnits="userSpaceOnUse"><stop stopColor="#B9F3FF"/><stop offset="1" stopColor="#3276B8"/></linearGradient>
   <linearGradient id="navy" x1="30" y1="36" x2="68" y2="78" gradientUnits="userSpaceOnUse"><stop stopColor="#FFFFFF"/><stop offset=".18" stopColor="#BDEFFF"/><stop offset=".55" stopColor="#4B9FD8"/><stop offset="1" stopColor="#17477F"/></linearGradient>
   <linearGradient id="aqua" x1="35" y1="30" x2="62" y2="69" gradientUnits="userSpaceOnUse"><stop stopColor="#EFFFFF"/><stop offset=".45" stopColor="#76E7FF"/><stop offset="1" stopColor="#1594D2"/></linearGradient>
   <linearGradient id="pink" x1="56" y1="18" x2="73" y2="37" gradientUnits="userSpaceOnUse"><stop stopColor="#FFFFFF"/><stop offset=".4" stopColor="#B8F5FF"/><stop offset="1" stopColor="#42BDEB"/></linearGradient>
   <filter id="softShadow" x="5" y="4" width="90" height="92" colorInterpolationFilters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="3.2"/><feOffset dy="3"/><feComponentTransfer><feFuncA type="linear" slope=".32"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
   <filter id="glow" x="0" y="0" width="96" height="96"><feGaussianBlur stdDeviation="2.2"/></filter>
  </defs>
  <g filter="url(#softShadow)" strokeLinejoin="round" strokeLinecap="round">
   <ellipse cx="49" cy="84" rx="27" ry="5" fill="#132D69" opacity=".18" filter="url(#glow)"/>
   <path d="M31 31C24 24 17 14 15 7c10 1 20 7 26 19" fill="url(#hornOuter)" stroke="#263D9B" strokeWidth="3.2"/>
   <path d="M65 31C72 24 79 14 81 7c-10 1-20 7-26 19" fill="url(#hornOuter)" stroke="#263D9B" strokeWidth="3.2"/>
   <path d="M21 13c5 3 10 8 14 14M75 13c-5 3-10 8-14 14" stroke="#F4FFFF" strokeWidth="3.2" opacity=".95"/>
   <path d="M26 30c4-7 13-11 22-11s18 4 22 11" fill="url(#body)" stroke="#233D91" strokeWidth="3.4"/>
   <path d="M29 31c5-5 12-8 19-8s14 3 19 8" stroke="#FFFFFF" strokeWidth="2.2" opacity=".9"/>
   {name==='shopping'&&<>
    <path d="M26 39Q26 34 32 34H64Q70 34 70 40L67 77Q66 82 61 82H35Q30 82 29 77L26 39Z" fill="#172F75" stroke="#233A91" strokeWidth="4"/>
    <path d="M29 39Q29 37 33 37H63Q67 37 67 41L64 75Q64 78 60 78H36Q33 78 32 75L29 39Z" fill="url(#body)" stroke="#F7FFFF" strokeWidth="2.5"/>
    <path d="M38 39V32Q38 25 48 25Q58 25 58 32V39" stroke="#1B4D94" strokeWidth="5.5"/>
    <path d="M40 38V32Q40 28 48 28Q56 28 56 32V38" stroke="#DDFBFF" strokeWidth="2.5"/>
    <path d="m37 52 11 8 11-8" stroke="#087DBB" strokeWidth="5"/>
    <path d="m38 51 10 7 10-7" stroke="#DDFBFF" strokeWidth="1.8"/>
    <path d="M34 44h28" stroke="#FFFFFF" strokeWidth="2" opacity=".8"/>
   </>}
   {name==='creative'&&<>
    <path d="M49 35C30 35 20 47 20 61c0 13 10 21 21 17 5-2 6-8 11-9 7-2 12 4 20-2 11-8 4-32-23-32Z" fill="#173478" stroke="#233A91" strokeWidth="4"/>
    <path d="M49 38C32 38 24 49 24 61c0 10 8 15 16 12 5-2 7-8 13-9 7-1 12 3 17-2 8-8 2-24-21-24Z" fill="url(#body)" stroke="#F4FFFF" strokeWidth="2.5"/>
    <path d="M29 54c5-8 15-12 25-10 9 1 14 7 15 13" stroke="#FFFFFF" strokeWidth="2.5" opacity=".9"/>
    <circle cx="37" cy="58" r="4.2" fill="#087DBB" stroke="#E9FCFF" strokeWidth="1.8"/>
    <circle cx="50" cy="51" r="4.2" fill="#39C7F0" stroke="#E9FCFF" strokeWidth="1.8"/>
    <circle cx="62" cy="60" r="4.2" fill="#3658A8" stroke="#E9FCFF" strokeWidth="1.8"/>
    <path d="m60 74 8 7" stroke="#1D4A8B" strokeWidth="4"/>
   </>}
   {name==='comfort'&&<>
    <path d="m18 53 30-25 30 25-5 6-25-20-25 20-5-6Z" fill="#173478" stroke="#233A91" strokeWidth="3.5"/>
    <path d="m23 54 25-21 25 21v23H23V54Z" fill="url(#body)" stroke="#F7FFFF" strokeWidth="2.8"/>
    <path d="M29 56 48 40l19 16" stroke="#FFFFFF" strokeWidth="2.5" opacity=".95"/>
    <path d="M40 77V60Q40 57 44 57H53Q57 57 57 60V77" fill="url(#navy)" stroke="#1B4B91" strokeWidth="3"/>
    <path d="M44 77V61h9v16" stroke="#C9F7FF" strokeWidth="2"/>
    <path d="M62 48V39Q62 36 66 36H69V52" fill="url(#bodySide)" stroke="#1E4A8D" strokeWidth="2.5"/>
   </>}
   <path d="m73 24 3-8 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="url(#pink)" stroke="#287DBA" strokeWidth="2.2"/>
   <path d="m75 23 1-4 1 4 4 1-4 2-1 4-1-4-4-2 4-1Z" fill="#FFFFFF" opacity=".95"/>
  </g>
 </svg>;
}
