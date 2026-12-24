// Which name this tab is using (local edition). The list of names lives in IndexedDB with the records.
const CURRENT='selfstudy:local-current'
// Output: name text or null. A tab keeps its own choice; a reopened browser takes the last one.
export const current=()=>sessionStorage.getItem(CURRENT)??localStorage.getItem(CURRENT)
export function setCurrent(name){
  try{
    if(name){sessionStorage.setItem(CURRENT,name);localStorage.setItem(CURRENT,name)}
    else{sessionStorage.removeItem(CURRENT);localStorage.removeItem(CURRENT)}
  }catch{}
}
