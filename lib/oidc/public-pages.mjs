// Public pages for the friends' build (2026-11-23): the home page, privacy policy and terms that Google's OAuth
// branding screen asks for. Served without sign-in, static text only (no data, no script). Owner build: not served.
const UPDATED = '2026-11-23';
const esc = v => String(v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

function shell(title, body) {
  return `<!doctype html><html lang="ko" data-theme="dark"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><meta name="theme-color" content="#101b20"><title>30 Days · ${esc(title)}</title><style>html{color-scheme:dark;background:#101b20;color:#f0f4f3;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Noto Sans KR',system-ui,sans-serif}body{margin:0}main{max-width:40rem;margin:0 auto;padding:2.5rem 1.25rem 4rem;line-height:1.7;word-break:keep-all}.mark{font-family:Georgia,serif;font-size:26px;color:#d9c9a6;text-decoration:none}h1{font-size:1.6rem;line-height:1.35;margin:1.5rem 0 .5rem}h2{font-size:1.1rem;margin:2rem 0 .5rem}p,li{color:#cad8d8}small{color:#9bafb4}nav{display:flex;gap:1rem;flex-wrap:wrap;margin-top:2.5rem;padding-top:1rem;border-top:1px solid #33484e}a{color:#a5d3c8}.btn{display:inline-block;margin-top:1rem;padding:12px 20px;border-radius:999px;background:#f0f4f3;color:#101b20;text-decoration:none;font-weight:600}</style><body><main><a class="mark" href="/about">30 Days</a>${body}<nav><a href="/about">소개</a><a href="/privacy">개인정보처리방침</a><a href="/terms">서비스 약관</a></nav></main></body></html>`;
}

const PAGES = {
  '/about': ['30 Days 소개', `
<h1>30 Days — 내가 변하기 위한 시간</h1>
<p>30 Days는 하루 할 일, 30일 습관, 이번 주 컨셉, 일정과 메일을 한 화면에서 정리하는 개인용 앱입니다. 초대받은 사람만 Google 계정이나 카카오계정으로 가입해 쓸 수 있으며, 각자의 기록은 서로 보이지 않습니다.</p>
<h2>할 수 있는 일</h2>
<ul><li>30일 습관 만들기: 매일 지킬 일을 정하고 체크하며, 다 지킨 날마다 스탬프를 받습니다.</li>
<li>이번 주 컨셉과 하루 회고를 남깁니다.</li>
<li>원하면 내 Google 캘린더를 이어 오늘 일정을 함께 봅니다.</li>
<li>원하면 내 Gmail을 이어 확인이 필요한 메일만 모아 봅니다(읽기 전용).</li>
<li>원하면 현재 위치(약 1km 단위)로 오늘 날씨를 봅니다.</li></ul>
<p>Google 캘린더·Gmail·위치 연결은 모두 선택이며, 언제든 끌 수 있습니다.</p>
<a class="btn" href="/auth/login">로그인</a>
<p><small>English: 30 Days is an invite-only personal planner for daily to-dos, 30-day habits, weekly themes, and an optional view of the user's own Google Calendar and Gmail (read-only).</small></p>`],

  '/privacy': ['개인정보처리방침', `
<h1>개인정보처리방침</h1>
<p><small>시행일 ${UPDATED}</small></p>
<p>30 Days(이하 "앱")는 초대받은 소수의 사용자를 위한 개인 프로젝트입니다. 앱은 서비스를 제공하는 데 필요한 정보만 저장하며, 판매하거나 광고에 쓰지 않습니다.</p>
<h2>1. 저장하는 정보</h2>
<ul><li><b>Google 로그인 정보</b>: Google 계정 식별자와 이메일 주소(본인 확인과 계정 구분용).</li>
<li><b>카카오 로그인 정보(카카오로 가입한 경우)</b>: 카카오 회원번호와 닉네임, 동의한 경우 카카오계정 이메일(본인 확인과 계정 구분용). 카카오 토큰은 저장하지 않습니다.</li>
<li><b>직접 입력한 내용</b>: 이름, 자기소개, 프로필 색, 할 일·습관과 체크 기록, 하루 회고, 이번 주 컨셉, 프로젝트.</li>
<li><b>Google 캘린더(연결한 경우)</b>: 연결 토큰(암호화하여 저장)과 화면에 보여 줄 일정 정보.</li>
<li><b>Gmail(연결한 경우, 읽기 전용)</b>: 연결 토큰(암호화하여 저장), 확인이 필요한 메일의 보낸 사람·제목·미리보기·받은 시각, 사용자가 프로젝트에 직접 연결한 메일의 정보.</li>
<li><b>날씨 위치(허용한 경우)</b>: 소수점 둘째 자리(약 1km)로 줄인 위도·경도.</li></ul>
<h2>2. 이용 목적</h2>
<p>저장한 정보는 앱 화면을 보여 주고 사용자가 요청한 기능(일정·메일 정리, 날씨 표시)을 제공하는 데만 씁니다. 다른 사용자에게 공개되지 않습니다.</p>
<h2>3. Google 사용자 데이터</h2>
<p>앱이 Google API로 받은 정보의 사용과 전송은 Google API 서비스 사용자 데이터 정책(제한적 사용 요건 포함)을 따릅니다. Google 사용자 데이터는 사용자에게 보여 주는 기능에만 쓰며, 사람이 열람하지 않고, 광고·판매·AI 모델 학습에 쓰지 않으며 제3자에게 넘기지 않습니다.</p>
<p><small>30 Days's use and transfer of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.</small></p>
<h2>4. 보관 위치와 처리 위탁</h2>
<ul><li><b>보관 위치</b>: 정보는 Cloudflare, Inc.(미국)의 서비스(Workers·D1)에 저장되며, 데이터베이스는 <b>미국 동부</b> 지역에 있습니다. 가입하고 이용하는 동안 계속 보관하며, 계정 삭제 요청 시 지체 없이 삭제합니다.</li>
<li><b>저장 암호화</b>: 데이터베이스에 저장된 모든 정보는 Cloudflare가 AES-256으로 암호화해 보관하며, 주고받는 모든 통신은 TLS로 암호화됩니다.</li>
<li><b>암호화</b>: Google 캘린더·Gmail 연결 토큰은 암호화하여 보관하므로 운영자도 이를 이용해 사용자의 Google 계정에 접근할 수 없습니다.</li>
<li><b>날씨</b>: Open-Meteo에 대략적인 위치(약 1km)만 보내 날씨를 받아 옵니다.</li></ul>
<h2>5. 운영자의 열람 제한</h2>
<p>운영자는 사용자의 기록(할 일, 습관, 회고, 메일 요약 등)을 열람하지 않습니다. 장애 대응처럼 꼭 필요한 경우에도 해당 사용자의 동의를 받은 뒤 필요한 범위에서만 확인합니다.</p>
<h2>6. 사용자의 권리</h2>
<ul><li>앱의 설정 › 내 기록 내보내기에서 내 기록을 파일로 받을 수 있습니다.</li>
<li>Google 캘린더·Gmail 연결은 앱 설정에서, 또는 <a href="https://myaccount.google.com/permissions">Google 계정 권한 페이지</a>에서 언제든 끊을 수 있습니다.</li>
<li>계정과 기록 삭제를 원하면 운영자에게 요청해 주세요. 확인 후 지체 없이 삭제합니다.</li></ul>
<h2>7. 변경</h2>
<p>이 방침이 바뀌면 이 페이지에 시행일과 함께 알립니다.</p>`],

  '/terms': ['서비스 약관', `
<h1>서비스 약관</h1>
<p><small>시행일 ${UPDATED}</small></p>
<h2>1. 서비스</h2>
<p>30 Days는 초대받은 사용자가 자신의 할 일·습관·일정을 정리하도록 돕는 무료 개인 프로젝트입니다. 초대 링크로 가입한 Google 계정만 이용할 수 있습니다.</p>
<h2>2. 이용자의 책임</h2>
<ul><li>본인의 Google 계정으로만 이용하고, 다른 사람의 계정이나 정보를 연결하지 않습니다.</li>
<li>앱을 해치거나 다른 사용자의 이용을 방해하는 행위를 하지 않습니다.</li></ul>
<h2>3. 서비스의 변경과 중단</h2>
<p>개인 프로젝트이므로 기능이 바뀌거나 서비스가 중단될 수 있습니다. 중단할 때는 미리 알리고, 내 기록 내보내기로 기록을 받을 수 있게 합니다.</p>
<h2>4. 책임의 한계</h2>
<p>앱은 있는 그대로 제공됩니다. 운영자는 고의나 중대한 과실이 없는 한 서비스 이용으로 생긴 손해에 책임지지 않습니다. 중요한 일정과 메일은 Google 캘린더·Gmail 원본에서도 확인해 주세요.</p>
<h2>5. 개인정보</h2>
<p>개인정보 처리는 <a href="/privacy">개인정보처리방침</a>을 따릅니다.</p>
<h2>6. 이용 중지</h2>
<p>약관을 어기는 경우 운영자는 해당 계정의 이용을 멈출 수 있습니다.</p>`],
};

/** The public page for this path, or null. Only for the friends' build (shared access). */
export function publicPage(pathname, method) {
  const entry = PAGES[pathname];
  if (!entry || !['GET', 'HEAD'].includes(method)) return null;
  return new Response(method === 'HEAD' ? null : shell(entry[0], entry[1]), { status: 200, headers: {
    'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  } });
}
