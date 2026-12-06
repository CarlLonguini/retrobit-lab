import {readFile, writeFile} from 'node:fs/promises';
const read=name=>readFile(new URL('../src/'+name,import.meta.url),'utf8');
const [page,audio,ui]=await Promise.all(['page.html','audio.mjs','ui.js'].map(read));
const js=audio.replace(/^export /gm,'')+'\n'+ui;
await writeFile(new URL('../index.html',import.meta.url),page.replace('/*__BUNDLE__*/',()=>js));
