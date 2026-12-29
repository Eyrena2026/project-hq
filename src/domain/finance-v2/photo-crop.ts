import {getCropImageLayout,moveCropPosition,getPinchZoom} from '../../lib/image-crop.ts';

export const PREORDER_CROP_FRAME_ASPECT_RATIO=4/5;
export const PREORDER_CROP_BASE_ZOOM=1.15;

export function clampPhotoCropPosition(value:number):number{return Number.isFinite(value)?Math.max(0,Math.min(100,value)):50}
export function movePhotoCropPosition(startPosition:number,delta:number,extent:number):number{return moveCropPosition(startPosition,delta,extent)}
export function scalePhotoCrop(startScale:number,distance:number,startDistance:number):number{return getPinchZoom(startScale,startDistance,distance)}

export function photoCropImageLayout(aspectRatio:number,scale=1,x=50,y=50){
 const ratio=Number.isFinite(aspectRatio)&&aspectRatio>0?aspectRatio:PREORDER_CROP_FRAME_ASPECT_RATIO;
 const zoom=Math.max(1,Math.min(3,Number.isFinite(scale)?scale:1))*PREORDER_CROP_BASE_ZOOM;
 return getCropImageLayout(ratio/PREORDER_CROP_FRAME_ASPECT_RATIO,zoom,x,y);
}

export function photoCropOverflow(width:number,height:number,aspectRatio:number,scale=1):{x:number;y:number}{
 const layout=photoCropImageLayout(aspectRatio,scale);
 return {x:Math.max(0,width*(layout.widthPercent/100-1)),y:Math.max(0,height*(layout.heightPercent/100-1))};
}
