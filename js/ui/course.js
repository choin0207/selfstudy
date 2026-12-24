import {main,el,box,stack,row,p,note,msg,details,title,btn,big,primary,option,group,table,modal,close,subjects,stages,grades,actions,wide} from './dom.js'
import {catalog,loadUnit} from '../../content/catalog.js'
import {nextStep,todayOptions,pickMixSet,pickExample} from '../core/picker.js'
import {makeRng} from '../core/rng.js'
import {RULES as R} from '../core/rules.js'
import {dayOf} from '../core/engine.js'
import {now} from '../data/clock.js'
export const states={new:'還沒開始',learning:'練習中',provisional:'暫定會了',stable:'穩定會了',needs_review:'需要複習'}
export const skillName=k=>catalog.flatMap(u=>u.skills).find(x=>x.id===k)?.name||k
export const unitRow=id=>catalog.find(u=>u.id===id)
// Taiwan day number -> "12月24日"; the year is added only when it is not the current one
export function date(d){
  const t=new Date(d*86400000),other=t.getUTCFullYear()!==new Date(dayOf(now())*86400000).getUTCFullYear()
  return t.toLocaleDateString('zh-TW',{timeZone:'UTC',...(other?{year:'numeric'}:{}),month:'long',day:'numeric'})
}
export const when=d=>el('span',{class:'nowrap'},date(d))
// Internal editorial marks in the course map never reach the student
const shown=title=>title.replace(/（(未查到編碼|選)）/g,'')
let showPlanned=false
export const more=s=>s?.pass_count===1?'再確認一次就會到「穩定會了」。':'還要在兩個不同的日子，各用 3 題確認。'
export const restart=s=>'明天會從有'+(s===0?'完整':'部分')+'步驟的題目開始。'
export const exhausted=d=>'這個技能的新題目做完了。'+date(d)+'會有題目可以做。可以先換一個單元。'
// Where "continue" really lands: the local draft knows the question on screen, even one answered but not closed (F3)
function resumeText(open,d,stage){
  const local=d?.active&&d.segment_id===open.segment_id?d:null
  if(local?.answered&&local.index+1>=local.planned_n)return stage+'的最後一題已經送出。按下去完成這一段'
  const n=local?local.index+1:Math.min(open.n+1,open.planned_n??open.n+1)
  return '從'+stage+'的第 '+n+' 題開始'
}
// Catalog rows by subject then grade; rows of the same subject and grade keep the catalog order
export const sortedCatalog=()=>[...catalog].sort((a,b)=>Object.keys(subjects).indexOf(a.subject)-Object.keys(subjects).indexOf(b.subject)||a.grade-b.grade)
// Both devices may have sent every question without this one closing the segment: then there is nothing to continue.
// (The last question answered here but not yet closed stays, so the child can press to finish it.)
export function openState(state,d){
  const open=state.open_segment
  if(!open||open.planned_n==null||open.n<open.planned_n)return state
  const closing=d?.active&&d.segment_id===open.segment_id&&d.answered&&d.index+1>=d.planned_n
  return closing?state:{...state,open_segment:null}
}
export function today({state:saved,day,user,d,page,go,start,continueSegment,leave,setNotice}){
  const state=openState(saved,d)
  page('today','今天要做什麼')
  const options=todayOptions({...state,grade:user.grade},catalog,day)
  const skip=Object.entries(state.skills).find(([,s])=>s.skip_run===R.SKIP_NOTICE)
  if(skip){
    const key='selfstudy:skip:'+user.student_id+':'+skip[0]+':'+state.count
    if(!sessionStorage.getItem(key)){
      main.append(msg('「'+skillName(skip[0])+'」已經跳過 3 次。可以先看範例，也可以之後再做。'))
      sessionStorage.setItem(key,'1')
    }
  }else if(state.reviews[day]&&!options.some(o=>o.kind==='review'))main.append(msg('今天到期的複習都做完了。可以在這裡結束，也可以選新的單元。'))
  const choices=options.map(o=>{
    if(o.kind==='pick')return [Object.keys(state.units).length?'換一個單元':'選第一個單元','到課程地圖選',auto=>go(auto&&o.target_unit?'unit/'+o.target_unit:'map')]
    if(o.kind==='review'){
      const n=Math.min(R.REVIEW_DAILY_MAX-(state.reviews[day]||0),o.skills.reduce((n,k)=>{
        const s=state.skills[k];return n+R.REVIEW_SET-(s.review_acc[k+':'+s.due_day]?.n||0)
      },0))
      return ['複習學過的技能',n+' 題。'+o.skills.map(skillName).join('、'),()=>start('review',unitRow(o.skills[0].split('.')[0]),o)]
    }
    const open=state.open_segment?.unit_id===o.unit_id&&state.open_segment
    return ['繼續：'+unitRow(o.unit_id).title,open?resumeText(open,d,stages[o.step]):'接著做'+stages[o.step],
      ()=>open?continueSegment(open):start(o.step,unitRow(o.unit_id),o)]
  })
  choices.forEach(([t,info,run],i)=>main.append(big(t,info,options[i].kind,()=>run(false))))
  main.append(btn('幫我選','auto',()=>{
    const i=options.findIndex(o=>o.recommended),o=options[i]
    setNotice('幫你選了：'+(unitRow(o.target_unit)?.title||choices[i][0]));return choices[i][2](true)
  }),note('依照：先複習，再繼續上次，最後是新單元'),row(btn('我的紀錄','me',()=>go('me'),'link'),btn('換人使用','switch',leave,'link')))
}
export async function mapPage({state,user,page,go},grade=user.grade){
  const maps=await Promise.all(Object.keys(subjects).map(async k=>(await import('../../content/map/'+k+'.js'))))
  page('map','課程地圖',{large:true})
  const intro=p()
  main.append(intro)
  function cell(k,g,i){
    if(k==='science'&&g===8)return p('8 年級分成物理和化學。')
    if(['physics','chemistry'].includes(k)&&g<8)return p('內容在「自然科學」。')
    const list=stack()
    for(const u of catalog.filter(x=>x.subject===k&&x.grade===g)){
      const a=u.skills.map(x=>state.skills[x.id]?.status||'new'),n=a.filter(x=>x==='stable').length
      const first=a.find(x=>x!=='stable')||'stable'
      list.append(big(u.title,(first==='new'?'可以開始':states[first])+(a.length>1?'。'+a.length+' 個技能中，'+n+' 個穩定會了':''),'unit',()=>go('unit/'+u.id)))
    }
    const data=maps[i].map??Object.values(maps[i])[0]
    const planned=(Array.isArray(data)?data.filter(x=>x.grade===g&&!x.available&&!unitRow(x.id)):data[g]||[])
    const lines=showPlanned?planned.map(x=>note(shown(x.title||x)+'　尚未製作')):[]
    list.append(...lines.slice(0,3))
    if(lines.length>3)list.append(details('還有 '+(lines.length-3)+' 個尚未製作的單元',...lines.slice(3)))
    if(!list.childNodes.length)list.append(note('還沒有單元'))
    return list
  }
  const keys=Object.keys(subjects),board=stack()
  // the student's own grade is the first column on wide screens and the preselected one on phones
  const columns=[user.grade,...grades.filter(g=>g!==user.grade)]
  let current=grade
  function redraw(){
    intro.textContent=showPlanned?'有框線的單元可以開始。寫「尚未製作」的單元還不能用。':'有框線的單元可以開始。'
    if(wide())board.replaceChildren(table(['科目',...columns.map(g=>g+' 年級'+(g===user.grade?'（你的年級）':''))],
      keys.map((k,i)=>[subjects[k],...columns.map(g=>cell(k,g,i))]),'map'))
    else{
      const content=stack()
      const show=g=>{current=g;content.replaceChildren(title(g+' 年級'+(g===user.grade?'（你的年級）':'')),
        ...keys.map((k,i)=>stack(title(subjects[k]),cell(k,g,i))))}
      board.replaceChildren(group('年級',box('row grade',grades.map(g=>option('grade',g,g,g===current,()=>show(g))))),content);show(current)
    }
  }
  redraw()
  main.append(board,option('planned',1,'顯示尚未製作的單元',showPlanned,e=>{showPlanned=e.target.checked;redraw()},true,'show-planned'))
}
export async function unitPage(ctx,id){
  const {day,page,go,start,continueSegment,example}=ctx,state=openState(ctx.state,ctx.d)
  const u=await loadUnit(id),a=state.units[id],next=nextStep(state,unitRow(id),day)
  const mix=pickMixSet(state,u,{},day,makeRng(0))
  const open=state.open_segment?.unit_id===id&&state.open_segment
  page('unit',u.title,{stage:next.step==='done'?'mix':open?.stage||next.step,unit:u.id})
  main.append(note(subjects[u.subject]+'　'+u.grade+' 年級'),title('這個單元要學會'),
    el('ul',{},u.skills.map(s=>el('li',{},s.name))),
    box('panel',p('要做什麼：'+u.task_line),p('共幾題：每段 5 題，做完一段可以停'),p('共幾張：'+u.concept.length+' 張卡片'),p('做完會怎樣：回到選擇頁，可以休息、繼續或結束')))
  const locked=u.skills.find(x=>state.skills[x.id]?.locked_until_day>day)
  if(locked)main.append(msg('這個技能今天先停。'+restart(state.skills[locked.id].support)),
    row(btn('看範例','example',()=>example(u,locked.id)),btn('換單元','switch-unit',()=>go('map'))))
  if(next.reason==='exhausted')main.append(msg(exhausted(next.untilDay)))
  if(next.step!=='wait'||mix){
    const continuing=!!a&&!['done','wait','mix'].includes(next.step)
    let choice=continuing?'resume':mix&&['mix','done','wait'].includes(next.step)?'mix':'full'
    const pick=(v,t,info)=>option('start',v,stack(t,note(info)),choice===v,()=>{choice=v},false,'start-'+v)
    const starts=[pick('full','從頭學','先看概念，再做生活範例')]
    if(!a?.probe_result)starts.push(pick('try','先試 3 題','學過的人可以選。3 題都第一次就答對，直接自己作答。否則從概念開始。'))
    main.append(group('選擇起點',continuing?[pick('resume','繼續上次',stages[open?.stage||next.step]),details('重新選起點',...starts)]:starts,
      mix&&pick('mix',next.step==='done'?'再做一組綜合題':'做綜合題','把學過的方法用在同一個情境')))
    if(!mix)main.append(note('至少 1 個技能到「暫定會了」，綜合題就會打開。'))
    actions(primary('開始',()=>choice==='resume'&&open?continueSegment(open):start(({full:'concept',try:'probe',resume:next.step,mix:'mix'})[choice],u,next)))
  }
  main.append(details('單元資料',...u.codes.map(c=>p(c.code+' '+c.note)),u.grade_note))
}
