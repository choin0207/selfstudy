// Local edition: no server. The child picks a name, a unit, where to start and how much help; records stay here.
import {main,sync,el,p,note,msg,title,btn,big,primary,option,group,field,invalid,actions,row,details,subjects,stages,grades,levels,levelInfo} from './dom.js'
import {catalog,loadUnit} from '../../content/catalog.js'
import {sortedCatalog,unitRow,skillName} from './course.js'
import {pickReviewSkills} from '../core/picker.js'
import {RULES as R} from '../core/rules.js'
import {flat} from '../core/engine.js'
import {me,adult,downloadCsv} from './records.js'
import {hasChallenge,challengeRoute} from './challenge.js'
import {listParts,unitStatus,firstDo} from '../core/units.js'
import {outline} from '../../content/outline.js'

const SHARED='紀錄只存在這台裝置。用這台裝置的人都看得到。'
const STOPPED='建議先停一下，看範例，或換一個單元。想繼續也可以再選一次。'
const TEMPORARY='這個視窗不能保存紀錄。關掉頁面後紀錄會消失。請先到「我的紀錄」下載 CSV，或改用一般視窗。'
const BLOCKED='瀏覽器封鎖了網站資料，紀錄存不進去。可以照常做題，關掉頁面後紀錄會消失。要保存，請大人到瀏覽器設定允許這個網站的 Cookie 和網站資料，再重新整理。'
const CLEARED='這個名稱已經在另一個分頁清除。剛才那一筆沒有存。'
const FAILED='這台裝置沒有空間，剛才的紀錄沒有存到。請先停下來，找大人一起看。'

// Input: the app's navigation functions and session module. Output: the flow object app.js uses in place of the server one.
export function localFlow({go,start,resume,S,reset,blocked}){
  // ask the browser not to evict the records; a refusal changes nothing
  try{navigator.storage?.persist?.()?.catch(()=>{})}catch{}
  let shown,notice=''
  // every "返回" has one parent; go back in history when the parent is what we came from, so nothing piles up
  const up=parent=>()=>history.state?.from===parent?history.back():go(parent,true)
  S.onGone(()=>setTimeout(async()=>{
    if(!S.getUser())return
    reset();S.leaveLocal();notice=CLEARED
    await go('enter',true)
  }))
  function banner(){
    const state=S.syncStatus().state==='storage-failed'?'storage-failed':blocked?'blocked':!S.getUser()?'none':S.storageKind()==='memory'?'memory':'saved'
    if(state===shown)return
    shown=state
    sync.dataset.sync=state
    sync.replaceChildren(...state==='none'?[]:state==='saved'?[note('已存在這台裝置')]:[msg({blocked:BLOCKED,memory:TEMPORARY}[state]??FAILED)])
  }

  async function names({page},adding=false){
    const current=S.currentName()
    const rows=(await S.listNames()).sort((a,b)=>(b.name===current)-(a.name===current))
    const open=async(name,grade)=>{reset();await S.openLocal(name,grade);await go('pick')}
    const clearLink=btn('清除紀錄','clear',()=>go('clear/names'),'link')
    const told=()=>{if(notice){main.append(msg(notice));notice=''}}
    if(rows.length&&!adding){
      page('enter','選你的名稱',{back:null})
      told()
      main.append(p(SHARED),...rows.map(x=>big(x.name,x.grade+' 年級','profile',()=>open(x.name))),
        big('用新的名稱','輸入名稱和年級','new-name',()=>names({page},true)),clearLink)
      return
    }
    page('enter','輸入名稱，開始學習',{back:rows.length?()=>names({page}):null})
    told()
    const {input,wrap}=field('名稱',{name:'nickname'})
    main.append(p(SHARED),wrap,note('用暱稱，2 到 12 個字。打用過的名稱，會接著原本的紀錄。'),
      group('你現在的年級',...grades.map(g=>option('grade',g,g+' 年級'))),
      note('用無痕視窗時，關掉視窗後紀錄會消失。'))
    actions(primary('開始',async()=>{
      const name=input.value.normalize('NFKC').trim(),grade=Number(main.querySelector('[name=grade]:checked')?.value)
      if([...name].length<2||[...name].length>12)return invalid(input,'名稱要 2 到 12 個字。')
      if(!/^(?:測試-)?[\p{Script=Han}a-zA-Z0-9]+$/u.test(name))return invalid(input,'名稱只能用中文字、英文字母和數字。')
      if(!grade)return invalid(main.querySelector('[name=grade]'),'請選一個年級。')
      await open(name,grade)
    }))
  }

  async function continueButton(unit){
    const d=await S.openDraft()
    if(!d||unit&&d.unit_id!==unit)return null
    return big('繼續：'+unitRow(d.unit_id).title,stages[d.stage]+'，第 '+(d.index+1)+' '+(d.stage==='concept'?'張':'題'),'resume',()=>resume())
  }

  async function pick(ctx,grade,subject){
    const {page,state,user,day}=ctx
    if(!grade){
      const again=await continueButton(),due=pickReviewSkills(state,day)
      page('pick','選年級',{back:up('enter')})
      if(again)main.append(again)
      if(due.length)main.append(big('複習學過的技能',due.map(skillName).join('、'),'review',()=>start('review',unitRow(due[0].split('.')[0]))))
      main.append(group('年級',...grades.map(g=>btn(g+' 年級'+(g===user.grade?'（你的年級）':''),'grade-'+g,()=>go('pick/'+g)))),
        row(btn('我的紀錄','me',()=>go('me'),'link'),btn('換名稱','switch',()=>go('enter'),'link')))
      return
    }
    const units=sortedCatalog().filter(u=>u.grade===grade)
    if(!subject){
      page('pick','選科目',{back:up('pick')})
      main.append(p(grade+' 年級'),...Object.entries(subjects).filter(([k])=>units.some(u=>u.subject===k))
        .map(([k,name])=>big(name,units.filter(u=>u.subject===k).length+' 個單元','subject-'+k,()=>go('pick/'+grade+'/'+k))))
      return
    }
    page('pick','選單元',{back:up('pick/'+grade)})
    main.append(p(grade+' 年級 '+subjects[subject]))
    const {done,seen}=unitStatus(ctx.events)
    const mark=id=>done.has(id)?'✓ 做過':seen.has(id)?'看過':'還沒做過'
    const before=id=>firstDo(id,outline,catalog,done).map(x=>{const r=unitRow(x);return (r.grade===grade?'':r.grade+' 年級')+'「'+r.title.split('：')[0]+'」'}).join('、')
    for(const {part,rows} of listParts(units.filter(u=>u.subject===subject),outline)){
      if(part)main.append(title(part))
      for(const u of rows){
        main.append(big(u.title,mark(u.id),'unit',()=>go('from/'+u.id)))
        if(before(u.id))main.append(el('small',{class:'first-do'},'先做：'+before(u.id)))
      }
    }
  }

  async function from(ctx,id){
    const {page,state}=ctx,u=await loadUnit(id),again=await continueButton(id)
    page('from',u.title,{heading:'選從哪裡開始',back:up('pick/'+u.grade+'/'+u.subject)})
    main.append(p(u.title))
    const skipped=u.skills.find(x=>state.skills[x.id]?.skip_run===R.SKIP_NOTICE)
    if(skipped)main.append(msg('「'+skipped.name+'」已經跳過 3 次。可以先看概念，或換一個單元。'))
    if(again)main.append(again)
    main.append(big('概念',u.concept.length+' 張卡片','start-concept',()=>start('concept',u,{free:true})),
      big('生活範例','每段 '+R.PRACTICE_SEGMENT+' 題','start-practice',()=>go('level/'+id+'/practice')),
      big('綜合題','一組情境題，把方法用在同一個情境','start-mix',()=>go('level/'+id+'/mix')),
      ...hasChallenge(id)?[big('挑戰題','2 個情境，每個 4 題。要自己找方法，可以分幾次做。','start-challenge',()=>go('challenge/'+id))]:[],
      details('單元資料',...u.skills.map(x=>p(x.name)),...u.codes.map(c=>p(c.code+' '+c.note)),u.grade_note))
  }

  async function level(ctx,id,stage){
    const {page,events}=ctx,draft=await S.openDraft()
    // the level used last time, on this device and name
    let chosen=events.map(flat).filter(e=>e.chosen_support!=null).sort((a,b)=>a.client_at_ms-b.client_at_ms||a.client_seq-b.client_seq).at(-1)?.chosen_support??0
    page('level','選程度',{back:up('from/'+id)})
    main.append(p(unitRow(id).title+'，'+stages[stage]),
      p(stage==='practice'?'這是開始的程度。做題時會照你的表現調整。':'這一組題都用這個程度。四種程度都可以選。'),
      group('程度',...levels.map((label,n)=>option('level',n,el('span',{},el('strong',{},label),el('br'),note(levelInfo[n])),n===chosen,()=>{chosen=n},false,'level-'+n))))
    if(draft)main.append(note('上次做到一半的那一段會結束。'+(S.storageKind()==='memory'?'':'做過的題目都存著。')))
    actions(primary('開始',()=>start(stage,unitRow(id),{free:true,level:chosen})))
  }

  const person=x=>({id:x.student_id,name:x.name,grade:x.grade})
  async function download(x){
    const rows=await S.recordsOf(x.student_id)
    await downloadCsv(rows,person(x),x.name)
  }
  function records(ctx){
    me({...ctx,page:(screen,name,options)=>ctx.page(screen,name,{...options,back:up('pick')})})
    if(!ctx.events.length)return actions(btn('清除紀錄','clear',()=>go('clear')))
    actions(btn('下載 CSV','csv',()=>download(ctx.user)),btn('詳細紀錄','records',()=>go('records')),btn('清除紀錄','clear',()=>go('clear')))
  }

  async function clearing(ctx,target){
    const {page}=ctx,rows=await S.listNames()
    // two lists: 'clear' comes from the records page, 'clear/names' from the name screen
    const list=!target||target==='names',from=history.state?.from
    const parent=target==='names'?'enter':list?(S.getUser()?'me':'enter'):from==='clear/names'?from:'clear'
    const back=up(parent)
    if(list){
      const counts=await Promise.all(rows.map(async x=>(await S.recordsOf(x.student_id)).length))
      page('clear','清除紀錄',{back})
      main.append(p('選要清除哪些。下一個畫面會列出會刪掉什麼，按確認才會刪。'),
        ...rows.map((x,i)=>big('清除「'+x.name+'」',counts[i]+' 筆紀錄','clear-one',()=>go('clear/'+x.student_id))),
        big('清除全部','所有名稱、紀錄和設定','clear-all',()=>go('clear/all')))
      return
    }
    const all=target==='all',who=all?rows:rows.filter(x=>x.student_id===target)
    if(!all&&!who.length)return go(parent,true)
    const counts=await Promise.all(who.map(async x=>(await S.recordsOf(x.student_id)).length))
    const total=all?await S.countRecords():counts[0]
    page('clear',all?'清除全部':'清除「'+who[0].name+'」',{back})
    main.append(p('按「確認清除」會刪掉：'),el('ul',{},(all?
      ['名稱 '+who.length+' 個'+(who.length?'：'+who.map(x=>x.name).join('、'):''),'紀錄共 '+total+' 筆','做到一半的題目','設定（字的大小、配色等）']:
      ['名稱「'+who[0].name+'」','這個名稱的紀錄 '+total+' 筆','這個名稱做到一半的題目']).map(t=>el('li',{},t))),
      msg('清除後找不回來。建議先下載 CSV。'),
      ...who.map((x,i)=>counts[i]>0&&btn('下載「'+x.name+'」的 CSV','csv',()=>download(x))).filter(Boolean),
      p('只會清掉這個網站的資料。'+(all?'':'其他名稱的紀錄會留著。')))
    actions(btn('先不要','cancel',back),primary('確認清除',async()=>{
      reset()
      if(all){
        const restart=()=>{location.replace('#/enter');location.reload()}
        if(!(await S.clearDevice(true)).kept)return restart()
        page('clear','只清掉這一次的紀錄',{back:null})
        main.append(msg('以前存在這台裝置的紀錄清不掉。請大人先到瀏覽器設定允許這個網站的 Cookie 和網站資料，再清除一次。'))
        actions(primary('回到名稱',restart))
        return
      }
      await S.clearName(target);await go('enter',true)
    }))
  }

  // Draws the local screens; true when the route is handled here, false to let app.js draw it
  async function route(ctx,path){
    const [name,id,stage]=path.split('/')
    if(name==='clear'){await clearing(ctx,id);return true}
    if(name==='enter'||!S.getUser()){await names(ctx);return true}
    if(['today','map','adult'].includes(name)){await go('pick',true);return true}
    if(name==='pick'){await pick(ctx,grades.includes(+id)?+id:0,subjects[stage]?stage:'');return true}
    if(name==='unit'&&unitRow(id)&&!stage){await go('from/'+id,true);return true}
    if(name==='from'&&unitRow(id)){await from(ctx,id);return true}
    if(name==='level'&&unitRow(id)&&(stage==='practice'||stage==='mix')){await level(ctx,id,stage);return true}
    if(name==='me'){records(ctx);return true}
    if(name==='challenge')return challengeRoute(ctx,path.split('/').slice(1),{go,up,S})
    if(name==='records'){
      const own=person(ctx.user)
      await adult(ctx,own.id,undefined,'',{person:own,raw:ctx.events,back:up('me')});return true
    }
    return false
  }

  const unitOrPick=d=>go(d.stage==='review'?'pick':'from/'+d.unit_id)
  return {
    open:true,home:'回到選單元',mapInfo:'選年級、科目、單元',banner,route,
    restOptions:d=>({back:up(d.stage==='review'?'pick':'from/'+d.unit_id)}),
    conceptEnd:{note:'接下來可以選生活範例的程度。',label:'選生活範例的程度'},
    continuation:d=>({step:null,run:()=>unitOrPick(d)}),
    showCompleted:d=>d.stage==='concept'?go('level/'+d.unit_id+'/practice'):null,
    restText:(step,where)=>'休息完，回到'+where+'選下一段。',
    sending:'正在儲存今天的紀錄。',
    sent:async()=>S.storageKind()==='memory'?TEMPORARY:'今天的紀錄已存在這台裝置。可以關掉這個頁面。',
    nextButtons:d=>[d.stage!=='review'&&big('同一個單元再做','選從哪裡開始','again',()=>unitOrPick(d)),
      big('換單元','選年級、科目、單元','switch-unit',()=>go('pick'))].filter(Boolean),
    stopText:()=>(S.storageKind()==='memory'?'':'剛才的題目都存好了。')+STOPPED,
    stopButtons:d=>[big('再選一次','選程度，做新的題目','again',()=>go(d.stage==='review'?'pick':'level/'+d.unit_id+'/'+d.stage))],
    stopEnd:()=>[note('可以請大人陪你一起看範例。')]
  }
}
