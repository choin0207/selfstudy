let delta=0
export const deviceNow=()=>Date.now()
export const now=()=>deviceNow()+delta
export const offset=()=>delta
export function setServerTime(ms){
  const d=ms-deviceNow()
  delta=Math.abs(d)>300000?d:0
  return delta
}
export function loadOffset(meta){delta=Number(meta?.offset??meta??0)||0}
