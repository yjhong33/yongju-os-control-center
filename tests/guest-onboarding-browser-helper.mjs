export async function skipDeviceSetup(p){
 await p.locator('[data-guest-mode], .cf-root').first().waitFor({timeout:30000});
 for(let n=0;n<7&&await p.locator('.cf-root').count();n++){
  const step=await p.locator('.cf-root').getAttribute('data-onboarding-step');
  if(step==='ready'){await p.getByRole('button',{name:'첫 하루 시작하기',exact:true}).click();break;}
  if(step==='intro')await p.getByRole('button',{name:'좋아요, 해볼게요',exact:true}).click();
  else await p.getByRole('button',{name:'건너뛰기',exact:true}).click();
  await p.waitForFunction(old=>document.querySelector('.cf-root')?.getAttribute('data-onboarding-step')!==old,step);
 }
 await p.locator('[data-guest-mode]').waitFor();
}
