import {useCallback,useEffect,useRef,useState} from 'react';
import {Capacitor,registerPlugin} from '@capacitor/core';
import {saveBackupFile,readLastBackupExportStatus} from '../lib/backup-export';
import {exportBackup,importBackup,listActive,listDeleted,restoreRecord,saveRecord,softDelete,getFinanceSettings,saveFinanceSettings,getAppSetting,saveAppSetting,now} from '../lib/repository';
import {isPast} from '../lib/format';
import {financeTotals} from '../lib/finance';
import {money} from '../lib/format';
import {normalizeBudgetLimits,normalizeFinancialCushion} from '../lib/finance-settings';
import {readLegacyHeaderConfig,defaultHeaderConfig,defaultLogoConfig,normalizeHeaderConfig,normalizeLogoConfig} from '../features/personalization/model';
import {MAX_SHOWCASE_IMAGES} from '../lib/image-limits';
import {pageKinds,type AppPage} from './navigation';
import type {AnyRecord,EntityKind,Project,Task,Idea,WaitingItem,Transaction,FinanceSettings,ShowcaseImage,Performer} from '../types';

const errorMessage=(error:unknown,fallback:string)=>error instanceof Error?error.message:fallback;
const WidgetSnapshot=registerPlugin<{updateSnapshot(options:{snapshot:string}):Promise<{updated:boolean;widgets:number}>}>('WidgetSnapshot');

function normalizeShowcaseImages(value:unknown):ShowcaseImage[]{
 if(!Array.isArray(value))return [];
 const result:ShowcaseImage[]=[];
 let totalChars=0;
 for(const item of value){
  if(result.length>=MAX_SHOWCASE_IMAGES)break;
  if(!item||typeof item!=='object')continue;
  const image=item as Record<string,unknown>;
  if(typeof image.id!=='string'||!image.id.trim()||typeof image.src!=='string'||!image.src||image.src.length>12_000_000||typeof image.name!=='string')continue;
  if(totalChars+image.src.length>48_000_000)break;
  result.push({id:image.id,src:image.src,name:image.name});
  totalChars+=image.src.length;
 }
 return result;
}

function normalizePerformers(value:unknown):Performer[]{
 if(!Array.isArray(value))return [];
 const result:Performer[]=[];let totalPhotoChars=0;
 for(const item of value){
  if(result.length>=30)break;
  if(!item||typeof item!=='object')continue;
  const row=item as Record<string,unknown>;
  if(typeof row.id!=='string'||!row.id.trim()||typeof row.name!=='string'||!row.name.trim()||typeof row.role!=='string'||typeof row.url!=='string')continue;
  if(row.name.length>80||row.role.length>120||row.url.length>2048)continue;
  if(row.url){try{const url=new URL(row.url);if(!['https:','http:'].includes(url.protocol))continue}catch{continue}}
  let photo:string|undefined;
  if(typeof row.photo==='string'&&row.photo.length<=8_000_000&&totalPhotoChars+row.photo.length<=32_000_000){photo=row.photo;totalPhotoChars+=photo.length}
  result.push({id:row.id,name:row.name.trim(),role:row.role.trim(),url:row.url,photo});
 }
 return result;
}

export function useAppController(){
 const [page,setPage]=useState<AppPage>('home');
 const hasLoadedData=useRef(false);
 const [data,setData]=useState({projects:[] as Project[],tasks:[] as Task[],ideas:[] as Idea[],waiting:[] as WaitingItem[],transactions:[] as Transaction[],deleted:[] as {kind:EntityKind;record:AnyRecord}[]});
 const [loading,setLoading]=useState(true),[loadError,setLoadError]=useState(''),[search,setSearch]=useState(''),[dialog,setDialog]=useState<{kind:EntityKind;record?:AnyRecord}|null>(null),[toast,setToast]=useState(''),[selectedProjectId,setSelectedProjectId]=useState<string|null>(null),[selectedTaskId,setSelectedTaskId]=useState<string|null>(null),[selectedIdeaId,setSelectedIdeaId]=useState<string|null>(null),[selectedWaitingId,setSelectedWaitingId]=useState<string|null>(null),[taskReturnPage,setTaskReturnPage]=useState<AppPage>('tasks'),[detailReturnPage,setDetailReturnPage]=useState<AppPage>('ideas');
 const [budgetLimits,setBudgetLimits]=useState(()=>{try{return normalizeBudgetLimits(JSON.parse(localStorage.getItem('project-hq-budget-limits')||'{}'))}catch{return normalizeBudgetLimits(null)}});
 const [financialCushion,setFinancialCushion]=useState<number>(()=>{try{return normalizeFinancialCushion(Number(localStorage.getItem('project-hq-financial-cushion')))}catch{return 0}});
 const [financeSettingsLoaded,setFinanceSettingsLoaded]=useState(false);
 const [headerConfig,setHeaderConfig]=useState(defaultHeaderConfig);
 const [logoConfig,setLogoConfig]=useState(defaultLogoConfig);
 const [showcaseImages,setShowcaseImages]=useState<ShowcaseImage[]>([]);
 const [performers,setPerformers]=useState<Performer[]>([]);
 const [performersLoaded,setPerformersLoaded]=useState(false);
 const [personalizationLoaded,setPersonalizationLoaded]=useState(false);

 useEffect(()=>{
  let active=true;
  void readLastBackupExportStatus().then(status=>{
   if(!active||!status)return;
   if(status.status==='app_crash'){
    const detail=status.crash||status.message||'Причина не сохранена';
    setToast('Сбой при экспорте: '+detail.slice(0,220));
   }else if(status.status==='pending'||status.status==='picker_result_received'||status.status==='copy_queued'||status.status==='opening_document'||status.status==='writing_document'||status.status==='verifying_document'){
    setToast('Экспорт прервался на этапе: '+(status.message||status.status));
   }else if(status.status==='success'){
    setToast('Последний экспорт проверен: '+status.bytes+' байт');
   }else if(status.status==='error'){
    setToast('Ошибка экспорта: '+(status.message||'причина не указана'));
   }
  });
  return()=>{active=false};
 },[]);

 useEffect(()=>{
  let active=true;
  void (async()=>{
   const results=await Promise.allSettled([
    getAppSetting('header-config'),
    getAppSetting('logo-config'),
    getAppSetting('showcase-images'),
    getAppSetting('performers')
   ]);
   if(!active)return;

   const [headerResult,logoResult,showcaseResult,performersResult]=results;
   let hadError=false;
   let hadReadError=false;

   if(headerResult.status==='fulfilled'){
    if(headerResult.value!==undefined)setHeaderConfig(normalizeHeaderConfig(headerResult.value));
    else{
     const legacy=readLegacyHeaderConfig();
     if(legacy.image){
      setHeaderConfig(legacy);
      try{await saveAppSetting('header-config',legacy)}
      catch(error){
       hadError=true;
       console.warn('Unable to migrate legacy header configuration',error);
      }
     }
    }
   }else{
    hadError=true;
    hadReadError=true;
    console.warn('Unable to load header configuration',headerResult.reason);
   }

   if(logoResult.status==='fulfilled'){
    if(logoResult.value!==undefined)setLogoConfig(normalizeLogoConfig(logoResult.value));
   }else{
    hadError=true;
    hadReadError=true;
    console.warn('Unable to load logo configuration',logoResult.reason);
   }

   if(showcaseResult.status==='fulfilled'){
    if(showcaseResult.value!==undefined)setShowcaseImages(normalizeShowcaseImages(showcaseResult.value));
   }else{
    hadError=true;
    hadReadError=true;
    console.warn('Unable to load showcase images',showcaseResult.reason);
   }

   if(performersResult.status==='fulfilled'){
    if(performersResult.value!==undefined)setPerformers(normalizePerformers(performersResult.value));
    if(active)setPerformersLoaded(true);
   }else{
    hadError=true;
    hadReadError=true;
    console.warn('Unable to load performer contacts',performersResult.reason);
   }

   if(active){
    if(!hadReadError)setPersonalizationLoaded(true);
    if(hadError)setToast('Не удалось полностью загрузить настройки оформления');
   }
  })().catch(error=>{
   console.warn('Unexpected personalization loading failure',error);
   if(active)setToast('Не удалось загрузить настройки оформления')
  });
  return()=>{active=false};
 },[]);

 const saveHeaderConfig=async(value:typeof defaultHeaderConfig)=>{
  try{await saveAppSetting('header-config',value);setHeaderConfig(value);setToast('Оформление шапки сохранено')}
  catch(error){setToast(errorMessage(error,'Не удалось сохранить оформление шапки'));throw error}
 };
 const saveLogoConfig=async(value:typeof defaultLogoConfig)=>{
  try{await saveAppSetting('logo-config',value);setLogoConfig(value);setToast('Логотип сохранён')}
  catch(error){setToast(errorMessage(error,'Не удалось сохранить логотип'));throw error}
 };
 const saveShowcaseImages=async(value:ShowcaseImage[])=>{
  try{await saveAppSetting('showcase-images',value);setShowcaseImages(value);setToast('Витрина сохранена')}
  catch(error){setToast(errorMessage(error,'Не удалось сохранить витрину'));throw error}
 };
 const savePerformers=async(value:Performer[])=>{
  try{await saveAppSetting('performers',value);setPerformers(value);setToast('Список исполнителей сохранён')}
  catch(error){setToast(errorMessage(error,'Не удалось сохранить исполнителей'));throw error}
 };

 useEffect(()=>{
  let active=true;
  void getFinanceSettings().then(saved=>{
   if(!active)return;
   if(saved){
    setBudgetLimits(normalizeBudgetLimits({monthly:saved.monthlyLimit,collection:saved.collectionLimit}));
    setFinancialCushion(normalizeFinancialCushion(saved.financialCushion));
   }
   setFinanceSettingsLoaded(true);
  }).catch(error=>{
   console.warn('Unable to load finance settings',error);
   if(active)setToast('Не удалось загрузить финансовые настройки')
  });
  return()=>{active=false};
 },[]);

 useEffect(()=>{
  try{
   localStorage.setItem('project-hq-financial-cushion',String(financialCushion));
   localStorage.setItem('project-hq-budget-limits',JSON.stringify(budgetLimits));
  }catch(error){console.warn('Unable to persist finance preferences',error)}
  if(financeSettingsLoaded){
   const stamp=now();
   const currentDate=new Date();
   const currentMonth=currentDate.getFullYear()+'-'+String(currentDate.getMonth()+1).padStart(2,'0');
   const totals=financeTotals(data.transactions,currentMonth,budgetLimits.monthly);
   const settings:FinanceSettings={id:'main',monthlyLimit:budgetLimits.monthly,collectionLimit:budgetLimits.collection,collectionBalance:totals.collection,monthlyBalance:totals.monthly,freeBalance:totals.free,financialCushion,currentMonth,updatedAt:stamp};
   void saveFinanceSettings(settings).catch(error=>{
    console.warn('Unable to persist finance settings',error);
    setToast('Не удалось сохранить финансовые настройки');
   });
  }
 },[budgetLimits,financialCushion,financeSettingsLoaded,data.transactions]);

 const refresh=useCallback(async()=>{
  if(!hasLoadedData.current){setLoading(true);setLoadError('')}
  try{
   const [projects,tasks,ideas,waiting,transactions,deletedGroups]=await Promise.all([
    listActive('project'),listActive('task'),listActive('idea'),listActive('waiting'),listActive('transaction'),
    Promise.all([
     listDeleted('project').then(rows=>rows.map(record=>({kind:'project' as const,record}))),
     listDeleted('task').then(rows=>rows.map(record=>({kind:'task' as const,record}))),
     listDeleted('idea').then(rows=>rows.map(record=>({kind:'idea' as const,record}))),
     listDeleted('waiting').then(rows=>rows.map(record=>({kind:'waiting' as const,record}))),
     listDeleted('transaction').then(rows=>rows.map(record=>({kind:'transaction' as const,record})))
    ])
   ]);
   setData({projects,tasks,ideas,waiting,transactions,deleted:deletedGroups.flat()});
   setLoadError('');
   hasLoadedData.current=true;
   setLoading(false);
  }catch(error){
   setLoading(false);
   if(!hasLoadedData.current)setLoadError(errorMessage(error,'Не удалось загрузить данные'));
   setToast(errorMessage(error,'Не удалось загрузить данные'));
   throw error;
  }
 },[]);
 useEffect(()=>{void refresh().catch(()=>{})},[refresh]);
 useEffect(()=>{if(!toast)return;const t=window.setTimeout(()=>setToast(''),2400);return()=>window.clearTimeout(t)},[toast]);

 const add=(kind:EntityKind)=>setDialog({kind});
 const edit=(kind:EntityKind,record:AnyRecord)=>setDialog({kind,record});
 const openProject=(project:Project)=>{setSelectedProjectId(project.id);setPage('projectDetail')};
 const openTask=(task:Task)=>{setSelectedTaskId(task.id);setTaskReturnPage(page);setPage('taskDetail')};
 const openIdea=(idea:Idea)=>{setSelectedIdeaId(idea.id);setDetailReturnPage(page);setPage('ideaDetail')};
 const openWaiting=(item:WaitingItem)=>{setSelectedWaitingId(item.id);setDetailReturnPage(page);setPage('waitingDetail')};
 const afterSave=async()=>{
  setDialog(null);
  try{await refresh();setToast('Сохранено')}
  catch{/* the record may already be saved; refresh reports its own failure */}
 };
 const saveProjectShowcase=async(projectId:string,images:ShowcaseImage[])=>{
  const project=data.projects.find(item=>item.id===projectId);
  if(!project){const error=new Error('Проект не найден.');setToast(error.message);throw error}
  try{await saveRecord('project',{...project,showcaseImages:images})}
  catch(error){const message=errorMessage(error,'Не удалось сохранить изображения проекта');setToast(message);throw error instanceof Error?error:new Error(message)}
  setToast('Изображения проекта сохранены');
  try{await refresh()}catch{/* the save succeeded; refresh reports its own failure */}
 };
 const remove=async(kind:EntityKind,id:string)=>{
  if(!window.confirm('Переместить запись в корзину?'))return;
  try{await softDelete(kind,id)}
  catch(error){setToast(errorMessage(error,'Не удалось переместить запись в корзину'));return}
  setToast('Перемещено в корзину');
  try{await refresh()}catch{/* the delete succeeded; refresh reports its own failure */}
 };
 const restore=async(kind:EntityKind,id:string)=>{
  try{await restoreRecord(kind,id)}
  catch(error){setToast(errorMessage(error,'Не удалось восстановить запись'));return}
  setToast('Запись восстановлена');
  try{await refresh()}catch{/* the restore succeeded; refresh reports its own failure */}
 };
 const exportData=async()=>{
  try{
   const json=await exportBackup();
   const filename='hornys-azure-manager-backup-'+new Date().toISOString().slice(0,10)+'.json';
   const result=await saveBackupFile(json,filename);
   setToast(result.native?`Резервная копия проверена: ${result.bytes} байт`:'Скачивание запрошено — проверь загрузки');
  }catch(error){
   const message=errorMessage(error,'Не удалось создать резервную копию');
   setToast(message==='Сохранение отменено'?'Сохранение отменено':message);
  }
 };
 const importData=async(file?:File)=>{
  if(!file)return;
  try{
   const importedFinanceSettings=await importBackup(await file.text());
   if(importedFinanceSettings){
    setBudgetLimits(normalizeBudgetLimits({monthly:importedFinanceSettings.monthlyLimit,collection:importedFinanceSettings.collectionLimit}));
    setFinancialCushion(normalizeFinancialCushion(importedFinanceSettings.financialCushion));
   }
   const [importedHeader,importedLogo,importedShowcase,importedPerformers]=await Promise.all([
    getAppSetting('header-config'),getAppSetting('logo-config'),getAppSetting('showcase-images'),getAppSetting('performers')
   ]);
   if(importedHeader!==undefined)setHeaderConfig(normalizeHeaderConfig(importedHeader));
   if(importedLogo!==undefined)setLogoConfig(normalizeLogoConfig(importedLogo));
   if(importedShowcase!==undefined)setShowcaseImages(normalizeShowcaseImages(importedShowcase));
   if(importedPerformers!==undefined)setPerformers(normalizePerformers(importedPerformers));
   setPerformersLoaded(true);
  }catch(error){setToast(errorMessage(error,'Не удалось импортировать копию'));return}
  setToast('Данные из копии импортированы');
  try{await refresh()}catch{/* the import succeeded; refresh reports its own failure */}
 };
 const openTasks=data.tasks.filter(t=>t.status!=='done').length;
 const late=data.waiting.filter(w=>w.status!=='done'&&w.status!=='cancelled'&&isPast(w.nextCheckAt)).length;
 const kind=pageKinds[page];
 useEffect(()=>{
  if(Capacitor.getPlatform()!=='android'||loading||loadError)return;
  const current=new Date();
  const monthKey=current.getFullYear()+'-'+String(current.getMonth()+1).padStart(2,'0');
  const finance=financeTotals(data.transactions,monthKey,budgetLimits.monthly);
  const activeProjects=data.projects.filter(project=>project.status!=='completed'&&project.status!=='archived');
  const openTaskRows=data.tasks.filter(task=>task.status!=='done');
  const lateWaiting=data.waiting.filter(item=>item.status!=='done'&&item.status!=='cancelled'&&isPast(item.nextCheckAt));
  const upcoming=openTaskRows.filter(task=>task.dueDate).sort((a,b)=>(a.dueDate||'').localeCompare(b.dueDate||'')).slice(0,3).map(task=>({
   title:task.title,
   date:task.dueDate?new Date(task.dueDate+'T00:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short'}):''
  }));
  const showcase=showcaseImages.slice(0,20).map(image=>({name:image.name,image:image.src}));
  const contacts=performers.slice(0,3).map(person=>({name:person.name,role:person.role,url:person.url}));
  const projectGroups={shopping:activeProjects.filter(p=>p.folder==='shopping').slice(0,4).map(p=>({title:p.title})),creative:activeProjects.filter(p=>p.folder==='creative').slice(0,4).map(p=>({title:p.title})),comfort:activeProjects.filter(p=>p.folder==='comfort').slice(0,4).map(p=>({title:p.title}))};
  const monthStart=new Date(current.getFullYear(),current.getMonth(),1);
  const calendar=Array.from({length:7},(_,i)=>{const date=new Date(current.getFullYear(),current.getMonth(),current.getDate()+i);const key=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');const rows=openTaskRows.filter(task=>task.dueDate===key);return {date:date.toLocaleDateString('ru-RU',{day:'numeric',weekday:'short'}),tasks:rows.length?rows.map(task=>task.title).slice(0,2).join(', '):'Нет задач'};});
  const snapshot={total:money(finance.total),monthly:money(finance.monthly),collection:money(finance.collection),showcase,contacts,calendar,calendar_month:current.toLocaleDateString('ru-RU',{month:'long',year:'numeric'}),...projectGroups};
  void WidgetSnapshot.updateSnapshot({snapshot:JSON.stringify(snapshot)}).catch(error=>{
   console.warn('Unable to refresh Android home-screen widget',error);
  });
 },[data,budgetLimits.monthly,financialCushion,showcaseImages,performers,loading,loadError]);

 return {page,setPage,data,loading,loadError,refresh,search,setSearch,dialog,setDialog,toast,selectedProjectId,selectedTaskId,selectedIdeaId,selectedWaitingId,taskReturnPage,detailReturnPage,budgetLimits,setBudgetLimits,financialCushion,setFinancialCushion,headerConfig,logoConfig,showcaseImages,performers,performersLoaded,personalizationLoaded,saveHeaderConfig,saveLogoConfig,saveShowcaseImages,savePerformers,add,edit,openProject,afterSave,saveProjectShowcase,remove,restore,exportData,importData,openTasks,late,kind,openTask,openIdea,openWaiting};
}
