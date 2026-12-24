import {rpc} from './api.js'
import {clean} from './store.js'
export {adminSignIn} from './api.js'
async function call(name,args={}){
  const jwt=sessionStorage.getItem('selfstudy:admin')
  if(!jwt)return {ok:false,error:'bad_token'}
  const res=await rpc('admin_'+name,args,{jwt})
  if(res.error==='bad_token')sessionStorage.removeItem('selfstudy:admin')
  return res
}
export const listStudents=()=>call('list_students')
export const siteStatus=()=>call('site_status')
export const setRegistration=p_open=>call('set_registration',{p_open})
export const updateGrade=(p_student,p_grade)=>call('update_student',{p_student,p_grade})
export const deleteStudent=(p_student,p_confirm_name)=>call('delete_student',{p_student,p_confirm_name})
export const resetPasscode=(p_student,p_passcode)=>call('reset_passcode',{p_student,p_passcode})
export const override=(p_student,p_payload,p_kind='override')=>call('add_event',{p_student,p_event_id:crypto.randomUUID(),p_payload:clean(p_payload),p_kind})
export async function loadStudent(p_student){
  const events=[]
  let p_after_seq=0
  for(;;){
    const res=await call('get_events',{p_student,p_after_seq,p_limit:500})
    if(!res.ok)return res
    events.push(...res.data.events)
    if(!res.data.more)return {...res,data:events}
    p_after_seq=res.data.last_seq
  }
}
