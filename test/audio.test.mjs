import test from 'node:test';
import assert from 'node:assert/strict';
import { demo, encodeWav16, renderRetro, presets } from '../src/audio.mjs';

for(const rate of [44100,48000]) for(const key of Object.keys(presets).filter(k=>k!=='chiptune')) {
  test(key+' em '+rate+' Hz muda o som mas preserva canais e duração',()=>{
    const x=demo(rate), y=renderRetro(x,rate,key,1);
    assert.deepEqual(y.map(c=>c.length),x.map(c=>c.length));
    assert.ok(y[0].some((f,i)=>Math.abs(f-x[0][i])>.015));
    assert.ok(y.every(c=>c.every(f=>Number.isFinite(f)&&Math.abs(f)<=1)));
  });
}
test('intensidade zero gera uma cópia sem aplicar efeito',()=>{
  const d=demo(8000), y=renderRetro(d,8000,'arcade',0);
  assert.deepEqual(y,d);assert.notEqual(y[0],d[0]);
});
test('portátil no máximo colapsa estéreo para mono',()=>{
  const d=demo(8000), y=renderRetro(d,8000,'portable',1);
  assert.deepEqual(y[0],y[1]);
});
test('silêncio não gera ruído',()=>{
  const y=renderRetro([new Float32Array(1024)],44100,'arcade',1);
  assert.ok(y[0].every(x=>x===0));
});
test('WAV PCM 16-bit, estéreo intercalado com amplitude correta',()=>{
  const bytes=encodeWav16([Float32Array.of(-1,0),Float32Array.of(1,.5)],44100);
  const v=new DataView(bytes);
  assert.equal(Buffer.from(bytes).subarray(0,4).toString(),'RIFF');
  assert.equal(Buffer.from(bytes).subarray(8,12).toString(),'WAVE');
  assert.equal(v.getUint32(4,true),44);
  assert.equal(v.getUint16(20,true),1);
  assert.equal(v.getUint16(22,true),2);
  assert.equal(v.getUint32(24,true),44100);
  assert.equal(v.getUint16(34,true),16);
  assert.equal(v.getUint32(40,true),8);
  assert.deepEqual([44,46,48,50].map(o=>v.getInt16(o,true)),[-32768,32767,0,16384]);
});
test('entrada vazia, canais incompatíveis e taxas inválidas são rejeitados',()=>{
  assert.throws(()=>encodeWav16([],44100),RangeError);
  assert.throws(()=>encodeWav16([[.5],[0,1]],44100),RangeError);
  assert.throws(()=>renderRetro([[0]],0,'arcade'),RangeError);
  assert.throws(()=>renderRetro([[0]],44100,'inexistente'),RangeError);
  assert.throws(()=>encodeWav16([[.5]],44100.5),RangeError);
});
