// Vinext beta.5 + Vite 8: link's dynamic imports can resolve to the client-entry
// chunk namespace instead of the source module namespace. Static namespace
// references let Rolldown retain the actual exports. No document reload fallback.
export function vinextNavigationCompat() {
  const imports = [['./navigation.js','__yjNavigation'],['../server/app-rsc-cache-busting.js','__yjRscUrls']];
  return {name:'yongju-vinext-navigation-namespace',enforce:'pre',transform(code,id){
    if (id.replaceAll('\\','/').endsWith('/vinext/dist/shims/navigation.js')) {
      const refresh='refresh() {\n\t\tif (isServer) return;';
      if(!code.includes(refresh)) throw Error('Vinext refresh changed; review static shell invalidation');
      return {code:code.replace(refresh,refresh+`\n        if (['/','/life','/weekly','/settings'].includes(window.location.pathname)) { window.dispatchEvent(new Event('yongju-private-refresh')); return; }`),map:null};
    }
    if (!id.replaceAll('\\','/').endsWith('/vinext/dist/shims/link.js')) return;
    let prefix='';
    for (const [path,name] of imports) {
      const old=`import("${path}")`;
      if(!code.includes(old)) throw Error('Vinext link imports changed; review compatibility transform');
      prefix+=`import * as ${name} from "${path}";\n`;
      code=code.replaceAll(old,`Promise.resolve(${name})`);
    }
    // Authenticated dynamic auto-prefetch emits a null-page shell in beta.5.
    // Do not place this incomplete response in the navigation cache. Clicks
    // still use navigateClientSide and the full RSC response, in one document.
    const defaultPrefetch='prefetch: prefetchProp, scroll';
    if (!code.includes(defaultPrefetch)) throw Error('Vinext Link defaults changed; review prefetch compatibility');
    code=code.replace(defaultPrefetch,'prefetch: prefetchProp = false, scroll');
    return {code:prefix+code,map:null};
  }};
}
