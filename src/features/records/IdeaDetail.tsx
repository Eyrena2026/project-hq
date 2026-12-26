import {ArrowLeft,ChevronRight,FolderKanban,Pencil} from 'lucide-react';
import {Empty,Heading,ShowcaseGallery} from '../../components/common';
import {money} from '../../lib/format';
import {pluralRu} from '../../domain/records';
import {recordLabels as words} from '../../domain/labels';
import type {Idea,Project} from '../../types';
import {ReferenceLinksPanel,safeReferenceHref} from './ReferenceLinksPanel';
export function IdeaDetail({idea,project,onBack,onEdit,onOpenProject}:{idea:Idea;project?:Project;onBack:()=>void;onEdit:()=>void;onOpenProject:(project:Project)=>void}){
 const photos=(idea.photos||[]).map((src,index)=>({id:idea.id+'-photo-'+index,src,name:'Материал '+(index+1)}));
 const legacy=(idea.links||[]).map((url,index)=>({id:idea.id+'-legacy-'+index,label:'Ссылка '+(index+1),url:safeReferenceHref(url)})).filter(link=>link.url);
 const references=[...legacy,...(idea.references||[])];
 return <><div className="project-detail-toolbar"><button className="secondary-button" onClick={onBack}><ArrowLeft size={16}/>Назад</button><button className="primary-button small" onClick={onEdit}><Pencil size={15}/>Редактировать</button></div><Heading eyebrow="ИДЕЯ" title={idea.title} description={idea.category||'Без категории'}/><section className={`task-detail-card${!idea.content&&!project?' task-detail-card-compact':''}`}><div className="task-detail-meta"><span className="badge">{words[idea.status]||idea.status}</span>{idea.estimatedBudget!==undefined&&<span className="badge">{money(idea.estimatedBudget)}</span>}</div>{idea.content&&<p className="task-detail-description">{idea.content}</p>}{project&&<button type="button" className="task-related-project" onClick={()=>onOpenProject(project)}><FolderKanban size={16}/><span>Открыть проект · {project.title}</span><ChevronRight size={16}/></button>}</section><ReferenceLinksPanel references={references} title="Ссылки и контакты"/><section className="task-detail-photos"><div className="section-heading"><h2>Материалы и изображения</h2><span>{photos.length} {pluralRu(photos.length,'фото','фото','фото')}</span></div>{photos.length?<ShowcaseGallery images={photos} title="Материалы идеи" description="Референсы, примеры и изображения, сохранённые вместе с идеей."/>:<Empty title="Материалов пока нет" description="Добавь изображения, эскизы и референсы через редактирование идеи."/>}</section></>;
}
