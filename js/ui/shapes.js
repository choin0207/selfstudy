// Drawings of the sector, grid, solid and net figures (L6_figures.md). Colours come from the theme; shaded areas are
// hatched and hidden edges dashed, so nothing depends on colour alone. All sizes are px of a 343-wide viewBox.
// shapeDrawers({canvas,mk,W}) -> {sector,grid,solid,net}: each (data, alt) -> SVG element
let serial=0
const rad=d=>d*Math.PI/180
const wide=t=>Array.from(String(t)).reduce((n,c)=>n+(c.charCodeAt(0)>255?14:/[A-Z]/.test(c)?11:8),0)

export function shapeDrawers({canvas,mk,W}){
  // canvas with the extra strokes these figures need; text is kept inside the picture
  function board(height,alt){
    const c=canvas(height,alt),id='hatch'+(++serial)
    const pattern=mk('pattern',{id,width:8,height:8,patternUnits:'userSpaceOnUse',patternTransform:'rotate(45)'})
    pattern.append(mk('line',{x1:0,y1:0,x2:0,y2:8,stroke:'var(--text)','stroke-width':1.5}))
    c.node.append(mk('defs',{}),pattern)
    const add=(tag,attrs,content)=>{const n=mk(tag,attrs,content);c.node.append(n);return n}
    const stroke=(width=2,dash)=>({stroke:'var(--text)','stroke-width':width,'stroke-linecap':'round',...dash&&{'stroke-dasharray':dash}})
    return {node:c.node,
      line:(a,b,width,dash,extra={})=>add('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],...stroke(width,dash),...extra}),
      path:(d,{fill='none',width=2,dash,...extra}={})=>add('path',{d,fill,...stroke(width,dash),...extra}),
      poly:(points,{fill='none',width=2,dash}={})=>add('polygon',{points:points.join(' '),fill,'stroke-linejoin':'round',...stroke(width,dash)}),
      // soft fill plus hatching
      shade(d){add('path',{d,fill:'var(--soft)',stroke:'none'});add('path',{d,fill:'url(#'+id+')',stroke:'none'})},
      dot:(p,r=4)=>add('circle',{cx:p[0],cy:p[1],r,fill:'var(--text)'}),
      text(p,t,anchor='middle'){
        const w=wide(t),left=anchor==='middle'?w/2:anchor==='end'?w:0
        const x=Math.min(Math.max(p[0],left+2),W-(w-left)-2)
        c.text(x,p[1]+5,t,anchor)
      }}
  }
  const closed=points=>'M'+points.join('L')+'Z'

  function sector({circles},alt){
    const per=circles.length===4?2:circles.length,cell=W/per,r=Math.min(88,cell/2-22),rows=Math.ceil(circles.length/per)
    // in an equal-parts circle any label inside sits on a dividing line: the radius is written under the circle
    const below=circles.some(c=>c.parts&&c.radius),row=2*r+64+(below?20:0)
    const b=board(rows*row,alt)
    circles.forEach((c,i)=>{
      const o=[cell*(i%per)+cell/2,Math.floor(i/per)*row+r+20],start=c.start??0
      // degrees counterclockwise from the right
      const at=(deg,len=r)=>[o[0]+len*Math.cos(rad(deg)),o[1]-len*Math.sin(rad(deg))]
      const wedge=(from,sweep,len=r)=>'M'+o+'L'+at(from,len)+'A'+len+','+len+' 0 '+(sweep>180?1:0)+' 0 '+at(from+sweep,len)+'Z'
      const step=c.parts?360/c.parts:0
      for(let k=0;k<(c.shaded??0);k++)b.shade(wedge(start+k*step,step))
      if(c.angle)b.shade(wedge(start,c.angle))
      if(c.only)b.path(wedge(start,c.angle))
      else b.path('M'+[o[0]-r,o[1]]+'a'+r+','+r+' 0 1 0 '+2*r+',0a'+r+','+r+' 0 1 0 '+-2*r+',0Z')
      if(c.parts)for(let k=0;k<c.parts;k++)b.line(o,at(start+k*step))
      if(c.angle){
        b.line(o,at(start));b.line(o,at(start+c.angle))
        const small=Math.min(18,r/3)
        b.path('M'+at(start,small)+'A'+small+','+small+' 0 '+(c.angle>180?1:0)+' 0 '+at(start+c.angle,small))
        if(c.label)b.text(at(start+c.angle/2,small+18),c.label)
      }else if(c.label)b.text([o[0],o[1]-r/2],c.label)
      const under=c.parts&&c.radius
      if(under)b.text([o[0],o[1]+r+20],c.radius.includes('半徑')?c.radius:'半徑 '+c.radius)
      else if(c.radius){
        if(!c.angle)b.line(o,at(start))
        const mid=at(start,r/2),n=rad(start)
        b.text([mid[0]+13*Math.sin(n),mid[1]+13*Math.cos(n)],c.radius)
      }
      b.dot(o,3)
      if(c.name)b.text([o[0],o[1]+r+(under?40:22)],c.name)
    })
    return b.node
  }

  function grid({cols,rows,cells=[],shapes=[],axes=[],points=[],labels=[],frames=[]},alt){
    const size=Math.min(36,(W-40)/cols),left=(W-size*cols)/2,top=24,b=board(rows*size+48,alt)
    const at=([x,y])=>[left+x*size,top+(rows-y)*size]
    const square=(x,y)=>closed([at([x,y]),at([x+1,y]),at([x+1,y+1]),at([x,y+1])])
    for(const [x,y] of cells)b.shade(square(x,y))
    for(let x=0;x<=cols;x++)b.line(at([x,0]),at([x,rows]),1,null,{stroke:'var(--line)'})
    for(let y=0;y<=rows;y++)b.line(at([0,y]),at([cols,y]),1,null,{stroke:'var(--line)'})
    for(const [x,y] of cells)b.path(square(x,y))
    for(const s of shapes){
      const list=s.points.map(at),d='M'+list.join('L')+(s.open?'':'Z')
      if(s.fill)b.shade(d)
      b.path(d,{width:3,dash:s.dashed?'6 5':null,'stroke-linejoin':'round'})
    }
    // a symmetry axis is dash-dotted and named, so it reads as different from the shapes
    for(const a of axes){
      const from=at(a.from),to=at(a.to)
      b.line(from,to,3,'12 5 2 5',{stroke:'var(--primary)'})
      const up=from[1]<=to[1]?from:to
      b.text([up[0],up[1]-12],a.label??'對稱軸')
    }
    for(const [x,y,name] of points){
      const p=at([x,y])
      b.dot(p,5);b.text([p[0]+11,p[1]-11],name)
    }
    for(const [x,y,w,h] of frames)b.path(closed([at([x,y]),at([x+w,y]),at([x+w,y+h]),at([x,y+h])]),{width:4})
    // plain words without a dot, centred on the given place
    for(const [x,y,t] of labels)b.text(at([x,y]),t)
    return b.node
  }

  // cabinet projection: depth goes up and to the right at half length
  const K=.5*Math.SQRT1_2
  const flat=([x,y,z])=>[x+K*z,-(y+K*z)]
  const sub=(a,b)=>a.map((v,i)=>v-b[i])
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const dot3=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0)
  const mean=list=>list[0].map((_,i)=>list.reduce((n,p)=>n+p[i],0)/list.length)
  // Convex polyhedron: which faces are seen, and which edges therefore show (the others are dashed)
  function polyhedron(vertices,faces){
    const centre=mean(vertices),view=[-K,-K,1]
    const seen=faces.map(f=>{
      const [a,b,c]=f.map(i=>vertices[i]);let n=cross(sub(b,a),sub(c,a))
      if(dot3(n,sub(a,centre))<0)n=n.map(v=>-v)
      return dot3(n,view)<-1e-9
    })
    const edges=new Map()
    faces.forEach((f,k)=>f.forEach((i,j)=>{
      const e=[i,f[(j+1)%f.length]].sort((a,b)=>a-b).join()
      edges.set(e,(edges.get(e)??false)||seen[k])
    }))
    return {seen,edges:[...edges].map(([e,show])=>({ends:e.split(',').map(Number),show}))}
  }
  // regular base with one side facing front
  const ring=(n,y)=>Array.from({length:n},(_,i)=>{const t=rad(-90-180/n+i*360/n);return [Math.cos(t),y,Math.sin(t)]})
  const boxData=(l,h,w)=>({vertices:[[0,0,0],[l,0,0],[l,h,0],[0,h,0],[0,0,w],[l,0,w],[l,h,w],[0,h,w]],
    faces:[[0,1,2,3],[5,4,7,6],[3,2,6,7],[0,1,5,4],[0,3,7,4],[1,2,6,5]]})

  // Model of one solid: extent in projected units and a drawer at a given scale and origin
  function model(s){
    if(s.shape==='stack'){
      const rows=s.heights.length,cols=s.heights[0].length,tall=Math.max(1,...s.heights.flat())
      const corners=[[0,0,0],[cols,0,0],[cols,tall,0],[0,tall,0],[cols,0,rows],[cols,tall,rows],[0,tall,rows]]
      return {corners,draw(b,at){
        // back row first, then left to right, bottom to top: nearer cubes paint over farther ones
        s.heights.forEach((row,r)=>row.forEach((h,c)=>{
          const z=rows-1-r
          for(let y=0;y<h;y++){
            const v=boxData(1,1,1).vertices.map(([x,yy,zz])=>at([x+c,yy+y,zz+z]))
            const face=(ids,fill)=>b.poly(ids.map(i=>v[i]),{fill,width:1.5})
            face([3,2,6,7],'var(--surface-2)');face([1,2,6,5],'var(--soft)');face([0,1,2,3],'var(--surface)')
          }
        }))
      }}
    }
    if(s.shape==='cube'||s.shape==='cuboid'){
      const [l,w,h]=s.size??[1,1,1],data=boxData(l,h,w),{edges}=polyhedron(data.vertices,data.faces)
      return {corners:data.vertices,draw(b,at){
        const v=data.vertices.map(at)
        if(s.units){
          const mark=(from,to)=>b.line(at(from),at(to),1)
          for(let x=1;x<l;x++){mark([x,0,0],[x,h,0]);mark([x,h,0],[x,h,w])}
          for(let y=1;y<h;y++){mark([0,y,0],[l,y,0]);mark([l,y,0],[l,y,w])}
          for(let z=1;z<w;z++){mark([0,h,z],[l,h,z]);mark([l,0,z],[l,h,z])}
        }
        // unit cubes are solid blocks: their hidden edges would only add clutter
        for(const e of edges)if(e.show||!s.units)b.line(v[e.ends[0]],v[e.ends[1]],2,e.show?null:'5 5')
        const [across,deep,up]=s.labels??[]
        const deepAt=[(v[1][0]+v[5][0])/2+10,(v[1][1]+v[5][1])/2+8],upY=(v[0][1]+v[3][1])/2
        if(across){
          // a label wider than the front edge of a narrow or flat box moves below the two other labels
          const x=(v[0][0]+v[1][0])/2,half=wide(across)/2
          const hit=deep&&x+half>deepAt[0]-4&&deepAt[1]>v[0][1]-4||up&&x-half<v[0][0]-6&&upY>v[0][1]-4
          b.text([x,v[0][1]+(hit?32:14)],across)
        }
        if(deep)b.text(deepAt,deep,'start')
        if(up)b.text([v[0][0]-8,upY],up,'end')
        const faces=s.faces??{}
        for(const [name,ids] of [['front',[0,1,2,3]],['top',[3,2,6,7]],['right',[1,2,6,5]]])if(faces[name])b.text(mean(ids.map(i=>v[i])),faces[name])
        // each name sits where no edge leaves its corner
        const beside=[[-10,10],[10,10],[11,11],[-10,-10],[-10,-10],[10,8],[10,-10],[-10,-10]]
        if(s.vertices)v.forEach((p,i)=>b.text([p[0]+beside[i][0],p[1]+beside[i][1]],'ABCDEFGH'[i]))
      }}
    }
    if(s.shape==='prism'&&s.base)return based(s)
    if(s.shape==='prism'||s.shape==='pyramid'){
      const n=s.sides,pointed=s.shape==='pyramid',height=pointed?2:1.8
      const low=ring(n,0),vertices=pointed?[...low,[0,height,0]]:[...low,...ring(n,height)]
      const faces=[low.map((_,i)=>i),...low.map((_,i)=>{const j=(i+1)%n;return pointed?[i,j,n]:[i,j,j+n,i+n]}),...pointed?[]:[low.map((_,i)=>i+n)]]
      const {edges}=polyhedron(vertices,faces)
      return {corners:vertices,draw(b,at){
        const v=vertices.map(at)
        for(const e of edges)b.line(v[e.ends[0]],v[e.ends[1]],2,e.show?null:'5 5')
        const {height:tall,base}=s.labels??{}
        if(tall){
          const foot=at([0,0,0]),top=at([0,height,0])
          if(pointed){b.line(foot,top,1.5,'3 4');b.dot(foot,2.5);b.text([foot[0]+8,(foot[1]+top[1])/2],tall,'start')}
          else b.text([Math.max(...v.map(p=>p[0]))+10,(foot[1]+top[1])/2],tall,'start')
        }
        if(base)b.text([(v[0][0]+v[1][0])/2,Math.max(v[0][1],v[1][1])+16],base)
      }}
    }
    // round solids: radius 1, drawn with ellipses
    // a cylinder with size [radius, height] keeps those proportions; the longer of diameter and height is 2.4 units
    const sized=s.shape==='cylinder'&&s.size,span=sized?2.4/Math.max(2*s.size[0],s.size[1]):0,wideness=sized?s.size[0]*span:1
    const height=sized?s.size[1]*span:s.shape==='sphere'?2:2.1,flatness=.32,edge=flatness*wideness
    const corners=[[-wideness,-edge,0],[wideness,-edge,0],[-wideness,height+(s.shape==='cylinder'?edge:0),0],[wideness,height,0]]
    return {corners,draw(b,at){
      const unit=at([1,0,0])[0]-at([0,0,0])[0],r=unit*wideness,ry=r*flatness
      const bottom=at([0,0,0]),top=at([0,height,0]),arc=(c,sweep,dash,yy=ry)=>b.path('M'+[c[0]-r,c[1]]+'A'+r+','+yy+' 0 0 '+sweep+' '+[c[0]+r,c[1]],{dash})
      const labels=s.labels??{}
      if(s.shape==='sphere'){
        const o=at([0,1,0])
        b.path('M'+[o[0]-r,o[1]]+'a'+r+','+r+' 0 1 0 '+2*r+',0a'+r+','+r+' 0 1 0 '+-2*r+',0Z')
        arc(o,0,null);arc(o,1,'5 5');b.dot(o,3)
        if(labels.radius){b.line(o,[o[0]+r,o[1]]);b.text([o[0]+r/2,o[1]-11],labels.radius)}
        return
      }
      arc(bottom,0,null);arc(bottom,1,'5 5')
      if(s.shape==='cylinder'){
        arc(top,0,null);arc(top,1,null)
        for(const dx of [-r,r])b.line([bottom[0]+dx,bottom[1]],[top[0]+dx,top[1]])
        // sized cylinders write the radius above the top face, so a flat ellipse never runs through it
        if(labels.radius){b.dot(top,2.5);b.line(top,[top[0]+r,top[1]]);b.text([top[0]+r/2,top[1]-(sized?ry+11:9)],labels.radius)}
        if(labels.height)b.text([bottom[0]+r+6,(bottom[1]+top[1])/2],labels.height,'start')
      }else{
        for(const dx of [-r,r])b.line([bottom[0]+dx,bottom[1]],top)
        if(labels.height){b.line(bottom,top,1.5,'3 4');b.text([bottom[0]+6,(bottom[1]+top[1])/2+8],labels.height,'start')}
        if(labels.radius){b.dot(bottom,2.5);b.line(bottom,[bottom[0]+r,bottom[1]],1.5,'3 4');b.text([bottom[0]+r/2,bottom[1]+12],labels.radius)}
      }
    }}
  }

  function solid({solids},alt){
    // stacks of cubes are read cube by cube: two to a row, about 150 px wide each
    const stacks=solids.every(s=>s.shape==='stack')
    const per=stacks?Math.min(2,solids.length):solids.length===4?2:solids.length,cell=W/per,tall=stacks?170:per===1?190:per===2?140:110,row=tall+88,rows=Math.ceil(solids.length/per)
    const b=board(rows*row,alt),models=solids.map(model)
    // cuboids and stacks of one picture share a scale, so their sizes can be compared
    const extent=m=>{const p=m.corners.map(flat);return [0,1].map(k=>[Math.min(...p.map(q=>q[k])),Math.max(...p.map(q=>q[k]))])}
    // room beside a cuboid for its height label (left) and width label (right), so neither is pushed onto a line
    const sides=s=>{const [,deep,up]=Array.isArray(s.labels)?s.labels:[],base=per===3?20:46
      if(s.shape==='stack'&&stacks)return [8,8]
      if(s.base)return [Math.max(base,56),Math.max(base,56)]
      if(s.shape==='cylinder'&&s.size)return [base,Math.max(base,wide(s.labels?.height??'')+12)]
      return ['cube','cuboid'].includes(s.shape)?[up?Math.max(base,wide(up)+14):base,deep?Math.max(base,wide(deep)+12):base]:[base,base]}
    const fit=(m,i)=>{const [[x0,x1],[y0,y1]]=extent(m),[a,c]=sides(solids[i]);return Math.min(Math.max(40,cell-a-c)/(x1-x0),tall/(y1-y0))}
    const boxed=s=>['cube','cuboid','stack'].includes(s.shape)
    const shared=Math.min(...models.map((m,i)=>boxed(solids[i])?fit(m,i):Infinity))
    models.forEach((m,i)=>{
      const scale=boxed(solids[i])?shared:fit(m,i),[[x0,x1],[y0,y1]]=extent(m),[a,c]=sides(solids[i])
      const top=Math.floor(i/per)*row+24
      // stacks stand on one floor line, with the name right under them
      const ox=cell*(i%per)+cell/2+(a-c)/2-scale*(x0+x1)/2,oy=stacks?top+tall-scale*y1:top+tall/2-scale*(y0+y1)/2
      m.draw(b,p=>{const [x,y]=flat(p);return [ox+scale*x,oy+scale*y]})
      if(solids[i].name)b.text([cell*(i%per)+cell/2,Math.floor(i/per)*row+tall+(stacks?40:74)],solids[i].name)
    })
    return b.node
  }

  // Prism over a given polygon. s.base = [[x, depth]] in the author's units, s.height upward; side lengths are written
  // outside the top face (front sides: under the bottom edge), the height beside the rightmost upright edge.
  function based(s){
    const xs=s.base.map(p=>p[0]),zs=s.base.map(p=>p[1]),k=2.6/Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs),s.height)
    // depth is drawn 1.7 times longer, or the top face is too flat to hold its marks
    const put=([x,z],y)=>[(x-Math.min(...xs))*k,y*k,(z-Math.min(...zs))*k*1.7]
    const n=s.base.length,low=s.base.map(p=>put(p,0)),high=s.base.map(p=>put(p,s.height)),vertices=[...low,...high]
    const faces=[low.map((_,i)=>i),...low.map((_,i)=>{const j=(i+1)%n;return [i,j,j+n,i+n]}),low.map((_,i)=>i+n)]
    const {edges}=polyhedron(vertices,faces)
    return {corners:vertices,draw(b,at){
      const v=vertices.map(at),top=v.slice(n),centre=mean(top)
      for(const e of edges)b.line(v[e.ends[0]],v[e.ends[1]],2,e.show?null:'5 5')
      // outward unit normal of the top side i on screen
      const out=i=>{const p=top[i],q=top[(i+1)%n];let x=q[1]-p[1],y=p[0]-q[0];const m=Math.hypot(x,y)||1;x/=m;y/=m
        return (((p[0]+q[0])/2-centre[0])*x+((p[1]+q[1])/2-centre[1])*y<0)?[-x,-y]:[x,y]}
      ;(s.labels?.edges??[]).forEach((label,i)=>{
        if(label==null)return
        const [nx,ny]=out(i),ring=ny>.3?v.slice(0,n):top,p=ring[i],q=ring[(i+1)%n],d=Math.abs(nx)*wide(label)/2+Math.abs(ny)*9+4
        b.text([(p[0]+q[0])/2+nx*d,(p[1]+q[1])/2+ny*d],label)
      })
      if(s.right!=null){
        const c=s.base[s.right],toward=j=>{const p=s.base[(s.right+j+n)%n],m=Math.hypot(p[0]-c[0],p[1]-c[1]);return [(p[0]-c[0])/m*.16/k,(p[1]-c[1])/m*.16/k]}
        const [a,d]=[toward(1),toward(-1)],mark=[a,[a[0]+d[0],a[1]+d[1]],d].map(m=>at(put([c[0]+m[0],c[1]+m[1]],s.height)))
        b.path('M'+mark.join('L'),{width:1.5})
      }
      if(s.altitude){
        const from=at(put(s.altitude.from,s.height)),to=at(put(s.altitude.to,s.height))
        b.line(from,to,1.5,'3 4')
        if(s.altitude.label)b.text([(from[0]+to[0])/2+9,(from[1]+to[1])/2+7],s.altitude.label,'start')
      }
      if(s.labels?.height){
        const i=top.reduce((m,p,j)=>p[0]>top[m][0]?j:m,0)
        b.text([top[i][0]+8,(top[i][1]+v[i][1])/2],s.labels.height,'start')
      }
    }}
  }

  // Faces of a net as polygons (unit coordinates, y down), circles and circle sectors
  function netShapes(d){
    const rect=(x,y,w,h)=>({points:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]})
    const names=d.faces??[]
    if(d.kind==='cube'){
      const cells=d.cells??[[1,0],[0,1],[1,1],[2,1],[1,2],[1,3]]
      return cells.map(([x,y,label],i)=>({...rect(x,y,1,1),label:label??names[i]}))
    }
    if(d.kind==='cuboid'){
      // faces are listed as front, back, top, bottom, left, right
      const [l,w,h]=d.size,x=w
      const [front,back,top,bottom,left,right]=[rect(x,h+w,l,h),rect(x,0,l,h),rect(x,h+w+h,l,w),rect(x,h,l,w),rect(0,h,h,w),rect(x+l,h,h,w)]
      left.points=rect(x-h,h,h,w).points
      return [front,back,top,bottom,left,right].map((f,i)=>({...f,label:names[i]}))
    }
    const n=d.sides
    // regular polygon built outward on the side a->b of a strip or base
    const onSide=(a,b,count,sign)=>{
      const out=[a,b];let heading=Math.atan2(b[1]-a[1],b[0]-a[0]),p=b
      const len=Math.hypot(b[0]-a[0],b[1]-a[1])
      for(let i=2;i<count;i++){heading+=sign*2*Math.PI/count;p=[p[0]+len*Math.cos(heading),p[1]+len*Math.sin(heading)];out.push(p)}
      return {points:out}
    }
    if(d.kind==='prism'){
      const sides=Array.from({length:n},(_,i)=>rect(i,0,1,1.6))
      return [...sides,onSide([0,0],[1,0],n,-1),onSide([0,1.6],[1,1.6],n,1)].map((f,i)=>({...f,label:names[i]}))
    }
    if(d.kind==='pyramid'){
      const R=.5/Math.sin(Math.PI/n)
      const base=Array.from({length:n},(_,i)=>{const t=rad(90-180/n+i*360/n);return [R*Math.cos(t),R*Math.sin(t)]})
      const sides=base.map((a,i)=>{
        const b=base[(i+1)%n],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],len=Math.hypot(...mid)
        return {points:[a,b,[mid[0]*(1+1.2/len),mid[1]*(1+1.2/len)]]}
      })
      return [{points:base},...sides].map((f,i)=>({...f,label:names[i]}))
    }
    if(d.kind==='cylinder'){
      const around=2*Math.PI*.5
      return [{...rect(0,0,around,1.6),label:names[0]},{circle:[around/2,-.5,.5],label:names[1]},{circle:[around/2,2.1,.5],label:names[2]}]
    }
    // cone: the sector rolls up to the base circle of radius .6 (slant length 1.8, angle 120)
    const slant=1.8,small=.6,half=rad(60)
    return [{fan:[0,0,slant,half],label:names[0]},{circle:[0,slant+small,small],label:names[1]}]
  }
  function net(d,alt){
    const shapes=netShapes(d)
    const reach=shapes.flatMap(s=>s.circle?[[s.circle[0]-s.circle[2],s.circle[1]-s.circle[2]],[s.circle[0]+s.circle[2],s.circle[1]+s.circle[2]]]:
      s.fan?[[s.fan[0]-s.fan[2]*Math.sin(s.fan[3]),s.fan[1]],[s.fan[0]+s.fan[2]*Math.sin(s.fan[3]),s.fan[1]+s.fan[2]]]:s.points)
    const x0=Math.min(...reach.map(p=>p[0])),x1=Math.max(...reach.map(p=>p[0])),y0=Math.min(...reach.map(p=>p[1])),y1=Math.max(...reach.map(p=>p[1]))
    const scale=Math.min((W-90)/(x1-x0),260/(y1-y0),72),left=(W-scale*(x1-x0))/2,top=22
    const at=([x,y])=>[left+(x-x0)*scale,top+(y-y0)*scale]
    const b=board((y1-y0)*scale+56,alt),edges=new Map()
    for(const s of shapes){
      if(s.circle){
        const o=at(s.circle),r=s.circle[2]*scale
        b.path('M'+[o[0]-r,o[1]]+'a'+r+','+r+' 0 1 0 '+2*r+',0a'+r+','+r+' 0 1 0 '+-2*r+',0Z')
        if(s.label)b.text(o,s.label)
      }else if(s.fan){
        const [x,y,len,half]=s.fan,o=at([x,y]),r=len*scale
        const end=sign=>[o[0]+sign*r*Math.sin(half),o[1]+r*Math.cos(half)]
        b.path('M'+o+'L'+end(-1)+'A'+r+','+r+' 0 0 0 '+end(1)+'Z')
        if(s.label)b.text([o[0],o[1]+r*.6],s.label)
      }else{
        const points=s.points.map(at)
        points.forEach((p,i)=>{
          const q=points[(i+1)%points.length],key=[p,q].map(v=>v.map(Math.round).join()).sort().join(' ')
          edges.set(key,{p,q,n:(edges.get(key)?.n??0)+1})
        })
        if(s.label)b.text(mean(points),s.label)
      }
    }
    // an edge shared by two faces is a fold (dashed); the outline is cut (solid)
    for(const {p,q,n} of edges.values())b.line(p,q,2,n>1?'5 5':null)
    const [across,deep,up]=d.labels??[]
    if(d.kind==='cuboid'){
      const [l,w,h]=d.size
      if(across)b.text([at([w+l/2,0])[0],top-11],across)
      if(deep)b.text([at([w+l,0])[0]+8,at([0,h+w/2])[1]-(at([0,1])[1]-at([0,0])[1])*w/2-10],deep,'start')
      if(up)b.text([at([w,0])[0]-6,at([0,h/2])[1]],up,'end')
    }else if(across)b.text([W/2,(y1-y0)*scale+44],across)
    return b.node
  }
  // every part carries its name and its percent or angle outside the circle, so no colour is needed
  function pie({slices,scale},alt){
    const r=70,ox=W/2,total=slices.reduce((n,s)=>n+(s.percent??s.angle),0)
    let turn=0
    // clockwise from the top
    const parts=slices.map(s=>{
      const from=turn,sweep=(s.percent??s.angle)/total*360
      turn+=sweep
      const mid=rad(from+sweep/2)
      return {from,x:Math.sin(mid),y:-Math.cos(mid),name:s.name,value:s.text??(s.percent!=null?s.percent+'%':s.angle+'°')}
    })
    const sides=[parts.filter(p=>p.x>=0),parts.filter(p=>p.x<0)]
    const step=42,height=Math.max(2*r+48,...sides.map(v=>v.length*step+16)),oy=height/2,b=board(height,alt)
    const at=(x,y,len)=>[ox+x*len,oy+y*len]
    b.path('M'+[ox-r,oy]+'a'+r+','+r+' 0 1 0 '+2*r+',0a'+r+','+r+' 0 1 0 '+-2*r+',0Z')
    for(const p of parts)b.line([ox,oy],at(Math.sin(rad(p.from)),-Math.cos(rad(p.from)),r))
    // optional 100 equal marks (1 % each) from the top, every tenth longer
    if(scale)for(let k=0;k<100;k++){const t=rad(k*3.6),x=Math.sin(t),y=-Math.cos(t);b.line(at(x,y,r-(k%10?4:9)),at(x,y,r),1)}
    sides.forEach((list,side)=>{
      list.sort((a,c)=>a.y-c.y)
      // keep two-line labels apart, then keep the column inside the picture
      const ys=list.map(p=>oy+p.y*(r+12))
      ys.forEach((y,i)=>{ys[i]=Math.max(y,i?ys[i-1]+step:22)})
      for(let i=ys.length-1;i>=0;i--)ys[i]=Math.min(ys[i],i<ys.length-1?ys[i+1]-step:height-22)
      const edge=side?ox-r-16:ox+r+16,anchor=side?'end':'start'
      list.forEach((p,i)=>{
        const rim=at(p.x,p.y,r)
        b.line(rim,[edge,ys[i]],1)
        b.dot(rim,2.5)
        const x=side?edge-3:edge+3
        b.text([x,ys[i]-9],p.name,anchor)
        b.text([x,ys[i]+9],p.value,anchor)
      })
    })
    return b.node
  }

  // cuboid tanks, one under the other (before / after): hatched water with its depth, an optional object on the bottom
  function water({tanks},alt){
    const rows=tanks.map(t=>{
      const [l,w,h]=t.size,s=Math.min(170/(l+K*w),130/(h+K*w)),top=t.name?30:14
      return {t,s,top,height:top+(h+K*w)*s+34}
    })
    const b=board(rows.reduce((n,v)=>n+v.height,0),alt)
    let y0=0
    for(const {t,s,top,height} of rows){
      const [l,w,h]=t.size,left=(W-(l+K*w)*s)/2,base=y0+top+(h+K*w)*s
      // x to the right, y to the back, z up
      const at=(x,y,z)=>[left+(x+K*y)*s,base-(z+K*y)*s]
      const face=(...p)=>closed(p.map(v=>at(...v))),d=t.water
      const box=(x,y,dx,dy,dz)=>{
        const c=(i,j,k)=>[x+i*dx,y+j*dy,k*dz]
        for(const i of [0,1])for(const j of [0,1]){
          b.line(at(...c(i,j,0)),at(...c(i,j,1)),2,!i&&j?'5 5':null)
          b.line(at(...c(0,i,j)),at(...c(1,i,j)),2,i&&!j?'5 5':null)
          b.line(at(...c(i,0,j)),at(...c(i,1,j)),2,!i&&!j?'5 5':null)
        }
      }
      b.shade(face([0,0,0],[l,0,0],[l,0,d],[0,0,d]))
      b.shade(face([l,0,0],[l,w,0],[l,w,d],[l,0,d]))
      b.path(face([0,0,d],[l,0,d],[l,w,d],[0,w,d]),{width:2})
      if(t.object){
        const [a,c,e]=t.object.size,x=(l-a)/2,y=(w-c)/2
        for(const f of [face([x,y,0],[x+a,y,0],[x+a,y,e],[x,y,e]),face([x+a,y,0],[x+a,y+c,0],[x+a,y+c,e],[x+a,y,e]),face([x,y,e],[x+a,y,e],[x+a,y+c,e],[x,y+c,e])])
          b.path(f,{fill:'var(--soft)',width:2})
        // the label sits on a plain patch above the object front, so hatching never runs through it
        if(t.object.label){
          const p=at(x+a/2,y,e/2),half=wide(t.object.label)/2+3
          b.path(closed([[p[0]-half,p[1]-10],[p[0]+half,p[1]-10],[p[0]+half,p[1]+10],[p[0]-half,p[1]+10]]),{fill:'var(--soft)',width:1})
          b.text(p,t.object.label)
        }
      }
      box(0,0,l,w,h)
      const foot=[left-8,base],surface=[left-8,base-d*s]
      b.line(foot,surface,1.5)
      for(const p of [foot,surface])b.line([p[0]-4,p[1]],[p[0]+4,p[1]],1.5)
      if(t.depth)b.text([left-14,base-d*s/2],t.depth,'end')
      const [across,deep,up]=t.labels??[],high=base-(h/2+K*w)*s
      if(across)b.text([left+l*s/2,base+17],across)
      if(up)b.text([left+(l+K*w)*s+7,high],up,'start')
      if(deep)b.text([left+(l+K*w/2)*s+9,Math.max(base-K*w*s/2+9,high+20)],deep,'start')
      if(t.name)b.text([W/2,y0+14],t.name)
      y0+=height
    }
    return b.node
  }
  // coordinate plane: square cells, axes through the origin, named points and up to four lines ax + by = c
  function plane({x,y,points=[],lines=[]},alt){
    const nx=x[1]-x[0],ny=y[1]-y[0],cell=Math.min((W-60)/nx,300/ny,40),left=(W-cell*nx)/2,top=26
    const b=board(ny*cell+56,alt),at=(u,v)=>[left+(u-x[0])*cell,top+(y[1]-v)*cell],minus=v=>String(v).replace('-','−')
    for(let u=x[0];u<=x[1];u++)b.line(at(u,y[0]),at(u,y[1]),1,null,{stroke:'var(--line)'})
    for(let v=y[0];v<=y[1];v++)b.line(at(x[0],v),at(x[1],v),1,null,{stroke:'var(--line)'})
    const east=[at(x[1],0)[0]+12,at(0,0)[1]],north=[at(0,0)[0],at(0,y[1])[1]-10]
    b.line(at(x[0],0),east,2);b.line(at(0,y[0]),north,2)
    for(const d of [-5,5]){b.line(east,[east[0]-8,east[1]+d],2);b.line(north,[north[0]+d,north[1]+8],2)}
    b.text([east[0]+8,east[1]],'x');b.text([north[0]+12,north[1]],'y')
    const every=cell<12?5:cell<26?2:1,o=at(0,0),taken=[]
    // screen box of a text as b.text draws it, so line names can keep clear of numbers and point names
    const box=(p,t,anchor='middle')=>{const w=wide(t),l=Math.min(Math.max(anchor==='middle'?p[0]-w/2:anchor==='end'?p[0]-w:p[0],2),W-w-2);return [l,p[1]-9,l+w,p[1]+9]}
    const write=(p,t,anchor)=>{taken.push(box(p,t,anchor));b.text(p,t,anchor)}
    // the numbers are written after the lines, so a line lying on a grid line never covers them
    const ticks=[[[o[0]-9,o[1]+13],'O']]
    for(let u=x[0];u<=x[1];u++)if(u&&u%every===0)ticks.push([[at(u,0)[0],o[1]+13],minus(u)])
    for(let v=y[0];v<=y[1];v++)if(v&&v%every===0)ticks.push([[o[0]-7,at(0,v)[1]],minus(v),'end'])
    for(const [p,t,anchor] of ticks)taken.push(box(p,t,anchor))
    taken.push(box([east[0]+8,east[1]],'x'),box([north[0]+12,north[1]],'y'))
    const names=points.filter(q=>q[2]).map(([u,v,name])=>{const p=at(u,v);return [[p[0]+9,p[1]-12],name]})
    for(const [p,name] of names)taken.push(box(p,name,'start'))
    const drawn=[]
    lines.forEach((l,i)=>{
      const hits=[]
      const add=(u,v)=>{if(u>=x[0]-1e-9&&u<=x[1]+1e-9&&v>=y[0]-1e-9&&v<=y[1]+1e-9&&!hits.some(h=>Math.abs(h[0]-u)+Math.abs(h[1]-v)<1e-6))hits.push([u,v])}
      if(l.b)for(const u of x)add(u,(l.c-l.a*u)/l.b)
      if(l.a)for(const v of y)add((l.c-l.b*v)/l.a,v)
      if(hits.length<2)return
      hits.sort((p,q)=>q[1]-p[1]||q[0]-p[0])
      const from=at(...hits[0]),to=at(...hits.at(-1))
      // each line has its own dash pattern, so they differ without colour
      b.line(from,to,3,[null,'9 5','2 5','13 4 2 4'][i],{stroke:'var(--primary)'})
      drawn.push({from,to,label:[l.name,l.label].filter(Boolean).join('：'),second:i%2===1})
    })
    for(const [p,t,anchor] of ticks)b.text(p,t,anchor)
    const axes=[{from:at(x[0],0),to:at(x[1],0)},{from:at(0,y[0]),to:at(0,y[1])}]
    for(const {from,to,label,second} of drawn){
      if(!label)continue
      // beside the line: the first free spot, starting near its upper (first line) or lower (second) end
      const spots=[.18,.3,.08,.42,.58,.7,.82,.92].flatMap(t=>[[t,1],[t,-1]]).map(([t,side])=>{
        const along=second?1-t:t,px=from[0]+(to[0]-from[0])*along,py=from[1]+(to[1]-from[1])*along,rising=(to[0]-from[0])*(to[1]-from[1])<0
        const before=rising===(side>0)
        return {p:[px+(before?-10:10),py-9*side],anchor:before?'end':'start'}
      })
      // a text costs more than a line running through the name
      const crosses=(r,{from:p,to:q})=>Array.from({length:61},(_,k)=>[p[0]+(q[0]-p[0])*k/60,p[1]+(q[1]-p[1])*k/60]).some(([u,v])=>u>r[0]&&u<r[2]&&v>r[1]&&v<r[3])
      const clash=s=>{const r=box(s.p,label,s.anchor);return 10*taken.filter(k=>r[0]<k[2]&&r[2]>k[0]&&r[1]<k[3]&&r[3]>k[1]).length+[...drawn,...axes].filter(d=>crosses(r,d)).length}
      const best=spots.reduce((m,s)=>clash(s)<clash(m)?s:m)
      write(best.p,label,best.anchor)
    }
    for(const [u,v] of points)b.dot(at(u,v),5)
    for(const [p,name] of names)b.text(p,name,'start')
    return b.node
  }
  // histogram: touching bars over class boundaries, counts upward; the unknown bar is a dashed "?" slot without height
  function histogram({edges,counts,unknown,polygon,xlabel,ylabel},alt){
    const n=counts.length,left=40,right=W-22,w=(right-left)/n,top=ylabel?34:16,bottom=top+170
    const two=w<34,b=board(bottom+(two?44:28)+(xlabel?22:0),alt)
    // grid step: the largest round number that puts every bar top on a line, so each height can be read
    const real=counts.filter((_,i)=>i!==unknown),max=Math.max(1,...real),rows=s=>Math.ceil(max/s)
    const fit=[100,50,25,20,10,5,4,2,1].find(s=>rows(s)>=4&&real.every(c=>c%s===0))
    const step=fit&&rows(fit)<=15?fit:[1,2,5,10,20,50,100,200,500].find(s=>rows(s)<=15),every=rows(step)>10?2:1
    const high=rows(step)*step+(unknown!=null?step:0)
    const y=v=>bottom-(bottom-top)*v/high,x=i=>left+i*w
    for(let v=0;v<=high;v+=step){b.line([left,y(v)],[right,y(v)],1,null,{stroke:'var(--line)'});if(v/step%every===0)b.text([left-6,y(v)],v,'end')}
    counts.forEach((c,i)=>{
      const box=h=>closed([[x(i),bottom],[x(i),y(h)],[x(i)+w,y(h)],[x(i)+w,bottom]])
      if(i===unknown){b.path(box(high),{dash:'5 5'});b.text([x(i)+w/2,(top+bottom)/2],'？')}
      else if(c){b.path(box(c),{fill:'var(--soft)'})}
    })
    if(polygon){
      const at=i=>[x(i)+w/2,y(counts[i])]
      counts.forEach((c,i)=>{
        if(i===unknown)return
        if(i&&i-1!==unknown)b.line(at(i-1),at(i),3,null,{stroke:'var(--primary)'})
        b.dot(at(i),4)
      })
    }
    b.line([left,top],[left,bottom]);b.line([left,bottom],[right,bottom])
    edges.forEach((v,i)=>b.text([x(i),bottom+(two&&i%2?32:16)],v))
    if(ylabel)b.text([2,12],'縱軸：'+ylabel,'start')
    if(xlabel)b.text([W/2,bottom+(two?54:38)],'橫軸：'+xlabel)
    return b.node
  }

  // the three views of a cube pile, or any 0/1 tables, each in its own thick square frame
  function views({views:given,heights,depth},alt){
    let list=given
    if(heights){
      const rows=heights.length,cols=heights[0].length,size=Math.max(3,rows,cols,...heights.flat())
      const table=f=>Array.from({length:size},(_,r)=>Array.from({length:size},(_,c)=>f(r,c)?1:0))
      // height rows go from back to front; seen from the right, the front row is on the left
      const column=c=>Math.max(0,...heights.map(r=>r[c]??0)),row=r=>Math.max(0,...heights[r]??[0])
      list=[{name:'前視圖',cells:table((r,c)=>column(c)>=size-r)},{name:'上視圖',cells:table((r,c)=>(heights[r]?.[c]??0)>0)},
        {name:'右視圖',cells:table((r,c)=>row(rows-1-c)>=size-r)}]
    }
    const slot=W/list.length,size=Math.max(...list.map(v=>Math.max(v.cells.length,v.cells[0].length))),cell=Math.min(34,(slot-20)/size)
    const top=depth?24:8,b=board(top+size*cell+(depth?50:30),alt)
    list.forEach((v,i)=>{
      const left=slot*i+(slot-cell*v.cells[0].length)/2,rows=v.cells.length,cols=v.cells[0].length
      const square=(c,r)=>closed([[left+c*cell,top+r*cell],[left+(c+1)*cell,top+r*cell],[left+(c+1)*cell,top+(r+1)*cell],[left+c*cell,top+(r+1)*cell]])
      v.cells.forEach((line,r)=>line.forEach((on,c)=>{if(on)b.shade(square(c,r));b.path(square(c,r),{width:on?2:1})}))
      b.path(closed([[left,top],[left+cols*cell,top],[left+cols*cell,top+rows*cell],[left,top+rows*cell]]),{width:4})
      const mid=left+cols*cell/2,foot=top+rows*cell
      if(depth&&v.name==='上視圖'){b.text([mid,top-12],'後');b.text([mid,foot+14],'前')}
      b.text([mid,top+size*cell+(depth?36:18)],v.name)
    })
    return b.node
  }

  // segments (dot at both ends), rays (dot, then arrow), lines (two arrows), right angle marks and dash-dot mirror axes
  function geometry({lines=[],points=[],right=[],axes=[],shapes=[]},alt){
    const all=[...lines.flatMap(l=>[l.from,l.to]),...axes.flatMap(a=>[a.from,a.to]),...shapes.flat(),...points]
    const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
    const k=Math.min((W-110)/(x1-x0||1),220/(y1-y0||1)),pad=44,height=(y1-y0)*k+2*pad,left=(W-(x1-x0)*k)/2
    const b=board(height,alt),at=([x,y])=>[left+(x-x0)*k,pad+(y1-y)*k]
    const unit=(p,q)=>{const m=Math.hypot(q[0]-p[0],q[1]-p[1])||1;return [(q[0]-p[0])/m,(q[1]-p[1])/m]}
    const head=(tip,[ux,uy])=>{for(const s of [1,-1])b.line(tip,[tip[0]-12*ux-6*s*uy,tip[1]-12*uy+6*s*ux],2.5)}
    for(const s of shapes)b.path(closed(s.map(at)))
    const segments=shapes.flatMap(s=>s.map((p,i)=>[at(p),at(s[(i+1)%s.length])]))
    for(const l of lines){
      let p=at(l.from),q=at(l.to)
      const u=unit(p,q),ends=[p,q]
      // a ray runs past its second point, a line past both
      if(l.kind!=='segment'){q=[q[0]+26*u[0],q[1]+26*u[1]];head(q,u)}
      if(l.kind==='line'){p=[p[0]-26*u[0],p[1]-26*u[1]];head(p,[-u[0],-u[1]])}
      b.line(p,q,2.5,l.dashed?'7 5':null)
      segments.push([p,q])
      if(l.kind!=='line')b.dot(ends[0],4.5)
      if(l.kind==='segment')b.dot(ends[1],4.5)
      if(l.label){const n=[u[1],-u[0]];b.text([(ends[0][0]+ends[1][0])/2+n[0]*16,(ends[0][1]+ends[1][1])/2+n[1]*16],l.label)}
    }
    for(const a of axes){
      const p=at(a.from),q=at(a.to)
      b.line(p,q,3,'12 5 2 5',{stroke:'var(--primary)'})
      segments.push([p,q])
      const up=p[1]<=q[1]?p:q
      b.text([up[0],up[1]-14],a.label??'對稱軸')
    }
    for(const r of right){
      const o=at(r.at),u=unit(o,at(r.a)),v=unit(o,at(r.b)),m=13
      b.path('M'+[o[0]+u[0]*m,o[1]+u[1]*m]+'L'+[o[0]+(u[0]+v[0])*m,o[1]+(u[1]+v[1])*m]+'L'+[o[0]+v[0]*m,o[1]+v[1]*m],{width:2})
    }
    // each point name takes the neighbouring spot crossed by the fewest lines
    const placed=[]
    for(const [x,y,name] of points){
      const p=at([x,y])
      b.dot(p,4.5)
      if(!name)continue
      const w=wide(name)
      const spots=[[1,-1],[-1,-1],[1,1],[-1,1],[0,-1],[0,1],[1,0],[-1,0]].map(([i,j])=>[p[0]+i*(w/2+8),p[1]+j*16])
      const cost=([cx,cy])=>{const r=[cx-w/2,cy-9,cx+w/2,cy+9]
        return segments.filter(([s,t])=>Array.from({length:81},(_,n)=>[s[0]+(t[0]-s[0])*n/80,s[1]+(t[1]-s[1])*n/80]).some(([a,c])=>a>r[0]&&a<r[2]&&c>r[1]&&c<r[3])).length+
          10*placed.filter(o=>r[0]<o[2]&&r[2]>o[0]&&r[1]<o[3]&&r[3]>o[1]).length}
      const best=spots.reduce((m,s)=>cost(s)<cost(m)?s:m)
      placed.push([best[0]-w/2,best[1]-9,best[0]+w/2,best[1]+9])
      b.text(best,name)
    }
    return b.node
  }
  return {sector,grid,solid,net,pie,water,plane,histogram,views,geometry}
}
