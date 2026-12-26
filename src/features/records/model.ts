import {todayDate} from '../../lib/format';
import type {AnyRecord,EntityKind,Project,Task,Idea,WaitingItem,Transaction} from '../../types';

export type FormValues=Record<string,string>;
export const accountOptions:[string,string][]=[['free','Свободные средства'],['monthly','Месячный бюджет'],['collection','Бюджет коллекции']];
export const statuses:Record<EntityKind,[string,string][]>={
export const statuses:Record<EntityKind,[string,string][]>={
 project:[['planned','Запланирован'],['active','Активен'],['paused','На паузе'],['waiting','Ожидает'],['completed','Завершён']],
 task:[['todo','К выполнению'],['inProgress','В работе'],['waiting','Ожидает'],['deferred','Отложено'],['done','Выполнено']],
 idea:[['new','Новая'],['review','На рассмотрении'],['promising','Перспективная'],['converted','Преобразована'],['rejected','Отклонена']],
 waiting:[['waiting','Ожидание'],['replied','Получен ответ'],['remind','Напомнить'],['overdue','Просрочено'],['done','Завершено'],['cancelled','Отменено']],
 transaction:[['planned','Запланировано'],['paid','Оплачено'],['cancelled','Отменено']]
};
export const priorities:[string,string][]=[['low','Низкий'],['normal','Обычный'],['high','Высокий'],['critical','Критический']];
export const types:[string,string][]=[['plannedExpense','Плановый расход'],['expense','Расход'],['income','Доход'],['transfer','Перевод'],['refund','Возврат']];

export function formDefaults(kind:EntityKind,record?:AnyRecord):FormValues{
 const project=record&&'progressMode' in record?record:undefined;
 const task=record&&'tags' in record?record:undefined;
 const idea=record&&'content' in record?record:undefined;
 const waiting=record&&'responsible' in record?record:undefined;
 const transaction=record&&'amount' in record?record:undefined;
 return {
  title:record?.title||'',
  description:project?.description||task?.description||waiting?.description||'',
  category:project?.category||idea?.category||transaction?.category||'',
  status:record?.status||(kind==='project'?'planned':kind==='task'?'todo':kind==='idea'?'new':kind==='waiting'?'waiting':'planned'),
  priority:project?.priority||task?.priority||'normal',
  projectId:task?.projectId||idea?.projectId||waiting?.projectId||transaction?.projectId||'',
  dueDate:project?.dueDate||task?.dueDate||'',
  startDate:project?.startDate||'',
  manualProgress:String(project?.manualProgress??0),
  content:idea?.content||'',
  estimatedBudget:String(idea?.estimatedBudget??''),
  responsible:waiting?.responsible||'',
  lastContactAt:waiting?.lastContactAt||'',
  expectedAt:waiting?.expectedAt||'',
  nextCheckAt:waiting?.nextCheckAt||'',
  notes:waiting?.notes||'',
  amount:String(transaction?.amount??''),
  type:transaction?.type||'plannedExpense',
  date:transaction?.date||todayDate(),
  comment:transaction?.comment||'',
  account:transaction?.account||(transaction?.category?.trim().toLocaleLowerCase('ru-RU')==='коллекция'?'collection':transaction?.type==='income'?'free':'monthly'),
  targetAccount:transaction?.targetAccount||'monthly'
 };
}
