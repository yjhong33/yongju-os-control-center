/** Concentric circular trails; x remains the shared, truthful 0–100% scale. */
export const RIBBON_VIEW={width:320,height:176,start:8,end:312,cx:160,cy:300,radius:286,thickness:24};
export function habitTrail(rate,index=0){
 const v=RIBBON_VIEW,r=v.radius-index*v.thickness,inner=r-v.thickness;
 const y=(radius,x)=>v.cy-Math.sqrt(radius*radius-(x-v.cx)**2);
 const known=rate!==null&&Number.isFinite(rate),at=known?Math.max(0,Math.min(100,rate))/100:0,x=v.start+(v.end-v.start)*at;
 const arc=(radius,reverse=false)=>reverse?`A${radius} ${radius} 0 0 0 ${v.start} ${y(radius,v.start)}`:`A${radius} ${radius} 0 0 1 ${x} ${y(radius,x)}`;
 return {known,rate:known?at*100:null,x,y:y(r-v.thickness/2,x),thickness:v.thickness,
  surface:known&&at>0?`M${v.start} ${y(r,v.start)} ${arc(r)} L${x} ${y(inner,x)} ${arc(inner,true)}Z`:'',
  contours:known&&at>0?[0,6,12,18,24].map(n=>`M${v.start} ${y(r-n,v.start)} ${arc(r-n)}`):[]};
}
