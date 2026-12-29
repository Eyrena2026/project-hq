import {ArrowDownToLine,CalendarDays,Plus,Trash2,Wallet} from 'lucide-react';
import {Empty,Heading,Stat} from '../../components/common';
import {AzureIcon} from '../../components/AzureIcon';
import {dateLabel,money} from '../../lib/format';
import {prepareFinanceSnapshot} from '../../domain/finance/snapshot';
import {recordLabels as words} from '../../domain/labels';
import type {Project,Transaction} from '../../types';

export function FinancePage({records,projects,budgetLimits,financialCushion,onCushionChange,onBudgetChange,onAdd,onEdit,onDelete}:{records:Transaction[];projects:Project[];budgetLimits:{monthly:number;collection:number};financialCushion:number;onCushionChange:(v:number)=>void;onBudgetChange:(v:{monthly:number;collection:number})=>void;onAdd:()=>void;onEdit:(r:Transaction)=>void;onDelete:(id:string)=>void}){
 const snapshot=prepareFinanceSnapshot({transactions:records,budgetLimits,financialCushion});
 const finance=snapshot.totals;
 const setLimit=(key:'monthly'|'collection',value:string)=>onBudgetChange({...budgetLimits,[key]:Math.max(0,Number(value)||0)});
 return <><Heading eyebrow="Финансы" title="Бюджет и операции" description="Планируй платежи и фиксируй фактические суммы."/>
 <section className="budget-settings">
  <div><b>Лимиты бюджета</b><p>Укажи свои суммы в рублях. Они сохраняются на этом устройстве.</p></div>
  <label>Оклад / зарплата (база)<input type="number" min="0" step="100" value={budgetLimits.monthly||''} placeholder="Не задан" onChange={e=>setLimit('monthly',e.target.value)}/></label>
  <label>Финансовая подушка<input type="number" min="0" step="100" value={financialCushion||''} placeholder="0" onChange={e=>onCushionChange(Math.max(0,Number(e.target.value)||0))}/></label>
  <label>Бюджет коллекции<input type="number" min="0" step="100" value={budgetLimits.collection||''} placeholder="Не задан" onChange={e=>setLimit('collection',e.target.value)}/></label>
  <small>Оклад задаёт базовый бюджет Жизни. Халтуры записывай отдельным типом — они увеличат и факт, и бюджет текущего месяца. Переводы распределяют средства между контурами и не создают деньги. Расходы списываются из выбранного бюджета. Финансовая подушка учитывается отдельно от общего остатка.</small>
 </section>
 <div className="finance-stats"><Stat label="Общий остаток" value={money(finance.total)} icon={<Wallet size={18}/>}/><Stat label="Подушка" value={money(snapshot.financialCushion)} icon={<Wallet size={18}/>} tone="green"/><Stat label="Свободно" value={money(finance.free)} icon={<ArrowDownToLine size={18}/>} tone="green"/><Stat label="Месячный остаток" value={money(finance.monthly)} icon={<CalendarDays size={18}/>}/><Stat label="Коллекция" value={money(finance.collection)} icon={<Wallet size={18}/>}/><Stat label="В плане" value={money(snapshot.planned)} icon={<CalendarDays size={18}/>} tone="amber"/></div><div className="page-toolbar"><span className="subtle-note">Основная валюта — RUB</span><button className="primary-button" onClick={onAdd}><Plus size={17}/>Добавить операцию</button></div>{records.length?<div className="entity-list">{[...records].sort((a,b)=>b.date.localeCompare(a.date)).map(t=><article className="entity-card" key={t.id}><button className="entity-main-button" onClick={()=>onEdit(t)}><div className="entity-top"><span className="record-icon"><AzureIcon name="finances" size={22}/></span><span className="entity-copy"><b>{t.title}</b><small>{projects.find(p=>p.id===t.projectId)?.title||t.category} · {dateLabel(t.date)}</small></span><strong className={['income','refund'].includes(t.type)?'positive':''}>{['income','refund'].includes(t.type)?'+':t.type==='transfer'?'↔':'−'}{money(t.amount)}</strong></div><div className="entity-meta"><span>{words[t.type]||t.type}</span><span className="badge">{t.status==='paid'?(t.type==='income'?'Получено':t.type==='refund'?'Возвращено':'Оплачено'):words[t.status]||t.status}</span></div></button><button className="delete-mini" onClick={()=>onDelete(t.id)} aria-label="В корзину"><Trash2 size={14}/></button></article>)}</div>:<Empty title="Записей пока нет" description="Здесь будут плановые и фактические расходы, доходы и возвраты." action={<button className="primary-button small" onClick={onAdd}><Plus size={15}/>Добавить операцию</button>}/>}</>;
}
