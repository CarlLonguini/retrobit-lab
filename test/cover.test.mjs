import test from 'node:test';
import assert from 'node:assert/strict';
import { arrangeCover, renderCover, resampleCoverPCM, detectCoverTransients, COVER_MAX_SECONDS } from '../src/cover.mjs';

const note=(pitch,start,end,velocity=.8)=>({pitch,start,end,velocity});
test('cover limpa duplicatas e fragmentos fracos sem fechar pausas ou apagar ataques',()=>{
  const input=[note(72,.02,.20),note(72,.021,.19,.6),note(72,.24,.40),note(67,.02,.20,.7),note(36,.02,.20,.9),note(91,.06,.14,.2)];
  const snapshot=structuredClone(input);
  const arrangement=arrangeCover(input,.5);
  assert.deepEqual(input,snapshot);
  assert.deepEqual(arrangement.lead.map(n=>[n.pitch,n.start,n.end]),[[72,.02,.20],[72,.24,.40]]);
  assert.deepEqual(arrangement.bass.map(n=>n.pitch),[36]);
  assert.deepEqual(arrangement.accompaniment.map(n=>n.pitch),[67]);
  const [audio]=renderCover(arrangement,8000);
  assert.equal(audio.length,4000);
  assert.ok(audio.slice(200,1500).some(v=>Math.abs(v)>.01));
  assert.ok(audio.slice(1600,1920).every(v=>v===0));
  assert.ok(audio.slice(1921,3100).some(v=>Math.abs(v)>.01));
  assert.ok(audio.every(v=>Number.isFinite(v)&&Math.abs(v)<=1));
  assert.deepEqual(renderCover(arrangement,8000)[0],audio);
});

test('cover arpeja somente notas concorrentes próximas e não inventa som no silêncio',()=>{
  const arrangement=arrangeCover([note(76,.1,.5,.9),note(72,.1,.5,.8),note(67,.1,.5,.7)],.6);
  assert.deepEqual([...new Set(arrangement.accompaniment.map(n=>n.pitch))].sort((a,b)=>a-b),[67,72]);
  assert.ok(arrangement.accompaniment.every(n=>n.start>=.1&&n.end<=.5));
  assert.ok(arrangement.accompaniment.length>=4);
  const [audio]=renderCover(arrangement,8000);
  assert.ok(audio.slice(0,800).every(v=>v===0));
  assert.ok(audio.slice(4000).every(v=>v===0));
  assert.ok(renderCover(arrangeCover([],.6),8000)[0].every(v=>v===0));
});

test('cover usa apenas picos medidos para percussão e o ruído sintetizado é determinístico',()=>{
  const pcm=new Float32Array(8000);pcm[800]=1;pcm[4000]=1;
  const hits=detectCoverTransients(pcm,8000);
  assert.deepEqual(hits,[.1,.5]);
  assert.deepEqual(detectCoverTransients(new Float32Array(8000),8000),[]);
  const arrangement=arrangeCover([],1,{percussion:hits});
  const [audio]=renderCover(arrangement,8000);
  assert.ok(audio.slice(0,800).every(v=>v===0));
  assert.ok(audio.slice(801,1200).some(v=>Math.abs(v)>.001));
  assert.ok(audio.slice(4480).every(v=>v===0));
  assert.deepEqual(renderCover(arrangement,8000)[0],audio);
});

test('cover reamostra de forma determinística e limita análise e saída a 45 segundos',()=>{
  assert.deepEqual([...resampleCoverPCM(Float32Array.of(0,1,0,-1),11025)],[0,.5,1,.5,0,-.5,-1,-1]);
  const source=new Float32Array(8000*46).fill(.25);
  const resampled=resampleCoverPCM(source,8000);
  assert.equal(resampled.length,22050*COVER_MAX_SECONDS);
  assert.ok(resampled.every(v=>v===.25));
  const arrangement=arrangeCover([],46);
  assert.equal(arrangement.duration,45);
  assert.equal(renderCover(arrangement,8000)[0].length,8000*45);
  assert.throws(()=>renderCover({duration:NaN},8000),RangeError);
  assert.throws(()=>resampleCoverPCM(Float32Array.of(NaN),22050),RangeError);
});
