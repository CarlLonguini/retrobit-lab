import { readFile } from 'node:fs/promises';

export const coverWorkerFile=new URL('../.cover/worker.js',import.meta.url);
const packageRoot=new URL('../node_modules/@spotify/basic-pitch/',import.meta.url);
const modelFile=new URL('model/model.json',packageRoot);

// Only package-owned, manifest-listed files become HTTP resources.
export async function coverAssets(){
  const pkg=JSON.parse(await readFile(new URL('package.json',packageRoot),'utf8'));
  if(pkg.version!=='1.0.1')throw new Error('Instale @spotify/basic-pitch 1.0.1.');
  const model=JSON.parse(await readFile(modelFile,'utf8'));
  if(!Array.isArray(model.weightsManifest)||!model.weightsManifest.length)throw new Error('Manifesto do modelo ausente.');
  const assets=new Map([
    ['/cover-worker.js',{file:coverWorkerFile,type:'application/javascript; charset=utf-8'}],
    ['/cover-model/model.json',{file:modelFile,type:'application/json; charset=utf-8'}]
  ]);
  for(const group of model.weightsManifest){
    if(!Array.isArray(group.paths)||!group.paths.length)throw new Error('Shards do modelo ausentes.');
    for(const shard of group.paths){
      if(typeof shard!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._-]*\.bin$/.test(shard))throw new Error('Caminho de shard não permitido.');
      assets.set('/cover-model/'+shard,{file:new URL(shard,modelFile),type:'application/octet-stream'});
    }
  }
  return assets;
}
