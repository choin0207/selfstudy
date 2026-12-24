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
init('math7', 7, '一元一次方程式', '把情境寫成方程式，再用等量公理解出未知數。', ['解方程式', '由情境列式'], ['A-7-2', 'A-7-3'], [
  { up: '等號兩邊都有 x，或答案是負數。', down: '先做只要一步就能解的方程式。' },
  { up: '兩個量都在變，或要先用 x 表示另一個量。', down: '先做「幾倍加多少等於總數」的情境。' }])

K('方程式和解', ['含有未知數的等式叫方程式。', '未知數常用 x 表示，就是還不知道的數。', '讓等號兩邊相等的那個數，叫方程式的解。', '例如 x + 3 = 8 的解是 5，因為 5 + 3 = 8。'],
  ['哪一個數是 2x + 1 = 9 的解？', '把 4 代進去：2 × 4 + 1 = 9，等號成立。', '4', ['5', '2 × 5 + 1 = 11，不等於 9。'], ['8', '8 是 9 − 1。還要再除以 2。']])
K('等量公理：兩邊做相同的事', ['等號兩邊同加、同減、同乘、同除以一個不是 0 的數，等號仍然成立。', '這叫等量公理。', '解方程式就是用它，一步一步讓 x 單獨留在一邊。'],
  ['x + 7 = 12。要讓 x 單獨留在左邊，要怎麼做？', '左邊多了 + 7，所以兩邊同減 7：x = 12 − 7 = 5。',
    '兩邊同減 7', ['兩邊同加 7', '加 7 以後左邊變成 x + 14，x 沒有單獨留下。'], ['只有左邊減 7', '只改一邊，兩邊就不相等了。']],
  { figurative: { text: '等號像天平。', literal: '意思是：等號左邊和右邊的值一樣大。兩邊做相同的事，還是一樣大。' } })
K('兩步的方程式：先加減，後乘除', ['解 3x + 4 = 19 要兩步。', '先用加減，把沒有 x 的數移走。', '再用乘除，把 x 前面的數變成 1。', '每一步兩邊都做相同的事。最後代回原式檢查。'],
  ['解 2x − 6 = 10。第一步兩邊要做什麼？', '左邊是減 6，所以兩邊同加 6，得到 2x = 16。',
    '兩邊同加 6', ['兩邊同減 6', '左邊已經是減 6。再減 6 會變成 2x − 12。'], ['兩邊同除以 6', '6 不是 x 前面的數。先把 − 6 移走。']],
  { steps: ['兩邊同減 4：3x = 15。', '兩邊同除以 3：x = 5。', '檢查：3 × 5 + 4 = 19，等號成立。'] })
K('生活例子：把題目寫成方程式', ['小安買 3 枝相同的筆和 1 本 20 元的筆記本，一共付 65 元。', '一枝筆幾元？', '把不知道的量設成 x，再照題目的話寫成等式。'],
  ['同一個情境，如果一共付 80 元，方程式是哪一個？', '筆的錢 3x 加筆記本 20 元，等於總價 80 元。',
    '3x + 20 = 80', ['3x = 80', '漏了筆記本的 20 元。'], ['x + 20 = 80', '筆有 3 枝，筆的錢是 3x，不是 x。']],
  { steps: ['設一枝筆 x 元。3 枝筆是 3x 元。', '筆的錢加筆記本的錢等於總價：3x + 20 = 65。', '解：3x = 45，x = 15。一枝筆 15 元。'] })
K('最常見的錯，什麼時候用', ['最常見的錯是只改一邊，或把加減弄反。', '例如把 x + 5 = 12 寫成 x = 12 + 5。', '檢查方法：把答案代回原式，看等號成不成立。', '題目有不知道的數，又能寫出相等關係時，就列方程式。'],
  ['小明解 x − 4 = 10，得到 x = 6。代回原式檢查，結果是什麼？', '6 − 4 = 2，不等於 10。正確是兩邊同加 4，x = 14。',
    '6 − 4 = 2，不等於 10，所以答案錯', ['6 − 4 = 10，等號成立', '6 − 4 是 2，不是 10。'], ['不用代回，因為計算沒有錯', '10 − 4 = 6 的計算沒錯，但做法錯了。代回才看得出來。']])

const V = v => ({ type: 'int', value: v, var: 'x' })
const sg = n => n < 0 ? ` − ${-n}` : ` + ${n}`
const WHY_BOTH = R(0, '為什麼兩邊要做相同的事？', ['兩邊原本相等，做相同的事後仍然相等', '只改左邊的話，x 的值會變成原來的兩倍', '兩邊都要讓 x 消失，才能留下數字'], '等量公理：等號兩邊同加、同減、同乘、同除以相同的數（除數不是 0），等號仍然成立。')
// Solve a*x + b = c (minus=false) or a*x - b = c (minus=true).
function solve2(prompt, a, b, c, minus) {
  const r = minus ? c + b : c - b, x = r / a
  return item(prompt + '寫整數，可以只寫數字。', [
    S(minus ? `兩邊同加 ${b}，寫出右邊的值` : `兩邊同減 ${b}，寫出右邊的值`, `${a}x = ${c} ${minus ? '+' : '−'} ${b} = ${r}。`, I(r), minus ? '左邊是減，所以兩邊用加的。' : '左邊是加，所以兩邊用減的。', `${a}x ${minus ? '−' : '+'} ${b} = ${c} 的兩邊同${minus ? '加' : '減'} ${b}，右邊變成多少？`),
    S(`兩邊同除以 ${a}`, `x = ${r} ÷ ${a} = ${x}。檢查：${a} × ${x} ${minus ? '−' : '+'} ${b} = ${c}。`, V(x), '把上一步右邊的值除以 x 前面的數。')],
  R(0, minus ? '為什麼第一步是兩邊「同加」？' : '為什麼第一步是兩邊「同減」？', minus ? ['左邊是減，加回相同的數才剩下 x 項', '右邊的數比較小，要加大才夠除以 x 前面的數', '移到右邊的數都要變成加的，和原來無關'] : ['左邊是加，減掉相同的數才剩下 x 項', '右邊的數比較大，要先減小才好除以 x 前面的數', '移到右邊的數都要變成減的，和原來無關'], '要讓 x 項單獨留在左邊，就做相反的運算：加用減抵銷，減用加抵銷。兩邊都要做。'),
  ['先把沒有 x 的數移走。用相反的運算，兩邊都做。', '再把兩邊同除以 x 前面的數。', '算完把答案代回原式檢查。'],
  [E('sign_error', '加減弄反', fr(minus ? c - b : c + b, a), '要用相反的運算：加用減抵銷，減用加抵銷。', 0),
    E('not_divided', '沒有除以 x 前面的數', r, '這是 x 項的值。還要兩邊同除以 x 前面的數。', 1),
    E('divided_one_side', '只除了一部分', fr(c, a), '要先把沒有 x 的數移走，再除。', 0)])
}
// Solve a*x + b = c*x + d with a > c.
function solveBoth(prompt, a, b, c, d) {
  const k = a - c, r = d - b, x = r / k
  return item(prompt + '寫整數，可以只寫數字。答案是負數時，前面寫 -。', [
    S(`兩邊同減 ${c}x，寫出左邊 x 前面的數`, `${a}x − ${c}x = ${k}x。式子變成 ${k}x${sg(b)} = ${d}。`, I(k), '把兩邊的 x 項相減。', `兩邊同減 ${c}x，左邊的 ${a}x 變成幾 x？寫 x 前面的數。`),
    S(`兩邊同減 ${b}，寫出右邊的值`, `${k}x = ${d} − ${b} = ${r}。`, I(r), '右邊減掉左邊那個沒有 x 的數。', `兩邊同減 ${b}，右邊的 ${d} 變成多少？`),
    S(`兩邊同除以 ${k}`, `x = ${r} ÷ ${k} = ${x}。`, V(x), '把上一步右邊的值除以 x 前面的數。')],
  R(0, '為什麼要先把右邊的 x 項移走？', ['x 只留在一邊，才能算出 x 是多少', '等號右邊只能放數字，不能出現未知數', '先移走 x 項，右邊的常數才會變成 0'], '兩邊都有 x 時，先用等量公理兩邊同減相同的 x 項，讓 x 只出現在一邊。'),
  ['先讓 x 只出現在等號的一邊。', '再把沒有 x 的數移到另一邊。', '最後同除以 x 前面的數。'],
  [E('not_divided_first', '沒有除以 x 前面的數', r, '這是 x 項的值。還要兩邊同除以 x 前面的數。', 2),
    { ...E('sign_flipped', '答案的正負號寫反', -x, '檢查最後一步的除法：被除數是正的還是負的？', 2), neg: true },
    Number.isInteger((d + b) / k) && { ...E('sign_error', '常數加減弄反', (d + b) / k, '左邊是加，移走時兩邊要同減。', 1), neg: true },
    Number.isInteger(r / (a + c)) && { ...E('added_x_terms', 'x 項用成相加', r / (a + c), '右邊的 x 項移走時，兩邊要同減，不是相加。', 0), neg: true },
    E('not_divided', '沒有除以 x 前面的數', r, '這是 x 項的值。還要兩邊同除以 x 前面的數。', 2)])
}
// Pick the equation for "a times x plus b equals c" style stories. opts[0] is correct.
function pickEq(prompt, a, b, c, lead, why) {
  const opts = [`${a}x + ${b} = ${c}`, `${a}x = ${c} + ${b}`, `x + ${b} = ${c}`, `${a + b}x = ${c}`]
  return item(prompt, [
    S(lead, why, I(a), undefined, '照題目列方程式，x 的前面要寫幾？'),
    S('選出和題目意思相同的方程式', `${a}x 加上 ${b}，等於 ${c}。`, C(opts, 0))],
  R(1, `為什麼不是 ${a + b}x = ${c}？`, [`${b} 是固定的量，不會跟著 x 變多`, `${a} 和 ${b} 的單位不同，所以不能寫在同一邊`, `x 前面的數要用乘的，應該寫成 ${a * b}x`], `只有 ${a} 份的量會乘上 x。${b} 是固定加上去的，不能和 ${a} 合在一起乘 x。`),
  ['先找出哪個量會跟著 x 變多，哪個量是固定的。', '跟著 x 變多的量寫成幾 x，固定的量用加的，合起來等於總數。'],
  [E('moved_wrong', '固定的量放錯邊', 1, '固定的量和 x 項在同一邊相加，合起來才是總數。', 1),
    E('dropped_factor', '漏了倍數', 2, '有好幾份時，要寫成幾 x，不是只寫 x。', 0),
    E('merged', '把固定的量也乘上 x', 3, '固定的量不會跟著 x 變多，不能併到 x 前面。', 1)])
}
// Story: a*x + b = c. Steps: pick equation, subtract, divide.
function story(prompt, a, b, c, unit, xName, fixName) {
  const x = (c - b) / a, opts = [`${a}x + ${b} = ${c}`, `${a}x = ${c} + ${b}`, `x + ${b} = ${c}`]
  return item(prompt + '寫整數，不用寫單位。', [
    S('列出方程式', `${xName}是 ${a}x，${fixName}是 ${b}，合起來是 ${c}。`, C(opts, 0), undefined, '哪一個方程式符合題目？'),
    S(`兩邊同減 ${b}，寫出右邊的值`, `${a}x = ${c} − ${b} = ${c - b}。`, I(c - b), '把固定的量從總數裡減掉。', `${a}x + ${b} = ${c} 的兩邊同減 ${b}，右邊變成多少？`),
    S(`兩邊同除以 ${a}`, `x = ${c - b} ÷ ${a} = ${x}。`, I(x, unit), '把上一步的值除以 x 前面的數。')],
  R(1, `為什麼先減掉 ${b}？`, ['總數裡有固定的量，拿掉後才是 x 項', '題目裡比較晚出現的數，要先處理', '減法和除法一起出現時，規定先減後除'], `總數裡包含固定的 ${b}。減掉它以後，剩下的就是 ${a}x。`),
  ['把不知道的量設成 x。', '跟著 x 變多的量加上固定的量，等於總數。', '先減掉固定的量，再除以 x 前面的數。'],
  [E('ignored_fixed', '沒有減掉固定的量', fr(c, a), '總數裡包含固定的量。先把它減掉，再除。', 1),
    E('added_fixed', '把固定的量加上去', fr(c + b, a), '固定的量已經算在總數裡。要用減的。', 1),
    E('not_divided', '沒有除以 x 前面的數', c - b, '這是全部 x 項的量。還要除以 x 前面的數。', 2)])
}

T('s1.d1', 1, 1, false, rng => {
  const kind = rng.int(0, 2), a = rng.int(2, 9), x0 = rng.int(2, 12), x = kind === 1 ? x0 + a : x0, b = kind === 0 ? x + a : kind === 1 ? x - a : a * x
  const eq = [`x + ${a} = ${b}`, `x − ${a} = ${b}`, `${a}x = ${b}`][kind]
  const ops = [[`兩邊同減 ${a}`, `兩邊同加 ${a}`, `兩邊同除以 ${a}`], [`兩邊同加 ${a}`, `兩邊同減 ${a}`, `兩邊同乘以 ${a}`], [`兩邊同除以 ${a}`, `兩邊同減 ${a}`, `兩邊同乘以 ${a}`]][kind]
  const work = [`x = ${b} − ${a} = ${x}。`, `x = ${b} + ${a} = ${x}。`, `x = ${b} ÷ ${a} = ${x}。`][kind]
  const it = item(`解方程式 ${eq}。x 是多少？寫整數，可以只寫數字。答案是負數時，前面寫 -。`, [
    S('選出兩邊要做的事', ['左邊是加，用減的抵銷。', '左邊是減，用加的抵銷。', `左邊是 x 乘以 ${a}，用除的抵銷。`][kind], C(ops, 0), undefined, `要解 ${eq}，兩邊要做什麼？`),
    S('算出 x', work, V(x), '把右邊的數做上一步選的運算。')],
  WHY_BOTH, ['看 x 旁邊多了什麼運算。', '用相反的運算抵銷它，兩邊都要做。'],
  [E('same_operation', '沒有用相反的運算', kind === 0 ? b + a : kind === 1 ? b - a : b * a, '要用相反的運算：加用減抵銷，減用加抵銷，乘用除抵銷。', 0),
    E('wrong_operation', '乘除和加減弄混', kind === 2 ? b - a : fr(b, a), 'x 和這個數是什麼運算，就用它的相反運算。', 0)])
  return { params: { kind, a, x }, ...it }
})
T('s1.d2.a', 1, 2, false, rng => {
  const a = rng.int(2, 7), x = rng.int(2, 9), b = rng.int(1, 12), minus = rng.int(0, 1) === 1, c = minus ? a * x - b : a * x + b
  return { params: { a, x, b, minus }, ...solve2(`解方程式 ${a}x ${minus ? '−' : '+'} ${b} = ${c}。x 是多少？`, a, b, c, minus) }
})
T('s1.d2.b', 1, 2, true, rng => {
  const a = rng.int(2, 5), x = rng.pick([10, 15, 20, 25, 30, 40, 50]), b = rng.pick([5, 10, 20, 30]), c = a * x + b
  return { params: { a, x, b }, ...solve2(`天平左邊放 ${a} 個一樣重的砝碼和一個 ${b} 公克的鐵塊，右邊放 ${c} 公克，天平平衡。設一個砝碼重 x 公克，可以寫成 ${a}x + ${b} = ${c}。x 是多少？`, a, b, c, false) }
})
T('s1.d3.a', 1, 3, false, rng => {
  const c = rng.int(2, 4), a = c + rng.int(2, 5), x = rng.pick([-6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7, 8]), b = rng.int(1, 9), d = (a - c) * x + b
  return { params: { a, b, c, x }, ...solveBoth(`解方程式 ${a}x + ${b} = ${c}x${sg(d)}。x 是多少？`, a, b, c, d) }
})
T('s1.d3.b', 1, 3, true, rng => {
  const err = rng.int(0, 2), a = rng.int(2, 6), b = rng.int(1, 3), k = rng.int(4, 9)
  // Line 1 right side shown, and the value shown for x in line 2.
  const c = err === 1 ? a * k - b : a * k + b, line1 = err === 1 ? c + b : c - b, line2 = err === 2 ? line1 - a : line1 / a
  const opts = ['第 1 行', '第 2 行', '兩行都沒有錯'], v = [2, 0, 1][err]
  const it = item(`小明解 ${a}x + ${b} = ${c}。第 1 行：${a}x = ${line1}。第 2 行：x = ${line2}。哪一行最先出錯？`, [
    S(`自己算：兩邊同減 ${b} 後，右邊是多少`, `${c} − ${b} = ${c - b}。` + (err === 1 ? `小明寫 ${line1}，他用成加法。` : '小明的第 1 行正確。'), I(c - b), '左邊是加，所以兩邊同減。', `${a}x + ${b} = ${c} 的兩邊同減 ${b}，右邊是多少？`),
    S('對照小明的兩行，選出答案', err === 1 ? '第 1 行就錯了。' : err === 2 ? `第 2 行應該是 ${line1} ÷ ${a} = ${line1 / a}。小明用成減法。` : `第 2 行 ${line1} ÷ ${a} = ${line2}，也正確。`, C(opts, v))],
  R(0, '檢查別人的解法時，為什麼要自己重算每一行？', ['每一行都由上一行得到，逐行對才找得到錯', '別人的解法通常第一行就錯，所以要從頭算', '最後一行的答案對了，中間每一行就都對'], '解方程式的每一行都是從上一行用等量公理得到的。一行一行對照，才知道錯從哪裡開始。'),
  ['自己算第一行：把沒有 x 的數移走後，右邊是多少？', '第一行正確的話，再檢查第二行有沒有用除法。'],
  [0, 1, 2].filter(i => i !== v).map(i => E(['line1', 'line2', 'no_error'][i], ['以為第 1 行錯', '以為第 2 行錯', '以為沒有錯'][i], i, ['第一行要兩邊同減。自己算一次，再和小明的數字比。', '先檢查第一行。第二行要用除法，自己算一次再比。', '兩行都自己重算一次，再和小明寫的數字比。'][i], i === 1 ? 1 : 0)))
  return { params: { err, a, b, k }, ...it }
})

T('s2.d1', 2, 1, false, rng => {
  const a = rng.int(2, 6), b0 = rng.int(2, 8), b = b0 >= a ? b0 + 1 : b0, c = a * rng.int(2, 9) + b
  return { params: { a, b, c }, ...pickEq(`一個數的 ${a} 倍再加 ${b}，等於 ${c}。設這個數是 x。哪一個方程式正確？`, a, b, c, 'x 的前面要寫幾', `「${a} 倍」寫成 ${a}x。`) }
})
T('s2.d2.a', 2, 2, false, rng => {
  const a = rng.int(2, 6), x = rng.pick([8, 10, 12, 15, 18, 20, 25]), b = rng.pick([15, 20, 30, 35, 40]), c = a * x + b
  return { params: { a, x, b }, ...story(`小安買了 ${a} 枝相同的筆和 1 本 ${b} 元的筆記本，一共付 ${c} 元。設一枝筆 x 元。一枝筆是幾元？`, a, b, c, '元', `${a} 枝筆的錢`, '筆記本的錢') }
})
T('s2.d2.b', 2, 2, true, rng => {
  const a = rng.pick([20, 25, 30]), x = rng.int(2, 9), b = rng.pick([70, 85, 100]), c = a * x + b
  return { params: { a, x, b }, ...story(`計程車起跳價是 ${b} 元，之後每公里加 ${a} 元。小美付了 ${c} 元。設起跳後又坐了 x 公里。x 是多少？`, a, b, c, '公里', '每公里加的車費', '起跳價') }
})
T('s2.d3.a', 2, 3, false, rng => {
  const p = rng.pick([10, 20, 30]), q = rng.pick([10, 20]), x = rng.int(2, 8), B0 = rng.pick([50, 100, 150]), A0 = B0 + (p + q) * x
  const opts = [`${A0} − ${p}x = ${B0} + ${q}x`, `${A0} + ${p}x = ${B0} − ${q}x`, `${A0} − ${p}x = ${B0} − ${q}x`]
  const it = item(`哥哥有 ${A0} 元，每天花 ${p} 元。弟弟有 ${B0} 元，每天存 ${q} 元。設 x 天後兩人的錢一樣多。x 是多少？寫整數，不用寫單位。`, [
    S('列出方程式', `x 天後哥哥有 ${A0} − ${p}x 元，弟弟有 ${B0} + ${q}x 元。兩邊相等。`, C(opts, 0), undefined, '哪一個方程式符合題目？'),
    S(`兩邊同加 ${p}x，寫出右邊 x 前面的數`, `右邊變成 ${B0} + ${q}x + ${p}x = ${B0} + ${p + q}x。`, I(p + q), '把兩個 x 項加起來。', `兩邊同加 ${p}x，右邊變成 ${B0} 加幾 x？寫 x 前面的數。`),
    S(`兩邊同減 ${B0}，寫出左邊的值`, `${A0} − ${B0} = ${A0 - B0}。式子變成 ${A0 - B0} = ${p + q}x。`, I(A0 - B0), '用哥哥原本的錢減弟弟原本的錢。', `${A0} = ${B0} + ${p + q}x 的兩邊同減 ${B0}，左邊變成多少？`),
    S(`兩邊同除以 ${p + q}`, `x = ${A0 - B0} ÷ ${p + q} = ${x}。`, I(x, '天'), '把上一步的值除以 x 前面的數。')],
  R(0, '哥哥的錢為什麼寫成「減」？', ['哥哥每天花錢，他的錢會一天比一天少', '哥哥的錢比較多，多的人用減的', '左邊的人用減的，右邊用加的'], '花錢是減少，存錢是增加。哥哥每天少一些，所以用減的；弟弟每天多一些，所以用加的。'),
  ['用 x 分別寫出 x 天後兩個人的錢。', '花錢用減的，存錢用加的。兩邊相等。', '把 x 項集中到同一邊，再解。'],
  [E('own_money_only', '用哥哥的錢直接除', fr(A0, p), '要看的是兩人相差的錢，不是哥哥全部的錢。', 2),
    p !== q && E('subtracted_rates', '每天的變化用成相減', fr(A0 - B0, Math.abs(p - q)), '一個人變少、一個人變多，兩人每天拉近的錢要相加。', 1),
    E('one_rate', '只算了哥哥花的錢', fr(A0 - B0, p), '弟弟每天也在存錢。兩個人的變化都要算。', 1),
    E('not_divided', '寫成相差的錢', A0 - B0, '這是兩人原本相差的錢。還要除以每天拉近的錢。', 3)])
  return { params: { p, q, x, B0 }, ...it }
})
T('s2.d3.b', 2, 3, true, rng => {
  const x = rng.int(3, 12), k = rng.int(2, 8), P = 2 * (2 * x + k)
  const opts = [`2(x + x + ${k}) = ${P}`, `x + x + ${k} = ${P}`, `2x + ${k}x = ${P}`]
  const it = item(`長方形的長比寬多 ${k} 公分，周長是 ${P} 公分。設寬是 x 公分。寬是幾公分？寫整數，不用寫單位。`, [
    S('列出方程式', `寬是 x，長是 x + ${k}。周長是長加寬的 2 倍。`, C(opts, 0), undefined, '哪一個方程式符合題目？'),
    S('兩邊同除以 2，寫出右邊的值', `x + x + ${k} = ${P} ÷ 2 = ${P / 2}。也就是 2x + ${k} = ${P / 2}。`, I(P / 2), '周長的一半是長加寬。', `2(x + x + ${k}) = ${P} 的兩邊同除以 2，右邊變成多少？`),
    S(`兩邊同減 ${k}，寫出右邊的值`, `2x = ${P / 2} − ${k} = ${P / 2 - k}。`, I(P / 2 - k), '把多出來的長度減掉。', `2x + ${k} = ${P / 2} 的兩邊同減 ${k}，右邊變成多少？`),
    S('兩邊同除以 2', `x = ${P / 2 - k} ÷ 2 = ${x}。檢查：寬 ${x}、長 ${x + k}，周長 2 × ${2 * x + k} = ${P}。`, I(x, '公分'), '剩下的是兩個寬。')],
  R(0, '為什麼長寫成 x + ' + k + '？', ['長比寬多，所以是寬再加上多的部分', '周長比長多，所以長要加上多出來的數', '長和寬不能用同一個字母，所以要加數字'], '題目說長比寬多。寬設成 x 以後，長就可以用 x 表示，整題只有一個未知數。'),
  ['先用 x 表示長。', '周長是長加寬的兩倍。', '解出 x 以後，代回去算周長檢查。'],
  [E('forgot_double', '周長沒有除以二', fr(P - k, 2), '周長有兩個長和兩個寬。長加寬只是周長的一半。', 1),
    E('gave_length', '寫成長', x + k, '這是長。題目問的是寬。', 3),
    E('ignored_extra', '沒有減掉多出的長度', fr(P, 4), '長比寬多，四邊不一樣長，不能直接平分。', 2)])
  return { params: { x, k }, ...it }
})

const o1 = ['兩邊同減 7', '兩邊同加 7', '兩邊同除以 7', '只在左邊減 7']
B('s1.b1', 1, 1, false, item('x + 7 = 12。要讓 x 單獨留在左邊，而且等號仍然成立，要怎麼做？', [
  S('找出左邊除了 x 以外，還加了多少', '左邊是 x + 7，多加了 7。', I(7), undefined, '左邊除了 x 以外，還加了多少？'),
  S('用相反的運算，兩邊都做', '加 7 用減 7 抵銷。兩邊同減 7，得到 x = 5。', C(o1, 0))],
WHY_BOTH, ['x 的旁邊多了一個加法。', '加法用減法抵銷，而且等號兩邊都要做。'],
[E('same_operation', '沒有用相反的運算', 1, '再加一次，左邊的數會更大，x 沒有單獨留下。', 1),
  E('wrong_operation', '乘除和加減弄混', 2, '左邊是加法。加法要用減法抵銷。', 1),
  E('one_side', '只改一邊', 3, '只改一邊，等號兩邊就不相等了。', 1)]))
const o2 = ['2x + 1 = 7', 'x − 3 = 0', '3x = 6', 'x + 3 = 3', '10 − x = 7']
B('s1.b2', 1, 2, false, item('哪些方程式的解是 x = 3？選出全部。', [
  S('把 3 代入 2x + 1，算出左邊的值', '2 × 3 + 1 = 7，和右邊相等。', I(7), undefined, '把 x = 3 代入 2x + 1，值是多少？'),
  S('每一個都代入 3，選出等號成立的', '3 − 3 = 0 成立。10 − 3 = 7 成立。3 × 3 = 9 不是 6。3 + 3 = 6 不是 3。', M(o2, [0, 1, 4]))],
R(1, '為什麼用「代入」就能判斷？', ['解的意思就是代進去以後讓等號成立的數', '代入只能排除錯的，還要再解一次', '3 是奇數，右邊是奇數才成立'], '方程式的解，就是讓等號兩邊相等的數。代進去成立就是解，不成立就不是。'),
['把 x 換成三，算出等號左邊。', '左邊和右邊相等的才選。'],
[E('picked_3x', '選到 3x = 6', [0, 1, 2], '有一個式子代入後，左邊比右邊大。每個都要算。', 1),
  E('picked_x_plus_3', '選到 x + 3 = 3', [0, 1, 3], '有一個式子代入後，左邊比右邊大。每個都要算。', 1)]))
const o3 = ['兩邊同除以 4，得到 x = 4', '代回檢查：4 × 4 − 6 = 10', '寫下原式 4x − 6 = 10', '兩邊同加 6，得到 4x = 16']
B('s1.b3', 1, 2, true, item('把解 4x − 6 = 10 的四個步驟排成正確的順序。', [
  S('決定寫下原式後，先做哪一個運算', '先用加減把 − 6 移走，再用除法。', C(['兩邊同加 6', '兩邊同除以 4', '兩邊同減 6'], 0), undefined, '寫下原式後，先做哪一個運算？'),
  S('排出全部順序', '原式，同加 6，同除以 4，最後代回檢查。', O(o3, [2, 3, 0, 1]))],
R(0, '為什麼先加 6，再除以 4？', ['先移走沒有 x 的數，x 項才單獨留在左邊', '6 比 4 大，解方程式要從比較大的數開始處理', '− 6 離等號比較近，離等號近的要先處理'], '先同加 6，左邊只剩 4x，再同除以 4 就得到 x。這就是概念卡說的「先加減，後乘除」。如果先除，− 6 也要除以 4，會出現分數，比較容易錯。'),
['先加減，後乘除。', '檢查是最後一步。'],
[E('divide_first', '先做除法', [2, 0, 3, 1], '先把沒有 x 的數移走，再除以 x 前面的數。', 0),
  E('check_early', '太早檢查', [2, 3, 1, 0], '要先算出 x，才能代回去檢查。', 1)]))
const o4 = ['左邊是加 5，他卻在右邊也加 5', '12 + 5 的加法算錯了，和應該是 7', 'x 前面有 1，兩邊應該同除以 5', '沒有錯，把 17 代回去等號會成立']
B('s1.b4', 1, 3, false, item('小明解 x + 5 = 12，寫成 x = 12 + 5 = 17。他錯在哪裡？', [
  S('把 17 代回原式，算出左邊的值', '17 + 5 = 22，不等於 12。所以 17 不是解。', I(22), undefined, '把 x = 17 代入 x + 5，值是多少？'),
  S('找出錯的原因', '左邊加 5，要兩邊同減 5：x = 12 − 5 = 7。', C(o4, 0))],
R(0, '代回後得到 22，說明什麼？', ['左邊不等於右邊的 12，17 不是解', '代回得到的 22 才是這題真正的答案', '17 是對的，是原來的方程式寫錯了'], '解一定會讓等號成立。代回後兩邊不相等，就知道這個數不是解。'),
['把小明的答案代回原式看看。', '加法要用什麼運算抵銷？'],
[E('arithmetic', '以為加法算錯', 1, '加法的計算是對的。問題在他選的運算。', 1),
  E('wrong_operation', '以為要用除法', 2, '左邊是加法。加法用減法抵銷。', 1),
  E('no_error', '以為沒有錯', 3, '把他的答案代回原式，左邊和右邊不相等。', 0)]))
const o5 = ['小安原本有幾顆', '小美給了他幾顆', '最後一共有幾顆', '小美給了幾次']
B('s2.b1', 2, 1, false, item('小安有一些彈珠。小美給他 5 顆以後，他一共有 12 顆。列方程式 x + 5 = 12 時，x 代表什麼？', [
  S('找出題目裡已經知道的數有幾個', '給了 5 顆、一共 12 顆，兩個數都知道。', I(2), undefined, '題目裡已經知道的數有幾個？'),
  S('選出還不知道的量', '「有一些彈珠」沒有說幾顆，這就是未知數 x。', C(o5, 0))],
R(1, '為什麼 x 不是「最後一共有幾顆」？', ['總數題目已經說是 12，不用設未知數', '總數是最後才知道的，不能放在等號左邊', '未知數只能代表比較小的那個量'], '未知數是題目沒有告訴我們、要去求的量。已經知道的數直接寫數字。'),
['x 是還不知道的量。', '找找看題目裡哪個量只說「一些」。'],
[E('known_as_unknown', '把已知的量當未知數', 1, '這個量題目已經說了是幾顆。', 1),
  E('known_as_unknown', '把已知的量當未知數', 2, '這個量題目已經說了是幾顆。', 1),
  E('not_in_story', '選到題目沒有的量', 3, '題目沒有提到次數。看方程式裡 x 加上什麼。', 1)]))
const o6 = ['3 枝筆的總價', '1 枝筆的價錢', '1 本筆記本的價錢', '買的筆有幾枝']
B('s2.b2', 2, 2, false, item('「3 枝相同的筆和 1 本 20 元的筆記本，一共 65 元。」設一枝筆 x 元，列成 3x + 20 = 65。式子裡的 3x 代表什麼？', [
  S('寫出買了幾枝筆', '題目說 3 枝。', I(3), undefined, '買了幾枝筆？'),
  S('想 3 乘以 x 的意思', 'x 是一枝的價錢。3 枝就是 3 個 x，也就是 3 枝筆一共的價錢。', C(o6, 0))],
R(1, '為什麼 3x 不是「1 枝筆的價錢」？', ['1 枝是 x 元，3x 是 3 枝的錢', '3x 的意思是 3 加 x，也就是 x 元再多 3 元', 'x 是筆的枝數，3x 才是 1 枝的價錢'], 'x 已經代表 1 枝筆的價錢。3x 是 3 乘以 x，代表 3 枝合起來的價錢。'),
['先確認 x 代表什麼。', '再想數字乘以 x 是什麼意思。'],
[E('single_price', '和 x 的意思弄混', 1, '一枝的價錢是 x 本身。前面多了一個乘數，意思就不同。', 1),
  E('fixed_part', '選到固定的量', 2, '筆記本的價錢在式子裡是另一項。', 1),
  E('count', '選到枝數', 3, '枝數只是 x 前面的數，不是整個項。', 1)]))
const o7 = ['買 2 杯同價的飲料，加 3 元的袋子，一共 15 元', '一個數的 2 倍多 3 是 15', '2 個人各付 3 元，一共 15 元', '繩子剪下 2 段一樣長的，還剩 3 公分，原長 15 公分']
B('s2.b3', 2, 2, true, item('哪些情境可以列成 2x + 3 = 15？選出全部。', [
  S('數一數有幾個情境是「2 份相同的未知量，再加固定的 3，合起來 15」', '飲料、一個數的 2 倍、繩子，共 3 個。', I(3), undefined, '有幾個情境是「2 份相同的未知量，再加 3，合起來 15」？'),
  S('選出這些情境', '「2 個人各付 3 元」是 2 × 3，裡面沒有未知量加 3。', M(o7, [0, 1, 3]))],
R(1, '繩子的情境為什麼也可以？', ['2 段是 2x，剩下的 3 公分是固定的量', '繩子的單位是公分，和 15 公分的單位相同', '題目裡出現 2、3、15，就可以這樣列'], '兩段各 x 公分是 2x，加上剩下的 3 公分，等於原長 15 公分。結構和 2x + 3 = 15 相同。'),
['2x 表示有兩份一樣的未知量。', '加 3 表示還有一個固定的量。合起來是 15。'],
[E('picked_each_pay', '選到各付 3 元', [0, 1, 2], '有一個情境是兩個已知的數相乘，沒有未知量。', 1),
  E('picked_each_pay', '選到各付 3 元', [0, 2, 3], '有一個情境是兩個已知的數相乘，沒有未知量。', 1)]))
const o8 = ['分成 7 組', '每組有 7 人', '剩下 7 人', '全班有 7 人']
B('s2.b4', 2, 3, false, item('全班 31 人，每組 4 人，分完還剩 3 人。小明設可以分成 x 組，列出 4x + 3 = 31，解出 x = 7。x = 7 的意思是什麼？', [
  S('把 7 代回檢查，算出 4 × 7 + 3', '4 × 7 + 3 = 31，等號成立。', I(31), undefined, '把 x = 7 代入 4x + 3，值是多少？'),
  S('回到小明設的未知數', '小明設「可以分成 x 組」。所以 x = 7 是分成 7 組。', C(o8, 0))],
R(1, '解出 x 以後，為什麼要回頭看「設 x 是什麼」？', ['x 的意思是自己設的，要照它來回答', 'x 在應用題裡都代表人數', '解出奇數時，要重新設一次未知數'], '同一個數字，設法不同意思就不同。回頭看設的內容，才知道答案的單位和意思。'),
['看小明一開始把什麼設成 x。', '每組的人數題目已經告訴你了。'],
[E('per_group', '和每組人數弄混', 1, '每組的人數題目已經給了。看小明設的是什麼。', 1),
  E('remainder', '和剩下的人數弄混', 2, '剩下的人數題目已經給了。看小明設的是什麼。', 1),
  E('total', '和全班人數弄混', 3, '全班的人數題目已經給了。看小明設的是什麼。', 1)]))

X(1, rng => {
  const c = rng.int(2, 4), a = c + rng.int(2, 4), x = rng.int(2, 8), b = rng.int(1, 9), d = (a - c) * x + b, k = a - c
  const coef = item(`第 1 步。兩邊同減 ${c}x。左邊變成幾 x？寫出 x 前面的數。寫整數。`, [
    S('寫出左邊原本 x 前面的數', `左邊是 ${a}x。`, I(a), undefined, '原式的左邊，x 前面的數是多少？'),
    S(`減掉 ${c}x`, `${a}x − ${c}x = ${k}x。`, I(k), '兩個 x 項前面的數相減。')],
  R(1, '為什麼兩邊同減右邊的 x 項？', ['右邊就沒有 x 了，x 只留在等號的左邊', '兩邊的 x 項會一起消失不見', '右邊的 x 比較少，少的要先減'], '兩邊同減相同的 x 項，等號仍然成立，而且 x 只出現在一邊。'),
  ['兩邊都減掉右邊那個 x 項。', '左邊的 x 項減掉它，看還剩幾個 x。'],
  [E('added', '用成相加', a + c, '是兩邊同減，不是相加。', 1), E('unchanged', '左邊沒有減', a, '兩邊都要減，左邊的 x 項也會變少。', 1)])
  const check = item(`第 4 步。把第 2 步算出的 x = ${x} 代回原式左邊 ${a}x + ${b}。值是多少？寫整數。`, [
    S(`算 ${a} × ${x}`, `${a} × ${x} = ${a * x}。`, I(a * x), undefined, `${a} × ${x} 是多少？`),
    S(`再加 ${b}`, `${a * x} + ${b} = ${a * x + b}。右邊 ${c} × ${x} + ${d} = ${c * x + d}，兩邊相等。`, I(a * x + b), '先乘，後加。')],
  R(1, '代回原式的目的是什麼？', ['確認等號兩邊的值相等，這樣 x 才是解', '把 x 換成數字，可以算出另一個解', '找出 x 前面的數有沒有算對'], '解會讓等號成立。代回後兩邊的值相等，就確認答案正確。'),
  ['把 x 換成上一步的答案。', '先算乘法，再算加法。'],
  [E('added_first', '先加後乘', a * (x + b), '先算乘法，再算加法。', 0), E('no_constant', '沒有加常數', a * x, '乘完以後還要加上後面的數。', 1)])
  const pred = item(`第 3 步。如果把原式右邊的 ${d} 改成 ${d + k}，其他不變，新的 x 是多少？寫整數，可以只寫數字。`, [
    S(`同樣兩邊同減 ${c}x 和 ${b}，寫出右邊的值`, `${k}x = ${d + k} − ${b} = ${d + k - b}。`, I(d + k - b), '新的右邊常數減掉左邊的常數。', `新的式子兩邊同減 ${c}x 和 ${b}，右邊變成多少？`),
    S(`兩邊同除以 ${k}`, `x = ${d + k - b} ÷ ${k} = ${x + 1}。比原來的解多 1。`, V(x + 1), '把上一步的值除以 x 前面的數。')],
  R(1, `右邊多了 ${k}，為什麼解只多 1？`, ['多出來的量還要除以 x 前面的數', `右邊每改一次，解就固定多 1，和 ${k} 無關`, '左邊的常數沒變，所以解最多只能多 1'], `化簡後是 ${k}x 等於一個數。這個數多了 ${k}，除以 ${k} 以後，x 只多 1。`),
  ['做法和前兩步相同，只是右邊的常數變了。', '先整理成幾 x 等於一個數，再除。'],
  [E('unchanged', '以為解不變', x, '右邊的數變大了，解也會跟著改變。重新算一次。', 0), E('added_all', '把增加的量直接加到解', x + k, '增加的量還要除以 x 前面的數。', 1)])
  return { params: { a, b, c, x }, context: `一步一步解方程式 ${a}x + ${b} = ${c}x + ${d}，最後代回檢查。`, items: [
    [1, coef],
    [1, solve2(`第 2 步。上一步得到 ${k}x + ${b} = ${d}。先同減 ${b}，再同除以 ${k}。x 是多少？`, k, b, d, false)],
    [1, pred],
    [1, check]] }
})
X(2, rng => {
  // minus: a*x - b = c, otherwise a*x + b = c. Xiaoming repeats the same operation instead of the inverse and gets w.
  const minus = rng.int(0, 1) === 1, a = rng.int(2, 6), t = rng.int(1, 3), b = a * t, w = rng.int(2 * t + 2, 2 * t + 8)
  const c = minus ? a * w + b : a * w - b, x = minus ? w + 2 * t : w - 2 * t, op = minus ? '−' : '+', inv = minus ? '加' : '減', same = minus ? '減' : '加'
  const eq = `${a}x ${op} ${b} = ${c}`, left = minus ? a * w - b : a * w + b
  const back = item(`第 1 步。把小明的答案 x = ${w} 代回原式左邊 ${a}x ${op} ${b}。值是多少？寫整數。`, [
    S(`算 ${a} × ${w}`, `${a} × ${w} = ${a * w}。`, I(a * w), undefined, `${a} × ${w} 是多少？`),
    S(`再${same} ${b}`, `${a * w} ${op} ${b} = ${left}。右邊是 ${c}，兩邊不相等。`, I(left), '先乘，再做後面的加或減。')],
  R(1, '代回後左邊不等於右邊，表示什麼？', ['小明算出的 x 不是這個方程式的解', '這個方程式沒有解，不會相等', '右邊寫錯了，要改成左邊的值'], '解一定會讓等號成立。不成立就表示解法有錯。'),
  ['把 x 換成小明的答案。', '先算乘法，再算後面的加或減。'],
  [E('wrong_sign', '加減看反', minus ? a * w + b : a * w - b, '看清楚原式左邊是加還是減。', 1), E('no_constant', '沒有算常數', a * w, '乘完以後，還要算後面的常數。', 1)])
  const opts = [`左邊是${same}，要同${inv}，他用成同${same}`, '第一行是對的，第二行的除法算錯', `同${same}是對的，他把 ${c} 抄錯了`]
  const why = item(`第 2 步。小明的第一行把 ${eq} 寫成 ${a}x = ${a * w}。他錯在哪裡？`, [
    S(`自己算：兩邊同${inv} ${b} 後，右邊是多少`, `${c} ${minus ? '+' : '−'} ${b} = ${a * x}。小明寫的是 ${a * w}。`, I(a * x), undefined, `${eq} 的兩邊同${inv} ${b}，右邊是多少？`),
    S('選出錯的原因', `小明算的是 ${c} ${op} ${b}。他把同${inv}做成同${same}。`, C(opts, 0))],
  R(0, `為什麼這裡要同「${inv}」${b}？`, [`左邊是${same} ${b}，做相反的運算才能抵銷`, `右邊的 ${c} 比較大，所以要用${inv}的`, `常數移到右邊時一律用${inv}的`], '要抵銷一個運算，就用相反的運算：加用減抵銷，減用加抵銷。兩邊都要做。'),
  ['看左邊的常數前面是加號還是減號。', '用相反的運算抵銷它。自己算一次右邊，再和小明的數字比。'],
  [E('blame_division', '以為除法算錯', 1, '第一行還沒有用到除法。看第一行右邊的數是怎麼來的。', 1), E('no_error', '以為做法沒有錯', 2, '自己算一次第一行右邊的數，和小明寫的不同。', 0)])
  const diff = item(`第 4 步。正確答案 x = ${x} 和小明的答案 x = ${w} 相差多少？寫整數。`, [
    S('寫出第 3 步算出的正確答案', `正確答案是 x = ${x}。`, I(x), undefined, '第 3 步算出的正確答案 x 是多少？'),
    S('大的減小的', `${Math.max(x, w)} − ${Math.min(x, w)} = ${2 * t}。小明第一行的右邊差了 ${2 * b}，${2 * b} ÷ ${a} 剛好是 ${2 * t}。`, I(2 * t), '用大的答案減小的答案。')],
  R(1, '加減弄反時，右邊為什麼差了「2 個」常數？', ['該加的變成減（或該減的變成加），一來一往差兩倍', '方程式有左右兩邊，所以每個錯都要算兩次', '小明把常數移了兩次，所以差兩個'], '正確的做法和小明的做法，一個加常數、一個減常數。兩個結果相差常數的兩倍。'),
  ['用大的答案減小的答案。', '這一題只要做減法。'],
  [E('added', '用成加法', x + w, '題目問相差多少，用減法。', 1), E('gave_const_gap', '寫成右邊相差的量', 2 * b, '這是第一行右邊相差的量。x 的差還要除以 x 前面的數。', 1)])
  return { params: { minus, a, t, w }, context: `小明解 ${eq}。他寫：${a}x = ${a * w}，所以 x = ${w}。一步一步找出他的錯，再改正。`, items: [
    [1, back], [1, why],
    [1, solve2(`第 3 步。改正小明的做法。解 ${eq}。x 是多少？`, a, b, c, minus)],
    [1, diff]] }
})
X(3, rng => {
  const p = rng.pick([50, 60, 80, 100]), q = p - rng.pick([20, 30]), A0 = rng.pick([100, 150, 200]), w = rng.int(4, 9), C0 = A0 + p * w
  const t = rng.int(2, 6), B0 = A0 + (p - q) * t, same = A0 + p * t
  const meet = item(`第 3 步。小安現在有 ${A0} 元，每週存 ${p} 元。姐姐現在有 ${B0} 元，每週存 ${q} 元。設 x 週後兩人的錢一樣多。x 是多少？寫整數，不用寫單位。`, [
    S('列出方程式', `x 週後小安有 ${A0} + ${p}x 元，姐姐有 ${B0} + ${q}x 元。`, C([`${A0} + ${p}x = ${B0} + ${q}x`, `${A0} + ${p}x = ${B0} − ${q}x`, `${p}x = ${q}x`], 0), undefined, '哪一個方程式符合題目？'),
    S(`兩邊同減 ${q}x，寫出左邊 x 前面的數`, `${p}x − ${q}x = ${p - q}x。式子變成 ${A0} + ${p - q}x = ${B0}。`, I(p - q), '兩個 x 項前面的數相減。', `兩邊同減 ${q}x，左邊的 ${p}x 變成幾 x？寫 x 前面的數。`),
    S(`兩邊同減 ${A0}，寫出右邊的值`, `${B0} − ${A0} = ${B0 - A0}。`, I(B0 - A0), '用姐姐現在的錢減小安現在的錢。', `${A0} + ${p - q}x = ${B0} 的兩邊同減 ${A0}，右邊變成多少？`),
    S(`兩邊同除以 ${p - q}`, `x = ${B0 - A0} ÷ ${p - q} = ${t}。`, I(t, '週'), '把上一步的值除以 x 前面的數。')],
  R(1, '為什麼兩個 x 項是相減？', ['兩人都在存，差距每週只縮小存款的差', '姐姐原本的錢比較多，多的人要用減的', '兩個 x 項在等號兩邊，移項後都變成減的'], '兩人的錢都在增加。小安每週比姐姐多存一些，兩人的差距每週只縮小這個相差的量。'),
  ['用 x 分別寫出 x 週後兩個人的錢，兩邊相等。', '把 x 項集中到同一邊，把數字集中到另一邊。'],
  [E('added_rates', '每週的錢用成相加', fr(B0 - A0, p + q), '兩人都在存錢，差距每週只縮小兩人存款的差。', 1),
    E('one_rate', '只算小安存的錢', fr(B0 - A0, p), '姐姐每週也在存錢，要一起算。', 1),
    E('not_divided', '寫成現在相差的錢', B0 - A0, '這是現在相差的錢。還要除以每週縮小的差距。', 3)])
  const amount = item(`第 4 步。上一步算出 ${t} 週後兩人的錢一樣多。那時候小安有多少元？寫整數，不用寫單位。`, [
    S(`算小安 ${t} 週存的錢`, `${p} × ${t} = ${p * t}。`, I(p * t), '每週存的錢乘上週數。', `小安 ${t} 週一共存了多少元？`),
    S('加上現在的錢', `${A0} + ${p * t} = ${same}。檢查姐姐：${B0} + ${q} × ${t} = ${same}，一樣多。`, I(same, '元'), '現在的錢加上存的錢。')],
  R(1, '為什麼可以用姐姐的錢來檢查？', ['那時候兩人的錢一樣多，兩邊要算出相同的值', '姐姐每週存的錢比較少，算起來比較不會錯', '姐姐的錢是已知數，小安的錢是未知數'], 'x 是讓兩邊相等的數。把 x 代進兩邊，得到相同的值，就確認答案正確。'),
  ['把週數代進小安的錢的式子。', '先算乘法，再加上現在的錢。'],
  [E('only_saved', '只算存的錢', p * t, '這是之後存的錢。還要加上現在已經有的錢。', 1), E('added_first', '先加後乘', (A0 + p) * t, '先算每週存的錢乘上週數，再加現在的錢。', 0)])
  return { params: { p, q, A0, w, t }, context: `小安現在有 ${A0} 元，每週存 ${p} 元。他想買一雙 ${C0} 元的球鞋。`, items: [
    [2, pickEq(`第 1 步。設小安再存 x 週可以剛好買到球鞋。哪一個方程式正確？`, p, A0, C0, '每週存的錢要乘上 x。x 的前面寫幾', `每週 ${p} 元，x 週是 ${p}x 元。`)],
    [1, solve2(`第 2 步。解上一步的方程式 ${p}x + ${A0} = ${C0}。x 是多少？`, p, A0, C0, false)],
    [2, meet], [2, amount]] }
})
export const unit = U
