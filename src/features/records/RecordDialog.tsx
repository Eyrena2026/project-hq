import {useState,type FormEvent} from 'react';
import {X} from 'lucide-react';
import {compressImage} from '../../lib/images';
import {financeTotals} from '../../lib/finance';
import {now,saveRecord} from '../../lib/repository';
import type {AnyRecord,EntityKind,Project,Task,Idea,WaitingItem,Transaction} from '../../types';
import {accountOptions,formDefaults,priorities,statuses,types,type FormValues} from './model';

export function RecordDialog({kind,record,projects,transactions,monthlyLimit,initialProjectId,onClose,onSaved}:{kind:EntityKind;record?:AnyRecord;projects:Project[];transactions:Transaction[];monthlyLimit:number;initialProjectId?:string;onClose:()=>void;onSaved:()=>void}){
 const [form,setForm]=useState<FormValues>(()=>({...formDefaults(kind,record),...(kind==='task'&&!record&&initialProjectId?{projectId:initialProjectId}:{})})),[photos,setPhotos]=useState<string[]>(record&&'photos' in record?record.photos||[]:[]),[saving,setSaving]=useState(false),[processingPhotos,setProcessingPhotos]=useState(0),[error,setError]=useState('');
 const addPhotos=(files:FileList|null)=>{if(!files)return;const selected=Array.from(files).filter(file=>file.type.startsWith('image/'));if(!selected.length)return;setError('');setProcessingPhotos(count=>count+selected.length);void Promise.allSettled(selected.map(file=>compressImage(file))).then(results=>{const images=results.filter((result):result is PromiseFulfilledResult<string>=>result.status==='fulfilled').map(result=>result.value);if(images.length)setPhotos(current=>[...current,...images]);const failed=results.length-images.length;if(failed)setError(failed===selected.length?'Не удалось обработать выбранные изображения.':`Не удалось обработать изображений: ${failed}.`)}).finally(()=>setProcessingPhotos(count=>Math.max(0,count-selected.length)))};
 const title=kind==='project'?'Проект':kind==='task'?'Задача':kind==='idea'?'Идея':kind==='waiting'?'Ожидание':'Финансовая операция';
 const set=(key:string,value:string)=>setForm(p=>({...p,[key]:value}));
 const save=async(e:FormEvent)=>{e.preventDefault();if(kind!=='transaction'&&!form.title.trim()){setError('Добавь название.');return}setSaving(true);setError('');try{
 const common=record?{id:record.id,createdAt:record.createdAt,deletedAt:record.deletedAt}:{};
 const createdAt=common.createdAt||now();
 if(kind==='project'){
  await saveRecord<Project>('project',{...common,createdAt,title:form.title.trim(),description:form.description,category:form.category,status:form.status as Project['status'],priority:form.priority as Project['priority'],startDate:form.startDate||undefined,dueDate:form.dueDate||undefined,progressMode:'automatic',manualProgress:0});
 }else if(kind==='task'){
  const payload={...common,createdAt,title:form.title.trim(),description:form.description,projectId:form.projectId||undefined,status:form.status as Task['status'],priority:form.priority as Task['priority'],dueDate:form.dueDate||undefined,tags:record&&'tags' in record?record.tags:[],photos,completedAt:form.status==='done'?now():undefined};
  await saveRecord<Task>('task',payload);
 }else if(kind==='idea'){
  const payload={...common,createdAt,title:form.title.trim(),content:form.content,category:form.category,status:form.status as Idea['status'],estimatedBudget:form.estimatedBudget?Number(form.estimatedBudget):undefined,projectId:form.projectId||undefined,links:record&&'links' in record?record.links:[],photos};
  await saveRecord<Idea>('idea',payload);
 }else if(kind==='waiting'){
  await saveRecord<WaitingItem>('waiting',{...common,createdAt,title:form.title.trim(),description:form.description,projectId:form.projectId||undefined,responsible:form.responsible,status:form.status as WaitingItem['status'],lastContactAt:form.lastContactAt||undefined,expectedAt:form.expectedAt||undefined,nextCheckAt:form.nextCheckAt||undefined,notes:form.notes});
 }else{
  const payload={...common,createdAt,title:form.title.trim()||'Финансовая операция',projectId:form.projectId||undefined,amount:Number(form.amount)||0,currency:'RUB' as const,type:form.type as Transaction['type'],status:form.status as Transaction['status'],category:form.category,date:form.date,comment:form.comment,account:form.type==='income'?'free':(form.account as Transaction['account']||'monthly'),targetAccount:form.type==='transfer'?(form.targetAccount as Transaction['targetAccount']):undefined};
  if(!(payload.amount>0)){setError('Укажи сумму больше нуля.');setSaving(false);return}
  if(payload.status==='paid'&&(payload.type==='expense'||payload.type==='plannedExpense'||payload.type==='transfer')){
   const candidate:Transaction[]=[...transactions.filter(item=>item.id!==payload.id),{...payload,id:payload.id||'pending',createdAt,updatedAt:now()}];
   const operationMonth=/^\\d{4}-\\d{2}-\\d{2}$/.test(payload.date)?payload.date.slice(0,7):new Date().toISOString().slice(0,7);
   const balances=financeTotals(candidate,operationMonth,monthlyLimit,{date:payload.date,createdAt});
   const source=payload.account;
   const available=source==='free'?balances.free:source==='collection'?balances.collection:balances.monthly;
   if(available< -0.001){setError('Недостаточно средств в выбранном бюджете. Сначала пополни его переводом.');setSaving(false);return}
  }
  await saveRecord<Transaction>('transaction',payload);
 }
 onSaved();
 }catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить запись')}finally{setSaving(false)}};
 const field=(label:string,key:string,type='text',placeholder='')=><label className="form-field"><span>{label}</span><input type={type} value={form[key]||''} onChange={e=>set(key,e.target.value)} placeholder={placeholder}/></label>;
 const select=(label:string,key:string,opts:[string,string][])=> <label className="form-field"><span>{label}</span><select value={form[key]||''} onChange={e=>set(key,e.target.value)}>{opts.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>;
 const area=(label:string,key:string,placeholder='')=><label className="form-field full"><span>{label}</span><textarea rows={3} value={form[key]||''} onChange={e=>set(key,e.target.value)} placeholder={placeholder}/></label>;
 const projectOpts:[string,string][]=[['','Без проекта'],...projects.map(p=>[p.id,p.title] as [string,string])];
 return <div className="dialog-backdrop" onMouseDown={onClose}><form className="dialog record-dialog" onSubmit={save} onMouseDown={e=>e.stopPropagation()}><div className="dialog-heading"><div><div className="eyebrow">{record?'РЕДАКТИРОВАНИЕ':'НОВАЯ ЗАПИСЬ'}</div><h2>{record?'Изменить':'Добавить'} · {title}</h2></div><button type="button" className="icon-button" onClick={onClose}><X/></button></div><div className="form-grid">
 {kind!=='transaction'&&field('Название','title','text','Что нужно запомнить?')}
 {kind==='project'&&<>{field('Категория','category','text','Личное, работа, коллекция…')}{select('Статус','status',statuses.project)}{select('Приоритет','priority',priorities)}{field('Дата начала','startDate','date')}{field('Срок','dueDate','date')}{area('Описание','description')}</>}
 {kind==='task'&&<>{select('Проект','projectId',projectOpts)}{select('Статус','status',statuses.task)}{select('Приоритет','priority',priorities)}{field('Срок','dueDate','date')}{area('Описание','description')}<div className="form-field full"><span>Фотографии и фотоотчёт</span><input type="file" accept="image/*" multiple onChange={e=>addPhotos(e.target.files)}/><small>Выбери снимки готовой работы. Можно добавить несколько.</small><div style={{display:'flex',flexWrap:'wrap',gap:8}}>{photos.map((src,i)=><div key={i}><img src={src} alt="Фотоотчёт" style={{width:84,height:84,objectFit:'cover',borderRadius:10}}/><button type="button" className="secondary-button" onClick={()=>setPhotos(p=>p.filter((_,n)=>n!==i))}>Убрать</button></div>)}</div></div></>}
 {kind==='idea'&&<>{field('Категория','category','text','Направление идеи')}{select('Статус','status',statuses.idea)}{field('Оценка бюджета, ₽','estimatedBudget','number','0')}{select('Связанный проект','projectId',projectOpts)}{area('Содержание','content','Опиши задумку, ссылки и детали…')}<div className="form-field full"><span>Фотографии реализации</span><input type="file" accept="image/*" multiple onChange={e=>addPhotos(e.target.files)}/><div style={{display:'flex',flexWrap:'wrap',gap:8}}>{photos.map((src,i)=><div key={i}><img src={src} alt="Фото идеи" style={{width:84,height:84,objectFit:'cover',borderRadius:10}}/><button type="button" className="secondary-button" onClick={()=>setPhotos(p=>p.filter((_,n)=>n!==i))}>Убрать</button></div>)}</div></div></>}
 {kind==='waiting'&&<>{select('Проект','projectId',projectOpts)}{field('Кто должен ответить','responsible','text','Магазин, автор, доставка…')}{select('Статус','status',statuses.waiting)}{field('Последний контакт','lastContactAt','date')}{field('Ожидаемая дата','expectedAt','date')}{field('Следующая проверка','nextCheckAt','date')}{area('Описание','description')}{area('Заметки','notes')}</>}
 {kind==='transaction'&&<>{field('Название','title','text','Платёж, покупка, возврат…')}{field('Сумма','amount','number','0')}{select('Тип операции','type',types)}{select('Статус','status',form.type==='income'?[['planned','Запланирован'],['paid','Получено'],['cancelled','Отменено']]:form.type==='refund'?[['planned','Ожидается'],['paid','Возвращено'],['cancelled','Отменено']]:statuses.transaction)}{(form.type==='expense'||form.type==='plannedExpense'||form.type==='refund')&&select(form.type==='refund'?'Вернуть в бюджет':'Списать из бюджета','account',accountOptions)}{form.type==='transfer'&&<>{select('Откуда перевести','account',accountOptions)}{select('Куда перевести','targetAccount',accountOptions.filter(([v])=>v!==form.account))}</>}{field('Категория','category','text','Покупки, работа, подписки…')}{field('Дата','date','date')}{select('Проект','projectId',projectOpts)}{area('Комментарий','comment')}</>}
 </div>{error&&<p className="form-error">{error}</p>}<div className="dialog-actions"><button type="button" className="secondary-button" onClick={onClose}>Отмена</button><button className="primary-button" type="submit" disabled={saving||processingPhotos>0}>{saving?'Сохраняю…':processingPhotos>0?'Обрабатываю фото…':'Сохранить'}</button></div></form></div>;
}
export default App;
