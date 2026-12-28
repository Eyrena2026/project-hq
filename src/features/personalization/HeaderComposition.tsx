import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react';
import {CropImage} from '../../components/CropImage';
import type {HeaderConfig,LogoConfig} from './model';

export function HeaderComposition({config,logoConfig,preview=false,dragHandlers}:{config:HeaderConfig;logoConfig:LogoConfig;preview?:boolean;dragHandlers?:{onPointerDown:(event:ReactPointerEvent<HTMLDivElement>)=>void;onPointerMove:(event:ReactPointerEvent<HTMLDivElement>)=>void;onPointerUp:(event:ReactPointerEvent<HTMLDivElement>)=>void;onPointerCancel:(event:ReactPointerEvent<HTMLDivElement>)=>void}}){
 const headerArtRef=useRef<HTMLDivElement>(null);
 const [headerViewportAspect,setHeaderViewportAspect]=useState(2.35);
 useEffect(()=>{
  const element=headerArtRef.current;
  if(!element)return;
  const updateAspect=()=>{const {width,height}=element.getBoundingClientRect();if(width>0&&height>0)setHeaderViewportAspect(width/height)};
  updateAspect();
  const observer=new ResizeObserver(updateAspect);
  observer.observe(element);
  return ()=>observer.disconnect();
 },[]);
 return <div className={"azure-header-composition"+(preview?" is-preview":"")}>
  <div ref={headerArtRef} className="azure-header-art" aria-label={preview?"Предпросмотр изображения шапки":undefined} {...dragHandlers}>
   {config.image&&<CropImage src={config.image} x={config.x} y={config.y} zoom={config.zoom} viewportAspect={headerViewportAspect}/>}
  </div>
  <div className="brand-row">
   {logoConfig.image&&<div className="brand-mark"><CropImage src={logoConfig.image} x={logoConfig.x} y={logoConfig.y} zoom={logoConfig.zoom}/></div>}
   <div className="brand-copy"><div className="brand-title">Hornys <span className="azure-script" aria-label="Azure"><span className="azure-script-word">A</span><svg className="azure-latin-z" viewBox="0 0 24 24" role="img" aria-label="z"><path d="M3 6 C8 2 17 2 21 6 L4 18 C10 16 17 16 22 19" /></svg><span className="azure-script-word">ure</span><span className="azure-heart" aria-hidden="true">♡</span></span> Manager</div></div>
  </div>
 </div>;
}
