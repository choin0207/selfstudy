// Data checks of the geometry figures (L6_figures.md). Pure: used by the screen and by dev/check_content.mjs.
// figureProblems(figure) -> string[]: what is wrong with a polygon, sector, grid, solid, net, pie or water figure
//     ([] = drawable).
//     Other types return []. Sizes are in the author's own units; angles in degrees.
export const SHAPE_TYPES=['sector','grid','solid','net','pie','water']
const num=Number.isFinite
const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi
const point=p=>Array.isArray(p)&&num(p[0])&&num(p[1])
const text=v=>v==null||typeof v==='string'
const list=v=>Array.isArray(v)&&v.length>0
const counts=(v,n)=>v==null||Array.isArray(v)&&v.length===n&&v.every(x=>int(x,0,3))
const SOLIDS=['cube','cuboid','prism','pyramid','cylinder','cone','sphere','stack']
const NETS=['cube','cuboid','prism','pyramid','cylinder','cone']

function polygon(d,bad){
  if(!list(d?.shapes))return bad('缺 shapes')
  for(const s of d.shapes){
    if(!Array.isArray(s?.points)||s.points.length<3||!s.points.every(point)){bad('圖形要有至少 3 個有限數座標');continue}
    const n=s.points.length
    if(s.sides!=null&&(!Array.isArray(s.sides)||s.sides.length!==n))bad('sides 數量要等於點數')
    if(!counts(s.ticks,n))bad('ticks 要是每邊一個 0～3')
    if(!counts(s.parallel,n))bad('parallel 要是每邊一個 0～3')
    for(const a of s.angles??[])if(!int(a?.at,0,n-1)||!text(a.label)||a.arcs!=null&&!int(a.arcs,1,3))bad('angles 要有 at（頂點序號）')
  }
  for(const l of d.lines??[])if(!point(l?.from)||!point(l?.to))bad('lines 要有 from、to 座標')
}
function sector(d,bad){
  if(!list(d?.circles)||d.circles.length>4)return bad('circles 要 1～4 個')
  for(const c of d.circles){
    if(c.angle!=null&&!(num(c.angle)&&c.angle>0&&c.angle<360))bad('angle 要在 0 到 360 度之間')
    if(c.parts!=null&&!int(c.parts,2,24))bad('parts 要是 2～24')
    if(c.shaded!=null&&!(c.parts!=null&&int(c.shaded,0,c.parts)))bad('shaded 要搭配 parts，且不超過 parts')
    if(c.angle!=null&&c.parts!=null)bad('angle 和 parts 只能用一個')
    if(c.start!=null&&!num(c.start))bad('start 要是角度')
    if(![c.label,c.radius,c.name].every(text))bad('label、radius、name 要是文字')
  }
}
function grid(d,bad){
  if(!int(d?.cols,2,20)||!int(d?.rows,2,20))return bad('cols、rows 要是 2～20')
  const on=p=>point(p)&&p[0]>=0&&p[0]<=d.cols&&p[1]>=0&&p[1]<=d.rows
  for(const s of d.shapes??[])if(!Array.isArray(s?.points)||s.points.length<2||!s.points.every(on))bad('shapes 的點要在格子裡')
  for(const c of d.cells??[])if(!(int(c?.[0],0,d.cols-1)&&int(c?.[1],0,d.rows-1)))bad('cells 要在格子裡')
  for(const a of d.axes??[])if(!on(a?.from)||!on(a?.to))bad('axes 要有格子裡的 from、to')
  for(const p of d.points??[])if(!on(p)||typeof p[2]!=='string')bad('points 要是 [x, y, 代號]')
}
function solid(d,bad){
  if(!list(d?.solids)||d.solids.length>4)return bad('solids 要 1～4 個')
  for(const s of d.solids){
    if(!SOLIDS.includes(s?.shape)){bad('不認得的立體形狀 '+s?.shape);continue}
    if(s.shape==='cube'||s.shape==='cuboid'){
      const size=s.size??[1,1,1]
      if(!Array.isArray(size)||size.length!==3||!size.every(v=>num(v)&&v>0))bad('size 要是 3 個正數 [長, 寬, 高]')
      else if(s.shape==='cube'&&new Set(size).size>1)bad('cube 的三邊要一樣長')
      else if(s.units&&!size.every(v=>int(v,1,10)))bad('units 要求長寬高是 1～10 的整數')
      if(s.labels!=null&&!(Array.isArray(s.labels)&&s.labels.every(text)))bad('labels 要是 [長, 寬, 高] 文字')
    }
    if((s.shape==='prism'||s.shape==='pyramid')&&!int(s.sides,3,6))bad('sides 要是 3～6')
    if(s.shape==='stack'&&!(list(s.heights)&&s.heights.length<=6&&s.heights.every(r=>list(r)&&r.length<=6&&r.length===s.heights[0].length&&r.every(v=>int(v,0,6)))))
      bad('heights 要是長方形的 0～6 整數表，最大 6×6')
  }
}
function net(d,bad){
  if(!NETS.includes(d?.kind))return bad('不認得的展開圖 kind '+d?.kind)
  if((d.kind==='prism'||d.kind==='pyramid')&&!int(d.sides,3,6))bad('sides 要是 3～6')
  if(d.kind==='cuboid'&&!(Array.isArray(d.size)&&d.size.length===3&&d.size.every(v=>num(v)&&v>0)))bad('size 要是 [長, 寬, 高]')
  if(d.cells!=null&&!(d.kind==='cube'&&list(d.cells)&&d.cells.every(c=>int(c?.[0],0,5)&&int(c?.[1],0,5)&&text(c[2]))))bad('cells 只用在 cube，每格 [欄, 列, 代號]')
  if(d.faces!=null&&!(Array.isArray(d.faces)&&d.faces.every(text)))bad('faces 要是文字清單')
  if(d.labels!=null&&!(Array.isArray(d.labels)&&d.labels.every(text)))bad('labels 要是文字清單')
}
function pie(d,bad){
  const v=d?.slices
  if(!Array.isArray(v)||v.length<2||v.length>8)return bad('slices 要 2～8 個')
  const key=v.every(s=>num(s?.percent)&&s.angle==null)?'percent':v.every(s=>num(s?.angle)&&s.percent==null)?'angle':null
  if(!key)return bad('每一份都要有 percent，或都要有 angle（擇一）')
  if(v.some(s=>s[key]<=0)||Math.abs(v.reduce((n,s)=>n+s[key],0)-(key==='percent'?100:360))>1e-6)
    bad(key==='percent'?'percent 要是正數，合計 100':'angle 要是正數，合計 360')
  if(v.some(s=>typeof s.name!=='string'||!s.name.trim()||[...s.name].length>5))bad('name 要是 1～5 個字')
  if(!v.every(s=>text(s.text)&&[...s.text??''].length<=6))bad('text 要是 6 個字以內的文字')
}
function water(d,bad){
  if(!list(d?.tanks)||d.tanks.length>3)return bad('tanks 要 1～3 個')
  const size=s=>Array.isArray(s)&&s.length===3&&s.every(v=>num(v)&&v>0)
  for(const t of d.tanks){
    if(!size(t?.size)){bad('size 要是 3 個正數 [長, 寬, 高]');continue}
    if(!(num(t.water)&&t.water>0&&t.water<=t.size[2]))bad('water 要大於 0，且不超過容器的高')
    if(t.labels!=null&&!(Array.isArray(t.labels)&&t.labels.every(text)))bad('labels 要是 [長, 寬, 高] 文字')
    if(![t.depth,t.name].every(text))bad('depth、name 要是文字')
    const o=t.object
    if(o!=null&&!(size(o.size)&&o.size.every((v,i)=>v<=t.size[i])&&text(o.label)))bad('object 要有 size [長, 寬, 高]，且放得進容器')
  }
}
const check={polygon,sector,grid,solid,net,pie,water}
export function figureProblems(f){
  if(!check[f?.type])return []
  const out=[],bad=m=>{out.push(f.type+'：'+m)}
  if(typeof f.alt!=='string'||!f.alt.trim())bad('缺 alt')
  try{check[f.type](f.data,bad)}catch{bad('資料格式不對')}
  return out
}
