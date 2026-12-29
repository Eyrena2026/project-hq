import {useEffect,useRef,useState,type KeyboardEvent as ReactKeyboardEvent,type ReactNode,type TouchEvent as ReactTouchEvent} from 'react';
import {ChevronLeft,ChevronRight,Image as ImageIcon,Search} from 'lucide-react';
import {money} from '../lib/format';
import {getNextShowcaseIndex,getShowcaseSwipeDirection} from '../lib/showcase-carousel';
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

export function ShowcaseGallery({images,title='Витрина',description='Изображения, которые хочется держать на виду.',emptyTitle='Витрина пока пуста',emptyDescription='Добавь арты, фотографии коллекции и другие изображения.'}:{images:ShowcaseImage[];title?:string;description?:string;emptyTitle?:string;emptyDescription?:string}){
 const [activeIndex,setActiveIndex]=useState(0);
 const touchStart=useRef<number|null>(null);
 useEffect(()=>{setActiveIndex(current=>Math.min(current,Math.max(0,images.length-1)))},[images.length]);
 const move=(direction:number)=>{if(images.length<2)return;setActiveIndex(current=>getNextShowcaseIndex(current,direction,images.length))};
 const onTouchStart=(event:ReactTouchEvent<HTMLDivElement>)=>{touchStart.current=event.changedTouches[0]?.clientX??null};
 const onTouchEnd=(event:ReactTouchEvent<HTMLDivElement>)=>{const start=touchStart.current;touchStart.current=null;if(start===null)return;const delta=(event.changedTouches[0]?.clientX??start)-start;const direction=getShowcaseSwipeDirection(delta);if(direction!==null)move(direction)};
 const onKeyDown=(event:ReactKeyboardEvent<HTMLDivElement>)=>{if(event.key==='ArrowRight'){event.preventDefault();move(1)}else if(event.key==='ArrowLeft'){event.preventDefault();move(-1)}};
 const current=images[activeIndex];
 return <section className="showcase-gallery" aria-label="Витрина">
  <div className="showcase-heading">
   <div><h2>{title}</h2><p>{description}</p></div>
  </div>
  <div className="showcase-stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onKeyDown={onKeyDown} tabIndex={images.length>1?0:undefined} role="group" aria-roledescription="карусель" aria-label="Фотографии витрины">
   {current?<>
    <div className="showcase-backdrop" aria-hidden="true"><img src={current.src} alt="" draggable={false}/></div>
    <img className="showcase-image" src={current.src} alt={current.name||'Изображение витрины'} draggable={false}/>
    {images.length>1&&<>
     <button type="button" className="showcase-arrow showcase-arrow-left" onClick={()=>move(-1)} aria-label="Предыдущее фото"><ChevronLeft size={24}/></button>
     <button type="button" className="showcase-arrow showcase-arrow-right" onClick={()=>move(1)} aria-label="Следующее фото"><ChevronRight size={24}/></button>
     <div className="showcase-counter">{activeIndex+1} / {images.length}</div>
     <div className="showcase-dots" aria-label="Выбор изображения">{images.map((image,index)=><button key={image.id} type="button" className={'showcase-dot'+(index===activeIndex?' active':'')} onClick={()=>setActiveIndex(index)} aria-label={'Показать фото '+(index+1)} aria-current={index===activeIndex?'true':undefined}/>)}</div>
    </>}
   </>:<div className="showcase-empty">
    <div className="showcase-empty-icon"><ImageIcon size={34}/></div><h3>{emptyTitle}</h3>
    <p>{emptyDescription}</p>
   </div>}
  </div>
 </section>;
}

export function SearchField({value,onChange}:{value:string;onChange:(s:string)=>void}){return <label className="search-box"><Search size={17}/><input value={value} onChange={e=>onChange(e.target.value)} placeholder="Поиск…"/></label>}
