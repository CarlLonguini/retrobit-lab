import { renderChiptune } from './chiptune.mjs';
export const presets = {
  chiptune: { name: 'Recriar melodia', detail: 'Detecta a linha principal e troca seu timbre por sintetizadores de videogame.' },
  console: { name: 'Console 16-bit', rate: 22050, depth: 12, lowpass: 7600, drive: 1.15, stereo: .85, detail: 'Agudos mais suaves e textura leve.' },
  portable: { name: 'Portátil', rate: 11025, depth: 8, lowpass: 3900, drive: 1.25, stereo: 0, detail: 'Mono, som compacto e granulação visível.' },
  arcade: { name: 'Fliperama', rate: 16000, depth: 10, lowpass: 6200, drive: 1.65, stereo: .65, detail: 'Mais impacto e saturação.' }
};
const mix = (a,b,t) => a+(b-a)*t;
const cap = (x,l,h) => Math.min(h, Math.max(l,x));

export function renderRetro(channels, sampleRate, key, amount = .8, options) {
  const p = presets[key];
  if (!p || !Number.isFinite(sampleRate) || sampleRate <= 0 || !channels.length ||
      channels.length > 2 || !channels[0].length ||
      channels.some(c => c.length !== channels[0].length)) throw new RangeError('Áudio ou preset inválido');
  amount = cap(Number.isFinite(amount) ? amount : .8, 0, 1);
  if (!amount) return channels.map(c => new Float32Array(c));
  if (key === 'chiptune') return renderChiptune(channels, sampleRate, amount, options);
  const target = Math.min(p.rate, sampleRate);
  const alpha = 1-Math.exp(-2 * Math.PI * Math.min(p.lowpass, sampleRate * .42) / sampleRate);
  const steps = 2 ** (p.depth-1);
  const out = channels.map(c => new Float32Array(c.length));
  const [a,b=a] = channels;
  let lo = 0, ro = 0, lHold = 0, rHold = 0, phase = sampleRate;
  const drive = Math.tanh(p.drive);
  for (let i=0; i<a.length; i++) {
    const left = a[i], right = b[i], mid = (left+right)*.5, side = (left-right)*.5*p.stereo;
    lo += alpha*(mid+side-lo); ro += alpha*(mid-side-ro);
    if (phase >= sampleRate) {
      phase -= sampleRate;
      lHold = Math.round(Math.tanh(lo*p.drive)/drive*steps)/steps;
      rHold = Math.round(Math.tanh(ro*p.drive)/drive*steps)/steps;
    }
    phase += target;
    out[0][i] = cap(mix(left,lHold,amount),-1,1);
    if (out[1]) out[1][i] = cap(mix(right,rHold,amount),-1,1);
  }
  return out;
}

export function encodeWav16(channels, sampleRate) {
  const n=channels.length, frames=channels[0]?.length;
  if (!frames || n<1 || n>2 || !Number.isInteger(sampleRate) || sampleRate<=0 ||
      channels.some(x=>x.length!==frames) || frames*n*2 > 0xffffffff-36 ||
      sampleRate*n*2 > 0xffffffff) throw new RangeError('Áudio inválido para WAV');
  const size=frames*n*2, buf=new ArrayBuffer(44+size), v=new DataView(buf);
  const ascii=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
  ascii(0,'RIFF'); v.setUint32(4,size+36,true); ascii(8,'WAVE'); ascii(12,'fmt ');
  v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,n,true);
  v.setUint32(24,sampleRate,true); v.setUint32(28,sampleRate*n*2,true);
  v.setUint16(32,n*2,true); v.setUint16(34,16,true); ascii(36,'data'); v.setUint32(40,size,true);
  for(let i=0,k=44;i<frames;i++) for(const c of channels) {
    const f=cap(c[i],-1,1); v.setInt16(k,Math.round(f*(f<0?32768:32767)),true); k+=2;
  }
  return buf;
}

export function demo(sampleRate) {
  const melody=[72,76,79,83,81,79,76,74,72,76,79,84,83,79,76,71];
  const a=new Float32Array(Math.round(sampleRate*4)), b=new Float32Array(a.length);
  const hz=n=>440*2**((n-69)/12);
  for(let i=0;i<a.length;i++){
    const t=i/sampleRate, k=Math.floor(t*4), u=t-k/4;
    const f=hz(melody[k]??72), bass=hz([48,45,41,43][Math.floor(k/4)]??48);
    const env=Math.min(1,u*260)*Math.exp(-u*10)*Math.min(1,(.25-u)*240);
    const lead=.41*env*Math.sin(2*Math.PI*f*t), low=.19*env*Math.sin(2*Math.PI*bass*t);
    a[i]=lead+low; b[i]=lead*.8+low+.05*env*Math.sin(4*Math.PI*f*t);
  }
  return [a,b];
}
