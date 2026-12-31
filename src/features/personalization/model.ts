export interface HeaderConfig { image:string; zoom:number; x:number; y:number }
export interface LogoConfig { image:string; zoom:number; x:number; y:number }

export const defaultHeaderConfig:HeaderConfig={image:'',zoom:1,x:50,y:15};
export const defaultLogoConfig:LogoConfig={image:'',zoom:1,x:50,y:50};

function normalizeImageConfig(value:unknown,fallback:HeaderConfig):HeaderConfig{
 if(typeof value!=='object'||value===null||Array.isArray(value))return fallback;
 const candidate=value as Record<string,unknown>;
 const numberInRange=(input:unknown,min:number,max:number,defaultValue:number)=>{
  return typeof input==='number'&&Number.isFinite(input)?Math.max(min,Math.min(max,input)):defaultValue;
 };
 return {
  image:typeof candidate.image==='string'&&candidate.image.length<=12_000_000?candidate.image:fallback.image,
  zoom:numberInRange(candidate.zoom,1,2.5,fallback.zoom),
  x:numberInRange(candidate.x,0,100,fallback.x),
  y:numberInRange(candidate.y,0,100,fallback.y),
 };
}

export const normalizeHeaderConfig=(value:unknown)=>normalizeImageConfig(value,defaultHeaderConfig);
export const normalizeLogoConfig=(value:unknown)=>normalizeImageConfig(value,defaultLogoConfig);

export function readLegacyHeaderConfig():HeaderConfig{
 try{return normalizeHeaderConfig(JSON.parse(localStorage.getItem('project-hq-header-config')||'{}'))}
 catch{return defaultHeaderConfig}
}
