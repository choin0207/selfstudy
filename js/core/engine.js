import {RULES} from './rules.js'
import {catalog} from '../../content/catalog.js'
export const dayOf = ms=>Math.floor((ms+28800000)/86400000)
export const mastered = s=>['provisional','stable'].includes(s?.status)
const runs=()=>({up_run:0,down_run:0,diff_window:[]})
const episode=()=>({episode_n:0,episode_effective:0,streak:0,episode_best_streak:0})
export function newSkill(r=RULES){
  return {status:'new',support:0,difficulty:r.START_DIFFICULTY,...runs(),...episode(),
    evidence:[],locked_until_day:null,exhausted_until_day:null,stop_run:0,review_index:0,
    due_day:null,provisional_day:null,pass_count:0,last_pass_day:null,review_acc:{},review_hold_day:null,skip_run:0}
}
export function initialState(){
  return {skills:{},units:{},open_segment:null,open_review:null,seen:{},count:0,wrong:{},reviews:{},sets:{}}
}
export function flat(e){
  return {...e.payload,...e,at_ms:e.effective_at_ms??e.at_ms??e.client_at_ms}
}
export function isEffective(event){
  const e=event.payload?flat(event):event
  return !!(e.kind==='attempt'&&e.try_no===1&&e.support===3&&e.hints_used===0&&!e.skipped&&e.stage!=='probe'&&e.fresh&&!e.voided)
}
function order(a,b){
  for(const key of ['at_ms','client_at_ms','session_id','client_seq','event_id']){
    const x=a[key]??0,y=b[key]??0
    if(x!==y)return x<y?-1:1
  }
  return 0
}
export function ordered(events){
  const unique=new Map()
  for(const e of events)if(!unique.has(e.event_id))unique.set(e.event_id,flat(e))
  const list=[...unique.values()].sort(order)
  for(const c of list)if(c.kind==='correction'){
    const e=unique.get(c.target_id)
    if(e?.kind==='attempt'){
      e.voided=c.action==='void'
      if(!e.voided)e.correct=c.correct
    }
  }
  return list.filter(e=>!e.voided)
}
const good=a=>a.filter(x=>x.correct).length
const transfers=a=>good(a.filter(x=>x.transfer))
export function explain(state,skill){
  const {evidence:a,status,due_day,locked_until_day,stop_run}=state.skills[skill]??newSkill()
  const w=a.slice(-RULES.WINDOW)
  return {n:a.length,w_n:w.length,w_correct:good(w),transfer_correct:transfers(w),status,due_day,locked_until_day,stop_run}
}
function mastery(s,r){
  if(!['learning','needs_review'].includes(s.status))return
  const w=s.evidence.slice(-r.WINDOW),f=w.slice(-r.FAST_STREAK)
  if(good(f)===r.FAST_STREAK&&transfers(f)>=r.FAST_TRANSFER)return 'fast'
  if(s.evidence.length>=r.MASTERY_MIN_N&&good(w)>=r.ACC*w.length&&good(w.slice(-3))>=r.LAST3&&transfers(w)>=r.TRANSFER)return 'general'
}
function reduce(t,e,r,out){
  if(e.voided||['adjust','correction'].includes(e.kind))return
  const day=dayOf(e.at_ms),id=e.skill_id??e.skill,uid=e.unit_id,seg=e.segment_id
  const get=k=>Object.hasOwn(t.skills,k)?t.skills[k]:(t.skills[k]=newSkill(r))
  const s=id?get(id):null
  function change(field,after,rule,reason=rule,key=id,extra={}){
    const target=get(key),before=target[field]
    if(before===after)return
    target[field]=after
    out.push({event_id:[e.event_id,rule,key,field].join(':'),kind:'adjust',skill_id:key,
      rule_version:r.version,rule,reason,skill:key,field,before,after,...extra})
  }
  if(e.kind==='override'&&s){
    if(e.field==='unlock')s.locked_until_day=null
    else if(['support','difficulty'].includes(e.field)||e.field==='due_day'&&s.due_day!=null&&e.value>=day)s[e.field]=e.value
    Object.assign(s,runs())
    return
  }
  const slot=e.stage==='review'||t.open_review?.segment_id===seg&&seg!=null?'open_review':'open_segment'
  const open=t[slot]
  const unit=uid??(open?.segment_id===seg?open?.unit_id:null)
  const u=unit&&unit!=='__proto__'?(Object.hasOwn(t.units,unit)?t.units[unit]:(t.units[unit]={concept_done:false,probe_result:null,mix_covered:[],probe:[]})):null
  if(u)u.last_active_ms=e.at_ms
  if(e.kind==='session'){
    if(e.action==='segment_start'){
      t[slot]={stage:e.stage,segment_id:seg,unit_id:uid,skill:id,planned_n:e.planned_n,skills:e.skills,mix_set_id:e.mix_set_id,n:0}
      t.wrong[seg]=0
      // A restarted probe is judged only on its own answers.
      if(e.stage==='probe'&&u&&!u.probe_result)u.probe=[]
      // The child chose the level (local edition): it is where this segment starts, not an adjustment or evidence.
      if(Number.isInteger(e.chosen_support)){
        for(const k of [id,...e.skills??[]])if(k&&Object.hasOwn(t.skills,k))Object.assign(t.skills[k],{locked_until_day:null,exhausted_until_day:null})
        if(e.stage==='practice'&&s)Object.assign(s,runs(),{support:e.chosen_support})
      }
    }
    if(e.action==='exhausted'&&s)s.exhausted_until_day=e.until_day
    if(e.action==='segment_end'&&open?.segment_id===seg){
      if(e.reason==='completed'&&u){
        if(open.stage==='concept')u.concept_done=true
        if(open.stage==='mix')u.mix_covered=[...new Set([...u.mix_covered,...(open.skills??e.skills??[])])]
      }
      t[slot]=null
    }
    return
  }
  if(e.kind!=='attempt'||e.try_no!==1||!s)return
  if(open?.segment_id===seg&&open&&(!e.skipped||e.stage!=='review'))open.n++
  t.seen[e.item_key]={day,index:++t.count,seed:e.seed,template_id:e.template_id}
  if(e.mix_set_id)t.sets[e.mix_set_id]=e.at_ms
  if(e.stage==='probe'&&u){
    if(u.probe_result)return
    u.probe.push(e.correct&&!e.skipped&&!e.unknown)
    if(u.probe.length===r.PROBE_N){
      u.probe_result=u.probe.every(Boolean)?'pass':'fail'
      if(u.probe_result==='pass')for(const key of e.skills??catalog.find(x=>x.id===uid)?.skills.map(x=>x.id)??[id]){
        change('support',3,'probe','pass',key)
        change('difficulty',r.START_DIFFICULTY,'probe','pass',key)
      }
    }
    return
  }
  const practice=e.stage==='practice',effective=isEffective(e)
  if(practice){
    if(s.status==='new')s.status='learning'
    s.episode_n++
    if(effective){
      s.episode_effective++
      s.streak=e.correct?s.streak+1:0
      s.episode_best_streak=Math.max(s.streak,s.episode_best_streak)
    }
  }
  if(effective&&e.difficulty>=2)s.evidence.push({correct:e.correct,transfer:e.transfer})
  if(e.skipped){
    if(++s.skip_run===r.SKIP_NOTICE)out.push({kind:'session',action:'skip_notice',skill:id,event_id:e.event_id+':skip_notice'})
  }else{
    s.skip_run=0
    t.wrong[seg]=e.correct?0:(t.wrong[seg]??0)+1
  }
  const pass=mastery(s,r),eligible=!mastered(s)&&!pass
  const stop=eligible&&s.episode_effective>=r.STOP_NO_STREAK_N&&s.episode_best_streak<r.STOP_STREAK?'no_streak':
    t.wrong[seg]>=r.STOP_WRONG_RUN?'three_wrong':eligible&&s.episode_n>=r.EPISODE_MAX?'episode_max':null
  if(stop){
    change('locked_until_day',day+1,'stop',stop,id,{n:s.episode_n})
    change('support',Math.min(1,s.support),'stop',stop)
    Object.assign(s,episode(),runs(),{skip_run:0})
    t[slot]=null
    if(!mastered(s))change('stop_run',s.stop_run+1,s.stop_run+1>=r.STOP_REPEAT?'suggest_lower':'stop',stop)
  }
  if(e.stage==='review'){
    const key=e.review_set_id??id+':'+s.due_day
    const a=s.review_acc[key]??={n:0,k:0,keys:[],swaps:0,transfer:false}
    if(a.day!==day)Object.assign(a,{day,swaps:0})
    a.keys.push(e.item_key)
    if(e.skipped){
      if(++a.swaps>r.REVIEW_SWAP_MAX)s.review_hold_day=day
      return
    }
    t.reviews[day]=(t.reviews[day]??0)+1
    a.transfer||=e.transfer
    if(e.correct&&!e.hints_used)a.k++
    if(++a.n===r.REVIEW_SET){
      const ok=a.k>=r.REVIEW_PASS,why=ok?'pass':'fail'
      const update=(f,v)=>change(f,v,'review',why,id,{k:a.k,n:a.n})
      // The top rung is the long interval, so one failure always steps back to 35 days.
      update('review_index',Math.min(r.REVIEW_LADDER.length,Math.max(0,s.review_index+(ok?1:-1))))
      update('due_day',day+(r.REVIEW_LADDER[s.review_index]??r.REVIEW_LONG))
      delete s.review_acc[key]
      if(!ok){
        update('status','needs_review')
        Object.assign(s,episode(),{pass_count:0,evidence:[]})
      }else if(s.status==='needs_review'){
        update('status','provisional')
        Object.assign(s,{provisional_day:day,pass_count:0,stop_run:0})
      }else if(s.status==='provisional'&&day>s.provisional_day&&day!==s.last_pass_day){
        s.last_pass_day=day
        if(++s.pass_count>=r.STABLE_PASSES)update('status','stable')
      }
      return
    }
  }
  if(stop||e.skipped)return
  if(practice){
    const up=e.correct&&(e.support===3?!e.hints_used:e.reason_correct===true)
    s.up_run=up?s.up_run+1:0
    s.down_run=!e.correct?s.down_run+1:0
    const before=[s.support,s.difficulty]
    if(s.up_run>=r.SUPPORT_UP&&s.support<3)change('support',s.support+1,'support','up')
    else if(s.down_run>=r.SUPPORT_DOWN){
      if(s.support)change('support',s.support-1,'support','down')
      else change('difficulty',Math.max(1,s.difficulty-1),'difficulty','down')
    }else if(effective&&e.difficulty===s.difficulty){
      s.diff_window.push(+e.correct)
      if(s.diff_window.length>r.DIFF_WINDOW)s.diff_window.shift()
      if(s.diff_window.length===r.DIFF_WINDOW){
        const k=s.diff_window.reduce((x,y)=>x+y,0)
        change('difficulty',Math.min(3,Math.max(1,s.difficulty+(k>=r.DIFF_UP?1:k<=r.DIFF_DOWN?-1:0))),'difficulty',k>=r.DIFF_UP?'up':'down',id,{k,n:r.DIFF_WINDOW})
      }
    }
    if(before[0]!==s.support||before[1]!==s.difficulty)Object.assign(s,runs())
  }
  if(pass){
    change('status','provisional','mastery',pass)
    Object.assign(s,{provisional_day:day,pass_count:0,stop_run:0})
    if(s.due_day==null)change('due_day',day+r.REVIEW_LADDER[0],'mastery',pass)
  }
}
// each(state, event) observes the live state after every event; it must not keep or change it.
export function replay(events,r=RULES,each){
  const state=initialState(),adjustments=[]
  for(const e of ordered(events)){
    reduce(state,e,r,adjustments)
    each?.(state,e)
  }
  return {state,adjustments}
}
export function applyEvent(previous,event,r=RULES){
  const state=structuredClone(previous),adjustments=[]
  reduce(state,flat(event),r,adjustments)
  return {state,adjustments}
}
