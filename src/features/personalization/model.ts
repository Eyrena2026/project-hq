export interface HeaderConfig { image:string; zoom:number; x:number; y:number }
export interface LogoConfig { image:string; zoom:number; x:number; y:number }

export const defaultHeaderConfig:HeaderConfig={image:'',zoom:1,x:50,y:50};
export const defaultLogoConfig:LogoConfig={image:'',zoom:1,x:50,y:50};

export function readLegacyHeaderConfig():HeaderConfig{
 try{return {...defaultHeaderConfig,...JSON.parse(localStorage.getItem('project-hq-header-config')||'{}')}}
 catch{return defaultHeaderConfig}
}
