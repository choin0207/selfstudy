// Data figures of DESIGN 4.1: number_line, fraction_bar, coord, bar_chart, line_chart, tree, right_triangle, table.
// Data shapes (math units: CSS pixels in a 343-wide viewBox, so text stays 14px on a 375px phone):
//   fraction_bar [[filled,parts],...]   line_chart/coord [[x,y,label?],...]   table [[cell,...],...] (first row = header)
//   line_chart/coord write point values only with figure.showValues===true
//   number_line [value | [value,label],...]   bar_chart [[label,value],...]   right_triangle [leg,leg,hypotenuse]
//   polygon {shapes:[{points:[[x,y,'A'],...],sides:['6 公分',null,...]}],lines?:[{from:[x,y,'D'],to:[x,y,'E'],label,shape?}]}
//     y points up; sides[i] labels the edge from point i to the next; a line belongs to lines[].shape, else to the first
//     shape containing its middle. All shapes share one scale and stand side by side.
//   tree [label, child, child, ...] where a child is a label or another such array
// sector, grid, solid, net and the polygon marks (angles, ticks, parallel, dashed, right): see L6_figures.md
import {el,stack,p,note,table} from './dom.js'
import {figureProblems,SHAPE_TYPES} from '../core/figures.js'
import {shapeDrawers} from './shapes.js'
const W=343
function canvas(height,alt){
  const node=mk('svg',{viewBox:'0 0 '+W+' '+height,width:'100%',role:'img','aria-label':alt,style:'max-width:480px;max-height:'+Math.max(240,height)+'px'})
  const line=(x1,y1,x2,y2,color='text',size=2)=>node.append(mk('line',{x1,y1,x2,y2,stroke:'var(--'+color+')','stroke-width':size}))
  const text=(x,y,t,anchor='middle')=>node.append(mk('text',{x,y,'text-anchor':anchor,'font-size':14,fill:'var(--text)',stroke:'var(--bg)','stroke-width':4,'paint-order':'stroke'},t))
  const dot=(x,y)=>node.append(mk('circle',{cx:x,cy:y,r:5,fill:'var(--primary)'}))
  const rect=(x,y,width,h,fill='none')=>node.append(mk('rect',{x,y,width,height:h,fill,stroke:'var(--text)','stroke-width':2}))
  return {node,line,text,dot,rect}
}
function mk(tag,attrs,content){
  const n=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v)
  if(content!=null)n.textContent=content
  return n
}
const tidy=v=>+v.toFixed(10)
const multiple=(v,step)=>Math.abs(v/step-Math.round(v/step))<1e-9
// Evenly spaced axis: the smallest 1/2/5 step giving at most 6 intervals (4-7 grid lines); integer data never gets a fractional step
export function axis(values,low=Math.min(0,...values)){
  const high=Math.max(...values,low+1),base=values.every(Number.isInteger)?1:10**Math.floor(Math.log10((high-low)/6))
  for(let k=base;;k*=10)for(const step of [k,2*k,5*k]){
    const from=Math.floor(tidy(low/step)),to=Math.ceil(tidy(high/step))
    if(to-from<=6)return {step,from:tidy(from*step),to:tidy(to*step),ticks:Array.from({length:to-from+1},(_,i)=>tidy((from+i)*step))}
  }
}
// Unlabelled in-between lines so values off the labelled ticks still sit on a line (only when lines stay 6px apart)
function minor(a,values,scale){
  if(values.every(v=>multiple(v,a.step)))return []
  for(const parts of [2,4,5,10]){
    const s=a.step/parts
    if(s*scale>=6&&values.every(v=>multiple(v,s)))return Array.from({length:Math.round((a.to-a.from)/s)+1},(_,i)=>tidy(a.from+i*s))
  }
  return []
}
// Number of values that are on no drawn line: those figures need showValues:true to be readable
const offGrid=(a,values,scale)=>{const fine=minor(a,values,scale);return values.filter(v=>!multiple(v,a.step)&&!fine.includes(v)).length}
// Optional axis names with units (figure.xlabel, figure.ylabel): the viewBox grows above and below, the plot is unchanged
function axisNames(node,{xlabel,ylabel}){
  if(!xlabel&&!ylabel)return node
  const [,,,height]=node.getAttribute('viewBox').split(' ').map(Number),top=ylabel?24:0,total=height+top+(xlabel?24:0)
  node.setAttribute('viewBox','0 '+-top+' '+W+' '+total)
  node.style.maxHeight=Math.max(240,total)+'px'
  const name=(x,y,t,anchor)=>node.append(mk('text',{x,y,'text-anchor':anchor,'font-size':14,'font-weight':'bold',fill:'var(--text)'},t))
  if(ylabel)name(4,-7,'縱軸：'+ylabel,'start')
  if(xlabel)name(W/2,height+17,'橫軸：'+xlabel,'middle')
  return node
}
const draw={
  fraction_bar(data,alt){
    const c=canvas(data.length*76,alt)
    data.forEach(([filled,parts],row)=>{
      const y=row*76+24,w=(W-4)/parts
      c.text(2,y-8,'第 '+(row+1)+' 條：分成 '+parts+' 格，塗 '+filled+' 格','start')
      for(let i=0;i<parts;i++){
        const x=2+i*w
        c.rect(x,y,w,48,i<filled?'var(--soft)':'var(--surface)')
        // hatching marks filled cells without relying on colour
        if(i<filled)for(let k=8;k<w+48;k+=10)c.line(x+Math.max(0,k-48),y+Math.min(48,k),x+Math.min(w,k),y+Math.max(0,k-w),'text',1)
      }
    })
    return c.node
  },
  line_chart:(data,alt,f)=>plane(data,alt,true,f),
  coord:(data,alt,f)=>plane(data,alt,false,f),
  bar_chart(data,alt){
    const values=data.map(d=>+d[1]),a=axis(values),c=canvas(220,alt),left=44,w=(W-left-8)/data.length
    const y=v=>180-156*(v-a.from)/(a.to-a.from)
    for(const v of a.ticks){c.line(left,y(v),W-8,y(v),'line',1);c.text(left-8,y(v)+5,v,'end')}
    data.forEach(([label,v],i)=>{
      const x=left+i*w+w/2,width=Math.min(32,w-8)
      c.rect(x-width/2,y(v),width,y(a.from)-y(v),'var(--soft)')
      c.text(x,y(v)-6,v);c.text(x,i%2&&w<56?214:198,label)
    })
    c.line(left,12,left,180);c.line(left,y(a.from),W-8,y(a.from))
    return c.node
  },
  number_line(data,alt){
    // an entry is a value, [value, label], or a mark {at, open?, ray?:'left'|'right', label?} (solutions of inequalities)
    const marks=data.filter(d=>d&&typeof d==='object'&&!Array.isArray(d))
    const points=data.filter(d=>!marks.includes(d)).map(d=>Array.isArray(d)?d:[d,d])
    const values=[...points.map(d=>+d[0]),...marks.map(m=>+m.at)]
    // every mark keeps a unit of line beside it, two on the side its ray runs
    const room=side=>marks.map(m=>+m.at+(m.ray===side?2:1)*(side==='left'?-1:1))
    const low=Math.floor(Math.min(0,...values,...room('left'))),top=Math.ceil(Math.max(...values,...room('right'))),high=top>low?top:low+1
    const c=canvas(100,alt),x=v=>24+(v-low)*(W-48)/(high-low||1)
    c.line(8,48,W-8,48)
    const step=Math.max(1,Math.ceil((high-low)*28/(W-48)))
    const minus=t=>String(t).replace(/^-(?=\d)/,'−')
    for(let v=low;v<=high;v+=step){c.line(x(v),40,x(v),56);c.text(x(v),76,minus(v))}
    for(const [v,label] of points){c.dot(x(+v),48);c.text(x(+v),28,minus(label))}
    // rays are thick and end in an arrow head; circles go on top, hollow = the end value is not included
    for(const m of marks)if(m.ray){
      const end=m.ray==='left'?4:W-4,back=m.ray==='left'?12:-12
      c.line(x(+m.at),48,end+back,48,'primary',6)
      c.node.append(mk('path',{d:'M'+end+',48L'+(end+back)+',39L'+(end+back)+',57Z',fill:'var(--primary)'}))
    }
    for(const m of marks){
      c.node.append(mk('circle',{cx:x(+m.at),cy:48,r:8,fill:m.open?'var(--bg)':'var(--primary)',stroke:'var(--primary)','stroke-width':3.5}))
      c.text(x(+m.at),28,minus(m.label??m.at))
    }
    return c.node
  },
  right_triangle([a,b,h],alt){
    const c=canvas(220,alt)
    c.line(70,30,70,180);c.line(70,180,280,180);c.line(70,30,280,180)
    c.line(70,164,86,164);c.line(86,164,86,180)
    c.text(62,110,a,'end');c.text(175,204,b);c.text(186,94,h,'start')
    return c.node
  },
  tree(data,alt){
    const depth=n=>Array.isArray(n)?1+Math.max(0,...n.slice(1).map(depth)):1
    const leaves=n=>Array.isArray(n)&&n.length>1?n.slice(1).reduce((s,x)=>s+leaves(x),0):1
    const c=canvas(depth(data)*64,alt),unit=W/leaves(data)
    function place(n,left,level){
      const x=left+leaves(n)*unit/2,y=level*64+28
      c.text(x,y,Array.isArray(n)?n[0]:n)
      let at=left
      for(const child of Array.isArray(n)?n.slice(1):[]){
        c.line(x,y+8,at+leaves(child)*unit/2,y+44,'line')
        place(child,at,level+1);at+=leaves(child)*unit
      }
    }
    place(data,0,0)
    return c.node
  }
}
Object.assign(draw,shapeDrawers({canvas,mk,W}))
// Line chart (connected points) or coordinate plane (square units). Values are written only with figure.showValues.
function plane(data,alt,connect,f={}){
  const xs=data.map(d=>+d[0]),ys=data.map(d=>+d[1])
  // a line chart starts near its first x (e.g. months 5-10); a coordinate plane keeps the origin and one step for both axes
  let ax=connect?axis(xs,Math.min(...xs)):axis(xs),ay=axis(ys)
  if(!connect){
    const step=Math.max(ax.step,ay.step)
    const widen=values=>{const from=Math.floor(Math.min(0,...values)/step),to=Math.max(Math.ceil(Math.max(...values)/step),from+1)
      return {step,from:from*step,to:to*step,ticks:Array.from({length:to-from+1},(_,i)=>tidy((from+i)*step))}}
    ax=widen(xs);ay=widen(ys)
  }
  let sx=(W-68)/(ax.to-ax.from),sy=168/(ay.to-ay.from)
  if(!connect)sx=sy=Math.min(sx,200/(ay.to-ay.from))
  const top=16,bottom=top+sy*(ay.to-ay.from),left=44,right=left+sx*(ax.to-ax.from)
  const c=canvas(bottom+36,alt),x=v=>left+sx*(v-ax.from),y=v=>bottom-sy*(v-ay.from)
  for(const v of minor(ax,xs,sx))c.line(x(v),top,x(v),bottom,'surface-2',1)
  for(const v of minor(ay,ys,sy))c.line(left,y(v),right,y(v),'surface-2',1)
  for(const v of ax.ticks){c.line(x(v),top,x(v),bottom,'line',1);c.text(x(v),bottom+24,v)}
  for(const v of ay.ticks){c.line(left,y(v),right,y(v),'line',1);c.text(left-8,y(v)+5,v,'end')}
  const zeroX=ax.from<=0&&ax.to>=0?x(0):left,zeroY=ay.from<=0&&ay.to>=0?y(0):bottom
  c.line(zeroX,top-4,zeroX,bottom+4);c.line(left-4,zeroY,right+8,zeroY)
  data.forEach(([px,py],i)=>{
    if(connect&&i)c.line(x(data[i-1][0]),y(data[i-1][1]),x(px),y(py),'primary',3)
    c.dot(x(px),y(py))
  })
  // labels go last so later line segments never cross them
  data.forEach(([px,py,label])=>{
    const value=f.showValues?(connect?py:'('+px+'，'+py+')'):null,t=label??value
    if(t!=null)c.text(Math.min(Math.max(x(px),left+14),W-36),y(py)-9,t)
  })
  c.node.dataset.offGrid=f.showValues?0:offGrid(ax,xs,sx)+offGrid(ay,ys,sy)
  return c.node
}
// --- polygon -------------------------------------------------------------------------------------------------
const GAP=76 // px between shapes: keeps a side label visibly with its own shape
const finite=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])
export const validPolygon=d=>Array.isArray(d?.shapes)&&d.shapes.length>0&&
  d.shapes.every(s=>Array.isArray(s?.points)&&s.points.length>=3&&s.points.every(finite))&&
  (d.lines==null||Array.isArray(d.lines)&&d.lines.every(l=>finite(l?.from)&&finite(l?.to)))
const inside=([x,y],poly)=>poly.reduce((hit,[x1,y1],i)=>{
  const [x2,y2]=poly[(i+1)%poly.length]
  return (y1>y)!==(y2>y)&&x<(x2-x1)*(y-y1)/(y2-y1)+x1?!hit:hit
},false)
// True when segment a-b enters the box [left,top,right,bottom] (Liang-Barsky clipping)
function crosses([ax,ay],[bx,by],[l,t,r,b]){
  let from=0,to=1
  for(const [d,q] of [[ax-bx,ax-l],[bx-ax,r-ax],[ay-by,ay-t],[by-ay,b-ay]]){
    if(!d){if(q<0)return false;continue}
    const u=q/d
    if(d<0)from=Math.max(from,u);else to=Math.min(to,u)
  }
  return from<=to
}
const unit=([x,y])=>{const n=Math.hypot(x,y)||1;return [x/n,y/n]}
// Marks are short line pieces (arcs included), so labels can keep clear of them too. Positions in screen px.
function sideMarks(a,b,ticks,arrows){
  const [ux,uy]=unit([b[0]-a[0],b[1]-a[1]]),out=[]
  const at=(share,along,across)=>[a[0]+(b[0]-a[0])*share+ux*along-uy*across,a[1]+(b[1]-a[1])*share+uy*along+ux*across]
  const tickAt=arrows?.34:.5
  for(let i=0;i<ticks;i++){const s=(i-(ticks-1)/2)*5;out.push([at(tickAt,s,-6),at(tickAt,s,6)])}
  // arrows of parallel sides point the same way whatever the order of the vertices
  const way=ux>1e-9||Math.abs(ux)<=1e-9&&uy<0?1:-1
  for(let i=0;i<arrows;i++){
    const s=(i-(arrows-1)/2)*7,share=ticks?.66:.5
    out.push([at(share,s-way*4,-6),at(share,s+way*2,0)],[at(share,s+way*2,0),at(share,s-way*4,6)])
  }
  return out
}
// Right-angle square at `at`, one side along `u`, the other turned toward `centre`
function square(at,u,centre,size=11){
  let v=[-u[1],u[0]]
  if((centre[0]-at[0])*v[0]+(centre[1]-at[1])*v[1]<0)v=[u[1],-u[0]]
  const p=[at[0]+u[0]*size,at[1]+u[1]*size],q=[p[0]+v[0]*size,p[1]+v[1]*size],r=[at[0]+v[0]*size,at[1]+v[1]*size]
  return [[p,q],[q,r]]
}
// Arc (or right-angle square) of the inside angle at one vertex
function angleMark(points,{at:i,right,arcs=1}){
  const at=points[i],n=points.length,sides=[points[(i+n-1)%n],points[(i+1)%n]]
  const [u,v]=sides.map(p=>unit([p[0]-at[0],p[1]-at[1]]))
  const from=Math.atan2(u[1],u[0]),turn=(Math.atan2(v[1],v[0])-from+4*Math.PI)%(2*Math.PI)
  const inner=sweep=>inside([at[0]+3*Math.cos(from+sweep/2),at[1]+3*Math.sin(from+sweep/2)],points)
  const sweep=inner(turn)?turn:turn-2*Math.PI,middle=from+sweep/2,toward=[Math.cos(middle),Math.sin(middle)]
  if(right){
    const p=[at[0]+u[0]*12,at[1]+u[1]*12],q=[p[0]+v[0]*12,p[1]+v[1]*12],r=[at[0]+v[0]*12,at[1]+v[1]*12]
    return {at,toward,radius:12,marks:[[p,q],[q,r]]}
  }
  const radius=Math.min(20,.4*Math.min(...sides.map(p=>Math.hypot(p[0]-at[0],p[1]-at[1])))),marks=[]
  for(let k=0;k<arcs;k++){
    const r=radius-k*4,steps=12,dots=Array.from({length:steps+1},(_,j)=>[at[0]+r*Math.cos(from+sweep*j/steps),at[1]+r*Math.sin(from+sweep*j/steps)])
    for(let j=0;j<steps;j++)marks.push([dots[j],dots[j+1]])
  }
  return {at,toward,radius,marks}
}
// Screen positions of everything for one scale: segments, label boxes (placed greedily clear of lines and each other)
function layout({shapes,lines=[]},scale){
  const owner=l=>{
    if(shapes[l.shape])return l.shape
    const mid=[(l.from[0]+l.to[0])/2,(l.from[1]+l.to[1])/2]
    return Math.max(0,shapes.findIndex(s=>inside(mid,s.points)))
  }
  const groups=shapes.map((s,i)=>({...s,lines:lines.filter(l=>owner(l)===i)}))
  const all=g=>[...g.points,...g.lines.flatMap(l=>[l.from,l.to])]
  const tall=Math.max(...groups.map(g=>Math.max(...all(g).map(p=>p[1]))-Math.min(...all(g).map(p=>p[1]))))*scale
  let left=0
  const segments=[],edges=[],cuts=[],corners=[],dashed=new Set(),marks=[],angles=[]
  for(const g of groups){
    const xs=all(g).map(p=>p[0]),ys=all(g).map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys),at=left
    const screen=([x,y])=>[at+(x-x0)*scale,tall-(y-y0)*scale]
    const points=g.points.map(screen),centre=[0,1].map(k=>points.reduce((n,p)=>n+p[k],0)/points.length)
    points.forEach((a,i)=>{
      const b=points[(i+1)%points.length]
      segments.push([a,b]);edges.push({a,b,points,text:g.sides?.[i]})
      corners.push({at:a,text:g.points[i][2],points,around:[points.at(i-1),b]})
      marks.push(...sideMarks(a,b,g.ticks?.[i]??0,g.parallel?.[i]??0))
    })
    for(const angle of g.angles??[]){
      const found=angleMark(points,angle)
      if(found){marks.push(...found.marks);angles.push({text:angle.label,...found})}
    }
    for(const l of g.lines){
      const a=screen(l.from),b=screen(l.to)
      const piece=[a,b]
      segments.push(piece);cuts.push({a,b,points,text:l.label})
      if(l.dashed)dashed.add(piece)
      if(l.right)marks.push(...square(b,unit([a[0]-b[0],a[1]-b[1]]),centre))
      for(const [end,name] of [[a,l.from[2]],[b,l.to[2]]])corners.push({at:end,text:name,points,around:null,centre})
    }
    left+=(Math.max(...xs)-x0)*scale+GAP
  }
  const placed=[]
  let clashes=0
  // distance from point p to segment a-b
  const reach=([px,py],[ax,ay],[bx,by])=>{
    const dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1)))
    return Math.hypot(px-ax-t*dx,py-ay-t*dy)
  }
  // true when one segment lies along the other (a piece of an edge and the whole edge), so they never compete for a label
  const along=(s,t)=>s.every(e=>reach(e,t[0],t[1])<.75)||t.every(e=>reach(e,s[0],s[1])<.75)
  // own: the segment a length label belongs to; the label must end up nearer to it than to any other line
  function place(text,candidates,own,vertex){
    if(text==null||text==='')return
    // box of the drawn text at font-size 14: capitals are wider than digits; the line box is 18 high
    const w=Array.from(String(text)).reduce((n,c)=>n+(c.charCodeAt(0)>255?14:/[A-Z]/.test(c)?12:8.5),0),h=18
    let best
    for(const spot of candidates){
      const [x,y]=spot(w,h),box=[x-w/2,y-h/2,x+w/2,y+h/2]
      const mine=own?reach([x,y],own[0],own[1]):0
      const cost=10*placed.filter(o=>box[0]<o.box[2]+2&&box[2]>o.box[0]-2&&box[1]<o.box[3]+1&&box[3]>o.box[1]-1).length+
        3*segments.filter(([a,b])=>crosses(a,b,box)).length+2*marks.filter(([a,b])=>crosses(a,b,box)).length+
        (own&&segments.some(s=>!along(own,s)&&reach([x,y],s[0],s[1])<=mine+2)?6:0)+
        // an angle size must stay nearer to its own corner than to any other, or it reads as the other angle
        (vertex&&corners.some(c=>c.around&&Math.hypot(c.at[0]-vertex[0],c.at[1]-vertex[1])>1&&
          Math.hypot(x-c.at[0],y-c.at[1])<Math.hypot(x-vertex[0],y-vertex[1])+4)?20:0)
      if(!best||cost<best.cost)best={text,x,y,box,cost}
      if(!cost)break
    }
    if(best.cost)clashes++
    placed.push(best)
  }
  // name of a point: just off the point, on the outer side
  function name(c){
    let [dx,dy]=c.around?unit(c.around.map(n=>unit([c.at[0]-n[0],c.at[1]-n[1]])).reduce((a,b)=>[a[0]+b[0],a[1]+b[1]])):
      unit([c.at[0]-c.centre[0],c.at[1]-c.centre[1]])
    if(c.around&&inside([c.at[0]+dx*6,c.at[1]+dy*6],c.points)){dx=-dx;dy=-dy}
    place(c.text,[13,18,25,34].flatMap(d=>[0,35,-35,70,-70,110,-110].map(deg=>()=>{
      const r=deg*Math.PI/180
      return [c.at[0]+d*(dx*Math.cos(r)-dy*Math.sin(r)),c.at[1]+d*(dx*Math.sin(r)+dy*Math.cos(r))]
    })))
  }
  // beside a segment: try several spots along it, pushed out just far enough for the box to clear the line
  function beside({a,b,points,text},sides){
    let [nx,ny]=unit([b[1]-a[1],a[0]-b[0]])
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2]
    if(inside([mid[0]+nx*4,mid[1]+ny*4],points)){nx=-nx;ny=-ny}
    place(text,[0,7,15,26].flatMap(extra=>sides.flatMap(side=>[.5,.36,.64,.22,.78].map(t=>(w,h)=>{
      const d=side*(Math.abs(nx)*w/2+Math.abs(ny)*h/2+3+extra)
      return [a[0]+(b[0]-a[0])*t+nx*d,a[1]+(b[1]-a[1])*t+ny*d]
    }))),[a,b])
  }
  // order: angle sizes (they belong inside their corner), vertex names, lengths, then names of line ends (D, E), so a
  // length keeps the spot next to its own segment
  for(const a of angles)place(a.text,[10,18,28,40,3,-6].flatMap(d=>[0,20,-20,40,-40].map(deg=>()=>{
    const r=deg*Math.PI/180,[dx,dy]=a.toward
    return [a.at[0]+(a.radius+d)*(dx*Math.cos(r)-dy*Math.sin(r)),a.at[1]+(a.radius+d)*(dx*Math.sin(r)+dy*Math.cos(r))]
  })),null,a.at)
  corners.filter(c=>c.around).forEach(name)
  edges.forEach(e=>beside(e,[1]))
  // a labelled piece of an outer edge (AD on AB) is labelled outside the shape only; a line inside may use either side
  const outer=e=>e.points.some((p,i)=>along([e.a,e.b],[p,e.points[(i+1)%e.points.length]]))
  cuts.forEach(e=>beside(e,outer(e)?[1]:[-1,1]))
  corners.filter(c=>!c.around).forEach(name)
  const xs=[...segments.flat().map(p=>p[0]),...marks.flat().map(p=>p[0]),...placed.flatMap(l=>[l.box[0],l.box[2]])]
  const ys=[...segments.flat().map(p=>p[1]),...marks.flat().map(p=>p[1]),...placed.flatMap(l=>[l.box[1],l.box[3]])]
  return {segments,dashed,marks,labels:placed,clashes,minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)}
}
function polygon(data,alt){
  const span=k=>data.shapes.map(s=>Math.max(...s.points.map(p=>p[k]))-Math.min(...s.points.map(p=>p[k])))
  let scale=Math.min((W-60-GAP*(data.shapes.length-1))/(span(0).reduce((a,b)=>a+b,0)||1),170/(Math.max(...span(1))||1))
  let view=layout(data,scale)
  for(let n=0;n<20&&view.maxX-view.minX>W-8;n++)view=layout(data,scale*=.93)
  const height=view.maxY-view.minY+8,c=canvas(height,alt)
  c.node.setAttribute('viewBox',[(view.minX+view.maxX-W)/2,view.minY-4,W,height].join(' '))
  for(const piece of view.segments){
    const [a,b]=piece
    c.line(a[0],a[1],b[0],b[1])
    if(view.dashed.has(piece))c.node.lastChild.setAttribute('stroke-dasharray','6 5')
  }
  for(const [a,b] of view.marks)c.line(a[0],a[1],b[0],b[1],'text',1.5)
  for(const l of view.labels)c.text(l.x,l.y+5,l.text)
  c.node.dataset.clashes=view.clashes
  return c.node
}
// Returns a block with the drawing (when the data fits its type) and the text description
export function diagram(f){
  const node=stack()
  if(!f)return node
  if(f.type==='polygon'){
    if(validPolygon(f.data))node.append(polygon(f.data,f.alt),note(f.data.free?'圖形不依比例畫':'圖形依比例畫'))
  }else if(SHAPE_TYPES.includes(f.type)){
    if(!figureProblems(f).length)node.append(draw[f.type](f.data,f.alt))
  }else if(Array.isArray(f.data)&&f.data.length){
    if(f.type==='table'){
      const [head,...rows]=f.data
      node.append(table(head,rows,'plain'))
    }else if(draw[f.type]){
      const picture=draw[f.type](f.data,f.alt,f)
      node.append(['line_chart','coord','bar_chart'].includes(f.type)?axisNames(picture,f):picture)
    }
  }
  node.append(p(f.alt))
  node.dataset.figure=f.type
  return node
}
// Passage paragraphs: two or more consecutive "a | b" lines with equal column counts become a table
export function passageBody(paras,attrs={}){
  const out=[]
  for(let i=0;i<paras.length;){
    let j=i
    while(j<paras.length&&paras[j].includes(' | '))j++
    const rows=paras.slice(i,j).map(t=>t.split(' | ').map(s=>s.trim()))
    if(rows.length>1&&rows.every(r=>r.length===rows[0].length)){
      const t=table(rows[0],rows.slice(1),'plain')
      if(attrs.lang)t.lang=attrs.lang
      out.push(t);i=j
    }else{
      const end=Math.max(j,i+1)
      for(;i<end;i++)out.push(el('p',attrs,paras[i]))
    }
  }
  return out
}
