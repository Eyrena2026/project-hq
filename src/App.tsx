import {CheckCircle2,FolderOpen,ChevronLeft} from 'lucide-react';
import {useState} from 'react';
import {AzureIcon} from './components/AzureIcon';
import {CategoryIcon} from './components/CategoryIcon';
import {useAppController} from './app/useAppController';
import {navItems} from './app/navigation';
import {Dashboard} from './features/dashboard/Dashboard';
import {ProjectDetail} from './features/projects/ProjectDetail';
import {TaskDetail} from './features/records/TaskDetail';
import {IdeaDetail} from './features/records/IdeaDetail';
import {WaitingDetail} from './features/records/WaitingDetail';
import {RecordList as ListPage} from './features/records/RecordList';
import {FinancePage} from './features/finance/FinancePage';
import {RecordDialog} from './features/records/RecordDialog';
import {HeaderComposition} from './features/personalization/HeaderComposition';
import {PersonalizationPage} from './features/personalization/PersonalizationPage';
import {ArchivePage,MorePage,SettingsPage,TrashPage} from './features/navigation/SecondaryPages';

function App(){
 const [projectFolder,setProjectFolder]=useState<'shopping'|'creative'|'comfort'|'legacy'|null>(null);
 const [ideaFolder,setIdeaFolder]=useState<'shopping'|'creative'|'comfort'|'legacy'|null>(null);
 const {page,setPage,data,loading,loadError,refresh,search,setSearch,dialog,setDialog,toast,selectedProjectId,selectedTaskId,selectedIdeaId,selectedWaitingId,taskReturnPage,detailReturnPage,budgetLimits,setBudgetLimits,financialCushion,setFinancialCushion,headerConfig,logoConfig,showcaseImages,personalizationLoaded,saveHeaderConfig,saveLogoConfig,saveShowcaseImages,add,edit,openProject,afterSave,saveProjectShowcase,remove,restore,exportData,importData,openTasks,late,openTask,openIdea,openWaiting}=useAppController();
 return <div className="app-shell">
  <header className="topbar azure-masthead"><HeaderComposition config={headerConfig} logoConfig={logoConfig}/></header>
  <main className="main-content">{loading?<div className="loading-state">Поднимаю наши проекты…</div>:loadError?<div className="loading-state"><p>Не удалось загрузить данные: {loadError}</p><button type="button" className="secondary-button" onClick={()=>{void refresh().catch(()=>{})}}>Повторить загрузку</button></div>:<>
   {page==='home'&&<Dashboard data={data} budgetLimits={budgetLimits} financialCushion={financialCushion} openTasks={openTasks} late={late} showcaseImages={showcaseImages} onNavigate={setPage} onAdd={add} onEdit={edit} onOpenProject={openProject}/>}
   {page==='projects'&&<>
    {!projectFolder?<>
     <div className="section-heading page-heading"><div><div className="eyebrow">ПРОЕКТЫ</div><h1>Направления</h1><p>Выбери папку, чтобы открыть её проекты.</p></div></div>
     <div className="project-folder-grid">
      {([{id:'shopping',title:'Покупки',description:'Покупки, заказы и коллекция.'},{id:'creative',title:'Творчество',description:'Арты, авторские проекты и идеи.'},{id:'comfort',title:'Комфорт',description:'Дом, быт и улучшение повседневности.'}] as const).map(folder=><button type="button" className="project-folder-card" key={folder.id} onClick={()=>{setProjectFolder(folder.id);setSearch('')}}><span className="project-folder-icon"><CategoryIcon name={folder.id} width={38} height={38}/></span><span className="project-folder-copy"><b>{folder.title}</b><small>{folder.description}</small><strong>{data.projects.filter(p=>p.folder===folder.id&&p.status!=='completed'&&p.status!=='archived').length} проектов</strong></span></button>)}
      {data.projects.some(p=>!p.folder&&p.status!=='completed'&&p.status!=='archived')&&<button type="button" className="project-folder-card project-folder-legacy" onClick={()=>{setProjectFolder('legacy');setSearch('')}}><span className="project-folder-icon"><FolderOpen size={25}/></span><span className="project-folder-copy"><b>Старые проекты</b><small>Записи, созданные до появления папок. Их можно распределить по категориям.</small><strong>{data.projects.filter(p=>!p.folder&&p.status!=='completed'&&p.status!=='archived').length} не распределено</strong></span></button>}
     </div>
    </>:<>
     <button type="button" className="project-folder-back secondary-button" onClick={()=>{setProjectFolder(null);setSearch('')}}><ChevronLeft size={17}/> Все папки</button>
     <ListPage kind="project" title={projectFolder==='legacy'?'Старые проекты':projectFolder==='shopping'?'Покупки':projectFolder==='creative'?'Творчество':'Комфорт'} description={projectFolder==='legacy'?'Распредели старые записи по новым папкам через редактирование.':'Проекты этой папки. Здесь можно создавать и вести записи.'} records={data.projects.filter(p=>projectFolder==='legacy'?!p.folder:p.folder===projectFolder).filter(p=>p.status!=='completed'&&p.status!=='archived')} search={search} setSearch={setSearch} onAdd={()=>add('project')} showAdd={projectFolder!=='legacy'} onEdit={r=>edit('project',r)} onOpen={r=>{if('progressMode' in r)openProject(r)}} onDelete={id=>remove('project',id)}/>
    </>}
   </>}
   {page==='projectDetail'&&data.projects.find(p=>p.id===selectedProjectId)&&<ProjectDetail project={data.projects.find(p=>p.id===selectedProjectId)!} tasks={data.tasks.filter(t=>t.projectId===selectedProjectId)} ideas={data.ideas.filter(i=>i.projectId===selectedProjectId)} waiting={data.waiting.filter(w=>w.projectId===selectedProjectId)} transactions={data.transactions.filter(t=>t.projectId===selectedProjectId)} onBack={()=>setPage('projects')} onEdit={()=>{const p=data.projects.find(p=>p.id===selectedProjectId);if(p)edit('project',p)}} onEditTask={openTask} onEditIdea={openIdea} onAddTask={()=>add('task')} onSaveShowcase={images=>saveProjectShowcase(selectedProjectId!,images)}/>}
   {page==='taskDetail'&&data.tasks.find(t=>t.id===selectedTaskId)&&<TaskDetail task={data.tasks.find(t=>t.id===selectedTaskId)!} project={data.projects.find(p=>p.id===data.tasks.find(t=>t.id===selectedTaskId)?.projectId)} onBack={()=>setPage(taskReturnPage)} onEdit={()=>{const task=data.tasks.find(t=>t.id===selectedTaskId);if(task)edit('task',task)}} onOpenProject={openProject}/>}
   {page==='ideaDetail'&&data.ideas.find(i=>i.id===selectedIdeaId)&&<IdeaDetail idea={data.ideas.find(i=>i.id===selectedIdeaId)!} project={data.projects.find(p=>p.id===data.ideas.find(i=>i.id===selectedIdeaId)?.projectId)} onBack={()=>setPage(detailReturnPage)} onEdit={()=>{const idea=data.ideas.find(i=>i.id===selectedIdeaId);if(idea)edit('idea',idea)}} onOpenProject={openProject}/>}
   {page==='waitingDetail'&&data.waiting.find(w=>w.id===selectedWaitingId)&&<WaitingDetail item={data.waiting.find(w=>w.id===selectedWaitingId)!} project={data.projects.find(p=>p.id===data.waiting.find(w=>w.id===selectedWaitingId)?.projectId)} onBack={()=>setPage(detailReturnPage)} onEdit={()=>{const item=data.waiting.find(w=>w.id===selectedWaitingId);if(item)edit('waiting',item)}} onOpenProject={openProject}/>}
   {page==='tasks'&&<ListPage kind="task" title="Задачи" description="Конкретные действия и ближайшие шаги." records={data.tasks} search={search} setSearch={setSearch} onAdd={()=>add('task')} onEdit={r=>edit('task',r)} onOpen={r=>{if('tags' in r)openTask(r)}} onDelete={id=>remove('task',id)} projects={data.projects}/>}
   {page==='ideas'&&<>
    {!ideaFolder?<>
     <div className="section-heading page-heading"><div><div className="eyebrow">ИДЕИ</div><h1>Направления</h1><p>Выбери папку, чтобы открыть идеи.</p></div></div>
     <div className="project-folder-grid">
      {([{id:'shopping',title:'Покупки',description:'Покупки, заказы и предметы для коллекции.'},{id:'creative',title:'Творчество',description:'Арты, авторские задумки и творческие планы.'},{id:'comfort',title:'Комфорт',description:'Дом, быт и идеи для повседневной жизни.'}] as const).map(folder=><button type="button" className="project-folder-card" key={folder.id} onClick={()=>{setIdeaFolder(folder.id);setSearch('')}}><span className="project-folder-icon"><CategoryIcon name={folder.id} width={38} height={38}/></span><span className="project-folder-copy"><b>{folder.title}</b><small>{folder.description}</small><strong>{data.ideas.filter(i=>i.folder===folder.id).length} идей</strong></span></button>)}
      {data.ideas.some(i=>!i.folder)&&<button type="button" className="project-folder-card project-folder-legacy" onClick={()=>{setIdeaFolder('legacy');setSearch('')}}><span className="project-folder-icon"><FolderOpen size={25}/></span><span className="project-folder-copy"><b>Старые идеи</b><small>Идеи, созданные до появления папок. Их можно распределить по категориям.</small><strong>{data.ideas.filter(i=>!i.folder).length} не распределено</strong></span></button>}
     </div>
    </>:<>
     <button type="button" className="project-folder-back secondary-button" onClick={()=>{setIdeaFolder(null);setSearch('')}}><ChevronLeft size={17}/> Все папки</button>
     <ListPage kind="idea" title={ideaFolder==='legacy'?'Старые идеи':ideaFolder==='shopping'?'Покупки':ideaFolder==='creative'?'Творчество':'Комфорт'} description={ideaFolder==='legacy'?'Распредели старые идеи по новым папкам через редактирование.':'Идеи этой папки. Здесь можно создавать и вести записи.'} records={data.ideas.filter(i=>ideaFolder==='legacy'?!i.folder:i.folder===ideaFolder)} search={search} setSearch={setSearch} onAdd={()=>add('idea')} showAdd={ideaFolder!=='legacy'} onEdit={r=>edit('idea',r)} onOpen={r=>{if('content' in r)openIdea(r)}} onDelete={id=>remove('idea',id)}/>
    </>}
   </>}
   {page==='waiting'&&<ListPage kind="waiting" title="Ожидание" description="Заказы, ответы и внешние зависимости." records={data.waiting} search={search} setSearch={setSearch} onAdd={()=>add('waiting')} onEdit={r=>edit('waiting',r)} onOpen={r=>{if('responsible' in r)openWaiting(r)}} onDelete={id=>remove('waiting',id)}/>}
   {page==='finance'&&<FinancePage records={data.transactions} projects={data.projects} budgetLimits={budgetLimits} financialCushion={financialCushion} onCushionChange={setFinancialCushion} onBudgetChange={setBudgetLimits} onAdd={()=>add('transaction')} onEdit={r=>edit('transaction',r)} onDelete={id=>remove('transaction',id)}/>}
   {page==='more'&&<MorePage onFinance={()=>setPage('finance')} onSettings={()=>setPage('settings')} onTrash={()=>setPage('trash')} onWaiting={()=>setPage('waiting')}/>}{page==='archive'&&<ArchivePage projects={data.projects.filter(p=>p.status==='completed'||p.status==='archived')} onOpenProject={openProject}/>}{page==='trash'&&<TrashPage records={data.deleted} onRestore={restore}/>}
   {page==='settings'&&<SettingsPage onExport={exportData} onImport={importData} onPersonalization={()=>setPage('personalization')}/>}{page==='personalization'&&<PersonalizationPage config={headerConfig} onSave={saveHeaderConfig} logoConfig={logoConfig} onSaveLogo={saveLogoConfig} showcaseImages={showcaseImages} onSaveShowcase={saveShowcaseImages} loaded={personalizationLoaded} onBack={()=>setPage('settings')}/>}
  </>}</main>
  <nav className="bottom-nav">{navItems.map(n=>{return <button key={n.id} className={'nav-item '+(page===n.id||(n.id==='more'&&(page==='settings'||page==='finance'||page==='waiting'||page==='waitingDetail'||page==='trash'||page==='personalization'))||(n.id==='ideas'&&page==='ideaDetail')||(n.id==='tasks'&&page==='taskDetail')?'active':'')} onClick={()=>{setPage(n.id);if(n.id==='projects')setProjectFolder(null);if(n.id==='ideas')setIdeaFolder(null);setSearch('')}}><AzureIcon name={n.icon} size={21}/><span>{n.label}</span></button>})}</nav>
  {dialog&&<RecordDialog kind={dialog.kind} record={dialog.record} initialIdeaFolder={dialog.kind==='idea'&&ideaFolder&&ideaFolder!=='legacy'?ideaFolder:undefined} initialProjectFolder={dialog.kind==='project'&&projectFolder&&projectFolder!=='legacy'?projectFolder:undefined} projects={data.projects} transactions={data.transactions} monthlyLimit={budgetLimits.monthly} initialProjectId={page==='projectDetail'?selectedProjectId||undefined:undefined} onClose={()=>setDialog(null)} onSaved={afterSave}/>}
  {toast&&<div className="toast"><CheckCircle2 size={16}/>{toast}</div>}
 </div>;
}

export default App;
