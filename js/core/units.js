// Order of the unit list (local edition). Pure.
// listParts(rows, outline) -> [{part, rows}]: rows = catalog rows of one grade and subject; outline = content/outline.js
//     {unitId:{part?, code?, after?:[unitId]}}. Math comes in PARTS order, other subjects as one part with part ''.
//     Inside a part: by curriculum code, then catalog order; a unit listed in `after` always comes first.
export const PARTS=['數與量','圖形','代數','資料']
const numbers=code=>String(code??'').split('-').slice(1).map(Number)
const byCode=(a,b)=>{
  if(!a||!b)return 0
  const x=numbers(a),y=numbers(b)
  return x[0]-y[0]||a[0].localeCompare(b[0])||x[1]-y[1]
}
function inOrder(rows,outline){
  const sorted=[...rows].sort((a,b)=>byCode(outline[a.id]?.code,outline[b.id]?.code))
  const at=new Map(sorted.map(r=>[r.id,r])),seen=new Set(),out=[]
  const put=row=>{
    if(seen.has(row.id))return
    seen.add(row.id) // marked first: a circular `after` cannot loop
    for(const id of outline[row.id]?.after??[])if(at.has(id))put(at.get(id))
    out.push(row)
  }
  sorted.forEach(put)
  return out
}
// unitStatus(events) -> {done:Set, seen:Set} of unit ids. events = stored {kind,payload} records.
// done: at least one question answered (a skip is not an answer); seen: opened in any way.
export function unitStatus(events){
  const done=new Set(),seen=new Set()
  for(const {kind,payload:p={}} of events){
    const id=kind==='challenge'?p.challenge_unit:p.unit_id
    if(!id)continue
    seen.add(id)
    if(kind==='attempt'&&!p.skipped||kind==='challenge'&&p.action==='answer')done.add(id)
  }
  return {done,seen}
}
// firstDo(id, outline, rows, done) -> ids of the units taught before `id` that sit under another list heading,
// are registered (in rows = the catalog) and have not been done. The same heading is already ordered.
export function firstDo(id,outline,rows,done){
  return (outline[id]?.after??[]).filter(x=>rows.some(r=>r.id===x)&&outline[x]?.part!==outline[id].part&&!done.has(x))
}
export function listParts(rows,outline){
  const part=r=>r.subject==='math'?outline[r.id]?.part??'其他':''
  const names=[...new Set(rows.map(part))].sort((a,b)=>(PARTS.indexOf(a)+1||9)-(PARTS.indexOf(b)+1||9))
  return names.map(name=>({part:name,rows:inOrder(rows.filter(r=>part(r)===name),outline)}))
}
