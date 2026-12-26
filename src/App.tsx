import {useCallback,useEffect,useState,type FormEvent,type PointerEvent as ReactPointerEvent} from 'react';
import {Archive,ArrowDownToLine,ArrowUpFromLine,CalendarDays,CheckCircle2,ChevronRight,Clock3,FolderKanban,Home,Image as ImageIcon,Lightbulb,ListChecks,Pencil,Plus,Settings,Trash2,Wallet,X} from 'lucide-react';
import {exportBackup,importBackup,listActive,listDeleted,restoreRecord,saveRecord,softDelete,getFinanceSettings,saveFinanceSettings,getAppSetting,saveAppSetting,now} from './lib/repository';
import {isPast} from './lib/format';
import {pluralRu,sortByDueDate} from './domain/records';
import {financeTotals} from './lib/finance';
import {normalizeBudgetLimits,normalizeFinancialCushion} from './lib/finance-settings';
import packageInfo from '../package.json';
import type {EntityKind,Project,Task,Idea,WaitingItem,Transaction,FinanceSettings,ShowcaseImage} from './types';
import {BudgetGauge,Empty,Heading,SearchField,ShowcaseGallery,Stat} from './components/common';
import {Dashboard} from './features/dashboard/Dashboard';
import {recordLabels as words} from './domain/labels';
import {ProjectDetail} from './features/projects/ProjectDetail';
import {RecordList as ListPage} from './features/records/RecordList';
import {FinancePage} from './features/finance/FinancePage';
import {RecordDialog} from './features/records/RecordDialog';
import {HeaderComposition} from './features/personalization/HeaderComposition';
import {PersonalizationPage} from './features/personalization/PersonalizationPage';
import {defaultHeaderConfig,defaultLogoConfig,readLegacyHeaderConfig} from './features/personalization/model';
import type {HeaderConfig,LogoConfig} from './features/personalization/model';

type Page='home'|'projects'|'projectDetail'|'tasks'|'ideas'|'waiting'|'finance'|'more'|'settings'|'personalization'|'archive'|'trash';
const pageKinds:Record<string,EntityKind>={projects:'project',tasks:'task',ideas:'idea',waiting:'waiting',finance:'transaction'};
const navItems:{id:Page;label:string;icon:typeof Home}[]=[{id:'home',label:'Главная',icon:Home},{id:'projects',label:'Проекты',icon:FolderKanban},{id:'tasks',label:'Задачи',icon:ListChecks},{id:'ideas',label:'Идеи',icon:Lightbulb},{id:'archive',label:'Архив',icon:Archive},{id:'more',label:'Ещё',icon:Settings}];
 project:[['planned','Запланирован'],['active','Активен'],['paused','На паузе'],['waiting','Ожидает'],['completed','Завершён']],
 task:[['todo','К выполнению'],['inProgress','В работе'],['waiting','Ожидает'],['deferred','Отложено'],['done','Выполнено']],
 idea:[['new','Новая'],['review','На рассмотрении'],['promising','Перспективная'],['converted','Преобразована'],['rejected','Отклонена']],
 waiting:[['waiting','Ожидание'],['replied','Получен ответ'],['remind','Напомнить'],['overdue','Просрочено'],['done','Завершено'],['cancelled','Отменено']],
 transaction:[['planned','Запланировано'],['paid','Оплачено'],['cancelled','Отменено']]
};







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
 useEffect(()=>{let active=true;void (async()=>{const [savedHeader,savedLogo,savedShowcase]=await Promise.all([getAppSetting<HeaderConfig>('header-config'),getAppSetting<LogoConfig>('logo-config'),getAppSetting<ShowcaseImage[]>('showcase-images')]);if(!active)return;if(savedHeader)setHeaderConfig({...defaultHeaderConfig,...savedHeader});else{const legacy=readLegacyHeaderConfig();if(legacy.image){setHeaderConfig(legacy);await saveAppSetting('header-config',legacy)}}if(savedLogo)setLogoConfig({...defaultLogoConfig,...savedLogo});if(Array.isArray(savedShowcase))setShowcaseImages(savedShowcase.filter(item=>item&&typeof item.id==='string'&&typeof item.src==='string'&&typeof item.name==='string').slice(0,MAX_SHOWCASE_IMAGES));setPersonalizationLoaded(true)})().catch(error=>{console.warn('Unable to load personalization',error);if(active)setPersonalizationLoaded(true)});return()=>{active=false}},[]);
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
 const saveProjectShowcase=async(projectId:string,images:ShowcaseImage[])=>{const project=data.projects.find(item=>item.id===projectId);if(!project)throw new Error('Проект не найден.');await saveRecord<Project>('project',{...project,showcaseImages:images});await refresh();setToast('Витрина проекта сохранена')};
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
   {page==='projectDetail'&&data.projects.find(p=>p.id===selectedProjectId)&&<ProjectDetail project={data.projects.find(p=>p.id===selectedProjectId)!} tasks={data.tasks.filter(t=>t.projectId===selectedProjectId)} ideas={data.ideas.filter(i=>i.projectId===selectedProjectId)} waiting={data.waiting.filter(w=>w.projectId===selectedProjectId)} transactions={data.transactions.filter(t=>t.projectId===selectedProjectId)} onBack={()=>setPage('projects')} onEdit={()=>{const p=data.projects.find(p=>p.id===selectedProjectId);if(p)edit('project',p)}} onEditTask={r=>edit('task',r)} onEditIdea={r=>edit('idea',r)} onAddTask={()=>add('task')} onSaveShowcase={images=>saveProjectShowcase(selectedProjectId!,images)}/>}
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








































































