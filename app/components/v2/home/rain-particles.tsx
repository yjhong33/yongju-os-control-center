import type {CSSProperties} from 'react';

// Stable random channels avoid hydration changes and timers; different periods keep the shower unsynchronised.
const random=(index:number,salt:number)=>{
 let n=(Math.imul(index+1,0x45d9f3b)^salt)>>>0;
 n=Math.imul(n^(n>>>16),0x45d9f3b)>>>0;
 return ((n^(n>>>16))>>>0)/4294967296;
};
const drops=Array.from({length:54},(_,i)=>{
 const far=i%3===0;
 return {far,storm:i>=40,style:{
  '--rain-x':`${(random(i,17)*108-4).toFixed(2)}%`,
  '--rain-length':`${((far?8:14)+random(i,271)*(far?12:21)).toFixed(1)}px`,
  '--rain-width':`${(far?.6:.9+random(i,821)*.5).toFixed(2)}px`,
  '--rain-speed':`${((far?1.15:.68)+random(i,37)*.65).toFixed(3)}s`,
  '--rain-delay':`${(-random(i,91)*4).toFixed(3)}s`,
  '--rain-wind':`${(12+random(i,153)*58).toFixed(1)}px`,
  '--rain-sway':`${(random(i,463)*12-6).toFixed(1)}px`,
  '--rain-angle':`${(-3-random(i,731)*8).toFixed(1)}deg`,
  '--rain-alpha':(far?.13+random(i,191)*.16:.25+random(i,191)*.32).toFixed(2),
 } as CSSProperties};
});
export default function RainParticles(){
 return <span className="hh-rain hh-rain-particles" aria-hidden="true">{drops.map((drop,i)=><i key={i} style={drop.style} data-depth={drop.far?'far':'near'} data-storm-only={drop.storm||undefined}/>)}</span>;
}
