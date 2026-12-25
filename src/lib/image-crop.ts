export type CropImageLayout = {widthPercent:number;heightPercent:number;leftPercent:number;topPercent:number};

function clampPercent(value:number):number {
  return Math.max(0,Math.min(100,Number.isFinite(value)?value:50));
}

/** Calculates image dimensions and crop offset inside a square viewport. */
export function getCropImageLayout(aspectRatio:number,zoom:number,x:number,y:number):CropImageLayout {
  const ratio=Number.isFinite(aspectRatio)&&aspectRatio>0?aspectRatio:1;
  const safeZoom=Number.isFinite(zoom)?Math.max(1,zoom):1;
  const widthPercent=Math.max(1,ratio)*safeZoom*100;
  const heightPercent=Math.max(1,1/ratio)*safeZoom*100;
  return {
    widthPercent,
    heightPercent,
    leftPercent:(100-widthPercent)*clampPercent(x)/100,
    topPercent:(100-heightPercent)*clampPercent(y)/100,
  };
}

/** Converts a drag delta to crop-position percent using real image overflow. */
export function moveCropPosition(origin:number,deltaPixels:number,overflowPixels:number):number {
  const safeOrigin=clampPercent(origin);
  if(!Number.isFinite(deltaPixels)||!Number.isFinite(overflowPixels)||overflowPixels<=0)return safeOrigin;
  return clampPercent(safeOrigin-(deltaPixels/overflowPixels)*100);
}
