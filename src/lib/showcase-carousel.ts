export function getNextShowcaseIndex(current:number,direction:number,count:number):number{
 if(!Number.isFinite(count)||count<=0)return 0;
 const length=Math.floor(count);
 return ((Math.trunc(current)+Math.sign(direction)+length)%length+length)%length;
}

export function getShowcaseSwipeDirection(delta:number,threshold=44):-1|1|null{
 if(!Number.isFinite(delta)||Math.abs(delta)<=Math.max(0,threshold))return null;
 return delta<0?1:-1;
}

export function isShowcaseTap(deltaX:number,deltaY:number,threshold=10):boolean{
 return Number.isFinite(deltaX)&&Number.isFinite(deltaY)&&Math.hypot(deltaX,deltaY)<=Math.max(0,threshold);
}
