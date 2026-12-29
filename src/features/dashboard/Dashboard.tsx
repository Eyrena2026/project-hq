import {useEffect,useMemo,useState} from 'react';
import {CalendarDays,ChevronRight,Plus} from 'lucide-react';
import {AzureIcon, type AzureIconName} from '../../components/AzureIcon';
import {BudgetGauge,Empty,ShowcaseGallery} from '../../components/common';
import {dateLabel,money} from '../../lib/format';
import {prepareFinanceSnapshot} from '../../domain/finance/snapshot';
import {adaptLegacyTransactions} from '../../domain/finance-v2/adapters/legacy-finance-adapter.ts';
import {prepareFinanceSnapshotV2} from '../../domain/finance-v2/snapshot.ts';
import type {FinanceV2Settings} from '../../domain/finance-v2/types';
import {getFinanceV2Data,type FinanceV2StoredData} from '../../lib/repository';
import {recordLabels as words} from '../../domain/labels';
import {sortByDueDate} from '../../domain/records';
import {PerformersPanel} from './PerformersPanel';
import type {AnyRecord,EntityKind,Project,Task,Idea,WaitingItem,Transaction,ShowcaseImage,Performer} from '../../types';

type DashboardPage='projects'|'tasks'|'waiting'|'ideas'|'finance'|'life'|'collection';

export function Dashboard({data,budgetLimits,financialCushion,openTasks,late,showcaseImages,performers,performersLoaded,onSavePerformers,onNavigate,onAdd,onEdit,onOpenProject}:{data:{projects:Project[];tasks:Task[];ideas:Idea[];waiting:WaitingItem[];transactions:Transaction[]};budgetLimits:{monthly:number;collection:number};financialCushion:number;openTasks:number;late:number;showcaseImages:ShowcaseImage[];performers:Performer[];performersLoaded:boolean;onSavePerformers:(items:Performer[])=>Promise<void>;onNavigate:(p:DashboardPage)=>void;onAdd:(k:EntityKind)=>void;onEdit:(k:EntityKind,r:AnyRecord)=>void;onOpenProject:(p:Project)=>void}){
 const upcoming=data.tasks.filter(t=>t.status!=='done'&&t.dueDate).sort((a,b)=>(a.dueDate||'').localeCompare(b.dueDate||'')).slice(0,3);
 const snapshot=prepareFinanceSnapshot({transactions:data.transactions,budgetLimits,financialCushion});
 const [storedFinanceV2,setStoredFinanceV2]=useState<FinanceV2StoredData>({balanceCheckpoints:[],expectedIncome:[],preorders:[]});
 useEffect(()=>{let active=true;void getFinanceV2Data().then(value=>{if(active)setStoredFinanceV2(value)}).catch(error=>console.warn('Unable to load Finance v2 dashboard snapshot',error));return()=>{active=false}},[]);
 const v2Settings:FinanceV2Settings=storedFinanceV2.settings||{id:'main',openingBalances:{life:0,collection:0},reserveTarget:financialCushion};
 const financeV2=useMemo(()=>prepareFinanceSnapshotV2({
  actual:{openingBalances:v2Settings.openingBalances,operations:adaptLegacyTransactions(data.transactions),checkpoints:storedFinanceV2.balanceCheckpoints,monthlyLimit:budgetLimits.monthly,reserveTarget:v2Settings.reserveTarget},
  horizon:{expectedIncome:storedFinanceV2.expectedIncome,preorders:storedFinanceV2.preorders}
 }),[data.transactions,storedFinanceV2,v2Settings,budgetLimits.monthly]);
 const lifeBalance=financeV2.actual.life.balance;
 const monthlyDetail='Доступно '+money(financeV2.actual.life.available)+' · в подушке '+money(Math.min(lifeBalance,financeV2.actual.life.reserveTarget));
 const stats:{label:string;value:number;icon:AzureIconName;page:DashboardPage}[]=[{label:'Активные проекты',value:data.projects.filter(p=>p.status==='active').length,icon:'projects',page:'projects' as const},{label:'Открытые задачи',value:openTasks,icon:'tasks',page:'tasks' as const},{label:'Проверить ожидания',value:late,icon:'waiting',page:'waiting' as const},{label:'Идеи',value:data.ideas.length,icon:'ideas',page:'ideas' as const}];
 return <><ShowcaseGallery images={showcaseImages}/><PerformersPanel performers={performers} loaded={performersLoaded} onSave={onSavePerformers}/>
 <div className="stats-grid">{stats.map(s=>{return <button className="stat-card" key={s.page} onClick={()=>onNavigate(s.page)}><AzureIcon name={s.icon} size={42}/><div><strong>{s.value}</strong><span>{s.label}</span></div></button>})}</div>
 <section className="budget-section">
  <div className="section-heading"><h2>Бюджет</h2><button onClick={()=>onNavigate('finance')}>Настроить <ChevronRight size={15}/></button></div>
  <button type="button" className="budget-gauge-button" onClick={()=>onNavigate("life")}><BudgetGauge large title="Жизнь" remaining={lifeBalance} limit={snapshot.budgetLimits.monthly} detail={monthlyDetail}/></button>
  <div className="budget-small-grid">
   <button type="button" className="budget-gauge budget-gauge-button" onClick={()=>onNavigate("life")}><div className="budget-gauge-title">Общий остаток</div><div className="gauge-amount" style={{fontSize:22,margin:'24px 0 8px'}}>{money(financeV2.actual.totalBalance)}</div><div className="gauge-detail">Резерв внутри остатка</div></button>
   <button type="button" className="budget-gauge-button" onClick={()=>onNavigate("collection")}><BudgetGauge title="Бюджет коллекции" remaining={financeV2.actual.collection.balance} limit={snapshot.budgetLimits.collection} detail={financeV2.horizon.collection.remainingPayments>0?'К доплате '+money(financeV2.horizon.collection.remainingPayments):'Доплат пока нет'}/></button>
  </div>
 </section>
 <section className="section-block"><div className="section-heading"><h2>Активные проекты</h2><button onClick={()=>onNavigate('projects')}>Все <ChevronRight size={15}/></button></div>{data.projects.some(p=>p.status!=='completed'&&p.status!=='archived')?<div className="record-list">{sortByDueDate(data.projects.filter(p=>p.status!=='completed'&&p.status!=='archived')).slice(0,3).map(p=>{const projectTasks=data.tasks.filter(t=>t.projectId===p.id);const progress=projectTasks.length?Math.round(projectTasks.filter(t=>t.status==='done').length/projectTasks.length*100):0;return <button className="record-card" key={p.id} onClick={()=>onOpenProject(p)}><div className="record-icon"><AzureIcon name="projects" size={22}/></div><div className="record-copy"><b>{p.title}</b><small>{p.category||'Без категории'} · {words[p.status]||p.status}</small><div className="progress"><i style={{width:progress+'%'}}/></div></div><ChevronRight size={17}/></button>})}</div>:<Empty title="Пока нет проектов" description="Создай первое направление — я помогу держать его в поле зрения." action={<button className="primary-button small" onClick={()=>onAdd('project')}><Plus size={15}/>Создать проект</button>}/>}</section>
 <section className="section-block"><div className="section-heading"><h2>Ближайшие задачи</h2><button onClick={()=>onNavigate('tasks')}>Все <ChevronRight size={15}/></button></div>{upcoming.length?<div className="record-list">{upcoming.map(t=><button className="record-card" key={t.id} onClick={()=>onEdit('task',t)}><div className="record-icon"><CalendarDays size={18}/></div><div className="record-copy"><b>{t.title}</b><small>{dateLabel(t.dueDate)} · {words[t.status]}</small></div><ChevronRight size={17}/></button>)}</div>:<p className="subtle-note dashboard-empty-note">Срочных задач пока нет. Можно немного выдохнуть.</p>}</section>
 <button className="finance-summary" onClick={()=>onNavigate('collection')}><span><small>ОСТАЛОСЬ ДОПЛАТИТЬ</small><b>{money(financeV2.horizon.collection.remainingPayments)}</b></span><AzureIcon name="finances" size={56}/></button>
 </>;
}
