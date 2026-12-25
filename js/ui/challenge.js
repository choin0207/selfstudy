// Challenge screens (DESIGN_L5 2, 6, 7): sets of a unit, one set, one question, and "why it happens".
// Nothing is timed, locked or lowered here; every state is read back from the recorded events.
import {main,el,box,stack,row,p,note,msg,title,btn,big,primary,field,invalid,actions,details,rich} from './dom.js'
import {loadUnit} from '../../content/catalog.js'
import {challenges} from '../../content/challenges/index.js'
import {skillName,unitRow,date} from './course.js'
import {editor,signedId,flipSign} from './inputs.js'
import {diagram} from './figure.js'
import {progress,canReveal,checkAnswer,answerKey,answerText,countOf,HINTS} from '../core/challenge.js'
import {matches} from '../core/item.js'
import {makeRng,fnv1a32} from '../core/rng.js'
import {dayOf} from '../core/engine.js'

export const hasChallenge=unit=>challenges.some(c=>c.unit===unit)
export async function loadChallenge(unit){
  return (await import('../../content/challenges/'+encodeURIComponent(unit)+'.js')).challenge
}
const SAME='這個答案試過了。',CHECK='再對照一次題目的條件。',LATER='這題可以先放著。下次會從這裡接著。',LATER_MEMORY='這題可以先放著。關掉頁面後，紀錄會消失。'
const LOCKED='試過 2 個不同的答案，或看完提示後，可以看解說。',WHY='做完第 4 題，會看到為什麼會這樣。'
// Feedback of the latest press, kept while its question stays open (a retried save redraws the page)
let flash=null
// The question just set aside: the set page stops at its button instead of the top. `stayed` keeps that for redraws of
// the same visit; a set opened again starts at the top
let asideAt=null,stayed=null
// Moves focus and the view to what has just appeared
function point(node){node.tabIndex=-1;node.focus({preventScroll:true});node.scrollIntoView({block:'center'})}
const PROBLEMS={empty:'請先寫答案。',count:'請先寫答案。',not_int:'這一格要寫整數。',zero_denominator:'分母不能是 0。',
  unit_mismatch:'寫數字，不用寫單位。',parse:'這裡只能寫數字，例如 12 或 3.5。'}

export function stateText(r){
  if(r.state==='solved')return '✓ 做出來了'+(r.solvedHints?'（看了 '+r.solvedHints+' 個提示）':'')
  if(r.state==='seen')return '□ 看過解說'+(r.answers.some(a=>a.correct)?'（之後有做對）':'')
  if(r.state==='aside')return '○ 先放著'
  return r.tries||r.hints?'還沒做完':'還沒做'
}
const lines=(texts,cls)=>(texts??[]).map(t=>el('p',{class:cls},rich(t)))
const picture=x=>x?.figure?diagram(x.figure):''

// Options get one fixed order per question, so the written order never gives the answer away
function arranged(item){
  const spec=item.answer
  if(!spec.options)return spec
  const order=makeRng(fnv1a32(item.id)).shuffle(spec.options.map((_,i)=>i))
  if(spec.type==='order'&&order.every((v,i)=>spec.value[i]===v))order.push(order.shift())
  return {...spec,option_order:order}
}
// One labelled box per blank; a fraction blank has numerator and denominator boxes
function condEditor(spec,initial,save,signed){
  const raw=spec.blanks.map((_,i)=>initial?.[i]??''),root=box('cells'),inputs=[]
  root.dataset.qtype='cond'
  spec.blanks.forEach((b,i)=>{
    function input(label,value,mode,change){
      const f=field(label,{value,inputmode:mode,input:e=>{change(e.target.value);save([...raw])}})
      inputs.push(Object.assign(f.input,{blank:i}))
      return f.wrap
    }
    if(b.kind==='fraction'){
      const [n='',d='']=raw[i].split('/')
      const part=[n,d],put=(k,v)=>{part[k]=v;raw[i]=part[0]||part[1]?part[0]+'/'+part[1]:''}
      root.append(box('cell',p(b.label),input('分子',part[0],'numeric',v=>put(0,v)),box('den',input('分母',part[1],'numeric',v=>put(1,v))),b.unit))
    }else{
      const set=v=>{raw[i]=v},cell=input(b.label,raw[i],b.kind==='int'?'numeric':'decimal',set),control=inputs.at(-1)
      const sign=signed&&btn('正負號','sign',()=>flipSign(control,v=>{set(v);save([...raw])}))
      if(sign)sign.setAttribute('aria-label',b.label+'：正負號')
      root.append(box('cell',cell,sign,b.unit))
    }
  })
  return {root,read:()=>[...raw],fail(code){
    const bad=code==='empty'?inputs.find(x=>!x.value.trim()):null
    invalid(bad??inputs[0],code==='empty'?'「'+spec.blanks[(bad??inputs[0]).blank].label+'」還沒寫。':PROBLEMS[code]??PROBLEMS.parse)
  }}
}

// A fill blank may carry a `label`: it is shown above that cell and names it for screen readers. Only the challenge
// screens do this; a blank without one stays as the editor drew it. Input: editor result and its spec.
function labelled(form,spec){
  const blanks=spec.type==='fill'?spec.blanks??[spec]:[]
  if(!blanks.some(b=>b.label))return form
  const controls=[...form.root.querySelectorAll(spec.word_bank?'[data-action=blank]':'input')]
  controls.forEach((c,i)=>{
    const {label}=blanks[i]
    if(!label)return
    if(spec.word_bank){
      const name=el('span',{id:'blank-name-'+i},rich(label))
      c.parentNode.firstChild.replaceWith(name)
      c.id='blank-'+i;c.setAttribute('aria-labelledby',name.id+' '+c.id)
    }else{
      c.parentNode.classList.add('stack')
      c.parentNode.replaceChildren(el('span',{},rich(label)),c)
    }
  })
  const validate=form.validate
  form.validate=()=>{
    const good=validate(),bad=controls.findIndex(c=>c.hasAttribute('aria-invalid'))
    const error=form.root.querySelector('#field-error')
    if(!good&&error&&blanks[bad]?.label)error.textContent='「'+blanks[bad].label+'」還沒填。'
    return good
  }
  return form
}
// The unit's concept cards, read only and inside this page: nothing is started or recorded
function concepts(unit){
  const node=details('看概念',...unit.concept.map(c=>stack(title(c.title),picture(c),...lines(c.body),
    c.figurative?msg('這是比喻',p(rich(c.figurative.text)),p(rich(c.figurative.literal))):null,
    c.steps?el('ol',{class:'steps'},c.steps.map(s=>el('li',{},rich(s)))):null)))
  node.firstChild.dataset.action='concept'
  return node
}

async function list({page},c,u,{go,up,S}){
  const state=progress(S.getEvents(),c)
  page('challenge','挑戰題',{back:up('from/'+c.unit)})
  main.append(p(u.title),...c.sets.map(s=>big(s.title,s.question+'　做出來 '+s.items.filter(i=>state[i.id].state==='solved').length+' 題，共 '+s.items.length+' 題',
    'set',()=>go('challenge/'+c.unit+'/'+s.id))))
}
function overview({page},c,set,u,{go,up,S}){
  const state=progress(S.getEvents(),c),path='challenge/'+c.unit+'/'+set.id
  // read before page(): it tells whether this set page is already the one on screen
  const mark=asideAt??(main.dataset.screen==='challenge-set'&&stayed?.path===path?stayed.id:null)
  asideAt=null;stayed=mark&&{path,id:mark}
  page('challenge-set',set.title,{back:up('challenge/'+c.unit)})
  if(set.safety)main.append(msg(set.safety))
  main.append(el('p',{class:'prompt'},rich(set.question)),...lines(set.context),picture(set))
  const needs=(set.needs??[]).map(skillName)
  if(needs.length)main.append(note('會用到：'+needs.join('、')))
  main.append(concepts(u))
  main.append(p(WHY),...set.items.map((item,n)=>big('第 '+(n+1)+' 題',stateText(state[item.id]),'item-'+(n+1),()=>go(path+'/'+(n+1)))))
  const last=state[set.items.at(-1).id]
  if(last.state==='solved'||last.revealed)main.append(big('為什麼會這樣','看原因和資料來源','why',()=>go(path+'/why')))
  const left=set.items.findIndex(i=>i.id===mark)
  if(left>=0){
    const button=main.querySelector('[data-action=item-'+(left+1)+']')
    button.focus({preventScroll:true});button.scrollIntoView({block:'center'})
  }
}
function why({page},c,set,{go,up,S}){
  const last=progress(S.getEvents(),c)[set.items.at(-1).id],path='challenge/'+c.unit+'/'+set.id
  page('challenge-why','為什麼會這樣',{back:up(path)})
  if(last.state!=='solved'&&!last.revealed){main.append(p(WHY));return}
  main.append(title(set.title),p('可能會先猜：',rich(set.expect)),p('實際結果：',rich(set.finding)),...lines(set.why))
  // names and check dates only: the site never links out
  if(set.sources?.length)main.append(title('資料來源'),el('ul',{},set.sources.map(s=>el('li',{},s.title+'（'+s.checked+' 查證）'))))
  else main.append(note('這是為題目設定的資料。'))
  actions(primary('回到情境',()=>go(path)))
}

// Draws one question. `told` is the feedback of the press that just happened (not kept after leaving).
async function question(ctx,c,set,n,u,flow){
  const {page}=ctx,{go,up,S}=flow,item=set.items[n-1],spec=arranged(item),path='challenge/'+c.unit+'/'+set.id
  const saved=await S.challengeInput(item.id,item.version),state=progress(S.getEvents(),c),r=state[item.id]
  const told=flash?.q===item.id?flash.told:null
  const again=next=>{flash=next?{q:item.id,told:next}:null;return question(ctx,c,set,n,u,flow)}
  const record=(action,extra={})=>S.writeChallenge({action,challenge_unit:c.unit,set_id:set.id,q_id:item.id,q_version:item.version,
    subject:u.subject,grade:u.grade,prompt_text:item.prompt,hints_used:r.hints,...extra})
  // every record goes through ctx.guard: a result, hint or explanation appears only once it is stored
  const act=(action,extra,then)=>ctx.guard(async()=>{await record(action,extra);await then()})
  page('challenge-question',set.title,{heading:'第 '+n+' 題，共 '+set.items.length+' 題',back:up(path)})
  if(set.safety)main.append(msg(set.safety))
  main.append(details('看情境',el('p',{class:'prompt'},rich(set.question)),...lines(set.context),picture(set)))
  for(const id of item.uses??[]){
    const k=set.items.findIndex(x=>x.id===id)+1
    if(state[id].state==='solved'||state[id].state==='seen'){
      main.append(note('這題會用到第 '+k+' 題的發現。'))
      // the child's own earlier answer, so nothing has to be remembered or looked up
      if(state[id].state==='solved')main.append(details('看我在第 '+k+' 題的答案',...state[id].answers.filter(a=>a.correct).map(a=>p(rich(a.given)))))
    }
    else main.append(msg('這題會用到第 '+k+' 題的發現。你可以先看題目，或先回第 '+k+' 題。',btn('回第 '+k+' 題','uses',()=>go(path+'/'+k))))
  }
  main.append(el('p',{class:'prompt'},rich(item.prompt)),picture(item),note(stateText(r)))
  const save=value=>{S.saveChallengeInput(item.id,item.version,value).catch(()=>{})}
  // a multi or order editor changes its array in place: give it its own copy
  const initial=saved===undefined?undefined:structuredClone(saved)
  const form=spec.type==='cond'?condEditor(spec,initial,save,signedId(item.id)):labelled(editor(spec,initial,save,signedId(item.id)),spec)
  const solved=r.state==='solved',open=spec.type==='cond'&&spec.solutions!==1,count=spec.type==='cond'?countOf(spec):null
  if(solved&&!open)form.root.inert=true
  main.append(form.root)

  const feedback=box('stack')
  feedback.setAttribute('role','status')
  main.append(feedback)
  let heading
  const verdict=(cls,text,...rest)=>{
    heading=el('h2',{tabindex:-1},text)
    feedback.append(box('msg '+cls,heading,...rest))
  }
  if(told?.kind==='same')feedback.append(msg(SAME))
  if(told?.kind==='wrong'){
    const rules=spec.type==='cond'&&el('ul',{class:'rules'},spec.rules.map(x=>{
      const met=!told.unmet.includes(x.id)
      return el('li',{class:met?'met':'unmet'},met?'✓ 符合：':'○ 還沒符合：',rich(x.text))
    }))
    verdict('retry',rules?'○ 還有條件沒符合':'○ 還沒答對',rules||p(rich(told.message??CHECK)),rules&&told.message?p(rich(told.message)):null,
      r.answers.filter(a=>!a.correct).length>=3&&p(S.storageKind()==='memory'?LATER_MEMORY:LATER))
  }
  if(solved||told?.kind==='right'){
    const found=r.answers.filter(a=>a.correct)
    verdict('ok','✓ 答對了',open&&stack(
      p(count?'這題有 '+count+' 組答案。你找到 '+found.length+' 組。'+(found.length<count?'想要的話可以再找一組。':''):'這題不只一組答案。'),
      el('ul',{},found.map(a=>el('li',{},rich(a.given))))))
  }

  const help=box('stack')
  const hints=(item.hints??[]).slice(0,r.hints)
  help.append(...hints.map((h,i)=>msg('提示 '+(i+1)+'：',rich(h))))
  if(r.hints<Math.min(HINTS,item.hints?.length??0))help.append(btn(r.hints?'看下一個提示':'看提示','hint',async()=>{
    await act('hint',{hints_used:r.hints+1},()=>again({kind:'hint'}))
  }))
  // the explanation and the answer are not in the page until it is opened
  const explain=box('stack')
  function show(){
    const steps=list=>el('ol',{class:'steps'},list.map(s=>el('li',{},el('strong',{},rich(s.name)),p(rich(s.text)))))
    explain.replaceChildren(title('解說'),steps(item.solution),item.alt?details('另一種解法：'+item.alt.name,steps(item.alt.steps)):'')
  }
  const allowed=canReveal(r)||r.revealed
  const reveal=btn('看解說','reveal',async()=>{
    if(!r.revealed)return act('reveal',{},()=>again({kind:'reveal'}))
    show();point(explain.querySelector('h2'))
  })
  if(!allowed)reveal.disabled=true
  help.append(reveal,...allowed?[]:[note(LOCKED)],explain)
  main.append(help)
  if(told?.kind==='reveal')show()

  async function submit(){
    const value=form.read()
    if(spec.type!=='cond'&&!form.validate())return
    const result=checkAnswer(spec,value)
    if(result.status==='invalid')return form.fail?.(result.code)
    const key=answerKey(spec,value)
    if(r.answers.some(a=>a.key===key))return again({kind:'same'})
    // a cond error names one particular set of cells; other types compare as answer.js does
    const hit=!result.correct&&(item.errors??[]).find(e=>spec.type==='cond'?answerKey(spec,e.match)===key:
      spec.type==='fill'?answerKey(spec,[e.match].flat())===key:matches(spec,e.match,value))
    await act('answer',{raw_answer:value,answer_given:answerText(spec,value),correct:result.correct,try_no:r.tries+1,
        unmet:result.unmet??[],error_type:hit?hit.type:result.correct?undefined:'unclassified'},
      ()=>again(result.correct?{kind:'right'}:{kind:'wrong',unmet:result.unmet??[],message:hit?hit.message:undefined}))
  }
  const next=n<set.items.length?btn('看下一題','next',()=>go(path+'/'+(n+1))):btn('回到情境','next',()=>go(path))
  actions(btn('先放著','aside',()=>act('aside',{},()=>{asideAt=item.id;return go(path)})),
    ...solved&&!open?[]:[primary('送出答案',submit)],next)
  if(told)point(told.kind==='hint'?help.children[r.hints-1]:told.kind==='reveal'?explain.querySelector('h2'):told.kind==='same'?feedback:heading??feedback)
}

// Input: route parts after 'challenge/'; flow = {go, up, S}. Output: false when there is no such page.
export async function challengeRoute(ctx,[unit,setId,last],flow){
  if(!hasChallenge(unit))return false
  const [c,u]=await Promise.all([loadChallenge(unit),loadUnit(unit)])
  if(!setId){await list(ctx,c,u,flow);return true}
  const set=c.sets.find(s=>s.id===setId)
  if(flash?.q!==set?.items[last-1]?.id)flash=null
  if(!set)return false
  if(!last)overview(ctx,c,set,u,flow)
  else if(last==='why')why(ctx,c,set,flow)
  else if(set.items[last-1])await question(ctx,c,set,Number(last),u,flow)
  else return false
  return true
}

// The "挑戰題" section of 我的紀錄. Input: all events of one name. Output: nodes, filled when the content arrives.
export function challengeRecords(events){
  const units=[...new Set(events.filter(e=>e.kind==='challenge').map(e=>e.payload.challenge_unit))]
  if(!units.length)return []
  const holder=box('stack')
  holder.dataset.records='challenge'
  holder.append(title('挑戰題'),note('挑戰題不算進「會了」的判斷。'))
  for(const unit of units){
    const slot=box('stack')
    holder.append(slot)
    loadChallenge(unit).then(c=>{
      const state=progress(events,c)
      for(const set of c.sets){
        const rows=set.items.map(i=>state[i.id]),at=Math.max(...rows.map(r=>r.at_ms))
        if(!at)continue
        const count=s=>rows.filter(r=>r.state===s).length
        slot.append(box('panel stack',el('strong',{},unitRow(unit).title+'：'+set.title),
          p('做出來 '+count('solved')+' 題。看過解說 '+count('seen')+' 題。放著 '+count('aside')+' 題。最近：'+date(dayOf(at))+'。'),
          details('看做過的答案',...set.items.map((item,n)=>rows[n].answers.length?p('第 '+(n+1)+' 題：',
            ...rows[n].answers.map((a,k)=>[k?'；':'',rich(a.given),!a.correct?'（○ 還沒答對）':a.afterReveal?'（✓ 看過解說後做對）':'（✓ 答對）'])):null))))
      }
    }).catch(()=>slot.append(p(unitRow(unit)?.title+'：這個單元的挑戰題讀不到。紀錄仍在，下載 CSV 看得到。')))
  }
  return [holder]
}
