// withMixed(unit, ids) -> unit: set spec.mixed on every fraction answer and step blank of the listed questions.
// ids: template or bank id, or "<mix set id>#<item index from 0>". mixed = the screen adds a whole-or-decimal cell.
const marked=a=>a?.type==='fraction'?{...a,mixed:true}:a
const mark=q=>({...q,answer:marked(q.answer),...q.steps&&{steps:q.steps.map(s=>({...s,blank:marked(s.blank)}))}})
export function withMixed(unit,ids){
  const wanted=new Set(ids)
  for(const source of [...unit.templates,...unit.bank]){
    if(!wanted.has(source.id))continue
    const {gen}=source
    if(gen)source.gen=(...args)=>{const q=gen(...args);return q.answer||q.steps?mark({answer:source.answer,steps:source.steps,...q}):q}
    else Object.assign(source,mark(source))
  }
  for(const set of unit.mix_sets){
    const at=i=>wanted.has(set.id+'#'+i),items=list=>list.map((q,i)=>at(i)?mark(q):q)
    if(!ids.some(id=>id.startsWith(set.id+'#')))continue
    const {gen}=set
    if(gen)set.gen=(...args)=>{const q=gen(...args);return {...q,items:items(q.items)}}
    else set.items=items(set.items)
  }
  return unit
}
