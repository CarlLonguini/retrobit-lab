export const COVER_MAX_SECONDS=45;
export const COVER_MODEL_RATE=22050;
const coverClamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const coverHz=n=>440*2**((n-69)/12);
function coverDuration(value){
  if(!Number.isFinite(value)||value<=0)throw new RangeError('Duração inválida para o Cover beta.');
  return Math.min(COVER_MAX_SECONDS,value);
}

// Deterministic area averaging when reducing the rate; linear interpolation otherwise.
export function resampleCoverPCM(pcm,sampleRate){
  if(!(pcm instanceof Float32Array)||!pcm.length||!Number.isInteger(sampleRate)||sampleRate<1000||sampleRate>384000)
    throw new RangeError('PCM inválido para o Cover beta.');
  const length=Math.min(pcm.length,Math.floor(sampleRate*COVER_MAX_SECONDS));
  const ratio=sampleRate/COVER_MODEL_RATE;
  const out=new Float32Array(Math.max(1,Math.floor(length/ratio)));
  for(let i=0;i<out.length;i++){
    if(ratio>1){
      const start=i*ratio,end=Math.min(length,(i+1)*ratio);
      let sum=0;
      for(let k=Math.floor(start);k<end;k++){
        if(!Number.isFinite(pcm[k]))throw new RangeError('PCM contém valores inválidos.');
        sum+=pcm[k]*(Math.min(end,k+1)-Math.max(start,k));
      }
      out[i]=sum/(end-start);
    }else{
      const position=i*ratio,k=Math.min(length-1,Math.floor(position)),next=Math.min(length-1,k+1);
      if(!Number.isFinite(pcm[k])||!Number.isFinite(pcm[next]))throw new RangeError('PCM contém valores inválidos.');
      out[i]=pcm[k]+(pcm[next]-pcm[k])*(position-k);
    }
  }
  return out;
}

// Optional percussion follows measured attacks, never a generated beat grid.
export function detectCoverTransients(pcm,sampleRate){
  if(!(pcm instanceof Float32Array)||!Number.isInteger(sampleRate)||sampleRate<1000||sampleRate>384000)
    throw new RangeError('PCM inválido para detectar ataques.');
  const length=Math.min(pcm.length,Math.floor(sampleRate*COVER_MAX_SECONDS));
  const hop=Math.max(1,Math.round(sampleRate*.01)),count=Math.ceil(length/hop);
  const energy=new Float64Array(count),rise=new Float64Array(count);
  let maximum=0;
  for(let j=0;j<count;j++){
    const start=j*hop,end=Math.min(length,start+hop);
    let sum=0;
    for(let i=start;i<end;i++){
      if(!Number.isFinite(pcm[i]))throw new RangeError('PCM contém valores inválidos.');
      sum+=pcm[i]*pcm[i];
    }
    energy[j]=Math.sqrt(sum/(end-start));
    rise[j]=Math.max(0,energy[j]-(j?energy[j-1]:0));
    maximum=Math.max(maximum,rise[j]);
  }
  const hits=[];
  for(let j=0;j<count;j++){
    if(rise[j]<Math.max(.02,maximum*.18)||rise[j]<(rise[j-1]??0)||rise[j]<=(rise[j+1]??-1))continue;
    let baseline=0;
    const first=Math.max(0,j-8);
    for(let k=first;k<j;k++)baseline+=energy[k];
    baseline/=Math.max(1,j-first);
    if(energy[j]<Math.max(.04,baseline*1.7))continue;
    let peak=j*hop;
    for(let i=peak+1;i<Math.min(length,(j+1)*hop);i++)if(Math.abs(pcm[i])>Math.abs(pcm[peak]))peak=i;
    const time=peak/sampleRate;
    if(!hits.length||time-hits[hits.length-1]>=.07)hits.push(time);
  }
  return hits;
}

function coverAppend(list,n,start,end){
  if(end<=start)return;
  const last=list[list.length-1];
  if(last&&last.source===n.source&&Math.abs(last.end-start)<1e-8){last.end=end;return;}
  list.push({pitch:n.pitch,start,end,velocity:n.velocity,source:n.source});
}

// Input notes: {pitch,start,end,velocity}; times are seconds, velocity is 0..1.
export function arrangeCover(notes,duration,{percussion=[]}={}){
  duration=coverDuration(duration);
  if(!Array.isArray(notes)||notes.length>16000||!Array.isArray(percussion))throw new RangeError('Notas inválidas para o Cover beta.');
  const candidates=[];
  for(let source=0;source<notes.length;source++){
    const n=notes[source];
    if(!n||!Number.isInteger(n.pitch)||n.pitch<28||n.pitch>96||
       !Number.isFinite(n.start)||!Number.isFinite(n.end)||!Number.isFinite(n.velocity))continue;
    const start=coverClamp(n.start,0,duration),end=coverClamp(n.end,0,duration),velocity=coverClamp(n.velocity,0,1);
    // Conservative cleanup: discard weak events and especially weak short fragments.
    if(end-start<.055||velocity<.30||(end-start<.12&&velocity<.42))continue;
    candidates.push({pitch:n.pitch,start,end,velocity,source});
  }
  candidates.sort((a,b)=>a.start-b.start||a.pitch-b.pitch||b.velocity-a.velocity||a.source-b.source);
  const clean=[],lastPitch=new Map();
  for(const n of candidates){
    const previous=lastPitch.get(n.pitch);
    if(previous&&n.start<previous.end&&n.start-previous.start<=.025){
      previous.end=Math.max(previous.end,n.end);previous.velocity=Math.max(previous.velocity,n.velocity);continue;
    }
    // Preserve later attacks and every positive gap, even for the same pitch.
    if(previous&&n.start<previous.end)previous.end=n.start;
    clean.push(n);lastPitch.set(n.pitch,n);
  }
  const kept=clean.filter(n=>n.end-n.start>=.025);
  if(kept.length>3000)throw new Error('Notas demais para um cover claro. Tente um trecho mais simples.');
  const boundaries=[...new Set([0,duration,...kept.flatMap(n=>[n.start,n.end])])].sort((a,b)=>a-b);
  const lead=[],accompaniment=[],bass=[];
  let previousLead=null;
  for(let j=0;j+1<boundaries.length;j++){
    const start=boundaries[j],end=boundaries[j+1];
    const active=kept.filter(n=>n.start<=start&&n.end>start);
    const low=active.filter(n=>n.pitch<48).sort((a,b)=>b.velocity-a.velocity||a.pitch-b.pitch||a.source-b.source);
    if(low.length)coverAppend(bass,low[0],start,end);
    const score=n=>n.velocity+.004*(n.pitch-60)-(previousLead===null?0:.01*Math.min(12,Math.abs(n.pitch-previousLead)));
    const upper=active.filter(n=>n.pitch>=48).sort((a,b)=>score(b)-score(a)||b.pitch-a.pitch||a.source-b.source);
    if(!upper.length){previousLead=null;continue;}
    const main=upper[0];previousLead=main.pitch;coverAppend(lead,main,start,end);
    const nearby=upper.slice(1).filter(n=>Math.abs(n.pitch-main.pitch)<=19)
      .sort((a,b)=>Math.abs(a.pitch-main.pitch)-Math.abs(b.pitch-main.pitch)||b.velocity-a.velocity||a.pitch-b.pitch)
      .slice(0,3).sort((a,b)=>a.pitch-b.pitch);
    if(nearby.length){
      let time=start,slot=0;
      while(time<end-1e-9){
        const next=Math.min(end,time+.08);
        coverAppend(accompaniment,nearby[slot%nearby.length],time,next);
        time=next;slot++;
      }
    }
  }
  const hits=[];
  for(const time of percussion.filter(t=>Number.isFinite(t)&&t>=0&&t<duration).sort((a,b)=>a-b)){
    if(!hits.length||time-hits[hits.length-1]>=.07)hits.push(time);
  }
  const strip=list=>list.map(({source,...n})=>n);
  return {duration,lead:strip(lead),accompaniment:strip(accompaniment),bass:strip(bass),percussion:hits};
}

// Entirely synthesized mono output; this API deliberately accepts no source PCM.
export function renderCover(arrangement,sampleRate=COVER_MODEL_RATE){
  const duration=coverDuration(arrangement?.duration);
  if(!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>96000)throw new RangeError('Taxa inválida para sintetizar o Cover beta.');
  const out=new Float32Array(Math.ceil(duration*sampleRate));
  for(const [key,gain] of [['lead',.28],['accompaniment',.16],['bass',.22]]){
    const events=arrangement[key]??[];
    if(!Array.isArray(events)||events.length>16000)throw new RangeError('Arranjo inválido.');
    for(const n of events){
      if(!n||!Number.isInteger(n.pitch)||n.pitch<28||n.pitch>96||!Number.isFinite(n.start)||!Number.isFinite(n.end)||!Number.isFinite(n.velocity))
        throw new RangeError('Nota inválida para síntese.');
      const start=coverClamp(n.start,0,duration),end=coverClamp(n.end,0,duration),frequency=coverHz(n.pitch);
      for(let i=Math.ceil(start*sampleRate);i<Math.min(out.length,Math.ceil(end*sampleRate));i++){
        const age=i/sampleRate-start,remaining=end-i/sampleRate;
        const envelope=Math.max(0,Math.min(1,age/.003,remaining/.006))*(.8+.2*Math.exp(-age/.06));
        const phase=(age*frequency)%1;
        const wave=key==='bass'?1-4*Math.abs(phase-.5):key==='lead'?(phase<.25?.6:-.2):(phase<.5?.35:-.35);
        out[i]+=gain*coverClamp(n.velocity,0,1)*envelope*wave;
      }
    }
  }
  const hits=arrangement.percussion??[];
  if(!Array.isArray(hits)||hits.length>1000)throw new RangeError('Percussão inválida.');
  for(const time of hits){
    if(!Number.isFinite(time)||time<0||time>=duration)throw new RangeError('Ataque inválido.');
    let state=(Math.round(time*sampleRate)^0x9e3779b9)>>>0,previous=0;
    const end=Math.min(duration,time+.055);
    for(let i=Math.ceil(time*sampleRate);i<Math.min(out.length,Math.ceil(end*sampleRate));i++){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      const noise=state/4294967296*2-1,age=i/sampleRate-time;
      const envelope=Math.max(0,Math.min(1,age/.001,(end-i/sampleRate)/.004))*Math.exp(-age/.012);
      out[i]+=.14*(noise-previous)*.5*envelope;previous=noise;
    }
  }
  for(let i=0;i<out.length;i++)out[i]=coverClamp(out[i],-1,1);
  return [out];
}
