import {Home} from 'lucide-react';
import {AzureArchiveIcon,AzureIdeasIcon,AzureProjectsIcon,AzureSettingsIcon,AzureTasksIcon} from '../components/AzureIcon';
import type {EntityKind} from '../types';

export type AppPage='home'|'projects'|'projectDetail'|'taskDetail'|'ideaDetail'|'waitingDetail'|'tasks'|'ideas'|'waiting'|'finance'|'more'|'settings'|'personalization'|'archive'|'trash';
export const pageKinds:Partial<Record<AppPage,EntityKind>>={projects:'project',tasks:'task',ideas:'idea',waiting:'waiting',finance:'transaction'};
export const navItems:{id:AppPage;label:string;icon:typeof Home | typeof AzureProjectsIcon}[]=[{id:'home',label:'Главная',icon:Home},{id:'projects',label:'Проекты',icon:AzureProjectsIcon},{id:'tasks',label:'Задачи',icon:AzureTasksIcon},{id:'ideas',label:'Идеи',icon:AzureIdeasIcon},{id:'archive',label:'Архив',icon:AzureArchiveIcon},{id:'more',label:'Управление',icon:AzureSettingsIcon}];
