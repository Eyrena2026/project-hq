import type {CSSProperties} from 'react';
import coreAtlas from '../assets/azure-core.webp';
import workAtlas from '../assets/azure-work.webp';
import libraryAtlas from '../assets/azure-library.webp';
import systemAtlas from '../assets/azure-system.webp';
import homeCentered from '../assets/azure-home-centered.webp';
import personalizationIcon from '../assets/azure-personalization.svg';
import exportIcon from '../assets/azure-export.svg';
import importIcon from '../assets/azure-import.svg';

export type AzureIconName='home'|'projects'|'tasks'|'ideas'|'waiting'|'finances'|'collection'|'archive'|'trash'|'settings'|'personalization'|'export'|'import';
type IconCell={image:string;x:0|1;y:0|1;single?:boolean};
const cells:Record<AzureIconName,IconCell>={
 home:{image:homeCentered,x:0,y:0},
 projects:{image:coreAtlas,x:1,y:0},
 tasks:{image:coreAtlas,x:0,y:1},
 ideas:{image:workAtlas,x:0,y:0},
 waiting:{image:workAtlas,x:1,y:0},
 finances:{image:workAtlas,x:0,y:1},
 collection:{image:libraryAtlas,x:0,y:0},
 archive:{image:libraryAtlas,x:1,y:0},
 trash:{image:libraryAtlas,x:0,y:1},
 settings:{image:systemAtlas,x:0,y:0},
 personalization:{image:personalizationIcon,x:0,y:0,single:true},
 export:{image:exportIcon,x:0,y:0,single:true},
 import:{image:importIcon,x:0,y:0,single:true}
};
const labels:Record<AzureIconName,string>={home:'Главная',projects:'Проекты',tasks:'Задачи',ideas:'Идеи',waiting:'Ожидание',finances:'Финансы',collection:'Коллекция',archive:'Архив',trash:'Корзина',settings:'Настройки',personalization:'Персонализация',export:'Экспорт',import:'Импорт'};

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
  backgroundSize:name==='home'?'100% 100%':'200% 200%',backgroundPosition:name==='home'?'center':`${cell.x*100}% ${cell.y*100}%`,
  ...style
 }}/>;
}
