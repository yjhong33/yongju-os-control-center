/** Display-only account selection. Stored source references and provider IDs never change. */
export function gmailOriginalUrl(id,account){const u=new URL('https://mail.google.com/mail/');if(account)u.searchParams.set('authuser',account);u.hash='all/'+encodeURIComponent(id);return u.href;}
export function gmailAccountLink(raw,account){
 if(typeof account!=='string'||!account.includes('@')||account.length>254)return raw;
 try{const u=new URL(raw);if(u.protocol!=='https:'||u.hostname!=='mail.google.com'||u.username||u.password||u.port||!/^\/mail(?:\/u\/\d+)?\/?$/.test(u.pathname))return raw;u.pathname='/mail/';u.searchParams.set('authuser',account);return u.href;}catch{return raw;}
}
