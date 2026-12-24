// A browser that blocks site data throws on the first touch of storage. Stand-ins that live as long as the page
// keep every screen drawing; `blocked` tells the app to say that nothing can be kept. A refusing IndexedDB is
// handled by the store, which falls back to memory.
export let blocked=false
function stand(){
  const box={}
  return Object.defineProperties(box,{getItem:{value:k=>Object.hasOwn(box,k)?box[k]:null},
    setItem:{value:(k,v)=>{box[k]=String(v)}},removeItem:{value:k=>{delete box[k]}}})
}
if(typeof window!=='undefined'){
  for(const name of ['localStorage','sessionStorage'])try{globalThis[name].getItem('selfstudy:probe')}catch{
    blocked=true
    Object.defineProperty(globalThis,name,{configurable:true,value:stand()})
  }
}
