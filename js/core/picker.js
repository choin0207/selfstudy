import {RULES as R} from './rules.js'
import {mastered,newSkill,explain} from './engine.js'
import {buildItem} from './item.js'
const sources=u=>[...u.bank??[],...u.templates??[]]
const ready=(t,k,d)=>mastered(t.skills[k])&&!(t.skills[k].locked_until_day>d)
const findSkill=(t,u,d)=>u.skills.find(({id,requires})=>{
  const s=t.skills[id]
  return !mastered(s)&&!(s?.locked_until_day>d||s?.exhausted_until_day>d)&&requires.every(k=>mastered(t.skills[k]))
})?.id
export function nextStep(t,u,d){
  const a=t.units[u.id],covered=a?.mix_covered??[]
  if(!a?.concept_done&&a?.probe_result!=='pass')return {step:'concept'}
  const skill=findSkill(t,u,d)
  if(skill)return {step:'practice',skill}
  if(u.skills.some(x=>!covered.includes(x.id))&&u.mix_skills.some(set=>set.every(k=>ready(t,k,d))))return {step:'mix'}
  if(u.skills.every(x=>mastered(t.skills[x.id])&&covered.includes(x.id)))return {step:'done'}
  const waits=u.skills.flatMap(({id})=>['locked','exhausted'].map(reason=>({reason,untilDay:t.skills[id]?.[reason+'_until_day']})))
  return {step:'wait',...waits.filter(x=>x.untilDay>d).sort((x,y)=>x.untilDay-y.untilDay)[0]}
}
export function pickReviewSkills(t,d){
  let left=R.REVIEW_DAILY_MAX-(t.reviews[d]??0)
  const result=[]
  for(const [k,s] of Object.entries(t.skills).sort((a,b)=>a[1].due_day-b[1].due_day)){
    if(left<=0||s.due_day==null||s.due_day>d||s.locked_until_day>d||s.review_hold_day===d)continue
    result.push(k)
    left-=R.REVIEW_SET-(s.review_acc[k+':'+s.due_day]?.n??0)
    if(result.length===2)break
  }
  return result
}
export function todayOptions(t,rows,d){
  const options=[],review=pickReviewSkills(t,d),o=t.open_segment
  if(review.length)options.push({kind:'review',skills:review})
  const lower=u=>u.skills.some(x=>t.skills[x.id]?.stop_run>=R.STOP_REPEAT)
  const active=rows.filter(u=>t.units[u.id]).sort((a,b)=>lower(a)-lower(b)||t.units[b.id].last_active_ms-t.units[a.id].last_active_ms)
  const open=active.find(u=>o?.unit_id===u.id&&![o.skill,...o.skills??[]].some(k=>t.skills[k]?.locked_until_day>d))
  const u=open??active.find(x=>['concept','practice','mix'].includes(nextStep(t,x,d).step))
  if(u){
    const step=open?{step:o.stage,skill:o.skill}:nextStep(t,u,d)
    const s=t.skills[step.skill]
    options.push({kind:'resume',unit_id:u.id,...step,restartSupport:s?.locked_until_day!=null?s.support:undefined})
  }
  const subjects=['math','chinese','english','science','physics','chemistry'],grade=t.grade??t.student?.grade??5
  const target=rows.filter(x=>!t.units[x.id]).sort((a,b)=>Math.abs(a.grade-grade)-Math.abs(b.grade-grade)||a.grade-b.grade||subjects.indexOf(a.subject)-subjects.indexOf(b.subject))[0]
  options.push({kind:'pick',target_unit:target?.id??null})
  const best=options.find(x=>x.kind!=='resume'||!lower(u))
  return options.map(x=>({...x,recommended:x===best}))
}
function candidates(t,u,k,ctx,rng,support){
  const rows=[],used=new Set(ctx.used??[])
  for(const source of rng.shuffle(sources(u).filter(x=>x.skill===k))){
    function add(seed){
      const key=source.gen?buildItem(source,{seed,support,theme:ctx.theme}).item_key:source.id
      if(used.has(key))return false
      const prev=t.seen[key],fresh=!prev||ctx.day-prev.day>=R.REPEAT_GAP_DAYS
      rows.push({source,seed,fresh,prev,key,support,difficulty:source.difficulty})
      return fresh
    }
    if(source.gen)for(const p of Object.values(t.seen))if(p.template_id===source.id&&p.seed!=null)add(p.seed)
    for(let i=0;i<(source.gen?20:1);i++)if(add(rng.u32()))break
  }
  return rows
}
export function pickNext(t,u,ctx,rng){
  if((ctx.index??ctx.n??0)>=R.PRACTICE_SEGMENT)return {kind:'segment_end'}
  const k=ctx.skill??findSkill(t,u,ctx.day)
  if(!k)return {kind:'practice_done'}
  const s=t.skills[k]??newSkill(),d=s.difficulty
  if(s.locked_until_day>ctx.day)return {kind:'locked',untilDay:s.locked_until_day,restartSupport:s.support}
  const rows=candidates(t,u,k,ctx,rng,s.support)
  const rank=x=>[d,d-1,d+1].indexOf(x.difficulty)<0?3:[d,d-1,d+1].indexOf(x.difficulty)
  const group=x=>!x.prev?1:t.count-x.prev.index>=R.SUPPORTED_GAP_ITEMS?0:2
  const n=s.evidence.length,want=[3,0].includes((n+1)%5)||n>=7&&explain(t,k).transfer_correct<R.TRANSFER
  const prefer=x=>+(x.source.transfer!==want||want&&x.difficulty<2)
  // a chosen unit may repeat old questions (not evidence) instead of running out
  const row=s.support===3&&!(ctx.free&&!rows.some(x=>x.fresh))?rows.filter(x=>x.fresh).sort((a,b)=>prefer(a)-prefer(b)||rank(a)-rank(b))[0]:
    rows.sort((a,b)=>group(a)-group(b)||(group(a)===2?a.prev.index-b.prev.index:rank(a)-rank(b)))[0]
  return row?{kind:'item',...row}:{kind:'exhausted',untilDay:Math.min(...rows.map(x=>x.prev.day+R.REPEAT_GAP_DAYS))}
}
export function pickReviewItem(t,k,units,ctx,rng){
  const s=t.skills[k],a=s.review_acc[k+':'+s.due_day]
  if(s.review_hold_day===ctx.day||s.locked_until_day>ctx.day||(t.reviews[ctx.day]??0)>=R.REVIEW_DAILY_MAX)return {kind:'set_end'}
  const u=Object.values(units).find(u=>u.skills.some(x=>x.id===k))
  const rows=candidates(t,u,k,{...ctx,used:[...a?.keys??[],...ctx.used??[]]},rng,3)
  const transfer=x=>+(x.source.transfer!==(!a?.transfer&&(a?.n??0)===2))
  const rank=x=>[2,3,1].indexOf(x.difficulty)
  return rows.sort((a,b)=>b.fresh-a.fresh||transfer(a)-transfer(b)||(a.fresh?rank(a)-rank(b):a.prev.index-b.prev.index))[0]??{kind:'set_end'}
}
export function pickProbe(u,rng){
  const used=new Set()
  return Array.from({length:R.PROBE_N},(_,i)=>{
    const k=u.skills[i?u.skills.length-1:0].id
    const pool=rng.shuffle(sources(u).filter(x=>x.skill===k&&!used.has(x.id)))
    const source=pool.find(x=>x.transfer===(i===2)&&x.difficulty===2)??pool.find(x=>x.transfer===(i===2))??pool[0]
    used.add(source.id)
    return {source,seed:rng.u32(),support:3,fresh:true}
  })
}
export function pickExample(u,k,rng){
  return buildItem(rng.pick(sources(u).filter(x=>x.skill===k)),{support:0,seed:rng.u32()})
}
export function pickMixSet(t,u,units,day,rng,open=false){
  const covered=t.units[u.id]?.mix_covered??[],extra=x=>x.skills.some(k=>!covered.includes(k))
  let set=rng.shuffle(u.mix_sets.filter(x=>open||x.skills.every(k=>ready(t,k,day)))).sort((a,b)=>extra(b)-extra(a)||(t.sets[a.id]??-Infinity)-(t.sets[b.id]??-Infinity))[0]
  if(!set)return null
  if(set.gen)set={...set,...set.gen(rng)}
  const oldItems=[]
  for(const v of rng.shuffle(Object.values(units).filter(v=>v.id!==u.id)).sort((a,b)=>(b.subject===u.subject)-(a.subject===u.subject))){
    for(const {id} of v.skills)if(ready(t,id,day)&&oldItems.length<R.MIX_OLD_MAX){
      const row=candidates(t,v,id,{day},rng,3).sort((a,b)=>b.fresh-a.fresh)[0]
      if(row)oldItems.push(row)
    }
  }
  return {set,oldItems,mixed:new Set([...set.items,...oldItems.map(x=>x.source)].map(x=>x.skill)).size>=2}
}
