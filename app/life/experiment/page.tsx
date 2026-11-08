import {redirect} from 'next/navigation';
/** Keep legacy bookmarks on the live Curlio project screen. The private Worker mirrors this redirect. */
export default async function ExperimentRedirect({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 const input=await searchParams;const query=new URLSearchParams({view:'experiment'});
 for(const [key,target]of [['tab','pt'],['date','date']]as const){const value=input[key];if(typeof value==='string')query.set(target,value);}
 redirect('/projects?'+query.toString());
}
