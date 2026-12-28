import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react';
import {ArrowLeft,ChevronDown,ChevronUp,Image as ImageIcon,RotateCcw,Trash2,Upload} from 'lucide-react';
import {Heading} from '../../components/common';
import {compressImage} from '../../lib/images';
import {getPinchZoom,moveCropPosition} from '../../lib/image-crop';
import {MAX_SHOWCASE_IMAGES,MAX_SHOWCASE_IMAGE_CHARS,MAX_SHOWCASE_TOTAL_CHARS} from '../../lib/image-limits';
import {CropImage} from '../../components/CropImage';
import {HeaderComposition} from './HeaderComposition';
import {defaultHeaderConfig,defaultLogoConfig} from './model';
import type {HeaderConfig,LogoConfig} from './model';
import type {ShowcaseImage} from '../../types';

export function PersonalizationPage({config,onSave,logoConfig,onSaveLogo,showcaseImages,onSaveShowcase,loaded,onBack}:{config:HeaderConfig;onSave:(value:HeaderConfig)=>Promise<void>;logoConfig:LogoConfig;onSaveLogo:(value:LogoConfig)=>Promise<void>;showcaseImages:ShowcaseImage[];onSaveShowcase:(value:ShowcaseImage[])=>Promise<void>;loaded:boolean;onBack:()=>void}){
 const [draft,setDraft]=useState<HeaderConfig>(config),[busy,setBusy]=useState(false),[headerSaving,setHeaderSaving]=useState(false),[error,setError]=useState('');
 const [logoDraft,setLogoDraft]=useState<LogoConfig>(logoConfig),[logoBusy,setLogoBusy]=useState(false),[logoSaving,setLogoSaving]=useState(false),[logoError,setLogoError]=useState('');
 const [galleryDraft,setGalleryDraft]=useState<ShowcaseImage[]>(showcaseImages),[galleryBusy,setGalleryBusy]=useState(false),[gallerySaved,setGallerySaved]=useState(true),[galleryError,setGalleryError]=useState('');
 useEffect(()=>{if(loaded){setGalleryDraft(showcaseImages);setGallerySaved(true)}},[loaded,showcaseImages]);
 const logoDragState=useRef<{pointerId:number;startX:number;startY:number;originX:number;originY:number}|null>(null);
 const beginLogoDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{if(!logoDraft.image)return;event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);logoDragState.current={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,originX:logoDraft.x,originY:logoDraft.y}};
 const moveLogoDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{const drag=logoDragState.current;if(!drag||drag.pointerId!==event.pointerId)return;const viewport=event.currentTarget;const imageRect=viewport.querySelector('img')?.getBoundingClientRect();if(!imageRect)return;const viewportWidth=viewport.clientWidth,viewportHeight=viewport.clientHeight;const deltaX=event.clientX-drag.startX,deltaY=event.clientY-drag.startY;const x=moveCropPosition(drag.originX,deltaX,imageRect.width-viewportWidth),y=moveCropPosition(drag.originY,deltaY,imageRect.height-viewportHeight);setLogoDraft(p=>({...p,x,y}))};
 const endLogoDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{if(logoDragState.current?.pointerId===event.pointerId)logoDragState.current=null};
 const chooseLogo=async(file?:File)=>{if(!file)return;if(!file.type.startsWith('image/')){setLogoError('Выбери файл изображения.');return}setLogoBusy(true);setLogoError('');try{const image=await compressImage(file);if(image.length>12000000)throw new Error('Файл слишком большой. Выбери изображение меньшего размера.');setLogoDraft(p=>({...p,image}))}catch(e){setLogoError(e instanceof Error?e.message:'Не удалось загрузить логотип.')}finally{setLogoBusy(false)}};
 const saveLogo=async()=>{if(!loaded){setLogoError('Настройки ещё загружаются.');return}setLogoSaving(true);setLogoError('');try{await onSaveLogo(logoDraft)}catch{setLogoError('Не удалось сохранить логотип. Попробуй ещё раз.')}finally{setLogoSaving(false)}};
 const activeHeaderPointers=useRef(new Map<number,{x:number;y:number}>());
 const headerGestureStart=useRef<{mode:'drag'|'pinch';x:number;y:number;originX:number;originY:number;zoom:number;distance:number}|null>(null);
 const pointerDistance=(points:Map<number,{x:number;y:number}>)=>{const values=[...points.values()];if(values.length<2)return 0;return Math.hypot(values[0].x-values[1].x,values[0].y-values[1].y)};
 const beginDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{
  if(!draft.image)return;
  event.preventDefault();
  try{event.currentTarget.setPointerCapture(event.pointerId)}catch{/* Pointer capture may be unavailable in embedded webviews. */}
  activeHeaderPointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(activeHeaderPointers.current.size>=2){
   headerGestureStart.current={mode:'pinch',x:0,y:0,originX:draft.x,originY:draft.y,zoom:draft.zoom,distance:pointerDistance(activeHeaderPointers.current)};
  }else{
   headerGestureStart.current={mode:'drag',x:event.clientX,y:event.clientY,originX:draft.x,originY:draft.y,zoom:draft.zoom,distance:0};
  }
 };
 const moveDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{
  if(!activeHeaderPointers.current.has(event.pointerId))return;
  event.preventDefault();
  activeHeaderPointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
  const gesture=headerGestureStart.current;
  if(!gesture)return;
  if(activeHeaderPointers.current.size>=2){
   const distance=pointerDistance(activeHeaderPointers.current);
   if(gesture.distance>0&&distance>0){
    const zoom=getPinchZoom(gesture.zoom,gesture.distance,distance,1,2.5);
    setDraft(current=>({...current,zoom}));
   }
   return;
  }
  const viewport=event.currentTarget;
  const image=viewport.querySelector<HTMLImageElement>('.crop-image');
  if(!image)return;
  const imageRect=image.getBoundingClientRect(),viewportRect=viewport.getBoundingClientRect();
  const x=moveCropPosition(gesture.originX,event.clientX-gesture.x,Math.max(0,imageRect.width-viewportRect.width));
  const y=moveCropPosition(gesture.originY,event.clientY-gesture.y,Math.max(0,imageRect.height-viewportRect.height));
  setDraft(current=>({...current,x,y}));
 };
 const endDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{
  activeHeaderPointers.current.delete(event.pointerId);
  if(activeHeaderPointers.current.size===0){headerGestureStart.current=null;return}
  const remaining=activeHeaderPointers.current.values().next().value as {x:number;y:number}|undefined;
  if(remaining)headerGestureStart.current={mode:'drag',x:remaining.x,y:remaining.y,originX:draft.x,originY:draft.y,zoom:draft.zoom,distance:0};
 };
 const choose=async(file?:File)=>{if(!file)return;if(!file.type.startsWith('image/')){setError('Выбери файл изображения.');return}setBusy(true);setError('');try{const image=await compressImage(file);if(image.length>12000000)throw new Error('Файл слишком большой. Выбери изображение меньшего размера.');setDraft(p=>({...p,image}))}catch(e){setError(e instanceof Error?e.message:'Не удалось загрузить изображение.')}finally{setBusy(false)}};
 const addShowcaseImages=async(files:FileList|null)=>{if(!files?.length)return;setGalleryError('');const available=MAX_SHOWCASE_IMAGES-galleryDraft.length;if(available<=0){setGalleryError('В витрине уже максимальное количество фотографий.');return}setGalleryBusy(true);let totalChars=galleryDraft.reduce((sum,item)=>sum+item.src.length,0);const added:ShowcaseImage[]=[];const problems:string[]=[];const selected=Array.from(files).slice(0,available);for(const file of selected){if(!file.type.startsWith('image/')){problems.push(file.name+': неподдерживаемый тип файла');continue}try{const src=await compressImage(file);if(src.length>MAX_SHOWCASE_IMAGE_CHARS)throw new Error('после сжатия файл всё ещё слишком большой');if(totalChars+src.length>MAX_SHOWCASE_TOTAL_CHARS)throw new Error('достигнут лимит объёма витрины');added.push({id:crypto.randomUUID(),src,name:file.name||'Изображение'});totalChars+=src.length}catch(e){problems.push(file.name+': '+(e instanceof Error?e.message:'не удалось обработать изображение'))}}if(added.length){setGalleryDraft(current=>[...current,...added]);setGallerySaved(false)}if(files.length>available)problems.push('Добавлены первые '+available+' файлов: достигнут лимит '+MAX_SHOWCASE_IMAGES+' изображений');setGalleryError(problems.length?problems.join('. ')+'.':'');setGalleryBusy(false)};
 const moveShowcaseImage=(index:number,direction:number)=>{setGallerySaved(false);setGalleryDraft(current=>{const next=[...current],target=index+direction;if(target<0||target>=next.length)return current;[next[index],next[target]]=[next[target],next[index]];return next})};
 const saveHeader=async()=>{if(!loaded){setError('Настройки ещё загружаются.');return}setHeaderSaving(true);setError('');try{await onSave(draft)}catch{setError('Не удалось сохранить шапку. Попробуй ещё раз.')}finally{setHeaderSaving(false)}};
 const saveGallery=async()=>{if(!loaded){setGalleryError('Настройки ещё загружаются.');return}setGalleryBusy(true);setGalleryError('');try{await onSaveShowcase(galleryDraft);setGallerySaved(true)}catch{setGalleryError('Не удалось сохранить витрину. Попробуй ещё раз.')}finally{setGalleryBusy(false)}};
 return <><button className="secondary-button personalization-back" onClick={onBack}><ArrowLeft size={16}/> Назад</button>
 <Heading eyebrow="Внешний вид" title="Персонализация" description="Настрой изображение шапки, логотип и витрину."/>
 <section className="personalization-section"><div className="personalization-label"><ImageIcon size={18}/><b>Шапка</b></div>
 <div className="header-preview"><HeaderComposition config={draft} logoConfig={logoDraft} preview dragHandlers={{onPointerDown:beginDrag,onPointerMove:moveDrag,onPointerUp:endDrag,onPointerCancel:endDrag}}/></div>
 {draft.image&&<p className="personalization-hint">Перетаскивай изображение прямо в предпросмотре или используй точные ползунки ниже.</p>}
 <label className="upload-image-button"><Upload size={17}/>{busy?'Обработка…':draft.image?'Заменить изображение':'Выбрать изображение'}<input type="file" accept="image/*" onChange={e=>{void choose(e.target.files?.[0]);e.currentTarget.value=''}} hidden/></label>
 {draft.image ? <div className="personalization-controls"><label className="personalization-control"><span>Масштаб <b>{draft.zoom.toFixed(2)}×</b></span><input type="range" min="1" max="2.5" step="0.05" value={draft.zoom} onChange={e=>setDraft(p=>({...p,zoom:Number(e.target.value)}))}/></label><label className="personalization-control"><span>Положение по горизонтали <b>{draft.x}%</b></span><input type="range" min="0" max="100" value={draft.x} onChange={e=>setDraft(p=>({...p,x:Number(e.target.value)}))}/></label><label className="personalization-control"><span>Положение по вертикали <b>{draft.y}%</b></span><input type="range" min="0" max="100" value={draft.y} onChange={e=>setDraft(p=>({...p,y:Number(e.target.value)}))}/></label></div> : null}
 <div className="personalization-header-actions"><button className="secondary-button" onClick={()=>{setDraft(defaultHeaderConfig);setError('')}} disabled={busy||headerSaving}><RotateCcw size={15}/> Сбросить шапку</button><button className="primary-button" onClick={saveHeader} disabled={busy||headerSaving||!loaded}>{headerSaving?'Сохраняю…':'Сохранить шапку'}</button></div>
 {error&&<p className="form-error">{error}</p>}
 </section>
 <section className="personalization-section logo-personalization">
  <div className="personalization-label"><ImageIcon size={18}/><b>Логотип приложения</b></div>
  <p className="personalization-hint">Выбери изображение для значка приложения. Перемещай его в окне предпросмотра и настрой масштаб ползунками.</p>
  <div className="logo-preview-wrap">
   <div className="logo-preview-stage is-draggable" onPointerDown={beginLogoDrag} onPointerMove={moveLogoDrag} onPointerUp={endLogoDrag} onPointerCancel={endLogoDrag}>
    {logoDraft.image?<CropImage key={logoDraft.image} src={logoDraft.image} x={logoDraft.x} y={logoDraft.y} zoom={logoDraft.zoom}/>:<span>♉</span>}
   </div>
   <span className="logo-preview-caption">Предпросмотр логотипа</span>
  </div>
  <label className="upload-image-button"><Upload size={17}/>{logoBusy?'Обработка…':logoDraft.image?'Заменить изображение':'Выбрать изображение'}<input type="file" accept="image/*" onChange={e=>{void chooseLogo(e.target.files?.[0]);e.currentTarget.value=''}} hidden/></label>
  {logoDraft.image?<div className="personalization-controls">
   <label className="personalization-control"><span>Масштаб <b>{logoDraft.zoom.toFixed(2)}×</b></span><input type="range" min="1" max="3" step="0.05" value={logoDraft.zoom} onChange={e=>setLogoDraft(p=>({...p,zoom:Number(e.target.value)}))}/></label>
   <label className="personalization-control"><span>Положение по горизонтали <b>{logoDraft.x}%</b></span><input type="range" min="0" max="100" value={logoDraft.x} onChange={e=>setLogoDraft(p=>({...p,x:Number(e.target.value)}))}/></label>
   <label className="personalization-control"><span>Положение по вертикали <b>{logoDraft.y}%</b></span><input type="range" min="0" max="100" value={logoDraft.y} onChange={e=>setLogoDraft(p=>({...p,y:Number(e.target.value)}))}/></label></div>:null}
  <div className="personalization-header-actions">
   <button className="secondary-button" onClick={()=>setLogoDraft(defaultLogoConfig)} disabled={logoBusy||logoSaving}><RotateCcw size={15}/> Сбросить логотип</button>
   <button className="primary-button" onClick={saveLogo} disabled={logoBusy||logoSaving||!loaded}>{logoSaving?'Сохраняю…':'Сохранить логотип'}</button>
  </div>
  {logoError&&<p className="form-error">{logoError}</p>}
 </section>
 <section className="personalization-section showcase-personalization">
  <div className="personalization-label"><ImageIcon size={18}/><b>Витрина</b></div>
  <p className="personalization-hint">Добавляй арты, фотографии коллекции и другие изображения. На главной их можно листать свайпом. Все файлы сохраняются только на этом устройстве.</p>
  {!loaded?<div className="subtle-note">Загружаю сохранённую витрину…</div>:<>
   <div className="showcase-gallery-toolbar"><span>Добавлено: <b>{galleryDraft.length}</b> / {MAX_SHOWCASE_IMAGES}</span>
    <label className={'upload-image-button showcase-upload'+(galleryBusy||galleryDraft.length>=MAX_SHOWCASE_IMAGES?' disabled':'')}><Upload size={16}/>{galleryBusy?'Обрабатываю…':'Добавить изображения'}<input type="file" accept="image/*" multiple disabled={galleryBusy||galleryDraft.length>=MAX_SHOWCASE_IMAGES} onChange={e=>{void addShowcaseImages(e.target.files);e.currentTarget.value=''}} hidden/></label>
   </div>
   {galleryDraft.length?<div className="showcase-management-grid">{galleryDraft.map((photo,index)=><article className="showcase-photo-card" key={photo.id}>
    <div className="showcase-photo-thumb"><img src={photo.src} alt={photo.name||'Изображение витрины'} loading="lazy"/></div>
    <div className="showcase-photo-name" title={photo.name}>{photo.name||'Изображение'}</div>
    <div className="showcase-photo-actions">
     <button type="button" className="photo-order-button" onClick={()=>moveShowcaseImage(index,-1)} disabled={index===0} aria-label="Переместить выше"><ChevronUp size={15}/></button>
     <button type="button" className="photo-order-button" onClick={()=>moveShowcaseImage(index,1)} disabled={index===galleryDraft.length-1} aria-label="Переместить ниже"><ChevronDown size={15}/></button>
     <button type="button" className="photo-remove-button" onClick={()=>{setGallerySaved(false);setGalleryDraft(current=>current.filter(item=>item.id!==photo.id))}} aria-label={'Удалить '+(photo.name||'изображение')}><Trash2 size={15}/><span>Удалить</span></button>
    </div>
   </article>)}</div>:<div className="showcase-management-empty"><ImageIcon size={25}/><b>Пока нет фотографий</b><span>Выбери одно или несколько изображений.</span></div>}
   <p className="personalization-hint">До {MAX_SHOWCASE_IMAGES} изображений. Файлы сжимаются автоматически; общий объём — до {Math.round(MAX_SHOWCASE_TOTAL_CHARS/1_000_000)} МБ.</p>
   <div className="personalization-gallery-actions"><button className="primary-button" onClick={saveGallery} disabled={galleryBusy||gallerySaved||!loaded}>{galleryBusy?'Сохраняю…':'Сохранить витрину'}</button></div>
  </>}
  {galleryError&&<p className="form-error">{galleryError}</p>}
 </section>
 <p className="subtle-note">Шапка и витрина хранятся локально на этом устройстве в IndexedDB. Они не загружаются в интернет.</p></>;
}
