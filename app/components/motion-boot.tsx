// 첫 페인트 전에 실행되는 모션 부트 스크립트와 앱 시작 애니메이션.
// - 홈 화면(standalone)으로 처음 열 때만 시작 애니메이션을 띄운다(세션당 1회, ?splash=1로 미리보기).
// - .motion-reveal 요소가 화면에 들어오면 data-revealed를 붙여 진입 모션을 재생한다.
//   React가 관리하지 않는 data 속성만 바꾸므로 hydration과 충돌하지 않는다.
const BOOT_SCRIPT = `(function(){var d=document.documentElement;try{var reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;var standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;var force=/[?&]splash=1/.test(location.search);if(force||(standalone&&!reduce&&!sessionStorage.getItem("yj-splash"))){sessionStorage.setItem("yj-splash","1");d.classList.add("splash-on");setTimeout(function(){d.classList.remove("splash-on")},2000)}}catch(e){}if(!("IntersectionObserver" in window))return;d.classList.add("motion-ready");var io=new IntersectionObserver(function(entries){var n=0;entries.forEach(function(e){if(!e.isIntersecting)return;e.target.style.setProperty("--reveal-delay",Math.min(n++,6)*60+"ms");e.target.setAttribute("data-revealed","");io.unobserve(e.target)})},{rootMargin:"0px 0px -6% 0px",threshold:0.06});function scan(){var els=document.querySelectorAll(".motion-reveal:not([data-reveal-bound])");for(var i=0;i<els.length;i++){els[i].setAttribute("data-reveal-bound","");io.observe(els[i])}}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",scan);else scan();new MutationObserver(scan).observe(d,{childList:true,subtree:true})})();`;

export function MotionBootScript() {
  return <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />;
}

export function AppSplash() {
  return (
    <div className="app-splash" aria-hidden="true">
      <div className="flex flex-col items-center gap-5">
        <svg viewBox="0 0 64 64">
          <circle className="splash-ring" cx="32" cy="32" r="22" fill="none" stroke="#22d3ee" strokeWidth="1.2" />
          <path className="splash-y" d="M16 17h10l6 11 6-11h10L37 37v11H27V37L16 17Z" fill="#22d3ee" stroke="#22d3ee" strokeWidth="1.4" strokeLinejoin="round" />
          <circle className="splash-dot" cx="48" cy="16" r="5" fill="#fbbf24" />
        </svg>
        <p className="splash-word text-xs font-semibold tracking-[.32em] text-cyan-200/80">YONGJU OS</p>
      </div>
    </div>
  );
}
