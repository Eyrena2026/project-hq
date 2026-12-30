import {useCallback,useEffect,useRef,useState,type KeyboardEvent as ReactKeyboardEvent,type ReactNode,type PointerEvent as ReactPointerEvent,type TouchEvent as ReactTouchEvent} from 'react';
import {ChevronLeft,ChevronRight,Image as ImageIcon,Search,X} from 'lucide-react';
import {money} from '../lib/format';
import {getNextShowcaseIndex,getShowcaseSwipeDirection,isShowcaseTap} from '../lib/showcase-carousel';
import type {ShowcaseImage} from '../types';

export function Heading({title,description,eyebrow='Раздел',action}:{title:string;description?:string;eyebrow?:string;action?:ReactNode}){return <div className="section-heading page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description&&<p>{description}</p>}</div>{action}</div>}

export function Stat({label,value,icon,tone='blue'}:{label:string;value:string|number;icon:ReactNode;tone?:string}){return <div className="stat-card"><div className={'stat-icon '+tone}>{icon}</div><div className="stat-value">{value}</div><div className="stat-label">{label}</div></div>}

export function Empty({title,description,action}:{title:string;description:string;action?:ReactNode}){return <div className="empty-state"><h3>{title}</h3><p>{description}</p>{action}</div>}

export function BudgetGauge({title,remaining,limit,large=false,detail,overage=0,tone='blue'}:{title:string;remaining:number;limit:number;large?:boolean;detail?:string;overage?:number;tone?:'blue'|'pink'}){
 const hasLimit=Number.isFinite(limit)&&limit>0;
 const pct=hasLimit?Math.round(remaining/limit*100):0;
 const arcPct=hasLimit?Math.max(0,Math.min(100,pct)):(remaining>0?100:0);
 return <div className={'budget-gauge budget-gauge-'+tone+(large?' budget-gauge-large':'')}>
  <div className="budget-gauge-title">{title}</div>
  <svg className="gauge-svg" viewBox="0 0 180 104" role="img" aria-label={title+': факт '+money(remaining)+(hasLimit?' из бюджета '+money(limit):', бюджет не задан')}>
   <path className="gauge-track" d="M 18 90 A 72 72 0 0 1 162 90" pathLength="100"/>
   <path className="gauge-progress" d="M 18 90 A 72 72 0 0 1 162 90" pathLength="100" strokeDasharray={arcPct+' 100'}/> {overage>0&&<path className="gauge-surplus" d="M 25 90 A 65 65 0 0 1 155 90" pathLength="100" strokeDasharray={Math.min(100,overage/Math.max(1,limit)*100)+' 100'}/>} 
   <text className="gauge-percent" x="90" y="76" textAnchor="middle">{hasLimit?pct+'%':'∞'}</text>
  </svg>
  <div className="gauge-amount">{money(remaining)} <span>{hasLimit?'/ '+money(limit):'без бюджета'}</span></div>
  {detail&&<div className="gauge-detail">{detail}</div>}
 </div>;
}

export function ShowcaseGallery({images,title='Витрина',description='Изображения, которые хочется держать на виду.',emptyTitle='Витрина пока пуста',emptyDescription='Добавь арты, фотографии коллекции и другие изображения.',onRegisterBackHandler}:{images:ShowcaseImage[];title?:string;description?:string;emptyTitle?:string;emptyDescription?:string;onRegisterBackHandler?:(handler:()=>boolean)=>()=>void}){
 const [activeIndex,setActiveIndex]=useState(0);
 const [lightboxOpen,setLightboxOpen]=useState(false);
 const touchStart=useRef<number|null>(null);
 const imagePointerStart=useRef<{x:number;y:number}|null>(null);
 const suppressImageClick=useRef(false);
 useEffect(()=>{setActiveIndex(current=>Math.min(current,Math.max(0,images.length-1)))},[images.length]);
 const move=useCallback((direction:number)=>{if(images.length<2)return;setActiveIndex(current=>getNextShowcaseIndex(current,direction,images.length))},[images.length]);
 const onTouchStart=(event:ReactTouchEvent<HTMLDivElement>)=>{touchStart.current=event.changedTouches[0]?.clientX??null};
 const onTouchEnd=(event:ReactTouchEvent<HTMLDivElement>)=>{const start=touchStart.current;touchStart.current=null;if(start===null)return;const delta=(event.changedTouches[0]?.clientX??start)-start;const direction=getShowcaseSwipeDirection(delta);if(direction!==null)move(direction)};
 const onKeyDown=(event:ReactKeyboardEvent<HTMLDivElement>)=>{if(lightboxOpen)return;if(event.key==='ArrowRight'){event.preventDefault();move(1)}else if(event.key==='ArrowLeft'){event.preventDefault();move(-1)}};
 const closeLightbox=useCallback(()=>{
  setLightboxOpen(false);
  if(window.history.state?.showcaseLightbox===true)window.history.back();
 },[]);
 useEffect(()=>{
  if(!lightboxOpen)return;
  window.history.pushState({...window.history.state,showcaseLightbox:true},'');
  const onPopState=()=>setLightboxOpen(false);
  const onWindowKeyDown=(event:KeyboardEvent)=>{
   if(event.key==='Escape'){event.preventDefault();closeLightbox()}
   else if(event.key==='ArrowRight'){event.preventDefault();move(1)}
   else if(event.key==='ArrowLeft'){event.preventDefault();move(-1)}
  };
  window.addEventListener('popstate',onPopState);
  window.addEventListener('keydown',onWindowKeyDown);
  return()=>{window.removeEventListener('popstate',onPopState);window.removeEventListener('keydown',onWindowKeyDown)};
 },[lightboxOpen,closeLightbox,move]);
 useEffect(()=>{
  if(!lightboxOpen||!onRegisterBackHandler)return;
  return onRegisterBackHandler(()=>{closeLightbox();return true});
 },[lightboxOpen,onRegisterBackHandler,closeLightbox]);
 const current=images[activeIndex];
 const handleImagePointerDown=(event:ReactPointerEvent<HTMLButtonElement>)=>{
  imagePointerStart.current={x:event.clientX,y:event.clientY};
  suppressImageClick.current=false;
 };
 const handleImagePointerMove=(event:ReactPointerEvent<HTMLButtonElement>)=>{
  const start=imagePointerStart.current;
  if(start&&!isShowcaseTap(event.clientX-start.x,event.clientY-start.y))suppressImageClick.current=true;
 };
 const handleImagePointerUp=()=>{imagePointerStart.current=null};
 const handleImageClick=()=>{
  if(suppressImageClick.current){suppressImageClick.current=false;return}
  setLightboxOpen(true);
 };
 return <>
  <section className="showcase-gallery" aria-label="Витрина">
   <svg className="showcase-header-outline" viewBox="0 0 360 64" preserveAspectRatio="none" aria-hidden="true" focusable="false" shapeRendering="geometricPrecision">
    <path d="M0 0H360V64Q360 40 336 40H328C328.75 28.75 322 17.5 308.5 12.25C301.75 9.625 295 8.875 289 9.625C294.25 13.75 296.5 19 294.25 25C292 31 286.75 35.5 280 40H80C73.25 35.5 68 31 65.75 25C63.5 19 65.75 13.75 71 9.625C65 8.875 58.25 9.625 51.5 12.25C38 17.5 31.25 28.75 32 40H24Q0 40 0 64Z" fill="#f8fcff"/>
    <g fill="#9bb4c7">
     <path d="M24 8C29 3 38 4 41 10C44 16 38 22 31 22C24 22 19 15 24 8Z" fill-opacity=".18"/>
     <path d="M46 2C51 -1 57 2 56 7C55 12 49 13 46 9C43 6 43 4 46 2Z" fill-opacity=".13"/>
     <path d="M318 10C324 4 334 5 338 12C342 19 336 25 329 24C321 23 314 16 318 10Z" fill-opacity=".18"/>
     <path d="M301 2C306 -1 312 3 311 8C310 13 304 13 301 9C299 6 299 4 301 2Z" fill-opacity=".13"/>
    </g>
    <path d="M0 64Q0 40 24 40H32C31.25 28.75 38 17.5 51.5 12.25C58.25 9.625 65 8.875 71 9.625C65.75 13.75 63.5 19 65.75 25C68 31 73.25 35.5 80 40H280C286.75 35.5 292 31 294.25 25C296.5 19 294.25 13.75 289 9.625C295 8.875 301.75 9.625 308.5 12.25C322 17.5 328.75 28.75 328 40H336Q360 40 360 64" fill="none" stroke="#9aafc0" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
   </svg>
     <div className="showcase-heading">
    <div><h2>{title}</h2><p>{description}</p></div>
   </div>
   <div className="showcase-stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onKeyDown={onKeyDown} tabIndex={images.length>1?0:undefined} role="group" aria-roledescription="карусель" aria-label="Фотографии витрины">
    {current?<>
     <div className="showcase-frame">
      <div className="showcase-backdrop" aria-hidden="true"><img src={current.src} alt="" draggable={false}/></div>
      <span className="showcase-inner-corner showcase-inner-corner-tl" aria-hidden="true"/>
      <span className="showcase-inner-corner showcase-inner-corner-tr" aria-hidden="true"/>
      <span className="showcase-inner-corner showcase-inner-corner-bl" aria-hidden="true"/>
      <span className="showcase-inner-corner showcase-inner-corner-br" aria-hidden="true"/>
     <button type="button" className="showcase-image-trigger" onPointerDown={handleImagePointerDown} onPointerMove={handleImagePointerMove} onPointerUp={handleImagePointerUp} onPointerCancel={handleImagePointerUp} onClick={handleImageClick} aria-label="Открыть изображение на весь экран">
      <img className="showcase-image" src={current.src} alt={current.name||'Изображение витрины'} draggable={false}/>
     </button>
     {images.length>1&&<>
      <button type="button" className="showcase-arrow showcase-arrow-left" onClick={event=>{event.stopPropagation();move(-1)}} aria-label="Предыдущее фото"><ChevronLeft size={24}/></button>
      <button type="button" className="showcase-arrow showcase-arrow-right" onClick={event=>{event.stopPropagation();move(1)}} aria-label="Следующее фото"><ChevronRight size={24}/></button>
      <div className="showcase-counter" aria-label={'Изображение '+(activeIndex+1)+' из '+images.length}>
       <svg className="showcase-counter-shape" viewBox="0 0 72 70" aria-hidden="true" focusable="false">
        <path fill="#f4e4a7" stroke="#71899d" strokeWidth="2.2" strokeLinejoin="round" d="M9 28Q9 20 17 17L27 14L29 8Q30 3 36 3Q42 3 43 8L45 14L55 17Q63 20 63 28V56Q63 65 54 65H18Q9 65 9 56Z"/>
        <circle cx="36" cy="9" r="4.1" fill="#e9f2f7" stroke="#71899d" strokeWidth="1.8"/>
       </svg>
       <span>{(activeIndex+1)+'/'+images.length}</span>
      </div>
      <div className="showcase-dots" aria-label="Выбор изображения">{images.map((image,index)=><button key={image.id} type="button" className={'showcase-dot'+(index===activeIndex?' active':'')} onClick={event=>{event.stopPropagation();setActiveIndex(index)}} aria-label={'Показать фото '+(index+1)} aria-current={index===activeIndex?'true':undefined}/>)}</div>
     </>}
     </div>
    </>:<div className="showcase-empty">
     <div className="showcase-empty-icon"><ImageIcon size={34}/></div><h3>{emptyTitle}</h3>
     <p>{emptyDescription}</p>
    </div>}
   </div>
  </section>
  {lightboxOpen&&current&&<div className="showcase-lightbox" role="dialog" aria-modal="true" aria-label="Полноэкранный просмотр изображения" onClick={event=>{if(event.target===event.currentTarget)closeLightbox()}}>
   <div className="showcase-lightbox-backdrop" aria-hidden="true"><img src={current.src} alt="" draggable={false}/></div>
   <button type="button" className="showcase-lightbox-close" onClick={event=>{event.stopPropagation();closeLightbox()}} aria-label="Закрыть полноэкранный просмотр"><X size={24}/></button>
   <div className="showcase-lightbox-stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
    <img className="showcase-lightbox-image" src={current.src} alt={current.name||'Изображение витрины'} draggable={false} onClick={event=>event.stopPropagation()}/>
    {images.length>1&&<>
     <button type="button" className="showcase-lightbox-arrow showcase-lightbox-arrow-left" onClick={event=>{event.stopPropagation();move(-1)}} aria-label="Предыдущее фото"><ChevronLeft size={28}/></button>
     <button type="button" className="showcase-lightbox-arrow showcase-lightbox-arrow-right" onClick={event=>{event.stopPropagation();move(1)}} aria-label="Следующее фото"><ChevronRight size={28}/></button>
     <div className="showcase-lightbox-counter">{activeIndex+1} / {images.length}</div>
    </>}
   </div>
  </div>}
 </>;
}

export function SearchField({value,onChange}:{value:string;onChange:(s:string)=>void}){return <label className="search-box"><Search size={17}/><input value={value} onChange={e=>onChange(e.target.value)} placeholder="Поиск…"/></label>}
