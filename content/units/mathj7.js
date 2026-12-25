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
init('mathj7', 7, '二元一次聯立方程式', '認識有兩個未知數的方程式和它的解，把生活情境列成聯立方程式，再用代入消去法和加減消去法解出來。', ['二元一次方程式的解與列式', '用代入消去法和加減消去法解聯立方程式'], ['A-7-4', 'A-7-5'], [
  { up: '要判斷一組數是不是聯立方程式的解，或從情境列出兩個式子。', down: '先做把一組數代進一個式子檢查的題目。' },
  { up: '要先把式子乘以一個數才能消去，或要從生活情境自己列式。', down: '先做第一式已經寫成 y = … 的題目。' }])

K('二元一次方程式和它的解', ['有兩個未知數，而且未知數都是一次的方程式，叫做二元一次方程式，例如 x + y = 10。', '把一組 x、y 的值代進去，等號成立，這一組就是它的解。', 'x = 3、y = 7 是一組解，x = 4、y = 6 也是。一個二元一次方程式有很多組解。'],
  ['下面哪一組是 x + 2y = 10 的解？', 'x = 4、y = 3 代進去：4 + 2 × 3 = 10，等號成立。',
    'x = 4、y = 3', ['x = 3、y = 4', '3 + 2 × 4 = 11，不是 10。x 和 y 的值不能對調。'], ['x = 5、y = 5', '5 + 2 × 5 = 15，不是 10。y 要先乘以 2。']])
K('聯立方程式的解', ['把兩個二元一次方程式放在一起，叫做二元一次聯立方程式。', '同時讓兩個式子都成立的那一組 x、y，才是聯立方程式的解。', '例如 x + y = 10 和 x − y = 2：x = 6、y = 4 代進去，兩個式子都成立。'],
  ['第一式 x + y = 7，第二式 x − y = 1。哪一組是這個聯立方程式的解？', 'x = 4、y = 3：4 + 3 = 7，4 − 3 = 1，兩個式子都成立。',
    'x = 4、y = 3', ['x = 5、y = 2', '5 + 2 = 7，第一式成立。可是 5 − 2 = 3，第二式不成立。'], ['x = 3、y = 2', '3 − 2 = 1，第二式成立。可是 3 + 2 = 5，第一式不成立。']])
K('代入消去法', ['其中一個式子是「y = …」或「x = …」時，把它代進另一個式子。', '這樣只剩一個未知數，變成一元一次方程式。', '解出一個未知數以後，再代回去求另一個。代進去的式子有兩項時，要加括號。'],
  ['第一式 y = x + 1，第二式 2x + y = 10。把第一式代進第二式，是哪一個？', '第二式的 y 換成 x + 1，要加括號：2x + (x + 1) = 10。',
    '2x + (x + 1) = 10', ['2x + x = 10', 'y 是 x + 1，後面的 1 也要代進去。'], ['2(x + 1) + y = 10', '要換掉的是 y，不是 x。']],
  { steps: ['第一式 y = 2x，第二式 x + y = 12：把第二式的 y 換成 2x。', 'x + 2x = 12，也就是 3x = 12，所以 x = 4。', '代回第一式：y = 2 × 4 = 8。'] })
K('加減消去法', ['兩個式子裡，同一個未知數的係數相同時，兩式相減可以消掉它。', '係數剛好相反時，兩式相加可以消掉它。', '係數不同時，先把式子的每一項同乘以一個數，讓係數變成相同。'],
  ['第一式 3x + y = 11，第二式 x + y = 5。要消掉 y，兩個式子要怎麼做？', '兩個式子的 y 係數都是 1。兩式相減：3x − x = 11 − 5，y 就消掉了。',
    '兩式相減', ['兩式相加', '相加以後是 4x + 2y = 16，y 還在。'], ['兩式相乘', '消去法是把兩個式子相加或相減。']],
  { steps: ['第一式 x + y = 10，第二式 x − y = 2：兩式相加，y 就消掉了。', '2x = 12，所以 x = 6。', '代回第一式：6 + y = 10，所以 y = 4。'] })
K('用聯立方程式解生活問題', ['題目有兩個不知道的數量時，把它們設成 x 和 y。', '找出兩個數量關係，各列一個方程式。', '解出來以後，把答案代回兩個式子驗算，再看答案合不合理。'],
  ['大人票買了 x 張，小孩票買了 y 張，一共買了 5 張。哪一個方程式表示這句話？', '兩種票的張數合起來是 5 張，所以是 x + y = 5。',
    'x + y = 5', ['x − y = 5', '「一共」是合起來，要用加的。'], ['5x + 5y = 5', '題目沒有說每種票各有 5 張。張數合起來是 5。']])

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)
const nz = (lo, hi) => range(lo, hi).filter(v => v)
// Signed value in running text, signed operand, one term "ax", "ax + by" and "ax + b" with the usual shorthand.
const V = v => v < 0 ? `−${-v}` : String(v)
const N = v => v < 0 ? `(−${-v})` : String(v)
const t1 = (a, v = 'x') => a === 1 ? v : a === -1 ? `−${v}` : `${V(a)}${v}`
const more = (a, v) => `${a < 0 ? '−' : '+'} ${Math.abs(a) === 1 ? '' : Math.abs(a)}${v}`
const e2 = (a, b) => a === 0 ? t1(b, 'y') : b === 0 ? t1(a) : `${t1(a)} ${more(b, 'y')}`
const sg = v => `${v < 0 ? '−' : '+'} ${Math.abs(v)}`
const lin = (a, b, v = 'x') => b === 0 ? t1(a, v) : `${t1(a, v)} ${sg(b)}`
// "p + q = r" or "p − q = r" for the right-hand sides; a zero q is not written out.
const pm = (p, add, q) => q === 0 ? V(p) : `${V(p)} ${add ? '+' : '−'} ${N(q)} = ${V(add ? p + q : p - q)}`
const P2 = (x, y) => `x = ${V(x)}、y = ${V(y)}`
const NEG = '寫整數。答案是負數時，前面寫 -。'
const EN = (...a) => ({ ...E(...a), neg: true })
const whole = (v, ...a) => Number.isInteger(v) ? EN(a[0], a[1], v, a[2], a[3]) : null
const pos = (v, ...a) => Number.isInteger(v) && v > 0 ? E(a[0], a[1], v, a[2], a[3]) : null

T('s1.d1', 1, 1, false, rng => {
  const a = rng.int(1, 5), b = rng.pick(range(1, 5).filter(v => v !== a)), x0 = rng.int(1, 8), y0 = rng.pick(range(1, 8).filter(v => v !== x0)), c = a * x0 + b * y0
  const o = [P2(x0, y0), P2(y0, x0), P2(x0 + 1, y0), P2(x0, y0 + 1)], cw = a * y0 + b * x0
  // Try the swapped pair first, so the step names do not point at the solution.
  return { params: { a, b, x0, y0 }, ...item(`下面哪一組 x、y 的值，是 ${e2(a, b)} = ${c} 的解？`, [
    S(`先試 ${o[1]}，代進等號的左邊`, `${a === 1 ? '' : a + ' × '}${y0} + ${b === 1 ? '' : b + ' × '}${x0} = ${cw}。和右邊的 ${c} 不相等，所以這一組不是解。`, I(cw), 'x 的值代進 x，y 的值代進 y。先算乘法，再相加。', `${o[1]} 時，左邊 ${e2(a, b)} 是多少？`),
    S(`再試 ${o[0]}，代進等號的左邊`, `${a === 1 ? '' : a + ' × '}${x0} + ${b === 1 ? '' : b + ' × '}${y0} = ${c}。`, I(c), 'x 的值代進 x，y 的值代進 y。先算乘法，再相加。', `${o[0]} 時，左邊 ${e2(a, b)} 是多少？`),
    S('左邊和右邊相等的就是解', `${o[0]} 時，左邊算出來是 ${c}，和右邊相等，所以它是一組解。`, C(o, 0))],
  R(2, '怎麼知道一組數是不是方程式的解？', ['x 和 y 代進去，等號成立', 'x 和 y 加起來等於右邊的數', 'x 的值比 y 的值大'], '解就是讓等號成立的數。把 x、y 的值分別代進去，左邊算出來和右邊一樣，這一組就是解。'),
  ['把每一組的 x、y 分別代進等號的左邊。', '左邊算出來和右邊相等的那一組，才是解。'],
  [E('swapped', 'x、y 的值對調', 1, '這一組把 x 和 y 的值對調了。x 的值要代進 x，y 的值要代進 y。', 0),
    E('x_off', 'x 的值不對', 2, '把這一組代進左邊，算出來比右邊大。', 1),
    E('y_off', 'y 的值不對', 3, '把這一組代進左邊，算出來和右邊不相等。', 1)]) }
})
T('s1.d2.a', 1, 2, false, rng => {
  const kind = rng.int(0, 2), b = rng.int(2, 6), a = kind === 1 ? b + rng.int(0, 3) : rng.int(2, 6), y0 = rng.int(1, 9), x0 = kind === 1 ? y0 + rng.int(1, 4) : rng.int(1, 9)
  // kind 0: ax + by = c, find y. kind 1: ax − by = c, find y. kind 2: ax + by = c, find x.
  const c = kind === 1 ? a * x0 - b * y0 : a * x0 + b * y0, [gv, gk, g0, fv, fk, f0] = kind === 2 ? ['y', b, y0, 'x', a, x0] : ['x', a, x0, 'y', b, y0]
  const known = gk * g0, rest = fk * f0, line = kind === 1 ? `${known} − ${fk}${fv} = ${c}` : kind === 2 ? `${fk}${fv} + ${known} = ${c}` : `${known} + ${fk}${fv} = ${c}`
  return { params: { kind, a, b, x0, y0 }, ...item(`${e2(a, kind === 1 ? -b : b)} = ${c}。${gv} = ${g0} 時，${fv} 是多少？寫整數。`, [
    S(`把 ${gv} 的值代進去`, `${gk} × ${g0} = ${known}。方程式變成 ${line}。`, I(known), '數字和未知數中間省略的是乘號。', `${gv} = ${g0} 時，${gk}${gv} 是多少？`),
    S('移項', kind === 1 ? `${fk}${fv} = ${known} − ${c} = ${rest}。` : `${fk}${fv} = ${c} − ${known} = ${rest}。`, I(rest), '把已經算出來的數移到等號的另一邊。移項要變號。', `移項以後，${fk}${fv} 等於多少？`),
    S('兩邊同時除以係數', `${rest} ÷ ${fk} = ${f0}。`, I(f0), `兩邊同時除以 ${fv} 的係數。`)],
  R(0, `知道 ${gv} 的值以後，為什麼就能求出 ${fv}？`, ['代進去以後，只剩一個未知數', `${gv} 和 ${fv} 一定相等`, '方程式只有一組解'], `把 ${gv} 的值代進去，方程式裡只剩 ${fv}，就是一元一次方程式，可以解出來。`),
  ['先把已經知道的值代進去，算出那一項。', '剩下一個未知數，用移項解出來。'],
  [E('not_divided', '沒有除以係數', rest, '這是未知數的幾倍。還要除以它的係數。', 2),
    pos((c + known) / fk, 'no_flip', '移項沒有變號', '把算出來的數移到另一邊時要變號。', 1),
    kind === 1 ? null : pos((c - g0) / fk, 'not_multiplied', '代進去沒有乘以係數', '代進去的值要乘以它前面的係數。', 0),
    E('given', '寫成題目給的值', g0, '這是題目給的值。題目問的是另一個未知數。', 2)]) }
})
// One sentence -> one equation in x and y. Each story has its own numbers; msg explains the three wrong equations.
const ONE_EQ = [
  rng => { const x0 = rng.int(3, 12), y0 = rng.int(2, 8), F = 2 * x0 + 4 * y0
    return { p: `農場裡有雞 x 隻、兔子 y 隻。牠們的腳一共有 ${F} 隻。`, ask: 'x 隻雞一共有幾隻腳？', first: ['2x 隻', 'x + 2 隻', '4x 隻'], w1: '一隻雞有 2 隻腳，x 隻雞有 2x 隻腳。',
      eqs: [`2x + 4y = ${F}`, `4x + 2y = ${F}`, `x + y = ${F}`, `2(x + y) = ${F}`], why: `雞的腳 2x 隻，兔子的腳 4y 隻，合起來 ${F} 隻：2x + 4y = ${F}。`,
      msg: ['雞是兩隻腳，兔子是四隻腳。這個式子把係數寫反了。', '這個式子是把隻數加起來。題目說的是腳的數目。', '這個式子把兔子也當成兩隻腳。'] } },
  rng => { const p = rng.pick([250, 300, 350]), q = rng.pick([150, 180, 200]), x0 = rng.int(1, 4), y0 = rng.int(1, 5), Tt = p * x0 + q * y0
    return { p: `遊樂園的大人票一張 ${p} 元，小孩票一張 ${q} 元。買了 x 張大人票和 y 張小孩票，一共 ${Tt} 元。`, ask: 'x 張大人票一共幾元？', first: [`${p}x 元`, `x + ${p} 元`, `${q}x 元`], w1: `一張 ${p} 元，x 張是 ${p}x 元。`,
      eqs: [`${p}x + ${q}y = ${Tt}`, `${q}x + ${p}y = ${Tt}`, `x + y = ${Tt}`, `${p + q}(x + y) = ${Tt}`], why: `大人票 ${p}x 元，小孩票 ${q}y 元，合起來 ${Tt} 元。`,
      msg: ['x 是大人票的張數，要乘以大人票的價錢。這個式子把兩個價錢寫反了。', '這個式子是把張數加起來。題目說的是錢。', '這個式子表示每買一張都要付兩種票的錢。兩種票要分開算。'] } },
  rng => { const x0 = rng.int(2, 15), y0 = rng.int(1, 8), Tt = 10 * x0 + 50 * y0
    return { p: `存錢筒裡有 x 個 10 元硬幣和 y 個 50 元硬幣，合起來是 ${Tt} 元。`, ask: 'x 個 10 元硬幣是幾元？', first: ['10x 元', 'x + 10 元', '50x 元'], w1: '一個 10 元，x 個是 10x 元。',
      eqs: [`10x + 50y = ${Tt}`, `50x + 10y = ${Tt}`, `x + y = ${Tt}`, `60(x + y) = ${Tt}`], why: `10 元硬幣是 10x 元，50 元硬幣是 50y 元，合起來 ${Tt} 元。`,
      msg: ['x 是十元硬幣的個數，要乘以十。這個式子把兩種面額寫反了。', '這個式子是把個數加起來。題目說的是錢。', '這個式子表示每一個硬幣都是六十元。兩種硬幣要分開算。'] } },
  rng => { const d = rng.int(2, 6)
    return { p: `哥哥今年 x 歲，弟弟今年 y 歲。哥哥比弟弟大 ${d} 歲。`, ask: 'x 和 y，哪一個比較大？', first: ['x 比較大', 'y 比較大', '一樣大'], w1: '哥哥的年齡比較大，所以 x 比 y 大。',
      eqs: [`x − y = ${d}`, `y − x = ${d}`, `x + y = ${d}`, `x = ${d}y`], why: `哥哥的年齡減弟弟的年齡，是 ${d} 歲：x − y = ${d}。`,
      msg: ['哥哥比較大。要用哥哥的年齡減弟弟的年齡。', '「大幾歲」是相差，要用減的。', '「大幾歲」是相差多少，不是幾倍。'] } },
  rng => { const k = rng.int(2, 4)
    return { p: `長方形花圃的長是 x 公尺，寬是 y 公尺。長是寬的 ${k} 倍。`, ask: 'x 和 y，哪一個比較大？', first: ['x 比較大', 'y 比較大', '一樣大'], w1: '長是寬的好幾倍，所以 x 比 y 大。',
      eqs: [`x = ${k}y`, `y = ${k}x`, `x = y + ${k}`, `x + y = ${k}`], why: `寬 y 公尺的 ${k} 倍是 ${k}y 公尺，這就是長：x = ${k}y。`,
      msg: ['這個式子表示寬是長的好幾倍。題目說的是長比較大。', '「幾倍」要用乘的，不是加上去。', '題目說的是倍數的關係，不是長和寬合起來的長度。'] } }]
T('s1.d2.b', 1, 2, true, rng => {
  const i = rng.int(0, 4), t = ONE_EQ[i](rng)
  return { params: { i, p: t.p }, ...item(t.p + '哪一個方程式表示這句話？', [
    S('先想其中一個數量', t.w1, C(t.first, 0), undefined, t.ask),
    S('寫成方程式', t.why, C(t.eqs, 0))],
  R(1, '這個方程式為什麼有兩個未知數？', ['有兩個數量都還不知道，各用一個符號代表', '有兩個數字出現在題目裡', '等號有左邊和右邊'], '題目裡有兩個還不知道的數量，各用一個符號代表。一句話只能列出一個式子，所以它有很多組解。'),
  ['先看 x 和 y 各代表什麼。', '再照題目的話，把兩個數量的關係寫成等式。'],
  [1, 2, 3].map(j => E('wrong_' + j, '式子和題意不符', j, t.msg[j - 1], j === 1 ? 0 : 1))) }
})
T('s1.d2.c', 1, 2, false, rng => {
  const b = rng.int(2, 5), top = rng.int(2, 6), r = rng.int(1, b), c = b * top + r
  return { params: { b, top, r }, ...item(`x、y 都是正整數。x + ${b}y = ${c} 一共有幾組解？寫整數。`, [
    S('從 y = 1 開始', `y = 1 時，x = ${c} − ${b} = ${c - b}。`, I(c - b), '把 y 的值代進去，再移項。', 'y = 1 時，x 是多少？'),
    S('找 y 最大可以是多少', `y = ${top} 時，x = ${c - b * top}，還是正整數。y = ${top + 1} 時，x = ${V(c - b * (top + 1))}，不是正整數。`, I(top), 'y 越大，x 越小。x 不能是零，也不能是負數。', 'x 要是正整數。y 最大可以是多少？'),
    S('數一數', `y 可以是 1 到 ${top}，每一個 y 都配一個 x，一共 ${top} 組。`, I(top), '每一個可以的 y，都配一個 x。')],
  R(2, '沒有「正整數」這個條件時，會有幾組解？', ['有無限多組', '還是一樣多組', '只剩下一組解'], 'y 可以是任何數，每一個 y 都能算出一個 x，所以有無限多組解。加上「正整數」的條件，解才變成有限的幾組。'),
  ['從最小的正整數開始，一個一個試。', '注意頭和尾：兩個未知數都不能是零或負數。'],
  [E('with_zero', '多算一組', top + 1, '多算了一組。兩個未知數都要是正整數，不能是零。', 1),
    E('one_less', '少算一組', top - 1, '少算了一組。從最小的正整數開始，一個一個檢查。', 1),
    E('first_x', '寫成第一組的 x', c - b, '這是第一組解裡 x 的值。題目問的是一共有幾組。', 2)]) }
})
T('s1.d3.a', 1, 3, false, rng => {
  const kind = rng.int(0, 1), x0 = rng.int(3, 9), y0 = rng.int(2, x0 - 1), a = rng.int(1, 3), b = rng.int(2, 3)
  const eq1 = kind === 0 ? `x + y = ${x0 + y0}` : `x − y = ${x0 - y0}`, c1 = kind === 0 ? x0 + y0 : x0 - y0
  const eq2 = kind === 0 ? `${e2(a, -1)} = ${a * x0 - y0}` : `${e2(1, b)} = ${x0 + b * y0}`, c2 = kind === 0 ? a * x0 - y0 : x0 + b * y0
  const o = kind === 0 ? [P2(x0, y0), P2(x0 + 1, y0 - 1), P2(x0 + 1, y0 + a), P2(x0 + 2, y0 - 1)] : [P2(x0, y0), P2(x0 + 1, y0 + 1), P2(x0 + b, y0 - 1), P2(x0 + 1, y0)]
  // o[1] satisfies the first equation only; it is tried first so the step names do not point at the solution.
  const v2 = kind === 0 ? a * (x0 + 1) - (y0 - 1) : x0 + 1 + b * (y0 + 1)
  return { params: { kind, x0, y0, a, b }, ...item(`聯立方程式的第一式是 ${eq1}，第二式是 ${eq2}。下面哪一組是這個聯立方程式的解？`, [
    S(`先試 ${o[1]}，代進第二式`, (kind === 0 ? `${a === 1 ? '' : a + ' × '}${x0 + 1} − ${y0 - 1} = ${v2}` : `${x0 + 1} + ${b} × ${y0 + 1} = ${v2}`) + `，不等於 ${c2}。這一組讓第一式成立，可是第二式不成立，所以不是解。`, I(v2), '先算乘法，再算加減。', `${o[1]} 時，第二式的左邊是多少？`),
    S(`再試 ${o[0]}，代進第一式`, kind === 0 ? `${x0} + ${y0} = ${c1}，第一式成立。` : `${x0} − ${y0} = ${c1}，第一式成立。`, I(c1), 'x 的值代進 x，y 的值代進 y。', `${o[0]} 時，第一式的左邊是多少？`),
    S('再代進第二式', kind === 0 ? `${a === 1 ? '' : a + ' × '}${x0} − ${y0} = ${c2}，第二式也成立。` : `${x0} + ${b} × ${y0} = ${c2}，第二式也成立。`, I(c2), '先算乘法，再算加減。', `${o[0]} 時，第二式的左邊是多少？`),
    S('兩個式子都成立的才是解', `${o[0]} 讓兩個式子都成立，所以它是聯立方程式的解。`, C(o, 0))],
  R(3, '只讓其中一個式子成立的一組數，算不算解？', ['不算，兩個式子要同時成立', '算，只要有一個式子成立就可以', '不算，這一組數不是正整數'], '聯立方程式的解，要同時是兩個式子的解。只符合一個式子，就不是聯立方程式的解。'),
  ['把每一組的 x、y 分別代進兩個式子。', '兩個式子的等號都成立，才是聯立方程式的解。'],
  [E('only_first', '只讓第一式成立', 1, '這一組只讓第一式成立。代進第二式，左邊和右邊不相等。', 0),
    E('only_second', '只讓第二式成立', 2, '這一組只讓第二式成立。代進第一式，左邊和右邊不相等。', 1),
    E('neither', '兩個式子都不成立', 3, '這一組代進兩個式子，都不成立。', 1)]) }
})
// Two conditions -> a pair of equations. msg explains the three wrong pairs.
const TWO_EQ = [
  rng => { const x0 = rng.int(4, 15), y0 = rng.int(3, 10), H = x0 + y0, F = 2 * x0 + 4 * y0
    return { p: `農場裡有雞 x 隻、兔子 y 隻，一共 ${H} 隻。牠們的腳一共有 ${F} 隻。`, ask: '「一共幾隻」是哪一個式子？', first: [`x + y = ${H}`, `2x + 4y = ${H}`, `x − y = ${H}`], w1: `雞和兔子的隻數合起來是 ${H}：x + y = ${H}。`,
      eqs: [`x + y = ${H}，2x + 4y = ${F}`, `x + y = ${H}，4x + 2y = ${F}`, `x + y = ${F}，2x + 4y = ${H}`, `x − y = ${H}，2x + 4y = ${F}`], why: `隻數：x + y = ${H}。腳：雞 2x 隻，兔子 4y 隻，2x + 4y = ${F}。`,
      msg: ['雞是兩隻腳，兔子是四隻腳。第二個式子把係數寫反了。', '兩個式子右邊的數放反了。隻數的式子要等於隻數，腳的式子要等於腳的數目。', '「一共」是合起來，第一個式子要用加的。'] } },
  rng => { const p = rng.pick([250, 300, 350]), q = rng.pick([150, 180, 200]), x0 = rng.int(1, 5), y0 = rng.int(1, 6), Nn = x0 + y0, Tt = p * x0 + q * y0
    return { p: `遊樂園的大人票一張 ${p} 元，小孩票一張 ${q} 元。一家人買了 x 張大人票和 y 張小孩票，一共 ${Nn} 張，付了 ${Tt} 元。`, ask: '「一共幾張」是哪一個式子？', first: [`x + y = ${Nn}`, `${p}x + ${q}y = ${Nn}`, `x − y = ${Nn}`], w1: `兩種票的張數合起來是 ${Nn}：x + y = ${Nn}。`,
      eqs: [`x + y = ${Nn}，${p}x + ${q}y = ${Tt}`, `x + y = ${Nn}，${q}x + ${p}y = ${Tt}`, `x + y = ${Tt}，${p}x + ${q}y = ${Nn}`, `x − y = ${Nn}，${p}x + ${q}y = ${Tt}`], why: `張數：x + y = ${Nn}。錢：大人票 ${p}x 元，小孩票 ${q}y 元，${p}x + ${q}y = ${Tt}。`,
      msg: ['x 是大人票的張數，要乘以大人票的價錢。第二個式子把兩個價錢寫反了。', '兩個式子右邊的數放反了。張數的式子要等於張數，錢的式子要等於錢。', '「一共」是合起來，第一個式子要用加的。'] } },
  rng => { const Nn = rng.pick([10, 20]), y0 = rng.int(1, Nn / 2), x0 = Nn - y0, Sc = 5 * x0 - 2 * y0
    return { p: `數學競賽一共有 ${Nn} 題，每一題都要作答。答對一題得 5 分，答錯一題倒扣 2 分。小安答對 x 題、答錯 y 題，得到 ${Sc} 分。`, ask: '「一共幾題」是哪一個式子？', first: [`x + y = ${Nn}`, `5x − 2y = ${Nn}`, `x − y = ${Nn}`], w1: `答對和答錯的題數合起來是 ${Nn}：x + y = ${Nn}。`,
      eqs: [`x + y = ${Nn}，5x − 2y = ${Sc}`, `x + y = ${Nn}，5x + 2y = ${Sc}`, `x + y = ${Sc}，5x − 2y = ${Nn}`, `x − y = ${Nn}，5x − 2y = ${Sc}`], why: `題數：x + y = ${Nn}。分數：答對得 5x 分，答錯扣 2y 分，5x − 2y = ${Sc}。`,
      msg: ['答錯是倒扣，分數會變少，第二個式子要用減的。', '兩個式子右邊的數放反了。題數的式子要等於題數，分數的式子要等於分數。', '每一題都要作答，題數是合起來，第一個式子要用加的。'] } },
  rng => { const k = rng.int(3, 4), y0 = k === 3 ? rng.int(11, 14) : rng.int(9, 12), Sm = (k + 1) * y0
    return { p: `爸爸今年 x 歲，小安今年 y 歲。兩個人的年齡合起來是 ${Sm} 歲，爸爸的年齡是小安的 ${k} 倍。`, ask: '「年齡合起來」是哪一個式子？', first: [`x + y = ${Sm}`, `x − y = ${Sm}`, `x = ${Sm}y`], w1: `兩個人的年齡合起來是 ${Sm}：x + y = ${Sm}。`,
      eqs: [`x + y = ${Sm}，x = ${k}y`, `x + y = ${Sm}，y = ${k}x`, `x − y = ${Sm}，x = ${k}y`, `x + y = ${Sm}，x = y + ${k}`], why: `年齡的和：x + y = ${Sm}。爸爸是小安的 ${k} 倍：x = ${k}y。`,
      msg: ['第二個式子表示小安的年齡是爸爸的好幾倍。爸爸的年齡才比較大。', '「合起來」是相加，第一個式子要用加的。', '「幾倍」要用乘的，不是加上去。'] } }]
T('s1.d3.b', 1, 3, true, rng => {
  const i = rng.int(0, 3), t = TWO_EQ[i](rng)
  return { params: { i, p: t.p }, ...item(t.p + '哪一組聯立方程式符合題意？', [
    S('先列第一個關係', t.w1, C(t.first, 0), undefined, t.ask),
    S('再列第二個關係，寫成聯立方程式', t.why, C(t.eqs, 0))],
  R(1, '有兩個未知數時，為什麼要列兩個式子？', ['兩個式子才能確定答案', '未知數的個數要和題目的字數一樣', '兩個式子比一個式子好算'], '一個二元一次方程式有很多組解。再加上第二個條件，同時符合兩個式子的，通常只剩一組。'),
  ['題目有兩句話，各說了一個數量關係。', '每一個關係各列一個式子。注意等號右邊要放對的數。'],
  [1, 2, 3].map(j => E('wrong_' + j, '式子和題意不符', j, t.msg[j - 1], j === 1 ? 1 : j === 2 ? 1 : 0))) }
})

const g1 = ['x = 2、y = 6', 'x = 6、y = 2', 'x = 3、y = 4', 'x = 4、y = 3']
B('s1.b1', 1, 1, false, item('下面哪一組是 3x + y = 12 的解？', [
  S('先試 x = 6、y = 2，代進左邊', '3 × 6 + 2 = 20，和右邊的 12 不相等，所以這一組不是解。', I(20), undefined, 'x = 6、y = 2 時，左邊 3x + y 是多少？'),
  S('再試 x = 2、y = 6，代進左邊', '3 × 2 + 6 = 12。', I(12), undefined, 'x = 2、y = 6 時，左邊 3x + y 是多少？'),
  S('左邊和右邊相等的就是解', 'x = 2、y = 6 時，左邊是 12，和右邊相等，所以它是一組解。', C(g1, 0))],
R(2, 'x = 6、y = 2 為什麼不是解？', ['代進去是 20，不等於右邊', 'x 的值不可以比 y 的值大', '一個方程式只有一組解'], '3 × 6 + 2 = 20，和右邊的 12 不相等。x 和 y 的值對調以後，左邊算出來就不一樣了。'),
['把每一組的 x、y 分別代進等號的左邊。', 'x 的值要乘以 x 的係數。'],
[E('swapped', 'x、y 的值對調', 1, '這一組把 x 和 y 的值對調了。代進去，左邊比右邊大。', 0),
  E('sum', '只看乘積', 2, '把這一組代進左邊，算出來比右邊多一。', 1),
  E('product', '沒有乘以係數', 3, '把這一組代進左邊，x 的值要先乘以三。算出來比右邊大。', 1)]))
const g2 = ['x = 1、y = 4', 'x = 3、y = 3', 'x = 5、y = 2', 'x = 2、y = 3', 'x = 4、y = 3', 'x = 6、y = 1']
B('s1.b2', 1, 2, false, item('下面哪些是 x + 2y = 9 的解？選出全部。', [
  S('先檢查 x = 2、y = 3', '2 + 2 × 3 = 8，不是 9，所以它不是解。', I(8), undefined, 'x = 2、y = 3 時，左邊 x + 2y 是多少？'),
  S('每一組都代進去，選出全部', 'x = 1、y = 4 是 9；x = 3、y = 3 是 9；x = 5、y = 2 是 9。其他三組算出來是 8、10、8。', M(g2, [0, 1, 2]))],
R(1, '一個二元一次方程式，為什麼可以有好幾組解？', ['x 換一個值，y 也跟著換一個值', '方程式裡有兩個數字，每個數字一組解', 'x 和 y 可以對調'], 'x 每換一個值，都可以算出一個 y 讓等號成立。所以一個二元一次方程式有很多組解。'),
['把每一組的 x、y 分別代進等號的左邊。', 'y 的值要先乘以二，再和 x 相加。'],
[E('one_low', '選到算出來少一的', [0, 1, 3], '有一組選到的，代進去比右邊少一。另外，還有一組解沒有選到。', 0),
  E('one_high', '選到算出來多一的', [0, 1, 4], '有一組選到的，代進去比右邊多一。另外，還有一組解沒有選到。', 1),
  E('other_low', '選到算出來少一的', [0, 2, 5], '有一組選到的，代進去比右邊少一。另外，還有一組解沒有選到。', 1)]))
const g3 = ['x + y = 30，x − y = 4', 'x + y = 30，y − x = 4', 'x + y = 4，x − y = 30', 'x + y = 30，x = 4y']
B('s1.b3', 1, 2, true, item('班上有 30 個學生，男生 x 人，女生 y 人。男生比女生多 4 人。哪一組聯立方程式符合題意？', [
  S('先列人數合起來的式子', '男生和女生合起來是 30 人：x + y = 30。', C(['x + y = 30', 'x − y = 30', 'xy = 30'], 0), undefined, '「班上有 30 個學生」是哪一個式子？'),
  S('再列男生比女生多的式子', '男生比女生多 4 人：x − y = 4。', C(g3, 0))],
R(1, '「男生比女生多 4 人」為什麼是 x − y = 4？', ['男生的人數減女生的人數是 4', '男生的人數剛好是女生的 4 倍', 'x 寫在 y 的前面'], '多幾人，就是相差幾人。男生比較多，所以用男生的人數減女生的人數。'),
['題目有兩句話，各列一個式子。', '「比誰多」是相差，要用比較多的減比較少的。'],
[E('reversed', '減的順序反了', 1, '男生比較多。要用男生的人數減女生的人數。', 1),
  E('swapped', '右邊的數放反了', 2, '兩個式子右邊的數放反了。合起來的式子要等於全班的人數。', 0),
  E('times', '把相差當成倍數', 3, '「多幾人」是相差，不是幾倍。', 1)]))
const g4 = ['x = 5、y = 3', 'x = 6、y = 2', 'x = 4、y = 1', 'x = 3、y = 5']
B('s1.b4', 1, 3, false, item('聯立方程式的第一式是 x + y = 8，第二式是 2x − y = 7。下面哪一組是這個聯立方程式的解？', [
  S('先試 x = 6、y = 2，代進第二式', '2 × 6 − 2 = 10，不等於 7。這一組讓第一式成立，可是第二式不成立，所以不是解。', I(10), undefined, 'x = 6、y = 2 時，第二式的左邊是多少？'),
  S('再試 x = 5、y = 3，代進第一式', '5 + 3 = 8，第一式成立。', I(8), undefined, 'x = 5、y = 3 時，第一式的左邊是多少？'),
  S('再代進第二式', '2 × 5 − 3 = 7，第二式也成立。', I(7), undefined, 'x = 5、y = 3 時，第二式的左邊是多少？'),
  S('兩個式子都成立的才是解', 'x = 5、y = 3 讓兩個式子都成立。', C(g4, 0))],
R(3, 'x = 6、y = 2 為什麼不是聯立方程式的解？', ['它只讓第一式成立', '6 比 5 大', '它讓兩個式子都不成立'], '6 + 2 = 8，第一式成立。可是 2 × 6 − 2 = 10，第二式不成立。兩個式子要同時成立才是解。'),
['把每一組的 x、y 分別代進兩個式子。', '兩個式子的等號都成立，才是聯立方程式的解。'],
[E('only_first', '只讓第一式成立', 1, '這一組只讓第一式成立。代進第二式，左邊和右邊不相等。', 0),
  E('only_second', '只讓第二式成立', 2, '這一組只讓第二式成立。代進第一式，左邊和右邊不相等。', 1),
  E('swapped', 'x、y 的值對調', 3, '這一組把 x 和 y 的值對調了。代進第二式，左邊和右邊不相等。', 2)]))

T('s2.d1', 2, 1, false, rng => {
  const kind = rng.int(0, 2), k = rng.int(2, 5), d = rng.int(1, 6), a = rng.int(2, 4), x0 = rng.int(2, 9), askY = rng.int(0, 1) === 1
  const y0 = kind === 1 ? x0 + d : k * x0, first = kind === 1 ? `y = x + ${d}` : `y = ${k}x`, ca = kind === 2 ? a : 1, s = ca * x0 + y0
  const second = `${e2(ca, 1)} = ${s}`, put = kind === 1 ? `${t1(ca)} + (x + ${d}) = ${s}` : `${t1(ca)} + ${k}x = ${s}`, co = kind === 1 ? ca + 1 : ca + k
  const bad = kind === 1 ? [`${t1(ca)} + x = ${s}`, `${t1(ca)} + ${d} = ${s}`] : [`${t1(ca)} + ${k} = ${s}`, `${k}x + y = ${s}`]
  const solve = kind === 1 ? `${co}x + ${d} = ${s}，${co}x = ${s - d}，x = ${x0}。` : `${co}x = ${s}，x = ${x0}。`
  return { params: { kind, k, d, a, x0, askY }, ...item(`用代入消去法解聯立方程式。第一式：${first}。第二式：${second}。${askY ? 'y' : 'x'} 是多少？寫整數。`, [
    S('把第一式代進第二式', `第二式的 y 換成第一式的右邊：${put}。`, C([put, ...bad], 0), undefined, '把第二式的 y 換掉以後，是哪一個式子？'),
    S('解出 x', solve, I(x0), '合併 x 的項，再除以 x 的係數。', '代入以後只剩 x。x 是多少？'),
    ...(askY ? [S('代回第一式求 y', kind === 1 ? `y = ${x0} + ${d} = ${y0}。` : `y = ${k} × ${x0} = ${y0}。`, I(y0), '把 x 的值代回第一式。')] : [])],
  R(0, '代入以後，為什麼就可以解了？', ['式子裡只剩一個未知數', '兩個式子變成一樣了', '代入以後 y 變成 0'], '把 y 換成只有 x 的式子，第二式就只剩 x 一個未知數，變成一元一次方程式。'),
  ['第一式告訴我們 y 等於什麼。把它代進第二式。', '代入以後只剩一個未知數，解出來。', '題目問的是哪一個未知數？需要的話再代回第一式。'],
  askY ? [E('x_value', '寫成 x 的值', x0, '這是 x 的值。還要代回第一式求 y。', 1), kind === 2 ? E('coef_lost', '代回去沒有乘以係數', s - x0, '代回第二式時，x 的值要乘以它前面的係數。代回第一式比較快。', 2) : null, E('sum', '寫成第二式右邊的數', s, '這是第二式右邊的數。題目問的是 y。', 2)]
    : [E('y_value', '寫成 y 的值', y0, '這是 y 的值。題目問的是 x。', 1), kind === 1 ? pos(s / co, 'half_sub', '代入不完整', '第一式右邊的每一項都要代進去，再合併。', 0) : pos((s - k) / ca, 'number_only', '只代入數字', 'y 要換成 x 的幾倍，不是只換成那個數字。', 0), E('sum', '寫成第二式右邊的數', s, '這是第二式右邊的數。還要除以 x 的係數。', 1)]) }
})
T('s2.d2.a', 2, 2, false, rng => {
  const kind = rng.int(0, 2), x0 = rng.int(1, 9), y0 = rng.int(1, 9), b = rng.int(1, 5), d = rng.int(1, 4), a = kind === 1 ? d + rng.int(1, 3) : rng.int(1, 5), e = rng.int(1, 4), b2 = kind === 2 ? e + rng.int(1, 3) : b
  // kind 0: add to remove y. kind 1: subtract to remove y. kind 2: subtract to remove x.
  const E1 = [a, b2], E2 = kind === 0 ? [d, -b] : kind === 1 ? [d, b] : [a, e], c1 = E1[0] * x0 + E1[1] * y0, c2 = E2[0] * x0 + E2[1] * y0
  const gone = kind === 2 ? 'x' : 'y', kept = kind === 2 ? 'y' : 'x', kv = kind === 2 ? y0 : x0, ov = kind === 2 ? x0 : y0, add = kind === 0
  const co = kind === 0 ? a + d : kind === 1 ? a - d : b2 - e, rhs = add ? c1 + c2 : c1 - c2, askKept = rng.int(0, 2) === 0, ops = ['兩式相加', '兩式相減', '兩式相乘']
  const back = kind === 2 ? `${t1(a)} + ${b2 * y0} = ${c1}，所以 x = ${x0}。` : `${a * x0} ${more(b2, 'y')} = ${c1}，所以 y = ${y0}。`
  return { params: { kind, x0, y0, a, b, d, e, askKept }, ...item(`用加減消去法解聯立方程式。第一式：${e2(...E1)} = ${V(c1)}。第二式：${e2(...E2)} = ${V(c2)}。${askKept ? kept : gone} 是多少？寫整數。`, [
    S(`決定怎麼消掉 ${gone}`, add ? `兩個式子的 ${gone} 係數剛好相反，兩式相加就消掉了。` : `兩個式子的 ${gone} 係數相同，兩式相減就消掉了。`, C(ops, add ? 0 : 1), undefined, `要消掉 ${gone}，兩個式子要相加還是相減？`),
    S(add ? '兩式相加' : '第一式減第二式', `左邊剩下 ${t1(co, kept)}，右邊是 ${pm(c1, add, c2)}。`, I(rhs), '等號右邊的數也要跟著相加或相減。', `兩式${add ? '相加' : '相減'}以後，等號右邊是多少？`),
    S(`解出 ${kept}`, `${t1(co, kept)} = ${rhs}，所以 ${kept} = ${kv}。`, I(kv), `兩邊同時除以 ${kept} 的係數。`, `${kept} 是多少？`),
    ...(askKept ? [] : [S(`代回第一式求 ${gone}`, back, I(ov), '把已經解出來的值代回第一式，再移項。')])],
  R(0, `${add ? '相加' : '相減'}以後，${gone} 為什麼會不見？`, add ? ['兩項剛好抵消', '相加以後數字都會變大', `${gone} 的值是 0`] : ['兩項剛好抵消', '相減以後數字都會變小', `${gone} 的值是 0`], `兩個式子裡 ${gone} 的項${add ? '一正一負、大小相同，相加' : '完全一樣，相減'}以後剛好抵消，只剩下 ${kept}。`),
  ['先看哪一個未知數的係數相同或相反。', '係數相同用相減，係數相反用相加。等號兩邊都要做。', '解出一個未知數以後，代回原來的式子求另一個。'],
  askKept ? [E('other', '寫成另一個未知數', ov, `這是 ${gone} 的值。題目問的是 ${kept}。`, 2), E('not_divided', '沒有除以係數', rhs, '這是未知數的幾倍。還要除以它的係數。', 2), pos((add ? c1 - c2 : c1 + c2) / co, 'right_wrong', '右邊加減弄反', '等號左邊相加，右邊也要相加；左邊相減，右邊也要相減。', 1)]
    : [E('other', '寫成另一個未知數', kv, `這是 ${kept} 的值。還要代回第一式求 ${gone}。`, 2), E('not_divided', '沒有除以係數', rhs, '這是消去以後右邊的數。還要解出未知數，再代回去。', 2), E('right', '寫成第一式右邊的數', c1, '這是第一式右邊的數。代回去以後還要移項。', 3)]) }
})
// Word problems solved with a system. Each returns the system, the elimination step and the two values.
const SOLVE = [
  rng => { const x0 = rng.int(4, 15), y0 = rng.int(3, 10), H = x0 + y0, F = 2 * x0 + 4 * y0, askY = rng.int(0, 1) === 1
    return { p: `農場裡有雞和兔子一共 ${H} 隻，腳一共有 ${F} 隻。設雞 x 隻、兔子 y 隻。${askY ? '兔子' : '雞'}有幾隻？寫整數，不用寫單位。`, unit: '隻', askY, x0, y0, set: '雞 x 隻、兔子 y 隻',
      eqs: [`x + y = ${H}，2x + 4y = ${F}`, `x + y = ${H}，4x + 2y = ${F}`, `x + y = ${F}，2x + 4y = ${H}`], eqWhy: `隻數：x + y = ${H}。腳：2x + 4y = ${F}。`,
      mid: [`第一式的每一項乘以 2：2x + 2y = ${2 * H}。第二式減它：2y = ${F} − ${2 * H} = ${F - 2 * H}。`, F - 2 * H, '把第一式的每一項乘以 2，再用第二式減它。2y 等於多少？'], first: ['y', y0, `${F - 2 * H} ÷ 2 = ${y0}。`], back: `x = ${H} − ${y0} = ${x0}。`,
      errs: v => [E('other', '寫成另一種動物', v ? x0 : y0, '這是另一種動物的隻數。再看一次題目問的是哪一種。', 2), E('not_divided', '沒有除以係數', F - 2 * H, '這是兔子隻數的兩倍。還要除以二。', 1), pos(F / 4, 'all_rabbits', '全部當成兔子', '不是每一隻都有四隻腳。雞只有兩隻腳。', 0)] } },
  rng => { const y0 = rng.pick([150, 200, 250, 300, 400]), D = rng.pick([50, 100, 150, 200]), x0 = y0 + D, Sm = x0 + y0, askY = rng.int(0, 1) === 1
    return { p: `小安和小美一共有 ${Sm} 元。小安比小美多 ${D} 元。設小安 x 元、小美 y 元。${askY ? '小美' : '小安'}有幾元？寫整數，不用寫單位。`, unit: '元', askY, x0, y0, set: '小安 x 元、小美 y 元',
      eqs: [`x + y = ${Sm}，x − y = ${D}`, `x + y = ${Sm}，y − x = ${D}`, `x + y = ${D}，x − y = ${Sm}`], eqWhy: `合起來：x + y = ${Sm}。小安比較多：x − y = ${D}。`,
      mid: [`兩式相加，y 就消掉了：2x = ${Sm} + ${D} = ${Sm + D}。`, Sm + D, '兩式相加。2x 等於多少？'], first: ['x', x0, `${Sm + D} ÷ 2 = ${x0}。`], back: `y = ${Sm} − ${x0} = ${y0}。`,
      errs: v => [E('other', '寫成另一個人', v ? x0 : y0, '這是另一個人的錢。再看一次題目問的是誰。', 2), E('not_divided', '沒有除以係數', Sm + D, '這是小安的錢的兩倍。還要除以二。', 1), E('half', '直接平分', Sm / 2, '兩個人的錢不一樣多，不能直接平分。', 0), E('gap', '只用相差的錢', Sm - D, '這是把相差的錢扣掉以後的數。還要除以二才是小美的錢。', 1)] } },
  rng => { const k = rng.int(2, 4), x0 = rng.pick([8, 10, 12, 15]), y0 = k * x0, a = rng.int(2, 5), b = rng.pick(range(1, 3).filter(v => v !== a)), Tt = a * x0 + b * y0, askY = rng.int(0, 1) === 1
    return { p: `一枝筆 x 元，一本筆記本 y 元。筆記本的價錢是筆的 ${k} 倍。買 ${a} 枝筆和 ${b} 本筆記本，一共 ${Tt} 元。一${askY ? '本筆記本' : '枝筆'}幾元？寫整數，不用寫單位。`, unit: '元', askY, x0, y0, set: '',
      eqs: [`y = ${k}x，${e2(a, b)} = ${Tt}`, `x = ${k}y，${e2(a, b)} = ${Tt}`, `y = ${k}x，${e2(b, a)} = ${Tt}`], eqWhy: `筆記本是筆的 ${k} 倍：y = ${k}x。總價：${e2(a, b)} = ${Tt}。`,
      mid: [`把 y = ${k}x 代進第二式：${a}x + ${b === 1 ? '' : b + ' × '}${k}x = ${Tt}，也就是 ${a + b * k}x = ${Tt}。`, a + b * k, `把 y 換成 ${k}x、合併以後，x 的係數是多少？`], first: ['x', x0, `${Tt} ÷ ${a + b * k} = ${x0}。`], back: `y = ${k} × ${x0} = ${y0}。`,
      errs: v => [E('other', '寫成另一種的價錢', v ? x0 : y0, '這是另一種文具的價錢。再看一次題目問的是哪一種。', 2), pos(Tt / (a + b), 'same_price', '兩種當成一樣貴', '筆記本比筆貴。把筆記本的價錢換成筆的幾倍，再合併。', 1), pos(Tt / (a + k), 'count_lost', '代入時少乘了本數', '每一本筆記本都要換成筆的幾倍，還要乘以本數。', 1), E('total', '寫成總價', Tt, '這是總價。還要除以 x 的係數。', 1)] } }]
T('s2.d2.b', 2, 2, true, rng => {
  const i = rng.int(0, 2), t = SOLVE[i](rng), wantFirst = (t.first[0] === 'y') === t.askY
  return { params: { i, x0: t.x0, y0: t.y0, askY: t.askY, p: t.p }, ...item(t.p, [
    S('設未知數，列出聯立方程式', (t.set ? `設${t.set}。` : '') + t.eqWhy, C(t.eqs, 0), undefined, '哪一組聯立方程式符合題意？'),
    S('消去一個未知數', t.mid[0], I(t.mid[1]), '讓其中一個未知數不見，只剩一個。', t.mid[2]),
    S(`解出 ${t.first[0]}`, t.first[2], I(t.first[1], wantFirst ? t.unit : undefined), '兩邊同時除以未知數的係數。', `${t.first[0]} 是多少？`),
    ...(wantFirst ? [] : [S('代回去求另一個未知數', t.back, I(t.askY ? t.y0 : t.x0, t.unit), '把解出來的值代回比較簡單的那個式子。')])],
  R(1, '解聯立方程式的第一步，目標是什麼？', ['先消去一個未知數', '先把兩個式子的右邊相加', '先猜一個答案再檢查'], '兩個未知數沒辦法直接解。用代入或加減，先讓其中一個不見，變成一元一次方程式。'),
  ['題目有兩個不知道的數量，各設一個未知數，列兩個式子。', '用代入或加減，先消去一個未知數。', '解出來以後，看清楚題目問的是哪一個。'],
  t.errs(t.askY)) }
})
T('s2.d2.c', 2, 2, false, rng => {
  // q = a·p + b is given; the other equation is cp·p + cq·q = e. swap puts x in the role of q.
  const swap = rng.int(0, 1) === 1, [pn, qn] = swap ? ['y', 'x'] : ['x', 'y'], a = rng.pick([-3, -2, -1, 1, 2, 3]), b = rng.pick(nz(-5, 5)), cq = rng.int(2, 3), cp = rng.pick(range(1, 4).filter(v => v + cq * a !== 0))
  const p0 = rng.pick(nz(-4, 6).filter(v => a * v + b !== 0)), q0 = a * p0 + b, e = cp * p0 + cq * q0, co = cp + cq * a, askQ = rng.int(0, 1) === 1, ans = askQ ? q0 : p0
  const second = swap ? `${e2(cq, cp)} = ${V(e)}` : `${e2(cp, cq)} = ${V(e)}`
  return { params: { swap, a, b, cp, cq, p0, askQ }, ...item(`用代入消去法解聯立方程式。第一式：${qn} = ${lin(a, b, pn)}。第二式：${second}。${askQ ? qn : pn} 是多少？${NEG}`, [
    S('代入，去括號，合併', `第二式的 ${qn} 換成 (${lin(a, b, pn)})：${t1(cp, pn)} + ${cq}(${lin(a, b, pn)}) = ${V(e)}。去括號以後，${pn} 的係數是 ${cp} ${sg(cq * a)} = ${V(co)}。`, I(co), '代進去的式子要加括號。括號外面的數要乘以括號裡的每一項。', `代入、去括號以後，${pn} 的係數合起來是多少？負數的前面寫 -。`),
    S('把常數項移到右邊', `${lin(co, cq * b, pn)} = ${V(e)}，所以 ${t1(co, pn)} = ${V(e)} ${sg(-cq * b)} = ${V(e - cq * b)}。`, I(e - cq * b), '常數項移到右邊要變號。', `移項以後，${t1(co, pn)} 等於多少？負數的前面寫 -。`),
    S(`解出 ${pn}`, `${V(e - cq * b)} ÷ ${N(co)} = ${V(p0)}。`, I(p0), '兩邊同時除以係數。注意正負號。', `${pn} 是多少？負數的前面寫 -。`),
    ...(askQ ? [S(`代回第一式求 ${qn}`, `${qn} = ${a === 1 ? '' : a === -1 ? '−' : `${N(a)} × `}${N(p0)} ${sg(b)} = ${V(q0)}。`, I(q0), `把 ${pn} 的值代回第一式。`)] : [])],
  R(0, '代進去的式子，為什麼要加括號？', ['整個式子都要乘以前面的係數', '括號可以讓整個式子變得比較短', '代入以後一定是負數'], `第二式裡的 ${qn} 前面有係數 ${cq}。把 ${qn} 換成 ${lin(a, b, pn)} 以後，這一整個式子都要乘以 ${cq}，所以要用括號包起來。`),
  ['第一式告訴我們其中一個未知數等於什麼。把它代進第二式，要加括號。', '去括號、合併、移項，解出一個未知數。', '題目問的是哪一個未知數？需要的話再代回第一式。'],
  [EN('other', '寫成另一個未知數', askQ ? p0 : q0, askQ ? `這是 ${pn} 的值。還要代回第一式求 ${qn}。` : `這是 ${qn} 的值。題目問的是 ${pn}。`, 2),
    askQ ? null : whole((e - b) / co, 'no_bracket', '代入沒有加括號', '代進去的式子要加括號，整個式子都要乘以前面的係數。', 0),
    askQ ? null : whole((e + cq * b) / co, 'no_flip', '移項沒有變號', '常數項移到右邊要變號。', 1),
    EN('sign', '正負號錯', -ans, '正負號錯了。把答案代回兩個式子檢查。', 2)]) }
})
const COPRIME = [[2, 3], [3, 2], [3, 4], [4, 3], [2, 5], [5, 2], [3, 5], [5, 3]]
T('s2.d3.a', 2, 3, false, rng => {
  const kind = rng.int(0, 1), x0 = rng.pick(nz(-4, 6)), y0 = rng.pick(nz(-4, 6)), askY = rng.int(0, 1) === 1, ans = askY ? y0 : x0
  if (kind === 0) { // second equation's y coefficient is m times the first one's (or its opposite)
    const m = rng.int(2, 3), b = rng.int(1, 3), add = rng.int(0, 1) === 1, a = rng.int(1, 4), d = rng.pick(range(1, 5).filter(v => add ? true : v !== m * a)), b2 = add ? -m * b : m * b
    const c1 = a * x0 + b * y0, c2 = d * x0 + b2 * y0, co = add ? m * a + d : m * a - d, rhs = add ? m * c1 + c2 : m * c1 - c2
    return { params: { kind, x0, y0, m, b, add, a, d, askY }, ...item(`用加減消去法解聯立方程式。第一式：${e2(a, b)} = ${V(c1)}。第二式：${e2(d, b2)} = ${V(c2)}。${askY ? 'y' : 'x'} 是多少？${NEG}`, [
      S('把第一式的每一項同乘以一個數', `第二式的 y 係數是 ${V(b2)}。第一式乘以 ${m}：${e2(m * a, m * b)} = ${V(m * c1)}。`, I(m), '看兩個式子裡 y 的係數，第一個要乘以多少才會和第二個一樣大？', '要消掉 y，第一式的每一項要同乘以多少？'),
      S(add ? '和第二式相加' : '減去第二式', `y 消掉了。左邊剩下 ${t1(co)}，右邊是 ${pm(m * c1, add, c2)}。`, I(rhs), '等號右邊也要乘，也要跟著相加或相減。', `消掉 y 以後，${t1(co)} 等於多少？負數的前面寫 -。`),
      S('解出 x', `${V(rhs)} ÷ ${N(co)} = ${V(x0)}。`, I(x0), '兩邊同時除以 x 的係數。注意正負號。', 'x 是多少？負數的前面寫 -。'),
      ...(askY ? [S('代回第一式求 y', `${a === 1 ? '' : a + ' × '}${N(x0)} ${more(b, 'y')} = ${V(c1)}，所以 y = ${V(y0)}。`, I(y0), '把 x 的值代回第一式，再移項。')] : [])],
    R(0, '第一式乘以一個數的時候，要注意什麼？', ['每一項都要乘', '只有 y 那一項要乘', '每一項都要先變號再乘'], '等量公理：等號兩邊同時乘以同一個數，等號才成立。所以 x 的項、y 的項和右邊的數都要乘。'),
    ['兩個式子的 y 係數不一樣。先把其中一個式子的每一項同乘以一個數。', '係數一樣大以後，符號相同用相減，符號相反用相加。', '解出一個未知數以後，代回原來的式子求另一個。'],
    [EN('other', '寫成另一個未知數', askY ? x0 : y0, askY ? '這是 x 的值。還要代回第一式求 y。' : '這是 y 的值。題目問的是 x。', 2),
      askY ? null : whole((add ? c1 + c2 : c1 - c2) / co, 'right_not_multiplied', '等號右邊沒有乘', '第一式乘以一個數時，等號右邊也要乘。', 0),
      EN('sign', '正負號錯', -ans, '正負號錯了。把答案代回兩個式子檢查。', 2)]) } }
  const [b, e] = rng.pick(COPRIME), a = rng.int(1, 4), d = rng.pick(range(1, 5).filter(v => a * e - v * b !== 0)), c1 = a * x0 + b * y0, c2 = d * x0 + e * y0, co = a * e - d * b, rhs = c1 * e - c2 * b
  return { params: { kind, x0, y0, a, b, d, e, askY }, ...item(`用加減消去法解聯立方程式。第一式：${e2(a, b)} = ${V(c1)}。第二式：${e2(d, e)} = ${V(c2)}。${askY ? 'y' : 'x'} 是多少？${NEG}`, [
    S('讓兩個式子的 y 係數一樣', `${b} 和 ${e} 的最小公倍數是 ${b * e}。第一式乘以 ${e}：${e2(a * e, b * e)} = ${V(c1 * e)}。第二式乘以 ${b}：${e2(d * b, b * e)} = ${V(c2 * b)}。`, I(b * e), '找兩個 y 係數的最小公倍數。', '兩個式子的 y 係數，最小可以變成多少？'),
    S('兩式相減', `y 消掉了。左邊剩下 ${t1(co)}，右邊是 ${pm(c1 * e, false, c2 * b)}。`, I(rhs), '等號右邊也要乘，也要跟著相減。', `消掉 y 以後，${t1(co)} 等於多少？負數的前面寫 -。`),
    S('解出 x', `${V(rhs)} ÷ ${N(co)} = ${V(x0)}。`, I(x0), '兩邊同時除以 x 的係數。注意正負號。', 'x 是多少？負數的前面寫 -。'),
    ...(askY ? [S('代回第一式求 y', `${a === 1 ? '' : a + ' × '}${N(x0)} + ${b}y = ${V(c1)}，所以 y = ${V(y0)}。`, I(y0), '把 x 的值代回第一式，再移項。')] : [])],
  R(0, '兩個式子都要乘的時候，各乘以多少？', ['讓同一個未知數的係數變成一樣', '兩個式子都乘以同一個數', '乘以等號右邊的數'], `要消掉 y，就讓兩個式子的 y 係數都變成 ${b * e}。第一式乘以 ${e}，第二式乘以 ${b}。`),
  ['兩個式子的 y 係數不一樣。把兩個式子各乘以一個數，讓 y 的係數相同。', '係數相同以後，兩式相減。等號右邊也要一起算。', '解出一個未知數以後，代回原來的式子求另一個。'],
  [EN('other', '寫成另一個未知數', askY ? x0 : y0, askY ? '這是 x 的值。還要代回第一式求 y。' : '這是 y 的值。題目問的是 x。', 2),
    askY ? null : whole((c1 - c2) / co, 'right_not_multiplied', '等號右邊沒有乘', '式子乘以一個數時，等號右邊也要乘。', 0),
    EN('sign', '正負號錯', -ans, '正負號錯了。把答案代回兩個式子檢查。', 2)]) }
})
// Two purchases of the same two things. Each pair of things has its own price table.
const GOODS = [
  { xn: '一枝筆', yn: '一本筆記本', xs: [8, 10, 12, 15], ys: [20, 25, 30, 35], unit: '元', p: (a, b, T1, d, e, T2) => `小安買 ${a} 枝筆和 ${b} 本筆記本，付了 ${T1} 元。小美買 ${d} 枝筆和 ${e} 本筆記本，付了 ${T2} 元。`, set: '設一枝筆 x 元、一本筆記本 y 元。' },
  { xn: '一個漢堡', yn: '一杯奶茶', xs: [35, 40, 45, 50], ys: [20, 25, 30], unit: '元', p: (a, b, T1, d, e, T2) => `早餐店裡，小安買 ${a} 個漢堡和 ${b} 杯奶茶，付了 ${T1} 元。小美買 ${d} 個漢堡和 ${e} 杯奶茶，付了 ${T2} 元。`, set: '設一個漢堡 x 元、一杯奶茶 y 元。' },
  { xn: '一隻史萊姆', yn: '一隻骷髏兵', xs: [5, 8, 10, 12], ys: [15, 20, 25, 30], unit: '點', p: (a, b, T1, d, e, T2) => `遊戲裡，打倒 ${a} 隻史萊姆和 ${b} 隻骷髏兵，得到 ${T1} 點經驗值。打倒 ${d} 隻史萊姆和 ${e} 隻骷髏兵，得到 ${T2} 點經驗值。`, set: '設一隻史萊姆 x 點、一隻骷髏兵 y 點。' }]
const COUNTS = [[2, 1, 3, 2], [3, 1, 4, 2], [3, 2, 5, 4], [2, 1, 1, 3], [3, 1, 2, 3]]
T('s2.d3.b', 2, 3, true, rng => {
  const i = rng.int(0, 3), askY = rng.int(0, 1) === 1
  if (i === 3) { const x0 = rng.int(3, 9), y0 = rng.int(2, 6), Nn = x0 + y0, Pt = 2 * x0 + 3 * y0
    return { params: { i, x0, y0, askY }, ...item(`籃球比賽裡，小明投進兩分球和三分球一共 ${Nn} 球，得了 ${Pt} 分。設兩分球 x 個、三分球 y 個。他投進幾個${askY ? '三分球' : '兩分球'}？寫整數，不用寫單位。`, [
      S('設未知數，列出聯立方程式', `設兩分球 x 個、三分球 y 個。球數：x + y = ${Nn}。分數：2x + 3y = ${Pt}。`, C([`x + y = ${Nn}，2x + 3y = ${Pt}`, `x + y = ${Nn}，3x + 2y = ${Pt}`, `x + y = ${Pt}，2x + 3y = ${Nn}`], 0), undefined, '哪一組聯立方程式符合題意？'),
      S('把第一式的每一項同乘以一個數', `第一式乘以 2：2x + 2y = ${2 * Nn}。這樣兩個式子的 x 係數都是 2。`, I(2 * Nn), '等號右邊也要乘。', '第一式的每一項同乘以 2。等號右邊變成多少？'),
      S('第二式減去它', `x 消掉了：y = ${Pt} − ${2 * Nn} = ${y0}。`, I(y0, askY ? '個' : undefined), '兩式相減。等號右邊也要相減。', 'y 是多少？'),
      ...(askY ? [] : [S('代回第一式求 x', `x = ${Nn} − ${y0} = ${x0}。`, I(x0, '個'), '把 y 的值代回第一式。')])],
    R(1, '第一式為什麼要先乘以 2？', ['讓兩個式子的 x 係數相同', '兩分球比較容易投進', '讓兩個式子右邊的數相同'], '第一式的 x 係數是 1，第二式是 2。把第一式的每一項乘以 2，兩個式子的 x 係數相同，相減就能消掉 x。'),
    ['球數列一個式子，分數列一個式子。', '把球數的式子乘以一個數，讓其中一個未知數的係數相同，再相減。', '解出來以後，看清楚題目問的是哪一種球。'],
    [E('other', '寫成另一種球', askY ? x0 : y0, '這是另一種球的個數。再看一次題目問的是哪一種。', 2), pos(Pt / 3, 'all_three', '全部當成三分球', '不是每一球都是三分。兩種球要分開算。', 0), pos(Pt - Nn, 'not_multiplied', '第一式沒有乘', '要先把第一式的每一項乘以二，x 的係數才會相同。', 1), E('balls', '寫成全部的球數', Nn, '這是兩種球合起來的個數。', 0)]) } }
  const g = GOODS[i], [a, b, d, e] = rng.pick(COUNTS), [x0, y0] = rng.pick(g.xs.flatMap(x => g.ys.map(y => [x, y])).filter(([x, y]) => a * x + b * y !== d * x + e * y)), T1 = a * x0 + b * y0, T2 = d * x0 + e * y0, m = e / b, co = m * a - d, rhs = m * T1 - T2
  return { params: { i, a, b, d, e, x0, y0, askY }, ...item(g.p(a, b, T1, d, e, T2) + g.set + `${askY ? g.yn : g.xn}是幾${g.unit}？寫整數，不用寫單位。`, [
    S('設未知數，列出聯立方程式', `${g.set}第一式：${e2(a, b)} = ${T1}。第二式：${e2(d, e)} = ${T2}。`, C([`${e2(a, b)} = ${T1}，${e2(d, e)} = ${T2}`, `${e2(b, a)} = ${T1}，${e2(e, d)} = ${T2}`, `${e2(a, b)} = ${T2}，${e2(d, e)} = ${T1}`], 0), undefined, '哪一組聯立方程式符合題意？'),
    S('把第一式的每一項同乘以一個數', `第二式的 y 係數是 ${e}。第一式乘以 ${m}：${e2(m * a, e)} = ${m * T1}。`, I(m * T1), '等號右邊也要乘。', `要消掉 y，第一式的每一項同乘以 ${m}。等號右邊變成多少？`),
    S('減去第二式，解出 x', `${t1(co)} = ${m * T1} − ${T2} = ${rhs}，所以 x = ${x0}。`, I(x0, askY ? undefined : g.unit), '兩式相減以後，再除以 x 的係數。', 'x 是多少？'),
    ...(askY ? [S('代回第一式求 y', `${a} × ${x0} ${more(b, 'y')} = ${T1}，所以 y = ${y0}。`, I(y0, g.unit), '把 x 的值代回第一式，再移項。')] : [])],
  R(1, '乘以一個數以後，為什麼可以相減？', ['兩個式子的 y 係數相同，相減就消掉', '乘完以後兩個式子一樣', '相減以後數字會變小'], `第一式乘以 ${m} 以後，y 的係數和第二式一樣是 ${e}。兩式相減，y 的項抵消，只剩下 x。`),
  ['兩次購買各列一個式子。', '把其中一個式子的每一項同乘以一個數，讓某個未知數的係數相同，再相減。', '解出來以後，看清楚題目問的是哪一個。'],
  [E('other', '寫成另一個的值', askY ? x0 : y0, '這是另一個未知數的值。再看一次題目問的是哪一個。', 2),
    askY ? null : pos((T1 - T2) / co, 'right_not_multiplied', '等號右邊沒有乘', '第一式乘以一個數時，等號右邊也要乘。', 1),
    askY ? pos((T1 - x0) / b, 'coef_lost', '代回去沒有乘以係數', '代回第一式時，x 的值要乘以它前面的係數。', 3) : pos(rhs, 'not_divided', '沒有除以係數', '這是 x 的幾倍。還要除以 x 的係數。', 2),
    E('bill', '寫成第一次付的錢', T1, '這是第一個式子右邊的數。', 1)]) }
})

B('s2.b1', 2, 1, false, item('用代入消去法解聯立方程式。第一式：y = 3x。第二式：x + y = 20。x 是多少？寫整數。', [
  S('把第一式代進第二式', '第二式的 y 換成 3x：x + 3x = 20。', C(['x + 3x = 20', 'x + 3 = 20', '3x + y = 20'], 0), undefined, '把第二式的 y 換掉以後，是哪一個式子？'),
  S('合併，再除以係數', '4x = 20，所以 x = 5。驗算：y = 15，5 + 15 = 20。', I(5), '合併 x 的項，再除以 x 的係數。')],
R(0, '為什麼可以把 y 換成 3x？', ['第一式說 y 和 3x 相等', '3x 比 y 大', '第二式裡沒有 y'], '第一式 y = 3x 表示 y 和 3x 是同一個數。所以第二式裡的 y，可以換成 3x。'),
['第一式告訴我們 y 等於什麼。把它代進第二式。', '代入以後只剩 x，合併再除以係數。'],
[E('y_value', '寫成 y 的值', 15, '這是 y 的值。題目問的是 x。', 1),
  E('not_merged', '沒有把 x 合併', 17, 'y 要換成 x 的三倍，不是換成三。', 0),
  E('half', '直接平分', 10, 'x 和 y 不一樣大，不能直接平分。', 0)]))
const h2 = ['合併、移項：3x = 9', '代回第一式：y = 3 + 2 = 5', '把第一式代進第二式：2x + (x + 2) = 11', '兩邊同時除以 3：x = 3']
B('s2.b2', 2, 2, false, item('解聯立方程式。第一式：y = x + 2。第二式：2x + y = 11。把四個步驟排成正確的順序。', [
  S('代入以後，先看 x 的係數', '2x + (x + 2) = 11。2x + x = 3x，x 的係數是 3。', I(3), undefined, '把 y 換成 x + 2 以後，x 的係數合起來是多少？'),
  S('排出全部順序', '先代入，再合併、移項，然後除以係數求出 x，最後代回第一式求 y。', O(h2, [2, 0, 3, 1]))],
R(1, '為什麼最後才求 y？', ['y 要用 x 的值代回去才算得出來', 'y 寫在 x 的後面，所以要最後才算', 'y 的值比較大'], '第一式是 y = x + 2。x 還不知道的時候，算不出 y。所以先解出 x，再代回去。'),
['先把第一式代進第二式。', '代入以後只剩一個未知數，把它解出來。', '最後代回第一式，求另一個未知數。'],
[E('merge_first', '還沒代入就合併', [0, 2, 3, 1], '要先代入，才有可以合併的項。', 0),
  E('y_first', '還沒解出 x 就求 y', [2, 0, 1, 3], '要先解出 x，才能代回第一式求 y。', 1),
  E('divide_early', '還沒合併就除', [2, 3, 0, 1], '要先合併、移項，才知道要除以多少。', 1)]))
const h3 = ['x + y = 12，10x + 50y = 280', 'x + y = 12，50x + 10y = 280', 'x + y = 280，10x + 50y = 12']
B('s2.b3', 2, 2, true, item('存錢筒裡只有 10 元和 50 元硬幣，一共 12 個，合起來是 280 元。50 元硬幣有幾個？寫整數，不用寫單位。', [
  S('設 10 元硬幣 x 個、50 元硬幣 y 個，列出聯立方程式', '個數：x + y = 12。錢：10x + 50y = 280。', C(h3, 0), undefined, '哪一組聯立方程式符合題意？'),
  S('把第一式的每一項乘以 10，再用第二式減它', '10x + 10y = 120。相減：40y = 280 − 120 = 160。', I(160), '等號右邊也要乘，也要跟著相減。', '消掉 x 以後，40y 等於多少？'),
  S('兩邊同時除以 40', '160 ÷ 40 = 4。驗算：10 元硬幣 8 個，80 + 200 = 280。', I(4, '個'), '兩邊同時除以 y 的係數。')],
R(1, '第一式為什麼要乘以 10？', ['讓兩個式子的 x 係數相同', '10 元硬幣比較多', '讓兩個式子等號右邊的數相同'], '第一式的 x 係數是 1，第二式是 10。第一式的每一項乘以 10 以後，x 的係數相同，相減就能消掉 x。'),
['個數列一個式子，錢列一個式子。', '把個數的式子乘以一個數，讓其中一個未知數的係數相同，再相減。'],
[E('other', '寫成另一種硬幣', 8, '這是十元硬幣的個數。題目問的是五十元硬幣。', 2),
  E('coef_kept', '係數沒有相減', 16, '兩式相減時，y 的係數也要相減。', 1),
  E('not_divided', '沒有除以係數', 160, '這是消去以後右邊的數。還要除以 y 的係數。', 2)]))
B('s2.b4', 2, 3, false, item('用加減消去法解聯立方程式。第一式：2x + 3y = 12。第二式：3x − 2y = 5。x 是多少？寫整數。', [
  S('讓兩個式子的 y 係數一樣大', '3 和 2 的最小公倍數是 6。第一式乘以 2：4x + 6y = 24。第二式乘以 3：9x − 6y = 15。', I(6), '找兩個 y 係數的最小公倍數。', '兩個式子的 y 係數，最小可以都變成多少（不看正負號）？'),
  S('兩式相加', 'y 的係數一正一負，相加就消掉：13x = 24 + 15 = 39。', I(39), '等號右邊也要相加。', '兩式相加以後，等號右邊是多少？'),
  S('兩邊同時除以 13', '39 ÷ 13 = 3。驗算：y = 2，2 × 3 + 3 × 2 = 12，3 × 3 − 2 × 2 = 5。', I(3), '兩邊同時除以 x 的係數。')],
R(1, '這一題為什麼用相加，不用相減？', ['y 的係數一正一負，相加才會抵消', '相加比相減容易算', '第二式的數字比較小'], '乘完以後，兩個式子的 y 項是 +6y 和 −6y。大小相同、符號相反，相加才會變成 0。'),
['先讓兩個式子的 y 係數一樣大。兩個式子都要乘。', '係數符號相反用相加。等號右邊也要一起算。'],
[E('y_value', '寫成 y 的值', 2, '這是 y 的值。題目問的是 x。', 2),
  E('right_not_multiplied', '等號右邊沒有乘', 17, '式子乘以一個數時，等號右邊也要乘。這是兩個式子原來右邊的數相加。', 0),
  E('not_divided', '沒有除以係數', 39, '這是 x 的十三倍。還要除以十三。', 2)]))

X(1, rng => {
  const x0 = rng.int(5, 12), y0 = rng.int(3, 9), H = x0 + y0, F = 2 * x0 + 4 * y0, dl = rng.int(1, Math.min(3, y0 - 1)), g1 = x0 + dl, g2 = y0 - dl, low = F - 2 * dl
  const heads = item(`第 1 步。農場的柵欄裡有雞和兔子，一共 ${H} 隻。設雞 x 隻、兔子 y 隻。哪一個方程式表示這句話？`, [
    S('想一想要用哪一種運算', '「一共」是把兩種動物的隻數合起來，用加法。', C(['加法', '減法', '乘法'], 0), undefined, '「一共幾隻」是把兩種動物的隻數怎麼算？'),
    S('寫成方程式', `x + y = ${H}。`, C([`x + y = ${H}`, `x − y = ${H}`, `2x + 4y = ${H}`], 0))],
  R(1, '只有這一個式子，能知道雞有幾隻嗎？', ['不能，它有很多組解', '可以，把隻數平分就好', '可以，因為 x 寫在前面'], `x + y = ${H} 有很多組解，例如雞 1 隻、兔子 ${H - 1} 隻也符合。還需要第二個條件。`),
  ['先看題目說的是哪一個數量。', '隻數合起來，用加的。'],
  [E('minus', '用成減法', 1, '「一共」是合起來，要用加的。', 0), E('feet', '寫成腳的式子', 2, '這個式子算的是腳。這句話說的是隻數。', 1)])
  const feet = item(`第 2 步。數一數，牠們的腳一共有 ${F} 隻。哪一個方程式表示這句話？`, [
    S('想一想每種動物有幾隻腳', '一隻雞有 2 隻腳，x 隻雞有 2x 隻腳。一隻兔子有 4 隻腳，y 隻兔子有 4y 隻腳。', C(['2x 隻', 'x + 2 隻', '4x 隻'], 0), undefined, 'x 隻雞一共有幾隻腳？'),
    S('寫成方程式', `2x + 4y = ${F}。`, C([`2x + 4y = ${F}`, `4x + 2y = ${F}`, `x + y = ${F}`, `2(x + y) = ${F}`], 0))],
  R(1, 'x 和 y 前面為什麼有係數？', ['每隻動物不只一隻腳', '腳的數目一定比隻數少', '第一步的式子也有係數'], '這個式子算的是腳。每隻雞有 2 隻腳，每隻兔子有 4 隻腳，所以隻數要乘以每隻的腳數。'),
  ['雞和兔子的腳數不一樣。', '隻數乘以每一隻的腳數，再合起來。'],
  [E('swapped', '係數寫反', 1, '雞是兩隻腳，兔子是四隻腳。這個式子把係數寫反了。', 0), E('heads', '寫成隻數的式子', 2, '這個式子是把隻數加起來。這句話說的是腳。', 0), E('all_two', '都當成兩隻腳', 3, '這個式子把兔子也當成兩隻腳。', 0)])
  const guess = item(`第 3 步。小明猜：雞 ${g1} 隻、兔子 ${g2} 隻。這一組讓第一式 x + y = ${H} 成立。把它代進第二式的左邊 2x + 4y，算出來是多少？寫整數。`, [
    S('算雞的腳', `2 × ${g1} = ${2 * g1}。`, I(2 * g1), '一隻雞有兩隻腳。', `${g1} 隻雞有幾隻腳？`),
    S('算兔子的腳', `4 × ${g2} = ${4 * g2}。`, I(4 * g2), '一隻兔子有四隻腳。', `${g2} 隻兔子有幾隻腳？`),
    S('合起來', `${2 * g1} + ${4 * g2} = ${low}。和 ${F} 不相等，所以這一組不是聯立方程式的解。`, I(low), '把兩種動物的腳加起來。')],
  R(2, '小明猜的這一組，是不是聯立方程式的解？', ['不是，它只讓第一式成立', '是，因為雞和兔子的隻數是對的', '不是，猜的都不會是解'], '聯立方程式的解，要讓兩個式子都成立。這一組的隻數對，可是腳的數目不對。'),
  ['x 的值代進 x，y 的值代進 y。', '先算乘法，再相加。'],
  [E('heads', '只把隻數加起來', H, '這是隻數。每隻動物的腳數要先乘。', 0), E('swapped', '係數用反', 4 * g1 + 2 * g2, '雞是兩隻腳，兔子是四隻腳。係數用反了。', 0)])
  const fix = item(`第 4 步。小明猜雞 ${g1} 隻、兔子 ${g2} 隻，算出來的腳是 ${low} 隻，比實際的 ${F} 隻少。把一隻雞換成一隻兔子，總隻數不變，腳會多 2 隻。照這樣調整到剛好，兔子有幾隻？寫整數，不用寫單位。`, [
    S('算少了幾隻腳', `${F} − ${low} = ${2 * dl}。`, I(2 * dl), '用實際的腳數，減掉第三步算出來的腳數。', '第 3 步算出來的腳，比實際的少幾隻？'),
    S('算要換幾隻', `每換一隻多 2 隻腳。${2 * dl} ÷ 2 = ${dl}，要換 ${dl} 隻。`, I(dl), '少的腳數，除以每換一隻多出來的腳數。', '要把幾隻雞換成兔子？'),
    S('算兔子的隻數', `${g2} + ${dl} = ${y0}。驗算：雞 ${x0} 隻、兔子 ${y0} 隻，2 × ${x0} + 4 × ${y0} = ${F}。`, I(y0, '隻'), '小明猜的兔子隻數，加上換過來的隻數。')],
  R(1, '把雞換成兔子的時候，為什麼第一式還是成立？', ['一隻換一隻，總隻數不變', '兔子的腳比雞的腳多兩隻', '第一式沒有係數'], '第一式只管總隻數。一隻換一隻，總隻數不變，所以第一式一直成立；改變的只有腳的數目。'),
  ['先算腳少了多少。', '每換一隻，腳多兩隻。算出要換幾隻，再加到兔子的隻數上。'],
  [E('swaps', '寫成要換的隻數', dl, '這是要換的隻數。題目問的是換完以後兔子有幾隻。', 2), E('old', '寫成小明猜的隻數', g2, '這是小明猜的兔子隻數，還沒有調整。', 1), E('chickens', '寫成雞的隻數', x0, '這是換完以後雞的隻數。題目問的是兔子。', 2), E('gap_added', '直接加上少的腳數', g2 + 2 * dl, '少的腳數要先除以二，才是要換的隻數。', 1)])
  return { params: { x0, y0, dl }, context: `農場的柵欄裡養了雞和兔子。小明站在柵欄外面，數了牠們的隻數和腳的數目，想知道雞和兔子各有幾隻。`, items: [[1, heads], [1, feet], [1, guess], [1, fix]] }
})
X(2, rng => {
  const x0 = rng.pick([10, 12, 15]), y0 = rng.pick([25, 30, 35]), T1 = 2 * x0 + y0, T2 = x0 + 2 * y0, x1 = x0 + 5, y1 = y0 - 10, v3 = x1 + 2 * y1
  const first = item(`第 1 步。文具店裡，一枝筆 x 元，一本筆記本 y 元。小安買 2 枝筆和 1 本筆記本，付了 ${T1} 元。哪一個方程式表示小安買的東西？`, [
    S('想一想 2 枝筆是幾元', '一枝 x 元，2 枝是 2x 元。', C(['2x 元', 'x + 2 元', 'x 元'], 0), undefined, '2 枝筆一共幾元？'),
    S('寫成方程式', `2 枝筆 2x 元，1 本筆記本 y 元：2x + y = ${T1}。`, C([`2x + y = ${T1}`, `x + 2y = ${T1}`, `2x + 2y = ${T1}`, `x + y = ${T1}`], 0))],
  R(1, 'y 前面為什麼沒有寫數字？', ['係數 1 不用寫', '筆記本不用錢', '筆記本比筆貴'], '1 本筆記本是 1 × y 元，簡記成 y。係數是 1 的時候不用寫出來。'),
  ['每種文具的價錢，要乘以買的數量。', '兩種文具的錢合起來，等於付的錢。'],
  [E('swapped', '數量寫反', 1, '小安買的是兩枝筆、一本筆記本。這個式子把數量寫反了。', 0), E('both_two', '兩種都乘以二', 2, '筆記本只買一本，不用乘以二。', 1), E('no_count', '沒有乘以數量', 3, '筆買了兩枝，筆的價錢要乘以二。', 0)])
  const other = item(`第 2 步。小安的式子是 2x + y = ${T1}。如果一枝筆是 ${x1} 元，一本筆記本是幾元？寫整數，不用寫單位。`, [
    S('把 x 的值代進去', `2 × ${x1} = ${2 * x1}。式子變成 ${2 * x1} + y = ${T1}。`, I(2 * x1), '數字和 x 中間省略的是乘號。', `x = ${x1} 時，2x 是多少？`),
    S('移項', `y = ${T1} − ${2 * x1} = ${y1}。`, I(y1, '元'), '把算出來的數移到等號右邊。移項要變號。')],
  R(1, '筆的價錢換一個數，筆記本的價錢會怎樣？', ['也會跟著改變', '還是和原來一樣', '一定會變成 0'], '一個二元一次方程式有很多組解。x 每換一個值，y 也會跟著換，等號才會成立。'),
  ['把筆的價錢代進式子。', '剩下一個未知數，用移項解出來。'],
  [E('one_pen', '只扣一枝筆', T1 - x1, '筆買了兩枝，要扣掉兩枝的錢。', 0), E('pens', '寫成兩枝筆的錢', 2 * x1, '這是兩枝筆的錢。題目問的是筆記本。', 1)])
  const check = item(`第 3 步。小美買 1 枝筆和 2 本筆記本，付了 ${T2} 元，式子是 x + 2y = ${T2}。把第 2 步的那一組 x = ${x1}、y = ${y1} 代進左邊 x + 2y，算出來是多少？寫整數。`, [
    S('先算 2y', `2 × ${y1} = ${2 * y1}。`, I(2 * y1), 'y 的值要乘以它前面的係數。', `y = ${y1} 時，2y 是多少？`),
    S('再加上 x', `${x1} + ${2 * y1} = ${v3}。和 ${T2} 不相等，所以這一組不符合小美的式子。`, I(v3), '把 x 的值加上去。')],
  R(1, '這一組符合小安的式子，卻不符合小美的式子。這說明什麼？', ['它不是聯立方程式的解', '小美的式子列錯了', '小安的式子列錯了'], '兩個人買的是同樣的筆和筆記本，所以價錢要同時符合兩個式子。只符合一個式子的，不是真正的價錢。'),
  ['x 的值代進 x，y 的值代進 y。', '先算乘法，再相加。'],
  [E('no_coef', '沒有乘以係數', x1 + y1, 'y 的值要先乘以二，再加上 x。', 0), E('swapped', '係數用在 x 上', 2 * x1 + y1, '這是小安的式子算出來的數。小美的式子是 y 要乘以二。', 0)])
  const o = [P2(x0, y0), P2(x1, y1), P2(x0 + 10, y0 - 5), P2(x0 + 5, y0)]
  const both = item(`第 4 步。小安的式子是 2x + y = ${T1}，小美的式子是 x + 2y = ${T2}。下面哪一組同時符合兩個人的式子？`, [
    S(`把 ${o[0]} 代進小安的式子`, `2 × ${x0} + ${y0} = ${T1}，成立。`, I(T1), 'x 的值要乘以二。', `${o[0]} 時，2x + y 是多少？`),
    S('再代進小美的式子', `${x0} + 2 × ${y0} = ${T2}，也成立。`, I(T2), 'y 的值要乘以二。', `${o[0]} 時，x + 2y 是多少？`),
    S('選出兩個式子都成立的一組', `${o[0]} 讓兩個式子都成立，所以一枝筆 ${x0} 元，一本筆記本 ${y0} 元。`, C(o, 0))],
  R(2, '同時符合兩個式子的那一組，代表什麼？', ['筆和筆記本真正的價錢', '兩個人付的錢一樣多', '兩個人買的數量一樣多'], '兩個式子說的是同一家店的同樣東西。同時符合兩個式子的 x 和 y，就是筆和筆記本真正的價錢。'),
  ['把每一組分別代進兩個人的式子。', '兩個式子都成立的那一組才是答案。'],
  [E('only_first', '只符合小安的式子', 1, '這一組只符合小安的式子。第 3 步已經算過，它不符合小美的式子。', 1), E('only_second', '只符合小美的式子', 2, '這一組只符合小美的式子。代進小安的式子，左邊和右邊不相等。', 0), E('neither', '兩個式子都不符合', 3, '這一組代進兩個人的式子，都不成立。', 0)])
  return { params: { x0, y0 }, context: `小安和小美到同一家文具店，買同一種筆和同一種筆記本。兩個人買的數量不同，付的錢也不同。他們想知道筆和筆記本各是多少錢。`, items: [[1, first], [1, other], [1, check], [1, both]] }
})
X(3, rng => {
  const r = rng.pick([20, 25, 30]), m = r + rng.pick([10, 15, 20]), x0 = rng.int(10, 30), y0 = rng.int(10, 30), Nn = x0 + y0, Tt = r * x0 + m * y0, y4 = rng.int(8, 20), T4 = 2 * r * y4 + m * y4
  const sys = item(`第 1 步。園遊會的飲料攤，紅茶一杯 ${r} 元，奶茶一杯 ${m} 元。今天一共賣出 ${Nn} 杯，收了 ${Tt} 元。設紅茶 x 杯、奶茶 y 杯。哪一組聯立方程式符合題意？`, [
    S('先列杯數的式子', `兩種飲料的杯數合起來是 ${Nn}：x + y = ${Nn}。`, C([`x + y = ${Nn}`, `${r}x + ${m}y = ${Nn}`, `x − y = ${Nn}`], 0), undefined, '「一共賣出幾杯」是哪一個式子？'),
    S('再列錢的式子', `紅茶 ${r}x 元，奶茶 ${m}y 元：${r}x + ${m}y = ${Tt}。`, C([`x + y = ${Nn}，${r}x + ${m}y = ${Tt}`, `x + y = ${Nn}，${m}x + ${r}y = ${Tt}`, `x + y = ${Tt}，${r}x + ${m}y = ${Nn}`, `x − y = ${Nn}，${r}x + ${m}y = ${Tt}`], 0))],
  R(1, '為什麼需要兩個式子？', ['有兩個未知數，一個式子有很多組解', '攤位賣兩種飲料，所以要寫兩次', '有兩種價錢，所以要寫兩次'], '只知道杯數，或只知道錢，都有很多種可能。兩個條件一起看，才能確定各賣了幾杯。'),
  ['杯數列一個式子，錢列一個式子。', '注意每個式子的右邊要放對的數。'],
  [E('swapped', '價錢寫反', 1, 'x 是紅茶的杯數，要乘以紅茶的價錢。第二個式子把價錢寫反了。', 1), E('right_swapped', '右邊的數放反', 2, '兩個式子右邊的數放反了。杯數的式子要等於杯數。', 0), E('minus', '杯數用成減法', 3, '「一共」是合起來，第一個式子要用加的。', 0)])
  const cut = item(`第 2 步。第一式是 x + y = ${Nn}，第二式是 ${r}x + ${m}y = ${Tt}。把第一式的每一項乘以 ${r}，再用第二式減它。${m - r}y 等於多少？寫整數。`, [
    S(`第一式的每一項乘以 ${r}`, `${r}x + ${r}y = ${r * Nn}。`, I(r * Nn), '等號右邊也要乘。', `第一式乘以 ${r} 以後，等號右邊是多少？`),
    S('第二式減它', `x 消掉了：${m}y − ${r}y = ${Tt} − ${r * Nn}，也就是 ${m - r}y = ${Tt - r * Nn}。`, I(Tt - r * Nn), '等號右邊也要相減。')],
  R(0, `第一式為什麼要乘以 ${r}？`, ['讓兩個式子的 x 係數相同', '紅茶比較便宜', '讓兩個式子等號右邊的數相同'], `第一式的 x 係數是 1，第二式是 ${r}。乘以 ${r} 以後，兩個式子的 x 係數相同，相減就能消掉 x。`),
  ['第一式的每一項都要乘，等號右邊也要乘。', '兩個式子相減，左邊和右邊都要減。'],
  [E('right_not_multiplied', '等號右邊沒有乘', Tt - Nn, '第一式乘以一個數時，等號右邊也要乘。', 0), E('product', '寫成乘完的數', r * Nn, '這是第一式乘完以後右邊的數。還要用第二式的右邊減它。', 1)])
  const cups = item(`第 3 步。設紅茶 x 杯、奶茶 y 杯，第一式是 x + y = ${Nn}。消去 x 以後是 ${m - r}y = ${Tt - r * Nn}。今天賣出幾杯紅茶？寫整數，不用寫單位。`, [
    S('先解出 y', `${Tt - r * Nn} ÷ ${m - r} = ${y0}。奶茶賣出 ${y0} 杯。`, I(y0), '兩邊同時除以 y 的係數。', 'y 是多少？'),
    S('代回第一式求 x', `x = ${Nn} − ${y0} = ${x0}。驗算：${r} × ${x0} + ${m} × ${y0} = ${Tt}。`, I(x0, '杯'), '把 y 的值代回第一式。')],
  R(1, '為什麼代回第一式，不代回第二式？', ['第一式比較好算', '第二式是錯的式子', '第一式寫在比較前面'], '代回哪一個式子，答案都一樣。第一式 x + y 的係數都是 1，算起來最快。'),
  ['先解出奶茶的杯數。', '題目問的是紅茶。把奶茶的杯數代回第一式。'],
  [E('other', '寫成奶茶的杯數', y0, '這是奶茶的杯數。題目問的是紅茶。', 0), E('all', '寫成全部的杯數', Nn, '這是兩種飲料合起來的杯數。', 1)])
  const next = item(`第 4 步。第二天，紅茶賣出的杯數是奶茶的 2 倍，兩種飲料一共收了 ${T4} 元，價錢不變。設紅茶 x 杯、奶茶 y 杯，第一式是 x = 2y，第二式是 ${r}x + ${m}y = ${T4}。第二天賣出幾杯奶茶？寫整數，不用寫單位。`, [
    S('把第一式代進第二式', `${r} × 2y + ${m}y = ${T4}，也就是 ${2 * r}y + ${m}y = ${T4}。`, I(2 * r), '第二式的 x 換成 2y，再乘以 x 的係數。', `把 x 換成 2y 以後，${r}x 變成幾個 y？`),
    S('合併 y 的項', `${2 * r}y + ${m}y = ${2 * r + m}y。所以 ${2 * r + m}y = ${T4}。`, I(2 * r + m), '把兩個係數相加。', '合併以後，y 的係數是多少？'),
    S('兩邊同時除以係數', `${T4} ÷ ${2 * r + m} = ${y4}。驗算：紅茶 ${2 * y4} 杯，${r} × ${2 * y4} + ${m} × ${y4} = ${T4}。`, I(y4, '杯'), '兩邊同時除以 y 的係數。')],
  R(0, '第 4 步為什麼用代入消去法比較快？', ['第一式已經寫成 x 等於什麼', '第二天賣得比較多', '加減消去法不能用'], '第一式已經是 x = 2y，可以直接把第二式的 x 換掉。不用再乘、再相減。'),
  ['第一式告訴我們 x 等於什麼。把它代進第二式。', '代入以後只剩 y，合併再除以係數。'],
  [E('red', '寫成紅茶的杯數', 2 * y4, '這是紅茶的杯數。題目問的是奶茶。', 2), pos(T4 / (r + m), 'no_double', '代入時沒有乘以二', '紅茶的杯數是奶茶的兩倍。代入時要乘以二。', 0)])
  return { params: { r, m, x0, y0, y4 }, context: `園遊會上，班上的飲料攤賣紅茶和奶茶。紅茶一杯 ${r} 元，奶茶一杯 ${m} 元。收攤後只記得一共賣了幾杯、收了多少錢，想算出兩種飲料各賣幾杯。`, items: [[1, sys], [2, cut], [2, cups], [2, next]] }
})
export const unit = U
