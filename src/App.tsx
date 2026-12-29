import {CheckCircle2,ChevronLeft} from 'lucide-react';
import {useCallback,useEffect,useRef,useState} from 'react';
import {App as CapacitorApp} from '@capacitor/app';
import {Capacitor} from '@capacitor/core';
import {AzureIcon} from './components/AzureIcon';
import {useAppController} from './app/useAppController';
import {navItems} from './app/navigation';
import {runBackHandlers} from './app/back-navigation';
import {Dashboard} from './features/dashboard/Dashboard';
import {ProjectDetail} from './features/projects/ProjectDetail';
import {TaskDetail} from './features/records/TaskDetail';
import {IdeaDetail} from './features/records/IdeaDetail';
import {WaitingDetail} from './features/records/WaitingDetail';
import {RecordList as ListPage} from './features/records/RecordList';
import {FinanceV2Page} from './features/finance/FinanceV2Page';
import {RecordDialog} from './features/records/RecordDialog';
import {HeaderComposition} from './features/personalization/HeaderComposition';
import {PersonalizationPage} from './features/personalization/PersonalizationPage';
import {ArchivePage,MorePage,SettingsPage,TrashPage} from './features/navigation/SecondaryPages';

function App(){
 const [projectFolder,setProjectFolder]=useState<'shopping'|'creative'|'comfort'|null>(null);
 const [ideaFolder,setIdeaFolder]=useState<'shopping'|'creative'|'comfort'|null>(null);
 const {page,setPage,goBack,resetToHome,data,loading,search,setSearch,dialog,setDialog,toast,selectedProjectId,selectedTaskId,selectedIdeaId,selectedWaitingId,budgetLimits,setBudgetLimits,financialCushion,headerConfig,logoConfig,showcaseImages,performers,performersLoaded,personalizationLoaded,savePerformers,saveHeaderConfig,saveLogoConfig,saveShowcaseImages,add,edit,openProject,afterSave,saveProjectShowcase,remove,restore,exportData,importData,openTasks,late,openTask,openIdea,openWaiting}=useAppController();
 const childBackHandlerRef=useRef<(()=>boolean)|null>(null);
 const registerChildBackHandler=useCallback((handler:()=>boolean)=>{
  const previous=childBackHandlerRef.current;
  childBackHandlerRef.current=handler;
  return ()=>{if(childBackHandlerRef.current===handler)childBackHandlerRef.current=previous};
 },[]);
 const handleSystemBack=useCallback(()=>runBackHandlers([
  ()=>{if(dialog){setDialog(null);return true;}return false;},
  ()=>childBackHandlerRef.current?.()??false,
  ()=>{if(projectFolder){setProjectFolder(null);setSearch('');return true;}return false;},
  ()=>{if(ideaFolder){setIdeaFolder(null);setSearch('');return true;}return false;},
  ()=>goBack(),
  ()=>{if(page!=='home'){resetToHome();return true;}return false;}
 ]),[dialog,projectFolder,ideaFolder,goBack,page,resetToHome,setDialog,setSearch]);
 useEffect(()=>{
  if(Capacitor.getPlatform()!=='android')return;
  let cancelled=false;
  let removeListener:(()=>void)|undefined;
  void CapacitorApp.addListener('backButton',({canGoBack})=>{
   if(handleSystemBack())return;
   if(canGoBack){window.history.back();return;}
   void CapacitorApp.exitApp();
  }).then(listener=>{
   if(cancelled)void listener.remove();
   else removeListener=()=>{void listener.remove()};
  }).catch(error=>console.warn('Unable to register Android Back handler',error));
  return()=>{cancelled=true;removeListener?.()};
 },[handleSystemBack]);
 return <div className={'app-shell '+(['finance','life','collection'].includes(page)?'finance-shell':'')}>
  {page!=='finance'&&page!=='life'&&page!=='collection'&&<header className="topbar azure-masthead"><HeaderComposition config={headerConfig} logoConfig={logoConfig}/></header>}
  <main className="main-content">{loading?<div className="loading-state">Поднимаю наши проекты…</div>:<>
   {page==='home'&&<Dashboard data={data} budgetLimits={budgetLimits} financialCushion={financialCushion} openTasks={openTasks} late={late} showcaseImages={showcaseImages} performers={performers} performersLoaded={performersLoaded} onSavePerformers={savePerformers} onNavigate={setPage} onAdd={add} onEdit={edit} onOpenProject={openProject} onRegisterBackHandler={registerChildBackHandler}/>}
   {page==='projects'&&<>
    {!projectFolder?<>
     <div className="section-heading page-heading"><div><div className="eyebrow">Проекты</div><h1>Направления</h1><p>Выбери папку, чтобы открыть её проекты.</p></div></div>
     <div className="project-folder-grid">
      {([{id:'shopping',title:'Покупки',description:'Покупки, заказы и коллекция.'},{id:'creative',title:'Творчество',description:'Арты, авторские проекты и идеи.'},{id:'comfort',title:'Комфорт',description:'Дом, быт и улучшение повседневности.'}] as const).map(folder=><button type="button" className="project-folder-card" key={folder.id} onClick={()=>{setProjectFolder(folder.id);setSearch('')}}><span className="project-folder-icon"><AzureIcon name={folder.id} size={64}/></span><span className="project-folder-copy"><b>{folder.title}</b><small>{folder.description}</small><strong>{data.projects.filter(p=>p.folder===folder.id&&p.status!=='completed'&&p.status!=='archived').length} проектов</strong></span></button>)}
     </div>
    </>:<>
     <button type="button" className="project-folder-back secondary-button" onClick={()=>{setProjectFolder(null);setSearch('')}}><ChevronLeft size={17}/> Все папки</button>
     <ListPage kind="project" title="Проекты" description={projectFolder==='shopping'?'Покупки, заказы и коллекция.':projectFolder==='creative'?'Арты, авторские проекты и творческие планы.':'Дом, быт и улучшение повседневности.'} records={data.projects.filter(p=>p.folder===projectFolder&&p.status!=='completed'&&p.status!=='archived')} search={search} setSearch={setSearch} onAdd={()=>add('project')} onEdit={r=>edit('project',r)} onOpen={r=>{if('folder' in r)openProject(r as typeof data.projects[number])}} onDelete={id=>remove('project',id)} projects={data.projects}/>
    </>}
   </>}
   {page==='projectDetail'&&data.projects.find(p=>p.id===selectedProjectId)&&<ProjectDetail project={data.projects.find(p=>p.id===selectedProjectId)!} tasks={data.tasks.filter(t=>t.projectId===selectedProjectId)} ideas={data.ideas.filter(i=>i.projectId===selectedProjectId)} waiting={data.waiting.filter(w=>w.projectId===selectedProjectId)} transactions={data.transactions.filter(t=>t.projectId===selectedProjectId)} onBack={goBack} onEdit={()=>{const p=data.projects.find(p=>p.id===selectedProjectId);if(p)edit('project',p)}} onEditTask={openTask} onEditIdea={openIdea} onAddTask={()=>add('task')} onSaveShowcase={images=>saveProjectShowcase(selectedProjectId!,images)} onRegisterBackHandler={registerChildBackHandler}/>}
   {page==='taskDetail'&&data.tasks.find(t=>t.id===selectedTaskId)&&<TaskDetail task={data.tasks.find(t=>t.id===selectedTaskId)!} project={data.projects.find(p=>p.id===data.tasks.find(t=>t.id===selectedTaskId)?.projectId)} onBack={goBack} onEdit={()=>{const task=data.tasks.find(t=>t.id===selectedTaskId);if(task)edit('task',task)}} onOpenProject={openProject} onRegisterBackHandler={registerChildBackHandler}/>}
   {page==='ideaDetail'&&data.ideas.find(i=>i.id===selectedIdeaId)&&<IdeaDetail idea={data.ideas.find(i=>i.id===selectedIdeaId)!} project={data.projects.find(p=>p.id===data.ideas.find(i=>i.id===selectedIdeaId)?.projectId)} onBack={goBack} onEdit={()=>{const idea=data.ideas.find(i=>i.id===selectedIdeaId);if(idea)edit('idea',idea)}} onOpenProject={openProject}/>}
   {page==='waitingDetail'&&data.waiting.find(w=>w.id===selectedWaitingId)&&<WaitingDetail item={data.waiting.find(w=>w.id===selectedWaitingId)!} project={data.projects.find(p=>p.id===data.waiting.find(w=>w.id===selectedWaitingId)?.projectId)} onBack={goBack} onEdit={()=>{const item=data.waiting.find(w=>w.id===selectedWaitingId);if(item)edit('waiting',item)}} onOpenProject={openProject}/>}
   {page==='tasks'&&<ListPage kind="task" title="Задачи" description="Конкретные действия и ближайшие шаги." records={data.tasks} search={search} setSearch={setSearch} onAdd={()=>add('task')} onEdit={r=>edit('task',r)} onOpen={r=>{if('tags' in r)openTask(r)}} onDelete={id=>remove('task',id)} projects={data.projects}/>}
   {page==='ideas'&&<>
    {!ideaFolder?<>
     <div className="section-heading page-heading"><div><div className="eyebrow">Идеи</div><h1>Направления</h1><p>Выбери папку, чтобы открыть идеи.</p></div></div>
     <div className="project-folder-grid">
      {([{id:'shopping',title:'Покупки',description:'Покупки, заказы и предметы для коллекции.'},{id:'creative',title:'Творчество',description:'Арты, авторские задумки и творческие планы.'},{id:'comfort',title:'Комфорт',description:'Дом, быт и идеи для повседневной жизни.'}] as const).map(folder=><button type="button" className="project-folder-card" key={folder.id} onClick={()=>{setIdeaFolder(folder.id);setSearch('')}}><span className="project-folder-icon"><AzureIcon name={folder.id} size={64}/></span><span className="project-folder-copy"><b>{folder.title}</b><small>{folder.description}</small><strong>{data.ideas.filter(i=>i.folder===folder.id).length} идей</strong></span></button>)}
     </div>
    </>:<>
     <button type="button" className="project-folder-back secondary-button" onClick={()=>{setIdeaFolder(null);setSearch('')}}><ChevronLeft size={17}/> Все папки</button>
     <ListPage kind="idea" title="Идеи" description={ideaFolder==='shopping'?'Покупки, заказы и предметы для коллекции.':ideaFolder==='creative'?'Арты, авторские задумки и творческие планы.':'Дом, быт и идеи для повседневной жизни.'} records={data.ideas.filter(i=>i.folder===ideaFolder)} search={search} setSearch={setSearch} onAdd={()=>add('idea')} onEdit={r=>edit('idea',r)} onOpen={r=>{if('folder' in r)openIdea(r as typeof data.ideas[number])}} onDelete={id=>remove('idea',id)} projects={data.projects}/>
    </>}
   </>}
   {page==='waiting'&&<ListPage kind="waiting" title="Ожидание" description="Заказы, ответы и внешние зависимости." records={data.waiting} search={search} setSearch={setSearch} onAdd={()=>add('waiting')} onEdit={r=>edit('waiting',r)} onOpen={r=>{if('responsible' in r)openWaiting(r)}} onDelete={id=>remove('waiting',id)}/>}
   {(page==='finance'||page==='life'||page==='collection')&&<FinanceV2Page records={data.transactions} budgetLimits={budgetLimits} financialCushion={financialCushion} initialScope={page==='collection'?'collection':'life'} initialOpenBudgetSettings={page==='finance'} onAdd={()=>add('transaction')} onAddCollectionTopUp={()=>add('transaction',{type:'transfer',status:'paid',account:'free',targetAccount:'collection',title:'Перевод в фонд коллекции',category:'Перевод между контурами'})} onEdit={r=>edit('transaction',r)} onSaved={afterSave} onBudgetChange={setBudgetLimits} onRegisterBackHandler={registerChildBackHandler}/>}
   {page==='more'&&<MorePage onSettings={()=>setPage('settings')} onTrash={()=>setPage('trash')}/>}{page==='archive'&&<ArchivePage projects={data.projects.filter(p=>p.status==='completed'||p.status==='archived')} onOpenProject={openProject}/>}{page==='trash'&&<TrashPage records={data.deleted} onRestore={restore}/>}
   {page==='settings'&&<SettingsPage onExport={exportData} onImport={importData} onPersonalization={()=>setPage('personalization')}/>}{page==='personalization'&&<PersonalizationPage config={headerConfig} onSave={saveHeaderConfig} logoConfig={logoConfig} onSaveLogo={saveLogoConfig} showcaseImages={showcaseImages} onSaveShowcase={saveShowcaseImages} loaded={personalizationLoaded} onBack={goBack}/>}
  </>}</main>
  <nav className="bottom-nav">{navItems.map(n=>{return <button key={n.id} className={'nav-item '+(page===n.id||(n.id==='more'&&(page==='settings'||page==='waiting'||page==='waitingDetail'||page==='trash'||page==='personalization'))||(n.id==='ideas'&&page==='ideaDetail')||(n.id==='tasks'&&page==='taskDetail')||(n.id==='home'&&(page==='finance'||page==='life'||page==='collection'))?'active':'')} onClick={()=>{setPage(n.id);if(n.id==='projects')setProjectFolder(null);if(n.id==='ideas')setIdeaFolder(null);setSearch('')}}><AzureIcon name={n.icon} size={36}/><span>{n.label}</span></button>})}</nav>
  {dialog&&<RecordDialog kind={dialog.kind} record={dialog.record} initialFinancePreset={dialog.financePreset} initialIdeaFolder={dialog.kind==='idea'&&ideaFolder?ideaFolder:undefined} initialProjectFolder={dialog.kind==='project'&&projectFolder?projectFolder:undefined} initialFinanceAccount={dialog.kind==='transaction'&&page==='collection'?'collection':undefined} projects={data.projects} transactions={data.transactions} monthlyLimit={budgetLimits.monthly} initialProjectId={page==='projectDetail'?selectedProjectId||undefined:undefined} onClose={()=>setDialog(null)} onSaved={afterSave}/>}
  {toast&&<div className="toast"><CheckCircle2 size={16}/>{toast}</div>}
 </div>;
}

export default App;
