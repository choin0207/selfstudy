import {wholeAsFraction} from './mixed.js'
import { fnv1a32, makeRng } from './rng.js'
import { check } from './answer.js'

function canonical(v) {
  if (Array.isArray(v)) return '['+v.map(canonical).join(',')+']'
  if (v && typeof v==='object') return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'
  return JSON.stringify(v)
}
export function buildItem(source,{seed,support,theme=null}) {
  const {gen,...base} = source
  const active = base.themeable && !base.transfer ? theme : null
  const item = wholeAsFraction(structuredClone({...base,...gen?.(makeRng(seed),active)}))
  const key = base.id+(gen?'#'+fnv1a32(canonical(item.params)):'')
  function arrange(spec,slot) {
    if (!spec?.options) return
    const order = makeRng(fnv1a32(key+':'+seed+':'+slot)).shuffle(spec.options.map((_,i)=>i))
    if (spec.type==='order' && order.every((v,i)=>spec.value[i]===v)) order.push(order.shift())
    spec.option_order = order
  }
  arrange(item.answer,'answer')
  arrange(item.reason,'reason')
  arrange(item.check,'check')
  item.steps?.forEach((s,i)=>arrange(s.blank,i===item.steps.length-1?'answer':'step'+i))
  const a = item.answer
  const display = a?.blanks?.map(b=>b.value) ?? (a?.options ?
    [a.value].flat().map(i=>a.options[i]) : a?.value)
  return Object.assign(item,{seed,support,theme:active,item_key:key,template_id:base.id,
    template_version:base.version,params:item.params??{},prompt_text:item.prompt,
    answer_text:Array.isArray(display)?display.join('、'):String(display??'')})
}
export function feedback(item,raw,tryNo,{stepIndex}={}) {
  const {reason,steps,support,answer} = item
  const single = support===2 && stepIndex!=null
  const spec = single?steps[stepIndex].blank:support===0?
    {type:'choice',options:reason.options,value:reason.answer}:answer
  const result = check(spec,raw)
  let step = 0, where = '', errorType = null
  if (result.correct) {
    step = support===0?reason.step:single?stepIndex:steps.length-1
    where = steps[step].name
  } else if (result.status==='ok') {
    errorType = result.code==='not_reduced'?'not_reduced':'unclassified'
    if (single) {
      step = stepIndex
      where = steps[step].hint_on_wrong || '檢查這一步：'+steps[step].name
    } else if (support!==0) {
      const hit = errorType==='unclassified' && item.errors.find(e=>matches(answer,e.match,raw))
      if (hit) ({step,message:where,type:errorType}=hit)
      // At support 1 the student did only the last step; elsewhere an unrecognised slip points at no step (null).
      if (support===1) step = steps.length-1
      else if (!hit) step = null
    }
  }
  const next = result.status==='invalid'?'retry':result.correct?
    (support===1 || (single && step===steps.length-1)?'reason':'continue'):
    (tryNo===1 && support!==0?'retry':'show')
  return {result,where,next,errorType,step}
}
export function matches(spec,match,raw) {
  const blanks = spec.type==='fill'?[match].flat().map(value=>({value})):undefined
  return check({...spec,value:match,blanks,tol:undefined,form:'any'},raw).correct
}
