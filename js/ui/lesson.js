import {main,foot,el,box,stack,row,p,note,msg,title,btn,primary,modal,close,stages,actions,rich,wide,lockTaps} from './dom.js'
import {editor,qtype,signedId} from './inputs.js'
import {diagram,passageBody} from './figure.js'
import {beep} from './entry.js'
import {parse,eq} from '../core/frac.js'
import * as S from '../data/session.js'
import {loadUnit} from '../../content/catalog.js'
import {RULES as R} from '../core/rules.js'
// Readable correct value of one spec (step blank or answer), with unit; choices show their option text
function blankText(b){
  const v=b.value??b.answer
  if(b.blanks)return b.blanks.map(x=>x.value).join('、')
  if(b.options){
    const texts=[v].flat().map(x=>b.options[x]?.text??b.options[x])
    return b.type==='order'?texts.map((t,n)=>(n+1)+'. '+t).join('\n'):texts.join('、')
  }
  return v+(b.unit||'')
}
// True when the step text already states the value (a number used only as an operand does not count)
export function states(text,value){
  const t=String(text),x=String(value).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
  if(!/^-?[\d./]+$/.test(value))return t.includes(String(value))
  // an equation states its numbers, numerators and denominators included; without "=" an operand is not a result
  const operand=!/[=＝]/.test(t)
  // what stands before a match is checked by hand: lookbehind needs iOS 16.4
  const find=new RegExp(x+'(?![\\d.])'+(operand?'(?!\\s*[+−×÷-])':''),'g')
  for(let m;(m=find.exec(t));find.lastIndex=m.index+1){
    const before=t.slice(0,m.index)
    if(!/[\d.]$/.test(before)&&!(operand&&/[+−×÷-]\s*$/.test(before)))return true
  }
  return false
}
// True when an equation in the text already gives the same fraction unreduced (only if the blank accepts that form)
const sameFraction=(text,blank)=>blank.form!=='reduced'&&/^-?\d+\/\d+$/.test(blank.value)&&
  Array.from(String(text).matchAll(/[=＝]\s*(-?\d+\/\d+)/g)).some(m=>eq(parse(m[1]),parse(blank.value)))
// Step list. With full support (L0 and the worked example) every step also states its result and the list ends
// with the answer; L1/L2 never do, so nothing is given away there.
export function steps(i,end=i.steps.length,mark=-1){
  const full=i.support===0&&end===i.steps.length
  // a step result that equals the final answer is shown once, as the answer
  const answer=full?blankText({...i.answer,unit:''}):''
  return el('ol',{class:'steps'},i.steps.slice(0,end).map((s,j)=>{
    const result=full&&s.blank?blankText({...s.blank,unit:''}):'',value=result===answer?'':result
    return el('li',{class:j===mark?'current':''},j===mark&&el('small',{class:'look'},'請看這一步'),el('strong',{},rich(s.name)),p(rich(s.text)),
      value&&!states(s.text,value)&&!sameFraction(s.text,s.blank)&&p('這一步的結果：',listed(blankText(s.blank))))
  }),full&&el('li',{class:'answer'},el('strong',{},'答案：',listed(blankText(i.answer)))))
}
// Order answers are read as a numbered list; .lines keeps the line breaks
const listed=text=>el('span',{class:String(text).includes('\n')?'lines':null},rich(text))
const shownAnswer=i=>i.answer.type==='order'?blankText(i.answer):i.answer_text
// M2: a tap counts only when it belongs to the question on screen, and not right after the screen changed
const LOCK_MS=700
let shown='',unlock
function taps(d,state){
  const identity=x=>x&&[x.segment_id,x.index,x.item.item_key,x.item.seed].join()
  const id=identity(d),key=id+','+state
  if(key!==shown){
    shown=key;clearTimeout(unlock);lockTaps(true)
    unlock=setTimeout(()=>lockTaps(false),LOCK_MS)
  }
  // nor while another footer button is still working
  return fn=>()=>main.dataset.locked||foot.querySelector('[aria-busy]')||identity(S.getDraft())!==id?undefined:fn()
}
const choice=s=>({...s,type:'choice',value:s.answer})
// a whole-number answer (5, answered 15/3) has no fraction to reduce
const notReduced=spec=>/\/(?!1$)/.test(spec.value)?'數值對了，還要約成最簡分數。':'數值對了，還要寫成整數。'
// The one line under the verdict. It names only a step the student did; step null = no step is known.
export function stepLine(i,{ok,tryNo,retry,askReason,where,step,value,errorType}){
  // right value, not yet in lowest terms: say exactly that instead of pointing anywhere
  if(!ok&&!askReason&&errorType==='not_reduced')return notReduced(i.support===2&&i.steps[step]?.blank||i.answer)
  if(ok)return (tryNo===2?'改對的地方：':'你做對的步驟：')+(where||i.steps.at(-1).name)
  if(retry){
    // the generic "check this step" text only repeats the heading above the blank
    if(where?.startsWith('檢查這一步：'))return ''
    if(where)return '要檢查的地方：'+where
    return step==null?'再看一次題目問什麼，檢查每一步。':'要檢查的地方：「'+i.steps[step].name+'」這一步。'
  }
  if(askReason)return '這一步的理由是：'+value+'。'
  return step==null?'對照下面的步驟，找出不一樣的地方。':'差在這一步：'+i.steps[step].name
}
const progress=(d,noun)=>'第 '+(d.index+1)+' '+noun+'，共 '+d.planned_n+' '+noun
function focusFeedback(h){h.focus();h.scrollIntoView({block:'center'})}
export function concept(ctx){
  const {d,page,advance,write}=ctx,i=d.item,c=i.check,last=d.index+1===d.planned_n
  const end=ctx.conceptEnd??{note:'接下來有 5 題。第一題會先給完整步驟，你選出理由。',label:'開始生活範例'}
  const previous=d.viewCard!=null&&d.viewCard<d.index
  const j=previous?d.viewCard:d.index,card=d.queue[j]
  page('concept','概念',{heading:card.title,stage:'concept',before:note(progress({...d,index:j},'張')),pause:true})
  main.append(diagram(card.figure),...card.body.map(t=>p(rich(t))))
  if(card.figurative)main.append(msg('這是比喻',p(rich(card.figurative.text)),p(rich(card.figurative.literal))))
  if(card.steps)main.append(el('ol',{class:'steps'},card.steps.map((s,n)=>el('li',{class:n?'':'current'},rich(s)))))
  let tap=taps(d,'card'+j)
  const view=async v=>{await S.saveDraft({viewCard:v});concept(ctx)}
  const prev=j?btn('上一張','prev',()=>view(j-1)):el('span',{style:'width:96px'})
  if(previous){actions(prev,primary('下一張',tap(()=>view(j+1))));return}
  const form=editor(choice(c),d.input,v=>write({input:v}))
  main.append(title('確認一下'),note('這題用來確認意思，不算分數。'),p(rich(c.prompt)),form.root)
  const live=stack();main.append(live)
  function result(correct){
    if(!form.root.isConnected)return
    tap=taps(d,['result',j,d.try_no,d.answered].join())
    const h=el('h2',{tabindex:-1},correct?'答對了。':'還沒答對。')
    live.replaceChildren(box('msg '+(correct?'ok':'retry'),h,p(rich(correct?c.explain:d.answered?
      '正確答案是 '+c.options[c.answer].text+'。'+c.explain:c.options[form.read()].why+'可以再選一次'+(j?'，或看上一張。':'。')))))
    if(d.answered){
      form.root.inert=true
      if(last)live.append(msg(end.note))
      actions(prev,primary(last?end.label:'下一張',tap(advance)))
    }
    focusFeedback(h)
  }
  async function submit(){
    if(!form.validate())return
    beep()
    const res=await S.submit(form.read())
    await S.saveDraft({cardResult:{index:j,correct:res.correct}})
    result(res.correct)
  }
  actions(prev,primary('送出答案',tap(submit)))
  if(d.cardResult?.index===j)result(d.cardResult.correct)
}
function announce(i,s,u){
  if(!s)return ''
  if(i.support!==s.support)return s.support>i.support?
    (s.support===3?'接下來自己作答。需要時可以看提示。':'接下來會少給一些步驟。'):
    (s.support===0?'接下來會先給完整步驟。':'接下來會先給一部分步驟。')
  const notes=u.skills.find(x=>x.id===i.skill)?.difficulty_note
  if(s.difficulty!==i.difficulty)return s.difficulty>i.difficulty?notes?.up||'接下來的題目會多一個步驟。':notes?.down||'接下來的題目會少一個步驟。'
  return ''
}
const previousText=v=>v.includes('\n')?'上一題的正確答案是\n'+v+'\n這題會用到。':'上一題的正確答案是 '+v+'。這題會用到。'
function mixData(d){
  const group=d.queue.filter(x=>d.skills.includes(x.skill)),idx=group.indexOf(d.item)
  const at=idx<0?group.findIndex(x=>x.id===d.item.id):idx
  const link=d.links?.find(x=>x.to===at)
  const value=x=>shownAnswer(x)+(x.answer.unit||'')
  return {old:d.queue.length-group.length,at,context:()=>stack(title('完整題目'),p(rich(d.context)),...group.slice(0,at).map((x,j)=>p('第 '+(d.queue.indexOf(x)+1)+' 題：',listed(value(x))))),
    previous:link?previousText(value(group[link.from])):''}
}
// Reading passage in a fold. What the child chose is kept per passage. Without a choice it is open beside the
// question on wide screens; on narrow screens only on the first question that used it, so later ones stay short.
function passageBlock(passage,u,question){
  const key='selfstudy:passage:'+passage.id,firstKey='selfstudy:passage:'+passage.id+':first'
  const node=el('details',{class:'passage'},el('summary',{},'短文：'+passage.title),stack(...passageBody(passage.paras,{lang:u.subject==='english'?'en':null})))
  let first=localStorage.getItem(firstKey),choice=localStorage.getItem(key)
  if(!first){first=question;try{localStorage.setItem(firstKey,first)}catch{}}
  node.open=choice?choice==='open':wide()||first===question
  node.choose=open=>{node.open=open;try{localStorage.setItem(key,open?'open':'closed')}catch{}}
  node.firstChild.addEventListener('click',e=>{e.preventDefault();node.choose(!node.open)})
  return node
}
export async function question(ctx){
  const {d,page,advance,write,guard}=ctx,i=d.item,l=i.support,stage=d.stage,probe=stage==='probe'
  const u=await loadUnit(i.skill.split('.')[0])
  const mix=stage==='mix'?mixData(d):null,reason=d.awaitingReason
  const intro=mix&&!d.mixStarted,atEnd=d.index+1===d.planned_n
  page('question',stages[stage],{stage,pause:true,large:!intro,heading:intro?'綜合題':progress(d,'題')})
  if(intro){
    main.append(p(rich(d.context)),p('這組有 '+d.planned_n+' 題，'+(mix.old?'其中 '+mix.old+' 題是以前學過的技能，題目會另外寫出來。':'都用同一個情境。')),
      msg(d.mixed?'這組題會混合不同方法，要先判斷用哪一種。':'這組題都來自這個單元。'))
    actions(primary('開始第 1 題',taps(d,'intro')(async()=>{await S.saveDraft({mixStarted:true});await question(ctx)})));return
  }
  const left=stack(),right=stack(),feedback=stack()
  main.append(box('split',left,right))
  if(mix?.at>=0){
    if(wide())right.append(mix.context())
    else left.append(btn('看完整題目','context',()=>modal(true,mix.context(),btn('回到第 '+(d.index+1)+' 題','close',close))))
    if(mix.previous)left.append(msg(listed(mix.previous)))
  }
  if(d.preview?.index===d.index&&d.preview.text)left.append(msg(d.preview.text))
  if(!d.index&&stage==='review')left.append(msg('接下來是學過的技能，共 '+d.planned_n+' 題。'))
  const passage=u.passages?.find(x=>x.id===i.passage_id)
  const reading=passage&&passageBlock(passage,u,[d.segment_id,d.index].join())
  if(passage)(wide()?right:left).append(reading)
  if(l===0)left.append(msg('這一題的答案已經寫好了。先看步驟，再回答下面的問題。'))
  left.append(box('prompt',rich(i.prompt)))
  // middle steps may need the question's own options; list them read-only, in the order of the last step
  if(l===2&&!d.awaitingReason&&d.stepIndex<i.steps.length-1){
    const a=i.answer,list=a.options?(a.option_order??a.options.map((_,n)=>n)).map(n=>a.options[n].text??a.options[n]):a.word_bank
    if(list)left.append(box('readonly-options',note('這一題的選項（最後一步才選）'),el('ul',{},list.map(t=>el('li',{},rich(t))))))
  }
  if(i.figure)(wide()?right:left).append(diagram(i.figure))
  if(l)left.append(note([null,'完成最後一步。','回答這一步的問題。',probe?'自己作答。這一段沒有提示。':'自己作答。需要時可以看提示。'][l]))
  if(l===0)left.append(steps(i,i.steps.length,i.reason.step))
  if(l===1)left.append(title('已填好'),steps(i,i.steps.length-1),title(rich(i.steps.at(-1).name)))
  if(l===2){
    if(d.stepIndex)left.append(steps(i,d.stepIndex))
    if(d.stepNote?.index===d.index)left.append(msg(listed(d.stepNote.text)))
    if(i.steps[d.stepIndex])left.append(title(['步驟 '+(d.stepIndex+1)+'：',rich(i.steps[d.stepIndex].name)]))
  }
  const stamp=d.index+'-'+d.stepIndex+'-'+reason
  const last=d.ui?.stamp===stamp?d.ui:null
  const done=d.answered&&last?.mode!=='retry'&&last?.mode!=='answering'
  const askReason=reason||l===0||last?.reason
  if(askReason)left.append(title(l?'選出理由':'你要回答的問題'),p(rich(i.reason.prompt)))
  const spec=askReason?choice(i.reason):l===2?i.steps[d.stepIndex]?.blank||i.answer:i.answer
  // F10: say what goes in the blank; a step without `ask` (the last one) asks for the answer, with the question beside it
  const current=!askReason&&(l===1?i.steps.at(-1):l===2?i.steps[d.stepIndex]:null)
  if(current){
    const see=!current.ask&&passage&&btn('看短文','see-passage',()=>{reading.choose(true);reading.scrollIntoView({block:'start'});reading.firstChild.focus()},'link')
    if(see){see.hidden=reading.open;reading.addEventListener('toggle',()=>{see.hidden=reading.open})}
    left.append(box('ask',p(current.ask?rich(current.ask):'寫出這一題的答案。'),see))
  }
  const form=editor(spec,d.input,v=>write({input:v}),signedId(i.skill))
  left.append(form.root)
  main.dataset.qtype=qtype(spec)
  let mode=last?.mode||(reason?'reason':done?'correct':'answering')
  main.dataset.qstate=mode
  const hints=stack()
  function drawHints(){
    hints.replaceChildren()
    if(l===0||probe)return
    const n=d.hints_used
    if(l===3&&n)hints.append(note('看提示沒關係。這題會記錄，但不用來判斷是不是會了。'))
    if(n<i.hints.length&&!done)hints.append(btn(n?'看下一個提示':'看提示','hint',async()=>{
      await S.openHint();drawHints();hints.lastElementChild.tabIndex=-1;hints.lastElementChild.focus()
    }),note('共 '+i.hints.length+' 個'))
    else if(n===i.hints.length)hints.append(note('提示都看完了'))
    i.hints.slice(0,n).forEach((h,j)=>hints.append(msg('提示 '+(j+1)+'：',rich(h))))
  }
  drawHints();right.append(hints)
  if(wide()&&!hints.childNodes.length&&!right.firstElementChild?.textContent&&l!==0)right.append(note(probe?'學過的人可以選。':'需要時可以看提示。'))
  ;(wide()?left:main).append(feedback)
  const tap=taps(d,[d.stepIndex,reason,mode].join())
  const rerender=()=>question({...ctx,state:S.getState()})
  async function submit(){
    if(!form.validate()){main.dataset.qstate='invalid';return}
    beep()
    const raw=form.read(),tryNo=l===2?(d.step_answers[d.stepIndex]?2:1):d.try_no
    const fb=await (reason?S.submitReason(raw):S.submit(raw))
    if(d.awaitingReason||l===2&&!reason&&fb.next!=='retry'){
      const failed=l===2&&!reason&&!fb.result.correct
      const right=failed?blankText(i.steps[fb.step].blank):''
      await S.saveDraft({input:null,ui:null,stepNote:failed?{index:d.index,text:(fb.errorType==='not_reduced'?notReduced(i.steps[fb.step].blank):'')+'步驟 '+(fb.step+1)+' 的正確答案是'+
        (right.includes('\n')?'\n'+right+'\n':' '+right+'。')+'接下來做下一步。'}:null})
      await rerender()
      main.querySelector('[data-qtype] input,[data-qtype] button')?.focus();return
    }
    // M1: after a stop there is no second try on this question
    const ok=fb.result.correct,retry=!ok&&!reason&&!probe&&l!==0&&tryNo===1&&!d.stop
    const next=stage==='practice'?announce(i,S.getState().skills[i.skill],u):''
    await S.saveDraft({input:raw,ui:{stamp:d.index+'-'+d.stepIndex+'-'+d.awaitingReason,reason,tryNo,
      mode:retry?'retry':ok?'correct':'revealed',ok,where:fb.where,step:fb.step,errorType:fb.errorType,next},
      preview:{index:d.index+1,text:next}})
    await rerender()
  }
  const send=tap(()=>guard(submit))
  const skipButton=()=>btn(probe?'我還不會':'跳過這題',probe?'unknown':'skip',tap(()=>guard(async()=>{await S.skip(probe);await advance()})))
  if(['correct','revealed','retry'].includes(mode)){
    const {ok,tryNo,where,step,next,errorType}=last||{},retry=mode==='retry'
    form.root.inert=!retry
    const value=askReason?i.reason.options[i.reason.answer]:shownAnswer(i)
    const h=el('h2',{tabindex:-1},ok?(tryNo===2?'✓ 這次答對了':'✓ 答對了'):retry?'○ 還沒答對':['○ 還沒答對。正確答案是 ',listed(value)])
    const line=stepLine(i,{ok,tryNo,retry,askReason,where,step,value,errorType})
    const label=atEnd&&!d.stop?'完成這一段':'下一題'
    feedback.append(el('section',{class:'msg '+(ok?'ok':'retry'),role:'group'},h,line&&p(rich(line)),p(retry?'修改答案，再送出一次。':(ok?'':'看完下面的步驟，再')+'按「'+label+'」。')))
    if(!ok&&!retry)feedback.append(steps(i))
    if(next&&!retry)feedback.append(msg(next))
    actions(note(S.storageKind()==='memory'?'還沒存進裝置':'已存好'),retry&&skipButton(),primary(retry?'再試一次':label,tap(retry?async()=>{
      await S.saveDraft({ui:{...last,mode:'answering'}});await rerender()
      main.querySelector('[data-qtype] input,[data-qtype] button')?.focus()
    }:advance)))
    focusFeedback(h)
  }else{
    actions(!reason&&skipButton(),
      primary(reason?'送出理由':l===2?'確認這一步':'送出答案',send))
  }
}
