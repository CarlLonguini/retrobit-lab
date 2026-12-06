import test from 'node:test';
import assert from 'node:assert/strict';
import {detectLead,renderChiptune} from '../src/chiptune.mjs';
import {demo,renderRetro,encodeWav16} from '../src/audio.mjs';

const rate=44100;
const tones=(notes,length=.4)=>Float32Array.from({length:Math.round(rate*length*notes.length)},(_,i)=>{
  const t=i/rate,k=Math.floor(t/length),m=notes[k], f=440*2**((m-69)/12);
  if(m===null)return 0;
  const u=(t-k*length), gain=Math.min(1,u*150,(length-u)*150);
  return gain*.45*Math.sin(2*Math.PI*f*u);
});
test('reconhece quatro notas com uma pausa no meio',()=>{
  const mel=[60,64,null,67,72];
  const {notes,secondsPerFrame}=detectLead([tones(mel)],rate);
  for(let j=0;j<mel.length;j++){
    const frame=Math.floor((j*.4+.2)/secondsPerFrame);
    assert.equal(notes[frame],mel[j]);
  }
});
test('recria o timbre, não apenas a resolução da onda',()=>{
  const x=[tones([69])], [synth]=renderRetro(x,rate,'chiptune',1), [crusher]=renderRetro(x,rate,'console',1);
  assert.equal(synth.length,x[0].length);
  const countEdges=(s)=>s.slice(2000,8000).reduce((n,v,i)=>n+Number(i>0&&Math.abs(v-s[i+1999])>.65),0);
  assert.ok(countEdges(synth)>50);
  assert.equal(countEdges(crusher),0);
  assert.equal(new DataView(encodeWav16([synth],rate)).getUint16(34,true),16);
});
test('demo original produz uma releitura estéreo de quatro segundos',()=>{
  const source=demo(rate), {notes}=detectLead(source,rate);
  assert.ok(notes.filter(n=>n!==null).length>70);
  const out=renderChiptune(source,rate,1);
  assert.equal(out.length,2);assert.equal(out[0].length,rate*4);
  assert.ok(out.every(c=>c.every(a=>Number.isFinite(a)&&Math.abs(a)<=1)));
});
test('silêncio não inventa uma melodia',()=>{
  assert.throws(()=>renderChiptune([new Float32Array(rate)],rate),/melodia clara/);
});
