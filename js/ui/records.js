import {main,el,box,stack,row,p,note,msg,title,btn,primary,option,field,pin,invalid,select,details,table,modal,close,subjects,grades,actions,wide,status,rich,weak,weakText,weakRule,stages,levels} from './dom.js'
import * as A from '../data/admin.js'
import {catalog,loadUnit} from '../../content/catalog.js'
import {dayOf,ordered,replay,explain,newSkill,flat} from '../core/engine.js'
import {buildItem} from '../core/item.js'
import {errorTop} from '../core/stats.js'
import {toCsv} from '../core/csv.js'
import {performanceChart,trends} from './charts.js'
import {states,skillName,unitRow,date,when,more,sortedCatalog} from './course.js'
import {makeRng} from '../core/rng.js'
import {time} from './entry.js'
import {now} from '../data/clock.js'
import {steps} from './lesson.js'
import {challengeRecords} from './challenge.js'
const iso=d=>new Date(d*86400000).toISOString().slice(0,10)
const dateOf=e=>iso(dayOf(e.at_ms))
const moment=ms=>el('span',{class:'nowrap'},date(dayOf(ms))+' '+time(ms))
const supportNames=['完整步驟','前面步驟已填','依步驟名稱作答','自己作答']
// "new" with answers on record means only try-out or mixed questions so far, never practice (DESIGN 6.3)
const statusText=(status,answered)=>status==='new'&&answered?'還沒開始練習':states[status]
const difficulty=['基本題','標準題','變化題']
const skills=sortedCatalog().flatMap(u=>u.skills.map(x=>[x.id,u.title+' · '+x.name]))
const due=(s,day)=>s.due_day==null?'尚未安排':s.due_day<=day?'今天':date(s.due_day)
const kinds={attempt:'作答',concept:'概念',session:'學習活動',override:'人工調整',adjust:'系統調整',correction:'更正',hint:'提示',challenge:'挑戰題'}
const fields={support:'支持級別',difficulty:'難度',due_day:'下次複習日',unlock:'解除今天的停損',status:'狀態',locked_until_day:'停損到',stop_run:'停損次數',pass_count:'通過次數',review_index:'複習階段'}
// the local edition shows the four words the child chose from
let words=supportNames
const fmt=(k,v)=>v==null?'無':k.endsWith('day')?date(v):k==='support'?words[v]??String(v):states[v]||String(v)
async function itemFor(e,u){
  u??=await loadUnit(e.unit_id)
  const source=[...u.templates,...u.bank,...(u.mix_sets??[]).flatMap(m=>m.items??[])].find(x=>x.id===e.template_id)
  return source?buildItem(source,e):generatedItem(u,e)
}
// Item of a generated mix set (m.gen), rebuilt from the set seed stored with the answer. null when the record has no
// set seed or the rebuilt question differs from the recorded one (the material changed).
function generatedItem(u,e){
  const set=u.mix_sets?.find(m=>m.gen&&String(e.template_id).startsWith(m.id+'.'))
  const source=set&&e.set_seed!=null&&set.gen(makeRng(e.set_seed)).items.find(x=>x.id===e.template_id)
  const item=source&&buildItem(source,e)
  return item&&item.prompt_text===e.prompt_text&&item.answer_text===e.answer_text?item:null
}
// DESIGN 8.7 / 8.8: remind when the last wake-up is over 4 days old or storage is over 360 MB (bytes, ms in; text lines out)
export function siteReminders({db_bytes,heartbeat_ms},at){
  const out=[],steps='請到 GitHub 的「Actions」頁，打開「Keep database active」，確認沒有停用，再按「Run workflow」。'
  if(!heartbeat_ms)out.push('還沒有喚醒紀錄。'+steps)
  else if(at-heartbeat_ms>4*86400000)out.push('超過 4 天沒有喚醒資料庫。'+steps)
  if(db_bytes>360e6)out.push('已用容量超過 360 MB。請點每位學生的名稱，到「原始紀錄」按「下載 CSV」保存，再找管理網站的人處理。')
  return out
}
const chosen=e=>'自己選了'+stages[e.stage]+'：'+levels[e.chosen_support]
// Choice, multi and order answers are stored as option indexes. Returns the option texts, or the raw value
// when the item of that record (same template version and item key) cannot be rebuilt. Never throws.
export async function readableAnswer(e,list=false){
  const raw=String(e.raw_answer??'')
  if(e.kind==='session'&&e.chosen_support!=null)return chosen(e)
  if(e.kind==='challenge')return e.answer_given??''
  if(e.kind!=='attempt'||e.raw_answer==null)return raw
  // "2 1/2" from the three cells reads as a mixed number only with 又
  if(/^-?\d+ \d+\/\d+$/.test(raw))return (e.support===0?'理由題：':'')+raw.replace(' ',' 又 ')
  // at full support the student answers the reason question, not the question shown: say so
  return (e.support===0?'理由題：':'')+await optionText(e,raw,list)
}
// An option index that cannot be turned into text says why: the unit file did not load, or the material changed
const unreadable=(e,raw,why)=>typeof e.raw_answer==='string'?raw:raw+'（'+why+'）'
const CHANGED='教材已經改過，這是原始紀錄值',OFFLINE='讀不到教材，請檢查網路'
async function optionText(e,raw,list){
  let u
  try{u=await loadUnit(e.unit_id)}catch{return unreadable(e,raw,unitRow(e.unit_id)?OFFLINE:CHANGED)}
  try{
    // a generated set recorded without its seed cannot be rebuilt: show the stored value as it is
    if(e.set_seed==null&&u.mix_sets?.some(m=>m.gen&&String(e.template_id).startsWith(m.id+'.')))return raw
    const item=await itemFor(e,u)
    if(!item||item.template_version!==e.template_version||item.item_key!==e.item_key)return unreadable(e,raw,CHANGED)
    const spec=e.support===0?{type:'choice',options:item.reason.options}:e.support===2?item.steps.at(-1).blank:item.answer
    if(!['choice','multi','order'].includes(spec.type))return raw
    const texts=[e.raw_answer].flat().map(i=>spec.options[i]?.text??spec.options[i])
    if(!texts.every(t=>typeof t==='string'))return raw
    if(spec.type!=='order')return texts.join('、')
    // pages show a numbered list, the CSV keeps one line per record
    return list?'\n'+texts.map((t,n)=>(n+1)+'. '+t).join('\n'):texts.join(' → ')
  }catch{return unreadable(e,raw,CHANGED)}
}
// Shows the raw value at once and swaps in the readable text when the unit file is there
function answerText(e,prefix=''){
  const node=el('span',{class:'answer-text'},prefix+(e.raw_answer??(prefix?'未填':'')))
  if(e.chosen_support!=null&&e.kind==='session')node.textContent=chosen(e)
  if(e.kind==='challenge'){node.textContent=prefix+(e.answer_given??'');return node}
  if(e.raw_answer!=null)readableAnswer(e,true).then(t=>{node.textContent=prefix+t})
  return node
}
// CSV of DESIGN 8.6 (raw values untouched) plus a last column with the readable answer
export async function exportCsv(rows,person){
  const lines=[]
  for(const row of rows){
    const csv=toCsv([row],person),cut=csv.indexOf('\r\n')
    if(!lines.length)lines.push(csv.slice(0,cut)+',answer_readable')
    let text=await readableAnswer(flat(row))
    // Excel reads "11/15" as a date, "=…" as a formula, "007" as 7. A leading zero-width space keeps the cell
    // text and looks the same; programs read the untouched payload_json (or drop U+200B).
    if(/^[\x20-\x7e\t\u3000\uff01-\uff5e]/.test(text))text='\u200b'+text
    lines.push(csv.slice(cut+2,-2)+',"'+text.replaceAll('"','""')+'"')
  }
  return lines.join('\r\n')+'\r\n'
}
export async function downloadCsv(rows,person,label){
  const url=URL.createObjectURL(new Blob([await exportCsv(rows,person)],{type:'text/csv;charset=utf-8'}))
  el('a',{href:url,download:'practice_'+person.id.slice(0,8)+'_'+label+'.csv'}).click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
// Subject, then grade, then catalog order; taken from the catalog rows, never from the unit id text
export function skillOrder(keys){
  const order=Object.keys(subjects),at=k=>catalog.findIndex(u=>u.skills.some(x=>x.id===k))
  return [...keys].sort((a,b)=>{
    const i=at(a),j=at(b),u=catalog[i],v=catalog[j]
    return order.indexOf(u.subject)-order.indexOf(v.subject)||u.grade-v.grade||i-j||a.localeCompare(b)
  })
}
// One-subject filter of the export (DESIGN 8.6)
export const inSubject=(e,subject)=>!subject||!(e.kind==='session'&&!e.skill_id)&&
  (e.subject||unitRow(e.unit_id||e.skill_id?.split('.')[0])?.subject)===subject
export function me({state,events,day,page,go,local}){
  page('me','我的紀錄')
  main.append(p('這裡只記錄練習，不和別人比較。'))
  if(!local&&!navigator.onLine)main.append(msg('這裡是這台裝置上的紀錄。連線後會更新。'))
  const all=ordered(events).filter(x=>x.kind==='attempt'),recent=all.filter(x=>x.try_no===1&&dayOf(x.at_ms)>day-7)
  const challenge=challengeRecords(events)
  if(!all.length&&!challenge.length){main.append(p('還沒有紀錄。做完第一題後，會出現在這裡。'),btn('選第一個單元','pick',()=>go('map')));return}
  if(all.length)main.append(p('最近 7 天：練習 '+new Set(recent.map(dateOf)).size+' 天，做了 '+recent.length+' 題'))
  for(const [key,name] of Object.entries(subjects)){
    const rows=[]
    for(const u of catalog.filter(u=>u.subject===key&&state.units[u.id]))for(const {id,name} of u.skills){
      const s=state.skills[id]||newSkill(),last=all.findLast(e=>e.skill_id===id)
      const info={new:'○ 還沒有作答。',learning:'正在累積題目。',stable:'■ 改天確認過了。之後偶爾複習。',provisional:'● '+more(s),needs_review:'□ 安排了幾題複習。'}
      if(s.status==='new'&&last)info.new=all.filter(e=>e.skill_id===id).every(e=>e.stage==='probe')?'○ 做過先試 3 題。':'○ 有作答紀錄。'
      rows.push([details(name,note('這裡算的是：自己作答、沒有看提示、第一次送出的答案。'),
        ...difficulty.map((t,j)=>stack(title(t),performanceChart(all,id,j+1)))),stack(statusText(s.status,!!last),el('small',{class:s.status==='learning'?'half':''},info[s.status])),last?when(dayOf(last.at_ms)):'無',due(s,day)])
    }
    if(rows.length)main.append(title(name),table(['技能','狀態','最近練習','下一次'],rows))
  }
  main.append(...challenge)
  if(all.length)main.append(details('看做過的題目',...all.slice(-20).reverse().map(e=>{
    const entry=details(date(dayOf(e.at_ms))+'　'+e.prompt_text.split('\n')[0],p(answerText(e,'你的答案：')),p(e.skipped?'跳過':e.correct?'✓ 答對了':'○ 還沒答對'))
    entry.addEventListener('toggle',async()=>{
      if(!entry.open)return
      let u
      try{u=await loadUnit(e.unit_id)}catch{entry.append(p('這個單元沒有打開。請檢查網路，再重新整理頁面。'));return}
      const i=await itemFor(e,u).catch(()=>null)
      if(i&&i.template_version===e.template_version&&i.item_key===e.item_key)entry.append(steps(i))
      else entry.append(p('這一題的教材已經改過，看不到步驟。'),p('正確答案：',rich(e.answer_text)))
    },{once:true})
    return entry
  })))
}
function login(ctx,err){
  const {page,go}=ctx
  page('adult-login','家長或老師登入',{back:()=>go('enter')})
  const email=field('電子郵件',{type:'email',autocomplete:'username'}),pass=field('密碼',{type:'password',autocomplete:'current-password'})
  main.append(email.wrap,pass.wrap,note('帳號由網站管理者建立。'),btn('回到學生入口','enter',()=>go('enter')))
  if(err)main.append(msg(err==='forbidden'?'這個帳號沒有查看權限。請聯絡網站管理者。':'登入已過期。請再登入一次。'))
  actions(primary('登入',async()=>{
    const r=await A.adminSignIn(email.input.value.trim(),pass.input.value);pass.input.value=''
    if(r.ok)return go('adult')
    invalid(email.input,navigator.onLine?'電子郵件或密碼不對。':'現在離線，沒辦法登入。')
  }))
}
let openTab={}
// own={person,raw,back}: the records on this device, with no parent sign-in and nothing that needs a server
export async function adult(ctx,id,tab,notice='',own){
  // a redraw (window width changed) keeps the tab the parent was on
  tab??=openTab.id===id?openTab.index:0
  words=own?levels:supportNames
  const {page,go}=ctx
  if(!own&&!sessionStorage.getItem('selfstudy:admin'))return login(ctx)
  function fail(r){
    if(['forbidden','bad_token'].includes(r.error))return login(ctx,r.error)
    page(id?'adult-student':'adult-list','家長或老師')
    main.append(msg('現在離線，看不到最新紀錄。'),btn('重新連線','reconnect',()=>adult(ctx,id,tab)))
  }
  const list=own?{ok:true,data:[own.person]}:await A.listStudents()
  if(!list.ok)return fail(list)
  const person=list.data.find(s=>s.id===id)
  if(!person){
    openTab={}
    page('adult-list','學生',{back:()=>go('enter')})
    const tasks=[]
    if(!list.data.length)main.append(p('還沒有學生。請學生在入口輸入名稱，選「我第一次來」。'))
    else main.append(table(['名稱','年級','最近練習日','最近 7 天題數','需要注意'],list.data.map(s=>{
      const info=p('正在整理')
      tasks.push(async()=>{
        const r=await A.loadStudent(s.id)
        if(!r.ok)return fail(r)
        const rows=Object.entries(replay(r.data).state.skills),notes=[]
        for(const [k,v] of rows)if(v.stop_run>=3||v.locked_until_day>ctx.day)
          notes.push(skillName(k)+'：'+(v.stop_run>=3?(unitRow(k.split('.')[0]).grade===5?'建議和大人一起看範例':'建議換較低年級的單元'):'建議一起看'))
        const count=rows.filter(([,v])=>v.status==='needs_review').length
        if(count)notes.push(count+' 個技能需要複習')
        info.textContent=notes.join('。')||'無'
      })
      return [btn(s.name,'student',()=>go('adult/'+s.id)),s.grade,s.last_attempt_ms?when(dayOf(s.last_attempt_ms)):'無',s.attempts_7d||0,info]
    })))
    const site=await A.siteStatus()
    if(!site.ok)return fail(site)
    const {db_bytes,heartbeat_ms,registration_open}=site.data
    const reminders=siteReminders(site.data,now())
    const status_box=details('網站狀態',p('已用容量 '+(db_bytes/1e6).toFixed(2)+' MB'),p('上次喚醒 '+(heartbeat_ms?date(dayOf(heartbeat_ms))+' '+time(heartbeat_ms):'無')),
      ...reminders.map(t=>p(t)),
      option('registration',1,'開放新學生',registration_open,async e=>{
        const input=e.target,r=await A.setRegistration(input.checked)
        if(!r.ok){input.checked=!input.checked;fail(r)}
      },true))
    // open the block when something needs doing, so the reminder is not hidden
    status_box.open=reminders.length>0
    main.append(status_box,btn('登出','logout',()=>{sessionStorage.removeItem('selfstudy:admin');return go('enter')}))
    await Promise.all(tasks.map(fn=>fn()));return
  }
  const r=own?{ok:true,data:own.raw}:await A.loadStudent(id)
  if(!r.ok)return fail(r)
  const raw=r.data,events=ordered(raw),{state}=replay(raw)
  // warn before leaving with something typed or opened but not sent
  const unsent=()=>!!main.querySelector('.override-form > *')||Array.from(main.querySelectorAll('input[inputmode=numeric]')).some(x=>x.value)
  const leaveTo=(route,what)=>()=>{
    if(!unsent())return go(route)
    modal(false,p('有還沒存的修改。現在'+what+'，這些修改不會存。'),row(btn('繼續修改','cancel',close),btn(what+'，不存','discard',()=>{close();return go(route)})))
  }
  page('adult-student',person.name+'，'+person.grade+' 年級',{back:own?.back??leaveTo('adult','返回'),settings:leaveTo('settings','離開'),large:true})
  ctx.guardLeave(unsent)
  main.append(p('這些數字只描述在本網站的練習表現，不能用來判斷專注力、智力、特質或藥效。同一天的題目彼此相關，實際的不確定性比圖上的區間更大。'))
  if(notice)main.append(msg(notice))
  const labels=['技能狀態','長期趨勢','錯誤類型','調整紀錄','原始紀錄'],panel=stack()
  const tabs=el('div',{class:'row',role:'tablist'},labels.map((t,i)=>{
    const b=btn(t,'tab-'+i,()=>show(i));b.setAttribute('role','tab')
    b.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return
      e.preventDefault();const j=(i+(e.key==='ArrowLeft'?4:1))%5;show(j);tabs.children[j].focus()
    };return b
  }))
  const refresh=()=>adult(ctx,id,3,'已調整，並加入調整紀錄。')
  function show(index){
    openTab={id,index}
    Array.from(tabs.children).forEach((b,j)=>{b.setAttribute('aria-selected',index===j);b.tabIndex=index===j?0:-1})
    panel.replaceChildren()
    if(index===0)skillPanel(panel,state,events,ctx.day)
    else if(index===1){
      const out=stack()
      const groups=unitGroups(events,sortedCatalog().flatMap(u=>u.skills.map(x=>({value:x.id,label:u.title+' · '+x.name,unit:u,used:!!state.skills[x.id]}))))
      let k=groups[0][1][0].value,d=2
      const draw=()=>out.replaceChildren(trends(events,k,d,ctx.day))
      panel.append(row(groupedSelect('選技能',groups,v=>{k=v;draw()}),select('選難度',difficulty.map((t,j)=>[j+1,t]),d,v=>{d=+v;draw()})),out);draw()
    }else if(index===2){
      const groups=unitGroups(events,sortedCatalog().map(u=>({value:u.id,label:u.title,unit:u,used:!!state.units[u.id]})))
      const out=stack(),first=groups[0][1][0].value
      async function draw(uid){
        const {top,unclassified}=errorTop(events,uid)
        out.replaceChildren()
        for(const {id,n} of top){
          const e=events.find(x=>x.unit_id===uid&&x.error_type===id)
          const item=await itemFor(e).catch(()=>null)
          out.append(title((item?.errors.find(x=>x.type===id)?.label||(id==='not_reduced'?'尚未約分':id))+' '+n+' 次'),p(e.prompt_text),p(answerText(flat(e),'作答：')))
        }
        out.append(p('認不出是哪一步 '+unclassified+' 次'))
      }
      panel.append(groupedSelect('選單元',groups,draw),out);draw(first)
    }else if(index===3){
      const form=box('stack override-form')
      panel.append(...own?[]:[btn('調整設定','override',()=>adjust(form,id,state,ctx.day,refresh)),form],
        table(['時間','技能','改變','原因','規則版本','來源'],events.filter(e=>['adjust','override'].includes(e.kind)).reverse().map(e=>[
          moment(e.at_ms),skillName(e.skill_id),
          // nothing is locked in the local edition, so no date is shown for a stop
          own&&e.field==='locked_until_day'?'建議先停一下':own&&e.field==='stop_run'?'建議停一下的次數 '+e.before+' → '+e.after:fields[e.field]+' '+fmt(e.field,e.before)+' → '+fmt(e.field,e.after??e.value),
          own&&['stop','no_streak','episode_max'].includes(e.reason)?'建議先停一下':e.n&&e.k!=null?'最近 '+e.n+' 題對 '+e.k+' 題':e.field==='support'&&e.reason==='up'?'連續 2 題答對':e.field==='support'&&e.reason==='down'?'連續 2 題還沒答對':({pass:'先試 3 題都答對',up:'增加難度',down:'降低難度',three_wrong:'連續三題還沒答對',fast:'符合快速精熟條件',window:'符合精熟條件'})[e.reason]||e.reason||'無',e.rule_version||'無',e.kind==='override'?'人工':'系統'])))
    }else exportPanel(panel,raw,person,ctx.day)
  }
  main.append(wide()?tabs:select('選擇要看的內容',labels.map((t,i)=>[i,t]),tab,v=>show(+v)),panel,...own?[]:[studentSettings(person,go)]);show(tab)
}
// Options of a menu grouped by grade and subject. Groups with records come first, and records come first in a group.
function unitGroups(events,items){
  const order=Object.keys(subjects),map=new Map()
  for(const item of items){
    const {grade,subject}=item.unit,key=grade+' 年級　'+subjects[subject]
    if(!map.has(key))map.set(key,{grade,at:order.indexOf(subject),items:[]})
    map.get(key).items.push(item)
  }
  const used=g=>g.items.some(x=>x.used)
  return [...map].sort(([,a],[,b])=>used(b)-used(a)||a.grade-b.grade||a.at-b.at)
    .map(([label,g])=>[label+(used(g)?'（有紀錄）':''),g.items.sort((a,b)=>b.used-a.used)])
}
function groupedSelect(label,groups,change){
  return el('label',{class:'stack'},label,el('select',{change:e=>change(e.target.value)},groups.map(([name,items])=>
    el('optgroup',{label:name},items.map(x=>el('option',{value:x.value},x.label))))))
}
// Skill table with a grade column and subject/grade filters. Only skills with records unless "all units" is ticked;
// on a narrow screen each skill is one folded line, so the page stays short.
let skillFilter={subject:'',grade:'',all:false}
function skillPanel(panel,state,events,day){
  const out=stack()
  function draw(){
    const keys=(skillFilter.all?catalog.flatMap(u=>u.skills.map(x=>x.id)):Object.keys(state.skills)).filter(k=>{
      const u=unitRow(k.split('.')[0])
      return (!skillFilter.subject||u.subject===skillFilter.subject)&&(!skillFilter.grade||u.grade===+skillFilter.grade)
    })
    const head=['科目','年級','單元','技能','狀態','目前難度','目前支持級別','有效題數（難度 2 以上）','下次複習','狀態依據']
    const rows=skillOrder(keys).map(k=>{
      const u=unitRow(k.split('.')[0]),s=state.skills[k]??newSkill(),a=explain(state,k)
      return [subjects[u.subject],u.grade,u.title,skillName(k),statusText(s.status,events.some(e=>e.kind==='attempt'&&e.skill_id===k)),s.difficulty,words[s.support],a.n,due(s,day),
        '有效題 '+a.n+' 題，最近 '+a.w_n+' 題對 '+a.w_correct+' 題，換情境對 '+a.transfer_correct+' 題']
    })
    if(!rows.length)out.replaceChildren(p(skillFilter.subject||skillFilter.grade?'這個科目和年級還沒有練習紀錄。':'還沒有練習紀錄。'))
    else if(wide())out.replaceChildren(table(head,rows))
    else out.replaceChildren(...rows.map(r=>el('details',{class:'skill','data-subject':r[0],'data-grade':r[1]},
      el('summary',{},r[1]+' 年級 '+r[0]+' · '+r[3]+'　'+r[4]),stack(...r.map((v,n)=>p(el('strong',{},head[n]+'：'),v))))))
  }
  const pick=(name,label,items)=>select(label,[['','全部'],...items],skillFilter[name],v=>{skillFilter[name]=v;draw()})
  panel.append(row(pick('subject','科目',Object.entries(subjects)),pick('grade','年級',grades.map(g=>[g,g+' 年級']))),
    option('allskills',1,'全部單元（包含沒有紀錄的）',skillFilter.all,e=>{skillFilter.all=e.target.checked;draw()},true,'all-skills'),out)
  draw()
}
function adjust(form,id,state,day,refresh){
  let skill=Object.keys(state.skills)[0]||skills[0][0],fieldName='support',value
  const reason=field('原因（選填）',{maxlength:100}),input=stack(),preview=status()
  const old=()=>fieldName==='unlock'?'今天先停':(state.skills[skill]||newSkill())[fieldName]
  function update(v){
    value=v
    preview.textContent=skillName(skill)+'：'+fmt(fieldName,old())+' 改為 '+(fieldName==='unlock'?'解除今天的停損':fmt(fieldName,v))+'。從下一段開始。原本的紀錄不會改變。'
  }
  function draw(){
    input.replaceChildren()
    if(fieldName==='due_day'){
      const date=field('新日期',{type:'date',min:iso(day),value:iso(day),change:e=>update(e.target.valueAsNumber/86400000)})
      input.append(date.wrap);update(day)
    }else if(fieldName==='unlock')update(null)
    else{
      const values=fieldName==='support'?[0,1,2,3]:[1,2,3]
      update(values.find(x=>x!==old()))
      input.append(select('新值',values.map(x=>[x,fieldName==='support'?words[x]:x]),value,v=>update(+v)))
    }
  }
  form.replaceChildren(select('選技能',skills,skill,v=>{skill=v;draw()}),select('調整項目',Object.entries(fields).slice(0,4),fieldName,v=>{fieldName=v;draw()}),
    input,reason.wrap,preview,btn('確認調整','confirm-override',async()=>{
      const r=await A.override(id,{skill,field:fieldName,value,before:old(),reason:reason.input.value})
      if(r.ok)return refresh()
      preview.textContent='沒有調整成功，設定維持原樣。請再試一次。'
    }))
  draw()
}
function exportPanel(panel,raw,person,day){
  const out=stack(),from=field('起日',{type:'date',value:iso(Math.min(day,...raw.map(e=>dayOf(flat(e).at_ms)))),change:()=>draw()}),
    to=field('迄日',{type:'date',value:iso(day),change:()=>draw()})
  let subject=''
  function draw(page=0){
    const a=from.input.value,b=to.input.value,rows=raw.filter(x=>{
      const e=flat(x),day=dateOf(e)
      return day>=a&&day<=b&&inSubject(e,subject)
    })
    if(!rows.length){out.replaceChildren(p('這段日期沒有紀錄。'));return}
    out.replaceChildren(p('將下載 '+rows.length+' 筆，'+date(Date.parse(a)/86400000)+'到'+date(Date.parse(b)/86400000)+'。檔案含學生名稱與作答內容，請妥善保管。'),
      btn('下載 CSV','csv',async()=>{
        await downloadCsv(rows,person,a+'_'+b)
      }),table(['日期','種類','技能','題目','作答'],rows.slice(page*50,page*50+50).map(flat).map(e=>[when(dayOf(e.at_ms)),kinds[e.kind]||e.kind,skillName(e.skill_id)||'無',e.prompt_text,answerText(e)])),
      row(page>0&&btn('上一頁','prev',()=>draw(page-1)),page*50+50<rows.length&&btn('下一頁','next',()=>draw(page+1))))
  }
  panel.append(row(from.wrap,to.wrap,select('科目',[['','全部'],...Object.entries(subjects)],subject,v=>{subject=v;draw()})),out);draw()
}
function studentSettings(person,go){
  const first=pin('新通關碼'),second=pin('再輸入一次'),live=status()
  return details('學生設定',select('年級',grades.map(x=>[x,x]),person.grade,async v=>{
    live.textContent=(await A.updateGrade(person.id,+v)).ok?'已調整':'沒有調整成功，設定維持原樣。請再試一次。'
  }),first.wrap,note(weakRule),second.wrap,btn('重設通關碼','reset-pin',async()=>{
    if(!/^\d{6}$/.test(first.input.value))return invalid(first.input,'通關碼要 6 個數字。')
    if(weak(first.input.value))return invalid(first.input,weakText)
    if(first.input.value!==second.input.value)return invalid(second.input,'兩次輸入的通關碼不一樣。請再輸入一次。')
    const r=await A.resetPasscode(person.id,first.input.value)
    // a refusal (offline included) keeps what was typed
    if(r.ok)first.input.value=second.input.value=''
    // an earlier refusal no longer applies
    document.querySelector('#field-error')?.remove()
    for(const n of [first.input,second.input])n.removeAttribute('aria-invalid')
    live.textContent=r.ok?'通關碼已重設。請告訴學生新的通關碼。':r.error==='weak_code'?weakText:'沒有調整成功，設定維持原樣。請再試一次。'
  }),live,btn('刪除這位學生','delete',()=>{
    const confirm=field('名稱'),cancel=btn('取消','cancel',close)
    modal(false,p('會刪除「'+person.name+'」的所有練習紀錄，刪除後無法復原。建議先下載 CSV。請輸入名稱確認。'),confirm.wrap,
      btn('永久刪除','confirm-delete',async()=>{
        if(confirm.input.value!==person.name)return invalid(confirm.input,'請輸入名稱確認。')
        if((await A.deleteStudent(person.id,confirm.input.value)).ok){close();await go('adult')}
      }),cancel);cancel.focus()
  }))
}
