export const ACCOUNT_URL='https://curlio.yongju5138.workers.dev/';
export const REMINDER_ID=30001;
export function externalURL(raw){
 try {const u=new URL(raw);return u.origin===new URL(ACCOUNT_URL).origin&&!u.username&&!u.password&&['/','/privacy','/terms'].includes(u.pathname)&&!u.search&&!u.hash?u.href:null;}catch{return null;}
}
export function reminderTime(raw){
 if(typeof raw!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(raw))throw Error('invalid_time');
 const [hour,minute]=raw.split(':').map(Number);return {hour,minute};
}
export function exportName(raw){if(!/^culio-\d{4}-\d{2}-\d{2}\.json$/.test(raw))throw Error('invalid_filename');return raw;}
// Custom WebView schemes can have an opaque URL.origin. Compare scheme and host,
// never two 'null' origins that might belong to unrelated custom-scheme URLs.
export function sameAppOrigin(raw,base){
 try{const u=new URL(raw,base),app=new URL(base);return u.protocol===app.protocol&&u.host===app.host&&!u.username&&!u.password;}catch{return false;}
}
