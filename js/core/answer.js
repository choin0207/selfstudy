import { parse, eq, sub } from './frac.js'

const fail = code => { throw new Error(code) }
const compact = s => s.normalize('NFKC').replace(/\s/g,'')
function strip(s, token, end) {
  const target = compact(token)
  if (!(end?compact(s).endsWith(target):compact(s).startsWith(target))) return s
  for (let i=1; i<=s.length; i++) {
    if (/\s/.test(s[end?s.length-i:i-1])) continue
    if (compact(end?s.slice(-i):s.slice(0,i)) === target)
      return (end?s.slice(0,-i):s.slice(i)).trim()
  }
  return s
}
export function normalize(raw, spec={}) {
  let s = String(raw ?? '').trim()
  if (spec.type === 'fill') {
    s = s.replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248))
      .replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/\s+/g,' ')
      // Sentence-ending marks do not count; full-width ones except 。 are already half-width here.
      .replace(/[ .,!?;:。]+$/,'')
    return spec.case_sensitive ? s : s.toLowerCase()
  }
  if (spec.var) s = strip(s,spec.var+'=',false)
  if (spec.unit) s = strip(s,spec.unit,true)
  // One pair around the whole number, as questions print negatives: (−9). Nested or unpaired stays invalid.
  s = s.replace(/^[(（]([^()（）]*)[)）]$/,(_,inner)=>inner.trim())
  if (/[²³¹¼-¾\u2070-\u209f\u2150-\u215f\u2189]/u.test(s)) fail('parse')
  s = s.normalize('NFKC').replace(/[−–－]/g,'-')
  if (s.includes(',')) s = s.replace(/[\d,]+/g,t=>{
    if (t.includes(',') && !/^\d{1,3}(,\d{3})+$/.test(t)) fail('parse')
    return t.replaceAll(',','')
  })
  s = s.replace(/^([+-]?\d+)\s+(?=\d+\s*\/)/,'$1又').replace(/\s/g,'')
  if (/^[+-]?\d/.test(s) && /[^\d.+/又-]/.test(s)) fail('unit_mismatch')
  return s
}
const invalid = code => ({status:'invalid',correct:false,code})
const result = correct => ({status:'ok',correct,code:correct?'correct':'wrong'})
const empty = x => x == null || String(x).trim()===''
export function check(spec, raw) {
  try {
    if (empty(raw)) return invalid('empty')
    const { type, value, options } = spec
    if (type==='fill') {
      const cells = Array.isArray(raw)?raw:[raw]
      const blanks = spec.blanks ?? [{value}]
      if (cells.length!==blanks.length) return invalid('count')
      if (cells.some(c=>empty(c)||!normalize(c,spec))) return invalid('empty')
      return result(blanks.every((b,i)=>[b.value,...(b.accept??[])].some(
        v=>normalize(v,spec)===normalize(cells[i],spec))))
    }
    if (['choice','multi','order'].includes(type)) {
      const a = type==='choice'?[raw]:raw
      if (!Array.isArray(a) || a.length!==(type==='choice'?1:value.length)) return invalid('count')
      if (a.some(i=>!Number.isInteger(i)||i<0||i>=options.length)) return invalid('parse')
      if (new Set(a).size!==a.length) return invalid('count')
      return result(type==='choice'?raw===value:a.every((v,i)=>type==='multi'?value.includes(v):value[i]===v))
    }
    if (!['fraction','int','decimal'].includes(type) || !['number','string'].includes(typeof raw)) return invalid('parse')
    const s = normalize(raw,spec)
    const a = parse(s), b = parse(value)
    let ok = eq(a,b)
    if (!ok && spec.tol!=null) {
      const delta = sub(a,b), t = parse(spec.tol)
      const n = BigInt(delta.n)
      ok = (n<0n?-n:n)*BigInt(t.d)<=BigInt(t.n)*BigInt(delta.d)
    }
    if (ok && spec.form==='reduced' && s.includes('/') && BigInt(s.split('/')[1])!==BigInt(a.d))
      return {...result(false),code:'not_reduced'}
    return result(ok)
  } catch (e) {
    return invalid(['zero_denominator','unit_mismatch'].includes(e.message)?e.message:'parse')
  }
}
