import {Archive,FolderKanban,Home,Lightbulb,ListChecks,Settings} from 'lucide-react';
import type {EntityKind} from '../types';

export type AppPage='home'|'projects'|'projectDetail'|'taskDetail'|'ideaDetail'|'waitingDetail'|'tasks'|'ideas'|'waiting'|'finance'|'more'|'settings'|'personalization'|'archive'|'trash';
export const pageKinds:Partial<Record<AppPage,EntityKind>>={projects:'project',tasks:'task',ideas:'idea',waiting:'waiting',finance:'transaction'};
export const navItems:{id:AppPage;label:string;icon:typeof Home}[]=[{id:'home',label:'Главная',icon:Home},{id:'projects',label:'Проекты',icon:FolderKanban},{id:'tasks',label:'Задачи',icon:ListChecks},{id:'ideas',label:'Идеи',icon:Lightbulb},{id:'archive',label:'Архив',icon:Archive},{id:'more',label:'Управление',icon:Settings}];
