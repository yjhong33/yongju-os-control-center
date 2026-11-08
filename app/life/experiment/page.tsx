import {redirect} from 'next/navigation';
/** Keep legacy bookmarks on the live Curlio project screen. The private Worker mirrors this redirect. */
export default async function ExperimentRedirect({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
 const input=await searchParams;const query=new URLSearchParams();
 const date=input.date;if(typeof date==='string')query.set('date',date);
 redirect('/projects/30days'+(query.size?`?${query.toString()}`:''));
}
