import {useCallback,useEffect,useState,useRef,type FormEvent,type ReactNode,type PointerEvent as ReactPointerEvent,type TouchEvent as ReactTouchEvent,type KeyboardEvent as ReactKeyboardEvent} from 'react';
import {Archive,ArrowDownToLine,ArrowUpFromLine,ArrowLeft,CalendarDays,CheckCircle2,ChevronLeft,ChevronRight,ChevronUp,ChevronDown,Clock3,FolderKanban,Home,Image as ImageIcon,Lightbulb,ListChecks,Pencil,Plus,RotateCcw,Search,Settings,Trash2,Upload,Wallet,X} from 'lucide-react';
import {exportBackup,importBackup,listActive,listDeleted,restoreRecord,saveRecord,softDelete,getFinanceSettings,saveFinanceSettings,getAppSetting,saveAppSetting,now} from './lib/repository';
import {dateLabel,isPast,money,todayDate} from './lib/format';
import {compressImage} from './lib/images';
import {getCropImageLayout,moveCropPosition} from './lib/image-crop';
import {financeTotals} from './lib/finance';
import {normalizeBudgetLimits,normalizeFinancialCushion} from './lib/finance-settings';
import packageInfo from '../package.json';
const accountOptions:[string,string][]=[['free','Свободные средства'],['monthly','Месячный бюджет'],['collection','Бюджет коллекции']];
import type {EntityKind,Project,Task,Idea,WaitingItem,Transaction,FinanceSettings} from './types';

type Page='home'|'projects'|'projectDetail'|'tasks'|'ideas'|'waiting'|'finance'|'more'|'settings'|'personalization'|'archive'|'trash';
type AnyRecord=Project|Task|Idea|WaitingItem|Transaction;
type FormValues=Record<string,string>;
const pageKinds:Record<string,EntityKind>={projects:'project',tasks:'task',ideas:'idea',waiting:'waiting',finance:'transaction'};
type HeaderConfig={image:string;zoom:number;x:number;y:number};
type LogoConfig={image:string;zoom:number;x:number;y:number};
type ShowcaseImage={id:string;src:string;name:string};
const MAX_SHOWCASE_IMAGES=24;
const MAX_SHOWCASE_IMAGE_CHARS=12_000_000;
const MAX_SHOWCASE_TOTAL_CHARS=48_000_000;
const defaultHeaderConfig:HeaderConfig={image:'',zoom:1,x:50,y:50};
const defaultLogoConfig:LogoConfig={image:'',zoom:1,x:50,y:50};
function readHeaderConfig():HeaderConfig{try{return {...defaultHeaderConfig,...JSON.parse(localStorage.getItem('project-hq-header-config')||'{}')}}catch{return defaultHeaderConfig}}
const navItems:{id:Page;label:string;icon:typeof Home}[]=[{id:'home',label:'Главная',icon:Home},{id:'projects',label:'Проекты',icon:FolderKanban},{id:'tasks',label:'Задачи',icon:ListChecks},{id:'ideas',label:'Идеи',icon:Lightbulb},{id:'archive',label:'Архив',icon:Archive},{id:'more',label:'Ещё',icon:Settings}];
const statuses:Record<EntityKind,[string,string][]>={
 project:[['planned','Запланирован'],['active','Активен'],['paused','На паузе'],['waiting','Ожидает'],['completed','Завершён']],
 task:[['todo','К выполнению'],['inProgress','В работе'],['waiting','Ожидает'],['deferred','Отложено'],['done','Выполнено']],
 idea:[['new','Новая'],['review','На рассмотрении'],['promising','Перспективная'],['converted','Преобразована'],['rejected','Отклонена']],
 waiting:[['waiting','Ожидание'],['replied','Получен ответ'],['remind','Напомнить'],['overdue','Просрочено'],['done','Завершено'],['cancelled','Отменено']],
 transaction:[['planned','Запланировано'],['paid','Оплачено'],['cancelled','Отменено']]
};
const priorities:[string,string][]=[['low','Низкий'],['normal','Обычный'],['high','Высокий'],['critical','Критический']];
const types:[string,string][]=[['plannedExpense','Плановый расход'],['expense','Расход'],['income','Доход'],['transfer','Перевод'],['refund','Возврат']];
const words:Record<string,string>={idea:'Идея',planned:'Запланирован',active:'Активен',paused:'На паузе',waiting:'Ожидает',completed:'Завершён',archived:'Архив',todo:'К выполнению',inProgress:'В работе',deferred:'Отложено',done:'Выполнено',new:'Новая',review:'На рассмотрении',promising:'Перспективная',converted:'Преобразована',rejected:'Отклонена',replied:'Ответ получен',remind:'Напомнить',overdue:'Просрочено',cancelled:'Отменено',plannedExpense:'Плановый расход',expense:'Расход',income:'Доход',reserve:'Резерв',refund:'Возврат',paid:'Оплачено'};
function formDefaults(kind:EntityKind,record?:AnyRecord):FormValues{const r:any=record||{};return {title:r.title||'',description:r.description||'',category:r.category||'',status:r.status||(kind==='project'?'planned':kind==='task'?'todo':kind==='idea'?'new':kind==='waiting'?'waiting':'planned'),priority:r.priority||'normal',projectId:r.projectId||'',dueDate:r.dueDate||'',startDate:r.startDate||'',manualProgress:String(r.manualProgress??0),content:r.content||'',estimatedBudget:String(r.estimatedBudget??''),responsible:r.responsible||'',lastContactAt:r.lastContactAt||'',expectedAt:r.expectedAt||'',nextCheckAt:r.nextCheckAt||'',notes:r.notes||'',amount:String(r.amount??''),type:r.type||'plannedExpense',date:r.date||todayDate(),comment:r.comment||'',account:r.account||(r.category?.trim().toLocaleLowerCase('ru-RU')==='коллекция'?'collection':r.type==='income'?'free':'monthly'),targetAccount:r.targetAccount||'monthly'};}

function CropImage({src,x,y,zoom}:{src:string;x:number;y:number;zoom:number}){
 const [aspectRatio,setAspectRatio]=useState(1);
 const layout=getCropImageLayout(aspectRatio,zoom,x,y);
 return <img className="crop-image" src={src} alt="" draggable={false} onLoad={event=>{const image=event.currentTarget;if(image.naturalWidth&&image.naturalHeight)setAspectRatio(image.naturalWidth/image.naturalHeight)}} style={{position:'absolute',left:layout.leftPercent+'%',top:layout.topPercent+'%',width:layout.widthPercent+'%',height:layout.heightPercent+'%',maxWidth:'none',objectFit:'fill'}}/>;
}

function HeaderComposition({config,logoConfig,preview=false,dragHandlers}:{config:HeaderConfig;logoConfig:LogoConfig;preview?:boolean;dragHandlers?:{onPointerDown:(event:ReactPointerEvent<HTMLDivElement>)=>void;onPointerMove:(event:ReactPointerEvent<HTMLDivElement>)=>void;onPointerUp:(event:ReactPointerEvent<HTMLDivElement>)=>void;onPointerCancel:(event:ReactPointerEvent<HTMLDivElement>)=>void}}){
 return <div className={"azure-header-composition"+(preview?" is-preview":"")}>
  <div className="azure-header-art" aria-label={preview?"Предпросмотр изображения шапки":undefined} {...dragHandlers}>
   {config.image&&<img src={config.image} alt="" draggable={false} style={{objectPosition:config.x+"% "+config.y+"%",transform:"scale("+config.zoom+")"}}/>}
  </div>
  <div className="brand-row">
   <div className="brand-mark" aria-label="Логотип приложения">
    {logoConfig.image?<CropImage key={logoConfig.image} src={logoConfig.image} x={logoConfig.x} y={logoConfig.y} zoom={logoConfig.zoom}/>:<span>♉</span>}
   </div>
   <div className="brand-copy"><div className="brand-title">Hornys <span className="azure-script" aria-label="Azure"><span className="azure-script-word">A</span><svg className="azure-latin-z" viewBox="0 0 24 24" role="img" aria-label="z"><path d="M3 6 C8 2 17 2 21 6 L4 18 C10 16 17 16 22 19" /></svg><span className="azure-script-word">ure</span><span className="azure-heart" aria-hidden="true">♡</span></span> Manager</div></div>
  </div>
 </div>;
}

function App(){
 const [page,setPage]=useState<Page>('home');
 const [data,setData]=useState({projects:[] as Project[],tasks:[] as Task[],ideas:[] as Idea[],waiting:[] as WaitingItem[],transactions:[] as Transaction[],deleted:[] as {kind:EntityKind;record:AnyRecord}[]});
 const [loading,setLoading]=useState(true),[search,setSearch]=useState(''),[dialog,setDialog]=useState<{kind:EntityKind;record?:AnyRecord}|null>(null),[toast,setToast]=useState(''),[selectedProjectId,setSelectedProjectId]=useState<string|null>(null);
 const [budgetLimits,setBudgetLimits]=useState(()=>{try{return normalizeBudgetLimits(JSON.parse(localStorage.getItem('project-hq-budget-limits')||'{}'))}catch{return normalizeBudgetLimits(null)}});
 const [financialCushion,setFinancialCushion]=useState<number>(()=>{try{return normalizeFinancialCushion(Number(localStorage.getItem('project-hq-financial-cushion')))}catch{return 0}});
 const [financeSettingsLoaded,setFinanceSettingsLoaded]=useState(false);
 const [headerConfig,setHeaderConfig]=useState<HeaderConfig>(defaultHeaderConfig);
 const [logoConfig,setLogoConfig]=useState<LogoConfig>(defaultLogoConfig);
 const [showcaseImages,setShowcaseImages]=useState<ShowcaseImage[]>([]);
 const [personalizationLoaded,setPersonalizationLoaded]=useState(false);
 useEffect(()=>{let active=true;void (async()=>{const [savedHeader,savedLogo,savedShowcase]=await Promise.all([getAppSetting<HeaderConfig>('header-config'),getAppSetting<LogoConfig>('logo-config'),getAppSetting<ShowcaseImage[]>('showcase-images')]);if(!active)return;if(savedHeader)setHeaderConfig({...defaultHeaderConfig,...savedHeader});else{const legacy=readHeaderConfig();if(legacy.image){setHeaderConfig(legacy);await saveAppSetting('header-config',legacy)}}if(savedLogo)setLogoConfig({...defaultLogoConfig,...savedLogo});if(Array.isArray(savedShowcase))setShowcaseImages(savedShowcase.filter(item=>item&&typeof item.id==='string'&&typeof item.src==='string'&&typeof item.name==='string').slice(0,MAX_SHOWCASE_IMAGES));setPersonalizationLoaded(true)})().catch(error=>{console.warn('Unable to load personalization',error);if(active)setPersonalizationLoaded(true)});return()=>{active=false}},[]);
 const saveHeaderConfig=async(value:HeaderConfig)=>{await saveAppSetting('header-config',value);setHeaderConfig(value)};
 const saveLogoConfig=async(value:LogoConfig)=>{await saveAppSetting('logo-config',value);setLogoConfig(value)};
 const saveShowcaseImages=async(value:ShowcaseImage[])=>{await saveAppSetting('showcase-images',value);setShowcaseImages(value)};
 useEffect(()=>{void getFinanceSettings().then(saved=>{if(saved){setBudgetLimits(normalizeBudgetLimits({monthly:saved.monthlyLimit,collection:saved.collectionLimit}));setFinancialCushion(normalizeFinancialCushion(saved.financialCushion))}setFinanceSettingsLoaded(true)}).catch(()=>setFinanceSettingsLoaded(true))},[]);
 useEffect(()=>{localStorage.setItem('project-hq-financial-cushion',String(financialCushion));localStorage.setItem('project-hq-budget-limits',JSON.stringify(budgetLimits));if(financeSettingsLoaded){const stamp=now();const settings:FinanceSettings={id:'main',monthlyLimit:budgetLimits.monthly,collectionLimit:budgetLimits.collection,collectionBalance:financeTotals(data.transactions,new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0'),budgetLimits.monthly).collection,monthlyBalance:financeTotals(data.transactions,new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0'),budgetLimits.monthly).monthly,freeBalance:financeTotals(data.transactions,new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0'),budgetLimits.monthly).free,financialCushion,currentMonth:new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0'),updatedAt:stamp};void saveFinanceSettings(settings)}},[budgetLimits,financialCushion,financeSettingsLoaded,data.transactions]);
 const refresh=useCallback(async()=>{const [projects,tasks,ideas,waiting,transactions,deletedGroups]=await Promise.all([listActive<Project>('project'),listActive<Task>('task'),listActive<Idea>('idea'),listActive<WaitingItem>('waiting'),listActive<Transaction>('transaction'),Promise.all([listDeleted<Project>('project').then(rows=>rows.map(record=>({kind:'project' as const,record}))),listDeleted<Task>('task').then(rows=>rows.map(record=>({kind:'task' as const,record}))),listDeleted<Idea>('idea').then(rows=>rows.map(record=>({kind:'idea' as const,record}))),listDeleted<WaitingItem>('waiting').then(rows=>rows.map(record=>({kind:'waiting' as const,record}))),listDeleted<Transaction>('transaction').then(rows=>rows.map(record=>({kind:'transaction' as const,record})))])]);setData({projects,tasks,ideas,waiting,transactions,deleted:deletedGroups.flat()});setLoading(false)},[]);
 useEffect(()=>{void refresh()},[refresh]);
 useEffect(()=>{if(!toast)return;const t=window.setTimeout(()=>setToast(''),2400);return()=>window.clearTimeout(t)},[toast]);
 const add=(kind:EntityKind)=>setDialog({kind});
 const edit=(kind:EntityKind,record:AnyRecord)=>setDialog({kind,record});
  const openProject=(project:Project)=>{setSelectedProjectId(project.id);setPage('projectDetail')};
 const afterSave=async()=>{setDialog(null);await refresh();setToast('Сохранено')};
 const remove=async(kind:EntityKind,id:string)=>{if(!window.confirm('Переместить запись в корзину?'))return;await softDelete(kind,id);await refresh();setToast('Перемещено в корзину')}; const restore=async(kind:EntityKind,id:string)=>{await restoreRecord(kind,id);await refresh();setToast('Запись восстановлена')};
 const exportData=async()=>{const json=await exportBackup();const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='hornys-azure-manager-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);setToast('Резервная копия создана')};
 const importData=async(file?:File)=>{if(!file)return;try{const importedFinanceSettings=await importBackup(await file.text());if(importedFinanceSettings){setBudgetLimits(normalizeBudgetLimits({monthly:importedFinanceSettings.monthlyLimit,collection:importedFinanceSettings.collectionLimit}));setFinancialCushion(normalizeFinancialCushion(importedFinanceSettings.financialCushion))}await refresh();setToast('Данные из копии импортированы')}catch(e){setToast(e instanceof Error?e.message:'Не удалось импортировать копию')}};
 const openTasks=data.tasks.filter(t=>t.status!=='done').length;
 const late=data.waiting.filter(w=>w.status!=='done'&&w.status!=='cancelled'&&isPast(w.nextCheckAt)).length;
 const kind=pageKinds[page];
 return <div className="app-shell">
  <header className="topbar azure-masthead"><HeaderComposition config={headerConfig} logoConfig={logoConfig}/></header>
  <main className="main-content">{loading?<div className="loading-state">Поднимаю наши проекты…</div>:<>
   {page==='home'&&<Dashboard data={data} budgetLimits={budgetLimits} financialCushion={financialCushion} openTasks={openTasks} late={late} showcaseImages={showcaseImages} onNavigate={setPage} onAdd={add} onEdit={edit} onOpenProject={openProject}/>}
   {page==='projects'&&<ListPage kind="project" title="Проекты" description="Направления, инициативы и личные планы." records={data.projects.filter(p=>p.status!=='completed'&&p.status!=='archived')} search={search} setSearch={setSearch} onAdd={()=>add('project')} onEdit={r=>edit('project',r)} onOpen={r=>openProject(r as Project)} onDelete={id=>remove('project',id)}/>}
   {page==='projectDetail'&&data.projects.find(p=>p.id===selectedProjectId)&&<ProjectDetail project={data.projects.find(p=>p.id===selectedProjectId)!} tasks={data.tasks.filter(t=>t.projectId===selectedProjectId)} ideas={data.ideas.filter(i=>i.projectId===selectedProjectId)} waiting={data.waiting.filter(w=>w.projectId===selectedProjectId)} transactions={data.transactions.filter(t=>t.projectId===selectedProjectId)} onBack={()=>setPage('projects')} onEdit={()=>{const p=data.projects.find(p=>p.id===selectedProjectId);if(p)edit('project',p)}} onEditTask={r=>edit('task',r)} onEditIdea={r=>edit('idea',r)} onAddTask={()=>add('task')}/>}
   {page==='tasks'&&<ListPage kind="task" title="Задачи" description="Конкретные действия и ближайшие шаги." records={data.tasks} search={search} setSearch={setSearch} onAdd={()=>add('task')} onEdit={r=>edit('task',r)} onDelete={id=>remove('task',id)} projects={data.projects}/>}
   {page==='ideas'&&<ListPage kind="idea" title="Идеи" description="Банк задумок, ссылок и будущих направлений." records={data.ideas} search={search} setSearch={setSearch} onAdd={()=>add('idea')} onEdit={r=>edit('idea',r)} onDelete={id=>remove('idea',id)}/>}
   {page==='waiting'&&<ListPage kind="waiting" title="Ожидание" description="Заказы, ответы и внешние зависимости." records={data.waiting} search={search} setSearch={setSearch} onAdd={()=>add('waiting')} onEdit={r=>edit('waiting',r)} onDelete={id=>remove('waiting',id)}/>}
   {page==='finance'&&<FinancePage records={data.transactions} projects={data.projects} budgetLimits={budgetLimits} financialCushion={financialCushion} onCushionChange={setFinancialCushion} onBudgetChange={setBudgetLimits} onAdd={()=>add('transaction')} onEdit={r=>edit('transaction',r)} onDelete={id=>remove('transaction',id)}/>}
   {page==='more'&&<MorePage onFinance={()=>setPage('finance')} onSettings={()=>setPage('settings')} onTrash={()=>setPage('trash')} onWaiting={()=>setPage('waiting')} onExport={exportData}/>}{page==='archive'&&<ArchivePage projects={data.projects.filter(p=>p.status==='completed'||p.status==='archived')} onOpenProject={openProject}/>}{page==='trash'&&<TrashPage records={data.deleted} onRestore={restore}/>}
   {page==='settings'&&<SettingsPage onExport={exportData} onImport={importData} onPersonalization={()=>setPage('personalization')}/>}{page==='personalization'&&<PersonalizationPage config={headerConfig} onSave={saveHeaderConfig} logoConfig={logoConfig} onSaveLogo={saveLogoConfig} showcaseImages={showcaseImages} onSaveShowcase={saveShowcaseImages} loaded={personalizationLoaded} onBack={()=>setPage('settings')}/>}
  </>}</main>
  {page!=='archive'&&page!=='trash'&&<button className="fab" onClick={()=>add(kind||'task')} aria-label="Добавить"><Plus size={23}/></button>}
  <nav className="bottom-nav">{navItems.map(n=>{const Icon=n.icon;return <button key={n.id} className={'nav-item '+(page===n.id||(n.id==='more'&&(page==='settings'||page==='finance'||page==='waiting'||page==='trash'||page==='personalization'))?'active':'')} onClick={()=>{setPage(n.id);setSearch('')}}><Icon size={19}/><span>{n.label}</span></button>})}</nav>
  {dialog&&<RecordDialog kind={dialog.kind} record={dialog.record} projects={data.projects} transactions={data.transactions} monthlyLimit={budgetLimits.monthly} initialProjectId={page==='projectDetail'?selectedProjectId||undefined:undefined} onClose={()=>setDialog(null)} onSaved={afterSave}/>}
  {toast&&<div className="toast"><CheckCircle2 size={16}/>{toast}</div>}
 </div>;
}
function sortByDueDate<T extends {dueDate?:string;status?:string}>(records:T[]){return [...records].sort((a,b)=>{const aDone=a.status==='done'||a.status==='completed'||a.status==='archived';const bDone=b.status==='done'||b.status==='completed'||b.status==='archived';if(aDone!==bDone)return Number(aDone)-Number(bDone);const aDate=a.dueDate||'9999-12-31';const bDate=b.dueDate||'9999-12-31';return aDate.localeCompare(bDate)});}
function pluralRu(n:number,one:string,few:string,many:string){const n10=n%10,n100=n%100;return n100>=11&&n100<=14?many:n10===1?one:n10>=2&&n10<=4?few:many;}
function Heading({title,description,eyebrow='HORNYS AZURE MANAGER',action}:{title:string;description?:string;eyebrow?:string;action?:ReactNode}){return <div className="section-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description&&<p>{description}</p>}</div>{action}</div>}
function Stat({label,value,icon:Icon,tone='blue'}:{label:string;value:string|number;icon:typeof Home;tone?:string}){return <div className="stat-card"><div className={'stat-icon '+tone}><Icon size={18}/></div><div className="stat-value">{value}</div><div className="stat-label">{label}</div></div>}
function Empty({title,description,action}:{title:string;description:string;action?:ReactNode}){return <div className="empty-state"><h3>{title}</h3><p>{description}</p>{action}</div>}
function BudgetGauge({title,remaining,limit,large=false,detail,overage=0}:{title:string;remaining:number;limit:number;large?:boolean;detail?:string;overage?:number}){
 const pct=limit>0?Math.max(0,Math.min(100,Math.round(remaining/limit*100))):0;
 return <div className={'budget-gauge '+(large?'budget-gauge-large':'')}>
  <div className="budget-gauge-title">{title}</div>
  <svg className="gauge-svg" viewBox="0 0 180 104" role="img" aria-label={title+': осталось '+money(remaining)+(limit>0?' из '+money(limit):', лимит не задан')}>
   <path className="gauge-track" d="M 18 90 A 72 72 0 0 1 162 90" pathLength="100"/>
   {limit>0&&<path className="gauge-progress" d="M 18 90 A 72 72 0 0 1 162 90" pathLength="100" strokeDasharray={pct+' 100'}/>} {overage>0&&<path className="gauge-surplus" d="M 25 90 A 65 65 0 0 1 155 90" pathLength="100" strokeDasharray={Math.min(100,overage/Math.max(1,limit)*100)+' 100'}/>} 
   <text className="gauge-percent" x="90" y="76" textAnchor="middle">{limit>0?pct+'%':'—'}</text>
  </svg>
  <div className="gauge-amount">{money(remaining)} <span>{limit>0?'/ '+money(limit):'доступно'}</span></div>
  {detail&&<div className="gauge-detail">{detail}</div>}
 </div>;
}
function ShowcaseGallery({images}:{images:ShowcaseImage[]}){
 const [activeIndex,setActiveIndex]=useState(0);
 const touchStart=useRef<number|null>(null);
 useEffect(()=>{setActiveIndex(current=>Math.min(current,Math.max(0,images.length-1)))},[images.length]);
 const move=(direction:number)=>{if(images.length<2)return;setActiveIndex(current=>(current+direction+images.length)%images.length)};
 const onTouchStart=(event:ReactTouchEvent<HTMLDivElement>)=>{touchStart.current=event.changedTouches[0]?.clientX??null};
 const onTouchEnd=(event:ReactTouchEvent<HTMLDivElement>)=>{const start=touchStart.current;touchStart.current=null;if(start===null)return;const delta=(event.changedTouches[0]?.clientX??start)-start;if(Math.abs(delta)>44)move(delta<0?1:-1)};
 const onKeyDown=(event:ReactKeyboardEvent<HTMLDivElement>)=>{if(event.key==='ArrowRight'){event.preventDefault();move(1)}else if(event.key==='ArrowLeft'){event.preventDefault();move(-1)}};
 const current=images[activeIndex];
 return <section className="showcase-gallery" aria-label="Витрина">
  <div className="showcase-heading">
   <div><h2>Витрина</h2><p>Арты, коллекция и то, что хочется сохранить рядом.</p></div>
  </div>
  <div className="showcase-stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onKeyDown={onKeyDown} tabIndex={images.length>1?0:undefined} role="group" aria-roledescription="карусель" aria-label="Фотографии витрины">
   {current?<>
    <img className="showcase-image" src={current.src} alt={current.name||'Изображение витрины'} draggable={false}/>
    {images.length>1&&<>
     <button type="button" className="showcase-arrow showcase-arrow-left" onClick={()=>move(-1)} aria-label="Предыдущее фото"><ChevronLeft size={24}/></button>
     <button type="button" className="showcase-arrow showcase-arrow-right" onClick={()=>move(1)} aria-label="Следующее фото"><ChevronRight size={24}/></button>
     <div className="showcase-counter">{activeIndex+1} / {images.length}</div>
     <div className="showcase-dots" aria-label="Выбор изображения">{images.map((image,index)=><button key={image.id} type="button" className={'showcase-dot'+(index===activeIndex?' active':'')} onClick={()=>setActiveIndex(index)} aria-label={'Показать фото '+(index+1)} aria-current={index===activeIndex?'true':undefined}/>)}</div>
    </>}
   </>:<div className="showcase-empty">
    <div className="showcase-empty-icon"><ImageIcon size={34}/></div><h3>Твоя витрина пока пуста</h3>
    <p>Добавь любимые арты, фотографии коллекции или изображения, которые хочется держать на виду. Управление изображениями находится в разделе «Персонализация».</p>
   </div>}
  </div>
 </section>;
}

function Dashboard({data,budgetLimits,financialCushion,openTasks,late,showcaseImages,onNavigate,onAdd,onEdit,onOpenProject}:{data:{projects:Project[];tasks:Task[];ideas:Idea[];waiting:WaitingItem[];transactions:Transaction[]};budgetLimits:{monthly:number;collection:number};financialCushion:number;openTasks:number;late:number;showcaseImages:ShowcaseImage[];onNavigate:(p:Page)=>void;onAdd:(k:EntityKind)=>void;onEdit:(k:EntityKind,r:AnyRecord)=>void;onOpenProject:(p:Project)=>void}){
 const upcoming=data.tasks.filter(t=>t.status!=='done'&&t.dueDate).sort((a,b)=>(a.dueDate||'').localeCompare(b.dueDate||'')).slice(0,3);
 const planned=data.transactions.filter(t=>t.type==='plannedExpense'&&t.status==='planned').reduce((n,t)=>n+t.amount,0);
 const now=new Date(); const monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
 const finance=financeTotals(data.transactions,monthKey,budgetLimits.monthly);
 const monthlyDetail='Свободно '+money(finance.free)+' · общий остаток '+money(finance.total);
 const stats=[{label:'Активные проекты',value:data.projects.filter(p=>p.status==='active').length,icon:FolderKanban,page:'projects' as const},{label:'Открытые задачи',value:openTasks,icon:ListChecks,page:'tasks' as const},{label:'Проверить ожидания',value:late,icon:Clock3,page:'waiting' as const},{label:'Идеи',value:data.ideas.length,icon:Lightbulb,page:'ideas' as const}];
 const quick=[{label:'Проект',kind:'project' as const,icon:FolderKanban},{label:'Задача',kind:'task' as const,icon:ListChecks},{label:'Идея',kind:'idea' as const,icon:Lightbulb},{label:'Ожидание',kind:'waiting' as const,icon:Clock3},{label:'Финансы',kind:'transaction' as const,icon:Wallet}];
 return <><ShowcaseGallery images={showcaseImages}/>
 <div className="stats-grid">{stats.map(s=>{const Icon=s.icon;return <button className="stat-card" key={s.page} onClick={()=>onNavigate(s.page)}><Icon className="stat-icon"/><div><strong>{s.value}</strong><span>{s.label}</span></div></button>})}</div>
 <section className="budget-section">
  <div className="section-heading"><h2>Бюджет</h2><button onClick={()=>onNavigate('finance')}>Настроить <ChevronRight size={15}/></button></div>
  <BudgetGauge large title="Месячный бюджет" remaining={finance.monthly} limit={budgetLimits.monthly} detail={monthlyDetail}/>
  <div className="budget-small-grid">
   <div className="budget-gauge"><div className="budget-gauge-title">Общий бюджет</div><div className="gauge-amount" style={{fontSize:22,margin:'24px 0 8px'}}>{money(finance.total)}</div><div className="gauge-detail">Финансовая подушка: {money(financialCushion)}</div></div>
   <BudgetGauge title="Бюджет коллекции" remaining={finance.collection} limit={budgetLimits.collection} overage={Math.max(0,finance.collection-budgetLimits.collection)} detail={finance.collection>budgetLimits.collection?'Мррр-запас '+money(finance.collection-budgetLimits.collection):'В пределах лимита'}/>
  </div>
 </section>
 <section className="quick-section"><div className="section-heading"><h2>Быстро добавить</h2><span>не потерять мысль</span></div><div className="quick-grid">{quick.map(q=>{const Icon=q.icon;return <button className="quick-action" key={q.kind} onClick={()=>onAdd(q.kind)}><Icon size={18}/><span>{q.label}</span></button>})}</div></section>
 <section className="section-block"><div className="section-heading"><h2>Активные проекты</h2><button onClick={()=>onNavigate('projects')}>Все <ChevronRight size={15}/></button></div>{data.projects.some(p=>p.status!=='completed'&&p.status!=='archived')?<div className="record-list">{sortByDueDate(data.projects.filter(p=>p.status!=='completed'&&p.status!=='archived')).slice(0,3).map(p=>{const projectTasks=data.tasks.filter(t=>t.projectId===p.id);const progress=projectTasks.length?Math.round(projectTasks.filter(t=>t.status==='done').length/projectTasks.length*100):0;return <button className="record-card" key={p.id} onClick={()=>onOpenProject(p)}><div className="record-icon"><FolderKanban size={18}/></div><div className="record-copy"><b>{p.title}</b><small>{p.category||'Без категории'} · {words[p.status]||p.status}</small><div className="progress"><i style={{width:progress+'%'}}/></div></div><ChevronRight size={17}/></button>})}</div>:<Empty title="Пока нет проектов" description="Создай первое направление — я помогу держать его в поле зрения." action={<button className="primary-button small" onClick={()=>onAdd('project')}><Plus size={15}/>Создать проект</button>}/>}</section>
 <section className="section-block"><div className="section-heading"><h2>Ближайшие задачи</h2><button onClick={()=>onNavigate('tasks')}>Все <ChevronRight size={15}/></button></div>{upcoming.length?<div className="record-list">{upcoming.map(t=><button className="record-card" key={t.id} onClick={()=>onEdit('task',t)}><div className="record-icon"><CalendarDays size={18}/></div><div className="record-copy"><b>{t.title}</b><small>{dateLabel(t.dueDate)} · {words[t.status]}</small></div><ChevronRight size={17}/></button>)}</div>:<p className="subtle-note">Срочных задач пока нет. Можно немного выдохнуть.</p>}</section>
 <button className="finance-summary" onClick={()=>onNavigate('finance')}><span><small>ЗАПЛАНИРОВАНО К ОПЛАТЕ</small><b>{money(planned)}</b></span><Wallet size={20}/></button>
 </>;
}
function ProjectShowcase({images,onSave}:{images:ShowcaseImage[];onSave:(images:ShowcaseImage[])=>Promise<void>}){
 const [draft,setDraft]=useState<ShowcaseImage[]>(images),[busy,setBusy]=useState(false),[saving,setSaving]=useState(false),[saved,setSaved]=useState(true),[error,setError]=useState('');
 useEffect(()=>{setDraft(images);setSaved(true)},[images]);
 const addImages=async(files:FileList|null)=>{if(!files?.length)return;setError('');const available=MAX_SHOWCASE_IMAGES-draft.length;if(available<=0){setError('В витрине проекта уже максимальное количество изображений.');return}setBusy(true);let totalChars=draft.reduce((sum,item)=>sum+item.src.length,0);const added:ShowcaseImage[]=[];const problems:string[]=[];const selected=Array.from(files).slice(0,available);for(const file of selected){if(!file.type.startsWith('image/')){problems.push(file.name+': неподдерживаемый тип файла');continue}try{const src=await compressImage(file);if(src.length>MAX_SHOWCASE_IMAGE_CHARS)throw new Error('после сжатия файл всё ещё слишком большой');if(totalChars+src.length>MAX_SHOWCASE_TOTAL_CHARS)throw new Error('достигнут лимит объёма витрины проекта');added.push({id:crypto.randomUUID(),src,name:file.name||'Изображение'});totalChars+=src.length}catch(e){problems.push(file.name+': '+(e instanceof Error?e.message:'не удалось обработать изображение'))}}if(added.length){setDraft(current=>[...current,...added]);setSaved(false)}if(files.length>available)problems.push('Добавлены первые '+available+' файлов: достигнут лимит '+MAX_SHOWCASE_IMAGES+' изображений');setError(problems.length?problems.join('. ')+'.':'');setBusy(false)};
 const moveImage=(index:number,direction:number)=>{setSaved(false);setDraft(current=>{const next=[...current],target=index+direction;if(target<0||target>=next.length)return current;[next[index],next[target]]=[next[target],next[index]];return next})};
 const removeImage=(id:string)=>{setSaved(false);setDraft(current=>current.filter(image=>image.id!==id))};
 const save=async()=>{setSaving(true);setError('');try{await onSave(draft);setSaved(true)}catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить витрину проекта. Попробуй ещё раз.')}finally{setSaving(false)}};
 return <section className="project-showcase-section">
  <ShowcaseGallery images={draft} title="Витрина проекта" description="Изображения и материалы, относящиеся к этому проекту." emptyTitle="Витрина проекта пока пуста" emptyDescription="Добавь изображения прямо здесь — они будут храниться отдельно от общей витрины главной страницы."/>
  <div className="showcase-gallery-toolbar"><span>Изображения · <b>{draft.length}</b> / {MAX_SHOWCASE_IMAGES}</span>
   <label className={'upload-image-button showcase-upload'+(busy||draft.length>=MAX_SHOWCASE_IMAGES?' disabled':'')}><Upload size={16}/>{busy?'Обрабатываю…':'Добавить изображения'}<input type="file" accept="image/*" multiple disabled={busy||draft.length>=MAX_SHOWCASE_IMAGES} onChange={e=>{void addImages(e.target.files);e.currentTarget.value=''}} hidden/></label>
  </div>
  {draft.length?<div className="showcase-management-grid">{draft.map((photo,index)=><article className="showcase-photo-card" key={photo.id}>
   <div className="showcase-photo-thumb"><img src={photo.src} alt={photo.name||'Изображение проекта'} loading="lazy"/></div>
   <div className="showcase-photo-name" title={photo.name}>{photo.name||'Изображение'}</div>
   <div className="showcase-photo-actions">
    <button type="button" className="photo-order-button" onClick={()=>moveImage(index,-1)} disabled={index===0} aria-label="Переместить выше"><ChevronUp size={15}/></button>
    <button type="button" className="photo-order-button" onClick={()=>moveImage(index,1)} disabled={index===draft.length-1} aria-label="Переместить ниже"><ChevronDown size={15}/></button>
    <button type="button" className="photo-remove-button" onClick={()=>removeImage(photo.id)}><Trash2 size={13}/><span>Убрать</span></button>
   </div>
  </article>)}</div>:<div className="showcase-management-empty"><ImageIcon size={25}/><b>Пока нет изображений</b><span>Можно добавить несколько файлов за один раз.</span></div>}
  <p className="personalization-hint">До {MAX_SHOWCASE_IMAGES} изображений на проект. Файлы сжимаются перед сохранением; общий объём витрины проекта ограничен {Math.round(MAX_SHOWCASE_TOTAL_CHARS/1_000_000)} МБ.</p>
  <div className="personalization-gallery-actions"><button className="primary-button" onClick={()=>void save()} disabled={busy||saving||saved}>{saving?'Сохраняю…':'Сохранить витрину проекта'}</button></div>
  {error&&<p className="form-error">{error}</p>}
 </section>;
}
function ProjectDetail({project,tasks,ideas,waiting,transactions,onBack,onEdit,onEditTask,onEditIdea,onAddTask}:{project:Project;tasks:Task[];ideas:Idea[];waiting:WaitingItem[];transactions:Transaction[];onBack:()=>void;onEdit:()=>void;onEditTask:(task:Task)=>void;onEditIdea:(idea:Idea)=>void;onAddTask:()=>void}){
 const done=tasks.filter(t=>t.status==='done').length;
 const progress=tasks.length?Math.round(done/tasks.length*100):0;
 return <><div className="project-detail-toolbar"><button className="secondary-button" onClick={onBack}><ArrowLeft size={16}/>Назад</button><button className="primary-button small" onClick={onEdit}><Pencil size={15}/>Редактировать</button></div><Heading eyebrow="ПРОЕКТ" title={project.title} description={project.category||"Без категории"}/><div className="project-detail-card"><div className="project-detail-meta"><span className="badge">{words[project.status]||project.status}</span><span className="badge">{words[project.priority]||project.priority}</span></div>{project.description&&<p>{project.description}</p>}<div className="project-progress-label"><span>Прогресс</span><b>{progress}%</b></div><div className="progress project-progress"><i style={{width:progress+"%"}}/></div><div className="project-dates">{project.startDate&&<span>Начало: {dateLabel(project.startDate)}</span>}{project.dueDate&&<span>Срок: {dateLabel(project.dueDate)}</span>}</div></div><div className="section-heading"><h2>Задачи · {tasks.length}</h2><button onClick={onAddTask}><Plus size={15}/> Добавить</button></div>{tasks.length?<div className="entity-list">{sortByDueDate(tasks).map(t=><button className="entity-card project-linked-task" key={t.id} onClick={()=>onEditTask(t)}><span className="record-icon"><ListChecks size={18}/></span><span className="entity-copy"><b>{t.title}</b><small>{words[t.status]||t.status} · {words[t.priority]||t.priority}</small></span><ChevronRight size={16}/></button>)}</div>:<Empty title="Задач пока нет" description="Добавь первый шаг, который приблизит проект к результату." action={<button className="primary-button small" onClick={onAddTask}><Plus size={15}/>Добавить задачу</button>}/>}<section className="section-block"><div className="section-heading"><h2>Архив проекта</h2><span>{(()=>{const n=tasks.filter(t=>t.status==='done').length+ideas.filter(i=>i.status==='converted').length;return `${n} ${pluralRu(n,'запись','записи','записей')}`})()}</span></div>{tasks.some(t=>t.status==='done')||ideas.some(i=>i.status==='converted')?<div className="entity-list">{tasks.filter(t=>t.status==='done').map(t=><article className="entity-card" key={t.id}><button className="entity-main-button" onClick={()=>onEditTask(t)}><b>{t.title}</b><small>Выполненная задача · {(t.photos||[]).length} фото</small></button>{(t.photos||[]).map((src,i)=><img key={i} src={src} alt="Фотоотчёт" style={{width:88,height:88,objectFit:'cover',borderRadius:12,margin:8}}/>)}</article>)}{ideas.filter(i=>i.status==='converted').map(i=><article className="entity-card" key={i.id}><button className="entity-main-button" onClick={()=>onEditIdea(i)}><b>{i.title}</b><small>Реализованная идея · {(i.photos||[]).length} фото</small></button>{(i.photos||[]).map((src,n)=><img key={n} src={src} alt="Фото реализации" style={{width:88,height:88,objectFit:'cover',borderRadius:12,margin:8}}/>)}</article>)}</div>:<p className="subtle-note">Завершённые задачи и реализованные идеи появятся здесь.</p>}</section><div className="project-related-grid"><div className="settings-info"><b>Ожидания</b><span>{waiting.length} {pluralRu(waiting.length,'запись','записи','записей')}</span></div><div className="settings-info"><b>Финансы</b><span>{transactions.length} {pluralRu(transactions.length,'операция','операции','операций')}</span></div></div></>;
}
function SearchField({value,onChange}:{value:string;onChange:(s:string)=>void}){return <label className="search-box"><Search size={17}/><input value={value} onChange={e=>onChange(e.target.value)} placeholder="Поиск…"/></label>}
function ListPage({kind,title,description,records,search,setSearch,onAdd,onEdit,onDelete,projects=[],onOpen}:{kind:EntityKind;title:string;description:string;records:any[];search:string;setSearch:(s:string)=>void;onAdd:()=>void;onEdit:(r:any)=>void;onDelete:(id:string)=>void;projects?:Project[];onOpen?:(r:any)=>void}){
 const filtered=sortByDueDate(records.filter(r=>[r.title,r.description,r.content,r.category,r.responsible].filter(Boolean).join(' ').toLowerCase().includes(search.toLowerCase())));
 return <><Heading title={title} description={description}/><div className="page-toolbar"><SearchField value={search} onChange={setSearch}/><button className="primary-button" onClick={onAdd}><Plus size={17}/>Добавить</button></div>{filtered.length?<div className="entity-list">{filtered.map(r=><article className="entity-card" key={r.id}><button className="entity-main-button" onClick={()=>onOpen?onOpen(r):onEdit(r)}><div className="entity-top"><span className="record-icon">{kind==='project'?<FolderKanban size={18}/>:kind==='task'?<ListChecks size={18}/>:kind==='idea'?<Lightbulb size={18}/>:kind==='waiting'?<Clock3 size={18}/>:<Wallet size={18}/>}</span><span className="entity-copy"><b>{r.title}</b><small>{projects.find(p=>p.id===r.projectId)?.title||r.category||r.responsible||'Общее'}</small></span><span className="badge">{words[r.status]||r.status}</span></div>{(r.description||r.content||r.notes)&&<p className="entity-description">{r.description||r.content||r.notes}</p>}<div className="entity-meta"><span>{r.dueDate?dateLabel(r.dueDate):r.date?dateLabel(r.date):r.nextCheckAt?'Проверка: '+dateLabel(r.nextCheckAt):''}</span>{r.priority&&<span>{words[r.priority]||r.priority}</span>}{kind==='transaction'&&<strong>{money(r.amount)}</strong>}</div></button><button className="delete-mini" onClick={()=>onDelete(r.id)} aria-label="В корзину"><Trash2 size={14}/></button></article>)}</div>:<Empty title={search?'Ничего не найдено':'Здесь пока пусто'} description={search?'Попробуй другой запрос.':'Добавь первую запись, чтобы начать.'} action={!search&&<button className="primary-button small" onClick={onAdd}><Plus size={15}/>Добавить</button>}/>}</>;
}
function FinancePage({records,projects,budgetLimits,financialCushion,onCushionChange,onBudgetChange,onAdd,onEdit,onDelete}:{records:Transaction[];projects:Project[];budgetLimits:{monthly:number;collection:number};financialCushion:number;onCushionChange:(v:number)=>void;onBudgetChange:(v:{monthly:number;collection:number})=>void;onAdd:()=>void;onEdit:(r:Transaction)=>void;onDelete:(id:string)=>void}){
 const planned=records.filter(t=>t.type==='plannedExpense'&&t.status==='planned').reduce((n,t)=>n+t.amount,0); const now=new Date(); const finance=financeTotals(records,now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0'),budgetLimits.monthly);
 const setLimit=(key:'monthly'|'collection',value:string)=>onBudgetChange({...budgetLimits,[key]:Math.max(0,Number(value)||0)});
 return <><Heading eyebrow="КОНТРОЛЬ БЮДЖЕТА" title="Финансы" description="Планируй платежи и фиксируй фактические суммы."/>
 <section className="budget-settings">
  <div><b>Лимиты бюджета</b><p>Укажи свои суммы в рублях. Они сохраняются на этом устройстве.</p></div>
  <label>Месячный лимит<input type="number" min="0" step="100" value={budgetLimits.monthly||''} placeholder="Не задан" onChange={e=>setLimit('monthly',e.target.value)}/></label>
  <label>Финансовая подушка<input type="number" min="0" step="100" value={financialCushion||''} placeholder="0" onChange={e=>onCushionChange(Math.max(0,Number(e.target.value)||0))}/></label>
  <label>Бюджет коллекции<input type="number" min="0" step="100" value={budgetLimits.collection||''} placeholder="Не задан" onChange={e=>setLimit('collection',e.target.value)}/></label>
  <small>Доходы попадают в свободные средства. Переводы распределяют их между бюджетами и не меняют общий остаток. Расходы списываются из выбранного бюджета. Финансовая подушка учитывается отдельно от общего остатка.</small>
 </section>
 <div className="finance-stats"><Stat label="Общий остаток" value={money(finance.total)} icon={Wallet}/><Stat label="Подушка" value={money(financialCushion)} icon={Wallet} tone="green"/><Stat label="Свободно" value={money(finance.free)} icon={ArrowDownToLine} tone="green"/><Stat label="Месячный остаток" value={money(finance.monthly)} icon={CalendarDays}/><Stat label="Коллекция" value={money(finance.collection)} icon={Wallet}/><Stat label="В плане" value={money(planned)} icon={CalendarDays} tone="amber"/></div><div className="page-toolbar"><span className="subtle-note">Основная валюта — RUB</span><button className="primary-button" onClick={onAdd}><Plus size={17}/>Операция</button></div>{records.length?<div className="entity-list">{[...records].sort((a,b)=>b.date.localeCompare(a.date)).map(t=><article className="entity-card" key={t.id}><button className="entity-main-button" onClick={()=>onEdit(t)}><div className="entity-top"><span className="record-icon"><Wallet size={18}/></span><span className="entity-copy"><b>{t.title}</b><small>{projects.find(p=>p.id===t.projectId)?.title||t.category} · {dateLabel(t.date)}</small></span><strong className={['income','refund'].includes(t.type)?'positive':''}>{['income','refund'].includes(t.type)?'+':t.type==='transfer'?'↔':'−'}{money(t.amount)}</strong></div><div className="entity-meta"><span>{words[t.type]||t.type}</span><span className="badge">{t.status==='paid'?(t.type==='income'?'Получено':t.type==='refund'?'Возвращено':'Оплачено'):words[t.status]||t.status}</span></div></button><button className="delete-mini" onClick={()=>onDelete(t.id)} aria-label="В корзину"><Trash2 size={14}/></button></article>)}</div>:<Empty title="Записей пока нет" description="Здесь будут плановые и фактические расходы, доходы и возвраты." action={<button className="primary-button small" onClick={onAdd}><Plus size={15}/>Добавить операцию</button>}/>}</>;
}
function MorePage({onFinance,onSettings,onTrash,onWaiting,onExport}:{onFinance:()=>void;onSettings:()=>void;onTrash:()=>void;onWaiting:()=>void;onExport:()=>void}){
 return <><Heading eyebrow="ДОПОЛНИТЕЛЬНО" title="Ещё" description="Ожидания, бюджет, данные и обслуживание приложения."/><div className="more-grid"><button className="more-card" onClick={onWaiting}><Clock3/><b>Ожидание</b><small>Ответы, заказы и внешние зависимости</small><ChevronRight/></button><button className="more-card" onClick={onFinance}><Wallet/><b>Финансы</b><small>План, расходы и доходы</small><ChevronRight/></button><button className="more-card" onClick={onTrash}><Trash2/><b>Корзина</b><small>Удалённые записи и их восстановление</small><ChevronRight/></button><button className="more-card" onClick={onSettings}><Settings/><b>Настройки</b><small>Резервные копии и хранение</small><ChevronRight/></button><button className="more-card" onClick={onExport}><ArrowDownToLine/><b>Экспорт данных</b><small>Создать резервную копию JSON</small><ChevronRight/></button></div></>;
}
function ArchivePage({projects,onOpenProject}:{projects:Project[];onOpenProject:(project:Project)=>void}){
 return <><Heading eyebrow="СОХРАНЁННЫЕ ПРОЕКТЫ" title="Архив проектов" description="Завершённые проекты, их задачи и фотоотчёты. Ничего не удаляется."/><h2>Завершённые проекты</h2>{projects.length?<div className="entity-list">{projects.map(p=><button className="entity-card" key={p.id} onClick={()=>onOpenProject(p)}><span className="entity-copy"><b>{p.title}</b><small>{words[p.status]||p.status} · {p.category||"Без категории"}</small></span><ChevronRight size={16}/></button>)}</div>:<Empty title="Архив пока пуст" description="Когда завершишь проект, он появится здесь. Его можно будет открыть и вернуть в работу."/>}</>;
}
function TrashPage({records,onRestore}:{records:{kind:EntityKind;record:AnyRecord}[];onRestore:(kind:EntityKind,id:string)=>void}){
 const kindNames:Record<EntityKind,string>={project:'Проект',task:'Задача',idea:'Идея',waiting:'Ожидание',transaction:'Финансы'};
 return <><Heading eyebrow="УДАЛЁННЫЕ ЗАПИСИ" title="Корзина" description="Здесь только удалённые записи. Их можно восстановить."/>{records.length?<div className="entity-list">{records.map(({kind,record})=><article className="entity-card" key={kind+'-'+record.id}><div className="entity-main-button archive-item"><span className="entity-copy"><b>{record.title}</b><small>{kindNames[kind]}</small></span><button className="secondary-button archive-restore" onClick={()=>onRestore(kind,record.id)}>Восстановить</button></div></article>)}</div>:<Empty title="Корзина пуста" description="Удалённые записи появятся здесь. Они не связаны с архивом проектов."/>}</>;
}
function SettingsPage({onExport,onImport,onPersonalization}:{onExport:()=>void;onImport:(f?:File)=>void;onPersonalization:()=>void}){
 return <><Heading title="Настройки" description="Персонализация, резервные копии и хранение данных."/><div className="settings-section"><button className="settings-card settings-card-button" onClick={onPersonalization}><div className="settings-icon"><ImageIcon size={20}/></div><div className="settings-copy"><b>Персонализация</b><small>Шапка и галерея на главной странице.</small></div><ChevronRight size={19}/></button><div className="settings-card"><div className="settings-icon"><ArrowDownToLine size={20}/></div><div className="settings-copy"><b>Резервная копия</b><small>Все проекты, задачи, идеи, ожидания и финансы в JSON.</small></div><button className="secondary-button" onClick={onExport}>Экспорт</button></div><label className="settings-card import-card"><div className="settings-icon"><ArrowUpFromLine size={20}/></div><div className="settings-copy"><b>Восстановление</b><small>Импорт объединяет записи по ID: совпадающие записи обновятся, остальные добавятся.</small></div><span className="secondary-button">Импорт</span><input type="file" accept="application/json,.json" onChange={e=>onImport(e.target.files?.[0])} hidden/></label><div className="settings-info"><div><span>Хранение</span><b>Локально на устройстве</b></div><div><span>Сеть</span><b>Не требуется для работы с данными</b></div><div><span>Версия</span><b>{packageInfo.version} · стабильная версия</b></div></div></div><p className="subtle-note">Перед очисткой данных приложения сохрани резервную копию отдельно.</p></>;
}
function PersonalizationPage({config,onSave,logoConfig,onSaveLogo,showcaseImages,onSaveShowcase,loaded,onBack}:{config:HeaderConfig;onSave:(value:HeaderConfig)=>Promise<void>;logoConfig:LogoConfig;onSaveLogo:(value:LogoConfig)=>Promise<void>;showcaseImages:ShowcaseImage[];onSaveShowcase:(value:ShowcaseImage[])=>Promise<void>;loaded:boolean;onBack:()=>void}){
 const [draft,setDraft]=useState<HeaderConfig>(config),[busy,setBusy]=useState(false),[headerSaving,setHeaderSaving]=useState(false),[error,setError]=useState('');
 const [logoDraft,setLogoDraft]=useState<LogoConfig>(logoConfig),[logoBusy,setLogoBusy]=useState(false),[logoSaving,setLogoSaving]=useState(false),[logoError,setLogoError]=useState('');
 const [galleryDraft,setGalleryDraft]=useState<ShowcaseImage[]>(showcaseImages),[galleryBusy,setGalleryBusy]=useState(false),[gallerySaved,setGallerySaved]=useState(true),[galleryError,setGalleryError]=useState('');
 useEffect(()=>{if(loaded){setGalleryDraft(showcaseImages);setGallerySaved(true)}},[loaded,showcaseImages]);
 const dragState=useRef<{pointerId:number;startX:number;startY:number;originX:number;originY:number}|null>(null);
 const logoDragState=useRef<{pointerId:number;startX:number;startY:number;originX:number;originY:number}|null>(null);
 const beginLogoDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{if(!logoDraft.image)return;event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);logoDragState.current={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,originX:logoDraft.x,originY:logoDraft.y}};
 const moveLogoDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{const drag=logoDragState.current;if(!drag||drag.pointerId!==event.pointerId)return;const viewport=event.currentTarget;const imageRect=viewport.querySelector('img')?.getBoundingClientRect();if(!imageRect)return;const viewportWidth=viewport.clientWidth,viewportHeight=viewport.clientHeight;const deltaX=event.clientX-drag.startX,deltaY=event.clientY-drag.startY;const x=moveCropPosition(drag.originX,deltaX,imageRect.width-viewportWidth),y=moveCropPosition(drag.originY,deltaY,imageRect.height-viewportHeight);setLogoDraft(p=>({...p,x,y}))};
 const endLogoDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{if(logoDragState.current?.pointerId===event.pointerId)logoDragState.current=null};
 const chooseLogo=async(file?:File)=>{if(!file)return;if(!file.type.startsWith('image/')){setLogoError('Выбери файл изображения.');return}setLogoBusy(true);setLogoError('');try{const image=await compressImage(file);if(image.length>12000000)throw new Error('Файл слишком большой. Выбери изображение меньшего размера.');setLogoDraft(p=>({...p,image}))}catch(e){setLogoError(e instanceof Error?e.message:'Не удалось загрузить логотип.')}finally{setLogoBusy(false)}};
 const saveLogo=async()=>{if(!loaded){setLogoError('Настройки ещё загружаются.');return}setLogoSaving(true);setLogoError('');try{await onSaveLogo(logoDraft)}catch{setLogoError('Не удалось сохранить логотип. Попробуй ещё раз.')}finally{setLogoSaving(false)}};
 const beginDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{if(!draft.image)return;event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);dragState.current={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,originX:draft.x,originY:draft.y}};
 const moveDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{const drag=dragState.current;if(!drag||drag.pointerId!==event.pointerId)return;const rect=event.currentTarget.getBoundingClientRect();setDraft(p=>({...p,x:Math.max(0,Math.min(100,drag.originX-(event.clientX-drag.startX)/Math.max(1,rect.width)*100)),y:Math.max(0,Math.min(100,drag.originY-(event.clientY-drag.startY)/Math.max(1,rect.height)*100))}))};
 const endDrag=(event:ReactPointerEvent<HTMLDivElement>)=>{if(dragState.current?.pointerId===event.pointerId)dragState.current=null};
 const choose=async(file?:File)=>{if(!file)return;if(!file.type.startsWith('image/')){setError('Выбери файл изображения.');return}setBusy(true);setError('');try{const image=await compressImage(file);if(image.length>12000000)throw new Error('Файл слишком большой. Выбери изображение меньшего размера.');setDraft(p=>({...p,image}))}catch(e){setError(e instanceof Error?e.message:'Не удалось загрузить изображение.')}finally{setBusy(false)}};
 const addShowcaseImages=async(files:FileList|null)=>{if(!files?.length)return;setGalleryError('');const available=MAX_SHOWCASE_IMAGES-galleryDraft.length;if(available<=0){setGalleryError('В витрине уже максимальное количество фотографий.');return}setGalleryBusy(true);let totalChars=galleryDraft.reduce((sum,item)=>sum+item.src.length,0);const added:ShowcaseImage[]=[];const problems:string[]=[];const selected=Array.from(files).slice(0,available);for(const file of selected){if(!file.type.startsWith('image/')){problems.push(file.name+': неподдерживаемый тип файла');continue}try{const src=await compressImage(file);if(src.length>MAX_SHOWCASE_IMAGE_CHARS)throw new Error('после сжатия файл всё ещё слишком большой');if(totalChars+src.length>MAX_SHOWCASE_TOTAL_CHARS)throw new Error('достигнут лимит объёма витрины');added.push({id:crypto.randomUUID(),src,name:file.name||'Изображение'});totalChars+=src.length}catch(e){problems.push(file.name+': '+(e instanceof Error?e.message:'не удалось обработать изображение'))}}if(added.length){setGalleryDraft(current=>[...current,...added]);setGallerySaved(false)}if(files.length>available)problems.push('Добавлены первые '+available+' файлов: достигнут лимит '+MAX_SHOWCASE_IMAGES+' изображений');setGalleryError(problems.length?problems.join('. ')+'.':'');setGalleryBusy(false)};
 const moveShowcaseImage=(index:number,direction:number)=>{setGallerySaved(false);setGalleryDraft(current=>{const next=[...current],target=index+direction;if(target<0||target>=next.length)return current;[next[index],next[target]]=[next[target],next[index]];return next})};
 const saveHeader=async()=>{if(!loaded){setError('Настройки ещё загружаются.');return}setHeaderSaving(true);setError('');try{await onSave(draft)}catch{setError('Не удалось сохранить шапку. Попробуй ещё раз.')}finally{setHeaderSaving(false)}};
 const saveGallery=async()=>{if(!loaded){setGalleryError('Настройки ещё загружаются.');return}setGalleryBusy(true);setGalleryError('');try{await onSaveShowcase(galleryDraft);setGallerySaved(true)}catch{setGalleryError('Не удалось сохранить витрину. Попробуй ещё раз.')}finally{setGalleryBusy(false)}};
 return <><button className="secondary-button personalization-back" onClick={onBack}><ArrowLeft size={16}/> Назад</button>
 <Heading title="Персонализация" description="Настрой шапку, логотип и личную витрину на главной странице."/>
 <section className="personalization-section"><div className="personalization-label"><ImageIcon size={18}/><b>Шапка приложения</b></div>
 <div className="header-preview"><HeaderComposition config={draft} logoConfig={logoDraft} preview dragHandlers={{onPointerDown:beginDrag,onPointerMove:moveDrag,onPointerUp:endDrag,onPointerCancel:endDrag}}/></div>
 {draft.image&&<p className="personalization-hint">Перетаскивай изображение прямо в предпросмотре или используй точные ползунки ниже.</p>}
 <label className="upload-image-button"><Upload size={17}/>{busy?'Обработка…':draft.image?'Заменить изображение':'Выбрать изображение'}<input type="file" accept="image/*" onChange={e=>{void choose(e.target.files?.[0]);e.currentTarget.value=''}} hidden/></label>
 {draft.image ? <div className="personalization-controls"><label className="personalization-control"><span>Масштаб <b>{draft.zoom.toFixed(2)}×</b></span><input type="range" min="1" max="2.5" step="0.05" value={draft.zoom} onChange={e=>setDraft(p=>({...p,zoom:Number(e.target.value)}))}/></label><label className="personalization-control"><span>Положение по горизонтали <b>{draft.x}%</b></span><input type="range" min="0" max="100" value={draft.x} onChange={e=>setDraft(p=>({...p,x:Number(e.target.value)}))}/></label><label className="personalization-control"><span>Положение по вертикали <b>{draft.y}%</b></span><input type="range" min="0" max="100" value={draft.y} onChange={e=>setDraft(p=>({...p,y:Number(e.target.value)}))}/></label></div> : null}
 <div className="personalization-header-actions"><button className="secondary-button" onClick={()=>{setDraft(defaultHeaderConfig);setError('')}} disabled={busy||headerSaving}><RotateCcw size={15}/> Сбросить шапку</button><button className="primary-button" onClick={saveHeader} disabled={busy||headerSaving||!loaded}>{headerSaving?'Сохраняю…':'Сохранить шапку'}</button></div>
 {error&&<p className="form-error">{error}</p>}
 </section>
 <section className="personalization-section logo-personalization">
  <div className="personalization-label"><ImageIcon size={18}/><b>Логотип приложения</b></div>
  <p className="personalization-hint">Выбери миниатюру для значка слева от названия Hornys Azure Manager. Перетаскивай изображение в предпросмотре или настрой область и масштаб ползунками.</p>
  <div className="logo-preview-wrap">
   <div className="logo-preview-stage is-draggable" onPointerDown={beginLogoDrag} onPointerMove={moveLogoDrag} onPointerUp={endLogoDrag} onPointerCancel={endLogoDrag}>
    {logoDraft.image?<CropImage key={logoDraft.image} src={logoDraft.image} x={logoDraft.x} y={logoDraft.y} zoom={logoDraft.zoom}/>:<span>♉</span>}
   </div>
   <span className="logo-preview-caption">Предпросмотр миниатюры</span>
  </div>
  <label className="upload-image-button"><Upload size={17}/>{logoBusy?'Обработка…':logoDraft.image?'Заменить миниатюру':'Выбрать миниатюру'}<input type="file" accept="image/*" onChange={e=>{void chooseLogo(e.target.files?.[0]);e.currentTarget.value=''}} hidden/></label>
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
  <div className="personalization-label"><ImageIcon size={18}/><b>Витрина главной страницы</b></div>
  <p className="personalization-hint">Добавляй арты, фотографии фигурок и другие изображения. На главной их можно листать свайпом влево и вправо. Изображения сохраняются только на этом устройстве.</p>
  {!loaded?<div className="subtle-note">Загружаю сохранённую витрину…</div>:<>
   <div className="showcase-gallery-toolbar"><span>Фотографии · <b>{galleryDraft.length}</b> / {MAX_SHOWCASE_IMAGES}</span>
    <label className={'upload-image-button showcase-upload'+(galleryBusy||galleryDraft.length>=MAX_SHOWCASE_IMAGES?' disabled':'')}><Upload size={16}/>{galleryBusy?'Обрабатываю…':'Добавить фотографии'}<input type="file" accept="image/*" multiple disabled={galleryBusy||galleryDraft.length>=MAX_SHOWCASE_IMAGES} onChange={e=>{void addShowcaseImages(e.target.files);e.currentTarget.value=''}} hidden/></label>
   </div>
   {galleryDraft.length?<div className="showcase-management-grid">{galleryDraft.map((photo,index)=><article className="showcase-photo-card" key={photo.id}>
    <div className="showcase-photo-thumb"><img src={photo.src} alt={photo.name||'Фотография витрины'} loading="lazy"/></div>
    <div className="showcase-photo-name" title={photo.name}>{photo.name||'Изображение'}</div>
    <div className="showcase-photo-actions">
     <button type="button" className="photo-order-button" onClick={()=>moveShowcaseImage(index,-1)} disabled={index===0} aria-label="Переместить выше"><ChevronUp size={15}/></button>
     <button type="button" className="photo-order-button" onClick={()=>moveShowcaseImage(index,1)} disabled={index===galleryDraft.length-1} aria-label="Переместить ниже"><ChevronDown size={15}/></button>
     <button type="button" className="photo-remove-button" onClick={()=>{setGallerySaved(false);setGalleryDraft(current=>current.filter(item=>item.id!==photo.id))}} aria-label={'Удалить '+(photo.name||'изображение')}><Trash2 size={15}/><span>Удалить</span></button>
    </div>
   </article>)}</div>:<div className="showcase-management-empty"><ImageIcon size={25}/><b>Пока нет фотографий</b><span>Выбери одно или несколько изображений, чтобы наполнить витрину.</span></div>}
   <p className="personalization-hint">До {MAX_SHOWCASE_IMAGES} изображений. Каждое фото сжимается перед сохранением; общий объём витрины ограничен {Math.round(MAX_SHOWCASE_TOTAL_CHARS/1_000_000)} МБ.</p>
   <div className="personalization-gallery-actions"><button className="primary-button" onClick={saveGallery} disabled={galleryBusy||gallerySaved||!loaded}>{galleryBusy?'Сохраняю…':'Сохранить витрину'}</button></div>
  </>}
  {galleryError&&<p className="form-error">{galleryError}</p>}
 </section>
 <p className="subtle-note">Шапка и витрина хранятся локально на этом устройстве в IndexedDB. Они не загружаются в интернет.</p></>;
}
function RecordDialog({kind,record,projects,transactions,monthlyLimit,initialProjectId,onClose,onSaved}:{kind:EntityKind;record?:AnyRecord;projects:Project[];transactions:Transaction[];monthlyLimit:number;initialProjectId?:string;onClose:()=>void;onSaved:()=>void}){
 const [form,setForm]=useState<FormValues>(()=>({...formDefaults(kind,record),...(kind==='task'&&!record&&initialProjectId?{projectId:initialProjectId}:{})})),[photos,setPhotos]=useState<string[]>((record as Task|Idea|undefined)?.photos||[]),[saving,setSaving]=useState(false),[processingPhotos,setProcessingPhotos]=useState(0),[error,setError]=useState('');
 const addPhotos=(files:FileList|null)=>{if(!files)return;const selected=Array.from(files).filter(file=>file.type.startsWith('image/'));if(!selected.length)return;setError('');setProcessingPhotos(count=>count+selected.length);void Promise.allSettled(selected.map(file=>compressImage(file))).then(results=>{const images=results.filter((result):result is PromiseFulfilledResult<string>=>result.status==='fulfilled').map(result=>result.value);if(images.length)setPhotos(current=>[...current,...images]);const failed=results.length-images.length;if(failed)setError(failed===selected.length?'Не удалось обработать выбранные изображения.':`Не удалось обработать изображений: ${failed}.`)}).finally(()=>setProcessingPhotos(count=>Math.max(0,count-selected.length)))};
 const title=kind==='project'?'Проект':kind==='task'?'Задача':kind==='idea'?'Идея':kind==='waiting'?'Ожидание':'Финансовая операция';
 const set=(key:string,value:string)=>setForm(p=>({...p,[key]:value}));
 const save=async(e:FormEvent)=>{e.preventDefault();if(kind!=='transaction'&&!form.title.trim()){setError('Добавь название.');return}setSaving(true);setError('');try{
 const common=record?{id:record.id,createdAt:record.createdAt,deletedAt:record.deletedAt}:{};
 let p:any={...common,createdAt:common.createdAt||new Date().toISOString(),title:form.title.trim()||'Финансовая операция'};
 if(kind==='project')p={...p,description:form.description,category:form.category,status:form.status,priority:form.priority,startDate:form.startDate||undefined,dueDate:form.dueDate||undefined,progressMode:'automatic',manualProgress:0};
 if(kind==='task')p={...p,description:form.description,projectId:form.projectId||undefined,status:form.status,priority:form.priority,dueDate:form.dueDate||undefined,tags:(record as Task|undefined)?.tags||[],photos,completedAt:form.status==='done'?new Date().toISOString():undefined};
 if(kind==='idea')p={...p,content:form.content,category:form.category,status:form.status,estimatedBudget:form.estimatedBudget?Number(form.estimatedBudget):undefined,projectId:form.projectId||undefined,links:(record as Idea|undefined)?.links||[],photos};
 if(kind==='waiting')p={...p,description:form.description,projectId:form.projectId||undefined,responsible:form.responsible,status:form.status,lastContactAt:form.lastContactAt||undefined,expectedAt:form.expectedAt||undefined,nextCheckAt:form.nextCheckAt||undefined,notes:form.notes};
 if(kind==='transaction'){
  p={...p,projectId:form.projectId||undefined,amount:Number(form.amount)||0,currency:'RUB',type:form.type,status:form.status,category:form.category,date:form.date,comment:form.comment,account:form.type==='income'?'free':form.account||'monthly',targetAccount:form.type==='transfer'?form.targetAccount:undefined};
  if(!(p.amount>0)){setError('Укажи сумму больше нуля.');setSaving(false);return}
  if(p.status==='paid'&&(p.type==='expense'||p.type==='plannedExpense'||p.type==='transfer')){
   const candidate=[...transactions.filter(t=>t.id!==p.id),p as Transaction];
   const operationMonth=typeof p.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)?p.date.slice(0,7):new Date().toISOString().slice(0,7);
   const balances=financeTotals(candidate,operationMonth,monthlyLimit,{date:p.date,createdAt:p.createdAt});
   const source=p.type==='transfer'?p.account:p.account;
   const available=source==='free'?balances.free:source==='collection'?balances.collection:balances.monthly;
   if(available< -0.001){setError('Недостаточно средств в выбранном бюджете. Сначала пополни его переводом.');setSaving(false);return}
  }
 }
 await saveRecord(kind,p);onSaved();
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
