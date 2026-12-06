const DETECT_RATE = 6000;
const HOP = 240;
const WINDOW = 384;
const MIN_LAG = 7;
const MAX_LAG = 84;
const toneHz = note => 440 * 2 ** ((note - 69) / 12);

export function detectLead(channels, rate) {
  if (!channels.length || !channels[0].length || !Number.isFinite(rate) || rate < DETECT_RATE ||
      channels.length > 2 || channels.some(c => c.length !== channels[0].length)) {
    throw new RangeError('Áudio inválido para detectar a melodia.');
  }
  const [first, second = first] = channels, ratio = rate / DETECT_RATE;
  const reduced = new Float32Array(Math.ceil(first.length / ratio));
  let low = 0, previous = 0, high = 0;
  const lowCoef = 1 - Math.exp(-2 * Math.PI * 1250 / rate);
  const highCoef = Math.exp(-2 * Math.PI * 85 / DETECT_RATE);
  for (let i=0,k=0;i<reduced.length;i++) {
    const end = Math.min(first.length, Math.floor((i + 1) * ratio));
    let acc = 0, count = 0;
    for (; k < end; k++, count++) {
      low += lowCoef * ((first[k] + second[k]) * .5 - low);
      acc += low;
    }
    const value = count ? acc / count : low;
    high = highCoef * (high + value - previous);
    reduced[i] = high;
    previous = value;
  }
  const notes = new Array(Math.ceil(reduced.length / HOP)).fill(null);
  const score = new Float64Array(MAX_LAG + 2);
  for (let frame=0;frame<notes.length;frame++) {
    const center = frame * HOP + (HOP >> 1);
    const start = Math.max(0, center - (WINDOW >> 1));
    const length = Math.min(WINDOW, reduced.length - start);
    if (length < 140) continue;
    let power=0;
    for (let i=0;i<length;i++) power += reduced[start+i] ** 2;
    if (power / length < .000035) continue;
    let max=0;
    score.fill(0);
    const upper = Math.min(MAX_LAG, Math.floor(length / 2));
    for (let lag=MIN_LAG;lag<=upper+1;lag++){
      let xy=0, xx=0, yy=0;
      for(let i=0;i<length-lag;i++){
        const x=reduced[start+i],y=reduced[start+i+lag];
        xy += x*y; xx += x*x; yy += y*y;
      }
      score[lag] = xy / Math.sqrt(xx*yy || 1);
      if (score[lag] > max && lag > MIN_LAG && lag<=upper) max=score[lag];
    }
    for(let lag=MIN_LAG+1;lag<=upper;lag++){
      const s=score[lag], left=score[lag-1], right=score[lag+1];
      if(s<Math.max(.70,max*.88)||s<left||s<right)continue;
      const curvature=left-2*s+right;
      const sub=curvature ? Math.max(-.5,Math.min(.5,.5*(left-right)/curvature)) : 0;
      const note=Math.round(69+12*Math.log2(DETECT_RATE/(lag+sub)/440));
      if(note>=38&&note<=90) notes[frame]=note;
      break;
    }
  }
  const cleaned=notes.map((note,i)=>i>0&&i+1<notes.length&&notes[i-1]!==null&&notes[i-1]===notes[i+1]?notes[i-1]:note);
  return { notes:cleaned, secondsPerFrame:HOP/DETECT_RATE };
}

export function renderChiptune(channels, rate, amount=1) {
  const depth = Number.isFinite(amount) ? Math.max(0,Math.min(1,amount)) : 1;
  if (depth===0) return channels.map(c=>new Float32Array(c));
  const {notes,secondsPerFrame} = detectLead(channels,rate);
  if(!notes.some(n=>n!==null)){
    throw new Error('Não encontrei uma melodia clara. Tente uma faixa mais simples ou use um dos outros efeitos.');
  }
  const output = channels.map(c=>new Float32Array(c.length));
  let phase1=0,phase2=0,level=0,tailFreq=440,last=null,age=0;
  const frameSamples=secondsPerFrame*rate, smoothing=1-Math.exp(-1/(rate*.003));
  for(let i=0;i<output[0].length;i++){
    const note=notes[Math.floor(i/frameSamples)]??null;
    if(note!==last) { if(note!==null) {tailFreq=toneHz(note);age=0;} last=note; }
    const target=note!==null ? .67+.33*Math.exp(-age/(rate*.09)):0;
    level += smoothing*(target-level);age++;
    phase1 += tailFreq/rate;phase1-=Math.floor(phase1);
    phase2 += .5*tailFreq/rate;phase2-=Math.floor(phase2);
    const pulse = phase1<.25 ? .64 : -.2133333333;
    const triangle = (4*Math.abs(phase2-.5)-1)*.22;
    const melody = level * (pulse+triangle);
    for(let ch=0;ch<output.length;ch++)output[ch][i]=Math.max(-1,Math.min(1,melody*depth+channels[ch][i]*(1-depth)));
  }
  return output;
}
