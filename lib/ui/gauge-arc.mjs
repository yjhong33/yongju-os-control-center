/** One circular gauge shared by Home and the habit index: a 200° arc, between the old wide dome and a tight dial. */
export const HOME_ARC = {cx:160, cy:118, r:115, from:190, sweep:200};
const at=(arc,deg)=>{const a=deg*Math.PI/180;return [+(arc.cx+arc.r*Math.cos(a)).toFixed(2),+(arc.cy-arc.r*Math.sin(a)).toFixed(2)];};
const [sx,sy]=at(HOME_ARC,HOME_ARC.from),[ex,ey]=at(HOME_ARC,HOME_ARC.from-HOME_ARC.sweep);
export const HOME_ARC_ENDS = {start:[sx,sy], end:[ex,ey]};
export const HOME_ARC_PATH = `M${sx} ${sy}A${HOME_ARC.r} ${HOME_ARC.r} 0 ${HOME_ARC.sweep>180?1:0} 1 ${ex} ${ey}`;
/** Positions at value% of the arc length; on a circle that is linear in angle, matching SVG pathLength percentages. */
export function gaugeTicks(arc=HOME_ARC, values=[20,40,60,80]) {
 return values.map(value=>{const [x,y]=at(arc,arc.from-arc.sweep*value/100);return {value,x,y};});
}
