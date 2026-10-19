import { webcrypto } from 'node:crypto';
export async function accessFixture() {
  const pair = await webcrypto.subtle.generateKey({ name:'RSASSA-PKCS1-v1_5', modulusLength:2048, publicExponent:new Uint8Array([1,0,1]), hash:'SHA-256' },true,['sign','verify']);
  const jwk = { ...await webcrypto.subtle.exportKey('jwk',pair.publicKey), kid:'fixture', alg:'RS256', use:'sig' };
  const env = {ACCESS_TEAM_DOMAIN:'https://fixture.cloudflareaccess.com',ACCESS_AUD:'a'.repeat(64),ACCESS_OWNER_EMAIL:'owner@example.test',PUBLIC_ORIGIN:'https://trial.example.test'};
  const token = async (changes={}, header={}) => {
    const t=Math.floor(Date.now()/1000),enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
    const h=enc({alg:'RS256',kid:'fixture',typ:'JWT',...header}),p=enc({iss:env.ACCESS_TEAM_DOMAIN,aud:[env.ACCESS_AUD],sub:'synthetic-owner',email:env.ACCESS_OWNER_EMAIL,type:'app',iat:t-5,exp:t+3600,...changes});
    const sig=await webcrypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,Buffer.from(h+'.'+p));return h+'.'+p+'.'+Buffer.from(sig).toString('base64url');
  };
  return {env,jwk,token,crypto:webcrypto};
}
