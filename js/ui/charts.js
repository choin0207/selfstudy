import {el,box,stack,row,p,note,btn,details,table,wide,status} from './dom.js'
import {display,trend,compare,retention,timeSummary,weekly,stableCount} from '../core/stats.js'
import {dayOf,ordered,isEffective} from '../core/engine.js'
import {date} from './course.js'
const percent=x=>Math.round(x*100)+'%'
const range=d=>percent(d.lo)+'–'+percent(d.hi)
function svg(tag,attrs,text){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v)
  if(text!=null)node.textContent=text
  return node
}
export function chart(d,points=[],events=[]){
  const root=stack();root.dataset.chart=d.mode
  if(d.mode==='none'){root.append(p('還沒有自己作答的紀錄。'));return root}
  if(d.mode==='count'){root.append(p('答對 '+d.k+' 題，共 '+d.n+' 題'));return root}
  root.append(p(percent(d.p)+'（可能範圍 '+range(d)+'）'))
  const multi=d.mode==='trend'&&points.length>1,w=wide()?720:343,h=multi?(wide()?320:240):64
  const graph=svg('svg',{role:'img',viewBox:'0 0 '+w+' '+h,width:'100%',style:'max-width:'+w+'px',
    'aria-label':multi?points.length+' 個點，從 '+percent(points[0].p)+' 到 '+percent(points.at(-1).p):percent(d.p)+'，可能範圍 '+range(d)})
  function line(x1,y1,x2,y2,color='text',size=2,cls=''){
    graph.append(svg('line',{x1,y1,x2,y2,stroke:'var(--'+color+')','stroke-width':size,class:cls}))
  }
  function label(x,y,t,anchor='middle'){graph.append(svg('text',{x,y,fill:'var(--text)','text-anchor':anchor,'font-size':14},t))}
  function dot(x,y){graph.append(svg('circle',{cx:x,cy:y,r:5,fill:'var(--primary)'}))}
  root.append(graph)
  if(!multi){
    const x=v=>16+v*(w-32)
    line(16,28,w-16,28,'line',1);line(x(d.lo),28,x(d.hi),28,'text',2,'interval')
    for(const v of [d.lo,d.hi])line(x(v),22,x(v),34)
    dot(x(d.p),28);label(4,58,'0%','start');label(w-4,58,'100%','end')
    if(d.n<20)root.append(note('題數還少，先參考'))
  }else{
    const dx=(w-76)/(points.length-1),x=i=>60+i*dx,y=v=>16+(1-v)*(h-56)
    for(const v of [0,.25,.5,.75,1]){
      label(44,y(v)+5,percent(v),'end');line(48,y(v),w-16,y(v),'surface-2',1)
    }
    let current=0
    const live=status(),rows=[]
    function show(j){current=Math.max(0,Math.min(points.length-1,j));live.textContent=rows[current].join('，')}
    points.forEach((pt,j)=>{
      const X=x(j),Y=y(pt.p),day=dayOf(pt.at_ms)
      if(j)line(x(j-1),y(points[j-1].p),X,Y,'primary')
      line(X,y(pt.hi),X,y(pt.lo),'text',2,'interval')
      for(const v of [pt.lo,pt.hi])line(X-6,y(v),X+6,y(v))
      dot(X,Y)
      // counted back from the newest point so the last two dates never touch
      if((points.length-1-j)%Math.ceil(108/dx)===0)label(X,h-12,date(day),j===points.length-1?'end':j?'middle':'start')
      rows.push([date(dayOf(events[j*10]?.at_ms??pt.at_ms))+'到'+date(day),'10 題對 '+pt.k+' 題','可能範圍 '+range(pt)])
      if(dx>=56){
        const hit=svg('rect',{x:Math.min(w-48,X-24),y:Math.max(0,Y-24),width:48,height:48,fill:'transparent',tabindex:0,'aria-label':rows[j].join('，')})
        for(const evt of ['click','focus'])hit.addEventListener(evt,()=>show(j))
        graph.append(hit)
      }
    })
    show(points.length-1);root.append(note('橫軸日期是每 10 題中最後一題的臺灣日期。'),live)
    if(dx<56)root.append(row(btn('上一點','prev-point',()=>show(current-1)),btn('下一點','next-point',()=>show(current+1))))
    if(d.n%10)root.append(note('最近 '+d.n%10+' 題還沒滿 10 題，先不畫。'))
    root.append(details('看數字表',table(['日期','題數','可能範圍'],rows)))
  }
  root.append(note('題數越少，範圍越寬。這是 95% Wilson 區間。'))
  return root
}
export function performanceChart(events,skill,difficulty){
  const a=ordered(events).filter(e=>e.skill_id===skill&&e.difficulty===difficulty&&isEffective(e))
  return chart(display(a.filter(e=>e.correct).length,a.length),trend(a),a)
}
export function trends(events,k,d,day){
  const a=ordered(events).filter(e=>e.skill_id===k&&e.difficulty===d),filter={skill:k,difficulty:d,support:3}
  const t=timeSummary(events,filter),weeks=weekly(events).slice(-12)
  const result=compare(a.filter(x=>dayOf(x.at_ms)>day-28),a.filter(x=>dayOf(x.at_ms)<=day-28&&dayOf(x.at_ms)>day-56))
  const bars=box('row')
  if(weeks.length){
    const max=Math.max(...weeks.map(x=>x.n))
    for(let w=Math.max(weeks[0].week,weeks.at(-1).week-77);w<=weeks.at(-1).week;w+=7){
      const {n,days}=weeks.find(x=>x.week===w)||{n:0,days:0}
      bars.append(el('div',{style:'align-self:end;text-align:center'},n,el('div',{style:'margin:auto;width:24px;background:var(--primary);height:'+100*n/max+'px'}),note(date(w)+' · '+days+' 天')))
    }
  }
  return stack(el('h2',{},'自己作答的正確率'),performanceChart(events,k,d),
    p(({insufficient:'兩段時期各要 20 題，並各練習 3 天以上，才能比較。',no_difference:'目前看不出差別。',higher:'這段時間的答對比例較高。',lower:'這段時間的答對比例較低。'})[result]),
    details('延後複習保留率',...retention(a).map(r=>stack(p(r.interval+' 天，含重複題 '+r.repeated+' 題'),chart(r)))),
    el('h2',{},'每週練習天數與題數'),bars,el('h2',{},'作答時間'),note('只算答對且沒有離開頁面的題目'),
    p(t.n<10?'題數還不夠':'中位數 '+Math.round(t.median)/1000+' 秒，四分位距 '+Math.round(t.iqr)/1000+' 秒'),
    p('累計「穩定會了」技能數 '+(stableCount(events).at(-1)?.n||0)))
}
