import {readFile, writeFile} from 'node:fs/promises';
const read=name=>readFile(new URL('../src/'+name,import.meta.url),'utf8');
const [page,chiptune,audio,cover,coverClient,ui]=await Promise.all(['page.html','chiptune.mjs','audio.mjs','cover.mjs','cover-client.mjs','ui.js'].map(read));
const js=[chiptune,audio,cover,coverClient,ui].map(text=>text.replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'')).join('\n');
await writeFile(new URL('../index.html',import.meta.url),page.replace('/*__BUNDLE__*/',()=>js));
