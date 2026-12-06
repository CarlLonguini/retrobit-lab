const DETECT_RATE = 6000;
const HOP = 120;
const WINDOW = 220;
const MIN_LAG = 5;
const MAX_LAG = 136;
const toneHz = note => 440 * 2 ** ((note - 69) / 12);

function prepareLead(channels, rate, focus) {
  const [left, right = left] = channels;
  const ratio = rate / DETECT_RATE;
  const out = new Float32Array(Math.ceil(left.length / ratio));
  let cross=0, lEnergy=0, rEnergy=0;
  for (let i=0;i<left.length;i+=Math.max(1,Math.floor(rate/1000))) {
    cross+=left[i]*right[i]; lEnergy+=left[i]**2; rEnergy+=right[i]**2;
  }
  // A centered stereo average can erase a strongly phase-inverted lead.
  const single = cross < -.48*Math.sqrt(lEnergy*rEnergy) ? (lEnergy>=rEnergy ? left : right) : null;
  const lowCoef = 1-Math.exp(-2*Math.PI*1450/rate);
  const highCoef = Math.exp(-2*Math.PI*(focus==='treble'?265:43)/DETECT_RATE);
  let low=0, high=0, high2=0, previous=0, previous2=0;
  for(let j=0,k=0;j<out.length;j++){
    const end=Math.min(left.length,Math.floor((j+1)*ratio));
    let sum=0,count=0;
    for(;k<end;k++,count++){
      const x=single ? single[k] : .5*(left[k]+right[k]);
      low+=lowCoef*(x-low);sum+=low;
    }
    const v=count?sum/count:low;
    high=highCoef*(high+v-previous);
    previous=v;
    high2=highCoef*(high2+high-previous2);previous2=high;
    out[j]=focus==='treble'?high2:high;
  }
  return out;
}

// Normalized difference (YIN-style), keeping several candidates instead of locking on the first peak.
function pickFrame(x, center, focus, d) {
  const start=center-((WINDOW+MAX_LAG+1)>>1);
  const width=x.length < WINDOW+MAX_LAG+1 ? Math.floor(x.length*.60) : WINDOW;
  if(width<96) return [{note:null,cost:0}];
  let energy=0;
  for(let i=0;i<width;i++){
    const v=x[start+i]??0;energy+=v*v;
  }
  if(energy/width<.000018) return [{note:null,cost:0}];
  let cumulative=0;
  const lagMax=focus==='treble'?54:MAX_LAG;
  const edge=Math.min(lagMax+1,Math.floor(x.length*.4));
  for(let lag=1;lag<=edge;lag++){
    let sum=0;
    for(let i=0;i<width;i++) {
      const a=x[start+i]??0,b=x[start+i+lag]??0,delta=a-b;
      sum+=delta*delta;
    }
    cumulative+=sum;
    d[lag]=cumulative?sum*lag/cumulative:1;
  }
  const best=new Map();
  let min=1, first=0;
  for(let lag=MIN_LAG;lag<edge;lag++){
    const v=d[lag], a=d[lag-1], b=d[lag+1];
    if(v>.48||v>a||v>b)continue;
    const curv=a-2*v+b;
    const delta=curv?Math.max(-.5,Math.min(.5,.5*(a-b)/curv)):0;
    const note=Math.round(69+12*Math.log2(DETECT_RATE/(lag+delta)/440));
    if (note<(focus==='treble'?55:29)||note>86)continue;
    const fit=Math.max(0,v-.25*(a-b)*delta);
    if(!first && v<.26)first={lag,note,fit};
    min=Math.min(min,v);
    const octaveGain=first&&first.note-note===12&&first.fit-fit>.08;
    const cost=v*2.8+lag*.0028+(first&&lag/first.lag>1.6&&!octaveGain ? .38 : 0);
    if(!best.has(note)||best.get(note)>cost) best.set(note,cost);
  }
  const notes=[...best].map(([note,cost])=>({note,cost})).sort((a,b)=>a.cost-b.cost).slice(0,7);
  notes.push({note:null,cost:Math.max(.42,1.35-min)});
  return notes;
}

function linkCost(a,b) {
  if(a===null&&b===null)return 0;
  if(a===null||b===null)return .16;
  const jump=Math.abs(a-b);
  return jump===0?0:Math.min(.72,.075+.038*jump)+(jump===12?.20:0);
}

export function detectLead(channels, rate, {focus='auto'}={}) {
  if(!channels.length||!channels[0].length||!Number.isFinite(rate)||rate<DETECT_RATE||
     channels.length>2||channels.some(c=>c.length!==channels[0].length)||
     !['auto','treble'].includes(focus)) throw new RangeError('�udio inv�lido para detectar a melodia.');
  const filtered=prepareLead(channels,rate,focus);
  const count=Math.ceil(filtered.length/HOP), d=new Float64Array(MAX_LAG+2);
  const frames=new Array(count), links=new Array(count);
  let prev=[{note:null,cost:0}], prevCosts=new Float64Array(1);
  for(let i=0;i<count;i++){
    const frame=pickFrame(filtered,i*HOP+(HOP>>1),focus,d);
    const cost=new Float64Array(frame.length), link=new Uint8Array(frame.length);
    let frameBest=Infinity;
    for(let k=0;k<frame.length;k++){
      let best=Infinity;
      for(let j=0;j<prev.length;j++){
        const score=prevCosts[j]+linkCost(prev[j].note,frame[k].note);
        if(score<best){best=score;link[k]=j;}
      }
      cost[k]=best+frame[k].cost;frameBest=Math.min(frameBest,cost[k]);
    }
    for(let k=0;k<cost.length;k++)cost[k]-=frameBest;
    frames[i]=frame;links[i]=link;prev=frame;prevCosts=cost;
  }
  const track=new Array(count);
  let best=prevCosts.indexOf(0);
  for(let i=count-1;i>=0;i--){
    track[i]=frames[i][best].note;best=links[i][best];
  }
  const notes=track.map((n,i)=>n!==null&&i>0&&i+1<count&&track[i-1]===track[i+1] ? track[i-1] : n);
  return {notes,secondsPerFrame:HOP/DETECT_RATE};
}
export function renderChiptune(channels, rate, amount=1, options) {
  const depth = Number.isFinite(amount) ? Math.max(0,Math.min(1,amount)) : 1;
  if (depth===0) return channels.map(c=>new Float32Array(c));
  const {notes,secondsPerFrame} = detectLead(channels,rate,options);
  if(!notes.some(n=>n!==null)){
    throw new Error('N�o encontrei uma melodia clara. Tente uma faixa mais simples ou use um dos outros efeitos.');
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
