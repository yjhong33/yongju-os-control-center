// Compile the existing vector app icon for Xcode; no new artwork or network assets.
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const sharp=createRequire(path.join(root,'native/package.json'))('sharp');
const assets=path.join(root,'native/ios/App/App/Assets.xcassets');
const svg=(await readFile(path.join(root,'public/favicon.svg'),'utf8')).replace('rx="230"','rx="0"');
await sharp(Buffer.from(svg)).resize(1024,1024).flatten({background:'#101b20'}).removeAlpha().png().toFile(path.join(assets,'AppIcon.appiconset/AppIcon-512@2x.png'));
const splash=await sharp({create:{width:2732,height:2732,channels:3,background:'#101b20'}}).png().toBuffer();
for(const name of ['splash-2732x2732.png','splash-2732x2732-1.png','splash-2732x2732-2.png'])await writeFile(path.join(assets,'Splash.imageset',name),splash);
console.log('Compiled existing icon and dark launch background');
