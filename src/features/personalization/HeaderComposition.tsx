import {useState,type PointerEvent as ReactPointerEvent} from 'react';
import {getCropImageLayout} from '../../lib/image-crop';
import type {HeaderConfig,LogoConfig} from './model';

function CropImage({src,x,y,zoom}:{src:string;x:number;y:number;zoom:number}){
 const [aspectRatio,setAspectRatio]=useState(1);
 const layout=getCropImageLayout(aspectRatio,zoom,x,y);
 return <img className="crop-image" src={src} alt="" draggable={false} onLoad={event=>{const image=event.currentTarget;if(image.naturalWidth&&image.naturalHeight)setAspectRatio(image.naturalWidth/image.naturalHeight)}} style={{position:'absolute',left:layout.leftPercent+'%',top:layout.topPercent+'%',width:layout.widthPercent+'%',height:layout.heightPercent+'%',maxWidth:'none',objectFit:'fill'}}/>;
}
