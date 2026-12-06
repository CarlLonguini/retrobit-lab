import { COVER_MAX_SECONDS } from './cover.mjs';

let coverActiveJob=null;
export function coverUnavailableReason(){
  if(window.location?.protocol==='file:')return 'Cover 8-bit beta precisa do servidor local. Instale as dependências do projeto e rode npm start; abra http://127.0.0.1:8080. Os outros estilos continuam funcionando neste arquivo.';
  if(typeof window.Worker!=='function')return 'Este navegador não oferece Web Workers para o Cover beta. Os outros estilos continuam disponíveis.';
  return '';
}
export function cancelCoverWorker(){coverActiveJob?.cancel();}
export function runCoverWorker(source,percussion,onProgress){
  const reason=coverUnavailableReason();
  if(reason)return Promise.reject(new Error(reason));
  cancelCoverWorker();
  const sampleRate=source.rate,channels=source.channels;
  if(!Number.isInteger(sampleRate)||sampleRate<1000||sampleRate>384000||!channels.length||channels.length>2||channels.some(c=>c.length!==channels[0].length))
    return Promise.reject(new Error('Áudio inválido para o Cover beta.'));
  const length=Math.min(channels[0].length,Math.floor(sampleRate*COVER_MAX_SECONDS));
  if(!length)return Promise.reject(new Error('O áudio está vazio.'));
  // Transfer only a copy; the original player and other modes retain their PCM.
  const mono=new Float32Array(length);
  for(let i=0;i<length;i++){
    const value=channels.length===1?channels[0][i]:(channels[0][i]+channels[1][i])*.5;
    if(!Number.isFinite(value))return Promise.reject(new Error('O áudio contém amostras inválidas.'));
    mono[i]=value;
  }
  return new Promise((resolve,reject)=>{
    let worker,timer,done=false;
    const finish=(error,value)=>{
      if(done)return;done=true;
      if(timer!==undefined)window.clearTimeout(timer);
      if(worker){worker.onmessage=null;worker.onerror=null;worker.onmessageerror=null;worker.terminate();}
      if(coverActiveJob?.worker===worker)coverActiveJob=null;
      if(error)reject(error);else resolve(value);
    };
    try{
      worker=new window.Worker('/cover-worker.js');
      coverActiveJob={worker,cancel:()=>finish(new Error('Cover beta cancelado.'))};
      timer=window.setTimeout(()=>finish(new Error('O Cover beta excedeu 3 minutos. Tente um trecho mais curto e confira se iniciou o projeto com npm start. A prévia anterior foi mantida.')),180000);
      worker.onerror=event=>{
        event.preventDefault?.();
        finish(new Error('Não consegui carregar o Worker do Cover beta. Rode npm start para gerar o Worker e servir o modelo local.'));
      };
      worker.onmessageerror=()=>finish(new Error('Não consegui receber o resultado do Cover beta. Tente novamente com um trecho menor.'));
      worker.onmessage=event=>{
        if(done)return;
        const data=event.data;
        if(data?.type==='progress'){
          onProgress?.(data.phase,Number.isFinite(data.progress)?Math.max(0,Math.min(1,data.progress)):0);
        }else if(data?.type==='error'){
          finish(new Error(data.message||'Não consegui transcrever o Cover beta.'));
        }else if(data?.type==='result'){
          if(!Array.isArray(data.notes)||!Array.isArray(data.transients))return finish(new Error('O modelo retornou um resultado inválido.'));
          finish(null,{notes:data.notes,transients:data.transients,duration:length/sampleRate});
        }
      };
      worker.postMessage({type:'transcribe',pcm:mono,sampleRate,percussion:percussion===true},[mono.buffer]);
    }catch{
      finish(new Error('Não consegui iniciar o Cover beta. Use o servidor local com npm start e um navegador com Web Workers.'));
    }
  });
}
