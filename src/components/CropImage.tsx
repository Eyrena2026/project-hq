import {useState} from 'react';
import {getCropImageLayout} from '../lib/image-crop';

export function CropImage({src,x,y,zoom,viewportAspect=1}:{src:string;x:number;y:number;zoom:number;viewportAspect?:number}){
 const [aspectRatio,setAspectRatio]=useState(1);
 const safeViewport=Number.isFinite(viewportAspect)&&viewportAspect>0?viewportAspect:1;
 const layout=getCropImageLayout(aspectRatio/safeViewport,zoom,x,y);
 return <img className="crop-image" src={src} alt="" draggable={false} onLoad={event=>{const image=event.currentTarget;if(image.naturalWidth&&image.naturalHeight)setAspectRatio(image.naturalWidth/image.naturalHeight)}} style={{position:'absolute',left:layout.leftPercent+'%',top:layout.topPercent+'%',width:layout.widthPercent+'%',height:layout.heightPercent+'%',maxWidth:'none',objectFit:'fill'}}/>;
}
