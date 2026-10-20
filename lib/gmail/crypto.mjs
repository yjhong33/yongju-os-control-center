import { fail } from "../notion/persistence-core.mjs";
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=value=>Buffer.from(value).toString("base64url");
function keyBytes(key){if(typeof key!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(key))fail("gmail_not_configured");const bytes=Buffer.from(key,"base64url");if(bytes.length!==32)fail("gmail_not_configured");return bytes;}
export async function sealGmail(value,key,owner){const raw=keyBytes(key),k=await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt"]),iv=crypto.getRandomValues(new Uint8Array(12)),cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(owner)},k,enc.encode(value));return b64(iv)+"."+b64(new Uint8Array(cipher));}
export async function unsealGmail(value,key,owner){try{const [iv,cipher]=value.split("."),k=await crypto.subtle.importKey("raw",keyBytes(key),"AES-GCM",false,["decrypt"]);return dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:Buffer.from(iv,"base64url"),additionalData:enc.encode(owner)},k,Buffer.from(cipher,"base64url")));}catch{fail("gmail_not_configured");}}
export async function gmailChallenge(value){return b64(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(value))));}
