import { mkdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build, version } from 'esbuild';
import { coverAssets, coverWorkerFile } from './cover-assets.mjs';

if(version!=='0.27.0')throw new Error('Use esbuild 0.27.0 para gerar o Worker.');
const assets=await coverAssets();
await Promise.all([...assets].filter(([route])=>route!=='/cover-worker.js').map(([,asset])=>access(asset.file)));
await mkdir(new URL('../.cover/',import.meta.url),{recursive:true});
const result=await build({
  entryPoints:[fileURLToPath(new URL('../src/cover-worker.mjs',import.meta.url))],
  outfile:fileURLToPath(coverWorkerFile),
  bundle:true,
  platform:'browser',
  format:'iife',
  target:['es2020'],
  minify:true,
  legalComments:'inline',
  sourcemap:false,
  metafile:true,
  define:{'process.env.NODE_ENV':'"production"'}
});
for(const output of Object.values(result.metafile.outputs)){
  if(output.imports.length)throw new Error('O Worker precisa estar inteiramente empacotado, sem imports externos.');
}
console.log('Worker do Cover beta gerado localmente em .cover/worker.js.');
