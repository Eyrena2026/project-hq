export const PREORDER_CROP_FRAME_ASPECT_RATIO=4/5;
export const PREORDER_CROP_BASE_ZOOM=1.15;

export function clampPhotoCropPosition(value:number):number{return Number.isFinite(value)?Math.max(0,Math.min(100,value)):50}
export function movePhotoCropPosition(startPosition:number,delta:number,extent:number):number{if(!Number.isFinite(extent)||extent<=0)return clampPhotoCropPosition(startPosition);return clampPhotoCropPosition(startPosition-(delta/extent)*100)}
export function scalePhotoCrop(startScale:number,distance:number,startDistance:number):number{if(!Number.isFinite(startDistance)||startDistance<=0)return Math.max(1,Math.min(3,startScale));return Math.max(1,Math.min(3,startScale*(distance/startDistance)))}

export function photoCropImageSizePercent(aspectRatio:number,scale=1):{widthPercent:number;heightPercent:number}{
 const ratio=Number.isFinite(aspectRatio)&&aspectRatio>0?aspectRatio:PREORDER_CROP_FRAME_ASPECT_RATIO;
 const zoom=Math.max(1,Math.min(3,Number.isFinite(scale)?scale:1))*PREORDER_CROP_BASE_ZOOM;
 const frameRatio=PREORDER_CROP_FRAME_ASPECT_RATIO;
 return {widthPercent:Math.max(100,100*ratio/frameRatio)*zoom,heightPercent:Math.max(100,100*frameRatio/ratio)*zoom};
}

export function photoCropOverflow(width:number,height:number,aspectRatio:number,scale=1):{x:number;y:number}{
 const size=photoCropImageSizePercent(aspectRatio,scale);
 return {x:Math.max(0,width*(size.widthPercent/100-1)),y:Math.max(0,height*(size.heightPercent/100-1))};
}
