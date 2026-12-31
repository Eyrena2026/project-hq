import {ArrowLeft,ChevronRight,FolderKanban,Pencil} from 'lucide-react';
import {Empty,Heading,ShowcaseGallery} from '../../components/common';
import {dateLabel} from '../../lib/format';
import {recordLabels as words} from '../../domain/labels';
import type {Project,Task} from '../../types';
import {ReferenceLinksPanel} from './ReferenceLinksPanel';

export function TaskDetail({task,project,onBack,onEdit,onOpenProject,onRegisterBackHandler}:{task:Task;project?:Project;onBack:()=>void;onEdit:()=>void;onOpenProject:(project:Project)=>void;onRegisterBackHandler:(handler:()=>boolean)=>()=>void}){
 const photos=(task.photos||[]).map((src,index)=>({id:task.id+'-photo-'+index,src,name:'Фотоотчёт '+(index+1)}));
 return <>
  <div className="project-detail-toolbar"><button className="secondary-button" onClick={onBack}><ArrowLeft size={16}/>Назад</button><button className="primary-button small" onClick={onEdit}><Pencil size={15}/>Редактировать</button></div>
  <Heading eyebrow="ЗАДАЧА" title={task.title} description={project?project.title:'Без проекта'}/>
  <section className="task-detail-card task-detail-card-compact">
   <div className="task-detail-meta"><span className="badge">{words[task.status]||task.status}</span><span className="badge">{words[task.priority]||task.priority}</span></div>
   {task.description&&<p className="task-detail-description">{task.description}</p>}
   {(task.dueDate||task.completedAt)&&<div className="task-detail-dates">{task.dueDate&&<span>Срок: {dateLabel(task.dueDate)}</span>}{task.completedAt&&<span>Выполнено: {dateLabel(task.completedAt.slice(0,10))}</span>}</div>}
   {project&&<button type="button" className="task-related-project" onClick={()=>onOpenProject(project)}><FolderKanban size={16}/><span>Открыть проект · {project.title}</span><ChevronRight size={16}/></button>}
  </section>
  <ReferenceLinksPanel references={task.references||[]}/>
  <section className="task-detail-photos">
   {photos.length?<ShowcaseGallery images={photos} title="Фотоотчёт" description="Снимки, приложенные к задаче." onRegisterBackHandler={onRegisterBackHandler}/>:<Empty title="Фотоотчёта пока нет" description="Добавь снимки через редактирование задачи."/>}
  </section>
 </>;
}
