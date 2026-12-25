import {blocked} from './safe.js'
import {isLocal} from './mode.js'
const names=['events','drafts','meta']
// Name rows of the local edition live in `meta` under this prefix (student ids are UUIDs, so nothing collides)
const NAME='~name:',nameRange=()=>IDBKeyRange.bound(NAME,NAME+'\uffff')
const memoryNames=new Map()
// Another tab cleared this name: nothing more may be written under it
const gone=()=>Object.assign(new Error('name cleared'),{stale:true,gone:true})
// PostgreSQL jsonb refuses NUL and lone surrogates. Input: any JSON value. Output: a copy that it accepts.
export function clean(v){
  // toWellFormed needs iOS 16.4: the same result by hand (with the u flag only a lone surrogate matches \p{Cs})
  if(typeof v==='string')return (v.toWellFormed?.()??v.replace(/\p{Cs}/gu,'\uFFFD')).replaceAll('\0','')
  if(Array.isArray(v))return v.map(clean)
  if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,clean(x)]))
  return v
}
export async function openStore(kind='indexeddb',student=''){
  let db,closed=false,api
  const connect=()=>new Promise((resolve,reject)=>{
    const req=indexedDB.open('selfstudy',1)
    req.onupgradeneeded=()=>names.forEach(n=>req.result.createObjectStore(n))
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>{
      const open=req.result
      // another tab is deleting the database: let go, and connect again on the next use
      open.onversionchange=()=>{open.close();if(db===open)db=null}
      resolve(open)
    }
  })
  const link=async()=>{
    if(closed)throw new Error('closed')
    return db??=await connect()
  }
  if(kind==='indexeddb'&&blocked&&isLocal())kind='memory'
  if(kind==='indexeddb')try{await link()}catch{kind='memory'}
  const durable=kind==='indexeddb'
  const memory=Object.fromEntries(names.map(n=>[n,new Map()]))
  const prefix=student+':'
  function run(name,method,key='',value){
    const k=prefix+key
    if(!durable){
      const map=memory[name]
      if(method==='get')return Promise.resolve(structuredClone(map.get(k)))
      if(method==='getAll'||method==='all')return Promise.resolve(structuredClone([...map.values()]))
      if(method==='put')map.set(k,structuredClone(value))
      else if(method==='delete')map.delete(k)
      else map.clear()
      return Promise.resolve()
    }
    return link().then(open=>new Promise((resolve,reject)=>{
      const tx=open.transaction(name,method.startsWith('get')?'readonly':'readwrite')
      const os=tx.objectStore(name)
      const range=method==='all'?undefined:IDBKeyRange.bound(prefix,prefix+'\uffff')
      const req=method==='all'?os.getAll():method==='put'?os.put(value,k):method==='purge'?os.delete(range):
        method==='clear'?os.clear():os[method](method==='getAll'?range:k)
      tx.oncomplete=()=>resolve(req.result)
      tx.onabort=()=>reject(tx.error)
    }))
  }
  // One read-write transaction over several stores. work(get store, set result, abort with error)
  const atomic=(stores,work)=>link().then(open=>new Promise((resolve,reject)=>{
    const tx=open.transaction(stores,'readwrite',{durability:'strict'})
    let result,failure
    tx.oncomplete=()=>resolve(result)
    tx.onabort=()=>reject(failure??tx.error??new Error('aborted'))
    work(n=>tx.objectStore(n),v=>{result=v},e=>{failure=e;tx.abort()})
  }))
  // Writes of a local name: allowed only while its name row still points here, checked in the same transaction
  function owned(list){
    if(!durable){
      if(memoryNames.get(api.owner)?.student_id!==student)return Promise.reject(gone())
      return Promise.all(list.map(([name,key,value])=>run(name,'put',key,value)))
    }
    return atomic([...new Set(['meta',...list.map(x=>x[0])])],(os,done,fail)=>{
      const req=os('meta').get(NAME+api.owner)
      req.onsuccess=()=>{
        if(req.result?.student_id!==student)return fail(gone())
        try{for(const [name,key,value] of list)os(name).put(value,prefix+key)}catch(err){fail(err)}
      }
    })
  }
  const write=(name,key,value)=>api.owner?owned([[name,key,value]]):run(name,'put',key,value)
  // Name row and its first record in one transaction, so neither exists without the other.
  // Input: name, grade, record(row) returning the first event. Output: the row (the existing one when the name is used)
  function register(name,grade,record){
    const fill=old=>({student_id:old?.student_id??crypto.randomUUID(),name,grade:grade??old?.grade})
    if(!durable){
      const row=fill(memoryNames.get(name))
      memoryNames.set(name,row)
      return Promise.resolve(row)
    }
    return atomic(['meta','events'],(os,done,fail)=>{
      const req=os('meta').get(NAME+name)
      req.onsuccess=()=>{
        try{
          const row=fill(req.result),e=record(row)
          os('meta').put(row,NAME+name)
          os('events').put({...e,synced:0},row.student_id+':'+e.event_id)
          done(row)
        }catch(err){fail(err)}
      }
    })
  }
  // Every name on this device. Records whose name row is missing get it back from their first record.
  function listNames(){
    if(!durable)return Promise.resolve([...memoryNames.values()])
    return atomic(['meta','events'],(os,done)=>{
      const req=os('meta').getAll(nameRange())
      req.onsuccess=()=>{
        const rows=req.result,ids=new Set(rows.map(r=>r.student_id)),used=new Set(rows.map(r=>r.name))
        done(rows)
        const walk=os('events').openCursor()
        walk.onsuccess=()=>{
          const c=walk.result
          if(!c)return
          const id=String(c.key).split(':')[0],p=c.value.payload
          if(p?.action==='start'&&p.name&&!ids.has(id)&&!used.has(p.name)){
            const row={student_id:id,name:p.name,grade:p.grade}
            ids.add(id);used.add(p.name);rows.push(row)
            os('meta').put(row,NAME+p.name)
          }
          c.continue()
        }
      }
    })
  }
  // Delete one name: its row, records, unfinished questions and counters, all or nothing
  function forget(){
    if(!durable){
      for(const [n,row] of memoryNames)if(row.student_id===student)memoryNames.delete(n)
      return Promise.all(names.map(n=>run(n,'purge')))
    }
    return atomic(names,os=>{
      for(const n of names)os(n).delete(IDBKeyRange.bound(prefix,prefix+'\uffff'))
      const walk=os('meta').openCursor(nameRange())
      walk.onsuccess=()=>{
        const c=walk.result
        if(!c)return
        if(c.value.student_id===student)c.delete()
        c.continue()
      }
    })
  }
  const history=()=>run('events','getAll')
  async function mark(id,fields){
    const e=await run('events','get',id)
    if(e)await run('events','put',id,{...e,...fields})
  }
  return api={register,listNames,forget,count:async()=> (await run('events','getAll')).length,countAll:async()=> (await run('events','all')).length,
    countPending:async()=> (await run('events','all')).filter(e=>!e.synced).length,kind,student,history,close:()=>{closed=true;db?.close();db=null},
    putEvent:(e,synced=0)=>run('events','put',e.event_id,{...e,synced}),
    // all or nothing: a record and the adjustments derived from it must not be separated by a reload
    putEvents:list=>api.owner?owned(list.map(e=>['events',e.event_id,{...e,synced:0}])):
      !durable?Promise.all(list.map(e=>run('events','put',e.event_id,{...e,synced:0}))):link().then(open=>new Promise((resolve,reject)=>{
      const tx=open.transaction('events','readwrite')
      tx.oncomplete=()=>resolve()
      tx.onabort=()=>reject(tx.error??Error('aborted'))
      try{for(const e of list)tx.objectStore('events').put({...e,synced:0},prefix+e.event_id)}catch(err){tx.abort();reject(err)}
    })),
    unsynced:async()=> (await history()).filter(x=>!x.synced&&!x.rejected).sort((a,b)=>a.client_at_ms-b.client_at_ms||a.payload.client_seq-b.payload.client_seq),
    markSynced:(id,effective_at_ms)=>mark(id,{synced:1,effective_at_ms}),
    markRejected:(id,rejected)=>mark(id,{rejected}),
    saveDraft:(v,key='active')=>write('drafts',key,v),
    loadDraft:(key='active')=>run('drafts','get',key),
    clearDraft:(key='active')=>run('drafts','delete',key),
    getMeta:k=>run('meta','get',k),setMeta:(k,v)=>write('meta',k,v),
    clearStudent:()=>Promise.all(names.map(n=>run(n,'purge'))),
    clearAll:()=>{memoryNames.clear();return Promise.all(names.map(n=>run(n,'clear')))}}
}
