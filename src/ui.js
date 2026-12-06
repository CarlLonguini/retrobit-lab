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
  ++counter; working=false;
  try{
    const rate=audioContext().sampleRate, data=demo(rate);
    const url=URL.createObjectURL(new Blob([encodeWav16(data,rate)],{type:'audio/wav'}));
    setInput(data,rate,'Demo RetroBit Lab.wav',url);
  }catch(e){convert.disabled=!input;announce(e.message,true);}
});
const mixes={chiptune:100,effects:80};
const mixKey=()=>preset==='chiptune'?'chiptune':'effects';
function selection(){
  get('focus-group').hidden=preset!=='chiptune';
  slider.value=String(mixes[mixKey()]); get('meter').value=slider.value+'%';
  get('presetinfo').textContent=presets[preset].detail;
  for(const btn of presetGroup.children) btn.setAttribute('aria-pressed',String(btn.dataset.key===preset));
}
function invalidate(){
  ++counter; working=false; convert.disabled=!input;
  if(resultUrl){clearResult();draw(input.channels[0],'#8cdfeb');announce('Efeito alterado. Gere uma nova versão.');}
}
for(const [key,value] of Object.entries(presets)){
  const btn=document.createElement('button');btn.type='button';btn.dataset.key=key;btn.textContent=value.name;
  btn.addEventListener('click',()=>{if(key===preset)return;preset=key;selection();if(!convert.disabled||working)invalidate();});
  presetGroup.append(btn);
}
selection();
slider.addEventListener('input',()=>{
  mixes[mixKey()]=Number(slider.value);get('meter').value=slider.value+'%';if(!convert.disabled||working)invalidate();
});
focus.addEventListener('change',()=>{if(!convert.disabled||working)invalidate();});
convert.addEventListener('click',async()=>{
  if(!input||working)return;
  const ticket=++counter, amount=Number(slider.value)/100, chosen=preset, leadFocus=focus.value||'auto';
  working=true;convert.disabled=true;clearResult();announce('Gerando versão retrô…');
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  if(ticket!==counter)return;
  try{
    const data=renderRetro(input.channels,input.rate,chosen,amount,{focus:leadFocus});
    resultUrl=URL.createObjectURL(new Blob([encodeWav16(data,input.rate)],{type:'audio/wav'}));
    fx.src=resultUrl;fx.hidden=false;get('fx-empty').hidden=true;
    save.href=resultUrl;save.download=(input.name.replace(/\.[^.]+$/,'')||'audio')+'-retrobit.wav';save.hidden=false;
    draw(data[0],'#c4ff79');announce('Versão retrô pronta. Ouça e baixe o WAV.');
  }catch(e){announce(e.message||'Não foi possível converter o áudio.',true);}
  finally{working=false;convert.disabled=!input;}
});
orig.addEventListener('play',()=>fx.pause());
fx.addEventListener('play',()=>orig.pause());
draw(null,'#8cdfeb');
