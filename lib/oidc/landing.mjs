// Data-free first contact. Existing Google/Kakao and guest entry contracts are unchanged.
// Look (2026-12-08, owner: "TOSS 앱을 참고해줘"): solid ground, bold left-aligned headline, the 기록·분석·개선·강화 loop as the one picture, 56px actions.
import {ORBIT_MARK} from '../ui/orbit-onboarding.mjs';
const esc = v => String(v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const G = '<svg class="g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const K = '<svg class="k" viewBox="0 0 24 24" aria-hidden="true"><path fill="#000" d="M12 3C6.48 3 2 6.48 2 10.78c0 2.78 1.86 5.22 4.66 6.6l-.95 3.48c-.08.3.26.54.52.37l4.13-2.73c.54.07 1.09.11 1.64.11 5.52 0 10-3.48 10-7.83S17.52 3 12 3z"/></svg>';


const CSS=`
@font-face{font-family:"Instrument Serif";src:url(/fonts/instrument-serif/latin-400-normal.woff2) format("woff2");font-weight:400;font-style:normal;font-display:swap}
:root{color-scheme:dark;--bg:#101b20;--surface:#19262c;--surface2:#22323a;--ink:#f2f5f5;--ink2:#a3b3b7;--ink3:#73868b;--mint:#a5d3c8;--blue:#98bed3;--sand:#d9c9a6;--lilac:#c5b9d5}*{box-sizing:border-box}
html{background:var(--bg)}body{margin:0;min-height:100svh;background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:clip}
main{max-width:440px;min-height:100svh;margin:auto;padding:max(12px,env(safe-area-inset-top)) 24px max(16px,calc(env(safe-area-inset-bottom) + 8px));display:flex;flex-direction:column}
.wordmark{display:flex;gap:8px;align-items:center;min-height:52px;font-size:15px;font-weight:600;line-height:20px}.orbit-mark{width:22px;height:22px;color:var(--ink)}
.hero{flex:1;display:flex;flex-direction:column;padding:20px 0 16px}
h1{margin:0;font-size:28px;line-height:38px;font-weight:700;letter-spacing:-.025em;word-break:keep-all}
.motto{margin:10px 0 0;font-size:16px;line-height:24px;color:var(--ink2);word-break:keep-all}
.loop{flex:1;display:grid;place-items:center;min-height:240px;padding:20px 0}.loop svg{width:min(232px,62vw);height:auto;overflow:visible}
.arc{fill:none;stroke-width:3;stroke-linecap:round}.a1{stroke:var(--mint)}.a2{stroke:var(--blue)}.a3{stroke:var(--sand)}.a4{stroke:var(--lilac)}
.lab{font-size:12px;font-weight:600;fill:var(--ink2)}
.num{fill:var(--ink);font-family:"Instrument Serif",Georgia,serif;font-size:56px}.days{fill:var(--ink3);font-size:9.5px;letter-spacing:2.6px}
.orbit{transform-origin:104px 104px;animation:spin 12s linear infinite}.halo{opacity:.6}
.actions{display:flex;flex-direction:column;gap:10px;flex-shrink:0}a{text-underline-offset:3px}
.google,.guest,.kakao{display:flex;align-items:center;justify-content:center;gap:9px;min-height:56px;padding:14px 18px;border-radius:16px;text-decoration:none;font-size:17px;font-weight:600;line-height:24px;transition:transform .12s,filter .12s}
.google{background:#fff;color:#10282a}.guest{background:var(--surface2);color:var(--ink)}.kakao{background:#FEE500;color:#191919}
.google:active,.guest:active,.kakao:active{transform:scale(.98);filter:brightness(.94)}a:focus-visible{outline:2px solid var(--mint);outline-offset:3px}.g,.k{width:18px;height:18px;flex-shrink:0}
.storage{margin:2px 0 0;text-align:center;font-size:13px;line-height:18px;color:var(--ink3)}.legal{margin:0;text-align:center;font-size:12px;line-height:17px;color:var(--ink3)}.legal a{color:var(--ink2);display:inline-flex;align-items:center;min-height:44px}
@keyframes spin{to{transform:rotate(360deg)}}
@media(max-height:740px){.hero{padding-top:12px}.loop{min-height:190px}.loop svg{width:min(190px,52vw)}}
html[data-text=large] h1{font-size:30px;line-height:40px}html[data-text=large] .motto{font-size:17px;line-height:26px}html[data-text=large] :is(.google,.guest,.kakao){font-size:18px}html[data-text=large] .storage{font-size:14px}
html[data-motion=reduce] *,html[data-motion=reduce] ::before,html[data-motion=reduce] ::after{animation:none!important;transition:none!important}
@media(prefers-reduced-motion:reduce){*,::before,::after{animation:none!important;transition:none!important}}
`;

/** returnTo has already passed safeReturnTo; escape its encoded form again for HTML. */
export function landingPage({returnTo,kakao=false,guestEnabled=false}){
 const href='/auth/login?returnTo='+encodeURIComponent(returnTo),kakaoHref='/auth/kakao/login?returnTo='+encodeURIComponent(returnTo);
 return `<!doctype html><html lang="ko" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,maximum-scale=1,user-scalable=no"><meta name="theme-color" content="#101b20"><meta name="color-scheme" content="dark"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/app-icon-maskable-192.png?v=gauge-20261204"><meta name="apple-mobile-web-app-title" content="30 Days"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><title>30 Days · 습관 기록</title><style>${CSS}</style></head><body class="${guestEnabled?'guest-welcome':''}"><main><div class="wordmark">${ORBIT_MARK}<span>30 Days</span></div><div class="hero"><h1>매번 같은 목표,<br>이제는 다른 흐름으로.</h1><p class="motto">실천을 기록하고 패턴을 분석해<br>나에게 맞는 방법으로 개선하고 이어가세요.</p><div class="loop" role="img" aria-label="기록, 분석, 개선, 강화로 이어지는 실천의 순환"><svg viewBox="0 0 208 208" aria-hidden="true"><circle cx="104" cy="104" r="78" fill="none" stroke="#22323a" stroke-width="3"/><path class="arc a1" pathLength="1" d="M104 26a78 78 0 0 1 77.24 67.14"/><path class="arc a2" pathLength="1" d="M182 104a78 78 0 0 1-67.14 77.24"/><path class="arc a3" pathLength="1" d="M104 182a78 78 0 0 1-77.24-67.14"/><path class="arc a4" pathLength="1" d="M26 104a78 78 0 0 1 67.14-77.24"/><g class="orbit"><circle cx="104" cy="26" r="10.5" fill="rgb(240 244 243/.2)" class="halo"/><circle cx="104" cy="26" r="4.6" fill="#f0f4f3"/></g><text class="lab l1" x="170" y="40" text-anchor="middle">기록</text><text class="lab l2" x="170" y="178" text-anchor="middle">분석</text><text class="lab l3" x="38" y="178" text-anchor="middle">개선</text><text class="lab l4" x="38" y="40" text-anchor="middle">강화</text><text class="num" x="104" y="113" text-anchor="middle">30</text><text class="days" x="104" y="132" text-anchor="middle">DAYS</text></svg></div></div><div class="actions"><a class="google" href="${esc(href)}">${G}${guestEnabled?'Google로 로그인하기':'Google로 계속하기'}</a>${guestEnabled?'<a class="guest" href="/guest">로그인 없이 시작하기</a><p class="storage">기록은 이 기기에 저장돼요.</p>':''}${kakao?`<a class="kakao" href="${esc(kakaoHref)}">${K}카카오로 계속하기</a>`:''}<p class="legal">계속하면 <a href="/terms">이용약관</a>과 <a href="/privacy">개인정보처리방침</a>에 동의하게 돼요</p></div></main>${guestEnabled?'<script src="/guest-entry.js" defer></script>':''}</body></html>`;
}
