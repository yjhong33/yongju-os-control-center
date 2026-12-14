/* Data-free introduction. Native scroll-snap also works before this script and without JS. */
(()=>{
 let prefs={};try{prefs=JSON.parse(localStorage.getItem('yj-prefs')||'{}');}catch{}
 const english=prefs.english===true;
 if(prefs.reduceMotion===true)document.documentElement.dataset.motion='reduce';
 if(prefs.textSize==='large')document.documentElement.dataset.text='large';
 if(english){document.documentElement.lang='en';for(const el of document.querySelectorAll('[data-en]')){const lines=el.dataset.en.split('<br>');el.replaceChildren(...lines.flatMap((line,i)=>i?[document.createElement('br'),document.createTextNode(line)]:[document.createTextNode(line)]));}document.querySelector('.intro-track').setAttribute('aria-label','App introduction');for(const nav of document.querySelectorAll('.intro-dots'))nav.setAttribute('aria-label','Introduction pages');document.querySelector('.intro-chart').src='/onboarding/intro-pattern-en.png';document.querySelector('.intro-chart').alt='Actual daily completion chart with example records';}
 const track=document.querySelector('.intro-track'),slides=[...document.querySelectorAll('.intro-slide')],status=document.querySelector('.intro-status');if(!track)return;
 const reduced=()=>prefs.reduceMotion===true||matchMedia('(prefers-reduced-motion: reduce)').matches;
 let current=0,frame=0;
 const mark=()=>{try{sessionStorage.setItem('culio-intro-seen','1');}catch{}};
 const active=()=>{const next=Math.max(0,Math.min(3,Math.round(track.scrollLeft/track.clientWidth)));current=next;for(const [i,slide]of slides.entries()){slide.inert=i!==next;slide.setAttribute('aria-hidden',String(i!==next));}status.textContent=next<3?`${next+1} / 3`:(english?'Get started':'시작하기');if(next===3)mark();};
 const go=i=>{track.scrollTo({left:track.clientWidth*i,behavior:reduced()?'instant':'smooth'});};
 document.addEventListener('click',e=>{const link=e.target.closest('[data-go]');if(!link)return;e.preventDefault();const i=Number(link.dataset.go);if(i===3)mark();go(i);});
 track.addEventListener('scroll',()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(active);},{passive:true});
 track.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();go(Math.max(0,Math.min(3,current+(e.key==='ArrowRight'?1:-1))));});
 track.addEventListener('scrollend',()=>{active();if(document.activeElement?.closest('.intro-slide[aria-hidden="true"]'))slides[current].querySelector('h1,h2')?.focus({preventScroll:true});});
 window.addEventListener('resize',()=>{track.scrollTo({left:track.clientWidth*current,behavior:'instant'});});
 for(const link of document.querySelectorAll('.actions a'))link.addEventListener('click',()=>{if(link.matches('.google,.guest,.kakao'))mark();});
 active();
})();
