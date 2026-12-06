const get=id=>document.getElementById(id);
const file=get('file'), drop=get('drop'), presetGroup=get('presets'), orig=get('original'), fx=get('processed');
const focus=get('lead-focus'), slider=get('amount'), convert=get('convert'), save=get('save'), status=get('status');
const ctxType=window.AudioContext || window.webkitAudioContext;
let ctx, input, preset='chiptune', originalUrl, resultUrl, counter=0, working=false;
const announce=(msg,error=false)=>{status.textContent=msg;status.classList.toggle('error',error);};
function audioContext(){
  if (!ctxType) throw new Error('Este navegador não oferece suporte a Web Audio.');
  return ctx??=new ctxType();
}
function stop(el){el.pause();el.removeAttribute('src');el.load();el.hidden=true;}
function clearResult(){
  if(resultUrl) URL.revokeObjectURL(resultUrl);
  resultUrl=undefined; stop(fx); save.hidden=true; save.removeAttribute('href'); get('fx-empty').hidden=false;
}
function draw(data,color){
  const canvas=get('wave'), g=canvas.getContext('2d');
  const w=canvas.width,h=canvas.height;
  g.clearRect(0,0,w,h);
  g.beginPath();g.strokeStyle=color;g.lineWidth=2.7;
  for(let x=0;x<w;x+=4){
    let v=0;
    if(data) {
      const first=Math.floor(x/w*data.length), end=Math.floor((x+4)/w*data.length);
      for(let k=first;k<end;k+=Math.max(1,Math.ceil((end-first)/50)))v=Math.max(v,Math.abs(data[k]));
    } else v=.13+.29*Math.sin(x/71)**2+.12*Math.sin(x/12)**2;
    const amp=Math.min(1,v)*h*.44;
    g.moveTo(x,h*.5-amp);g.lineTo(x,h*.5+amp);
  }
  g.stroke();
}
function setInput(channels,rate,name,url){
  if(originalUrl) URL.revokeObjectURL(originalUrl);
  originalUrl=url; clearResult();
  input={channels,rate,name}; orig.src=url; orig.hidden=false;get('orig-empty').hidden=true;
  convert.disabled=false; get('meta').textContent=name+' · '+(channels[0].length/rate).toLocaleString('pt-BR',{maximumFractionDigits:1})+' s';
  draw(channels[0],'#8cdfeb'); announce('Áudio carregado. Escolha um estilo e gere a versão retrô.');
}
async function openFile(chosen){
  if(!chosen)return;
  const ticket=++counter;
  cancelCoverWorker();
  working=false; convert.disabled=true;
  if(!chosen.size || chosen.size>32_000_000) {
    convert.disabled=!input;announce('Escolha um arquivo de áudio de até 32 MB.',true);return;
  }
  announce('Carregando o áudio…');
  try{
    const context=audioContext();
    const buf=await context.decodeAudioData(await chosen.arrayBuffer());
    if(ticket!==counter)return;
    if(buf.duration>180) throw new Error('O áudio precisa ter até 3 minutos.');
    const channels=Array.from({length:Math.min(buf.numberOfChannels,2)},(_,i)=>buf.getChannelData(i));
    // Listen to the same decoded channels that go into the effect.
    const original=URL.createObjectURL(new Blob([encodeWav16(channels,buf.sampleRate)],{type:'audio/wav'}));
    setInput(channels,buf.sampleRate,chosen.name,original);
    if(buf.numberOfChannels>2)announce('Áudio carregado. Em arquivos multicanal, apenas os dois primeiros canais são usados.');
  }catch(e){
    if(ticket!==counter)return;
    convert.disabled=!input;
    announce(e?.name==='EncodingError'?'Não consegui abrir esse arquivo. Tente WAV ou MP3.':(e?.message || 'Não consegui abrir esse áudio.'),true);
  }
}
file.addEventListener('change',()=>{openFile(file.files[0]);file.value='';});
for(const event of ['dragover','dragenter'])drop.addEventListener(event,e=>{e.preventDefault();drop.classList.add('over');});
drop.addEventListener('dragleave',()=>drop.classList.remove('over'));
drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('over');openFile(e.dataTransfer.files[0]);});
window.addEventListener('dragover',e=>{if(Array.from(e.dataTransfer.types).includes('Files'))e.preventDefault();});
window.addEventListener('drop',e=>{if(e.dataTransfer.files.length)e.preventDefault();});
get('demo').addEventListener('click',()=>{
  ++counter; cancelCoverWorker(); working=false;
  try{
    const rate=audioContext().sampleRate, data=demo(rate);
    const url=URL.createObjectURL(new Blob([encodeWav16(data,rate)],{type:'audio/wav'}));
    setInput(data,rate,'Demo RetroBit Lab.wav',url);
  }catch(e){convert.disabled=!input;announce(e.message,true);}
});
const uiPresets={...presets,cover:{name:'Cover 8-bit beta',detail:'Transcrição polifônica local e arranjo com pulso, arpejos e baixo triangular. Beta: pode omitir ou acrescentar notas; não separa instrumentos.'}};
const mixes={chiptune:100,effects:80};
const mixKey=()=>preset==='chiptune'?'chiptune':'effects';
function selection(){
  get('focus-group').hidden=preset!=='chiptune';
  get('amount-group').hidden=preset==='cover';
  convert.textContent=preset==='cover'?'Criar cover 8-bit':'Gerar versão retrô';
  get('cover-options').hidden=preset!=='cover';
  get('cover-notice').textContent=coverUnavailableReason()||'Beta · primeiros 45 segundos · processamento local, que pode levar alguns minutos. Não separa instrumentos; pode omitir ou acrescentar notas. A saída usa só sintetizadores.';
  slider.value=String(mixes[mixKey()]); get('meter').value=slider.value+'%';
  get('presetinfo').textContent=uiPresets[preset].detail;
  for(const btn of presetGroup.children) btn.setAttribute('aria-pressed',String(btn.dataset.key===preset));
}
function invalidate(keepResult=false){
  ++counter; cancelCoverWorker(); working=false; convert.disabled=!input;
  if(resultUrl&&!keepResult){clearResult();draw(input.channels[0],'#8cdfeb');announce('Efeito alterado. Gere uma nova versão.');}
  else if(resultUrl)announce('Configuração do Cover beta alterada. A prévia anterior continua disponível até gerar outra versão.');
}
for(const [key,value] of Object.entries(uiPresets)){
  const btn=document.createElement('button');btn.type='button';btn.dataset.key=key;btn.textContent=value.name;
  btn.addEventListener('click',()=>{if(key===preset)return;preset=key;selection();if(!convert.disabled||working)invalidate(preset==='cover');});
  presetGroup.append(btn);
}
selection();
slider.addEventListener('input',()=>{
  mixes[mixKey()]=Number(slider.value);get('meter').value=slider.value+'%';if(!convert.disabled||working)invalidate();
});
focus.addEventListener('change',()=>{if(!convert.disabled||working)invalidate();});
get('cover-drums').addEventListener('change',()=>{if(preset==='cover'&&(!convert.disabled||working))invalidate(true);});
window.addEventListener('pagehide',cancelCoverWorker);
convert.addEventListener('click',async()=>{
  if(!input||working)return;
  const ticket=++counter,amount=Number(slider.value)/100,chosen=preset,leadFocus=focus.value||'auto',source=input;
  const percussion=get('cover-drums').checked===true;
  working=true;convert.disabled=true;
  announce(chosen==='cover'?'Cover beta: preparando os primeiros 45 segundos…':'Gerando versão retrô…');
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  if(ticket!==counter)return;
  try{
    let data,outputRate=source.rate;
    if(chosen==='cover'){
      const result=await runCoverWorker(source,percussion,(phase,progress)=>{
        if(ticket!==counter)return;
        announce(phase==='loading'?'Cover beta: carregando o modelo local…':'Cover beta: transcrevendo '+Math.round(progress*100)+'%…');
      });
      if(ticket!==counter)return;
      const arrangement=arrangeCover(result.notes,result.duration,{percussion:result.transients});
      if(!arrangement.lead.length&&!arrangement.accompaniment.length&&!arrangement.bass.length)
        throw new Error('Não encontrei notas confiáveis para o Cover beta. Tente um trecho mais simples ou um dos outros estilos.');
      announce('Cover beta: sintetizando o arranjo…');
      outputRate=COVER_MODEL_RATE;data=renderCover(arrangement,outputRate);
    }else{
      data=renderRetro(source.channels,source.rate,chosen,amount,{focus:leadFocus});
    }
    if(ticket!==counter)return;
    const nextUrl=URL.createObjectURL(new Blob([encodeWav16(data,outputRate)],{type:'audio/wav'}));
    clearResult();resultUrl=nextUrl;
    fx.src=resultUrl;fx.hidden=false;get('fx-empty').hidden=true;
    save.href=resultUrl;save.download=(source.name.replace(/\.[^.]+$/,'')||'audio')+(chosen==='cover'?'-cover-8bit-beta.wav':'-retrobit.wav');save.hidden=false;
    draw(data[0],'#c4ff79');
    announce(chosen==='cover'?'Cover 8-bit beta pronto: até 45 segundos, somente sintetizadores. Confira as notas antes de baixar.':'Versão retrô pronta. Ouça e baixe o WAV.');
  }catch(e){if(ticket===counter)announce(e.message||'Não foi possível converter o áudio.',true);}
  finally{if(ticket===counter){working=false;convert.disabled=!input;}}
});
orig.addEventListener('play',()=>fx.pause());
fx.addEventListener('play',()=>orig.pause());
draw(null,'#8cdfeb');
