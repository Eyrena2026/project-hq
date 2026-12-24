import {useCallback,useEffect,useState,type FormEvent,type ReactNode} from 'react';
import {Archive,ArrowDownToLine,ArrowUpFromLine,ArrowLeft,CalendarDays,CheckCircle2,ChevronRight,Clock3,FolderKanban,Home,Lightbulb,ListChecks,Pencil,Plus,Search,Settings,Trash2,Wallet,X} from 'lucide-react';
import {exportBackup,importBackup,listActive,listDeleted,restoreRecord,saveRecord,softDelete,getFinanceSettings,saveFinanceSettings,now} from './lib/repository';
import {dateLabel,isPast,money} from './lib/format';
import type {EntityKind,Project,Task,Idea,WaitingItem,Transaction,FinanceSettings} from './types';

type Page='home'|'projects'|'projectDetail'|'tasks'|'ideas'|'waiting'|'finance'|'more'|'settings'|'archive';
type AnyRecord=Project|Task|Idea|WaitingItem|Transaction;
type FormValues=Record<string,string>;
type BudgetAccount='free'|'monthly'|'collection';
const accountOptions:[string,string][]=[['free','Свободные средства'],['monthly','Месячный бюджет'],['collection','Бюджет коллекции']];
function financeTotals(records:Transaction[],monthKey:string,monthlyLimit=0){
 const paid=records.filter(t=>t.status==='paid'&&t.type!=='plannedExpense').sort((a,b)=>a.date.localeCompare(b.date)||(a.createdAt||'').localeCompare(b.createdAt||''));
 const firstMonth=paid.length?paid[0].date.slice(0,7):monthKey;
 let free=0,monthly=0,collection=0,total=0,activeMonth=firstMonth;
 const moveToMonth=(nextMonth:string)=>{
  while(activeMonth<nextMonth){
   free+=Math.max(0,monthly);monthly=0;
   const [year,month]=activeMonth.split('-').map(Number);
   const nextYear=month===12?year+1:year,nextMonth=month===12?1:month+1;
   activeMonth=nextYear+'-'+String(nextMonth).padStart(2,'0');
   const allocation=Math.min(Math.max(0,monthlyLimit),Math.max(0,free));
   free-=allocation;monthly=allocation;
  }
 };
 for(const t of paid){
  const transactionMonth=t.date.slice(0,7);
  if(transactionMonth>activeMonth)moveToMonth(transactionMonth);
  const amount=Math.max(0,Number(t.amount)||0);
  const legacyAccount:BudgetAccount=(t.category||'').trim().toLocaleLowerCase('ru-RU')==='коллекция'?'collection':'monthly';
  const account=(t.account||legacyAccount) as BudgetAccount;
  if(t.type==='income'){free+=amount;total+=amount;}
  else if(t.type==='refund'){const destination=(t.account||'free') as BudgetAccount;if(destination==='free')free+=amount;else if(destination==='monthly')monthly+=amount;else collection+=amount;total+=amount;}
  else if(t.type==='expense'){if(account==='free')free-=amount;else if(account==='monthly')monthly-=amount;else collection-=amount;total-=amount;}
  else if(t.type==='transfer'){
   const source=(t.account||'free') as BudgetAccount,destination=(t.targetAccount||'monthly') as BudgetAccount;
   if(source==='free')free-=amount;else if(source==='monthly')monthly-=amount;else collection-=amount;
   if(destination==='free')free+=amount;else if(destination==='monthly')monthly+=amount;else collection+=amount;
  }
 }
 if(activeMonth<monthKey)moveToMonth(monthKey);
 return {total,free,monthly,collection};
}
const pageKinds:Record<string,EntityKind>={projects:'project',tasks:'task',ideas:'idea',waiting:'waiting',finance:'transaction'};
const navItems:{id:Page;label:string;icon:typeof Home}[]=[{id:'home',label:'Главная',icon:Home},{id:'projects',label:'Проекты',icon:FolderKanban},{id:'tasks',label:'Задачи',icon:ListChecks},{id:'ideas',label:'Идеи',icon:Lightbulb},{id:'more',label:'Ещё',icon:Archive}];
const statuses:Record<EntityKind,[string,string][]>={
 project:[['planned','Запланирован'],['active','Активен'],['paused','На паузе'],['waiting','Ожидает'],['completed','Завершён'],['archived','Архив']],
 task:[['todo','К выполнению'],['inProgress','В работе'],['waiting','Ожидает'],['deferred','Отложено'],['done','Выполнено']],
 idea:[['new','Новая'],['review','На рассмотрении'],['promising','Перспективная'],['converted','Преобразована'],['rejected','Отклонена']],
 waiting:[['waiting','Ожидание'],['replied','Получен ответ'],['remind','Напомнить'],['overdue','Просрочено'],['done','Завершено'],['cancelled','Отменено']],
 transaction:[['planned','Запланировано'],['paid','Оплачено'],['cancelled','Отменено']]
};
const priorities:[string,string][]=[['low','Низкий'],['normal','Обычный'],['high','Высокий'],['critical','Критический']];
const types:[string,string][]=[['plannedExpense','Плановый расход'],['expense','Расход'],['income','Доход'],['transfer','Перевод'],['refund','Возврат']];
const words:Record<string,string>={idea:'Идея',planned:'Запланирован',active:'Активен',paused:'На паузе',waiting:'Ожидает',completed:'Завершён',archived:'Архив',todo:'К выполнению',inProgress:'В работе',deferred:'Отложено',done:'Выполнено',new:'Новая',review:'На рассмотрении',promising:'Перспективная',converted:'Преобразована',rejected:'Отклонена',replied:'Ответ получен',remind:'Напомнить',overdue:'Просрочено',cancelled:'Отменено',plannedExpense:'Плановый расход',expense:'Расход',income:'Доход',reserve:'Резерв',refund:'Возврат',paid:'Оплачено'};
function formDefaults(kind:EntityKind,record?:AnyRecord):FormValues{const r:any=record||{};return {title:r.title||'',description:r.description||'',category:r.category||'',status:r.status||(kind==='project'?'planned':kind==='task'?'todo':kind==='idea'?'new':kind==='waiting'?'waiting':'planned'),priority:r.priority||'normal',projectId:r.projectId||'',dueDate:r.dueDate||'',startDate:r.startDate||'',manualProgress:String(r.manualProgress??0),content:r.content||'',estimatedBudget:String(r.estimatedBudget??''),responsible:r.responsible||'',lastContactAt:r.lastContactAt||'',expectedAt:r.expectedAt||'',nextCheckAt:r.nextCheckAt||'',notes:r.notes||'',amount:String(r.amount??''),currency:r.currency||'RUB',type:r.type||'plannedExpense',date:r.date||new Date().toISOString().slice(0,10),comment:r.comment||'',account:r.account||(r.category?.trim().toLocaleLowerCase('ru-RU')==='коллекция'?'collection':r.type==='income'?'free':'monthly'),targetAccount:r.targetAccount||'monthly'};}

function App(){
 const [page,setPage]=useState<Page>('home');
 const [data,setData]=useState({projects:[] as Project[],tasks:[] as Task[],ideas:[] as Idea[],waiting:[] as WaitingItem[],transactions:[] as Transaction[],deleted:[] as {kind:EntityKind;record:AnyRecord}[]});
 const [loading,setLoading]=useState(true),[search,setSearch]=useState(''),[dialog,setDialog]=useState<{kind:EntityKind;record?:AnyRecord}|null>(null),[toast,setToast]=useState(''),[selectedProjectId,setSelectedProjectId]=useState<string|null>(null);
 const [budgetLimits,setBudgetLimits]=useState<{monthly:number;overall:number;collection:number}>(()=>{try{const saved=localStorage.getItem('project-hq-budget-limits');return saved?{monthly:0,overall:0,collection:0,...JSON.parse(saved)}:{monthly:0,overall:0,collection:0}}catch{return {monthly:0,overall:0,collection:0}}});
 const [financialCushion,setFinancialCushion]=useState<number>(()=>{try{return Number(localStorage.getItem('project-hq-financial-cushion'))||0}catch{return 0}});
 const [financeSettingsLoaded,setFinanceSettingsLoaded]=useState(false);
 useEffect(()=>{void getFinanceSettings().then(saved=>{if(saved){setBudgetLimits({monthly:saved.monthlyLimit,overall:0,collection:saved.collectionLimit});setFinancialCushion(saved.financialCushion)}setFinanceSettingsLoaded(true)}).catch(()=>setFinanceSettingsLoaded(true))},[]);
 useEffect(()=>{localStorage.setItem('project-hq-financial-cushion',String(financialCushion));localStorage.setItem('project-hq-budget-limits',JSON.stringify(budgetLimits));if(financeSettingsLoaded){const stamp=now();const settings:FinanceSettings={id:'main',monthlyLimit:budgetLimits.monthly,collectionLimit:budgetLimits.collection,collectionBalance:financeTotals(data.transactions,new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0'),budgetLimits.monthly).collection,monthlyBalance:financeTotals(data.transactions,new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0'),budgetLimits.monthly).monthly,freeBalance:financeTotals(data.transactions,new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0'),budgetLimits.monthly).free,financialCushion,currentMonth:new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0'),updatedAt:stamp};void saveFinanceSettings(settings)}},[budgetLimits,financialCushion,financeSettingsLoaded,data.transactions]);
 const refresh=useCallback(async()=>{const [projects,tasks,ideas,waiting,transactions,deletedGroups]=await Promise.all([listActive<Project>('project'),listActive<Task>('task'),listActive<Idea>('idea'),listActive<WaitingItem>('waiting'),listActive<Transaction>('transaction'),Promise.all([listDeleted<Project>('project').then(rows=>rows.map(record=>({kind:'project' as const,record}))),listDeleted<Task>('task').then(rows=>rows.map(record=>({kind:'task' as const,record}))),listDeleted<Idea>('idea').then(rows=>rows.map(record=>({kind:'idea' as const,record}))),listDeleted<WaitingItem>('waiting').then(rows=>rows.map(record=>({kind:'waiting' as const,record}))),listDeleted<Transaction>('transaction').then(rows=>rows.map(record=>({kind:'transaction' as const,record})))])]);setData({projects,tasks,ideas,waiting,transactions,deleted:deletedGroups.flat()});setLoading(false)},[]);
 useEffect(()=>{void refresh()},[refresh]);
 useEffect(()=>{if(!toast)return;const t=window.setTimeout(()=>setToast(''),2400);return()=>window.clearTimeout(t)},[toast]);
 const add=(kind:EntityKind)=>setDialog({kind});
 const edit=(kind:EntityKind,record:AnyRecord)=>setDialog({kind,record});
  const openProject=(project:Project)=>{setSelectedProjectId(project.id);setPage('projectDetail')};
 const afterSave=async()=>{setDialog(null);await refresh();setToast('Сохранено')};
 const remove=async(kind:EntityKind,id:string)=>{if(!window.confirm('Переместить запись в корзину?'))return;await softDelete(kind,id);await refresh();setToast('Перемещено в корзину')}; const restore=async(kind:EntityKind,id:string)=>{await restoreRecord(kind,id);await refresh();setToast('Запись восстановлена')};
 const exportData=async()=>{const json=await exportBackup();const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='project-hq-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();URL.revokeObjectURL(url);setToast('Резервная копия создана')};
 const importData=async(file?:File)=>{if(!file)return;try{await importBackup(await file.text());await refresh();setToast('Резервная копия восстановлена')}catch(e){setToast(e instanceof Error?e.message:'Не удалось импортировать копию')}};
 const openTasks=data.tasks.filter(t=>t.status!=='done').length;
 const late=data.waiting.filter(w=>w.status!=='done'&&w.status!=='cancelled'&&isPast(w.nextCheckAt)).length;
 const kind=pageKinds[page];
 return <div className="app-shell">
  <header className="topbar"><button className="brand-mark" onClick={()=>setPage('home')} aria-label="Главная"><span>♉</span></button><div className="brand-copy"><div className="brand-title">Project <span>HQ</span></div><div className="brand-subtitle">Azure Edition · личный центр</div></div><button className="icon-button" onClick={()=>setPage('tasks')} aria-label="Поиск"><Search size={19}/></button><button className="avatar-button" onClick={()=>setPage('settings')} aria-label="Настройки">A</button></header>
  <main className="main-content">{loading?<div className="loading-state">Поднимаю наши проекты…</div>:<>
   {page==='home'&&<Dashboard data={data} budgetLimits={budgetLimits} financialCushion={financialCushion} openTasks={openTasks} late={late} onNavigate={setPage} onAdd={add} onEdit={edit} onOpenProject={openProject}/>}
   {page==='projects'&&<ListPage kind="project" title="Проекты" description="Направления, инициативы и личные планы." records={data.projects} search={search} setSearch={setSearch} onAdd={()=>add('project')} onEdit={r=>edit('project',r)} onOpen={r=>openProject(r as Project)} onDelete={id=>remove('project',id)}/>}
   {page==='projectDetail'&&data.projects.find(p=>p.id===selectedProjectId)&&<ProjectDetail project={data.projects.find(p=>p.id===selectedProjectId)!} tasks={data.tasks.filter(t=>t.projectId===selectedProjectId)} waiting={data.waiting.filter(w=>w.projectId===selectedProjectId)} transactions={data.transactions.filter(t=>t.projectId===selectedProjectId)} onBack={()=>setPage('projects')} onEdit={()=>{const p=data.projects.find(p=>p.id===selectedProjectId);if(p)edit('project',p)}} onEditTask={r=>edit('task',r)} onAddTask={()=>add('task')}/>}
   {page==='tasks'&&<ListPage kind="task" title="Задачи" description="Конкретные действия и ближайшие шаги." records={data.tasks} search={search} setSearch={setSearch} onAdd={()=>add('task')} onEdit={r=>edit('task',r)} onDelete={id=>remove('task',id)} projects={data.projects}/>}
   {page==='ideas'&&<ListPage kind="idea" title="Идеи" description="Банк задумок, ссылок и будущих направлений." records={data.ideas} search={search} setSearch={setSearch} onAdd={()=>add('idea')} onEdit={r=>edit('idea',r)} onDelete={id=>remove('idea',id)}/>}
   {page==='waiting'&&<ListPage kind="waiting" title="Ожидание" description="Заказы, ответы и внешние зависимости." records={data.waiting} search={search} setSearch={setSearch} onAdd={()=>add('waiting')} onEdit={r=>edit('waiting',r)} onDelete={id=>remove('waiting',id)}/>}
   {page==='finance'&&<FinancePage records={data.transactions} projects={data.projects} budgetLimits={budgetLimits} financialCushion={financialCushion} onCushionChange={setFinancialCushion} onBudgetChange={setBudgetLimits} onAdd={()=>add('transaction')} onEdit={r=>edit('transaction',r)} onDelete={id=>remove('transaction',id)}/>}
   {page==='more'&&<MorePage onFinance={()=>setPage('finance')} onSettings={()=>setPage('settings')} onArchive={()=>setPage('archive')} onWaiting={()=>setPage('waiting')} onExport={exportData}/>}{page==='archive'&&<ArchivePage records={data.deleted} onRestore={restore}/>}
   {page==='settings'&&<SettingsPage onExport={exportData} onImport={importData}/>}
  </>}</main>
  <button className="fab" onClick={()=>add(kind||'task')} aria-label="Добавить"><Plus size={23}/></button>
  <nav className="bottom-nav">{navItems.map(n=>{const Icon=n.icon;return <button key={n.id} className={'nav-item '+(page===n.id||(n.id==='more'&&(page==='archive'||page==='settings'||page==='finance'||page==='waiting'))?'active':'')} onClick={()=>{setPage(n.id);setSearch('')}}><Icon size={19}/><span>{n.label}</span></button>})}</nav>
  {dialog&&<RecordDialog kind={dialog.kind} record={dialog.record} projects={data.projects} transactions={data.transactions} monthlyLimit={budgetLimits.monthly} onClose={()=>setDialog(null)} onSaved={afterSave}/>}
  {toast&&<div className="toast"><CheckCircle2 size={16}/>{toast}</div>}
 </div>;
}
function Heading({title,description,eyebrow='PROJECT HQ',action}:{title:string;description?:string;eyebrow?:string;action?:ReactNode}){return <div className="section-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description&&<p>{description}</p>}</div>{action}</div>}
function Stat({label,value,icon:Icon,tone='blue'}:{label:string;value:string|number;icon:typeof Home;tone?:string}){return <div className="stat-card"><div className={'stat-icon '+tone}><Icon size={18}/></div><div className="stat-value">{value}</div><div className="stat-label">{label}</div></div>}
function Empty({title,description,action}:{title:string;description:string;action?:ReactNode}){return <div className="empty-state"><img className="empty-mascot" src="/azure-mascot.webp" alt="Azure"/><h3>{title}</h3><p>{description}</p>{action}</div>}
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
function Dashboard({data,budgetLimits,financialCushion,openTasks,late,onNavigate,onAdd,onEdit,onOpenProject}:{data:{projects:Project[];tasks:Task[];ideas:Idea[];waiting:WaitingItem[];transactions:Transaction[]};budgetLimits:{monthly:number;overall:number;collection:number};financialCushion:number;openTasks:number;late:number;onNavigate:(p:Page)=>void;onAdd:(k:EntityKind)=>void;onEdit:(k:EntityKind,r:AnyRecord)=>void;onOpenProject:(p:Project)=>void}){
 const upcoming=data.tasks.filter(t=>t.status!=='done'&&t.dueDate).sort((a,b)=>(a.dueDate||'').localeCompare(b.dueDate||'')).slice(0,3);
 const planned=data.transactions.filter(t=>t.type==='plannedExpense'&&t.status==='planned').reduce((n,t)=>n+t.amount,0);
 const now=new Date(); const monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
 const finance=financeTotals(data.transactions,monthKey,budgetLimits.monthly);
 const monthlyDetail='Свободно '+money(finance.free)+' · общий остаток '+money(finance.total);
 const stats=[{label:'Активные проекты',value:data.projects.filter(p=>p.status==='active').length,icon:FolderKanban,page:'projects' as const},{label:'Открытые задачи',value:openTasks,icon:ListChecks,page:'tasks' as const},{label:'Проверить ожидания',value:late,icon:Clock3,page:'waiting' as const},{label:'Идеи',value:data.ideas.length,icon:Lightbulb,page:'ideas' as const}];
 const quick=[{label:'Проект',kind:'project' as const,icon:FolderKanban},{label:'Задача',kind:'task' as const,icon:ListChecks},{label:'Идея',kind:'idea' as const,icon:Lightbulb},{label:'Ожидание',kind:'waiting' as const,icon:Clock3},{label:'Финансы',kind:'transaction' as const,icon:Wallet}];
 return <><section className="welcome-card"><div className="welcome-copy"><div className="eyebrow">AZURE EDITION</div><h1>Привет! Я Azure ♡</h1><p>Разложим планы по полочкам? Начнём с самого важного.</p></div><img className="mascot" src="/azure-mascot.webp" alt="Azure, маскот Project HQ"/></section>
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
 <section className="section-block"><div className="section-heading"><h2>Активные проекты</h2><button onClick={()=>onNavigate('projects')}>Все <ChevronRight size={15}/></button></div>{data.projects.length?<div className="record-list">{data.projects.slice(0,3).map(p=>{const projectTasks=data.tasks.filter(t=>t.projectId===p.id);const progress=projectTasks.length?Math.round(projectTasks.filter(t=>t.status==='done').length/projectTasks.length*100):0;return <button className="record-card" key={p.id} onClick={()=>onOpenProject(p)}><div className="record-icon"><FolderKanban size={18}/></div><div className="record-copy"><b>{p.title}</b><small>{p.category||'Без категории'} · {words[p.status]||p.status}</small><div className="progress"><i style={{width:progress+'%'}}/></div></div><ChevronRight size={17}/></button>})}</div>:<Empty title="Пока нет проектов" description="Создай первое направление — я помогу держать его в поле зрения." action={<button className="primary-button small" onClick={()=>onAdd('project')}><Plus size={15}/>Создать проект</button>}/>}</section>
 <section className="section-block"><div className="section-heading"><h2>Ближайшие задачи</h2><button onClick={()=>onNavigate('tasks')}>Все <ChevronRight size={15}/></button></div>{upcoming.length?<div className="record-list">{upcoming.map(t=><button className="record-card" key={t.id} onClick={()=>onEdit('task',t)}><div className="record-icon"><CalendarDays size={18}/></div><div className="record-copy"><b>{t.title}</b><small>{dateLabel(t.dueDate)} · {words[t.status]}</small></div><ChevronRight size={17}/></button>)}</div>:<p className="subtle-note">Срочных задач пока нет. Можно немного выдохнуть.</p>}</section>
 <button className="finance-summary" onClick={()=>onNavigate('finance')}><span><small>ЗАПЛАНИРОВАНО К ОПЛАТЕ</small><b>{money(planned)}</b></span><Wallet size={20}/></button>
 </>;
}
function ProjectDetail({project,tasks,waiting,transactions,onBack,onEdit,onEditTask,onAddTask}:{project:Project;tasks:Task[];waiting:WaitingItem[];transactions:Transaction[];onBack:()=>void;onEdit:()=>void;onEditTask:(task:Task)=>void;onAddTask:()=>void}){
 const done=tasks.filter(t=>t.status==='done').length;
 const progress=tasks.length?Math.round(done/tasks.length*100):0;
 return <><div className="project-detail-toolbar"><button className="secondary-button" onClick={onBack}><ArrowLeft size={16}/>Назад</button><button className="primary-button small" onClick={onEdit}><Pencil size={15}/>Редактировать</button></div><Heading eyebrow="ПРОЕКТ" title={project.title} description={project.category||"Без категории"}/><div className="project-detail-card"><div className="project-detail-meta"><span className="badge">{words[project.status]||project.status}</span><span className="badge">{words[project.priority]||project.priority}</span></div>{project.description&&<p>{project.description}</p>}<div className="project-progress-label"><span>Прогресс</span><b>{progress}%</b></div><div className="progress project-progress"><i style={{width:progress+"%"}}/></div><div className="project-dates">{project.startDate&&<span>Начало: {dateLabel(project.startDate)}</span>}{project.dueDate&&<span>Срок: {dateLabel(project.dueDate)}</span>}</div></div><div className="section-heading"><h2>Задачи · {tasks.length}</h2><button onClick={onAddTask}><Plus size={15}/> Добавить</button></div>{tasks.length?<div className="entity-list">{tasks.map(t=><button className="entity-card project-linked-task" key={t.id} onClick={()=>onEditTask(t)}><span className="record-icon"><ListChecks size={18}/></span><span className="entity-copy"><b>{t.title}</b><small>{words[t.status]||t.status} · {words[t.priority]||t.priority}</small></span><ChevronRight size={16}/></button>)}</div>:<Empty title="Задач пока нет" description="Добавь первый шаг, который приблизит проект к результату." action={<button className="primary-button small" onClick={onAddTask}><Plus size={15}/>Добавить задачу</button>}/>}<div className="project-related-grid"><div className="settings-info"><b>Ожидания</b><span>{waiting.length} записей</span></div><div className="settings-info"><b>Финансы</b><span>{transactions.length} операций</span></div></div></>;
}
function SearchField({value,onChange}:{value:string;onChange:(s:string)=>void}){return <label className="search-box"><Search size={17}/><input value={value} onChange={e=>onChange(e.target.value)} placeholder="Поиск…"/></label>}
function ListPage({kind,title,description,records,search,setSearch,onAdd,onEdit,onDelete,projects=[],onOpen}:{kind:EntityKind;title:string;description:string;records:any[];search:string;setSearch:(s:string)=>void;onAdd:()=>void;onEdit:(r:any)=>void;onDelete:(id:string)=>void;projects?:Project[];onOpen?:(r:any)=>void}){
 const filtered=records.filter(r=>[r.title,r.description,r.content,r.category,r.responsible].filter(Boolean).join(' ').toLowerCase().includes(search.toLowerCase()));
 return <><Heading title={title} description={description}/><div className="page-toolbar"><SearchField value={search} onChange={setSearch}/><button className="primary-button" onClick={onAdd}><Plus size={17}/>Добавить</button></div>{filtered.length?<div className="entity-list">{filtered.map(r=><article className="entity-card" key={r.id}><button className="entity-main-button" onClick={()=>onOpen?onOpen(r):onEdit(r)}><div className="entity-top"><span className="record-icon">{kind==='project'?<FolderKanban size={18}/>:kind==='task'?<ListChecks size={18}/>:kind==='idea'?<Lightbulb size={18}/>:kind==='waiting'?<Clock3 size={18}/>:<Wallet size={18}/>}</span><span className="entity-copy"><b>{r.title}</b><small>{projects.find(p=>p.id===r.projectId)?.title||r.category||r.responsible||'Общее'}</small></span><span className="badge">{words[r.status]||r.status}</span></div>{(r.description||r.content||r.notes)&&<p className="entity-description">{r.description||r.content||r.notes}</p>}<div className="entity-meta"><span>{r.dueDate?dateLabel(r.dueDate):r.date?dateLabel(r.date):r.nextCheckAt?'Проверка: '+dateLabel(r.nextCheckAt):''}</span>{r.priority&&<span>{words[r.priority]||r.priority}</span>}{kind==='transaction'&&<strong>{money(r.amount,r.currency)}</strong>}</div></button><button className="delete-mini" onClick={()=>onDelete(r.id)} aria-label="В корзину"><Trash2 size={14}/></button></article>)}</div>:<Empty title={search?'Ничего не найдено':'Здесь пока пусто'} description={search?'Попробуй другой запрос.':'Добавь первую запись, чтобы начать.'} action={!search&&<button className="primary-button small" onClick={onAdd}><Plus size={15}/>Добавить</button>}/>}</>;
}
function FinancePage({records,projects,budgetLimits,financialCushion,onCushionChange,onBudgetChange,onAdd,onEdit,onDelete}:{records:Transaction[];projects:Project[];budgetLimits:{monthly:number;overall:number;collection:number};financialCushion:number;onCushionChange:(v:number)=>void;onBudgetChange:(v:{monthly:number;overall:number;collection:number})=>void;onAdd:()=>void;onEdit:(r:Transaction)=>void;onDelete:(id:string)=>void}){
 const planned=records.filter(t=>t.type==='plannedExpense'&&t.status==='planned').reduce((n,t)=>n+t.amount,0); const now=new Date(); const finance=financeTotals(records,now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0'),budgetLimits.monthly);
 const setLimit=(key:'monthly'|'overall'|'collection',value:string)=>onBudgetChange({...budgetLimits,[key]:Math.max(0,Number(value)||0)});
 return <><Heading eyebrow="КОНТРОЛЬ БЮДЖЕТА" title="Финансы" description="Планируй платежи и фиксируй фактические суммы."/>
 <section className="budget-settings">
  <div><b>Лимиты бюджета</b><p>Укажи свои суммы в рублях. Они сохраняются на этом устройстве.</p></div>
  <label>Месячный лимит<input type="number" min="0" step="100" value={budgetLimits.monthly||''} placeholder="Не задан" onChange={e=>setLimit('monthly',e.target.value)}/></label>
  <label>Финансовая подушка<input type="number" min="0" step="100" value={financialCushion||''} placeholder="0" onChange={e=>onCushionChange(Math.max(0,Number(e.target.value)||0))}/></label>
  <label>Бюджет коллекции<input type="number" min="0" step="100" value={budgetLimits.collection||''} placeholder="Не задан" onChange={e=>setLimit('collection',e.target.value)}/></label>
  <small>Доходы попадают в свободные средства. Переводы распределяют их между бюджетами и не меняют общий остаток. Расходы списываются из выбранного бюджета. Финансовая подушка входит в общий остаток и не прибавляется к нему отдельно.</small>
 </section>
 <div className="finance-stats"><Stat label="Общий остаток" value={money(finance.total)} icon={Wallet}/><Stat label="Подушка" value={money(financialCushion)} icon={Wallet} tone="green"/><Stat label="Свободно" value={money(finance.free)} icon={ArrowDownToLine} tone="green"/><Stat label="Месячный остаток" value={money(finance.monthly)} icon={CalendarDays}/><Stat label="Коллекция" value={money(finance.collection)} icon={Wallet}/><Stat label="В плане" value={money(planned)} icon={CalendarDays} tone="amber"/></div><div className="page-toolbar"><span className="subtle-note">Основная валюта — RUB</span><button className="primary-button" onClick={onAdd}><Plus size={17}/>Операция</button></div>{records.length?<div className="entity-list">{[...records].sort((a,b)=>b.date.localeCompare(a.date)).map(t=><article className="entity-card" key={t.id}><button className="entity-main-button" onClick={()=>onEdit(t)}><div className="entity-top"><span className="record-icon"><Wallet size={18}/></span><span className="entity-copy"><b>{t.title}</b><small>{projects.find(p=>p.id===t.projectId)?.title||t.category} · {dateLabel(t.date)}</small></span><strong className={['income','refund'].includes(t.type)?'positive':''}>{['income','refund'].includes(t.type)?'+':t.type==='transfer'?'↔':'−'}{money(t.amount,t.currency)}</strong></div><div className="entity-meta"><span>{words[t.type]||t.type}</span><span className="badge">{t.status==='paid'?(t.type==='income'?'Получено':t.type==='refund'?'Возвращено':'Оплачено'):words[t.status]||t.status}</span></div></button><button className="delete-mini" onClick={()=>onDelete(t.id)} aria-label="В корзину"><Trash2 size={14}/></button></article>)}</div>:<Empty title="Записей пока нет" description="Здесь будут плановые и фактические расходы, доходы и возвраты." action={<button className="primary-button small" onClick={onAdd}><Plus size={15}/>Добавить операцию</button>}/>}</>;
}
function MorePage({onFinance,onSettings,onArchive,onWaiting,onExport}:{onFinance:()=>void;onSettings:()=>void;onArchive:()=>void;onWaiting:()=>void;onExport:()=>void}){
 return <><Heading eyebrow="ДОПОЛНИТЕЛЬНО" title="Ещё" description="Ожидания, бюджет, данные и обслуживание приложения."/><div className="more-grid"><button className="more-card" onClick={onWaiting}><Clock3/><b>Ожидание</b><small>Ответы, заказы и внешние зависимости</small><ChevronRight/></button><button className="more-card" onClick={onFinance}><Wallet/><b>Финансы</b><small>План, расходы и доходы</small><ChevronRight/></button><button className="more-card" onClick={onArchive}><Archive/><b>Корзина</b><small>Просмотр и восстановление записей</small><ChevronRight/></button><button className="more-card" onClick={onSettings}><Settings/><b>Настройки</b><small>Резервные копии и хранение</small><ChevronRight/></button><button className="more-card" onClick={onExport}><ArrowDownToLine/><b>Экспорт данных</b><small>Создать резервную копию JSON</small><ChevronRight/></button></div></>;
}
function ArchivePage({records,onRestore}:{records:{kind:EntityKind;record:AnyRecord}[];onRestore:(kind:EntityKind,id:string)=>void}){
 const kindNames:Record<EntityKind,string>={project:'Проект',task:'Задача',idea:'Идея',waiting:'Ожидание',transaction:'Финансы'};
 return <><Heading eyebrow="ВОССТАНОВЛЕНИЕ" title="Корзина" description="Удалённые записи можно вернуть обратно."/>{records.length?<div className="entity-list">{records.map(({kind,record})=><article className="entity-card" key={kind+'-'+record.id}><div className="entity-main-button archive-item"><span className="entity-copy"><b>{record.title}</b><small>{kindNames[kind]}</small></span><button className="secondary-button archive-restore" onClick={()=>onRestore(kind,record.id)}>Восстановить</button></div></article>)}</div>:<Empty title="Корзина пуста" description="Удалённые записи появятся здесь. Их можно будет восстановить."/>}</>;
}
function SettingsPage({onExport,onImport}:{onExport:()=>void;onImport:(f?:File)=>void}){
 return <><Heading title="Настройки" description="Резервные копии и хранение данных."/><div className="settings-card"><div className="settings-icon"><ArrowDownToLine size={20}/></div><div className="settings-copy"><b>Резервная копия</b><small>Все проекты, задачи, идеи, ожидания и финансы в JSON.</small></div><button className="secondary-button" onClick={onExport}>Экспорт</button></div><label className="settings-card import-card"><div className="settings-icon"><ArrowUpFromLine size={20}/></div><div className="settings-copy"><b>Восстановление</b><small>Импортировать ранее созданную копию.</small></div><span className="secondary-button">Импорт</span><input type="file" accept="application/json,.json" onChange={e=>onImport(e.target.files?.[0])} hidden/></label><div className="settings-info"><div><span>Хранение</span><b>Локально на устройстве</b></div><div><span>Сеть</span><b>Не требуется для работы с данными</b></div><div><span>Версия</span><b>0.1.0 · MVP</b></div></div><p className="subtle-note">Перед очисткой данных приложения сохрани резервную копию отдельно.</p></>;
}
function RecordDialog({kind,record,projects,transactions,monthlyLimit,onClose,onSaved}:{kind:EntityKind;record?:AnyRecord;projects:Project[];transactions:Transaction[];monthlyLimit:number;onClose:()=>void;onSaved:()=>void}){
 const [form,setForm]=useState<FormValues>(()=>formDefaults(kind,record)),[saving,setSaving]=useState(false),[error,setError]=useState('');
 const title=kind==='project'?'Проект':kind==='task'?'Задача':kind==='idea'?'Идея':kind==='waiting'?'Ожидание':'Финансовая операция';
 const set=(key:string,value:string)=>setForm(p=>({...p,[key]:value}));
 const save=async(e:FormEvent)=>{e.preventDefault();if(kind!=='transaction'&&!form.title.trim()){setError('Добавь название.');return}setSaving(true);setError('');try{
 const common=record?{id:record.id,createdAt:record.createdAt,deletedAt:record.deletedAt}:{};
 let p:any={...common,title:form.title.trim()||'Финансовая операция'};
 if(kind==='project')p={...p,description:form.description,category:form.category,status:form.status,priority:form.priority,startDate:form.startDate||undefined,dueDate:form.dueDate||undefined,progressMode:'automatic',manualProgress:0};
 if(kind==='task')p={...p,description:form.description,projectId:form.projectId||undefined,status:form.status,priority:form.priority,dueDate:form.dueDate||undefined,tags:(record as Task|undefined)?.tags||[],completedAt:form.status==='done'?new Date().toISOString():undefined};
 if(kind==='idea')p={...p,content:form.content,category:form.category,status:form.status,estimatedBudget:form.estimatedBudget?Number(form.estimatedBudget):undefined,projectId:form.projectId||undefined,links:(record as Idea|undefined)?.links||[]};
 if(kind==='waiting')p={...p,description:form.description,projectId:form.projectId||undefined,responsible:form.responsible,status:form.status,lastContactAt:form.lastContactAt||undefined,expectedAt:form.expectedAt||undefined,nextCheckAt:form.nextCheckAt||undefined,notes:form.notes};
 if(kind==='transaction'){
  p={...p,projectId:form.projectId||undefined,amount:Number(form.amount)||0,currency:form.currency||'RUB',type:form.type,status:form.status,category:form.category,date:form.date,comment:form.comment,account:form.type==='income'?'free':form.account||'monthly',targetAccount:form.type==='transfer'?form.targetAccount:undefined};
  if(!(p.amount>0)){setError('Укажи сумму больше нуля.');setSaving(false);return}
  if(p.status==='paid'&&(p.type==='expense'||p.type==='transfer')){
   const candidate=[...transactions.filter(t=>t.id!==p.id),p as Transaction];
   const today=new Date(),month=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0');
   const balances=financeTotals(candidate,month,monthlyLimit);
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
 {kind==='task'&&<>{select('Проект','projectId',projectOpts)}{select('Статус','status',statuses.task)}{select('Приоритет','priority',priorities)}{field('Срок','dueDate','date')}{area('Описание','description')}</>}
 {kind==='idea'&&<>{field('Категория','category','text','Направление идеи')}{select('Статус','status',statuses.idea)}{field('Оценка бюджета, ₽','estimatedBudget','number','0')}{select('Связанный проект','projectId',projectOpts)}{area('Содержание','content','Опиши задумку, ссылки и детали…')}</>}
 {kind==='waiting'&&<>{select('Проект','projectId',projectOpts)}{field('Кто должен ответить','responsible','text','Магазин, автор, доставка…')}{select('Статус','status',statuses.waiting)}{field('Последний контакт','lastContactAt','date')}{field('Ожидаемая дата','expectedAt','date')}{field('Следующая проверка','nextCheckAt','date')}{area('Описание','description')}{area('Заметки','notes')}</>}
 {kind==='transaction'&&<>{field('Название','title','text','Платёж, покупка, возврат…')}{field('Сумма','amount','number','0')}{select('Тип операции','type',types)}{select('Статус','status',form.type==='income'?[['planned','Запланирован'],['paid','Получено'],['cancelled','Отменено']]:form.type==='refund'?[['planned','Ожидается'],['paid','Возвращено'],['cancelled','Отменено']]:statuses.transaction)}{(form.type==='expense'||form.type==='plannedExpense'||form.type==='refund')&&select(form.type==='refund'?'Вернуть в бюджет':'Списать из бюджета','account',accountOptions)}{form.type==='transfer'&&<>{select('Откуда перевести','account',accountOptions)}{select('Куда перевести','targetAccount',accountOptions.filter(([v])=>v!==form.account))}</>}{field('Категория','category','text','Покупки, работа, подписки…')}{field('Дата','date','date')}{select('Проект','projectId',projectOpts)}{field('Валюта','currency','text','RUB')}{area('Комментарий','comment')}</>}
 </div>{error&&<p className="form-error">{error}</p>}<div className="dialog-actions"><button type="button" className="secondary-button" onClick={onClose}>Отмена</button><button className="primary-button" type="submit" disabled={saving}>{saving?'Сохраняю…':'Сохранить'}</button></div></form></div>;
}
export default App;
