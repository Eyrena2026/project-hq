import type {CSSProperties,ComponentType} from 'react';
import spriteUrl from '../assets/azure-icons-sprite.webp';

export type AzureIconName='projects'|'tasks'|'ideas'|'waiting'|'finances'|'collection'|'archive'|'settings';
const positions:Record<AzureIconName,number>={projects:0,tasks:1,ideas:2,waiting:3,finances:4,collection:5,archive:6,settings:7};

export function AzureIcon({name,size=24,className,style}:{name:AzureIconName;size?:number;className?:string;style?:CSSProperties}){
 const offset=positions[name];
 return <span className={className} aria-hidden="true" style={{display:'inline-block',position:'relative',overflow:'hidden',flex:'0 0 auto',width:size,height:size,...style}}>
  <img src={spriteUrl} alt="" draggable={false} style={{display:'block',position:'absolute',left:0,top:0,width:size,height:size*8,maxWidth:'none',transform:`translateY(-${offset*size}px)`}}/>
 </span>;
}

type IconProps={size?:number;className?:string};
export const AzureProjectsIcon:ComponentType<IconProps>=(props)=><AzureIcon name="projects" {...props}/>;
export const AzureTasksIcon:ComponentType<IconProps>=(props)=><AzureIcon name="tasks" {...props}/>;
export const AzureIdeasIcon:ComponentType<IconProps>=(props)=><AzureIcon name="ideas" {...props}/>;
export const AzureWaitingIcon:ComponentType<IconProps>=(props)=><AzureIcon name="waiting" {...props}/>;
export const AzureFinancesIcon:ComponentType<IconProps>=(props)=><AzureIcon name="finances" {...props}/>;
export const AzureCollectionIcon:ComponentType<IconProps>=(props)=><AzureIcon name="collection" {...props}/>;
export const AzureArchiveIcon:ComponentType<IconProps>=(props)=><AzureIcon name="archive" {...props}/>;
export const AzureSettingsIcon:ComponentType<IconProps>=(props)=><AzureIcon name="settings" {...props}/>;
