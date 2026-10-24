import {generateKeyPair,exportJWK,SignJWT,base64url} from 'jose';
import {createHash,randomBytes} from 'node:crypto';
const fixtureKeys=generateKeyPair('RS256',{extractable:true});
export async function oidcFixture(){
 const {privateKey,publicKey}=await fixtureKeys,jwk={...await exportJWK(publicKey),kid:'synthetic-oidc',use:'sig',alg:'RS256'},issued=new Map();let tokenCalls=0;
 const env={PUBLIC_ORIGIN:'https://trial.example.test',GOOGLE_OIDC_CLIENT_ID:'fixture.apps.googleusercontent.com',GOOGLE_OIDC_CLIENT_SECRET:'synthetic-client-secret-not-real',OIDC_SESSION_KEY:base64url.encode(randomBytes(32)),OIDC_OWNER_EMAIL:'owner@gmail.com'};
 async function issue(authorize,{claims={},mode='ok',key=privateKey}={}){const u=new URL(authorize),code=randomBytes(12).toString('hex');issued.set(code,{nonce:u.searchParams.get('nonce'),challenge:u.searchParams.get('code_challenge'),claims,mode,key});return env.PUBLIC_ORIGIN+'/auth/google/callback?'+new URLSearchParams({state:u.searchParams.get('state'),code});}
 const fetchImpl=async(url,opts={})=>{
  const target=String(url);if(target==='https://www.googleapis.com/oauth2/v3/certs')return Response.json({keys:[jwk]});
  if(target!=='https://oauth2.googleapis.com/token')throw Error('unexpected fixture external URL');
  tokenCalls++;const body=new URLSearchParams(opts.body);const data=issued.get(body.get('code'));issued.delete(body.get('code'));
  if(data?.mode==='pkce_failure')data.challenge='invalid';
  if(!data||createHash('sha256').update(body.get('code_verifier')??'').digest('base64url')!==data.challenge||body.get('client_id')!==env.GOOGLE_OIDC_CLIENT_ID||body.get('client_secret')!==env.GOOGLE_OIDC_CLIENT_SECRET||body.get('redirect_uri')!==env.PUBLIC_ORIGIN+'/auth/google/callback')return Response.json({error:'invalid_grant'},{status:400});
  // Miniflare can freeze the request clock before this outbound fixture signs.
  // Backdate only synthetic baseline tokens; explicit future-iat tests still override it.
  const t=Math.floor(Date.now()/1000)-5,claims={iss:'https://accounts.google.com',aud:env.GOOGLE_OIDC_CLIENT_ID,sub:'synthetic-google-owner',email:env.OIDC_OWNER_EMAIL,email_verified:true,nonce:data.nonce,iat:t,exp:t+3600,...data.claims};
  let id=await new SignJWT(claims).setProtectedHeader({alg:'RS256',kid:jwk.kid}).sign(data.key);if(data.mode==='tamper')id=id.slice(0,-12)+'AAAAAAAAAAAA';
  return Response.json({access_token:'synthetic-access-token-discarded',token_type:'Bearer',expires_in:3600,id_token:id,scope:data.mode==='calendar_scope'?'openid email https://www.googleapis.com/auth/calendar.events.owned':'openid email'});
 };
 return {env,issue,fetchImpl,jwk,tokenCalls:()=>tokenCalls};
}
export function responseCookies(r){return r.headers.getSetCookie().map(c=>c.split(';')[0]).filter(c=>!c.endsWith('=')).join('; ');}
