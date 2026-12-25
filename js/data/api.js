import {CONFIG} from '../../config.js'
import {setServerTime} from './clock.js'
// AbortSignal.timeout needs iOS 16
function deadline(ms){
  if(AbortSignal.timeout)return AbortSignal.timeout(ms)
  const control=new AbortController()
  setTimeout(()=>control.abort(),ms)
  return control.signal
}
async function request(path,args,jwt,auth=false){
  if(globalThis.navigator?.onLine===false)return {ok:false,error:'offline'}
  try{
    const headers={apikey:CONFIG.publishableKey,'Content-Type':'application/json'}
    if(jwt)headers.Authorization='Bearer '+jwt
    const res=await fetch(CONFIG.url+path,{method:'POST',headers,body:JSON.stringify(args),signal:deadline(15000)})
    if(res.status===401&&jwt)return {ok:false,error:'bad_token'}
    if(auth&&res.status===400)return {ok:false,error:'bad_credentials'}
    if(res.status===400)return {ok:false,error:'bad_request',code:(await res.json().catch(()=>null))?.code}
    if(!res.ok)throw Error()
    if(path.endsWith('/ping'))return {ok:true}
    const data=await res.json()
    if(auth&&data.access_token)return {ok:true,data}
    if(typeof data.ok!=='boolean'||!Number.isFinite(data.server_ms)||(data.ok?!('data' in data):!data.error))throw Error()
    setServerTime(data.server_ms)
    return data
  }catch{return {ok:false,error:'unreachable'}}
}
export const rpc=(name,args={},options={})=>request('/rest/v1/rpc/'+name,args,options.jwt)
export async function adminSignIn(email,password){
  const res=await request('/auth/v1/token?grant_type=password',{email,password},null,true)
  if(res.ok)sessionStorage.setItem('selfstudy:admin',res.data.access_token)
  return res
}
