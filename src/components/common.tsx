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
   <svg className="showcase-outer-cap" viewBox="0 0 360 46" preserveAspectRatio="none" aria-hidden="true" focusable="false" shapeRendering="geometricPrecision">
    <path d="M0 46 C0 32.19 11.19 22.08 25 22.08 H25.18 C24.7 14.88 29.02 7.68 37.66 4.32 C41.98 2.64 46.3 2.16 50.14 2.64 C46.78 5.28 45.34 8.64 46.78 12.48 C48.22 16.32 51.58 19.2 55.9 22.08 H304.1 C308.42 19.2 311.78 16.32 313.22 12.48 C314.66 8.64 313.22 5.28 309.86 2.64 C313.7 2.16 318.02 2.64 322.34 4.32 C330.98 7.68 335.3 14.88 334.82 22.08 H335 C348.81 22.08 360 32.27 360 46 V46 Z" fill="#f8fcff"/>
    <path d="M0 46 C0 32.19 11.19 22.08 25 22.08 H25.18 C24.7 14.88 29.02 7.68 37.66 4.32 C41.98 2.64 46.3 2.16 50.14 2.64 C46.78 5.28 45.34 8.64 46.78 12.48 C48.22 16.32 51.58 19.2 55.9 22.08 H304.1 C308.42 19.2 311.78 16.32 313.22 12.48 C314.66 8.64 313.22 5.28 309.86 2.64 C313.7 2.16 318.02 2.64 322.34 4.32 C330.98 7.68 335.3 14.88 334.82 22.08 H335 C348.81 22.08 360 32.27 360 46" fill="none" stroke="#9aafc0" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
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
