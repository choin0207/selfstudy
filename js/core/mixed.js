// withMixed(unit, ids) -> unit: set spec.mixed on every fraction answer and step blank of the listed questions.
// ids: template or bank id, or "<mix set id>#<item index from 0>". mixed = the screen adds a whole-or-decimal cell.
export const FRACTION_OR_INTEGER=/最簡分數或整數|整數或最簡分數/
// wholeAsFraction(item) -> item: where the question (prompt, or a step's ask) says "simplest fraction or integer",
// an integer answer is taken as a fraction with the whole-number cell, so the boxes never give the kind away.
export function wholeAsFraction(item){
  const open=a=>a&&(a.type==='int'||a.type==='fraction')?{...a,type:'fraction',form:'reduced',mixed:true}:a
  const all=FRACTION_OR_INTEGER.test(item.prompt??''),steps=item.steps??[]
  if(!all&&!steps.some(s=>FRACTION_OR_INTEGER.test(s.ask??'')))return item
  return {...item,...all&&{answer:open(item.answer)},...item.steps&&{steps:steps.map((s,i)=>
    all&&i===steps.length-1||FRACTION_OR_INTEGER.test(s.ask??'')?{...s,blank:open(s.blank)}:s)}}
}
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
