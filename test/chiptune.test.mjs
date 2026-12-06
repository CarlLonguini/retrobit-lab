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

const hz=m=>440*2**((m-69)/12);
const referenceCases=[
 {label:'solo lento',mel:[60,64,67,72],len:.34},
 {label:'solo rápido',mel:[72,74,76,79,76,74,72,67],len:.10},
 {label:'notas graves',mel:[33,36,40,43],len:.36},
 {label:'estéreo em oposição',mel:[62,65,69,74],len:.3,phase:true},
 {label:'melodia com baixo forte',mel:[72,76,79,74],bass:[36,43,40,38],len:.34,focus:'treble'},
 {label:'melodia com baixo e ruído',mel:[69,72,71,74,76],bass:[36,40,40,38,36],len:.29,focus:'treble',noise:true},
];
function renderFixture(c){
  let seed=17;
  const a=Float32Array.from({length:Math.round(rate*c.len*c.mel.length)},(_,i)=>{
    const t=i/rate,j=Math.min(c.mel.length-1,Math.floor(t/c.len)), u=t-j*c.len;
    const env=Math.min(1,u*110,(c.len-u)*110);
    const main=.32*Math.sin(2*Math.PI*hz(c.mel[j])*u)+.07*Math.sin(4*Math.PI*hz(c.mel[j])*u);
    const bass=c.bass?.[j] ? .52*Math.sin(2*Math.PI*hz(c.bass[j])*u):0;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return env*(main+bass+(c.noise ? .045*(seed/4294967296*2-1):0));
  });
  return c.phase?[a,a.map(x=>-x)]:[a];
}

for(const c of referenceCases) test('melodia de referência: '+c.label,()=>{
  const r=detectLead(renderFixture(c),rate,{focus:c.focus});
  const detected=c.mel.map((m,i)=>r.notes[Math.floor((i+.5)*c.len/r.secondsPerFrame)]);
  assert.deepEqual(detected,c.mel);
});

test('preserva pausa curta entre ataques da mesma nota',()=>{
  const sampleRate=6000, midi=81, pauseFrame=27;
  const source=Float32Array.from({length:sampleRate},(_,i)=>
    i>=3072&&i<3392 ? 0 : .4*Math.sin(2*Math.PI*hz(midi)*i/sampleRate));
  const {notes,secondsPerFrame}=detectLead([source],sampleRate);
  // A janela do quadro 27 está dentro do silêncio; as vizinhas contêm o tom.
  assert.equal(secondsPerFrame,.02);
  assert.deepEqual(notes.slice(pauseFrame-1,pauseFrame+2),[midi,null,midi]);
  const [synth]=renderChiptune([source],sampleRate,1);
  const end=Math.round((pauseFrame+1)*secondsPerFrame*sampleRate);
  // Permite o release existente, mas rejeita uma nota sustentada durante a pausa.
  assert.ok(synth.slice(end-20,end).every(v=>Math.abs(v)<.004));
});

test('reconhece a fundamental com segundo harmônico forte',()=>{
  const sampleRate=6000, midi=52, frequency=hz(midi);
  const source=Float32Array.from({length:sampleRate},(_,i)=>{
    const phase=2*Math.PI*frequency*i/sampleRate;
    return .1*Math.sin(phase)+.4*Math.sin(2*phase);
  });
  const {notes,secondsPerFrame}=detectLead([source],sampleRate);
  assert.equal(secondsPerFrame,.02);
  for(let frame=10;frame<40;frame++){
    assert.equal(notes[frame],midi,'quadro '+frame);
  }
});

test('preserva oitavas legítimas com períodos fracionários',()=>{
  const sampleRate=6000, segmentSamples=1440, melody=[82,70,82];
  const source=Float32Array.from({length:segmentSamples*melody.length},(_,i)=>{
    const segment=Math.floor(i/segmentSamples), u=(i%segmentSamples)/sampleRate;
    return .4*Math.sin(2*Math.PI*hz(melody[segment])*u);
  });
  const {notes,secondsPerFrame}=detectLead([source],sampleRate);
  for(let j=0;j<melody.length;j++){
    const start=Math.round(j*segmentSamples/(secondsPerFrame*sampleRate));
    assert.deepEqual(notes.slice(start+3,start+9),Array(6).fill(melody[j]),'trecho '+j);
  }
});
