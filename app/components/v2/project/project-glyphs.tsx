import { forwardRef } from 'react';
import type { LucideProps } from 'lucide-react';

/** Original quiet line marks. Existing preset keys remain stable in saved records. */
const glyph = (name:string, paths:string[]) => {
 const Mark = forwardRef<SVGSVGElement,LucideProps>(({size=24,strokeWidth=1.35,...props},ref)=><svg ref={ref} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" data-project-glyph={name} {...props}>{paths.map((d,i)=><path key={i} d={d}/>)}</svg>);
 Mark.displayName=`ProjectGlyph(${name})`;
 return Mark;
};
export const ProjectGlyphs = {
 folder:glyph('folder',['M5 17.5c.8-6.9 3.1-10.8 7-11.6 3.7.9 6 4.8 7 11.6','M8 15.8c1.7-1.4 3.1-2 4-2s2.3.6 4 2']),
 briefcase:glyph('briefcase',['M5.5 17.7V11a6.5 6.5 0 0 1 13 0v6.7','M9.5 17.7v-6.4a2.5 2.5 0 0 1 5 0v6.4','M4.5 18.6h15']),
 book:glyph('book',['M5.5 7c3 0 5 1.3 6.5 4.1C13.5 8.3 15.5 7 18.5 7','M5.5 11.6c3 0 5 1.3 6.5 4.1 1.5-2.8 3.5-4.1 6.5-4.1','M12 11.1v8']),
 flask:glyph('flask',['M12 4.5c-1.1 4.7-6.2 7.6-6.2 11.3a6.2 6.2 0 0 0 12.4 0c0-3.7-5.1-6.6-6.2-11.3','M9 16.2c.5 1.2 1.5 1.9 3 2']),
 target:glyph('target',['M18.2 7.5A7.4 7.4 0 1 0 19 15','M15.8 10a4.1 4.1 0 1 0-.8 5.5','M11 12.9c1.8-3.4 4-5.9 7.4-7.5']),
 sprout:glyph('sprout',['M11.6 19.5c.5-4.7.7-7.8 2.5-11','M12.3 14.2C7.7 14.5 5.5 12 5.4 8.7c4.7-.6 7.5 1.2 6.9 5.5','M13.5 10.4c.2-3.7 2-5.7 5.3-5.9.2 3.6-1.5 5.8-5.3 5.9']),
 heart:glyph('heart',['M5 14.5c1.9 0 2.1-6.1 4.3-6.1 2.4 0 2.5 9 5 9 2.1 0 2.8-6.6 4.7-6.6','M6.5 19c3.1 1.9 7.7 2.1 11 .2']),
 dumbbell:glyph('dumbbell',['M5.2 15.3c2.3-3.2 4.5-4.9 6.8-4.9s4.5 1.7 6.8 4.9','M7.4 18.2c1.4-2.2 3-3.3 4.6-3.3s3.2 1.1 4.6 3.3','M10.3 6.4h3.4']),
 lightbulb:glyph('lightbulb',['M12 5.3v3.2M12 15.5v3.2M5.3 12h3.2M15.5 12h3.2','M7.2 7.2l2.2 2.2M14.6 14.6l2.2 2.2','M16.8 7.2l-2.2 2.2M9.4 14.6l-2.2 2.2']),
 plane:glyph('plane',['M5.3 17.8c3.8-6.4 8.2-10 13.4-11.6','M8 17.8c3.7-2.2 7.2-2.9 10.7-2.1','M5.3 20h13.4']),
};
