import {deviceNow,now,offset,setServerTime} from './clock.js'
import {dayOf} from '../core/engine.js'
let status={state:'synced',pending:0,rejected:0,last_sync_ms:null}
export const syncStatus=()=>({...status})
export function storageFailed(){status.state='storage-failed'}
export function pending(){status.state='pending';status.pending++}
const active=new WeakMap()
async function send(store,rpc,name,args){
  const res=await rpc(name,{p_token:store.token,...args})
  if(Number.isFinite(res.server_ms)){
    setServerTime(res.server_ms)
    await store.setMeta('offset',offset())
  }
  if(!res.ok)status.state=({bad_token:'auth-expired',offline:'offline',daily_cap:'pending'})[res.error]??'unreachable'
  return res
}
// SQLSTATE class 22 (data exception) or PostgREST's unreadable body: this record can never be accepted.
const badData=res=>res.error==='bad_request'&&/^(22|PGRST102$)/.test(res.code??'')
export async function flush(store,rpc){
  const rows=await store.unsynced()
  status.pending=rows.length
  status.rejected=(await store.history()).filter(x=>x.rejected).length
  if(rows.length&&await store.getMeta('cap')===dayOf(now())){
    status.state='pending'
    return {ok:false,error:'daily_cap'}
  }
  let held=null
  async function submit(batch){
    const p_events=batch.map(({synced,rejected,seq,effective_at_ms,received_at_ms,...e})=>e)
    const res=await send(store,rpc,'submit_events',{p_events,p_sent_device_ms:deviceNow()})
    if(!res.ok){
      if(res.error==='daily_cap')await store.setMeta('cap',dayOf(now()))
      return res
    }
    const {accepted,duplicate,rejected}=res.data
    await Promise.all([...accepted,...duplicate].map(x=>store.markSynced(x.id,x.effective_at_ms)).concat(rejected.map(x=>store.markRejected(x.id,x.code))))
    status.pending-=batch.length
    return res
  }
  for(let i=0;i<rows.length;i+=50){
    const batch=rows.slice(i,i+50),res=await submit(batch)
    if(res.ok)continue
    if(res.error!=='bad_request')return res
    // One record can make the whole request fail: send them one at a time.
    for(const e of batch){
      const one=await submit([e])
      if(one.ok)continue
      if(badData(one)){
        await store.markRejected(e.event_id,'bad_request')
        status.pending--
      }else if(one.error==='bad_request')held=one
      else return one
    }
  }
  if(held){
    status.state='unreachable'
    return held
  }
  status.rejected=(await store.history()).filter(x=>x.rejected).length
  status.state=rows.length?'flushed':'synced'
  return {ok:true}
}
export async function pull(store,rpc){
  let p_after_seq=await store.getMeta('after')??0
  for(;;){
    const res=await send(store,rpc,'get_events',{p_after_seq,p_limit:500})
    if(!res.ok)return res
    const {events,last_seq,more}=res.data
    await Promise.all(events.map(e=>store.putEvent(e,1)))
    await store.setMeta('after',last_seq)
    if(!more)break
    p_after_seq=last_seq
  }
  status.last_sync_ms=now()
  return {ok:true}
}
export async function syncNow(store,rpc,{timeoutMs}={}){
  async function work(){
    const result=await flush(store,rpc)
    if(!result.ok&&result.error!=='daily_cap')return result
    const read=await pull(store,rpc)
    return result.ok?read:result
  }
  const run=()=>globalThis.navigator?.locks?navigator.locks.request('selfstudy:sync:'+store.student,work):work()
  const job=(active.get(store)??Promise.resolve()).then(run).catch(()=>{storageFailed();return {ok:false,error:'storage-failed'}})
  active.set(store,job)
  if(!timeoutMs)return job
  let timer
  try{return await Promise.race([job,new Promise(resolve=>{timer=setTimeout(()=>resolve({ok:false,error:'unreachable'}),timeoutMs)})])}
  finally{clearTimeout(timer)}
}
