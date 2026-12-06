import {readFile, writeFile} from 'node:fs/promises';
const read=name=>readFile(new URL('../src/'+name,import.meta.url),'utf8');
const [page,chiptune,audio,ui]=await Promise.all(['page.html','chiptune.mjs','audio.mjs','ui.js'].map(read));
const js=[chiptune,audio,ui].map(text=>text.replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'')).join('\n');
await writeFile(new URL('../index.html',import.meta.url),page.replace('/*__BUNDLE__*/',()=>js));
