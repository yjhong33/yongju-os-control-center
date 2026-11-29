import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import path from 'node:path';
export const privateShells={'/':'home','/life':'life','/projects':'projects','/projects/30days':'thirty-days','/attention':'attention','/weekly':'weekly','/settings':'settings','/test-data':'test-data','/onboarding':'onboarding','/profile':'profile','/guest':'guest'};
export async function preparePrivateShells(){
 const destination='dist/client/_private_shell';await mkdir(destination,{recursive:true});
 for(const [route,name] of Object.entries(privateShells)){
  const base=route==='/'?'index':route.slice(1);
  for(const [suffix,ext] of [['html','shell'],['rsc','rsc']]){
   const bytes=await readFile(`dist/server/prerendered-routes/${base}.${suffix}`);
   const text=bytes.toString();
   // These must be data-free client boundaries. Fail instead of shipping an
   // authenticated user's records or a live secret through a build artifact.
   // UX-10: the loaders carry a language-independent marker (English UI); the Korean texts stay accepted for older builds.
   const hasDataFreeLoadingState=text.includes('data-private-shell-loading')||text.includes('화면 불러오는 중')||text.includes('저장된 내용을 불러오는 중');
   if(suffix==='html'&&!hasDataFreeLoadingState||/google:|@gmail\.com|__Host-yj_oidc_session|LOCAL ONLY|모바일 저장 확인|렌더링 CPU 표본/.test(text))throw Error('Unsafe private shell artifact');
   await writeFile(`${destination}/${name}.${ext}`, name==='guest'?text.replaceAll('/_next/static/','/guest-assets/'):bytes);
  }
 }
 if(process.env.APP_EDITION==='friends'){
 const root='dist/client/_next/static';
 for(const file of await readdir(root,{recursive:true})){if(!/\.(?:js|css|woff2?|svg|png)$/.test(file))continue;const source=path.join(root,file),target=path.join('dist/client/_guest_public',file);await mkdir(path.dirname(target),{recursive:true});const bytes=await readFile(source);await writeFile(target,/\.(?:js|css)$/.test(file)?bytes.toString().replaceAll('_next/static/','guest-assets/').replaceAll('/fonts/pretendard/','/guest-assets/fonts/pretendard/'):bytes);}
 for(const file of await readdir('public/fonts/pretendard')){if(!/\.woff2$/.test(file))continue;const target=path.join('dist/client/_guest_public/fonts/pretendard',file);await mkdir(path.dirname(target),{recursive:true});await writeFile(target,await readFile(path.join('public/fonts/pretendard',file)));}
 }
 console.log('Prepared data-free private HTML/RSC shells:',Object.keys(privateShells).length);
}
