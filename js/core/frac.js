// Keep small results JSON-friendly and use exact products even for long decimals.
const compact = x => Number.isSafeInteger(Number(x)) ? Number(x) : x
export function frac(n, d = 1) {
  n = BigInt(n)
  d = BigInt(d)
  if (!d) throw new RangeError('zero_denominator')
  if (d < 0n) { n = -n; d = -d }
  let a = n < 0n ? -n : n, b = d
  while (b) [a,b] = [b,a%b]
  return { n:compact(n/a), d:compact(d/a) }
}
export const reduce = (v,d) => typeof v === 'object' ? frac(v.n,v.d) : frac(v,d)
const op = f => (x,y) => {
  const a = reduce(x), b = reduce(y)
  return f(BigInt(a.n),BigInt(a.d),BigInt(b.n),BigInt(b.d))
}
export const add = op((a,b,c,d) => frac(a*d+b*c,b*d))
export const sub = op((a,b,c,d) => frac(a*d-b*c,b*d))
export const mul = op((a,b,c,d) => frac(a*c,b*d))
export const div = op((a,b,c,d) => frac(a*d,b*c))
export const eq = op((a,b,c,d) => a*d === b*c)
export function toText(v) {
  const {n,d} = reduce(v)
  return d === 1 ? String(n) : n+'/'+d
}
export function parse(str) {
  const s = String(str).trim()
  const m = /^([+-]?)(?:(\d+)(?:又|\s+))?(\d+)\/(\d+)$/.exec(s)
  if (m) return frac((m[1]==='-'?-1n:1n)*(BigInt(m[2]||0)*BigInt(m[4])+BigInt(m[3])),m[4])
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) throw new SyntaxError('parse')
  return frac(s.replace('.',''),10n ** BigInt(s.split('.')[1]?.length || 0))
}
