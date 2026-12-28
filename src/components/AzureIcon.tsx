import type {CSSProperties} from 'react';
import homeIcon from '../assets/azure-home.png';
import projectsIcon from '../assets/azure-projects.png';
import tasksIcon from '../assets/azure-tasks.png';
import ideasIcon from '../assets/azure-ideas.png';
import waitingIcon from '../assets/azure-waiting.png';
import financesIcon from '../assets/azure-finances.png';
import archiveIcon from '../assets/azure-archive.png';
import trashIcon from '../assets/azure-trash.png';
import managementIcon from '../assets/azure-management.png';
import shoppingIcon from '../assets/azure-shopping.png';
import creativeIcon from '../assets/azure-creative.png';
import comfortIcon from '../assets/azure-comfort.png';
import personalizationIcon from '../assets/azure-personalization.png';
import backupIcon from '../assets/azure-backup.png';
import importIcon from '../assets/azure-import.png';

export type AzureIconName='home'|'projects'|'tasks'|'ideas'|'waiting'|'finances'|'archive'|'trash'|'settings'|'shopping'|'creative'|'comfort'|'personalization'|'backup'|'import';

const icons:Record<AzureIconName,string>={
 home:homeIcon,
 projects:projectsIcon,
 tasks:tasksIcon,
 ideas:ideasIcon,
 waiting:waitingIcon,
 finances:financesIcon,
 archive:archiveIcon,
 trash:trashIcon,
 settings:managementIcon,
 shopping:shoppingIcon,
 creative:creativeIcon,
 comfort:comfortIcon,
 personalization:personalizationIcon,
 backup:backupIcon,
 import:importIcon
};
const labels:Record<AzureIconName,string>={
 home:'Главная',projects:'Проекты',tasks:'Задачи',ideas:'Идеи',waiting:'Ожидание',finances:'Финансы',
 archive:'Архив',trash:'Корзина',settings:'Управление',shopping:'Покупки',creative:'Творчество',
 comfort:'Комфорт',personalization:'Персонализация',backup:'Резервная копия',import:'Импорт резервной копии'
};

export function AzureIcon({name,size=24,className,style}:{name:AzureIconName;size?:number;className?:string;style?:CSSProperties}){
 return <img className={['azure-icon',className].filter(Boolean).join(' ')} src={icons[name]} alt={labels[name]} width={size} height={size} style={{display:'block',width:size,height:size,flex:'0 0 auto',objectFit:'contain',...style}}/>;
}
