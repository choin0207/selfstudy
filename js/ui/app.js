import {blocked} from '../data/safe.js'
import {$,main,foot,sync,el,box,stack,row,p,note,msg,title,btn,big,primary,option,group,modal,close,stages,frame,actions,failure,rich} from './dom.js'
import {settings,enter,prefs,time} from './entry.js'
import {today,mapPage,unitPage,unitRow,restart,skillName,exhausted,more} from './course.js'
import {question,concept,steps} from './lesson.js'
import * as S from '../data/session.js'
import {dayOf} from '../core/engine.js'
import {nextStep,pickExample,pickMixSet} from '../core/picker.js'
import {makeRng} from '../core/rng.js'
import {now} from '../data/clock.js'
import {loadUnit} from '../../content/catalog.js'
import {RULES as R} from '../core/rules.js'
import {me,adult} from './records.js'
import {isLocal} from '../data/mode.js'
import {localFlow} from './local.js'
// F4: `gen` counts renders, `view` counts screens drawn; late results must not replace a newer screen
const STALE=Object.assign(new Error('stale screen'),{stale:true})
let gen=0,view=0,syncUser=null
let held,notice='',retrySave,summary,restUntil,loading,lastStatus='',hideFlush=false,pendingSince=0,stalled=false,writing=Promise.resolve()
const path=()=>location.hash.slice(2)||'enter'
const cloudFlow={
  open:false,home:'回到今天',mapInfo:'到課程地圖選',
  async route(){},
  banner:cloudBanner,
  auth,leave,continuation,showCompleted:d=>d.stage==='concept'?start('practice',unitRow(d.unit_id)):null,
  restText:(step,where,n)=>stages[step]?'休息完，從'+where+'第 '+n+' '+(step==='concept'?'張':'題')+'開始。':'休息完，到課程地圖選下一個單元。',
  sent:async()=>{
    if(navigator.onLine)await S.refresh()
    return (await S.pendingCount()?'今天的紀錄先存在這台裝置。下次連線會自動送出。':'今天的紀錄存好了。')+'可以關掉這個頁面。'
  },
  sending:'正在送出今天的紀錄。',
  nextButtons(d,next,cards){
    return [stages[next.step]?big('繼續下一段',stages[next.step]+'，'+(next.step==='mix'?'一組情境題':next.step==='concept'?cards+' 張卡片':R.PRACTICE_SEGMENT+' 題'),'continue',next.run):
      big('換單元','到課程地圖選','switch-unit',next.run)]
  },
  stopText:s=>'剛才的題目都存好了。這個技能今天先做到這裡，明天再繼續。'+restart(s?.support),
  stopButtons:()=>[],
  restOptions:()=>({}),
  stopEnd:()=>[note('可以請大人陪你一起看範例。'),btn('重新整理','refresh',async()=>{const seen=view;await S.refresh();if(seen===view)await go('today')}),note('大人調整過後按這裡')]
}
let flow=cloudFlow
const day=()=>dayOf(now())
function go(route,replace=false){
  if(route!==path()||!location.hash)history[replace?'replaceState':'pushState']({inside:true,from:replace?history.state?.from:path()},'','#/'+route)
  return render()
}
function back(){if(history.state?.inside)history.back();else return go(S.getUser()?'today':'enter',true)}
function page(screen,name,options={}){
  view++
  clearTimeout(loading)
  frame(screen,name,{back:options.pause?pause:back,settings:()=>go('settings'),open:flow.open,...options})
  if(options.stage&&!flow.open)openMixTab(options.unit??S.getDraft()?.unit_id)
  if(notice){main.append(msg(notice));notice=''}
  updateSync()
}
// F2: the third tab must not say "not open" once a mixed set can be started
async function openMixTab(id){
  const tab=$('nav').querySelectorAll('span')
  const third=Array.from(tab).find(x=>x.textContent.startsWith('3 綜合題\n'))
  if(!third||!id)return
  const u=await loadUnit(id).catch(()=>null)
  if(u&&third.isConnected&&pickMixSet(S.getState(),u,{},day(),makeRng(0)))third.textContent='3 綜合題'
}
function updateSync(){return flow.banner()}
function cloudBanner(){
  const {state,pending,rejected}=S.syncStatus(),user=S.getUser()
  // another student: nothing about the previous one's sending applies (F9)
  if((user?.student_id??null)!==syncUser){syncUser=user?.student_id??null;stalled=hideFlush=false;pendingSince=0;lastStatus=''}
  if(state!=='flushed')hideFlush=false
  // A normal send takes well under 3 s: announce "pending" only when it stalls, and "flushed" only after a shown problem
  if(state!=='pending')pendingSince=0
  else pendingSince||=Date.now()
  let mode=retrySave?'storage-failed':!user||path().startsWith('adult')?'synced':!navigator.onLine?'offline':state
  if(mode==='pending'&&!stalled&&Date.now()-pendingSince<3000)mode='synced'
  // the sign-in screens (welcome, passcode, rename, clear) never carry this banner, from their first paint
  if(mode==='auth-expired'&&main.dataset.screen==='enter')mode='synced'
  if(['offline','unreachable','pending','auth-expired'].includes(mode))stalled=true
  if(mode==='flushed'&&(!stalled||hideFlush)){mode='synced';stalled=false}
  const memory=user&&S.storageKind()==='memory'
  const key=[mode,pending,rejected,memory,!!user].join()
  if(lastStatus===key)return
  lastStatus=key
  const texts={offline:'目前離線。可以繼續做，紀錄先存在這台裝置。',unreachable:'現在連不到紀錄的資料庫。可以繼續做，紀錄先存在這台裝置。',
    pending:'有 '+pending+' 筆紀錄還沒送出。連線後會自動送出。',flushed:'先前的紀錄都送出了。',
    'storage-failed':'這台裝置沒有空間，剛才的紀錄沒有存到。請先停下來，找大人一起看。','auth-expired':'需要再輸入一次通關碼。還沒送出的紀錄先存在這台裝置。'}
  sync.dataset.sync=mode;sync.replaceChildren()
  if(texts[mode])sync.append(msg(texts[mode]))
  if(['pending','unreachable'].includes(mode))sync.firstChild.append(btn(mode==='pending'?'現在送出':'重新連線','reconnect',async()=>{await S.refresh();updateSync()}))
  if(mode==='auth-expired')sync.firstChild.append(btn('輸入通關碼','login',async()=>{const unsent=await S.pendingCount();enter({...context(),unsent},'returning',user.name)}))
  if(user&&rejected)sync.append(msg('有 '+rejected+' 筆紀錄沒有被收下。請找大人一起看。'))
  if(memory)sync.append(msg('關閉頁面會遺失未送出的紀錄'))
}
async function guard(fn){
  if(retrySave)return
  try{await writing;if(!retrySave)await fn()}
  catch(err){
    if(S.syncStatus().state!=='storage-failed')throw err
    retrySave=fn;main.dataset.qstate='saving-failed';updateSync()
    actions(primary('再存一次',async()=>{
      const retry=retrySave;retrySave=null
      await guard(retry)
      if(!retrySave){await S.refresh();await render()}
    }))
  }
}
function write(patch){
  writing=writing.then(()=>S.saveDraft(patch)).catch(err=>{
    writing=Promise.resolve()
    if(err.stale)return
    return guard(async()=>{throw err}).then(()=>{retrySave=()=>S.saveDraft(patch)})
  })
}
async function auth(fresh,values){
  const seen=view,r=await (fresh?S.register:S.login)(values)
  if(r.ok&&seen===view)await go('today',true)
  return r
}
async function leave(confirm=false){
  const r=await S.switchUser(confirm)
  if(r.pending&&!r.ok)return modal(false,p('還有 '+r.pending+' 筆紀錄沒有送出。留在這台裝置，下次連線會送出。'),
    btn('換人使用','confirm-switch',()=>{close();return leave(true)}),btn('先不要','cancel',close))
  summary=null;await go('enter',true)
}
async function clear(){await S.clearDevice(true);location.replace('#/enter');location.reload()}
function context(g=gen){
  const bound=(...a)=>{if(g!==gen)throw STALE;page(...a)}
  return {page:bound,go,auth,leave:confirmed=>leave(confirmed===true),clear,start,resume,continueSegment,advance,write,guard,example,setNotice:s=>{notice=s},
    local:flow.open,conceptEnd:flow.conceptEnd,
    day:day(),guardLeave:unsent=>{held={unsent,route:path()}},expired:S.syncStatus().state==='auth-expired',countAll:S.countAllPending,countMine:S.pendingCount,user:S.getUser(),state:S.getState(),d:S.getDraft(),events:S.getEvents()}
}
const route=d=>d.stage==='review'?'review':'unit/'+d.unit_id+'/'+d.stage
function unavailable(retry){
  page('unit','單元')
  main.append(msg('這個單元沒有打開。請檢查網路，再按「重新開啟」。'),btn('重新開啟','retry',retry),btn(flow.home,'today',()=>go('today')))
}
async function start(stage,u,opts={}){
  const seen=view
  return guard(async()=>{
    try{
      const unit=await loadUnit(u.id)
      if(seen!==view)return
      if(!unit.concept?.length||unit.concept.some(x=>!x.check))return unavailable(()=>start(stage,u,opts))
      const d=await S.startSegment(stage,unit,{...opts,theme:prefs.theme})
      if(seen!==view)return
      if(!d?.stage)return go('unit/'+u.id)
      return showDraft(d)
    }catch(e){
      if(seen!==view)return
      if(e.message.includes('import')||e.message.includes('fetch'))return unavailable(()=>start(stage,u,opts))
      throw e
    }
  })
}
async function showDraft(d){
  if(d.active)return go(route(d))
  summary=d
  if(d.reason==='completed'){const next=flow.showCompleted(d);if(next)return next}
  return go(d.reason==='stopped'?'stop':'done')
}
async function advance(){
  return guard(async()=>{
    const d=S.getDraft()
    const seen=view,stopped=d.stop||S.getState().skills[d.item.skill]?.locked_until_day>day()
    const next=await (stopped?S.finish('stopped'):S.nextItem())
    if(seen===view)await showDraft(next)
  })
}
async function pause(){const seen=view;await writing;await S.pause();restUntil=null;if(seen===view)await go('rest')}
async function resume(mode='active'){
  const seen=view,d=await S.resume(mode)
  if(seen!==view)return
  if(d?.active)return showDraft(d)
  return go('today')
}
// "Continue" must always do something: resume here, or say why not and offer to start the segment again
async function continueSegment(open){
  const seen=view,here=await S.hasDraft(open.segment_id)
  if(seen!==view)return
  if(here)return resume()
  page('elsewhere','這一段要重新開始',{back:()=>go('today')})
  main.append(p('這一段是在另一台裝置開始的。'),p('這台裝置不能從中間接著做。做過的題目都存好了。'))
  actions(btn('回到今天','today',()=>go('today')),
    primary('從這裡重新開始這一段',()=>start(open.stage,unitRow(open.unit_id),{skill:open.skill})))
}
function continuation(d){
  const u=unitRow(d.unit_id),next=nextStep(S.getState(),u,day())
  return {...next,run:()=>stages[next.step]?start(next.step,u,next):go('map')}
}
async function finish(){
  const seen=view
  await S.finish('end')
  if(seen!==view)return
  page('done','今天先結束',{back:()=>go('today')})
  const line=p(flow.sending)
  main.append(line)
  actions(primary(flow.home,()=>go('today')))
  line.textContent=await flow.sent()
}
async function done(d,{page}){
  const next=flow.continuation(d),rows=d.results,h=rows.filter(x=>x.hints_used).length,s=rows.filter(x=>x.skipped).length
  // card count of the concept segment; a mix set's length is only known once it is picked
  const cards=next.step==='concept'?(await loadUnit(d.unit_id)).concept.length:0
  page('done','這一段做完了',{back:()=>go('today')})
  if(d.stage==='probe')main.append(msg(S.getState().units[d.unit_id].probe_result==='pass'?'3 題都答對了。接下來直接自己作答。':'這 3 題用來找起點。接下來從概念開始。'))
  else main.append(box('panel',p('做了 '+rows.length+' 題'),p('第一次就答對 '+rows.filter(x=>x.correct).length+' 題'),p(S.storageKind()==='memory'?'紀錄還沒存進裝置':'紀錄已存好'),
    h>0&&p('看過提示 '+h+' 題'),s>0&&p('跳過 '+s+' 題')))
  if(d.untilDay)main.append(msg(exhausted(d.untilDay)))
  if(next.step==='done')main.append(msg('這個單元的三段都做完了。之後會安排複習。'))
  for(const k of [d.skill,...d.skills].filter(Boolean)){
    const a=S.getState().skills[k]
    if(a?.status==='provisional')main.append(p('「'+skillName(k)+'」到「暫定會了」。'+more(a)))
    if(a?.status==='stable')main.append(p('「'+skillName(k)+'」到「穩定會了」。'))
  }
  main.append(group('這一段覺得如何',note('可以不選。'),row(['容易','剛好','困難'].map((x,i)=>option('rate',i,x,false,()=>S.rate(['easy','ok','hard'][i]))))),
    big('休息','選 3 分鐘或 5 分鐘','rest',async()=>{restUntil=null;await S.finish('rest');await go('rest')}),
    ...flow.nextButtons(d,next,cards),
    big('今天先結束',S.storageKind()==='memory'?'關掉頁面後，進度不會留著':'進度會留著','finish',finish))
}
function rest(d){
  const paused=d.active,run=paused?()=>resume(d.stage==='review'?'review':'active'):flow.continuation(d).run
  page('rest',paused?'已暫停':restUntil?'休息中':'選擇休息時間',flow.restOptions(d))
  if(paused)main.append(p((S.storageKind()==='memory'?'進度還沒存進裝置，先不要關掉頁面。':'進度存好了。')+'沒有時間限制。'))
  else if(!restUntil)main.append(row([3,5].map(n=>btn(n+' 分鐘','rest-'+n,()=>{
    const start=now();restUntil={start,end:start+n*60000};rest(d)
  }))),btn('不休息，繼續','continue',run))
  else{
    const t=p('現在 '+time(restUntil.start)+'。休息到 '+time(restUntil.end)+'。')
    main.append(t);setTimeout(()=>{t.textContent='休息時間到了。準備好再回來。'},Math.max(0,restUntil.end-now()))
  }
  // say where "back to practice" will land
  const step=paused?d.stage:flow.continuation(d).step,where='「'+unitRow(d.unit_id).title+'」'
  main.append(p(paused?cloudFlow.restText(step,where,d.index+1):flow.restText(step,where,1)))
  actions(btn('今天先結束','finish',finish),primary('回到練習',run))
}
function example(u,k){
  const i=pickExample(u,k,makeRng(now()>>>0))
  page('stop','看範例',{back:null,settings:null})
  main.append(p(rich(i.prompt)),steps(i));actions(primary('回到選擇',render))
}
function stop(d){
  const k=d.item?.skill||d.skill,s=S.getState().skills[k]
  page('stop','這個技能先停在這裡',{back:()=>go('today')})
  main.append(p(flow.stopText(s)),
    ...flow.stopButtons(d),
    big('看範例','看一題完整步驟，不用作答','example',async()=>{const seen=view,u=await loadUnit(k.split('.')[0]);if(seen===view)example(u,k)}),
    big('換單元',flow.mapInfo,'switch-unit',()=>go('map')),big('今天結束',S.storageKind()==='memory'?'關掉頁面後，進度不會留著':'進度會留著','finish',finish),...flow.stopEnd())
}
async function render(){
  if(retrySave)return
  const [name,id,stage]=path().split('/'),g=++gen
  view++
  // leaving the parent area (back to the entry or any student page) signs the parent out
  if(name!=='adult'&&name!=='settings')sessionStorage.removeItem('selfstudy:admin')
  clearTimeout(loading)
  loading=setTimeout(()=>main.replaceChildren(p('正在開啟'+({today:'今天',map:'課程地圖',adult:'家長或老師',unit:'單元'}[name]||'頁面')+'。')),500)
  if(sync.dataset.sync==='flushed'){hideFlush=true;stalled=false}
  try{
    if(name==='settings')return settings(context(g))
    if(await flow.route(context(g),path()))return
    if(name==='adult')return await adult(context(g),id)
    if(name==='enter'||!S.getUser()){const pending=await S.countAllPending();return enter({...context(g),pending,unsent:await S.pendingCount()})}
    if(name==='today'){await S.refresh({timeoutMs:3000});return today(context(g))}
    const ctx=context(g),d=ctx.d
    if(name==='map')return await mapPage(ctx)
    if(name==='me')return await me(ctx)
    if(name==='unit'&&unitRow(id)&&!stage)return await unitPage(ctx,id)
    if(name==='review'||name==='unit'&&unitRow(id)&&stages[stage]){
      if(!d?.active||route(d)!==path())return go(name==='review'?'today':'unit/'+id,true)
      return d.stage==='concept'?concept(ctx):await question(ctx)
    }
    if(name==='rest'&&(d||summary))return rest(d||summary)
    if(name==='stop'&&summary)return stop(summary)
    if(name==='done'&&summary)return await done(summary,ctx)
    page('missing','沒有這個頁面。');main.append(btn(flow.home,'today',()=>go('today')))
  }catch(err){
    if(g!==gen)return
    if(err.message.includes('import')||err.message.includes('fetch'))unavailable(render)
    else{clearTimeout(loading);failure(err,render)}
  }
}
addEventListener('unhandledrejection',e=>{if(e.reason?.stale)e.preventDefault()})
$('#skip').onclick=e=>{e.preventDefault();main.focus()}
document.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.isComposing||e.repeat||e.target.tagName!=='INPUT'||$('dialog').open)return
  e.preventDefault();foot.querySelector('[data-action=primary]')?.click()
})
// Browser "back" away from unsent parent changes asks once, like the site's own button
addEventListener('hashchange',()=>{
  if(!held||path()===held.route||main.dataset.screen!=='adult-student'||!held.unsent())return render()
  history.pushState({inside:true},'','#/'+held.route)
  if(!$('dialog').open)modal(false,p('有還沒存的修改。現在返回，這些修改不會存。'),
    row(btn('繼續修改','cancel',close),btn('返回，不存','discard',()=>{close();held=null;history.back()})))
})
// Going offline or crossing the wide layout must not redraw over unsent parent changes
addEventListener('offline',()=>path().startsWith('adult')&&!(main.dataset.screen==='adult-student'&&held?.unsent())?render():updateSync())
addEventListener('online',()=>setTimeout(()=>path()==='today'?render():updateSync(),300))
matchMedia('(min-width:1024px)').addEventListener('change',()=>{if(['question','map','adult-student'].includes(main.dataset.screen)&&!(main.dataset.screen==='adult-student'&&held?.unsent()))render()})
setInterval(updateSync,350)
if(isLocal())flow=localFlow({go,start,resume,S,blocked,reset:()=>{summary=null;restUntil=null}})
await S.resumeDevice()
if(!location.hash)history.replaceState(null,'','#/enter')
await render()
