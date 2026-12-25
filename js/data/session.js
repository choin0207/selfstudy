import {rpc} from './api.js'
import {now,offset,loadOffset} from './clock.js'
import {openStore,clean} from './store.js'
import {syncNow,syncStatus,pending,storageFailed} from './sync.js'
import {isLocal} from './mode.js'
import * as profiles from './profiles.js'
import {catalog,loadUnit} from '../../content/catalog.js'
import {initialState,replay,applyEvent,dayOf,newSkill,flat,mastered} from '../core/engine.js'
import {pickNext,pickMixSet,pickProbe,pickReviewSkills,pickReviewItem,nextStep} from '../core/picker.js'
import {makeRng} from '../core/rng.js'
import {buildItem,feedback} from '../core/item.js'
import {RULES as R} from '../core/rules.js'
const uuid=()=>crypto.randomUUID(),seed=()=>crypto.getRandomValues(new Uint32Array(1))[0]
const key='selfstudy:token',memory=new Map()
let store,user,state=initialState(),draft,events=[],sid=uuid(),seq=0,timer,retries=0
export const getState=()=>state
export const getUser=()=>user
export const getDraft=()=>draft
export const getEvents=()=>events
export const currentItem=()=>draft?.item
export const storageKind=()=>store?.kind
export const pendingCount=async()=>store?(await store.unsynced()).length:0
export {syncStatus}
const slot=d=>d.stage==='review'?'review':'active'
// the local edition has nowhere to send to
const sync=(target,options)=>isLocal()?Promise.resolve({ok:true}):syncNow(target,rpc,options)
function schedule(delay=0){
  if(isLocal())return
  clearTimeout(timer)
  const target=store
  timer=setTimeout(async()=>{
    if(!target||target!==store)return
    const res=await sync(target)
    if(target!==store)return
    if(res.ok)retries=0
    else if(!['bad_token','daily_cap','storage-failed'].includes(res.error))schedule([5000,15000,60000,300000][Math.min(3,retries++)])
  },delay)
}
async function rebuild(){
  events=await store.history()
  state=replay(events).state
  return state
}
export async function refresh(options={}){
  if(!store)return state
  const target=store
  await sync(target,options)
  if(target===store&&!draft?.active)await rebuild()
  return state
}
async function attach(data){
  user=data
  store=memory.get(data.student_id)??await openStore('indexeddb',data.student_id)
  if(store.kind==='memory')memory.set(data.student_id,store)
  store.token=data.token
  if(isLocal())store.owner=data.name
  loadOffset(await store.getMeta('offset'))
  draft=await store.loadDraft(await store.getMeta('slot')??'active')
  sid=draft?.session_id??uuid()
  seq=await store.getMeta('seq')??0
  await rebuild()
  await refresh({timeoutMs:3000})
  return user
}
async function auth(fresh,name,passcode,grade,remember){
  if(typeof name==='object')({name,passcode,grade,remember}=name)
  if(!/^((測試-)?[a-zA-Z0-9\u4e00-\u9fff]+)$/.test(name.normalize('NFKC'))||name.length<2||name.length>12)return {ok:false,error:'invalid_name'}
  if(!/^[0-9]{6}$/.test(passcode))return {ok:false,error:'invalid_passcode'}
  if(fresh&&(!Number.isInteger(grade)||grade<5||grade>9))return {ok:false,error:'invalid_grade'}
  const res=await rpc(fresh?'student_register':'student_login',{p_name:name,p_passcode:passcode,...fresh?{p_grade:grade}:{}})
  if(res.ok){
    const correction=offset()
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
    const storage=remember?localStorage:sessionStorage
    storage.setItem(key,JSON.stringify(res.data))
    await attach(res.data)
    if(!await store.getMeta('offset')){loadOffset(correction);await store.setMeta('offset',correction)}
    await write('session',{action:'start'})
  }
  return res
}
export const register=(name,passcode,grade,remember)=>auth(true,name,passcode,grade,remember)
export const login=(name,passcode,remember)=>auth(false,name,passcode,null,remember)
let lost=()=>{}
// Called when a write finds that another tab cleared the name in use
export const onGone=fn=>{lost=fn}
function failed(err){
  if(err.gone)lost();else storageFailed()
  throw err
}
// The list of names and the records share one database. Output of listNames: [{student_id,name,grade}]
async function device(fn){
  const base=await openStore('indexeddb')
  try{return await fn(base)}finally{base.close()}
}
export async function listNames(){
  // reading the list must not create an empty database: after "clear all" nothing of this site stays
  const found=memory.size?null:await globalThis.indexedDB?.databases?.().catch(()=>null)
  if(found&&!found.some(x=>x.name==='selfstudy'))return []
  return device(base=>base.listNames())
}
export const currentName=()=>profiles.current()
// Local edition: open (or create) the name on this device. Input: name text, grade 5-9 (optional for a used name).
export async function openLocal(name,grade){
  if(store)detach()
  const start=row=>({action:'start',name:row.name,grade:row.grade})
  const row=await device(base=>base.register(name,grade,row=>({kind:'session',event_id:uuid(),skill_id:null,client_at_ms:now(),clock_offset_ms:offset(),
    payload:clean({...start(row),session_id:uuid(),client_seq:0,tz_offset_min:-new Date().getTimezoneOffset()})})))
  profiles.setCurrent(name)
  await attach({...row,token:null})
  if(store.kind==='memory')await write('session',start(row))
  return user
}
export function leaveLocal(){detach();profiles.setCurrent(null)}
// Stored records of one name, without opening that name. Output: event list.
export async function recordsOf(id){
  const s=memory.get(id)??await openStore('indexeddb',id)
  try{return await s.history()}finally{if(!memory.has(id))s.close()}
}
export async function countRecords(){
  let n=await device(base=>base.countAll())
  for(const m of memory.values())n+=await m.count()
  return n
}
// Delete one name's records, unfinished questions and entry in the list; other names are untouched
export async function clearName(id){
  if(user?.student_id===id)leaveLocal()
  const s=memory.get(id)??await openStore('indexeddb',id)
  await s.forget()
  s.close()
  memory.delete(id)
  for(const k of Object.keys(sessionStorage))if(k.startsWith('selfstudy:skip:'+id+':'))sessionStorage.removeItem(k)
}
export const openDraft=async()=>{const d=await store?.loadDraft('active');return d?.active?d:null}
export async function resumeDevice(){
  if(isLocal()){
    const name=profiles.current()
    const row=name&&(await listNames()).find(x=>x.name===name)
    if(!row)return null
    await attach({...row,token:null})
    return user
  }
  const data=JSON.parse(sessionStorage.getItem(key)??localStorage.getItem(key)??'null')
  if(!data)return null
  await attach(data)
  const res=await rpc('student_me',{p_token:user.token})
  if(res.ok)Object.assign(user,res.data)
  return user
}
function detach(){
  clearTimeout(timer)
  store?.close()
  store=user=draft=null
  state=initialState()
  events=[]
  localStorage.removeItem(key)
  sessionStorage.removeItem(key)
}
export async function switchUser(confirm=false){
  if(!store)return {ok:true}
  for(const k of ['active','review']){
    const old=await store.loadDraft(k)
    if(old?.awaitingReason){draft=old;await submitReason(null)}
  }
  await refresh({timeoutMs:3000})
  const n=await pendingCount()
  if(n&&!confirm)return {ok:false,pending:n}
  // Unsent and rejected records exist only here; ask the store, not the in-memory sync status.
  if((await store.history()).every(e=>e.synced))await store.clearStudent()
  const token=user.token
  detach()
  void rpc('student_logout',{p_token:token})
  return {ok:true,pending:n}
}
export async function clearDevice(confirm=false){
  const all=await openStore('indexeddb')
  const n=await countAllPending()
  if(n&&!confirm){all.close();return {ok:false,pending:n}}
  detach()
  await all.clearAll()
  all.close()
  memory.clear()
  for(const storage of [localStorage,sessionStorage])for(const k of Object.keys(storage))if(k.startsWith('selfstudy:'))storage.removeItem(k)
  if(globalThis.indexedDB)await new Promise((resolve,reject)=>{
    const req=indexedDB.deleteDatabase('selfstudy')
    req.onsuccess=resolve
    req.onerror=()=>reject(req.error)
    req.onblocked=resolve
  // storage cannot be opened now, so records from an earlier visit may survive; `kept` lets the page say so
  }).catch(err=>{if(all.kind!=='memory'&&err?.name!=='SecurityError')throw err})
  return all.kind==='memory'?{ok:true,kept:true}:{ok:true}
}
export async function countAllPending(){
  const all=await openStore('indexeddb')
  let n=await all.countPending()
  all.close()
  for(const m of memory.values())n+=(await m.history()).filter(e=>!e.synced).length
  return n
}
async function write(kind,payload,skill_id=null,event_id=uuid()){
  const make=(kind,payload,skill_id,event_id)=>({kind,event_id,skill_id,client_at_ms:now(),clock_offset_ms:offset(),
    payload:clean({...payload,session_id:sid,client_seq:++seq,tz_offset_min:-new Date().getTimezoneOffset()})})
  const e=make(kind,payload,skill_id,event_id)
  let {state:next,adjustments}=applyEvent(state,e)
  const batch=[e]
  for(const {kind,event_id,skill_id,...p} of adjustments){
    const a=make(kind,p,skill_id??skill_idFor(p),event_id)
    batch.push(a)
    next=applyEvent(next,a).state
  }
  try{
    await store.setMeta('seq',seq)
    await store.putEvents(batch)
    events.push(...batch)
    pending()
    state=next
    schedule()
    return adjustments
  }catch(err){failed(err)}
}
const skill_idFor=p=>p.skill??null
// Challenge events carry no unit, skill or segment fields, so replaying them changes no state (DESIGN_L5 8.1)
export const writeChallenge=payload=>write('challenge',payload)
// Unsent challenge input, one draft slot per question (key 'challenge:<q_id>', value {q_version, input}), so one
// question or tab never overwrites another; an unfinished segment has its own slot and is left alone
let typing=Promise.resolve()
export async function challengeInput(q_id,q_version){
  await typing.catch(()=>{})
  const d=await store?.loadDraft('challenge:'+q_id)
  return d?.q_version===q_version?d.input:undefined
}
export function saveChallengeInput(q_id,q_version,input){
  const target=store
  typing=typing.catch(()=>{}).then(async()=>{
    if(!target||target!==store)return
    try{await target.saveDraft({q_version,input},'challenge:'+q_id)}catch(err){failed(err)}
  })
  return typing
}
export async function saveDraft(patch={}){
  if(!draft)return
  Object.assign(draft,patch)
  try{
    await store.saveDraft(draft,slot(draft))
    await store.setMeta('slot',slot(draft))
  }catch(err){failed(err)}
}
const topic=k=>k.split('.')[0]
async function unitsFor(keys){
  return Promise.all([...new Set(keys.map(topic))].map(loadUnit))
}
function material(row,theme){
  const item=buildItem(row.source,{seed:row.seed,support:row.support??3,theme})
  const prev=state.seen[item.item_key]
  item.fresh=row.fresh!==false&&(!prev||dayOf(now())-prev.day>=R.REPEAT_GAP_DAYS)
  return item
}
export async function startSegment(stage,unit,ctx={}){
  if(typeof stage==='object'){ctx=stage;unit=ctx.unit??ctx.unit_id;stage=ctx.stage}
  if(typeof unit==='string')unit=await loadUnit(unit)
  const mode=slot({stage}),old=await store.loadDraft(mode)
  if(old?.active&&(ctx.resume||stage==='review'&&old.day===dayOf(now()))){
    draft=old
    await refresh({timeoutMs:3000})
    await saveDraft()
    return draft
  }
  if(old?.active){
    draft=old
    if(draft.awaitingReason)await submitReason(null)
    await finish('abandoned')
  }
  draft=null
  await refresh({timeoutMs:3000})
  const day=dayOf(now()),rng=makeRng(seed()),theme=ctx.theme??null
  let skill=ctx.skill,skills=[],queue=[],planned_n=R.PRACTICE_SEGMENT,mix_set_id,set_seed,context,links,mixed
  if(stage==='review'){
    skills=pickReviewSkills(state,day)
    if(!skills.length)return null
    unit=await loadUnit(topic(skills[0]))
    planned_n=Math.min(R.REVIEW_DAILY_MAX-(state.reviews[day]??0),skills.reduce((n,k)=>{
      const s=state.skills[k]
      return n+R.REVIEW_SET-(s.review_acc[k+':'+s.due_day]?.n??0)
    },0))
  }else if(stage==='practice'&&ctx.free){
    // the child chose this unit: no order, lock or mastery rule stands in the way
    // all known: the skills take turns, the one practised longest ago first
    const last=k=>Math.max(0,...events.filter(e=>e.skill_id===k&&e.payload?.action==='segment_start'&&e.payload.stage==='practice').map(e=>e.client_at_ms))
    skill=ctx.skill??unit.skills.find(x=>!mastered(state.skills[x.id]))?.id??[...unit.skills].sort((a,b)=>last(a.id)-last(b.id))[0].id
  }else if(stage==='practice'){
    const step=nextStep(state,catalog.find(x=>x.id===unit.id),day)
    if(step.step!=='practice')return {kind:'practice_done',...step}
    skill=step.skill
  }else if(stage==='concept'){
    queue=unit.concept.map(x=>buildItem(x,{seed:seed(),support:0}))
    planned_n=queue.length
  }else if(stage==='probe'){
    if(state.units[unit.id]?.probe_result)return null
    queue=pickProbe(unit,rng).map(x=>material(x,theme))
    planned_n=queue.length
  }else if(stage==='mix'){
    const pool=await unitsFor(Object.keys(state.skills).filter(k=>['stable','provisional'].includes(state.skills[k].status)))
    const mix=pickMixSet(state,unit,pool,day,rng,ctx.free)
    if(!mix)return null
    const {oldItems}=mix
    let {set}=mix
    // A generated set is rebuilt later from the record: generate it from a seed that is stored with each answer
    const source=unit.mix_sets.find(x=>x.id===set.id)
    if(source?.gen){set_seed=seed();set={...source,...source.gen(makeRng(set_seed))}}
    skills=set.skills
    mix_set_id=set.id
    context=set.context
    links=set.links
    mixed=mix.mixed
    queue=set.items.map(source=>material({source,seed:seed(),support:ctx.level},theme))
    oldItems.forEach((x,i)=>queue.splice(i?5:2,0,material({...x,support:ctx.level??x.support},theme)))
    planned_n=queue.length
  }
  const segment_id=uuid(),unit_id=unit.id
  const p={stage,unit_id,skill,skills,segment_id,planned_n,mix_set_id,set_seed}
  // recorded only when the child chose a level, so server records keep their old shape
  if(ctx.level!=null)p.chosen_support=ctx.level
  await write('session',{action:'segment_start',...p},skill)
  draft={...p,free:ctx.free,session_id:sid,day,queue,theme,mixed,context,links,index:0,active:true,results:[]}
  return prepare()
}
async function prepare(){
  const d=draft,day=dayOf(now())
  if(d.index>=d.planned_n||d.stop)return finish(d.stop?'stopped':'completed')
  let item=d.queue[d.index]
  if(d.stage==='practice'){
    const row=pickNext(state,await loadUnit(d.unit_id),{...d,day},makeRng(seed()))
    if(row.kind==='exhausted'){
      d.untilDay=row.untilDay
      await write('session',{action:'exhausted',skill:d.skill,until_day:row.untilDay},d.skill)
      return finish('exhausted')
    }
    if(row.kind!=='item')return finish('stopped')
    item=material(row,d.theme)
  }
  if(d.stage==='review'){
    const k=d.skills.find(k=>pickReviewSkills(state,day).includes(k))
    if(!k)return finish('completed')
    const row=pickReviewItem(state,k,await unitsFor([k]),{day,theme:d.theme},makeRng(seed()))
    if(row.kind==='set_end')return finish('completed')
    item=material(row,d.theme)
  }
  Object.assign(d,{item,started:now(),hidden_ms:0,paused_ms:0,hiddenAt:null,pausedAt:null,
    hints_used:0,step_answers:[],stepIndex:0,try_no:1,answer:null,input:null,awaitingReason:false,answered:false,feedback:null})
  await saveDraft()
  return d
}
let moving,recording
export function nextItem(){
  return moving??=step().finally(()=>{moving=null})
}
async function step(){
  if(!draft?.active||!draft.answered)return draft
  if(!draft.skipped||draft.stage!=='review')draft.index++
  return prepare()
}
export const advance=nextItem
// calls that overlap (double tap) share one write
function record(...args){
  return recording??=save(...args).finally(()=>{recording=null})
}
// True when this segment already holds a first try of this very question (same item key and seed)
const answeredBefore=d=>events.some(e=>{
  if(e.kind!=='attempt')return false
  const x=flat(e)
  return x.try_no===1&&x.segment_id===d.segment_id&&x.item_key===d.item.item_key&&x.seed===d.item.seed
})
async function save(correct,raw,reason_correct,fb,skipped=false,unknown=false){
  const d=draft,i=d.item,k=i.skill,s=state.skills[k]??newSkill()
  const u=await loadUnit(d.stage==='review'||d.stage==='mix'?topic(k):d.unit_id)
  const p={segment_id:d.segment_id,subject:u.subject,grade:u.grade,unit_id:u.id,codes:u.codes,stage:d.stage,
    mix_set_id:d.mix_set_id,skill_difficulty:s.difficulty,raw_answer:raw,correct,try_no:d.try_no,hints_used:d.hints_used,
    skipped,unknown,reason_correct,error_type:fb?.errorType,elapsed_ms:Math.max(0,now()-d.started),
    hidden_ms:d.hidden_ms,paused_ms:d.paused_ms,rule_version:R.version,content_version:u.version??1,input_mode:d.input_mode??'keyboard'}
  for(const key of ['template_id','template_version','seed','params','item_key','theme','transfer','fresh','passage_id','prompt_text','answer_text','difficulty','support'])p[key]=i[key]
  if(i.support===2)p.step_answers=d.step_answers
  // only the items of the generated set itself (old-skill items in the same segment are rebuilt on their own)
  if(d.set_seed!=null&&i.template_id.startsWith(d.mix_set_id+'.'))p.set_seed=d.set_seed
  if(d.stage==='review'){
    p.review_set_id=k+':'+s.due_day
    p.interval_planned=R.REVIEW_LADDER[s.review_index]??R.REVIEW_LONG
    p.interval_actual=dayOf(now())-s.due_day+p.interval_planned
  }
  // a stale draft (reload between the two writes) must not add a second first try
  const twice=d.try_no===1&&answeredBefore(d)
  const changes=twice?[]:await write('attempt',p,k)
  d.stop=changes.find(x=>x.rule==='stop')||(twice&&state.skills[k]?.locked_until_day>dayOf(now()))||d.stop
  if(d.try_no===1&&!d.results.some(x=>x.item_key===p.item_key&&x.seed===p.seed))d.results.push(p)
  d.skipped=skipped&&d.try_no===1
  d.awaitingReason=false
  d.answered=true
  if(!correct&&!skipped&&!unknown&&i.support!==0&&i.support!==2&&!d.stop&&d.stage!=='probe')d.try_no=2
  await saveDraft({feedback:fb})
  return {...fb,correct,adjustments:changes,stop:d.stop,answered:true}
}
export async function submit(raw){
  const d=draft,i=d.item
  if(d.stage==='concept'){
    const correct=raw===i.check.answer
    await write('concept',{unit_id:d.unit_id,segment_id:d.segment_id,card_id:i.id,seed:i.seed,correct,try_no:d.try_no})
    d.answered=correct||d.try_no===2
    if(!d.answered)d.try_no++
    await saveDraft()
    return {correct,answered:d.answered,result:{correct,status:'ok'}}
  }
  if(i.support===2)return submitStep(raw)
  const fb=feedback(i,raw,d.try_no)
  if(fb.result.status==='invalid')return fb
  if(i.support===1&&fb.result.correct&&d.try_no===1){
    await saveDraft({awaitingReason:true,answer:raw,feedback:fb})
    return fb
  }
  return record(fb.result.correct,raw,i.support===0?fb.result.correct:null,fb)
}
export async function submitStep(raw){
  const d=draft,i=d.item,j=d.stepIndex
  const prev=d.step_answers[j],fb=feedback(i,raw,prev?2:1,{stepIndex:j})
  if(fb.result.status==='invalid')return fb
  const a=d.step_answers[j]??={name:i.steps[j].name,raw:[],first_correct:fb.result.correct}
  a.raw.push(raw)
  if(fb.result.correct||prev)d.stepIndex++
  d.awaitingReason=d.stepIndex===i.steps.length
  if(d.awaitingReason)d.answer=raw
  await saveDraft({feedback:fb})
  return {...fb,next:d.awaitingReason?'reason':fb.next}
}
export async function submitReason(raw){
  const d=draft
  if(!d.awaitingReason)return
  const correct=raw==null?null:raw===d.item.reason.answer
  const fb={...d.feedback,result:{status:'ok',correct},next:'continue'}
  return record(d.step_answers.every(x=>x.first_correct),d.answer,correct,fb)
}
export const skip=(unknown=false)=>record(false,null,null,{next:'continue'},true,unknown)
export async function openHint(){await saveDraft({hints_used:draft.hints_used+1});return draft.hints_used}
async function action(action,extra={}){
  return write('session',{action,segment_id:draft?.segment_id,unit_id:draft?.unit_id,stage:draft?.stage,...extra})
}
export async function pause(){
  if(!draft?.active||draft.pausedAt!=null)return
  await saveDraft({pausedAt:now()})
  await action('pause')
}
// True when this device holds the unfinished segment (one started on another device cannot be continued here)
export async function hasDraft(segment_id){
  const d=await store.loadDraft('active')
  return !!d?.active&&d.segment_id===segment_id
}
export async function resume(mode='active'){
  draft=await store.loadDraft(mode)
  if(draft?.pausedAt!=null){
    await saveDraft({paused_ms:draft.paused_ms+Math.max(0,now()-draft.pausedAt),pausedAt:null})
    await action('resume')
  }
  return draft
}
export const rate=rating=>action('segment_rating',{rating})
export async function finish(reason='completed'){
  if(reason==='end'||reason==='rest'){await action(reason);return draft}
  if(!draft?.active)return draft
  if(draft.awaitingReason)await submitReason(null)
  await action('segment_end',{reason,skills:draft.skills})
  draft.active=false
  draft.reason=reason
  await store.clearDraft(slot(draft))
  await rebuild()
  return draft
}
if(typeof window!=='undefined'){
  window.addEventListener('online',()=>refresh())
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)void refresh()
    if(!draft?.active||draft.pausedAt!=null)return
    if(document.hidden)void saveDraft({hiddenAt:now()})
    else if(draft.hiddenAt!=null)void saveDraft({hidden_ms:draft.hidden_ms+Math.max(0,now()-draft.hiddenAt),hiddenAt:null})
  })
  setInterval(()=>{if(store&&syncStatus().pending)schedule()},60000)
}
