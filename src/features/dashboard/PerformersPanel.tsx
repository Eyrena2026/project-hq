import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react';
import {ExternalLink,Image as ImageIcon,Plus,Trash2,Users,X} from 'lucide-react';
import {compressImage} from '../../lib/images';
import {moveCropPosition} from '../../lib/image-crop';
import './PerformersPanel.css';
import {CropImage} from '../personalization/HeaderComposition';
import type {Performer} from '../../types';

type Draft={name:string;role:string;url:string;photo?:string;photoX:number;photoY:number;photoZoom:number};
const emptyDraft:Draft={name:'',role:'',url:'',photoX:50,photoY:50,photoZoom:1};

export function PerformersPanel({performers,loaded,onSave}:{performers:Performer[];loaded:boolean;onSave:(items:Performer[])=>Promise<void>}){
 const [items,setItems]=useState(performers);
 const [draft,setDraft]=useState<Draft>(emptyDraft);
 const [editingId,setEditingId]=useState<string|null>(null);
 const [opened,setOpened]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [pendingDelete,setPendingDelete]=useState<Performer|null>(null);
 const activePointers=useRef(new Map<number,{x:number;y:number}>());
 const gestureStart=useRef<{mode:'drag'|'pinch';x:number;y:number;originX:number;originY:number;zoom:number;distance:number}|null>(null);
 const pointerDistance=(points:Map<number,{x:number;y:number}>)=>{const values=[...points.values()];if(values.length<2)return 0;return Math.hypot(values[0].x-values[1].x,values[0].y-values[1].y)};
 const beginCropGesture=(event:ReactPointerEvent<HTMLDivElement>)=>{
  if(!draft.photo)return;event.preventDefault();
  try{event.currentTarget.setPointerCapture(event.pointerId)}catch{/* Capture may be unavailable in embedded webviews. */}
  activePointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(activePointers.current.size>=2){gestureStart.current={mode:'pinch',x:0,y:0,originX:draft.photoX,originY:draft.photoY,zoom:draft.photoZoom,distance:pointerDistance(activePointers.current)}}
  else gestureStart.current={mode:'drag',x:event.clientX,y:event.clientY,originX:draft.photoX,originY:draft.photoY,zoom:draft.photoZoom,distance:0};
 };
 const moveCropGesture=(event:ReactPointerEvent<HTMLDivElement>)=>{
  if(!activePointers.current.has(event.pointerId))return;event.preventDefault();
  activePointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
  const start=gestureStart.current;if(!start)return;
  if(activePointers.current.size>=2){
   const distance=pointerDistance(activePointers.current);if(start.distance>0&&distance>0){const zoom=Math.max(1,Math.min(3,start.zoom*distance/start.distance));setDraft(current=>({...current,photoZoom:zoom}))}
   return;
  }
  const image=event.currentTarget.querySelector<HTMLImageElement>('.crop-image');if(!image)return;
  const imageRect=image.getBoundingClientRect(),viewportRect=event.currentTarget.getBoundingClientRect();
  const x=moveCropPosition(start.originX,event.clientX-start.x,Math.max(0,imageRect.width-viewportRect.width));
  const y=moveCropPosition(start.originY,event.clientY-start.y,Math.max(0,imageRect.height-viewportRect.height));
  setDraft(current=>({...current,photoX:x,photoY:y}));
 };
 const endCropGesture=(event:ReactPointerEvent<HTMLDivElement>)=>{
  activePointers.current.delete(event.pointerId);
  if(activePointers.current.size===0){gestureStart.current=null;return}
  const remaining=activePointers.current.values().next().value as {x:number;y:number}|undefined;
  if(remaining)gestureStart.current={mode:'drag',x:remaining.x,y:remaining.y,originX:draft.photoX,originY:draft.photoY,zoom:draft.photoZoom,distance:0};
 };
 useEffect(()=>setItems(performers),[performers]);
 const beginAdd=()=>{setDraft(emptyDraft);setEditingId(null);setError('');setOpened(true)};
 const beginEdit=(item:Performer)=>{setDraft({name:item.name,role:item.role,url:item.url,photo:item.photo,photoX:item.photoX??50,photoY:item.photoY??50,photoZoom:item.photoZoom??1});setEditingId(item.id);setError('');setOpened(true)};
 const choosePhoto=async(file?:File)=>{if(!file)return;if(!file.type.startsWith('image/')){setError('Выбери файл изображения.');return}setBusy(true);setError('');try{const photo=await compressImage(file);if(photo.length>8_000_000)throw new Error('Изображение слишком большое. Выбери файл поменьше.');setDraft(p=>({...p,photo,photoX:50,photoY:50,photoZoom:1}))}catch(e){setError(e instanceof Error?e.message:'Не удалось обработать фотографию.')}finally{setBusy(false)}};
 const save=async()=>{const name=draft.name.trim();if(!name){setError('Укажи имя или название контакта.');return}let url=draft.url.trim();if(url.startsWith('@'))url='https://t.me/'+url.slice(1);else if(url&&!/^https?:\/\//i.test(url))url='https://'+url;if(url){try{const parsed=new URL(url);if(!['https:','http:'].includes(parsed.protocol))throw new Error();url=parsed.href}catch{setError('Укажи корректную ссылку, например https://t.me/username.');return}}
  const next:Performer={id:editingId||crypto.randomUUID(),name,role:draft.role.trim(),url,photo:draft.photo,photoX:draft.photoX,photoY:draft.photoY,photoZoom:draft.photoZoom};
  if(!editingId&&items.length>=30){setError('Можно сохранить не более 30 контактов.');return}
  const updated=editingId?items.map(item=>item.id===editingId?next:item):[...items,next];
  const totalPhotoChars=updated.reduce((sum,item)=>sum+(item.photo?.length||0),0);
  if(totalPhotoChars>32_000_000){setError('Общий объём фотографий контактов превышает 32 МБ. Уменьши размер или количество фото.');return}
  setBusy(true);setError('');try{await onSave(updated);setItems(updated);setOpened(false);setDraft(emptyDraft);setEditingId(null)}catch{setError('Не удалось сохранить контакт. Попробуй ещё раз.')}finally{setBusy(false)}
 };
 const remove=async()=>{if(!pendingDelete)return;const updated=items.filter(item=>item.id!==pendingDelete.id);setBusy(true);try{await onSave(updated);setItems(updated);setPendingDelete(null)}catch{setError('Не удалось удалить контакт.')}finally{setBusy(false)}};
 return <section className="performers-section">
  <div className="section-heading"><div><h2>Исполнители</h2><span>Люди и полезные контакты</span></div><button type="button" className="performers-add" onClick={beginAdd} disabled={!loaded||busy}><Plus size={16}/> Добавить</button></div>
  {!loaded?<div className="performers-empty">Загружаю контакты…</div>:items.length?<div className="performers-strip">{items.map(item=><article className="performer-card" key={item.id}>
   <button type="button" className="performer-edit" onClick={()=>beginEdit(item)} aria-label={'Изменить '+item.name}>
    <span className="performer-illustration">{item.photo?<CropImage src={item.photo} x={item.photoX??50} y={item.photoY??50} zoom={item.photoZoom??1} viewportAspect={3/4}/>:<span className="performer-avatar-fallback"><Users size={28}/></span>}</span>
    <span className="performer-copy"><b>{item.name}</b>{item.role&&<small>{item.role}</small>}</span>
   </button>
   <div className="performer-card-actions">{item.url?<a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={'Открыть ссылку '+item.name}><ExternalLink size={15}/></a>:<span/>}<button type="button" onClick={()=>beginEdit(item)} aria-label="Редактировать"><span>Изменить</span></button><button type="button" onClick={()=>setPendingDelete(item)} disabled={busy} aria-label="Удалить"><Trash2 size={14}/></button></div>
  </article>)}</div>:<div className="performers-empty"><Users size={22}/><span>Добавь исполнителей, художников или полезные ресурсы.</span></div>}
  {pendingDelete&&<div className="dialog-backdrop performer-dialog-backdrop" onMouseDown={()=>{if(!busy)setPendingDelete(null)}}><section className="dialog performer-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="performer-delete-title" aria-describedby="performer-delete-description" onMouseDown={e=>e.stopPropagation()}>
   <div className="dialog-heading"><div><div className="eyebrow">Подтверждение</div><h2 id="performer-delete-title">Удалить контакт?</h2></div><button type="button" className="icon-button" onClick={()=>setPendingDelete(null)} disabled={busy} aria-label="Закрыть"><X/></button></div>
   <p id="performer-delete-description">Контакт «{pendingDelete.name}» будет удалён вместе с сохранённой фотографией и ссылкой. Это действие нельзя отменить.</p>
   <div className="dialog-actions"><button type="button" className="secondary-button" onClick={()=>setPendingDelete(null)} disabled={busy}>Оставить</button><button type="button" className="primary-button performer-delete-confirm" onClick={()=>void remove()} disabled={busy}>{busy?'Удаляю…':'Удалить контакт'}</button></div>
  </section></div>}
  {opened&&<div className="dialog-backdrop performer-dialog-backdrop" onMouseDown={()=>{if(!busy)setOpened(false)}}><section className="dialog performer-dialog" role="dialog" aria-modal="true" aria-labelledby="performer-dialog-title" onMouseDown={e=>e.stopPropagation()}>
   <div className="dialog-heading"><div><div className="eyebrow">{editingId?'Редактирование':'Новый контакт'}</div><h2 id="performer-dialog-title">{editingId?'Изменить исполнителя':'Добавить исполнителя'}</h2></div><button type="button" className="icon-button" onClick={()=>setOpened(false)} disabled={busy} aria-label="Закрыть"><X/></button></div>
   <div className="performer-photo-editor performer-photo-editor-compact">
    <div className="performer-photo-column">
     <div className="performer-photo-preview performer-photo-preview-large" onPointerDown={beginCropGesture} onPointerMove={moveCropGesture} onPointerUp={endCropGesture} onPointerCancel={endCropGesture} onLostPointerCapture={endCropGesture}>
      {draft.photo?<CropImage key={draft.photo} src={draft.photo} x={draft.photoX} y={draft.photoY} zoom={draft.photoZoom} viewportAspect={3/4}/>:<ImageIcon size={34}/>}
      {draft.photo&&<span className="performer-crop-hint">Перетаскивай фото · щипок — масштаб</span>}
     </div>
     <label className="upload-image-button">{draft.photo?'Заменить фото':'Добавить фото'}<input type="file" accept="image/*" hidden disabled={busy} onChange={e=>{void choosePhoto(e.target.files?.[0]);e.currentTarget.value=''}}/></label>
    </div>
    <div className="performer-photo-controls performer-photo-controls-compact">
     {draft.photo&&<>
      <label className="performer-zoom-control performer-zoom-control-vertical"><span>Масштаб <b>{draft.photoZoom.toFixed(2)}×</b></span><input aria-label="Масштаб фотографии" type="range" min="1" max="3" step="0.01" value={draft.photoZoom} onChange={e=>setDraft(p=>({...p,photoZoom:Number(e.target.value)}))}/></label>
      <div className="performer-crop-actions"><button type="button" className="performer-crop-reset" onClick={()=>setDraft(p=>({...p,photoX:50,photoY:50,photoZoom:1}))}>Сбросить кадр</button><button type="button" className="performer-crop-reset" onClick={()=>setDraft(p=>({...p,photo:undefined,photoX:50,photoY:50,photoZoom:1}))}>Убрать фото</button></div>
     </>}
    </div>
   </div>
   <div className="performer-fields-column performer-fields-bottom">
    <label className="form-field"><span>Имя или название контакта</span><input autoFocus maxLength={80} value={draft.name} onChange={e=>setDraft(p=>({...p,name:e.target.value}))} placeholder="Например, Фуфа"/></label>
    <label className="form-field"><span>Роль или примечание <small>Необязательно</small></span><input maxLength={120} value={draft.role} onChange={e=>setDraft(p=>({...p,role:e.target.value}))} placeholder="Художник, мастер…"/></label>
    <label className="form-field"><span>Ссылка или Telegram</span><input type="url" value={draft.url} onChange={e=>setDraft(p=>({...p,url:e.target.value}))} placeholder="@username"/></label>
   </div>
   {error&&<p className="form-error">{error}</p>}
   <div className="dialog-actions"><button type="button" className="secondary-button" onClick={()=>setOpened(false)} disabled={busy}>Отмена</button><button type="button" className="primary-button" onClick={()=>void save()} disabled={busy}>{busy?'Сохраняю…':'Сохранить'}</button></div>
  </section></div>}
 </section>;
}
