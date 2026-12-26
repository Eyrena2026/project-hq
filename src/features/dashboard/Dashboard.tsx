import {CalendarDays,ChevronRight,Clock3,Plus,Wallet} from 'lucide-react';
import {AzureCollectionIcon,AzureFinancesIcon,AzureIdeasIcon,AzureProjectsIcon,AzureTasksIcon,AzureWaitingIcon} from '../../components/AzureIcon';
import {BudgetGauge,Empty,ShowcaseGallery} from '../../components/common';
import {dateLabel,money} from '../../lib/format';
import {financeTotals} from '../../lib/finance';
import {recordLabels as words} from '../../domain/labels';
import {sortByDueDate} from '../../domain/records';
import type {AnyRecord,EntityKind,Project,Task,Idea,WaitingItem,Transaction,ShowcaseImage} from '../../types';

type DashboardPage='projects'|'tasks'|'waiting'|'ideas'|'finance';

export function Dashboard({data,budgetLimits,financialCushion,openTasks,late,showcaseImages,onNavigate,onAdd,onEdit,onOpenProject}:{data:{projects:Project[];tasks:Task[];ideas:Idea[];waiting:WaitingItem[];transactions:Transaction[]};budgetLimits:{monthly:number;collection:number};financialCushion:number;openTasks:number;late:number;showcaseImages:ShowcaseImage[];onNavigate:(p:DashboardPage)=>void;onAdd:(k:EntityKind)=>void;onEdit:(k:EntityKind,r:AnyRecord)=>void;onOpenProject:(p:Project)=>void}){
 const upcoming=data.tasks.filter(t=>t.status!=='done'&&t.dueDate).sort((a,b)=>(a.dueDate||'').localeCompare(b.dueDate||'')).slice(0,3);
 const planned=data.transactions.filter(t=>t.type==='plannedExpense'&&t.status==='planned').reduce((n,t)=>n+t.amount,0);
 const now=new Date(); const monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
 const finance=financeTotals(data.transactions,monthKey,budgetLimits.monthly);
 const monthlyDetail='Свободно '+money(finance.free)+' · общий остаток '+money(finance.total);
 const stats=[{label:'Активные проекты',value:data.projects.filter(p=>p.status==='active').length,icon:AzureProjectsIcon,page:'projects' as const},{label:'Открытые задачи',value:openTasks,icon:AzureTasksIcon,page:'tasks' as const},{label:'Проверить ожидания',value:late,icon:AzureWaitingIcon,page:'waiting' as const},{label:'Идеи',value:data.ideas.length,icon:AzureIdeasIcon,page:'ideas' as const}];
 const quick=[{label:'Проект',kind:'project' as const,icon:AzureProjectsIcon},{label:'Задача',kind:'task' as const,icon:AzureTasksIcon},{label:'Идея',kind:'idea' as const,icon:AzureIdeasIcon},{label:'Ожидание',kind:'waiting' as const,icon:AzureWaitingIcon},{label:'Операция',kind:'transaction' as const,icon:AzureFinancesIcon}];
 return <><ShowcaseGallery images={showcaseImages}/>
 <div className="stats-grid">{stats.map(s=>{const Icon=s.icon;return <button className="stat-card" key={s.page} onClick={()=>onNavigate(s.page)}><Icon className="stat-icon"/><div><strong>{s.value}</strong><span>{s.label}</span></div></button>})}</div>
 <section className="budget-section">
  <div className="section-heading"><h2>Бюджет</h2><button onClick={()=>onNavigate('finance')}>Настроить <ChevronRight size={15}/></button></div>
  <BudgetGauge large title="Месячный бюджет" remaining={finance.monthly} limit={budgetLimits.monthly} detail={monthlyDetail}/>
  <div className="budget-small-grid">
   <div className="budget-gauge"><div className="budget-gauge-title">Общий остаток</div><div className="gauge-amount" style={{fontSize:22,margin:'24px 0 8px'}}>{money(finance.total)}</div><div className="gauge-detail">Финансовая подушка: {money(financialCushion)}</div></div>
   <div className="collection-budget-gauge"><AzureCollectionIcon size={24}/><BudgetGauge title="Бюджет коллекции" remaining={finance.collection} limit={budgetLimits.collection} overage={Math.max(0,finance.collection-budgetLimits.collection)} detail={finance.collection>budgetLimits.collection?'Мррр-запас '+money(finance.collection-budgetLimits.collection):'В пределах лимита'}/></div>
  </div>
 </section>
 <section className="quick-section"><div className="section-heading"><h2>Быстро добавить</h2><span>не потерять мысль</span></div><div className="quick-grid">{quick.map(q=>{const Icon=q.icon;return <button className="quick-action" key={q.kind} onClick={()=>onAdd(q.kind)}><Icon size={18}/><span>{q.label}</span></button>})}</div></section>
 <section className="section-block"><div className="section-heading"><h2>Активные проекты</h2><button onClick={()=>onNavigate('projects')}>Все <ChevronRight size={15}/></button></div>{data.projects.some(p=>p.status!=='completed'&&p.status!=='archived')?<div className="record-list">{sortByDueDate(data.projects.filter(p=>p.status!=='completed'&&p.status!=='archived')).slice(0,3).map(p=>{const projectTasks=data.tasks.filter(t=>t.projectId===p.id);const progress=projectTasks.length?Math.round(projectTasks.filter(t=>t.status==='done').length/projectTasks.length*100):0;return <button className="record-card" key={p.id} onClick={()=>onOpenProject(p)}><div className="record-icon"><AzureProjectsIcon size={24}/></div><div className="record-copy"><b>{p.title}</b><small>{p.category||'Без категории'} · {words[p.status]||p.status}</small><div className="progress"><i style={{width:progress+'%'}}/></div></div><ChevronRight size={17}/></button>})}</div>:<Empty title="Пока нет проектов" description="Создай первое направление — я помогу держать его в поле зрения." action={<button className="primary-button small" onClick={()=>onAdd('project')}><Plus size={15}/>Создать проект</button>}/>}</section>
 <section className="section-block"><div className="section-heading"><h2>Ближайшие задачи</h2><button onClick={()=>onNavigate('tasks')}>Все <ChevronRight size={15}/></button></div>{upcoming.length?<div className="record-list">{upcoming.map(t=><button className="record-card" key={t.id} onClick={()=>onEdit('task',t)}><div className="record-icon"><AzureTasksIcon size={24}/></div><div className="record-copy"><b>{t.title}</b><small>{dateLabel(t.dueDate)} · {words[t.status]}</small></div><ChevronRight size={17}/></button>)}</div>:<p className="subtle-note dashboard-empty-note">Срочных задач пока нет. Можно немного выдохнуть.</p>}</section>
 <button className="finance-summary" onClick={()=>onNavigate('finance')}><span><small>ЗАПЛАНИРОВАНО К ОПЛАТЕ</small><b>{money(planned)}</b></span><Wallet size={20}/></button>
 </>;
}
