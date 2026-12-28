import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react';
import {ExternalLink,Image as ImageIcon,Plus,Trash2,Users,X} from 'lucide-react';
import {compressImage} from '../../lib/images';
import {moveCropPosition} from '../../lib/image-crop';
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
 const cropDragState=useRef<{pointerId:number;startX:number;startY:number;originX:number;originY:number}|null>(null);
 const beginCropDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{if(!draft.photo)return;event.preventDefault();cropDragState.current={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,originX:draft.photoX,originY:draft.photoY};try{event.currentTarget.setPointerCapture(event.pointerId)}catch{/* Pointer capture is best-effort; the crop gesture remains active on the preview. */}};
 const moveCropDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{const drag=cropDragState.current;if(!drag||drag.pointerId!==event.pointerId)return;event.preventDefault();const viewport=event.currentTarget;const image=viewport.querySelector<HTMLImageElement>('.crop-image');if(!image)return;const imageRect=image.getBoundingClientRect();const viewportRect=viewport.getBoundingClientRect();const overflowX=Math.max(0,imageRect.width-viewportRect.width),overflowY=Math.max(0,imageRect.height-viewportRect.height);const deltaX=event.clientX-drag.startX,deltaY=event.clientY-drag.startY;const x=moveCropPosition(drag.originX,deltaX,overflowX),y=moveCropPosition(drag.originY,deltaY,overflowY);setDraft(current=>({...current,photoX:x,photoY:y}))};
 const endCropDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{if(cropDragState.current?.pointerId===event.pointerId)cropDragState.current=null};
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
 const remove=async(id:string)=>{const updated=items.filter(item=>item.id!==id);setBusy(true);try{await onSave(updated);setItems(updated)}catch{setError('Не удалось удалить контакт.')}finally{setBusy(false)}};
 return <section className="performers-section">
  <div className="section-heading"><div><h2>Исполнители</h2><span>Люди и полезные контакты</span></div><button type="button" className="performers-add" onClick={beginAdd} disabled={!loaded||busy}><Plus size={16}/> Добавить</button></div>
  {!loaded?<div className="performers-empty">Загружаю контакты…</div>:items.length?<div className="performers-strip">{items.map(item=><article className="performer-card" key={item.id}>
   <button type="button" className="performer-edit" onClick={()=>beginEdit(item)} aria-label={'Изменить '+item.name}>
    <span className="performer-illustration">{item.photo?<CropImage src={item.photo} x={item.photoX??50} y={item.photoY??50} zoom={item.photoZoom??1} viewportAspect={3/4}/>:<span className="performer-avatar-fallback"><Users size={28}/></span>}</span>
    <span className="performer-copy"><b>{item.name}</b>{item.role&&<small>{item.role}</small>}</span>
   </button>
   <div className="performer-card-actions">{item.url?<a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={'Открыть ссылку '+item.name}><ExternalLink size={15}/></a>:<span/>}<button type="button" onClick={()=>beginEdit(item)} aria-label="Редактировать"><span>Изменить</span></button><button type="button" onClick={()=>void remove(item.id)} disabled={busy} aria-label="Удалить"><Trash2 size={14}/></button></div>
  </article>)}</div>:<div className="performers-empty"><Users size={22}/><span>Добавь исполнителей, художников или полезные ресурсы.</span></div>}
  {opened&&<div className="dialog-backdrop performer-dialog-backdrop" onMouseDown={()=>{if(!busy)setOpened(false)}}><section className="dialog performer-dialog" role="dialog" aria-modal="true" aria-labelledby="performer-dialog-title" onMouseDown={e=>e.stopPropagation()}>
   <div className="dialog-heading"><div><div className="eyebrow">{editingId?'Редактирование':'Новый контакт'}</div><h2 id="performer-dialog-title">{editingId?'Изменить исполнителя':'Добавить исполнителя'}</h2></div><button type="button" className="icon-button" onClick={()=>setOpened(false)} disabled={busy} aria-label="Закрыть"><X/></button></div>
   <div className="performer-photo-editor"><div className="performer-photo-preview is-draggable" onPointerDown={beginCropDrag} onPointerMove={moveCropDrag} onPointerUp={endCropDrag} onPointerCancel={endCropDrag}>{draft.photo?<CropImage key={draft.photo} src={draft.photo} x={draft.photoX} y={draft.photoY} zoom={draft.photoZoom} viewportAspect={3/4}/>:<ImageIcon size={34}/>}</div><div className="performer-photo-controls"><label className="upload-image-button">{draft.photo?'Заменить иллюстрацию':'Добавить иллюстрацию'}<input type="file" accept="image/*" hidden disabled={busy} onChange={e=>{void choosePhoto(e.target.files?.[0]);e.currentTarget.value=''}}/></label>{draft.photo&&<><label className="personalization-control"><span>Масштаб <b>{draft.photoZoom.toFixed(2)}×</b></span><input type="range" min="1" max="3" step="0.05" value={draft.photoZoom} onChange={e=>setDraft(p=>({...p,photoZoom:Number(e.target.value)}))}/></label><label className="personalization-control"><span>Положение по горизонтали <b>{draft.photoX}%</b></span><input type="range" min="0" max="100" value={draft.photoX} onChange={e=>setDraft(p=>({...p,photoX:Number(e.target.value)}))}/></label><label className="personalization-control"><span>Положение по вертикали <b>{draft.photoY}%</b></span><input type="range" min="0" max="100" value={draft.photoY} onChange={e=>setDraft(p=>({...p,photoY:Number(e.target.value)}))}/></label><button type="button" className="secondary-button" onClick={()=>setDraft(p=>({...p,photoX:50,photoY:50,photoZoom:1}))}>Сбросить кадрирование</button><button type="button" className="secondary-button" onClick={()=>setDraft(p=>({...p,photo:undefined,photoX:50,photoY:50,photoZoom:1}))}>Убрать</button></>}</div></div>
   <label className="form-field"><span>Имя или название контакта</span><input autoFocus maxLength={80} value={draft.name} onChange={e=>setDraft(p=>({...p,name:e.target.value}))} placeholder="Например, Фуфа"/></label>
   <label className="form-field"><span>Роль или примечание <small>Необязательно</small></span><input maxLength={120} value={draft.role} onChange={e=>setDraft(p=>({...p,role:e.target.value}))} placeholder="Художник, мастер, магазин…"/></label>
   <label className="form-field"><span>Ссылка на ресурс или Telegram</span><input type="url" value={draft.url} onChange={e=>setDraft(p=>({...p,url:e.target.value}))} placeholder="@username или https://example.com"/></label>
   {error&&<p className="form-error">{error}</p>}
   <div className="dialog-actions"><button type="button" className="secondary-button" onClick={()=>setOpened(false)} disabled={busy}>Отмена</button><button type="button" className="primary-button" onClick={()=>void save()} disabled={busy}>{busy?'Сохраняю…':'Сохранить'}</button></div>
  </section></div>}
 </section>;
}
