// Data checks of the geometry figures (L6_figures.md). Pure: used by the screen and by dev/check_content.mjs.
// figureProblems(figure) -> string[]: what is wrong with a polygon, sector, grid, solid, net, pie or water figure
//     ([] = drawable).
//     Other types return []. Sizes are in the author's own units; angles in degrees.
export const SHAPE_TYPES=['sector','grid','solid','net','pie','water','plane','histogram','views','geometry']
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
    if(c.only!=null&&!(c.only===true&&c.angle!=null))bad('only 要搭配 angle')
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
  for(const l of d.labels??[])if(!on(l)||typeof l[2]!=='string')bad('labels 要是 [x, y, 文字]')
  for(const f of d.frames??[])if(!(Array.isArray(f)&&f[2]>0&&f[3]>0&&on(f)&&on([f[0]+f[2],f[1]+f[3]])))bad('frames 要是格子裡的 [x, y, 寬, 高]')
}
function histogram(d,bad){
  const e=d?.edges,n=d?.counts
  if(!(list(n)&&n.length<=10&&n.every(v=>Number.isInteger(v)&&v>=0)))return bad('counts 要是 1～10 個非負整數（次數）')
  if(!(Array.isArray(e)&&e.length===n.length+1&&e.every(num)&&e.every((v,i)=>!i||v>e[i-1])))bad('edges 要是遞增的組界，比 counts 多 1 個')
  if(d.unknown!=null&&!int(d.unknown,0,n.length-1))bad('unknown 要是長條序號')
  if(![d.xlabel,d.ylabel].every(text))bad('xlabel、ylabel 要是文字')
}
function views(d,bad){
  const matrix=(m,hi)=>list(m)&&m.length<=6&&list(m[0])&&m[0].length<=6&&m.every(r=>Array.isArray(r)&&r.length===m[0].length&&r.every(v=>int(v,0,hi)))
  if(d?.heights!=null){if(!matrix(d.heights,6))bad('heights 要是長方形的 0～6 整數表');return}
  if(!(list(d?.views)&&d.views.length<=3&&d.views.every(v=>typeof v?.name==='string'&&matrix(v.cells,1))))bad('views 要是 1～3 個 {name, cells}（cells 是 0/1 表），或給 heights')
}
function geometry(d,bad){
  const lines=d?.lines??[],points=d?.points??[],axes=d?.axes??[],shapes=d?.shapes??[],right=d?.right??[]
  if(!lines.length&&!shapes.length)return bad('要有 lines 或 shapes')
  const two=l=>point(l?.from)&&point(l?.to)&&(l.from[0]!==l.to[0]||l.from[1]!==l.to[1])
  for(const l of lines)if(!(two(l)&&['segment','ray','line'].includes(l.kind)&&text(l.label)))bad('lines 要有不同的 from、to 和 kind（segment、ray、line）')
  for(const p of points)if(!point(p)||!text(p[2]))bad('points 要是 [x, y, 名稱]')
  for(const a of axes)if(!(two(a)&&text(a.label)))bad('axes 要有 from、to')
  for(const s of shapes)if(!(Array.isArray(s)&&s.length>=3&&s.every(point)))bad('shapes 每個要有 3 個以上的點')
  for(const r of right)if(!(point(r?.at)&&point(r.a)&&point(r.b)))bad('right 要有 at、a、b 三點')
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
    if(s.shape==='prism'&&s.base!=null)base(s,bad)
    else if((s.shape==='prism'||s.shape==='pyramid')&&!int(s.sides,3,6))bad('sides 要是 3～6')
    if(s.shape==='cylinder'&&s.size!=null&&!(Array.isArray(s.size)&&s.size.length===2&&s.size.every(v=>num(v)&&v>0)))bad('cylinder 的 size 要是 [半徑, 高]')
    if(s.shape==='stack'&&!(list(s.heights)&&s.heights.length<=6&&s.heights.every(r=>list(r)&&r.length<=6&&r.length===s.heights[0].length&&r.every(v=>int(v,0,6)))))
      bad('heights 要是長方形的 0～6 整數表，最大 6×6')
  }
}
// prism over a given convex polygon: base [[x, depth]], height, labels.edges per base side
function base(s,bad){
  const b=s.base
  if(!Array.isArray(b)||b.length<3||b.length>6||!b.every(point))return bad('base 要是 3～6 個 [x, 深] 座標')
  const turns=b.map((p,i)=>{const q=b[(i+1)%b.length],r=b[(i+2)%b.length];return Math.sign((q[0]-p[0])*(r[1]-q[1])-(q[1]-p[1])*(r[0]-q[0]))})
  if(turns.some(t=>!t||t!==turns[0]))bad('base 要是凸多邊形')
  if(!(num(s.height)&&s.height>0))bad('height 要是正數')
  const edges=s.labels?.edges
  if(edges!=null&&!(Array.isArray(edges)&&edges.length===b.length&&edges.every(text)))bad('labels.edges 要是每邊一個文字（不標寫 null）')
  if(!text(s.labels?.height))bad('labels.height 要是文字')
  if(s.right!=null&&!int(s.right,0,b.length-1))bad('right 要是直角頂點序號')
  const a=s.altitude
  if(a!=null&&!(point(a.from)&&point(a.to)&&text(a.label)))bad('altitude 要有 from、to、label')
}
function plane(d,bad){
  const range=r=>Array.isArray(r)&&r.length===2&&r.every(Number.isInteger)&&r[0]<=0&&r[1]>=0&&r[1]-r[0]>=2&&r[1]-r[0]<=20
  if(!range(d?.x)||!range(d?.y))return bad('x、y 要是 [最小, 最大] 整數，包含 0，長度 2～20')
  const within=p=>point(p)&&p[0]>=d.x[0]&&p[0]<=d.x[1]&&p[1]>=d.y[0]&&p[1]<=d.y[1]
  for(const p of d.points??[])if(!within(p)||!text(p[2]))bad('points 要是範圍內的 [x, y, 名稱]')
  const lines=d.lines??[]
  if(lines.length>4)bad('lines 最多 4 條')
  for(const l of lines){
    if(![l?.a,l?.b,l?.c].every(num)||!l.a&&!l.b){bad('lines 要是 {a, b, c}，代表 ax + by = c');continue}
    if(!text(l.label)||!text(l.name))bad('lines 的 label、name 要是文字')
    // the four corners must not all lie on one side
    const side=d.x.flatMap(x=>d.y.map(y=>Math.sign(l.a*x+l.b*y-l.c)))
    if(side.every(v=>v>0)||side.every(v=>v<0))bad('直線在圖的範圍外')
  }
  if(!(d.points??[]).length&&!lines.length)bad('要有 points 或 lines')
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
const check={polygon,sector,grid,solid,net,pie,water,plane,histogram,views,geometry}
export function figureProblems(f){
  if(!check[f?.type])return []
  const out=[],bad=m=>{out.push(f.type+'：'+m)}
  if(typeof f.alt!=='string'||!f.alt.trim())bad('缺 alt')
  try{check[f.type](f.data,bad)}catch{bad('資料格式不對')}
  return out
}
