/** A symmetric rainbow (owner 2026-12-08: "자리잡는 습관 무지개 호가 대칭되도록"): concentric half circles on one base line.
 * 0% sits on the left foot, 100% on the right foot; a rate is the share of the half turn. Only the earned part is painted;
 * `track` is the faint full arch that keeps the picture symmetric. `endX` is the right edge of the earned paint, `x`/`y`
 * the glyph on the band's middle at the earned angle. */
export const RIBBON_VIEW={width:320,height:176,cx:160,cy:166,radius:150,thickness:24};
const f=n=>Math.round(n*100)/100;
export function habitTrail(rate,index=0){
 const v=RIBBON_VIEW,r=v.radius-index*v.thickness,inner=r-v.thickness,mid=r-v.thickness/2;
 const known=rate!==null&&Number.isFinite(rate),at=known?Math.max(0,Math.min(100,rate))/100:0;
 // A full half turn has diametrically opposite ends; stop a hair short so the arc direction stays defined.
 const angle=Math.PI*(1-Math.min(at,.9995));
 const p=radius=>[f(v.cx+radius*Math.cos(angle)),f(v.cy-radius*Math.sin(angle))];
 const [ox,oy]=p(r),[ix,iy]=p(inner),[x,y]=p(mid);
 const arc=radius=>{const [ex,ey]=p(radius);return `M${f(v.cx-radius)} ${v.cy} A${radius} ${radius} 0 0 1 ${ex} ${ey}`;};
 // The earned end is a round cap (owner 2026-12-09 "띠 끝이 뾰족한데 둥근 아이콘에 맞게"): a half circle centred on the glyph, so
 // the band grows with a rounded nose the glyph sits on instead of a radial cut whose corners poke out beside it.
 const cap=v.thickness/2;
 return {known,rate:known?at*100:null,x,y,endX:f(Math.max(ox,ix,x+cap)),start:f(v.cx-r),thickness:v.thickness,
  track:`M${f(v.cx-mid)} ${v.cy} A${mid} ${mid} 0 0 1 ${f(v.cx+mid)} ${v.cy}`,
  surface:known&&at>0?`M${f(v.cx-r)} ${v.cy} A${r} ${r} 0 0 1 ${ox} ${oy} A${cap} ${cap} 0 0 1 ${ix} ${iy} A${inner} ${inner} 0 0 0 ${f(v.cx-inner)} ${v.cy}Z`:'',
  contours:known&&at>0?[0,6,12,18,24].map(n=>arc(r-n)):[]};
}
/** The glyph while the band is revealed left to right: on the band's middle, at the reveal front's x. */
export function habitMarkerAt(rate,index,front){
 const v=RIBBON_VIEW,mid=v.radius-index*v.thickness-v.thickness/2,end=habitTrail(rate,index);
 const x=Math.max(v.cx-mid,Math.min(end.x,front));
 return {x:f(x),y:f(v.cy-Math.sqrt(Math.max(0,mid*mid-(x-v.cx)**2)))};
}
