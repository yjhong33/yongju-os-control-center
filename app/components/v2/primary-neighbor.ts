/** Follow rendered primary navigation, including account preferences that hide a tab. */
export function primaryNeighbor(hrefs:string[],index:number,dir:1|-1,root:Document|Element=document) {
 const nodes=[...root.querySelectorAll<HTMLElement>('.v2-tabs .v2-tab[href],.v2-sidebar .v2-nav[data-nav][href]')];
 const visible=new Set(nodes.filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0;}).map(el=>el.getAttribute('href')));
 for(let i=index+dir;i>=0&&i<hrefs.length;i+=dir)if(!visible.size||visible.has(hrefs[i]))return hrefs[i];
 return undefined;
}
