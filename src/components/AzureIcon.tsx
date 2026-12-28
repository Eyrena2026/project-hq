import type {CSSProperties} from 'react';
import libraryAtlas from '../assets/azure-library.webp';
import systemAtlas from '../assets/azure-system.webp';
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

export type AzureIconName='home'|'projects'|'tasks'|'ideas'|'waiting'|'finances'|'collection'|'archive'|'trash'|'settings'|'export'|'shopping'|'creative'|'comfort'|'personalization'|'backup'|'import';
type IconCell={image:string;x:0|1;y:0|1;single?:boolean};
const cells:Record<AzureIconName,IconCell>={
 home:{image:homeIcon,x:0,y:0,single:true},
 projects:{image:projectsIcon,x:0,y:0,single:true},
 tasks:{image:tasksIcon,x:0,y:0,single:true},
 ideas:{image:ideasIcon,x:0,y:0,single:true},
 waiting:{image:waitingIcon,x:0,y:0,single:true},
 finances:{image:financesIcon,x:0,y:0,single:true},
 collection:{image:libraryAtlas,x:0,y:0},
 archive:{image:archiveIcon,x:0,y:0,single:true},
 trash:{image:trashIcon,x:0,y:0,single:true},
 settings:{image:managementIcon,x:0,y:0,single:true},
 export:{image:systemAtlas,x:1,y:0},
 shopping:{image:shoppingIcon,x:0,y:0,single:true},
 creative:{image:creativeIcon,x:0,y:0,single:true},
 comfort:{image:comfortIcon,x:0,y:0,single:true},
 personalization:{image:personalizationIcon,x:0,y:0,single:true},
 backup:{image:backupIcon,x:0,y:0,single:true},
 import:{image:importIcon,x:0,y:0,single:true}
};
const labels:Record<AzureIconName,string>={
 home:'Главная',projects:'Проекты',tasks:'Задачи',ideas:'Идеи',waiting:'Ожидание',finances:'Финансы',collection:'Коллекция',archive:'Архив',trash:'Корзина',settings:'Управление',export:'Экспорт',shopping:'Покупки',creative:'Творчество',comfort:'Комфорт',personalization:'Персонализация',backup:'Резервная копия',import:'Импорт резервной копии'
};

export function AzureIcon({name,size=24,className,style}:{name:AzureIconName;size?:number;className?:string;style?:CSSProperties}){
 const cell=cells[name];
 const sharedClass=['azure-icon',className].filter(Boolean).join(' ');
 if(cell.single){
  return <img className={sharedClass} src={cell.image} alt={labels[name]} width={size} height={size} style={{display:'block',width:size,height:size,flex:'0 0 auto',objectFit:'contain',...style}}/>;
 }
 return <span className={sharedClass} role="img" aria-label={labels[name]} style={{
  display:'inline-block',width:size,height:size,flex:'0 0 auto',
  transformOrigin:'center',
  backgroundImage:`url(${cell.image})`,backgroundRepeat:'no-repeat',
  backgroundSize:'200% 200%',backgroundPosition:`${cell.x*100}% ${cell.y*100}%`,
  ...style
 }}/>;
}
