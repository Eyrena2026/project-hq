import {useEffect,useMemo,useState} from 'react';
import {ChevronLeft,ChevronRight,CalendarDays} from 'lucide-react';
import type {Task} from '../../types';

const weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const dateKey=(date:Date)=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const monthLabel=(date:Date)=>new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(date);
const pluralTasks=(count:number)=>count%10===1&&count%100!==11?'задача':count%10>=2&&count%10<=4&&(count%100<12||count%100>14)?'задачи':'задач';
const dayLabel=(key:string)=>{const [y,m,d]=key.split('-').map(Number);return new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(new Date(y,m-1,d));};

export function TaskCalendar({tasks,onOpenTask}:{tasks:Task[];onOpenTask:(task:Task)=>void}){
 const [today,setToday]=useState(()=>new Date());
 const [month,setMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1));
 const [activeDay,setActiveDay]=useState<string|null>(null);
 useEffect(()=>{
  const refresh=()=>{const current=new Date();setToday(current);setMonth(previous=>previous.getFullYear()===current.getFullYear()&&previous.getMonth()===current.getMonth()?previous:new Date(current.getFullYear(),current.getMonth(),1));};
  const interval=window.setInterval(refresh,30_000);
  const onFocus=()=>refresh();
  window.addEventListener('focus',onFocus);
  return()=>{window.clearInterval(interval);window.removeEventListener('focus',onFocus)};
 },[]);
 const grouped=useMemo(()=>{const map=new Map<string,Task[]>();for(const task of tasks){if(!task.dueDate||!/^\d{4}-\d{2}-\d{2}$/.test(task.dueDate))continue;const [y,m,d]=task.dueDate.split('-').map(Number);const valid=new Date(y,m-1,d);if(valid.getFullYear()!==y||valid.getMonth()!==m-1||valid.getDate()!==d)continue;const rows=map.get(task.dueDate)||[];rows.push(task);map.set(task.dueDate,rows);}return map;},[tasks]);
 const todayKey=dateKey(today);
 const firstDay=new Date(month.getFullYear(),month.getMonth(),1);
 const offset=(firstDay.getDay()+6)%7;
 const daysInMonth=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
 const cells=Array.from({length:Math.ceil((offset+daysInMonth)/7)*7},(_,i)=>{const day=i-offset+1;return day>0&&day<=daysInMonth?dateKey(new Date(month.getFullYear(),month.getMonth(),day)):null});
 const activeTasks=activeDay?grouped.get(activeDay)||[]:[];
 const changeMonth=(delta:number)=>{setMonth(new Date(month.getFullYear(),month.getMonth()+delta,1));setActiveDay(null)};
 return <section className="task-calendar panel">
  <div className="task-calendar-heading"><div><span className="task-calendar-icon"><CalendarDays size={17}/></span><div><h2>Календарь задач</h2><small>Даты из сроков задач</small></div></div><div className="task-calendar-nav"><button type="button" onClick={()=>changeMonth(-1)} aria-label="Предыдущий месяц"><ChevronLeft size={18}/></button><b>{monthLabel(month)}</b><button type="button" onClick={()=>changeMonth(1)} aria-label="Следующий месяц"><ChevronRight size={18}/></button></div></div>
  <div className="task-calendar-grid task-calendar-weekdays">{weekdays.map(day=><span key={day}>{day}</span>)}</div>
  <div className="task-calendar-grid">{cells.map((key,index)=>{if(!key)return <span className="task-calendar-blank" key={'blank-'+index}/>;const rows=grouped.get(key)||[];const isToday=key===todayKey;const selected=key===activeDay;return <button type="button" key={key} className={'task-calendar-day'+(isToday?' is-today':'')+(selected?' is-selected':'')+(rows.length?' has-tasks':'')} onClick={()=>{if(rows.length===1)onOpenTask(rows[0]);else if(rows.length>1)setActiveDay(selected?null:key);else setActiveDay(null)}} aria-label={dayLabel(key)+(rows.length?', задач: '+rows.length:'')+(isToday?', сегодня':'')}>
   <span>{Number(key.slice(-2))}</span>{rows.length>0&&<i className="task-calendar-dots">{rows.slice(0,3).map(task=><em key={task.id} className={'task-dot task-dot-'+task.status}/>)}</i>}
  </button>})}</div>
  <div className="task-calendar-legend"><span><i className="today-legend"/>Сегодня</span><span><i className="tasks-legend"/>Есть задачи</span><small>Нажми на день, чтобы открыть задачу или выбрать её из списка.</small></div>
  {activeDay&&activeTasks.length>1&&<div className="task-calendar-day-list"><div className="task-calendar-day-title">{dayLabel(activeDay)} · {activeTasks.length} {pluralTasks(activeTasks.length)}</div>{activeTasks.map(task=><button type="button" key={task.id} onClick={()=>onOpenTask(task)}><span className={'task-calendar-task-dot task-dot-'+task.status}/><span>{task.title}</span><ChevronRight size={15}/></button>)}</div>}
 </section>;
}
