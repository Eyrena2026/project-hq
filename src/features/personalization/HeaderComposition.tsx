import {useState,type PointerEvent as ReactPointerEvent} from 'react';
import {getCropImageLayout} from '../../lib/image-crop';
import type {HeaderConfig,LogoConfig} from './model';

export function CropImage({src,x,y,zoom,viewportAspect=1}:{src:string;x:number;y:number;zoom:number;viewportAspect?:number}){
 const [aspectRatio,setAspectRatio]=useState(1);
 const safeViewport=Number.isFinite(viewportAspect)&&viewportAspect>0?viewportAspect:1;
 const layout=getCropImageLayout(aspectRatio/safeViewport,zoom,x,y);
 return <img className="crop-image" src={src} alt="" draggable={false} onLoad={event=>{const image=event.currentTarget;if(image.naturalWidth&&image.naturalHeight)setAspectRatio(image.naturalWidth/image.naturalHeight)}} style={{position:'absolute',left:layout.leftPercent+'%',top:layout.topPercent+'%',width:layout.widthPercent+'%',height:layout.heightPercent+'%',maxWidth:'none',objectFit:'fill'}}/>;
}

export function HeaderComposition({config,logoConfig,preview=false,dragHandlers}:{config:HeaderConfig;logoConfig:LogoConfig;preview?:boolean;dragHandlers?:{onPointerDown:(event:ReactPointerEvent<HTMLDivElement>)=>void;onPointerMove:(event:ReactPointerEvent<HTMLDivElement>)=>void;onPointerUp:(event:ReactPointerEvent<HTMLDivElement>)=>void;onPointerCancel:(event:ReactPointerEvent<HTMLDivElement>)=>void}}){
 return <div className={"azure-header-composition"+(preview?" is-preview":"")}>
  <div className="azure-header-art" aria-label={preview?"Предпросмотр изображения шапки":undefined} {...dragHandlers}>
   {config.image&&<img src={config.image} alt="" draggable={false} style={{objectPosition:config.x+"% "+config.y+"%",transform:"scale("+config.zoom+")"}}/>}
  </div>
  <div className="brand-row">
   {logoConfig.image&&<div className="brand-mark" aria-label="Логотип приложения"><CropImage src={logoConfig.image} x={logoConfig.x} y={logoConfig.y} zoom={logoConfig.zoom}/></div>}
   <div className="brand-copy"><div className="brand-title">Hornys <span className="azure-script" aria-label="Azure"><span className="azure-script-word">A</span><svg className="azure-latin-z" viewBox="0 0 24 24" role="img" aria-label="z"><path d="M3 6 C8 2 17 2 21 6 L4 18 C10 16 17 16 22 19" /></svg><span className="azure-script-word">ure</span><span className="azure-heart" aria-hidden="true">♡</span></span> Manager</div></div>
  </div>
 </div>;
}
