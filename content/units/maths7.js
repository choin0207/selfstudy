// Shared authoring helpers. Each unit file carries its own copy so it stays self-contained.
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a)
const lcm = (a, b) => a * b / gcd(a, b)
// Reduced fraction text "a/b"; whole numbers are written without a denominator.
const fr = (a, b) => { const g = gcd(a, b) || 1; return b / g === 1 ? String(a / g) : a / g + '/' + b / g }
// AnswerSpec builders: integer, fraction, decimal, single choice, multi choice, ordering.
const I = (value, unit) => ({ type: 'int', value, ...(unit && { unit }) })
const F = (value, unit, form = 'any') => ({ type: 'fraction', value, form, ...(unit && { unit }) })
const D = (value, unit) => ({ type: 'decimal', value, ...(unit && { unit }) })
const C = (options, value = 0) => ({ type: 'choice', value, options })
const M = (options, value) => ({ type: 'multi', value, options })
const O = (options, value) => ({ type: 'order', value, options })
// Step, reason (first option is the correct one; the UI shuffles) and error builders.
const S = (name, text, blank, hint_on_wrong, ask) => ({ name, text, blank, ...(hint_on_wrong && { hint_on_wrong }), ...(ask && { ask }) })
const R = (step, prompt, options, explain) => ({ step, prompt, options, answer: 0, explain })
const E = (type, label, match, message, step = 0) => ({ type, label, match, message, step })
const val = v => { if (typeof v === 'number') return v; const [a, b] = String(v).split('/'); return b ? a / b : +a }
// Builds the shared item fields. The answer is the last step's blank.
// Error rows whose value equals the correct answer are dropped; at least one must remain.
function item(prompt, steps, reason, hints, errors, figure) {
  const answer = { ...steps.at(-1).blank }
  const differs = e => answer.options ? JSON.stringify(e.match) !== JSON.stringify(answer.value)
    : Math.abs(val(e.match) - val(answer.value)) > 1e-9
  const seen = new Set(), numeric = !answer.options
  // Drops rows equal to the answer, repeated values (first row wins, so list the most common mistake first)
  // and zero or negative values unless the answer itself is negative.
  const kept = errors.filter(e => {
    if (!e || !differs(e)) return false
    if (answer.type === 'multi' && e.match.length !== answer.value.length) throw Error('unreachable multi error: ' + prompt)
    if (numeric && val(e.match) <= 0 && val(answer.value) > 0 && !e.neg) return false
    const key = numeric ? String(Math.round(val(e.match) * 1e6)) : JSON.stringify(e.match)
    return seen.has(key) ? false : !!seen.add(key)
  })
  if (!kept.length) throw Error('no usable error row: ' + prompt)
  return { prompt, answer, steps, reason, hints, errors: kept, ...(figure && { figure }) }
}
const templates = [], bank = [], mix_sets = [], concept = []
let U
// Registers unit header data. names: two skill names; notes: difficulty_note per skill.
function init(id, grade, title, task_line, names, codes, notes) {
  U = { id, subject: 'math', grade, title, task_line, codes: codes.map(code => ({ code, note: '' })), grade_note: '',
    skills: names.map((name, i) => ({ id: id + '.s' + (i + 1), name, requires: i ? [id + '.s1'] : [], difficulty_note: notes[i] })),
    concept, templates, bank, passages: [], mix_sets }
}
const meta = (key, s, d, transfer) => ({ id: U.id + '.' + key, version: 1, skill: U.id + '.s' + s, difficulty: d, transfer: !!transfer, themeable: false })
// Template: gen(rng) returns { params, ...item fields }.
const T = (key, s, d, transfer, gen) => templates.push({ ...meta(key, s, d, transfer), gen: rng => gen(rng) })
// Fixed bank item.
const B = (key, s, d, transfer, it) => bank.push({ ...meta(key, s, d, transfer), ...it })
// Mix set k (1..3): gen(rng) returns { params, context, items: [[skillNo, item] x4], alt?: { itemIndex: reason } }.
// alt swaps in a second reason so a shared builder does not repeat the same reason question in every set. Set 3 uses both skills.
const X = (k, gen) => {
  const info = { id: U.id + '.m' + k, version: 1, skills: U.skills.slice(0, k === 3 ? 2 : 1).map(s => s.id),
    links: [0, 1, 2].map(from => ({ from, to: from + 1 })) }
  mix_sets.push({ ...info, gen(rng) {
    const r = gen(rng)
    return { ...info, params: r.params, context: r.context,
      items: r.items.map(([s, it], i) => ({ ...meta('m' + k + '.q' + i, s, 2, false), ...it, ...(r.alt?.[i] && { reason: r.alt[i] }) })) }
  } })
}
// Concept card. check = [prompt, explain, correct text, [wrong text, why]...]; extra = { steps, figure }.
const K = (title, body, [prompt, explain, yes, ...wrong], extra = {}) => concept.push({
  id: U.id + '.c' + (concept.length + 1), title, body, ...extra,
  check: { prompt, options: [{ text: yes, why: '' }, ...wrong.map(([text, why]) => ({ text, why }))], answer: 0, explain } })
init('maths7', 7, '移項和驗算：含括號與分數的方程式', '用移項法則解方程式，會處理括號和分數，解完代回去驗算，再用方程式解生活問題。', ['移項法則與驗算', '含括號與分數的方程式'], ['A-7-3'], [
  { up: '等號兩邊都有 x，或要從生活情境自己列式。', down: '先做只移一個常數項的題目。' },
  { up: '有兩個括號或兩個分數，或要從生活情境自己列式。', down: '先做只有一個括號的題目。' }])

K('移項法則', ['等量公理：等號兩邊同時加或減同一個數，等號仍然成立。', 'x + 5 = 12，兩邊同時減 5，得到 x = 12 − 5。', '看起來像 +5 從左邊搬到右邊，變成 −5。這叫做移項。', '移項法則：一項從等號的一邊移到另一邊，要變號。'],
  ['x − 4 = 9，把 −4 移到等號的右邊，是哪一個？', '兩邊同時加 4，左邊剩下 x，右邊是 9 + 4。−4 移到右邊變成 +4。',
    'x = 9 + 4', ['x = 9 − 4', '移項要變號。−4 移到右邊要變成 +4。'], ['x = −9 + 4', '只有移過去的那一項要變號。9 留在原地，不用變。']])
K('係數用除的，不變號', ['3x = 12 的 3 是乘在 x 上的係數，不是加上去的一項。', '兩邊同時除以 3，得到 x = 4。', '−2x = 10，兩邊同時除以 −2，得到 x = −5。', '加減的項用移項，要變號。乘在 x 上的係數用除的，係數本身的符號不變。'],
  ['−4x = 20 的解是哪一個？', '兩邊同時除以 −4。20 ÷ (−4) = −5。',
    'x = −5', ['x = 5', '要除以 −4，不是除以 4。異號相除得負。'], ['x = 24', '−4 是係數，要用除的，不是移項加過去。'], ['x = 16', '−4 是係數，要用除的，不是用減的。']])
K('有括號：先去括號', ['方程式裡有括號時，先用分配律去括號。', '括號外面的數要乘以括號裡的每一項。括號前面是負號時，每一項都要變號。', '去括號以後，把 x 的項移到一邊，常數項移到另一邊，再合併。'],
  ['3(x + 2) = 18 去括號以後，是哪一個？', '3 × x = 3x，3 × 2 = 6。所以是 3x + 6 = 18。',
    '3x + 6 = 18', ['3x + 2 = 18', '括號裡的 2 也要乘以 3。'], ['x + 6 = 18', '括號裡的 x 也要乘以 3。'], ['3x + 5 = 18', '3 和 2 要相乘，不是相加。']],
  { steps: ['2(x − 3) = 10：用分配律去括號，得到 2x − 6 = 10。', '移項：2x = 10 + 6 = 16。', '兩邊同時除以 2：x = 8。'] })
K('有分數：先去分母', ['x/3 表示 x 除以 3。方程式裡有分數時，可以先去分母。', '做法：等號兩邊同乘以所有分母的最小公倍數。', '每一項都要乘，沒有分母的項也要乘。', '分子有兩項時，去分母以後要加括號。'],
  ['x/4 − 1 = 2，兩邊同乘以 4 以後，是哪一個？', 'x/4 × 4 = x，1 × 4 = 4，2 × 4 = 8。所以是 x − 4 = 8。',
    'x − 4 = 8', ['x − 1 = 8', '左邊的 1 也要乘以 4。'], ['x − 4 = 2', '等號右邊的 2 也要乘以 4。'], ['x − 1 = 2', '只把分母擦掉是不行的。每一項都要乘以 4。']],
  { steps: ['x/2 + 1 = x/3：分母是 2 和 3，最小公倍數是 6。', '兩邊同乘以 6，每一項都要乘：3x + 6 = 2x。', '移項：3x − 2x = −6，所以 x = −6。'] })
K('驗算，什麼時候用', ['解出來以後，把答案代回原來的方程式。左邊和右邊相等，才是對的。', '應用問題還要多看一步：答案合不合理？人數、個數要是正整數。', '常見的錯：移項忘了變號；去括號或去分母時，漏乘其中一項。'],
  ['小美解 2x + 3 = 11，得到 x = 4。把 x = 4 代回去，哪一句正確？', '2 × 4 + 3 = 11，和右邊的 11 相等，所以 x = 4 是對的。',
    '左邊是 11，和右邊相等，她解對了', ['左邊是 9，和右邊不相等，她解錯了', '2 × 4 是 8，8 + 3 = 11，不是 9。'], ['左邊是 27，和右邊不相等，她解錯了', '2x 是 2 × 4，不是把 2 和 4 接在一起。']])

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)
const nz = (lo, hi) => range(lo, hi).filter(v => v)
// Signed value in running text, signed operand in an expression, "ax" and "ax + b" with the usual shorthand.
const V = v => v < 0 ? `−${-v}` : String(v)
const N = v => v < 0 ? `(−${-v})` : String(v)
const tx = a => a === 1 ? 'x' : a === -1 ? '−x' : `${V(a)}x`
const sg = v => `${v < 0 ? '−' : '+'} ${Math.abs(v)}`
const sgx = v => `${v < 0 ? '−' : '+'} ${Math.abs(v) === 1 ? '' : Math.abs(v)}x`
const lin = (a, b) => b === 0 ? tx(a) : `${tx(a)} ${sg(b)}`
// Signed reduced fraction as text; whole numbers have no denominator.
const frs = (n, d) => { const g = gcd(n, d) || 1, s = (n < 0) !== (d < 0) && n ? '−' : ''; n = Math.abs(n) / g; d = Math.abs(d) / g; return d === 1 ? s + n : `${s}${n}/${d}` }
const NEG = '寫整數。答案是負數時，前面寫 -。'
const EN = (...a) => ({ ...E(...a), neg: true })
// Wrong value that only counts when it is a whole number.
const whole = (v, ...a) => Number.isInteger(v) ? EN(a[0], a[1], v, a[2], a[3]) : null
// Same for word problems, where only a positive count or amount makes sense.
const pos = (v, ...a) => Number.isInteger(v) && v > 0 ? E(a[0], a[1], v, a[2], a[3]) : null

T('s1.d1', 1, 1, false, rng => {
  const kind = rng.int(0, 5), m = rng.int(2, 9), r = rng.int(10, 30), k = rng.int(2, 9), c = rng.pick(range(2, 9).filter(v => v !== k)), plus = kind % 2 === 0
  const P = kind < 2 ? 'x' : `${k}x`, op = plus ? '+' : '−', flip = plus ? '−' : '+'
  const eqn = kind < 4 ? `${P} ${op} ${m} = ${r}` : kind === 4 ? `${k}x = ${c}x + ${r}` : `${k}x = ${r} − ${c}x`
  const term = kind < 4 ? `${op}${m}` : kind === 4 ? `${c}x` : `−${c}x`, side = kind < 4 ? '右' : '左'
  const o = kind < 4 ? [`${P} = ${r} ${flip} ${m}`, `${P} = ${r} ${op} ${m}`, `${P} = −${r} ${flip} ${m}`]
    : kind === 4 ? [`${k}x − ${c}x = ${r}`, `${k}x + ${c}x = ${r}`, `${k}x − ${c}x = −${r}`] : [`${k}x + ${c}x = ${r}`, `${k}x − ${c}x = ${r}`, `${k}x + ${c}x = −${r}`]
  const what = kind < 4 ? m : `${c}x`, both = [`兩邊同時減 ${what}`, `兩邊同時加 ${what}`, kind < 4 ? `兩邊同時乘以 ${what}` : `兩邊同時除以 ${c}`], bi = kind < 4 ? (plus ? 0 : 1) : kind === 4 ? 0 : 1
  return { params: { kind, m, r, k, c }, ...item(`${eqn}。把 ${term} 移到等號的${side}邊，式子變成哪一個？`, [
    S('先用等量公理想', `${both[bi]}，這一項就從原來那一邊消失。`, C(both, bi), undefined, `要讓 ${term} 從原來那一邊消失，兩邊要同時做什麼？`),
    S('寫出移項後的式子', `${both[bi]} 以後，式子是 ${o[0]}。`, C(o, 0))],
  R(1, '移項為什麼要變號？', ['這是等量公理的簡寫', '等號右邊的數都比左邊大', '移項以後式子會變得比較短'], '移項是等量公理的簡寫。原來是加的，兩邊同時減掉它，另一邊就出現減；原來是減的，另一邊就出現加。'),
  ['移項，其實是等號兩邊同時加或減同一個數。', '一項移到等號的另一邊，它的符號要改變。'],
  [E('no_flip', '移項沒有變號', 1, '移項要變號。加的移過去變成減，減的移過去變成加。', 1),
    E('flip_other', '沒有移動的項也變號', 2, '只有移過去的那一項要變號。留在原地的項不用變。', 1)]) }
})
T('s1.d2.a', 1, 2, false, rng => {
  const a = rng.pick(nz(-9, 9).filter(v => Math.abs(v) > 1)), x = rng.pick(nz(-9, 9)), b = rng.pick(nz(-20, 20)), c = a * x + b
  return { params: { a, x, b }, ...item(`用移項法則解 ${lin(a, b)} = ${V(c)}。x 是多少？${NEG}`, [
    S('把常數項移到右邊', `${tx(a)} = ${V(c)} ${sg(-b)} = ${V(c - b)}。`, I(c - b), '常數項移到右邊要變號。', `移項以後，${tx(a)} 等於多少？負數的前面寫 -。`),
    S('兩邊同時除以 x 的係數', `${V(c - b)} ÷ ${N(a)} = ${V(x)}。`, I(x), '兩邊同時除以 x 的係數。同號相除得正，異號相除得負。')],
  R(1, 'x 的係數為什麼不用移項，而是用除的？', ['係數和 x 是相乘', '係數寫在 x 的左邊', '係數比常數項小'], '移項處理的是加上去或減掉的項。係數是乘在 x 上的，要讓 x 單獨留下，兩邊要同時除以係數。'),
  ['先把常數項移到等號右邊。移項要變號。', '再把兩邊同時除以 x 的係數，注意正負號。'],
  [whole((c + b) / a, 'no_flip', '移項沒有變號', '常數項移到右邊要變號。', 0),
    EN('sign', '正負號錯', -x, '除法的符號錯了。同號相除得正，異號相除得負。', 1),
    EN('not_divided', '沒有除以係數', c - b, '這是 x 的幾倍。還要除以 x 的係數。', 1),
    EN('coef_minus', '係數用減的', c - b - a, '係數是乘在 x 上的，要用除的，不是用減的。', 1)]) }
})
// Word problems without brackets. Each returns the prompt, three equations (first is right), the middle step and the wrong values.
const PLAIN = [
  rng => { const a = rng.int(3, 5), g = rng.int(2, 3), n = rng.int(6, g === 2 ? 15 : 12), b = rng.int(Math.max(2, g * n - 20), Math.min(20, g * n - 2)), c = a + g, d = g * n - b
    return { p: `老師把一袋糖果分給社團的同學。每人分 ${a} 顆，會剩下 ${b} 顆；每人分 ${c} 顆，還少 ${d} 顆。社團有幾個同學？寫整數，不用寫單位。`, unit: '個',
      eqs: [`${a}x + ${b} = ${c}x − ${d}`, `${a}x − ${b} = ${c}x + ${d}`, `${a}x + ${b} = ${c}x + ${d}`], eqWhy: `糖果的顆數不變。每人 ${a} 顆有剩，是 ${a}x + ${b}；每人 ${c} 顆不夠，是 ${c}x − ${d}。`,
      mid: [`${b} + ${d} = ${c}x − ${a}x，也就是 ${g}x = ${b + d}。`, b + d, `移項、合併以後，${g}x 等於多少？`], x: n, last: `${b + d} ÷ ${g} = ${n}。`,
      errs: [pos(Math.abs(d - b) / g, 'minus', '剩下和不夠相減', '剩下的和不夠的，移項以後要相加。', 1), E('not_divided', '沒有除以係數', b + d, '這是 x 的幾倍。還要除以 x 的係數。', 2)], eqMsg: ['剩下的要加，不夠的要減。這個式子寫反了。', '「還少」表示糖果不夠，要用減的。'] } },
  rng => { const p = rng.pick([50, 100, 150]), q = rng.pick([50, 100]), x = rng.int(3, 8), A = rng.pick([200, 300, 500]), B = A + (p + q) * x
    return { p: `小安的存錢筒裡有 ${A} 元，每週存進 ${p} 元。小美的存錢筒裡有 ${B} 元，每週拿出 ${q} 元。幾週以後，兩人存錢筒裡的錢一樣多？寫整數，不用寫單位。`, unit: '週',
      eqs: [`${A} + ${p}x = ${B} − ${q}x`, `${A} + ${p}x = ${B} + ${q}x`, `${A} − ${p}x = ${B} + ${q}x`], eqWhy: `x 週後，小安有 ${A} + ${p}x 元，小美有 ${B} − ${q}x 元。`,
      mid: [`${p}x + ${q}x = ${B} − ${A}，也就是 ${p + q}x = ${B - A}。`, B - A, `移項、合併以後，${p + q}x 等於多少？`], x, last: `${B - A} ÷ ${p + q} = ${x}。`,
      errs: [p !== q ? pos((B - A) / Math.abs(p - q), 'coef_minus', 'x 的係數相減', 'x 的項移到另一邊要變號，兩個係數要相加。', 1) : null, E('not_divided', '沒有除以係數', B - A, '這是 x 的幾倍。還要除以 x 的係數。', 2)], eqMsg: ['小美是把錢拿出來，錢會變少，要用減的。', '小安是存進去，要用加的；小美是拿出來，要用減的。'] } },
  rng => { const d = rng.pick([2, 3, 5]), x = rng.int(10, 30), Sm = 3 * x + 3 * d
    return { p: `小安連續三天讀同一本書，每天都比前一天多讀 ${d} 頁，三天一共讀了 ${Sm} 頁。他第一天讀了幾頁？寫整數，不用寫單位。`, unit: '頁',
      eqs: [`x + (x + ${d}) + (x + ${2 * d}) = ${Sm}`, `x + ${d} + ${2 * d} = ${Sm}`, `3x + ${d} = ${Sm}`], eqWhy: `三天各讀 x、x + ${d}、x + ${2 * d} 頁，合起來是 ${Sm} 頁。`,
      mid: [`3x + ${3 * d} = ${Sm}，移項得到 3x = ${Sm - 3 * d}。`, Sm - 3 * d, '合併、移項以後，3x 等於多少？'], x, last: `${Sm - 3 * d} ÷ 3 = ${x}。`,
      errs: [pos((Sm - d) / 3, 'one_extra', '只算一次多讀的', '第二天和第三天多讀的頁數都要算進去。', 1), pos(Sm / 3, 'average', '直接平分', '這是三天的平均。第一天讀得比平均少。', 1), E('not_divided', '沒有除以係數', Sm - 3 * d, '這是 x 的幾倍。還要除以 x 的係數。', 2)], eqMsg: ['每一天讀的頁數裡都有 x。這個式子只有第一天有。', '第三天比第一天多讀的頁數，是每天多讀的兩倍，也要算進去。'] } }]
T('s1.d2.b', 1, 2, true, rng => {
  const i = rng.int(0, 2), t = PLAIN[i](rng)
  return { params: { i, x: t.x, p: t.p }, ...item(t.p, [
    S('設未知數，列出方程式', t.eqWhy, C(t.eqs, 0), undefined, '把要求的數量設成 x。哪一個方程式符合題意？'),
    S('移項，合併同類項', t.mid[0], I(t.mid[1]), 'x 的項放一邊，常數項放另一邊。移項要變號。', t.mid[2]),
    S('兩邊同時除以 x 的係數', t.last, I(t.x, t.unit), '兩邊同時除以 x 的係數。')],
  R(0, '列方程式的時候，等號兩邊要是什麼？', ['同一個數量的兩種算法', '題目裡出現的最大和最小的數', '左邊放 x，右邊放其他全部的數'], '方程式的等號表示兩邊一樣多。先找出題目裡「同一個數量」可以用哪兩種方式表示，再用等號連起來。'),
  ['先決定 x 代表什麼，再找出哪兩個數量相等。', 'x 的項移到一邊，常數項移到另一邊，移項要變號。', '最後兩邊同時除以 x 的係數。解完代回題目檢查。'],
  t.errs) }
})
T('s1.d2.c', 1, 2, false, rng => {
  const a = rng.int(2, 9), c = rng.pick(range(1, 9).filter(v => v !== a)), x0 = rng.pick(nz(-6, 6)), b = rng.pick(nz(-9, 9)), d = (a - c) * x0 + b, L = a * x0 + b
  const cand = [x0, -x0, x0 + 1, x0 - 1].sort((p, q) => p - q), idx = cand.indexOf(x0)
  // Try a wrong candidate first, so the step names do not point at the solution.
  const w = x0 + rng.pick([-1, 1]), Lw = a * w + b, Rw = c * w + d
  const side = (k, v, m, r) => `${k === 1 ? '' : `${k} × `}${N(v)} ${m ? sg(m) + ' ' : ''}= ${V(r)}`
  return { params: { a, c, x0, b }, ...item(`下面哪一個數是方程式 ${lin(a, b)} = ${lin(c, d)} 的解？把數代進去檢查。`, [
    S(`先試 x = ${V(w)}，代進左邊`, `${side(a, w, b, Lw)}。`, I(Lw), '先算乘法，再算加減。注意正負號。', `x = ${V(w)} 時，左邊 ${lin(a, b)} 是多少？負數的前面寫 -。`),
    S(`把 x = ${V(w)} 代進右邊`, `${side(c, w, d, Rw)}。左邊是 ${V(Lw)}，兩邊不相等，所以 x = ${V(w)} 不是解。`, I(Rw), '先算乘法，再算加減。注意正負號。', `x = ${V(w)} 時，右邊 ${lin(c, d)} 是多少？負數的前面寫 -。`),
    S(`再試 x = ${V(x0)}，代進左邊`, `${side(a, x0, b, L)}。`, I(L), '先算乘法，再算加減。注意正負號。', `x = ${V(x0)} 時，左邊 ${lin(a, b)} 是多少？負數的前面寫 -。`),
    S(`把 x = ${V(x0)} 代進右邊`, `${side(c, x0, d, L)}。`, I(L), '先算乘法，再算加減。注意正負號。', `x = ${V(x0)} 時，右邊 ${lin(c, d)} 是多少？負數的前面寫 -。`),
    S('兩邊相等的那個數就是解', `x = ${V(x0)} 時，左邊和右邊都是 ${V(L)}，所以它是這個方程式的解。`, C(cand.map(V), idx))],
  R(4, '怎麼知道一個數是不是方程式的解？', ['代進去，左右兩邊相等', '代進去，左邊算出來是正數', '這個數比式子裡的數都小'], '方程式的解，就是讓等號成立的數。把它代進左邊和右邊，兩邊算出來一樣，它就是解。'),
  ['把每個數分別代進等號的左邊和右邊。', '左邊和右邊算出來相等的，才是解。'],
  cand.map((v, j) => j === idx ? null : E('cand_' + j, v === -x0 ? '正負號相反' : '不是解', j, v === -x0 ? '把這個數代進去，左邊和右邊不相等。注意正負號。' : '把這個數代進左邊和右邊，兩邊算出來不一樣。', 0))) }
})
const LINES = ['第 1 行', '第 2 行', '第 3 行', '三行都沒有錯']
const REDO = ['自己做一次移項，注意每一項的符號，再和第一行比。', '自己把同類項合併一次，再和第二行比。', '自己把兩邊同時除以 x 的係數，再和第三行比。', '三行都自己重做一次，再一行一行比。']
T('s1.d3.a', 1, 3, false, rng => {
  const err = rng.int(0, 3), c = rng.int(1, 6), a = c + rng.int(2, 4), x0 = rng.pick(nz(-6, 6).filter(v => (a - c) * (v - 1) !== v)), b = rng.pick(nz(-9, 9)), d = (a - c) * x0 + b
  const R1 = err === 0 ? d + b : d - b, K2 = err === 1 ? a + c : a - c
  const l1 = `${tx(a)} ${sgx(-c)} = ${V(d)} ${sg(err === 0 ? b : -b)}`, l2 = `${tx(K2)} = ${V(R1)}`, l3 = `x = ${err === 2 ? V(R1 - K2) : frs(R1, K2)}`
  const say = [`第 1 行就錯了：${V(b)} 移到右邊要變號，應該是 ${V(d)} ${sg(-b)}。`, `第 1 行正確。第 2 行錯了：${tx(a)} ${sgx(-c)} 應該是 ${tx(a - c)}。`, `前兩行正確。第 3 行錯了：要除以 ${a - c}，應該是 x = ${V(x0)}。`, `三行都正確。x = ${V(x0)}。`][err]
  return { params: { err, a, c, x0, b }, ...item(`小明解 ${lin(a, b)} = ${lin(c, d)}。第 1 行：${l1}。第 2 行：${l2}。第 3 行：${l3}。哪一行最先出錯？`, [
    S('自己做移項', `x 的項移到左邊，常數項移到右邊：${tx(a)} ${sgx(-c)} = ${V(d)} ${sg(-b)}。右邊是 ${V(d - b)}。`, I(d - b), '移到另一邊的項要變號。', `把常數項移到右邊。右邊 ${V(d)} ${sg(-b)} 是多少？負數的前面寫 -。`),
    S('自己合併 x 的項', `${tx(a)} ${sgx(-c)} = ${tx(a - c)}。`, I(a - c), 'x 的項移到左邊要變號，再把係數相加減。', `左邊 ${tx(a)} ${sgx(-c)} 合併以後，x 的係數是多少？`),
    S('一行一行對照，選出答案', say, C(LINES, err))],
  R(2, '找錯的時候，為什麼要自己先做一次？', ['才能一行一行對照', '第一行一定是對的，不用看', '最後一行的數字最小'], '只看最後的答案，不知道是哪一步錯。自己一步一步做，再一行一行對照，才找得到最先出錯的地方。'),
  ['自己把方程式解一次，每一步寫一行。', '把自己的每一行，和小明的每一行對照。特別注意移項有沒有變號。'],
  [0, 1, 2, 3].filter(j => j !== err).map(j => E('line_' + j, ['以為第 1 行錯', '以為第 2 行錯', '以為第 3 行錯', '以為沒有錯'][j], j, REDO[j], Math.min(j, 2)))) }
})
// Two price plans that cost the same after x uses: A + px = B + qx with q > p and A > B (B may be 0).
const PLANS = [
  { Bs: [300, 500], ps: [600, 700], gap: [100, 200], xs: [2, 4, 5], unit: '個月', p: (A, p, B, q) => `甲健身房的入會費是 ${A} 元，每個月再收 ${p} 元。乙健身房的入會費是 ${B} 元，每個月再收 ${q} 元。設 x 個月後，兩家的總花費一樣。` },
  { Bs: [0], ps: [10, 15], gap: [5, 10], xs: [10, 20, 30], unit: '本', p: (A, p, B, q) => `租書店的會員要先付 ${A} 元的會員費，之後每租一本 ${p} 元。不是會員的人，每租一本 ${q} 元。設租 x 本時，兩種方式的總花費一樣。` },
  { Bs: [40, 50, 60], ps: [10, 15], gap: [5, 10], xs: [4, 6, 8], unit: '公斤', p: (A, p, B, q) => `甲貨運的基本費是 ${A} 元，每公斤再收 ${p} 元。乙貨運的基本費是 ${B} 元，每公斤再收 ${q} 元。設包裹重 x 公斤時，兩家的運費一樣。` }]
T('s1.d3.b', 1, 3, true, rng => {
  const i = rng.int(0, 2), t = PLANS[i], p = rng.pick(t.ps), g = rng.pick(t.gap), q = p + g, x = rng.pick(t.xs), B = rng.pick(t.Bs), A = B + g * x
  const rhs = B ? `${B} + ${q}x` : `${q}x`, moved = B ? `${B} − ${A}` : `−${A}`
  const o = [`列式：${A} + ${p}x = ${rhs}`, `移項：${p}x − ${q}x = ${moved}`, `合併同類項：−${g}x = −${A - B}`, `兩邊同時除以 −${g}：x = ${x}`]
  return { params: { i, p, g, x, B }, ...item(t.p(A, p, B, q) + '把解題的四個步驟排成正確的順序。', [
    S('先看兩種方式各要多少錢', `一種是 ${A} + ${p}x 元，另一種是 ${rhs} 元。兩個一樣多，用等號連起來。`, C([`${A} + ${p}x = ${rhs}`, `${A}x + ${p} = ${B ? `${B}x + ${q}` : q}`, `${A + p}x = ${B + q}x`], 0), undefined, '哪一個方程式符合題意？'),
    S('排出全部順序', `先列式，再移項，然後合併同類項，最後兩邊同時除以 x 的係數。答案是 ${x} ${t.unit}。`, O([o[2], o[0], o[3], o[1]], [1, 3, 0, 2]))],
  R(1, '為什麼要先移項，才合併同類項？', ['同類項要在等號的同一邊，才能合併', '移項以後數字會變小', '係數是負數的時候，沒有辦法直接合併'], 'x 的項分在等號兩邊時，不能直接合併。先用移項把它們移到同一邊，再把係數相加減。'),
  ['先把題目寫成方程式。', 'x 的項移到一邊，常數項移到另一邊，然後才合併。', '最後一步是兩邊同時除以 x 的係數。'],
  [E('merge_first', '還沒移項就合併', [1, 0, 3, 2], '要先把 x 的項移到同一邊，才能合併同類項。', 1),
    E('divide_early', '還沒合併就除', [1, 3, 2, 0], '要先合併同類項，知道 x 的係數是多少，才能除。', 1),
    E('move_first', '還沒列式就移項', [3, 1, 0, 2], '要先有方程式，才能移項。', 0)]) }
})

const p1 = ['x = 3 + 5', 'x = 3 − 5', 'x = −3 + 5', 'x = −3 − 5']
B('s1.b1', 1, 1, false, item('x − 5 = 3。把 −5 移到等號的右邊，式子變成哪一個？', [
  S('先用等量公理想', '兩邊同時加 5，左邊的 −5 就消失了。', C(['兩邊同時加 5', '兩邊同時減 5', '兩邊同時乘以 5'], 0), undefined, '要讓左邊的 −5 消失，兩邊要同時做什麼？'),
  S('寫出移項後的式子', '兩邊同時加 5，得到 x = 3 + 5。', C(p1, 0))],
R(1, '−5 移到右邊，為什麼變成 +5？', ['兩邊同時加 5，右邊就多了 +5', '右邊的數都要是正的', '5 比 3 大'], '左邊的 −5 要消失，兩邊要同時加 5。左邊剩下 x，右邊變成 3 + 5。這就是移項要變號的原因。'),
['移項，其實是等號兩邊同時加或減同一個數。', '移過去的那一項要變號。留在原地的項不變。'],
[E('no_flip', '移項沒有變號', 1, '移項要變號。減的移過去要變成加。', 1),
  E('flip_other', '沒有移動的項也變號', 2, '只有移過去的那一項要變號。留在原地的項不用變。', 1),
  E('flip_wrong', '變錯了項', 3, '移過去的那一項要變號，留在原地的那一項不用變。這個式子剛好相反。', 1)]))
const p2 = ['x + 7 = 2 寫成 x = 2 − 7', '3x = x + 8 寫成 3x − x = 8', '5 − x = 9 寫成 −x = 9 − 5', 'x − 4 = 6 寫成 x = 6 − 4', '2x = 10 寫成 x = 10 − 2', '4x = 6 − x 寫成 4x − x = 6']
B('s1.b2', 1, 2, false, item('下面哪些移項是正確的？選出全部。', [
  S('先檢查 x − 4 = 6', '兩邊同時加 4，得到 x = 6 + 4 = 10。寫成 x = 6 − 4 是錯的。', I(10), undefined, 'x − 4 = 6 的解是多少？'),
  S('每一個都檢查，選出全部', '前三個的移項都有變號。後三個裡，兩個移項沒有變號，一個把係數當成一項移過去。', M(p2, [0, 1, 2]))],
R(1, '2x = 10 寫成 x = 10 − 2，錯在哪裡？', ['2 是係數，要用除的', '2 移到右邊應該變成加', '10 也要跟著變號'], '2x 的 2 是乘在 x 上的係數，不是加上去的一項。要讓 x 單獨留下，兩邊要同時除以 2。'),
['移過去的那一項要變號。', '係數是乘在 x 上的，不能用移項的方式處理。'],
[E('minus_kept', '減的移過去沒有變號', [0, 1, 3], '有一個選到的式子，減的那一項移過去沒有變成加。另外，還有一個正確的沒有選到。', 0),
  E('coef_moved', '把係數當成一項移過去', [0, 1, 4], '有一個選到的式子，把係數當成一項移過去了。係數要用除的。另外，還有一個正確的沒有選到。', 1),
  E('x_kept', 'x 的項移過去沒有變號', [0, 1, 5], '有一個選到的式子，x 的項移過去沒有變號。另外，還有一個正確的沒有選到。', 1)]))
const p3 = ['3x + 4 = 40', '3(x + 4) = 40', '3x − 4 = 40', 'x + 3 + 4 = 40']
B('s1.b3', 1, 2, true, item('爸爸今年 40 歲。爸爸的年齡，比小明年齡的 3 倍還多 4 歲。小明今年幾歲？寫整數，不用寫單位。', [
  S('設小明 x 歲，列出方程式', '小明年齡的 3 倍是 3x，再多 4 歲是 3x + 4。這就是爸爸的年齡：3x + 4 = 40。', C(p3, 0), undefined, '哪一個方程式符合題意？'),
  S('把常數項移到右邊', '3x = 40 − 4 = 36。', I(36), '常數項移到右邊要變號。', '移項以後，3x 等於多少？'),
  S('兩邊同時除以 3', '36 ÷ 3 = 12。驗算：3 × 12 + 4 = 40。', I(12, '歲'), '兩邊同時除以 x 的係數。')],
R(0, '「3 倍還多 4 歲」為什麼不用括號？', ['只有小明的年齡要乘以 3', '4 比 3 大', '題目裡沒有寫括號'], '先算 3 倍，再多 4 歲，所以是 3x + 4。寫成 3(x + 4) 會變成「小明多 4 歲以後的 3 倍」，意思不一樣。'),
['把小明的年齡設成 x，再照題目的話寫出爸爸的年齡。', '常數項移到右邊要變號，再除以 x 的係數。'],
[E('not_divided', '沒有除以係數', 36, '這是小明年齡的三倍。還要除以三。', 2),
  E('swapped', '把爸爸的年齡當成 x', 124, '四十歲是爸爸的年齡。要求的是小明的年齡，把它設成 x。', 0)]))
B('s1.b4', 1, 3, false, item('解 5 − 2x = 3x − 20。x 是多少？' + NEG, [
  S('把 x 的項移到左邊，常數項移到右邊', '−2x − 3x = −20 − 5。右邊是 −25。', I(-25), '移到另一邊的項要變號。', '移項以後，右邊 −20 − 5 是多少？負數的前面寫 -。'),
  S('合併 x 的項', '−2x − 3x = −5x。所以 −5x = −25。', I(-5), 'x 的項移到左邊要變號，再把係數相加減。', '左邊 −2x − 3x 合併以後，x 的係數是多少？負數的前面寫 -。'),
  S('兩邊同時除以 −5', '(−25) ÷ (−5) = 5。驗算：左邊 5 − 10 = −5，右邊 15 − 20 = −5。', I(5), '兩邊同時除以 x 的係數。同號相除得正。')],
R(2, '最後為什麼要代回去驗算？', ['確認左邊和右邊真的相等', '答案一定要是正數', '驗算以後答案會變大'], '移項很容易漏掉變號。把答案代回原來的方程式，左右兩邊相等，才能確定沒有算錯。'),
['x 的項移到一邊，常數項移到另一邊。每一項移過去都要變號。', '合併以後，兩邊同時除以 x 的係數。注意負數除以負數的符號。'],
[EN('sign', '正負號錯', -5, '負數除以負數，結果是正數。', 2),
  E('const_kept', '常數項移項沒有變號', 3, '常數項移到右邊要變號。', 0),
  EN('x_kept', 'x 的項移項沒有變號', -25, 'x 的項移到左邊要變號，再合併。', 1)]))

T('s2.d1', 2, 1, false, rng => {
  const a = rng.int(2, 9), x0 = rng.pick(nz(-9, 9)), b = rng.pick(nz(-9, 9).filter(v => v !== -x0)), c = a * (x0 + b)
  return { params: { a, x0, b }, ...item(`解 ${a}(x ${sg(b)}) = ${V(c)}。x 是多少？${NEG}`, [
    S('用分配律去括號', `${a}(x ${sg(b)}) = ${lin(a, a * b)}。方程式變成 ${lin(a, a * b)} = ${V(c)}。`, I(a * b), '括號外面的數，要乘以括號裡的每一項。', '去括號以後，左邊的常數項是多少？負數的前面寫 -。'),
    S('把常數項移到右邊', `${a}x = ${V(c)} ${sg(-a * b)} = ${V(c - a * b)}。`, I(c - a * b), '常數項移到右邊要變號。', `移項以後，${a}x 等於多少？負數的前面寫 -。`),
    S('兩邊同時除以 x 的係數', `${V(c - a * b)} ÷ ${a} = ${V(x0)}。`, I(x0), '兩邊同時除以 x 的係數。')],
  R(0, '這一題還可以怎麼開始？', ['兩邊先同時除以括號外面的數', '兩邊先同時減去括號外面的數', '先把括號擦掉，再移項'], `括號外面的 ${a} 是乘在整個括號上的。兩邊同時除以 ${a}，得到 x ${sg(b)} = ${V(x0 + b)}，再移項，答案一樣。`),
  ['先用分配律去括號。括號裡的每一項都要乘。', '再把常數項移到右邊，最後除以 x 的係數。'],
  [whole((c - b) / a, 'not_distributed', '括號裡的常數沒有乘', '去括號時，括號裡的每一項都要乘以括號外面的數。', 0),
    EN('no_flip', '移項沒有變號', x0 + 2 * b, '常數項移到右邊要變號。', 1),
    EN('not_divided', '沒有除以係數', c - a * b, '這是 x 的幾倍。還要除以 x 的係數。', 2),
    EN('sign', '正負號錯', -x0, '正負號錯了。把答案代回原來的方程式檢查。', 2)]) }
})
T('s2.d2.a', 2, 2, false, rng => {
  const kind = rng.int(0, 1), a = rng.int(2, 7), c = rng.pick(range(1, 7).filter(v => v !== a && v !== a - 1 && (kind === 0 || v > 1))), x0 = rng.pick(nz(-8, 8)), b = rng.pick(nz(-6, 6)), d = rng.pick(nz(-6, 6)), k = a - c
  if (kind === 0) { const e = k * x0 + a * b
    return { params: { kind, a, c, x0, b }, ...item(`解 ${a}(x ${sg(b)}) = ${lin(c, e)}。x 是多少？${NEG}`, [
      S('用分配律去括號', `${a}(x ${sg(b)}) = ${lin(a, a * b)}。`, I(a * b), '括號外面的數，要乘以括號裡的每一項。', '去括號以後，左邊的常數項是多少？負數的前面寫 -。'),
      S('移項，合併同類項', `${tx(a)} ${sgx(-c)} = ${V(e)} ${sg(-a * b)}，也就是 ${tx(k)} = ${V(e - a * b)}。`, I(e - a * b), 'x 的項移到左邊，常數項移到右邊。移過去的項要變號。', `移項、合併以後，${tx(k)} 等於多少？負數的前面寫 -。`),
      S('兩邊同時除以 x 的係數', `${V(e - a * b)} ÷ ${N(k)} = ${V(x0)}。`, I(x0), '兩邊同時除以 x 的係數。注意正負號。')],
    R(1, '等號兩邊都有 x 的項時，要怎麼做？', ['把它們移到同一邊', '把兩邊的 x 直接劃掉', '把比較小的那一項丟掉'], 'x 的項要在等號的同一邊，才能合併。移過去的那一項要變號。'),
    ['先去括號。括號裡的每一項都要乘。', 'x 的項移到一邊，常數項移到另一邊，移過去的項要變號。', '合併以後，兩邊同時除以 x 的係數。'],
    [whole((e - b) / k, 'not_distributed', '括號裡的常數沒有乘', '去括號時，括號裡的每一項都要乘以括號外面的數。', 0),
      whole((e + a * b) / k, 'no_flip', '常數項移項沒有變號', '常數項移到右邊要變號。', 1),
      whole((e - a * b) / (a + c), 'coef_added', 'x 的項移項沒有變號', 'x 的項移到左邊要變號，兩個係數要相減。', 1),
      EN('sign', '正負號錯', -x0, '正負號錯了。把答案代回原來的方程式檢查。', 2),
      Math.abs(k) > 1 ? EN('not_divided', '沒有除以係數', e - a * b, '這是 x 的幾倍。還要除以 x 的係數。', 2) : null]) } }
  const e = k * x0 + a * b - c * d, cons = a * b - c * d
  return { params: { kind, a, c, x0, b, d }, ...item(`解 ${a}(x ${sg(b)}) − ${c}(x ${sg(d)}) = ${V(e)}。x 是多少？${NEG}`, [
    S('去掉兩個括號，先看常數項', `${a}(x ${sg(b)}) = ${lin(a, a * b)}。−${c}(x ${sg(d)}) = ${lin(-c, -c * d)}。常數項合起來是 ${V(a * b)} ${sg(-c * d)} = ${V(cons)}。`, I(cons), '第二個括號前面是減號，括號裡每一項去括號後都要變號。', '兩個括號都去掉以後，左邊的常數項合起來是多少？負數的前面寫 -。'),
    S('合併 x 的項', `${a}x − ${c}x = ${tx(k)}。方程式變成 ${lin(k, cons)} = ${V(e)}。`, I(k), 'x 的項只和 x 的項合併。', '左邊 x 的項合併以後，係數是多少？負數的前面寫 -。'),
    S('移項，再除以 x 的係數', `${tx(k)} = ${cons ? `${V(e)} ${sg(-cons)} = ` : ''}${V(e - cons)}，所以 x = ${V(x0)}。`, I(x0), '常數項移到右邊要變號，再除以 x 的係數。')],
  R(0, '第二個括號去掉以後，為什麼每一項都要變號？', ['減去一整個括號，就是減去裡面的每一項', '第二個括號比第一個小', '括號裡有 x 的式子都要變號'], `−${c}(x ${sg(d)}) 是 (−${c}) 乘以括號裡的每一項，所以是 ${lin(-c, -c * d)}。`),
  ['先用分配律把兩個括號都去掉。', '第二個括號前面是減號，括號裡每一項去括號後都要變號。', '合併同類項，移項，再除以 x 的係數。'],
  [whole((e - a * b - c * d) / k, 'second_sign', '第二個括號的常數沒有變號', '括號前面是減號，括號裡每一項去括號後都要變號。', 0),
    whole((e + cons) / k, 'no_flip', '常數項移項沒有變號', '常數項移到右邊要變號。', 2),
    EN('sign', '正負號錯', -x0, '正負號錯了。把答案代回原來的方程式檢查。', 2),
    Math.abs(k) > 1 ? EN('not_divided', '沒有除以係數', e - cons, '這是 x 的幾倍。還要除以 x 的係數。', 2) : null]) }
})
// Word problems that need a bracket.
const BRACKET = [
  rng => { const k = rng.int(9, 13), x = rng.int(2, 4), m = 3 * k + 2 * x
    return { p: `今年媽媽 ${m} 歲，小安 ${k} 歲。幾年以後，媽媽的年齡會是小安的 3 倍？寫整數，不用寫單位。`, unit: '年', x,
      eqs: [`${m} + x = 3(${k} + x)`, `${m} + x = 3 × ${k} + x`, `3(${m} + x) = ${k} + x`], eqWhy: `x 年後，媽媽 ${m} + x 歲，小安 ${k} + x 歲。媽媽是小安的 3 倍：${m} + x = 3(${k} + x)。`,
      mid: [`去括號：${m} + x = ${3 * k} + 3x。移項：${m} − ${3 * k} = 3x − x，也就是 2x = ${m - 3 * k}。`, m - 3 * k, '去括號、移項、合併以後，2x 等於多少？'], last: `${m - 3 * k} ÷ 2 = ${x}。驗算：媽媽 ${m + x} 歲，小安 ${k + x} 歲，${k + x} × 3 = ${m + x}。`,
      errs: [E('not_divided', '沒有除以係數', m - 3 * k, '這是 x 的兩倍。還要除以二。', 2), pos((m - 3 * k) / 3, 'x_lost', '右邊的 x 沒有移項', '等號兩邊都有 x 的項，要先移到同一邊再合併。', 1), E('age', '寫成小安那時候的年齡', k + x, '這是小安那時候的年齡。題目問的是幾年以後。', 2)] } },
  rng => { const x = rng.int(5, 30), d = rng.int(2, 10), P = 4 * x + 2 * d
    return { p: `用一條 ${P} 公分的繩子，剛好圍成一個長方形。長比寬多 ${d} 公分。寬是幾公分？寫整數，不用寫單位。`, unit: '公分', x,
      eqs: [`2(x + x + ${d}) = ${P}`, `x + x + ${d} = ${P}`, `2(x + ${d}) = ${P}`], eqWhy: `寬是 x，長是 x + ${d}。周長是長加寬的 2 倍：2(x + x + ${d}) = ${P}。`,
      mid: [`去括號：4x + ${2 * d} = ${P}。移項：4x = ${P} − ${2 * d} = ${P - 2 * d}。`, P - 2 * d, '去括號、移項以後，4x 等於多少？'], last: `${P - 2 * d} ÷ 4 = ${x}。驗算：寬 ${x}，長 ${x + d}，周長 2 × ${2 * x + d} = ${P}。`,
      errs: [pos((P - d) / 2, 'half', '只算一組長和寬', '長方形有兩個長、兩個寬。長加寬以後要乘以二。', 0), E('not_divided', '沒有除以係數', P - 2 * d, '這是 x 的四倍。還要除以四。', 2), E('long', '寫成長', x + d, '這是長。題目問的是寬。', 2)] } },
  rng => { const x = rng.pick([80, 100, 120, 150, 180]), d = rng.pick([50, 70, 100]), a = rng.int(2, 3), b = rng.int(2, 4), Tt = a * (x + d) + b * x
    return { p: `遊樂園的門票，大人的票比小孩的票貴 ${d} 元。買 ${a} 張大人票和 ${b} 張小孩票，一共 ${Tt} 元。小孩的票一張幾元？寫整數，不用寫單位。`, unit: '元', x,
      eqs: [`${a}(x + ${d}) + ${b}x = ${Tt}`, `${a}x + ${d} + ${b}x = ${Tt}`, `${a}(x − ${d}) + ${b}x = ${Tt}`], eqWhy: `小孩票 x 元，大人票 x + ${d} 元。${a} 張大人票和 ${b} 張小孩票：${a}(x + ${d}) + ${b}x = ${Tt}。`,
      mid: [`去括號：${a}x + ${a * d} + ${b}x = ${Tt}。合併、移項：${a + b}x = ${Tt} − ${a * d} = ${Tt - a * d}。`, Tt - a * d, `去括號、合併、移項以後，${a + b}x 等於多少？`], last: `${Tt - a * d} ÷ ${a + b} = ${x}。`,
      errs: [pos((Tt - d) / (a + b), 'one_extra', '只有一張大人票比較貴', '每一張大人票都比較貴。去括號時，貴的部分也要乘以張數。', 1), E('not_divided', '沒有除以係數', Tt - a * d, '這是 x 的幾倍。還要除以 x 的係數。', 2), E('adult', '寫成大人票', x + d, '這是大人票的價錢。題目問的是小孩票。', 2)] } }]
T('s2.d2.b', 2, 2, true, rng => {
  const i = rng.int(0, 2), t = BRACKET[i](rng)
  return { params: { i, x: t.x, p: t.p }, ...item(t.p, [
    S('設未知數，列出方程式', t.eqWhy, C(t.eqs, 0), undefined, '把要求的數量設成 x。哪一個方程式符合題意？'),
    S('去括號，移項，合併', t.mid[0], I(t.mid[1]), '先去括號，括號裡每一項都要乘。再移項，移過去的項要變號。', t.mid[2]),
    S('兩邊同時除以 x 的係數', t.last, I(t.x, t.unit), '兩邊同時除以 x 的係數。')],
  R(0, '列式的時候，什麼地方要加括號？', ['一整組數量要一起乘的地方', '式子裡同時有加號和乘號的地方', '未知數 x 第一次出現的地方'], '括號表示「先把這一組當成一個數量」。這一整組都要乘以同一個數時，才用括號包起來。'),
  ['先決定 x 代表什麼，再用 x 寫出其他的數量。', '一整組數量要一起乘的時候，用括號包起來。', '去括號、移項、合併，再除以 x 的係數。解完代回題目檢查。'],
  t.errs) }
})
const PAIRS = [[2, 3], [2, 5], [3, 4], [3, 5], [2, 7], [4, 5]]
T('s2.d2.c', 2, 2, false, rng => {
  const kind = rng.int(0, 2)
  if (kind === 0) { const m = rng.int(2, 9), q = rng.pick(nz(-6, 6)), b = rng.pick(nz(-9, 9)), c = q + b, x0 = m * q
    return { params: { kind, m, q, b }, ...item(`解 x/${m} ${sg(b)} = ${V(c)}。x 是多少？${NEG}`, [
      S('兩邊同乘以分母', `每一項都乘以 ${m}：x ${sg(m * b)} = ${V(m * c)}。`, I(m * c), '等號右邊也要乘以分母。', `兩邊同乘以 ${m}。等號右邊變成多少？負數的前面寫 -。`),
      S('把常數項移到右邊', `x = ${V(m * c)} ${sg(-m * b)} = ${V(x0)}。`, I(x0), '常數項移到右邊要變號。')],
    R(0, '去分母的時候，沒有分母的項要不要乘？', ['要，等號兩邊的每一項都要乘', '不用，只有分數那一項要乘', '要，但是只有整數的項要乘'], '等量公理說的是「兩邊同時乘以同一個數」。一邊有好幾項時，每一項都要乘，等號才會成立。'),
    ['先去分母：兩邊同乘以分母。每一項都要乘。', '再把常數項移到右邊。移項要變號。'],
    [EN('const_not_multiplied', '常數項沒有乘', m * c - b, '兩邊同乘時，每一項都要乘。沒有分母的項也要乘。', 0),
      EN('no_flip', '移項沒有變號', m * c + m * b, '常數項移到右邊要變號。', 1),
      EN('not_multiplied', '沒有乘回去', q, '這是 x 除以分母的結果。兩邊還要同乘以分母。', 0)]) } }
  if (kind === 1) { const [m, n] = rng.pick(PAIRS), L = m * n, q = rng.pick(nz(-3, 3)), plus = rng.int(0, 1) === 1, k = plus ? n + m : n - m, c = k * q, x0 = L * q
    return { params: { kind, m, n, q, plus }, ...item(`解 x/${m} ${plus ? '+' : '−'} x/${n} = ${V(c)}。x 是多少？${NEG}`, [
      S('兩邊同乘以分母的最小公倍數', `${m} 和 ${n} 的最小公倍數是 ${L}。每一項都乘以 ${L}：${n}x ${plus ? '+' : '−'} ${m}x = ${V(L * c)}。`, I(L * c), '等號右邊也要乘以分母的最小公倍數。', `兩邊同乘以 ${L}。等號右邊變成多少？負數的前面寫 -。`),
      S('合併 x 的項', `${n}x ${plus ? '+' : '−'} ${m}x = ${tx(k)}。`, I(k), '把兩個係數相加減。', '左邊合併以後，x 的係數是多少？'),
      S('兩邊同時除以 x 的係數', `${V(L * c)} ÷ ${k} = ${V(x0)}。`, I(x0), '兩邊同時除以 x 的係數。')],
    R(0, '為什麼乘以分母的最小公倍數？', ['乘了以後，每個分母都能約掉', '最小公倍數是最小的數', '它比兩個分母相加還大'], `${L} 是 ${m} 的倍數，也是 ${n} 的倍數。乘以 ${L} 以後，兩個分數都變成整數係數，式子裡就沒有分母了。`),
    ['先找兩個分母的最小公倍數，兩邊同乘。每一項都要乘。', '合併 x 的項，再除以 x 的係數。'],
    [EN('right_not_multiplied', '等號右邊沒有乘', q, '等號右邊也要乘以分母的最小公倍數。', 0),
      EN('denominators_added', '把分母直接相加減', c * (plus ? m + n : m - n), '分母不能直接相加減。先去分母，或先通分。', 0),
      EN('not_divided', '沒有除以係數', L * c, '這是 x 的幾倍。還要除以 x 的係數。', 2),
      EN('sign', '正負號錯', -x0, '正負號錯了。把答案代回原來的方程式檢查。', 2)]) } }
  const m = rng.int(2, 9), c = rng.pick(nz(-6, 6)), b = rng.pick(nz(-9, 9).filter(v => v !== m * c)), x0 = m * c - b
  return { params: { kind, m, c, b }, ...item(`解 (x ${sg(b)})/${m} = ${V(c)}。x 是多少？${NEG}`, [
    S('兩邊同乘以分母', `左邊乘以 ${m}，分母就約掉，剩下 x ${sg(b)}。右邊是 ${N(c)} × ${m} = ${V(m * c)}。`, I(m * c), '等號右邊也要乘以分母。', `兩邊同乘以 ${m}。等號右邊變成多少？負數的前面寫 -。`),
    S('把常數項移到右邊', `x = ${V(m * c)} ${sg(-b)} = ${V(x0)}。`, I(x0), '常數項移到右邊要變號。')],
  R(0, `左邊乘以 ${m} 以後，為什麼是 x ${sg(b)}，不是 ${m}x ${sg(m * b)}？`, ['乘以分母，剛好把分母約掉', '分子不能乘以任何數', '乘法只對等號右邊有用'], `(x ${sg(b)})/${m} 是整個分子除以 ${m}。再乘以 ${m}，除和乘抵消，剩下原來的分子。`),
  ['先去分母：兩邊同乘以分母。', '左邊的分母約掉以後，剩下分子。再把常數項移到右邊。'],
  [EN('numerator_multiplied', '分子又乘了一次', m * c - m * b, '左邊乘以分母以後，分母就約掉了，分子不用再乘一次。', 0),
    EN('no_flip', '移項沒有變號', m * c + b, '常數項移到右邊要變號。', 1),
    EN('right_not_multiplied', '等號右邊沒有乘', c - b, '等號右邊也要乘以分母。', 0)]) }
})
const one = v => v === 1 ? '' : v
const DEN = [[2, 3], [3, 2], [2, 5], [5, 2], [3, 5], [5, 3], [3, 4], [4, 3], [2, 4], [4, 6], [6, 4], [3, 6], [2, 7]]
T('s2.d3.a', 2, 3, false, rng => {
  const kind = rng.int(0, 1), [m, n] = rng.pick(DEN), L = lcm(m, n), p = L / m, q = L / n, s = rng.pick(nz(-4, 4)), t = kind === 0 ? s : rng.pick(nz(-4, 4).filter(v => v !== s))
  const x0 = rng.pick(nz(-12, 12).filter(v => v !== m * s && v !== n * t)), a = m * s - x0, b = n * t - x0, k = p - q
  if (kind === 0) { const rhs = q * b - p * a
    return { params: { kind, m, n, s, x0 }, ...item(`解 (x ${sg(a)})/${m} = (x ${sg(b)})/${n}。x 是多少？${NEG}`, [
      S('兩邊同乘以分母的最小公倍數', `${m} 和 ${n} 的最小公倍數是 ${L}。兩邊同乘以 ${L}：${p}(x ${sg(a)}) = ${one(q)}(x ${sg(b)})。分子要加括號。`, I(p), '分母的最小公倍數除以左邊的分母，就是左邊括號前面的數。', `兩邊同乘以 ${L}。左邊的括號前面要乘多少？`),
      S('去括號', `${lin(p, p * a)} = ${lin(q, q * b)}。`, I(p * a), '括號外面的數，要乘以括號裡的每一項。', '左邊去括號以後，常數項是多少？負數的前面寫 -。'),
      S('移項，合併同類項', `${tx(p)} ${sgx(-q)} = ${V(q * b)} ${sg(-p * a)}，也就是 ${tx(k)} = ${V(rhs)}。${k === 1 ? `驗算：兩邊都是 ${V(s)}。` : ''}`, I(rhs), 'x 的項移到左邊，常數項移到右邊。移過去的項要變號。', `移項、合併以後，${tx(k)} 等於多少？負數的前面寫 -。`),
      ...(k === 1 ? [] : [S('兩邊同時除以 x 的係數', `${V(rhs)} ÷ ${N(k)} = ${V(x0)}。驗算：兩邊都是 ${V(s)}。`, I(x0), '兩邊同時除以 x 的係數。注意正負號。')])],
    R(0, '去分母以後，分子為什麼要加括號？', ['整個分子都要乘', '分子裡有 x', '括號可以讓式子變短'], `(x ${sg(a)})/${m} 是整個分子除以 ${m}。乘以 ${L} 以後，整個分子要乘以 ${p}，所以用括號包起來。`),
    ['先找分母的最小公倍數，兩邊同乘。', '去分母以後，分子要加括號，再用分配律去括號。', '移項、合併，再除以 x 的係數。'],
    [whole((b - a) / k, 'no_bracket', '分子沒有加括號', '去分母以後，整個分子都要乘。分子要加括號。', 0),
      whole((q * b + p * a) / k, 'no_flip', '常數項移項沒有變號', '常數項移到另一邊要變號。', 2),
      EN('sign', '正負號錯', -x0, '正負號錯了。把答案代回原來的方程式檢查。', 2),
      Math.abs(k) > 1 ? EN('not_divided', '沒有除以係數', rhs, '這是 x 的幾倍。還要除以 x 的係數。', 2) : null]) } }
  const c = s - t, cons = p * a - q * b, rhs = L * c - cons
  return { params: { kind, m, n, s, t, x0 }, ...item(`解 (x ${sg(a)})/${m} − (x ${sg(b)})/${n} = ${V(c)}。x 是多少？${NEG}`, [
    S('兩邊同乘以分母的最小公倍數', `${m} 和 ${n} 的最小公倍數是 ${L}。每一項都乘以 ${L}：${p}(x ${sg(a)}) − ${one(q)}(x ${sg(b)}) = ${V(L * c)}。`, I(L * c), '等號右邊也要乘以分母的最小公倍數。', `兩邊同乘以 ${L}。等號右邊變成多少？負數的前面寫 -。`),
    S('去括號，先看常數項', `${lin(p, p * a)} ${sgx(-q)} ${sg(-q * b)} = ${V(L * c)}。常數項合起來是 ${V(cons)}。`, I(cons), '第二個括號前面是減號，括號裡每一項去括號後都要變號。', '去括號以後，左邊的常數項合起來是多少？負數的前面寫 -。'),
    S('合併、移項', `${lin(k, cons)} = ${V(L * c)}，所以 ${tx(k)} = ${V(rhs)}。${k === 1 ? `驗算：${V(s)} − ${N(t)} = ${V(c)}。` : ''}`, I(rhs), '常數項移到右邊要變號。', `合併、移項以後，${tx(k)} 等於多少？負數的前面寫 -。`),
    ...(k === 1 ? [] : [S('兩邊同時除以 x 的係數', `${V(rhs)} ÷ ${N(k)} = ${V(x0)}。驗算：${V(s)} − ${N(t)} = ${V(c)}。`, I(x0), '兩邊同時除以 x 的係數。注意正負號。')])],
  R(1, '第二個分數去分母以後，最容易錯在哪裡？', ['分數前面是減號，分子的每一項都要變號', '第二個分母比較大，所以要先算', '減號要移到等號的另一邊'], `−(x ${sg(b)})/${n} 乘以 ${L} 以後是 −${one(q)}(x ${sg(b)})。去括號時，x 的項和常數項都要乘以 −${q}。`),
  ['先找分母的最小公倍數，兩邊同乘。每一項都要乘。', '分子要加括號。第二個括號前面是減號，去括號時每一項都要變號。', '合併、移項，再除以 x 的係數。'],
  [whole((L * c - p * a - q * b) / k, 'second_sign', '第二個分子的常數沒有變號', '分數前面是減號，去括號時分子的每一項都要變號。', 1),
    whole((c - cons) / k, 'right_not_multiplied', '等號右邊沒有乘', '等號右邊也要乘以分母的最小公倍數。', 0),
    EN('sign', '正負號錯', -x0, '正負號錯了。把答案代回原來的方程式檢查。', 2),
    Math.abs(k) > 1 ? EN('not_divided', '沒有除以係數', rhs, '這是 x 的幾倍。還要除以 x 的係數。', 2) : null]) }
})
// Word problems with fractions. PART: a whole minus two fractional parts; each story has its own totals.
const PART = [[3, 4], [2, 5], [2, 6], [4, 5], [3, 5], [4, 6]]
const FRACTION = [
  rng => { const [m, n] = rng.pick(PART), L = lcm(m, n), x = L * rng.pick(range(4, 24).filter(v => L * v >= 60 && L * v <= 300)), k = x - x / m - x / n, co = L - L / m - L / n
    return { p: `一本小說，小安第一天讀了全書的 1/${m}，第二天讀了全書的 1/${n}，還剩下 ${k} 頁沒有讀。這本小說一共幾頁？寫整數，不用寫單位。`, unit: '頁', x,
      eqs: [`x − x/${m} − x/${n} = ${k}`, `x/${m} + x/${n} = ${k}`, `x − 1/${m} − 1/${n} = ${k}`], eqWhy: `全書 x 頁。第一天讀 x/${m} 頁，第二天讀 x/${n} 頁。全書減掉讀過的，是剩下的 ${k} 頁。`,
      mid: [`兩邊同乘以 ${L}：${L}x − ${tx(L / m)} − ${tx(L / n)} = ${L * k}，也就是 ${tx(co)} = ${L * k}。`, co, `兩邊同乘以 ${L}、合併以後，x 的係數是多少？`], last: `${L * k} ÷ ${co} = ${x}。驗算：${x} − ${x / m} − ${x / n} = ${k}。`,
      errs: [E('remaining', '寫成剩下的頁數', k, '這是剩下的頁數。題目問的是全書的頁數。', 0), pos(k * L / (L / m + L / n), 'read', '把剩下的當成讀過的', '題目給的是剩下的頁數，不是已經讀過的頁數。', 0), pos(k * m / (m - 1), 'one_day', '只扣第一天', '第二天讀的也要扣掉。', 0), E('not_divided', '沒有除以係數', L * k, '兩邊同乘以後，還要除以 x 的係數。', 2)] } },
  rng => { const [m, n] = rng.pick(PART), L = lcm(m, n), x = L * rng.pick(range(4, 100).filter(v => L * v >= 200 && L * v <= 1200 && L * v % 100 === 0)), k = x - x / m - x / n, co = L - L / m - L / n
    return { p: `小美把這個月零用錢的 1/${m} 拿去買書，1/${n} 拿去買文具，還剩下 ${k} 元。她這個月的零用錢是幾元？寫整數，不用寫單位。`, unit: '元', x,
      eqs: [`x − x/${m} − x/${n} = ${k}`, `x/${m} + x/${n} = ${k}`, `x − 1/${m} − 1/${n} = ${k}`], eqWhy: `零用錢 x 元。買書花 x/${m} 元，買文具花 x/${n} 元。零用錢減掉花掉的，是剩下的 ${k} 元。`,
      mid: [`兩邊同乘以 ${L}：${L}x − ${tx(L / m)} − ${tx(L / n)} = ${L * k}，也就是 ${tx(co)} = ${L * k}。`, co, `兩邊同乘以 ${L}、合併以後，x 的係數是多少？`], last: `${L * k} ÷ ${co} = ${x}。驗算：${x} − ${x / m} − ${x / n} = ${k}。`,
      errs: [E('remaining', '寫成剩下的錢', k, '這是剩下的錢。題目問的是原來的零用錢。', 0), pos(k * L / (L / m + L / n), 'spent', '把剩下的當成花掉的', '題目給的是剩下的錢，不是花掉的錢。', 0), pos(k * m / (m - 1), 'one_item', '只扣買書的錢', '買文具的錢也要扣掉。', 0), E('not_divided', '沒有除以係數', L * k, '兩邊同乘以後，還要除以 x 的係數。', 2)] } },
  rng => { const [v1, v2, ts] = rng.pick([[60, 90, [25, 30, 35, 40, 50]], [50, 75, [30, 40, 50, 60]], [60, 80, [35, 42]]]), t = rng.pick(ts), L = lcm(v1, v2), co = L / v1 + L / v2, x = L * t / co
    return { p: `小明從家裡走到圖書館，去的時候每分鐘走 ${v1} 公尺，回來的時候每分鐘走 ${v2} 公尺，來回一共走了 ${t} 分鐘。家裡到圖書館是幾公尺？寫整數，不用寫單位。`, unit: '公尺', x,
      eqs: [`x/${v1} + x/${v2} = ${t}`, `${v1}x + ${v2}x = ${t}`, `x/${v1 + v2} = ${t}`], eqWhy: `路程 x 公尺。時間 = 路程 ÷ 速度，去的時候 x/${v1} 分鐘，回來 x/${v2} 分鐘，合起來是 ${t} 分鐘。`,
      mid: [`兩邊同乘以 ${L}：${L / v1}x + ${L / v2}x = ${L * t}，也就是 ${co}x = ${L * t}。`, co, `兩邊同乘以 ${L}、合併以後，x 的係數是多少？`], last: `${L * t} ÷ ${co} = ${x}。驗算：${x} ÷ ${v1} = ${x / v1}，${x} ÷ ${v2} = ${x / v2}，${x / v1} + ${x / v2} = ${t}。`,
      errs: [E('speeds_added', '把兩個速度加起來', (v1 + v2) * t, '去和回的速度不同，時間要分開算，不能把兩個速度加起來。', 0), pos((v1 + v2) * t / 4, 'average', '用兩個速度的平均', '去和回花的時間不一樣長，不能用兩個速度的平均來算。', 0), E('round_trip', '寫成來回的路程', 2 * x, '這是來回的路程。題目問的是單程。', 2)] } }]
T('s2.d3.b', 2, 3, true, rng => {
  const i = rng.int(0, 2), t = FRACTION[i](rng)
  return { params: { i, x: t.x, p: t.p }, ...item(t.p, [
    S('設未知數，列出方程式', t.eqWhy, C(t.eqs, 0), undefined, '把要求的數量設成 x。哪一個方程式符合題意？'),
    S('去分母，合併同類項', t.mid[0], I(t.mid[1]), '兩邊同乘以分母的最小公倍數。每一項都要乘。', t.mid[2]),
    S('兩邊同時除以 x 的係數', t.last, I(t.x, t.unit), '兩邊同時除以 x 的係數。')],
  R(1, '有分數的方程式，為什麼先去分母？', ['變成整數係數，比較不容易算錯', '分數不能移項', '有分數的方程式沒有辦法求出解'], '兩邊同乘以分母的最小公倍數，分數就變成整數係數。之後的移項和合併，都只要算整數。'),
  ['先決定 x 代表什麼，再用 x 寫出每一部分。', '方程式裡有分數，先去分母：兩邊同乘以分母的最小公倍數。', '合併以後，除以 x 的係數。解完代回題目檢查。'],
  t.errs) }
})

B('s2.b1', 2, 1, false, item('解 3(x − 2) = 12。x 是多少？寫整數。', [
  S('用分配律去括號', '3(x − 2) = 3x − 6。方程式變成 3x − 6 = 12。', I(-6), '括號外面的數，要乘以括號裡的每一項。', '去括號以後，左邊的常數項是多少？負數的前面寫 -。'),
  S('把常數項移到右邊', '3x = 12 + 6 = 18。', I(18), '常數項移到右邊要變號。', '移項以後，3x 等於多少？'),
  S('兩邊同時除以 3', '18 ÷ 3 = 6。驗算：3 × (6 − 2) = 12。', I(6), '兩邊同時除以 x 的係數。')],
R(1, '−6 移到右邊，為什麼變成 +6？', ['移項要變號', '右邊的數一定是正的', '6 比 12 小'], '兩邊同時加 6，左邊的 −6 消失，右邊多了 +6。這就是移項要變號。'),
['先去括號。括號裡的每一項都要乘。', '常數項移到右邊要變號，再除以 x 的係數。'],
[E('no_flip', '移項沒有變號', 2, '常數項移到右邊要變號。', 1),
  E('not_divided', '沒有除以係數', 18, '這是 x 的三倍。還要除以三。', 2),
  E('forgot_inner', '除完以後忘了括號裡的常數', 4, '兩邊除以三以後，括號裡還有一個常數項要移項。', 1)]))
const f2 = ['常數項 1 沒有乘以 6', 'x/2 乘以 6 應該是 2x', '兩邊應該同乘以 5，不是 6', '他沒有錯']
B('s2.b2', 2, 2, false, item('小明解 x/2 + 1 = x/3。他把兩邊同乘以 6，寫成 3x + 1 = 2x。他錯在哪裡？', [
  S('找分母的最小公倍數', '2 和 3 的最小公倍數是 6。兩邊同乘以 6 是對的。', I(6), undefined, '2 和 3 的最小公倍數是多少？'),
  S('每一項都乘以 6，再對照', 'x/2 × 6 = 3x，1 × 6 = 6，x/3 × 6 = 2x。正確的是 3x + 6 = 2x。小明的 1 沒有乘。', C(f2, 0))],
R(1, '沒有分母的 1，為什麼也要乘以 6？', ['等號兩邊的每一項都要乘', '1 乘以任何數都不變', '等號左邊的數都要乘，右邊不用'], '等量公理是「兩邊同時乘以同一個數」。左邊是 x/2 + 1 整個乘以 6，用分配律，x/2 和 1 都要乘。'),
['兩邊同乘以一個數時，每一項都要乘。', '把每一項分別乘乘看，再和小明的式子對照。'],
[E('half', '以為分數乘錯', 1, '六除以二是三，這一項沒有錯。再看看其他的項。', 1),
  E('multiplier', '以為乘的數不對', 2, '要乘的是兩個分母的最小公倍數，不是兩個分母相加。', 0),
  E('fine', '以為沒有錯', 3, '把每一項分別乘乘看。有一項沒有乘到。', 1)]))
const f3 = ['兩邊同乘以 6：6x − 2x − 120 = 3x', '驗算：120 − 40 − 20 = 60，是 120 的一半', '列式：x − x/3 − 20 = x/2', '移項、合併：x = 120']
B('s2.b3', 2, 2, true, item('一條緞帶長 x 公分。小安用掉全長的 1/3 包禮物，又用掉 20 公分做蝴蝶結，剩下的剛好是全長的一半。把解題的四個步驟排成正確的順序。', [
  S('找分母的最小公倍數', '式子裡的分母是 3 和 2，最小公倍數是 6。', I(6), undefined, '3 和 2 的最小公倍數是多少？'),
  S('排出全部順序', '先列式，再去分母，然後移項、合併求出 x，最後代回去驗算。', O(f3, [2, 0, 3, 1]))],
R(1, '驗算為什麼放在最後？', ['要先有答案，才能代回去檢查', '要寫在最後，分數才不會算錯', '驗算不需要用到 x'], '驗算是把解出來的數代回原來的情境，看看每一個條件是不是都符合。所以要先解出答案。'),
['先把題目寫成方程式。', '方程式裡有分數，先去分母，再移項、合併。', '驗算是最後一步。'],
[E('clear_first', '還沒列式就去分母', [0, 2, 3, 1], '要先有方程式，才能去分母。', 0),
  E('check_early', '還沒解出來就驗算', [2, 0, 1, 3], '要先解出 x，才能代回去驗算。', 1),
  E('solve_first', '還沒去分母就合併', [2, 3, 0, 1], '這一題先去分母，再移項、合併，比較不容易算錯。', 1)]))
B('s2.b4', 2, 3, false, item('解 (2x − 1)/3 − (x + 1)/2 = 1。x 是多少？寫整數。', [
  S('兩邊同乘以 6', '每一項都乘以 6：2(2x − 1) − 3(x + 1) = 6。', I(6), '等號右邊也要乘以分母的最小公倍數。', '兩邊同乘以 6。等號右邊變成多少？'),
  S('去括號，先看常數項', '4x − 2 − 3x − 3 = 6。常數項合起來是 −5。', I(-5), '第二個括號前面是減號，括號裡每一項去括號後都要變號。', '去括號以後，左邊的常數項合起來是多少？負數的前面寫 -。'),
  S('合併、移項', '4x − 3x = x。x − 5 = 6，所以 x = 6 + 5 = 11。驗算：21/3 − 12/2 = 7 − 6 = 1。', I(11), '常數項移到右邊要變號。')],
R(1, '−(x + 1)/2 乘以 6 以後，為什麼是 −3x − 3？', ['減號後面的整個分子都要乘以 3', 'x 和 1 是同類項', '6 除以 2 是 3，所以只有 x 要乘'], '−(x + 1)/2 × 6 = −3(x + 1)。用分配律，x 和 1 都要乘以 −3，所以是 −3x − 3。'),
['先找 3 和 2 的最小公倍數，兩邊同乘。每一項都要乘。', '分子要加括號。第二個括號前面是減號，去括號時每一項都要變號。'],
[E('second_sign', '第二個分子的常數沒有變號', 5, '分數前面是減號，去括號時分子的每一項都要變號。', 1),
  E('right_not_multiplied', '等號右邊沒有乘', 6, '等號右邊也要乘以分母的最小公倍數。', 0),
  E('no_flip', '移項沒有變號', 1, '常數項移到右邊要變號。', 2)]))

X(1, rng => {
  const p = rng.pick([20, 25, 30]), g = rng.pick([5, 10]), q = p + g, x0 = rng.pick([20, 30, 40, 50]), A = g * x0, n = x0 + rng.pick([10, 20]), save = g * n - A
  const cost = item(`第 1 步。甲印刷店印班刊，要先收 ${A} 元的開版費，每本再收 ${p} 元。印 x 本一共要幾元？用 x 寫成式子。`, [
    S('想一想哪一筆錢只收一次', `開版費 ${A} 元只收一次。每本 ${p} 元，x 本是 ${p}x 元。`, C(['開版費', '每本的錢', '兩筆都只收一次'], 0), undefined, '哪一筆錢只收一次，不用乘以本數？'),
    S('寫成式子', `${p}x + ${A}。`, C([`${p}x + ${A}`, `${A}x + ${p}`, `${p + A}x`, `${p}(x + ${A})`], 0))],
  R(1, `${A} 為什麼不用乘以 x？`, ['它不管印幾本都只收一次', '它比每本要付的錢多很多', '它寫在式子的後面'], '每本的錢和本數有關，要乘以 x。開版費不管印幾本都只收一次，所以是固定的常數項。'),
  ['每本的錢要乘以本數。', '只收一次的錢，直接加上去。'],
  [E('swapped', '兩筆錢的位置弄反', 1, '這個式子變成每本都收開版費。開版費只收一次。', 0), E('joined', '兩筆錢先加起來', 2, '這個式子變成每本都收兩筆錢。開版費只收一次。', 0), E('bracket', '多加了括號', 3, '這個式子把開版費加在本數上。開版費是錢，要加在總價上。', 1)])
  const move = item(`第 2 步。乙印刷店不收開版費，每本 ${q} 元。印 x 本時兩家一樣貴：${p}x + ${A} = ${q}x。把 ${p}x 移到右邊、合併以後，右邊 x 的係數是多少？寫整數。`, [
    S('把 x 的項移到右邊', `${A} = ${q}x − ${p}x。${p}x 移到右邊要變號。`, C([`${A} = ${q}x − ${p}x`, `${A} = ${q}x + ${p}x`, `${A} − ${p}x = ${q}`], 0), undefined, `${p}x 移到右邊以後，是哪一個？`),
    S('合併同類項', `${q}x − ${p}x = ${g}x。所以 ${A} = ${g}x。`, I(g), '兩個係數相減。')],
  R(0, `${p}x 移到右邊，為什麼變成減？`, ['兩邊同時減掉它，右邊就多了減', '右邊的係數比較大', 'x 的項都要寫成減的'], `兩邊同時減 ${p}x，左邊剩下 ${A}，右邊變成 ${q}x − ${p}x。這就是移項要變號。`),
  ['移過去的那一項要變號。', '兩個 x 的項在同一邊以後，把係數相加減。'],
  [E('added', '移項沒有變號', q + p, 'x 的項移到右邊要變號，兩個係數要相減。', 0), E('own', '寫成原來的係數', q, '這是移項以前的係數。合併以後會變小。', 1)])
  const solve = item(`第 3 步。移項、合併以後是 ${A} = ${g}x。印幾本的時候，兩家一樣貴？寫整數，不用寫單位。`, [
    S('兩邊同時除以 x 的係數', `${A} ÷ ${g} = ${x0}。`, I(x0), 'x 的係數要用除的。', `${A} ÷ ${g} 是多少？`),
    S('代回去驗算', `甲店：${p} × ${x0} + ${A} = ${p * x0 + A}。乙店：${q} × ${x0} = ${q * x0}。兩家一樣，所以是 ${x0} 本。`, I(x0, '本'), '把答案代進兩家的式子，看看是不是一樣多。')],
  R(1, '怎麼確定這個答案是對的？', ['代進兩家的式子，算出來一樣多', '看答案是不是比開版費小', '代進甲店的式子，算出來是整數'], '方程式的解要讓等號成立。把本數代進兩家的式子，算出來的錢相同，就是對的。'),
  ['x 的係數是乘在 x 上的，要用除的。', '解出來以後，代進兩家的式子檢查。'],
  [E('minus', '係數用減的', A - g, '係數是乘在 x 上的，要用除的，不是用減的。', 0), E('times', '用成乘法', A * g, '要讓 x 單獨留下，兩邊要同時除以係數，不是乘。', 0)])
  const choose = item(`第 4 步。印 ${x0} 本時兩家一樣貴。班上決定印 ${n} 本。這時候，甲店比乙店便宜幾元？寫整數，不用寫單位。`, [
    S('算甲店的錢', `${p} × ${n} + ${A} = ${p * n + A}。`, I(p * n + A), '每本的錢乘以本數，再加上開版費。', `甲店印 ${n} 本要幾元？`),
    S('算乙店的錢', `${q} × ${n} = ${q * n}。`, I(q * n), '乙店沒有開版費。', `乙店印 ${n} 本要幾元？`),
    S('相減', `${q * n} − ${p * n + A} = ${save}。`, I(save, '元'), '用乙店的錢減甲店的錢。')],
  R(2, `超過 ${x0} 本以後，為什麼是甲店比較便宜？`, ['甲店每本比較便宜', '乙店沒有收開版費', '乙店的係數比較小'], `印 ${x0} 本時兩家一樣貴。之後每多印一本，甲店收 ${p} 元，乙店收 ${q} 元，甲店每本少 ${g} 元。`),
  ['兩家的錢各算一次。', '甲店別忘了開版費。再用貴的減便宜的。'],
  [E('no_fee', '甲店沒有加開版費', g * n, '甲店還要加上開版費。', 0), E('jia', '只算甲店', p * n + A, '這是甲店的錢。題目問的是兩家相差多少。', 2), E('yi', '只算乙店', q * n, '這是乙店的錢。題目問的是兩家相差多少。', 2)])
  return { params: { p, g, x0, n }, context: `班上要印班刊。甲印刷店先收 ${A} 元的開版費，每本再收 ${p} 元。乙印刷店不收開版費，每本 ${q} 元。大家想知道找哪一家比較划算。`, items: [[1, cost], [1, move], [1, solve], [1, choose]] }
})
X(2, rng => {
  const [p, x, e] = rng.pick([[200, 12, 2], [150, 10, 4], [100, 12, 4], [300, 8, 2], [250, 12, 2]]), A = rng.pick([3000, 4000, 5000]), G = A + p * x, y = p * x / (x - e)
  const dl = rng.pick([50, 100]), x4 = rng.pick([4, 6, 8, 10]), Bm = A - dl * x4, q = p + dl
  const eq = item(`第 1 步。小安想買一台 ${G} 元的遊戲主機。他現在有 ${A} 元，每週存 ${p} 元。設 x 週以後剛好存夠。哪一個方程式符合題意？`, [
    S('寫出 x 週後的錢', `每週存 ${p} 元，x 週存 ${p}x 元。加上原來的 ${A} 元，是 ${A} + ${p}x 元。`, C([`${A} + ${p}x`, `${A}x + ${p}`, `${A + p}x`], 0), undefined, 'x 週以後，小安一共有幾元？'),
    S('和主機的價錢用等號連起來', `剛好存夠，表示 ${A} + ${p}x = ${G}。`, C([`${A} + ${p}x = ${G}`, `${A}x + ${p} = ${G}`, `${p}x = ${G} + ${A}`, `${A} − ${p}x = ${G}`], 0))],
  R(1, '「剛好存夠」在方程式裡是什麼意思？', ['存的錢和主機的價錢相等', '存的錢比主機的價錢多', '每週存的錢和主機的價錢相等'], '方程式的等號表示兩邊一樣多。剛好存夠，就是「原來的錢加上存進去的錢」等於「主機的價錢」。'),
  ['先寫出 x 週以後他有多少錢。', '剛好存夠，就是這筆錢等於主機的價錢。'],
  [E('swapped', '把原來的錢乘以週數', 1, '每週存的錢才要乘以週數。原來的錢只有一筆。', 0), E('wrong_side', '原來的錢加到另一邊', 2, '原來的錢是他已經有的，要和存進去的錢加在同一邊。', 1), E('minus', '存錢用成減法', 3, '存錢會讓錢變多，要用加的。', 0)])
  const weeks = item(`第 2 步。解 ${A} + ${p}x = ${G}。小安要存幾週？寫整數，不用寫單位。`, [
    S('把常數項移到右邊', `${p}x = ${G} − ${A} = ${G - A}。`, I(G - A), '常數項移到右邊要變號。', `移項以後，${p}x 等於多少？`),
    S('兩邊同時除以 x 的係數', `${G - A} ÷ ${p} = ${x}。驗算：${A} + ${p} × ${x} = ${G}。`, I(x, '週'), '兩邊同時除以 x 的係數。')],
  R(0, `${G} − ${A} 在生活裡代表什麼？`, ['還差多少錢', '主機原來的價錢', '一週存下來的錢'], '主機的價錢減掉已經有的錢，就是還要再存的錢。再除以每週存的錢，就是要存幾週。'),
  ['先把常數項移到右邊。移項要變號。', '再除以 x 的係數。'],
  [pos((G + A) / p, 'no_flip', '移項沒有變號', '常數項移到右邊要變號。', 0), E('not_divided', '沒有除以係數', G - A, '這是還差的錢。還要除以每週存的錢。', 1), pos(G / p, 'ignored', '沒有扣掉原來的錢', '他已經有一筆錢了，要先從價錢裡扣掉。', 0)])
  const faster = item(`第 3 步。照原來的存法要存 ${x} 週。小安想提早 ${e} 週買到，所以每週要多存一點。設每週存 y 元，方程式是 ${A} + ${x - e}y = ${G}。y 是多少？寫整數，不用寫單位。`, [
    S('把常數項移到右邊', `${x - e}y = ${G} − ${A} = ${G - A}。`, I(G - A), '常數項移到右邊要變號。', `移項以後，${x - e}y 等於多少？`),
    S('兩邊同時除以 y 的係數', `${G - A} ÷ ${x - e} = ${y}。驗算：${A} + ${x - e} × ${y} = ${G}。`, I(y, '元'), '兩邊同時除以 y 的係數。')],
  R(1, `y 的係數為什麼是 ${x - e}？`, [`提早 ${e} 週，只存 ${x - e} 週`, `每週多存 ${e} 元`, '係數要比原來的大'], `原來要存 ${x} 週。提早 ${e} 週，就只存 ${x} − ${e} = ${x - e} 週。每週存 y 元，一共存 ${x - e}y 元。`),
  ['未知數換成 y，解法一樣。', '先移項，再除以 y 的係數。'],
  [E('old', '寫成原來每週存的錢', p, '這是原來每週存的錢。提早買，每週要存得比較多。', 1), E('not_divided', '沒有除以係數', G - A, '這是還差的錢。還要除以存的週數。', 1), pos((G - A) / e, 'by_gap', '除以提早的週數', '要除以存錢的週數，不是提早的週數。', 1)])
  const meet = item(`第 4 步。小美現在有 ${Bm} 元，每週存 ${q} 元。小安照原來的存法，現在有 ${A} 元，每週存 ${p} 元。幾週以後，兩人的錢一樣多？寫整數，不用寫單位。`, [
    S('列出方程式', `x 週後，小安有 ${A} + ${p}x 元，小美有 ${Bm} + ${q}x 元。兩個相等。`, C([`${A} + ${p}x = ${Bm} + ${q}x`, `${A} + ${q}x = ${Bm} + ${p}x`, `${A}x + ${p} = ${Bm}x + ${q}`], 0), undefined, '哪一個方程式符合題意？'),
    S('移項，合併同類項', `${A} − ${Bm} = ${q}x − ${p}x，也就是 ${A - Bm} = ${dl}x。`, I(A - Bm), 'x 的項放一邊，常數項放另一邊。移過去的項要變號。', `移項、合併以後，${dl}x 等於多少？`),
    S('兩邊同時除以 x 的係數', `${A - Bm} ÷ ${dl} = ${x4}。驗算：兩人都有 ${A + p * x4} 元。`, I(x4, '週'), '兩邊同時除以 x 的係數。')],
  R(1, '把 x 的項移到右邊，有什麼好處？', ['x 的係數會是正的，比較好算', 'x 的項一定要寫在右邊', '右邊的數比較大'], `${q}x − ${p}x 是正的。移到左邊也可以，只是係數會變成負的，要多注意符號。答案相同。`),
  ['兩人的錢各用 x 寫出來，再用等號連起來。', 'x 的項放一邊，常數項放另一邊，移過去的項要變號。'],
  [pos((A + Bm) / dl, 'const_added', '常數項移項沒有變號', '常數項移到另一邊要變號，要相減。', 1), pos((A - Bm) / (p + q), 'coef_added', 'x 的項移項沒有變號', 'x 的項移到另一邊要變號，兩個係數要相減。', 1), E('not_divided', '沒有除以係數', A - Bm, '這是 x 的幾倍。還要除以 x 的係數。', 2)])
  return { params: { p, x, e, A, dl, x4 }, context: `小安想存錢買一台 ${G} 元的遊戲主機。他現在有 ${A} 元，每週存 ${p} 元。`, items: [[1, eq], [1, weeks], [1, faster], [1, meet]] }
})
X(3, rng => {
  const n = rng.pick([24, 26, 28, 30, 32]), x = rng.pick([80, 120, 160, 200]), b = rng.pick([60, 70, 90]), Tt = n * (x + b), [u, v] = x % 4 === 0 && rng.int(0, 1) ? [4, 5] : [2, 3], y = x * v / u
  const d = rng.pick([2, 4, 6]), g = (n - d) / 2, w = rng.pick([25, 30, 35, 40]), c = rng.pick([120, 150, 180]), Sm = g * w + c
  const ticket = item(`第 1 步。全班 ${n} 人去科學館。每人要付 x 元的團體票和 ${b} 元的車費，全班一共付了 ${Tt} 元。解 ${n}(x + ${b}) = ${Tt}。團體票一張幾元？寫整數，不用寫單位。`, [
    S('兩邊先同時除以括號外面的數', `${Tt} ÷ ${n} = ${x + b}。所以 x + ${b} = ${x + b}。`, I(x + b), '括號外面的數是乘在整個括號上的，兩邊可以先同時除以它。', `兩邊同時除以 ${n}。x + ${b} 等於多少？`),
    S('把常數項移到右邊', `x = ${x + b} − ${b} = ${x}。`, I(x, '元'), '常數項移到右邊要變號。')],
  R(0, `x + ${b} 代表什麼？`, ['一個人要付的錢', '全班的車費', '全班的團體票'], `每個人付團體票 x 元和車費 ${b} 元，一個人是 x + ${b} 元。全班 ${n} 人，所以是 ${n}(x + ${b})。`),
  ['可以先去括號，也可以兩邊先同時除以括號外面的數。', '再把常數項移到右邊。移項要變號。'],
  [E('per_person', '寫成一個人付的錢', x + b, '這是一個人付的全部的錢。還要扣掉車費。', 1), pos((Tt - b) / n, 'not_distributed', '只扣一份車費', '每個人都要付車費。去括號時，車費也要乘以人數。', 0), E('no_flip', '移項沒有變號', x + 2 * b, '常數項移到右邊要變號。', 1)])
  const full = item(`第 2 步。團體票一張 ${x} 元，是原價的 ${u}/${v}。設原價是 y 元，方程式是 ${u}y/${v} = ${x}。原價是幾元？寫整數，不用寫單位。`, [
    S('兩邊同乘以分母', `${u}y = ${x} × ${v} = ${x * v}。`, I(x * v), '等號右邊也要乘以分母。', `兩邊同乘以 ${v}。等號右邊變成多少？`),
    S('兩邊同時除以 y 的係數', `${x * v} ÷ ${u} = ${y}。驗算：${y} 的 ${u}/${v} 是 ${x}。`, I(y, '元'), '兩邊同時除以 y 的係數。')],
  R(1, '原價為什麼比團體票貴？', ['團體票只是原價的一部分', '原價要乘以分母', '方程式的解都比較大'], `團體票是原價的 ${u}/${v}，比原價少。所以原價一定比 ${x} 元多。算出來如果比較少，就是哪裡算錯了。`),
  ['先去分母：兩邊同乘以分母。', '再除以 y 的係數。答案應該比團體票貴。'],
  [pos(x * u / v, 'reversed', '乘除弄反', '這個數比團體票還便宜。原價應該比較貴。', 1), E('not_divided', '沒有除以係數', x * v, '這是原價的幾倍。還要除以 y 的係數。', 1)])
  const group = item(`第 3 步。全班 ${n} 人分成兩組參觀，第一組比第二組多 ${d} 人。設第二組有 x 人，方程式是 x + (x + ${d}) = ${n}。第二組有幾人？寫整數，不用寫單位。`, [
    S('合併同類項，移項', `2x + ${d} = ${n}，所以 2x = ${n} − ${d} = ${n - d}。`, I(n - d), '常數項移到右邊要變號。', '合併、移項以後，2x 等於多少？'),
    S('兩邊同時除以 2', `${n - d} ÷ 2 = ${g}。驗算：${g} + ${g + d} = ${n}。`, I(g, '人'), '兩邊同時除以 x 的係數。')],
  R(1, '答案如果不是整數，代表什麼？', ['人數要是整數，一定有地方錯了', '代表第二組的人數比第一組少了很多', '代表題目有兩個答案'], '應用問題的答案要合理。人數一定是正整數；算出小數或負數，就要回頭檢查列式和計算。'),
  ['先把左邊的同類項合併。', '常數項移到右邊要變號，再除以 x 的係數。'],
  [E('first', '寫成第一組', g + d, '這是第一組的人數。題目問的是第二組。', 1), pos(n / 2, 'half', '直接平分', '兩組的人數不一樣多，不能直接平分。', 0)])
  const badge = item(`第 4 步。第二組有 ${g} 人。他們每人買一個徽章，又合買一張 ${c} 元的海報，一共付了 ${Sm} 元。一個徽章幾元？寫整數，不用寫單位。`, [
    S('設一個徽章 x 元，列出方程式', `${g} 個徽章是 ${g}x 元，加上海報 ${c} 元：${g}x + ${c} = ${Sm}。`, C([`${g}x + ${c} = ${Sm}`, `${g}(x + ${c}) = ${Sm}`, `${g}x − ${c} = ${Sm}`], 0), undefined, '哪一個方程式符合題意？'),
    S('把常數項移到右邊', `${g}x = ${Sm} − ${c} = ${Sm - c}。`, I(Sm - c), '常數項移到右邊要變號。', `移項以後，${g}x 等於多少？`),
    S('兩邊同時除以 x 的係數', `${Sm - c} ÷ ${g} = ${w}。驗算：${g} × ${w} + ${c} = ${Sm}。`, I(w, '元'), '兩邊同時除以 x 的係數。')],
  R(0, '海報的錢為什麼不放進括號？', ['海報只買一張', '海報比徽章貴很多', '海報寫在題目的後面'], `徽章每人一個，要乘以人數。海報是大家合買一張，只算一次，所以直接加上 ${c}。`),
  ['每人都買的要乘以人數，合買的只算一次。', '常數項移到右邊要變號，再除以 x 的係數。'],
  [pos(Sm / g, 'ignored', '沒有扣掉海報', '要先扣掉海報的錢，剩下的才是徽章的錢。', 1), E('not_divided', '沒有除以係數', Sm - c, '這是全部徽章的錢。還要除以人數。', 2), pos((Sm + c) / g, 'no_flip', '移項沒有變號', '常數項移到右邊要變號。', 1)])
  return { params: { n, x, b, u, d, w, c }, context: `全班 ${n} 人到科學館校外教學。大家要算團體票的價錢，參觀時分成兩組，最後到紀念品店買東西。`, items: [[2, ticket], [2, full], [1, group], [1, badge]] }
})
export const unit = U
// reviewed false positives of dev/lint_content.mjs
const lintOk = { 'maths7.m2': { M3: '檢查器把 x 當成單位，才把「原來的錢 + 每週的錢 × x」和「兩數相加再乘 x」算成等值；x = 2 時兩個式子的值不同' } }
for (const x of [...unit.templates, ...unit.bank, ...unit.mix_sets, ...unit.concept]) if (lintOk[x.id]) x.lint_ok = lintOk[x.id]
