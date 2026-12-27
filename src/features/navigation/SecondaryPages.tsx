import {ChevronRight} from 'lucide-react';
import {AzureIcon} from '../../components/AzureIcon';
import {Empty,Heading} from '../../components/common';
import packageInfo from '../../../package.json';
import {recordLabels as words} from '../../domain/labels';
import type {AnyRecord,EntityKind,Project} from '../../types';

export function MorePage({onFinance,onSettings,onTrash}:{onFinance:()=>void;onSettings:()=>void;onTrash:()=>void}){
 return <><Heading eyebrow="Инструменты" title="Центр управления" description="Финансы, данные и обслуживание приложения."/><div className="more-grid"><button className="more-card" onClick={onFinance}><AzureIcon name="finances" size={30}/><b>Финансы</b><small>План, расходы и доходы</small><ChevronRight/></button><button className="more-card" onClick={onTrash}><AzureIcon name="trash" size={30}/><b>Корзина</b><small>Удалённые записи и их восстановление</small><ChevronRight/></button><button className="more-card" onClick={onSettings}><AzureIcon name="settings" size={30}/><b>Настройки</b><small>Резервные копии и хранение</small><ChevronRight/></button></div></>;
}

export function ArchivePage({projects,onOpenProject}:{projects:Project[];onOpenProject:(project:Project)=>void}){
 return <><Heading eyebrow="Завершённое" title="Архив проектов" description="Завершённые проекты, их задачи и материалы остаются доступны здесь."/>{projects.length?<div className="entity-list">{projects.map(p=><button className="entity-card" key={p.id} onClick={()=>onOpenProject(p)}><span className="entity-copy"><b>{p.title}</b><small>{words[p.status]||p.status} · {p.category||"Без категории"}</small></span><ChevronRight size={16}/></button>)}</div>:<Empty title="Архив пока пуст" description="Когда завершишь проект, он появится здесь. Его можно будет открыть и вернуть в работу."/>}</>;
}

export function TrashPage({records,onRestore}:{records:{kind:EntityKind;record:AnyRecord}[];onRestore:(kind:EntityKind,id:string)=>void}){
 const kindNames:Record<EntityKind,string>={project:'Проект',task:'Задача',idea:'Идея',waiting:'Ожидание',transaction:'Финансы'};
 return <><Heading eyebrow="Корзина" title="Удалённое" description="Здесь только удалённые записи. Их можно восстановить."/>{records.length?<div className="entity-list">{records.map(({kind,record})=><article className="entity-card" key={kind+'-'+record.id}><div className="entity-main-button archive-item"><span className="entity-copy"><b>{record.title}</b><small>{kindNames[kind]}</small></span><button className="secondary-button archive-restore" onClick={()=>onRestore(kind,record.id)}>Восстановить</button></div></article>)}</div>:<Empty title="Корзина пуста" description="Удалённые записи появятся здесь. Они не связаны с архивом проектов."/>}</>;
}

export function SettingsPage({onExport,onImport,onPersonalization}:{onExport:()=>void;onImport:(f?:File)=>void;onPersonalization:()=>void}){
 return <><Heading eyebrow="Настройки" title="Система" description="Персонализация, резервные копии и хранение данных."/><div className="settings-section"><button className="settings-card settings-card-button" onClick={onPersonalization}><div className="settings-icon"><AzureIcon name="personalization" size={42}/></div><div className="settings-copy"><b>Персонализация</b><small>Шапка, логотип и витрина на главной странице.</small></div><ChevronRight size={19}/></button><div className="settings-card"><div className="settings-icon"><AzureIcon name="backup" size={42}/></div><div className="settings-copy"><b>Резервная копия</b><small>Проекты, задачи, идеи, ожидания, финансы и персонализация в JSON. На Android откроется системное окно выбора места сохранения.</small></div><button className="secondary-button" onClick={onExport}>Экспорт</button></div><label className="settings-card import-card"><div className="settings-icon"><AzureIcon name="import" size={42}/></div><div className="settings-copy"><b>Импорт резервной копии</b><small>Записи объединяются по ID: совпадающие обновляются, остальные добавляются.</small></div><span className="secondary-button">Выбрать файл</span><input type="file" accept="application/json,.json" onChange={e=>onImport(e.target.files?.[0])} hidden/></label><div className="settings-info"><div><span>Хранение</span><b>Локально на устройстве</b></div><div><span>Сеть</span><b>Не требуется для работы с данными</b></div><div><span>Версия</span><b>{packageInfo.version} · стабильная версия</b></div></div></div><p className="subtle-note">Перед очисткой данных приложения сохрани резервную копию отдельно.</p></>;
}
