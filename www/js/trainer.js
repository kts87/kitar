// Match absolute pitches. A microphone cannot identify which string produced them.
export function makeRound(notes, direction) {
  const up = [...notes].sort((a,b)=>a.midi-b.midi);
  const targets = direction==='down' ? up.reverse() :
    direction==='both' ? up.concat(up.slice(0,-1).reverse()) : up;
  return {targets, index:0, misses:0, timed:0, onBeat:0};
}
export function grade(round,midi,offset=null){
  const target=round.targets[round.index];
  if(!target)return;
  if(target.midi!==midi){ round.misses++; return 'miss'; }
  round.index++;
  if(offset==null)return 'correct';
  round.timed++;
  if(Math.abs(offset)>0.09)return 'offbeat';
  round.onBeat++;
  return 'correct';
}
export function summary(round){
  const accuracy=round.index/Math.max(1,round.index+round.misses);
  const rhythm=round.timed ? round.onBeat/round.timed : null;
  return {accuracy:Math.round(accuracy*100),rhythm:rhythm==null?null:Math.round(rhythm*100),
    advance:round.index>0 && round.index===round.targets.length && round.timed===round.index && accuracy>=.9 && rhythm>=.8};
}
