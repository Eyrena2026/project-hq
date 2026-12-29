import type {AzureIconName} from '../components/AzureIcon';
import type {EntityKind} from '../types';

export type AppPage='home'|'projects'|'projectDetail'|'taskDetail'|'ideaDetail'|'waitingDetail'|'tasks'|'ideas'|'waiting'|'finance'|'life'|'collection'|'more'|'settings'|'personalization'|'archive'|'trash';
export const pageKinds:Partial<Record<AppPage,EntityKind>>={projects:'project',tasks:'task',ideas:'idea',waiting:'waiting',finance:'transaction'};
export const navItems:{id:AppPage;label:string;icon:AzureIconName}[]=[
 {id:'home',label:'Главная',icon:'home'},
 {id:'projects',label:'Проекты',icon:'projects'},
 {id:'tasks',label:'Задачи',icon:'tasks'},
 {id:'ideas',label:'Идеи',icon:'ideas'},
 {id:'archive',label:'Архив',icon:'archive'},
 {id:'more',label:'Управление',icon:'settings'}
];
