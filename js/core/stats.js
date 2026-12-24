import {ordered,isEffective,dayOf,replay} from './engine.js'
import {RULES} from './rules.js'
export function wilson(k,n){
  if(!n)return null
  const z=1.96,p=k/n,d=1+z*z/n,c=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d
  return {lo:Math.max(0,c-h),hi:Math.min(1,c+h)}
}
export function display(k,n){
  const mode=!n?'none':n<10?'count':n<20?'interval':'trend'
  return n<10?{mode,k,n}:{mode,k,n,p:k/n,...wilson(k,n)}
}
function first(events,filter={}){
  return ordered(events).filter(e=>e.kind==='attempt'&&e.try_no===1&&!e.skipped&&
    (typeof filter==='function'?filter(e):Object.entries(filter).every(([k,v])=>v==null||e[k==='skill'?'skill_id':k]===v)))
}
const score=a=>a.filter(x=>x.correct&&!x.hints_used).length
export function trend(events,filter){
  const a=first(events,filter).filter(isEffective),points=[]
  for(let i=10;i<=a.length;i+=10)points.push({...display(score(a.slice(i-10,i)),10),at_ms:a[i-1].at_ms})
  return points
}
export function compare(a,b){
  const [recent,prior]=[a,b].map(x=>first(x).filter(isEffective))
  const days=x=>new Set(x.map(e=>dayOf(e.at_ms))).size
  if([recent,prior].some(x=>x.length<20||days(x)<3)||new Set([...recent,...prior].map(e=>e.skill_id+':'+e.difficulty)).size!==1)return 'insufficient'
  const [x,y]=[recent,prior].map(v=>wilson(score(v),v.length))
  return x.lo>y.hi?'higher':y.lo>x.hi?'lower':'no_difference'
}
export function retention(events){
  const rows=first(events).filter(x=>x.stage==='review')
  return [...RULES.REVIEW_LADDER,RULES.REVIEW_LONG].map(interval=>{
    const a=rows.filter(x=>x.interval_planned===interval)
    return {interval,...display(score(a),a.length),repeated:a.filter(x=>!x.fresh).length}
  })
}
export function errorTop(events,unit){
  const counts=new Map()
  let unclassified=0
  for(const e of first(events,{unit_id:unit?.id??unit}))if(!e.correct){
    if(!e.error_type||e.error_type==='unclassified')unclassified++
    else counts.set(e.error_type,(counts.get(e.error_type)??0)+1)
  }
  return {top:[...counts].map(([id,n])=>({id,n})).sort((a,b)=>b.n-a.n||(a.id<b.id?-1:1)).slice(0,3),unclassified}
}
export function timeSummary(events,filter){
  const a=first(events,filter).filter(e=>e.correct&&e.hidden_ms===0).map(e=>Math.max(0,e.elapsed_ms-e.hidden_ms-e.paused_ms)).sort((x,y)=>x-y)
  const n=a.length
  if(n<10)return {n}
  function q(p){
    const i=(n-1)*p,l=Math.floor(i)
    return a[l]+(a[Math.ceil(i)]-a[l])*(i-l)
  }
  return {n,median:q(.5),q1:q(.25),q3:q(.75),iqr:q(.75)-q(.25)}
}
export function weekly(events){
  const weeks=new Map()
  for(const e of ordered(events))if(e.kind==='attempt'&&e.try_no===1){
    const d=dayOf(e.at_ms),week=d-((d+3)%7+7)%7
    if(!weeks.has(week))weeks.set(week,{week,days:new Set(),n:0})
    const row=weeks.get(week)
    row.days.add(d)
    row.n++
  }
  return [...weeks.values()].map(x=>({...x,days:x.days.size}))
}
// Input: events. Output: [{day, n}] with n = skills in 'stable' status at the end of each day. One linear pass.
export function stableCount(events){
  const days=new Map()
  replay(events,RULES,(state,e)=>{
    let n=0
    for(const id in state.skills)if(state.skills[id].status==='stable')n++
    days.set(dayOf(e.at_ms),n)
  })
  return [...days].map(([day,n])=>({day,n}))
}
