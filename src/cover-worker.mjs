import { setBackend, ready } from '@tensorflow/tfjs';
import { BasicPitch, outputToNotesPoly, noteFramesToTime } from '@spotify/basic-pitch';
import { resampleCoverPCM, detectCoverTransients } from './cover.mjs';

let busy=false;
self.onmessage=async event=>{
  if(busy||event.data?.type!=='transcribe')return;
  busy=true;
  try{
    const {pcm,sampleRate,percussion}=event.data;
    self.postMessage({type:'progress',phase:'loading',progress:0});
    const audio=resampleCoverPCM(pcm,sampleRate);
    if(!await setBackend('cpu'))throw new Error('CPU backend unavailable');
    await ready();
    const frames=[],onsets=[];
    const basicPitch=new BasicPitch('/cover-model/model.json');
    await basicPitch.evaluateModel(audio,(f,o)=>{
      frames.push(...f);onsets.push(...o);
    },progress=>{
      self.postMessage({type:'progress',phase:'inference',progress});
    });
    // Initial benchmark settings; cleanup and voice allocation happen separately.
    const events=noteFramesToTime(outputToNotesPoly(frames,onsets,.40,.30,8));
    const notes=events.map(n=>({
      pitch:n.pitchMidi,
      start:n.startTimeSeconds,
      end:n.startTimeSeconds+n.durationSeconds,
      velocity:n.amplitude
    }));
    const transients=percussion===true?detectCoverTransients(audio,22050):[];
    self.postMessage({type:'result',notes,transients});
  }catch{
    self.postMessage({type:'error',message:'Não consegui carregar o modelo local ou transcrever este trecho. Confira as dependências e reinicie com npm start; tente também um áudio mais simples ou curto. A prévia anterior foi mantida.'});
  }
};
