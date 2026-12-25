// Challenge questions (DESIGN_L5 6-8): the `cond` answer type and the state of each question, read from events.
// Pure functions: no screen, storage or clock. Shared with dev/check_challenge.mjs.
//
// checkAnswer(spec, raw) -> {status:'ok'|'invalid', correct:boolean, code:string, unmet?:string[]}
//     spec: an item's `answer`. type 'cond' is compared here, every other type by answer.js check().
//     raw: cond = one string per blank (fraction blank 'n/d' or 'w n/d'); other types as answer.js takes them.
//     codes: correct, wrong, not_reduced, count, empty, parse, not_int, unit_mismatch, zero_denominator.
//     fill: a cell that is a plain number on both sides compares by value (5 = 5.0 = 5.00); `exact:true` on the spec or
//     on one blank asks for the same text.
//     status 'invalid' is not an attempt. unmet = ids of the rules that do not hold (cond only, [] when correct).
// checkCond(spec, raw) -> the same, for spec.type 'cond' {blanks:[{id,kind,unit?}], rules:[{id,test}]}.
// Content fields read by dev/check_challenge.mjs, not by this file: domain_reason (why nothing outside `domain`
//     solves it; a numeric `solutions` needs it and int blanks only), rules[].only_fails (raw values breaking that rule alone).
// countOf(spec) -> number|null: the solution count the screen may state (numeric `solutions` and int blanks only).
// holds(test, values) -> boolean. test = [op, ...args]; values = {blankId: {n,d} or number text}.
//     ops: + - * / (two or more args), = < <= > >= (two), distinct, and, multiple (first is a whole multiple of second).
//     A string arg is a blank id when `values` has it, otherwise a constant such as '1/2'. Throws on division by zero.
// answerKey(spec, raw) -> string: equal keys mean "the same answer" (cond with unordered ignores the order).
// answerText(spec, raw) -> string a child can read (option texts, cells joined by '、', order joined by ' → ').
// progress(events, challenge) -> {[q_id]: {state:'solved'|'seen'|'aside'|'open', hints, tries, solvedHints,
//     answers:[{key,given,correct,unmet,hints,afterReveal}], revealed, at_ms}}  (hints = hints opened, tries = distinct answers)
// canReveal(row) -> boolean: the explanation opens after solving, 2 different answers, or all hints.
import {check,normalize} from './answer.js'
import {parse,toText,add,sub,mul,div} from './frac.js'
import {flat} from './engine.js'

export const HINTS=3,TRIES_TO_REVEAL=2
const invalid=code=>({status:'invalid',correct:false,code})
const sign=(x,y)=>{const n=BigInt(sub(x,y).n);return n<0n?-1:n>0n?1:0}
const fold={'+':add,'-':sub,'−':sub,'*':mul,'×':mul,'/':div,'÷':div}
const compare={'=':s=>s===0,'<':s=>s<0,'<=':s=>s<=0,'>':s=>s>0,'>=':s=>s>=0}
function value(x,values){
  if(Array.isArray(x)){
    const f=fold[x[0]]
    if(!f||x.length<3)throw new Error('bad_rule')
    return x.slice(2).reduce((a,b)=>f(a,value(b,values)),value(x[1],values))
  }
  const v=Object.hasOwn(values,x)?values[x]:x
  return typeof v==='object'?v:parse(String(v))
}
export function holds(test,values){
  const [op,...args]=test
  if(op==='and')return args.every(t=>holds(t,values))
  const v=args.map(x=>value(x,values))
  if(op==='distinct')return v.every((a,i)=>v.every((b,j)=>i===j||sign(a,b)!==0))
  if(op==='multiple')return sign(v[1],0)!==0&&div(v[0],v[1]).d===1
  if(!compare[op]||v.length!==2)throw new Error('bad_rule')
  return compare[op](sign(v[0],v[1]))
}
// Input: one typed cell and its blank. Output: exact value; throws Error(code)
function cell(raw,blank){
  const s=normalize(raw,{type:blank.kind,unit:blank.unit})
  let v
  try{v=parse(s)}catch(e){throw new Error(e.message==='zero_denominator'?e.message:'parse')}
  if(blank.kind==='int'&&/[./又]/.test(s))throw new Error('not_int')
  return v
}
const cells=(spec,raw)=>spec.blanks.map((b,i)=>cell(raw[i],b))
export function checkCond(spec,raw){
  if(!Array.isArray(raw)||raw.length!==spec.blanks.length)return invalid('count')
  if(raw.some(x=>x==null||String(x).trim()===''||/^\s*\/|\/\s*$/.test(String(x))))return invalid('empty')
  try{
    const v=cells(spec,raw),values=Object.fromEntries(spec.blanks.map((b,i)=>[b.id,v[i]]))
    const unmet=spec.rules.filter(r=>!holds(r.test,values)).map(r=>r.id)
    return {status:'ok',correct:!unmet.length,code:unmet.length?'wrong':'correct',unmet}
  }catch(e){
    return invalid(['not_int','unit_mismatch','zero_denominator','parse'].includes(e.message)?e.message:'parse')
  }
}
export const countOf=spec=>spec.blanks?.every(b=>b.kind==='int')&&Number.isInteger(spec.solutions)?spec.solutions:null
const NUMBER=/^-?\d+(\.\d+)?$/
// One fill cell as it is compared. Input: text, the spec and its blank
function cellText(x,spec,b){
  const s=normalize(x,spec)
  return !(spec.exact||b.exact)&&NUMBER.test(s)?toText(parse(s)):s
}
const blanksOf=spec=>spec.blanks??[spec]
function checkFill(spec,raw){
  const result=check(spec,raw)
  if(result.status!=='ok'||result.correct)return result
  const cells=[raw].flat()
  const correct=blanksOf(spec).every((b,i)=>[b.value,...b.accept??[]].some(v=>cellText(v,spec,b)===cellText(cells[i],spec,b)))
  return correct?{...result,correct,code:'correct'}:result
}
export const checkAnswer=(spec,raw)=>spec.type==='cond'?checkCond(spec,raw):spec.type==='fill'?checkFill(spec,raw):check(spec,raw)
export function answerKey(spec,raw){
  try{
    if(spec.type==='cond'){
      const v=cells(spec,raw).map(toText)
      return (spec.unordered?v.sort():v).join(',')
    }
    if(spec.type==='multi')return [...raw].sort((a,b)=>a-b).join(',')
    if(spec.type==='order')return raw.join(',')
    if(spec.type==='fill')return [raw].flat().map((x,i)=>cellText(x,spec,blanksOf(spec)[i]??{})).join('\u0001')
    if(spec.type==='choice')return String(raw)
    const s=normalize(raw,spec)
    // 2/4 and 1/2 are different answers when the question asks for lowest terms
    return spec.form==='reduced'?s:toText(parse(s))
  }catch{return JSON.stringify(raw)}
}
export function answerText(spec,raw){
  if(['choice','multi','order'].includes(spec.type)){
    const texts=[raw].flat().map(i=>String(spec.options[i]?.text??spec.options[i]))
    return texts.join(spec.type==='order'?' → ':'、')
  }
  if(Array.isArray(raw))return raw.join('、')
  return String(raw)+(spec.unit??'')
}
const blank=()=>({state:'open',hints:0,tries:0,solvedHints:null,answers:[],revealed:false,last:null,at_ms:0})
export function progress(events,challenge){
  const items=new Map(challenge.sets.flatMap(s=>s.items.map(i=>[i.id,i])))
  const out=Object.fromEntries([...items.keys()].map(id=>[id,blank()]))
  const rows=events.map(flat).filter(e=>e.kind==='challenge'&&e.challenge_unit===challenge.unit&&items.get(e.q_id)?.version===e.q_version)
    .sort((a,b)=>a.client_at_ms-b.client_at_ms||a.client_seq-b.client_seq)
  for(const e of rows){
    const r=out[e.q_id]
    r.last=e.action;r.at_ms=e.at_ms
    if(e.action==='hint')r.hints=Math.max(r.hints,e.hints_used)
    else if(e.action==='reveal')r.revealed=true
    else if(e.action==='answer'){
      const key=answerKey(items.get(e.q_id).answer,e.raw_answer)
      if(!r.answers.some(a=>a.key===key))r.answers.push({key,given:e.answer_given,correct:e.correct,unmet:e.unmet??[],hints:e.hints_used,afterReveal:r.revealed})
      r.tries=r.answers.length
      if(e.correct&&!r.revealed)r.solvedHints??=e.hints_used
    }
  }
  for(const r of Object.values(out))r.state=r.solvedHints!=null?'solved':r.revealed?'seen':r.last==='aside'?'aside':'open'
  return out
}
export const canReveal=r=>r.state==='solved'||r.tries>=TRIES_TO_REVEAL||r.hints>=HINTS
