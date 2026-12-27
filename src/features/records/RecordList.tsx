import {Plus,Trash2} from 'lucide-react';
import {AzureIcon, type AzureIconName} from '../../components/AzureIcon';
import {Empty,Heading,SearchField} from '../../components/common';
import {dateLabel,money} from '../../lib/format';
import {sortByDueDate} from '../../domain/records';
import {recordLabels as words} from '../../domain/labels';
import {TaskCalendar} from './TaskCalendar';
import type {AnyRecord,EntityKind,Project,Task} from '../../types';

function getRecordSearchText(record:AnyRecord):string{
 const values=[record.title];
 if('description' in record&&typeof record.description==='string')values.push(record.description);
 if('content' in record&&typeof record.content==='string')values.push(record.content);
 if('category' in record&&typeof record.category==='string')values.push(record.category);
 if('responsible' in record&&typeof record.responsible==='string')values.push(record.responsible);
 if('references' in record&&Array.isArray(record.references))for(const link of record.references){values.push(link.label,link.url)}
 if('links' in record&&Array.isArray(record.links))values.push(...record.links);
 return values.filter(Boolean).join(' ').toLowerCase();
}
function getRecordDescription(record:AnyRecord):string{
 if('description' in record&&typeof record.description==='string')return record.description;
 if('content' in record&&typeof record.content==='string')return record.content;
 return 'notes' in record&&typeof record.notes==='string'?record.notes:'';
}
function getRecordContext(record:AnyRecord,projects:Project[]):string{
 if('projectId' in record&&typeof record.projectId==='string'){
  const project=projects.find(item=>item.id===record.projectId);
  if(project)return project.title;
 }
 if('category' in record&&typeof record.category==='string'&&record.category)return record.category;
 if('responsible' in record&&typeof record.responsible==='string'&&record.responsible)return record.responsible;
 return 'Общее';
}
function getRecordDateLabel(record:AnyRecord):string{
 if('dueDate' in record&&typeof record.dueDate==='string'&&record.dueDate)return dateLabel(record.dueDate);
 if('date' in record&&typeof record.date==='string')return dateLabel(record.date);
 if('nextCheckAt' in record&&typeof record.nextCheckAt==='string'&&record.nextCheckAt)return 'Проверка: '+dateLabel(record.nextCheckAt);
 if('expectedAt' in record&&typeof record.expectedAt==='string'&&record.expectedAt)return 'Ожидается: '+dateLabel(record.expectedAt);
 return '';
}

const taskGroups:{status:string;title:string}[]=[
 {status:'inProgress',title:'В работе'},
 {status:'todo',title:'К выполнению'},
 {status:'waiting',title:'Ожидают'},
 {status:'deferred',title:'Отложено'},
 {status:'done',title:'Выполнено'}
];
const priorityRank:Record<string,number>={critical:0,high:1,normal:2,low:3};
function sortTasks(records:AnyRecord[]){
 return [...records].sort((a,b)=>{
  const aDate='dueDate' in a&&typeof a.dueDate==='string'&&a.dueDate?a.dueDate:'9999-12-31';
  const bDate='dueDate' in b&&typeof b.dueDate==='string'&&b.dueDate?b.dueDate:'9999-12-31';
  if(aDate!==bDate)return aDate.localeCompare(bDate);
  const aPriority='priority' in a&&typeof a.priority==='string'?a.priority:'';
  const bPriority='priority' in b&&typeof b.priority==='string'?b.priority:'';
  return (priorityRank[aPriority]??4)-(priorityRank[bPriority]??4);
 });
}

export function RecordList({kind,title,description,records,search,setSearch,onAdd,onEdit,onDelete,projects=[],onOpen,showAdd=true,taskCalendarTasks,onOpenTask}:{kind:EntityKind;title:string;description:string;records:AnyRecord[];search:string;setSearch:(s:string)=>void;onAdd:()=>void;onEdit:(r:AnyRecord)=>void;onDelete:(id:string)=>void;projects?:Project[];onOpen?:(r:AnyRecord)=>void;showAdd?:boolean;taskCalendarTasks?:Task[];onOpenTask?:(task:Task)=>void}){
 const matching=records.filter(record=>getRecordSearchText(record).includes(search.toLowerCase()));
 const filtered=kind==='task'?sortTasks(matching):sortByDueDate(matching);
 const renderRecord=(record:AnyRecord)=>{
  const iconName:AzureIconName=kind==='project'?'projects':kind==='task'?'tasks':kind==='idea'?'ideas':kind==='waiting'?'waiting':'finances';
  const context=getRecordContext(record,projects);const description=getRecordDescription(record);const date=getRecordDateLabel(record);const priority='priority' in record?record.priority:undefined;const amount='amount' in record?record.amount:undefined;const materialCount='photos' in record&&Array.isArray(record.photos)?record.photos.length:'showcaseImages' in record&&Array.isArray(record.showcaseImages)?record.showcaseImages.length:0;const referenceCount=('references' in record&&Array.isArray(record.references)?record.references.length:0)+('links' in record&&Array.isArray(record.links)?record.links.length:0);
  return <article className="entity-card" key={record.id}><button className="entity-main-button" onClick={()=>onOpen?onOpen(record):onEdit(record)}><div className="entity-top"><span className="record-icon"><AzureIcon name={iconName} size={22}/></span><span className="entity-copy"><b>{record.title}</b><small>{context}</small></span><span className="badge">{words[record.status]||record.status}</span></div>{description&&<p className="entity-description">{description}</p>}<div className="entity-meta"><span>{date}</span>{materialCount>0&&<span>{materialCount} материалов</span>}{referenceCount>0&&<span>{referenceCount} ссылок</span>}{priority&&<span>{words[priority]||priority}</span>}{kind==='transaction'&&amount!==undefined&&<strong>{money(amount)}</strong>}</div></button><button className="delete-mini" onClick={()=>onDelete(record.id)} aria-label="В корзину"><Trash2 size={14}/></button></article>;
 };
 const taskSections=kind==='task'?taskGroups.map(group=>({...group,records:filtered.filter(record=>record.status===group.status)})).filter(group=>group.records.length>0):[];
 const sectionSubtitle=kind==='project'?'Направления':kind==='task'?'Планирование':kind==='idea'?'Банк идей':kind==='waiting'?'Контроль ожиданий':'Финансы';
 return <><Heading eyebrow={title} title={sectionSubtitle} description={description}/>{kind==='task'&&taskCalendarTasks&&onOpenTask&&<TaskCalendar tasks={taskCalendarTasks} onOpenTask={onOpenTask}/>}<div className="page-toolbar"><SearchField value={search} onChange={setSearch}/>{showAdd&&<button className="primary-button" onClick={onAdd}><Plus size={17}/>Добавить</button>}</div>{filtered.length?(kind==='task'?<div className="task-status-sections">{taskSections.map(group=><section className={'task-status-section task-status-'+group.status} key={group.status}><div className="task-status-heading"><h2>{group.title}</h2><span>{group.records.length}</span></div><div className="entity-list">{group.records.map(renderRecord)}</div></section>)}</div>:<div className="entity-list">{filtered.map(renderRecord)}</div>):<Empty title={search?'Ничего не найдено':'Здесь пока пусто'} description={search?'Попробуй другой запрос.':'Добавь первую запись, чтобы начать.'}/>}</>;
}
