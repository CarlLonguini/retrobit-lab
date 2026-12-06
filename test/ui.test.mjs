import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const page=await readFile(new URL('../index.html',import.meta.url),'utf8');
const code=page.match(/<script>([\s\S]*?)<\/script>/)[1];
const ids=[...page.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
function harness(){
 class Element{
  constructor(){this.handlers={};this.children=[];this.dataset={};this.attrs={};this.classes=new Set();this.classList={toggle:(n,b)=>b?this.classes.add(n):this.classes.delete(n),add:n=>this.classes.add(n),remove:n=>this.classes.delete(n)};}
  addEventListener(name,f){this.handlers[name]=f;}
  setAttribute(n,v){this.attrs[n]=v;}
  append(child){this.children.push(child);}
  removeAttribute(n){delete this[n];}
  pause(){this.paused=true;}
  load(){}
  getContext(){return {clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}};}
 }
 const els=Object.fromEntries(ids.map(id=>[id,new Element()]));
 for(const id of ['original','processed','save'])els[id].hidden=true;
 els.convert.disabled=true;els.amount.value='80';els.wave.width=600;els.wave.height=180;
 const blobs=new Map();
 class FakeAudioContext {
  sampleRate=8000;
  async decodeAudioData(buf){
   if(buf.byteLength===1)throw Object.assign(new Error('bad'),{name:'EncodingError'});
   return {numberOfChannels:1,sampleRate:8000,duration:buf.byteLength===2?181:1,getChannelData:()=>Float32Array.from({length:8000},(_,i)=>Math.sin(i*.08)*.5)};
  }
 }
 const window=new Element();window.AudioContext=FakeAudioContext;
 vm.runInNewContext(code,{window,document:{getElementById:id=>els[id],createElement:()=>new Element()},URL:{createObjectURL(blob){const key='blob:'+blobs.size+'-'+Math.random();blobs.set(key,blob);return key;},revokeObjectURL:key=>blobs.delete(key)},Blob,requestAnimationFrame:setImmediate});
 return {els,blobs};
}
test('HTML distribuído: demo, seleção, comparação e WAV gerado',async()=>{
 const {els,blobs}=harness();
 assert.equal(els.convert.disabled,true);
 els.demo.handlers.click();assert.equal(els.original.hidden,false);
 els.presets.children[1].handlers.click();assert.equal(els.presets.children[1].attrs['aria-pressed'],'true');
 await els.convert.handlers.click();assert.equal(els.processed.hidden,false);
 assert.equal(els.save.download,'Demo RetroBit Lab-retrobit.wav');
 const data=new DataView(await blobs.get(els.save.href).arrayBuffer());
 assert.equal(data.getUint16(34,true),16);assert.equal(data.getUint32(40,true),8000*4*2*2);
 els.processed.handlers.play();assert.equal(els.original.paused,true);
 els.amount.value='45';els.amount.handlers.input();assert.equal(els.meter.value,'45%');assert.equal(els.save.hidden,true);
});
test('importação chama o decodificador e erros não descartam a saída anterior',async()=>{
 const {els}=harness();
 const open=async(name,n)=>{els.file.files=[{name,size:n,arrayBuffer:async()=>new ArrayBuffer(n)}];els.file.handlers.change();await new Promise(setImmediate);};
 await open('faixa.mp3',20);assert.match(els.meta.textContent,/faixa\.mp3/);
 await els.convert.handlers.click();assert.equal(els.save.download,'faixa-retrobit.wav');
 await open('quebrado.wav',1);assert.match(els.status.textContent,/Não consegui abrir/);assert.equal(els.save.hidden,false);
 await open('longo.wav',2);assert.match(els.status.textContent,/3 minutos/);assert.equal(els.save.hidden,false);
});

test('recriação vem selecionada e gera uma prévia sem carregar áudio externo',async()=>{
 const {els,blobs}=harness();
 assert.equal(els.presets.children[0].attrs['aria-pressed'],'true');
 els.demo.handlers.click();
 await els.convert.handlers.click();
 assert.equal(els.processed.hidden,false);
 assert.match(els.status.textContent,/Versão retrô pronta/);
 assert.equal(new DataView(await blobs.get(els.save.href).arrayBuffer()).getUint16(34,true),16);
});

test('prioridade de voz pode ser trocada e dispensa o modo de filtro',async()=>{
 const {els}=harness();
 assert.equal(els['focus-group'].hidden,false);
 els.demo.handlers.click();
 await els.convert.handlers.click();
 assert.equal(els.processed.hidden,false);
 els['lead-focus'].value='treble';els['lead-focus'].handlers.change();
 assert.equal(els.save.hidden,true);
 await els.convert.handlers.click();
 assert.equal(els.processed.hidden,false);
 els.presets.children[1].handlers.click();
 assert.equal(els['focus-group'].hidden,true);
});
