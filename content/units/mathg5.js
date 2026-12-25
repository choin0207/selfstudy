import {withMixed} from '../../js/core/mixed.js'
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
init('mathg5', 5, '分數的乘法', '算出一個數的幾分之幾，再算分數乘以分數。', ['整數乘以分數', '分數乘以分數'], ['N-5-5'], [
  { up: '積不是整數，或要先換單位再比較。', down: '先做乘以幾分之一的題目。' },
  { up: '有帶分數，或要先算剩下的幾分之幾。', down: '先做不用約分的題目。' }])

K('整數乘以分數：一個數的幾分之幾', ['「12 的 3/4」寫成 12 × 3/4，也可以說「12 的 3/4 倍」。', '意思是：把 12 平分成 4 份，取其中 3 份。', '做法：先除以分母，算出一份。再乘以分子，算出要取的那幾份。'],
  ['20 × 2/5 是多少？', '20 ÷ 5 = 4，一份是 4。取 2 份：4 × 2 = 8。', '8', ['50', '這是 20 ÷ 2 × 5，分子和分母用反了。'], ['4', '這是一份的量。分子是 2，要取 2 份。'], ['40', '這是只乘分子 2。還要除以分母 5。']],
  { steps: ['12 ÷ 4 = 3。一份是 3。', '3 × 3 = 9。三份是 9。', '所以 12 × 3/4 = 9。'] })
K('分數乘以分數：一部分的一部分', ['1/2 × 1/3 的意思：先取全部的 1/2，再取這一塊的 1/3。', '把 1/2 那一塊再平分成 3 份，每一份是全部的 1/6。', '算法：分子乘以分子，分母乘以分母。', '圖的第 1 條是 1/2，第 2 條是 1/2 的 1/3。'],
  ['2/3 × 4/5 是多少？', '分子 2 × 4 = 8，分母 3 × 5 = 15。積是 8/15。', '8/15', ['6/8', '這是分子加分子、分母加分母。乘法要用乘的。'], ['10/12', '這是交叉相乘。乘法是分子乘分子、分母乘分母。'], ['22/15', '這是通分以後相加。題目是乘法。']],
  { figure: { type: 'fraction_bar', data: [[3, 6], [1, 6]], alt: '兩條分數條，都分成 6 格。第 1 條塗 3 格，第 2 條塗 1 格。' } })
K('約分：讓數字變小', ['分子和分母有公因數時，可以先約分再乘。', '約分要一個分子配一個分母。兩個分子不能互相約。', '先約分和最後才約分，答案相同。下面算 3/4 × 2/9。'],
  ['5/6 × 3/10 寫成最簡分數是多少？', '分子 5 × 3 = 15，分母 6 × 10 = 60。15/60 的分子、分母同除以 15，得到 1/4。', '1/4', ['8/16', '這是分子相加、分母相加。乘法要用乘的。'], ['25/9', '這是交叉相乘 50/18 再約分。乘法不用交叉。'], ['15/16', '分子乘對了。分母要相乘，不是相加。']],
  { steps: ['3 和 9 同除以 3，變成 1 和 3。', '2 和 4 同除以 2，變成 1 和 2。', '剩下 1/2 × 1/3 = 1/6。'] })
K('積不一定變大', ['乘以比 1 小的數，積比原來的數小。乘以 1，積和原來一樣。乘以比 1 大的數，積比原來大。', '例：8 × 3/4 = 6，比 8 小。8 × 5/4 = 10，比 8 大。', '兩個數交換位置，積不變：2/3 × 3/5 = 3/5 × 2/3。'],
  ['哪一個算式的積比 15 小？', '4/5 比 1 小，所以 15 × 4/5 比 15 小。算出來是 12。', '15 × 4/5', ['15 × 7/5', '7/5 比 1 大，積是 21，比 15 大。'], ['15 × 5/5', '5/5 等於 1，積還是 15。'], ['15 × 1 又 1/3', '1 又 1/3 比 1 大，積是 20，比 15 大。']])
K('生活例子與常見的錯', ['一瓶果汁有 3/4 公升，小安喝了這瓶的 2/3。', '喝了 3/4 × 2/3 = 6/12 = 1/2 公升。', '常見的錯：看到分數就用減的。', '「這瓶的 2/3」是取一部分，用乘法。「喝了 2/3 公升」是一個量，才用減法。'],
  ['緞帶長 4/5 公尺，用掉 1/2 公尺。要算剩下幾公尺，用哪一個算式？', '「用掉 1/2 公尺」是一個量，不是「緞帶的 1/2」。剩下的 = 原來的 − 用掉的。', '4/5 − 1/2', ['4/5 × 1/2', '用掉的是「緞帶的 1/2」時才用乘法。題目寫的是 1/2 公尺。'], ['4/5 + 1/2', '用掉會變少，不是相加。'], ['1 − 4/5 × 1/2', '這是「用掉緞帶的 1/2 以後，離 1 公尺還差多少」，不是題目問的。']])

// Proper fractions in lowest terms; NU has numerators above 1.
const PF = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 6], [5, 6], [2, 7], [3, 7], [3, 8], [5, 8], [7, 8], [2, 9], [4, 9], [3, 10], [7, 10]]
const NU = PF.filter(([a]) => a > 1)
// Whole number times a fraction with a whole-number product: one share first, then a shares.
function partItem(prompt, N, a, b, unit, reason, extra = []) {
  const one = N / b, P = one * a
  return item(prompt, [
    S('算一份是多少', `把 ${N} 平分成 ${b} 份。${N} ÷ ${b} = ${one}。`, I(one), '用全部的量除以分母。', `把 ${N} 平分成 ${b} 份，一份是多少？`),
    S(`取 ${a} 份`, `${one} × ${a} = ${P}。所以 ${N} × ${a}/${b} = ${P}。`, I(P, unit), '一份的量乘以分子。')],
  reason, ['分母表示平分成幾份。', '先算一份，再看分子要取幾份。'],
  [E('one_share', '只算了一份', one, '這是一份的量。還要乘以分子。', 1),
    E('no_divide', '沒有除以分母', N * a, '這是只乘分子的結果。還要除以分母。', 0),
    Number.isInteger(N * b / a) && E('flipped', '分子和分母用反了', N * b / a, '除以的是分母，乘以的是分子。再看一次哪個是分母。', 0), ...extra])
}
// Whole number times a fraction with a fraction product: multiply the numerator only.
function timesItem(prompt, N, a, b, unit, reason, extra = [], flip = false) {
  const top = N * a, g = gcd(top, b)
  return item(prompt, [
    S('整數乘以分子', `${flip ? `${a} × ${N}` : `${N} × ${a}`} = ${top}。分母 ${b} 不變。`, I(top), '整數只和分子相乘。', `${flip ? `${a} × ${N}` : `${N} × ${a}`} 是多少？`),
    S('寫出積', `${flip ? `${a}/${b} × ${N}` : `${N} × ${a}/${b}`} = ${top}/${b}。${g > 1 ? `約分後是 ${fr(top, b)}。` : ''}`, F(fr(top, b), unit), '上一步的結果當分子，分母照抄。')],
  reason, ['交換兩個數的位置來想，就是好幾個這個分數相加。', '每一份的大小不變，所以分母不變。', '整數乘以分子，當作新的分子。'],
  [E('both', '分子分母都乘', fr(a, b), '分子和分母都乘同一個數，分數的大小不會變。整數只乘分子。', 0),
    E('bottom', '乘到分母', fr(a, N * b), '乘到分母，每一份會變小。整數要乘分子。', 0),
    E('joined', '當成帶分數', fr(N * b + a, b), '這是把整數和分數接在一起。題目是相乘。', 1), ...extra])
}
// Fraction times fraction, written in lowest terms. lead: steps placed before the multiplication.
function ffItem(prompt, a, b, c, d, unit, reason, extra = [], lead = []) {
  const top = a * c, bot = b * d, g = gcd(top, bot)
  return item(prompt, [...lead,
    S('分子乘以分子', `${a} × ${c} = ${top}。`, I(top), '兩個分數線上面的數相乘。', `分子 ${a} × ${c} 是多少？`),
    S('分母乘以分母', `${b} × ${d} = ${bot}。`, I(bot), '兩個分數線下面的數相乘。', `分母 ${b} × ${d} 是多少？`),
    ...(g > 1 ? [S('找分子和分母的最大公因數', `${top} 和 ${bot} 都能被 ${g} 整除。最大公因數是 ${g}。`, I(g), '找能同時整除分子和分母的最大的數。', `${top} 和 ${bot} 的最大公因數是多少？`)] : []),
    S(g > 1 ? '約分，寫出最簡分數' : '寫出積', g > 1 ? `${top}/${bot} 的分子、分母同除以 ${g}，得到 ${fr(top, bot)}。` : `積是 ${top}/${bot}，已經是最簡分數。`, F(fr(top, bot), unit, 'reduced'), '分子和分母同除以它們的最大公因數。沒有公因數就照寫。')],
  reason, ['先把兩個分子相乘。', '再把兩個分母相乘。', '看分子和分母還有沒有公因數。有就約分。'],
  [...extra, E('cross', '交叉相乘', fr(a * d, b * c), '乘法是分子乘分子、分母乘分母。不用交叉。', lead.length),
    E('added', '用成加法的做法', fr(a * d + b * c, b * d), '通分是加減法的做法。乘法直接分子乘分子、分母乘分母。', lead.length),
    E('bottom_added', '分母用加的', fr(a * c, b + d), '分母也要相乘，不是相加。', lead.length + 1)])
}
const SIMPLE = '寫成最簡分數。', BIG = '寫成最簡分數。答案比 1 大時，寫假分數或帶分數都可以。', NOUNIT = '寫整數，不用寫單位。'

T('s1.d1', 1, 1, false, rng => {
  const b = rng.int(2, 9), k = rng.int(2, 9), N = b * k
  return { params: { N, b }, ...item(`${N} 的 1/${b} 是多少？寫整數。`, [
    S('看分母：要平分成幾份', `1/${b} 表示把全部平分成 ${b} 份，取其中 1 份。`, I(b), '看分數線下面的數。', `「1/${b}」表示把全部平分成幾份？`),
    S('算一份是多少', `${N} ÷ ${b} = ${k}。所以 ${N} 的 1/${b} 是 ${k}。`, I(k), '用全部的量除以份數。')],
  R(1, `為什麼用 ${N} ÷ ${b}？`, ['平分成幾份，就除以幾', '分母比較小，小的數當除數', '「的」表示要把兩個數相除'], `1/${b} 是平分成 ${b} 份裡的 1 份。平分用除法，所以是 ${N} ÷ ${b}。`),
  ['分母表示平分成幾份。', '把全部的量除以分母。'],
  [E('times', '用成乘以分母', N * b, '取幾分之一，量會變少。要用除的。', 1),
    E('minus', '用成減法', N - b, '「的幾分之一」是平分，不是減掉分母。', 1),
    E('gave_denominator', '寫成份數', b, '這是平分的份數。題目問的是一份有多少。', 1)]) }
})
// The same product asked in three wordings: a times sign, "of", and "times as much".
const WORDING = [(N, f) => `${N} × ${f} 是多少？`, (N, f) => `${N} 的 ${f} 是多少？`, (N, f) => `${N} 的 ${f} 倍是多少？`]
T('s1.d2.a', 1, 2, false, rng => {
  const [a, b] = rng.pick(NU), k = rng.int(2, 9), w = rng.int(0, 2), N = b * k
  return { params: { N, a, b, w }, ...partItem(WORDING[w](N, `${a}/${b}`) + '寫整數。', N, a, b, '',
    R(0, '為什麼先算「一份」？', ['知道一份，才能算好幾份', '除法一定要比乘法先算', '分母比分子大，大的數先用'], `${a}/${b} 是 ${a} 個 1/${b}。先算出 1/${b} 是多少，再乘以 ${a}。`)) }
})
// Something of size N (N = b * k * m), a/b of it is used; the question asks what is left.
const LEFT = [
  [1, (N, f) => `一條緞帶長 ${N} 公尺，用掉全長的 ${f}。還剩下幾公尺？`, '公尺'],
  [2, (N, f) => `一箱橘子有 ${N} 顆，賣掉全部的 ${f}。還剩下幾顆？`, '顆'],
  [10, (N, f) => `一本書有 ${N} 頁，小美已經看了全部的 ${f}。還有幾頁沒看？`, '頁'],
  [50, (N, f) => `小安存了 ${N} 元，花掉全部的 ${f}。還剩下幾元？`, '元']]
function restItem(prompt, N, a, b, unit, reason, extra = []) {
  const one = N / b, P = one * a
  return item(prompt, [
    S('算一份是多少', `把 ${N} 平分成 ${b} 份。${N} ÷ ${b} = ${one}。`, I(one), '用全部的量除以分母。', `把 ${N} 平分成 ${b} 份，一份是多少？`),
    S('算用掉的量', `${one} × ${a} = ${P}。`, I(P), '一份的量乘以分子。', `全部的 ${a}/${b} 是多少？`),
    S('算剩下的量', `${N} − ${P} = ${N - P}。`, I(N - P, unit), '全部的量減掉上一步的量。')],
  reason, ['先算用掉了多少。', '用掉的量是全部的幾分之幾，用乘法。', '全部減掉用掉的，就是剩下的。'],
  [E('gave_used', '寫成用掉的量', P, '這是用掉的量。題目問的是剩下的。', 2),
    E('one_share', '只算了一份', one, '這是一份的量。先乘以分子算出用掉的，再用全部去減。', 1),
    E('minus_top', '直接減掉分子', N - a, '分子不是用掉的量。先算全部的幾分之幾是多少。', 0), ...extra])
}
T('s1.d2.b', 1, 2, true, rng => {
  const [a, b] = rng.pick(PF.filter(([, y]) => y <= 8)), k = rng.int(2, 6), c = rng.int(0, 3), [m, text, unit] = LEFT[c], N = b * k * m
  return { params: { N, a, b, c }, ...restItem(text(N, `${a}/${b}`) + NOUNIT, N, a, b, unit,
    R(2, '最後一步為什麼用減法？', ['剩下的 = 全部 − 用掉的', '分數乘完以後，都要再減一次', '用掉的比較少，少的數要被減掉'], '乘法算出的是用掉的量。題目問剩下的，所以用全部的量減掉用掉的量。')) }
})
T('s1.d3.a', 1, 3, false, rng => {
  const [a, b] = rng.pick(PF.filter(([, y]) => y > 2)), N = rng.pick([2, 3, 4, 5, 6, 7, 8, 9].filter(n => n % b))
  return { params: { N, a, b }, ...timesItem(`${N} × ${a}/${b} 是多少？寫分數。答案比 1 大時，寫假分數或帶分數都可以。`, N, a, b, '',
    R(0, '整數為什麼只乘分子？', ['分子是份數，份數變成好幾倍', '分母比較大，乘了以後數字會太大', '整數沒有分母，只能和分子配成一組'], `${N} × ${a}/${b} 是 ${N} 的 ${a}/${b} 倍。交換位置成 ${a}/${b} × ${N}，就是 ${N} 個 ${a}/${b} 相加，積相同。每一份的大小不變，所以分母不變。份數變成 ${N} 倍，所以分子乘以 ${N}。`)) }
})
// A fraction of a large unit against an amount in the small unit: [large, small, ratio, fractions, prompt].
const CONV = [
  ['小時', '分鐘', 60, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6], [3, 10], [7, 10], [5, 12], [7, 12]], (x, y) => `小安練球 ${x} 小時，小美練球 ${y} 分鐘。兩人練球的時間相差幾分鐘？`],
  ['公尺', '公分', 100, [[1, 2], [1, 4], [3, 4], [2, 5], [3, 5], [4, 5], [3, 10], [7, 10], [9, 10], [7, 20], [9, 20]], (x, y) => `紅色緞帶長 ${x} 公尺，藍色緞帶長 ${y} 公分。兩條緞帶的長度相差幾公分？`]]
T('s1.d3.b', 1, 3, true, rng => {
  const c = rng.int(0, 1), [big, small, ratio, list, text] = CONV[c], [a, b] = rng.pick(list), v = ratio / b * a
  const gap = rng.pick([4, 6, 8, 9]), m = rng.int(0, 1) && v - gap > 0 ? v - gap : v + gap, wrong = 100 / b * a
  return { params: { a, b, c, m }, ...item(text(`${a}/${b}`, m) + NOUNIT, [
    S(`算 1/${b} ${big}是幾${small}`, `1 ${big}是 ${ratio} ${small}。${ratio} ÷ ${b} = ${ratio / b}。`, I(ratio / b), `一${big}換成${small}，再除以分母。`, `1/${b} ${big}是幾${small}？`),
    S(`算 ${a}/${b} ${big}是幾${small}`, `${ratio / b} × ${a} = ${v}。`, I(v), '上一步的結果乘以分子。', `${a}/${b} ${big}是幾${small}？`),
    S('大的減小的', `${Math.max(v, m)} − ${Math.min(v, m)} = ${gap}。`, I(gap, small), '兩個量的單位相同以後，大的減小的。')],
  R(0, `為什麼先把${big}換成${small}？`, ['單位相同，才能比多少', `${small}的數字比較大，大的才能當被減數`, `分數不能相減，一定要先變成整數`], `一個量用${big}，另一個用${small}，不能直接相減。先換成相同的單位。`),
  [`先把幾分之幾${big}換成${small}。`, `一${big}是多少${small}？求它的幾分之幾，用乘法。`, '單位相同以後，大的減小的。'],
  [E('gave_converted', '寫成換單位後的量', v, '這是換成小單位以後的量。還要和另一個量比較。', 2),
    E('summed', '用成相加', v + m, '題目問相差多少，要用減的。', 2),
    c === 0 && Number.isInteger(wrong) && E('hundred', '把一小時當成一百分鐘', Math.abs(wrong - m), '一小時不是一百分鐘。再想一次一小時有幾分鐘。', 0)]) }
})

// Pairs of proper fractions: PLAIN products are already in lowest terms, REDUCE products are not.
const PAIRS = PF.flatMap(([a, b]) => PF.filter(([c, d]) => b * d <= 90 && !(a === c && b === d)).map(([c, d]) => [a, b, c, d]))
const PLAIN = PAIRS.filter(([a, b, c, d]) => gcd(a * c, b * d) === 1 && b * d <= 60)
const REDUCE = PAIRS.filter(([a, b, c, d]) => gcd(a * c, b * d) > 1)
T('s2.d1', 2, 1, false, rng => {
  const [a, b, c, d] = rng.pick(PLAIN)
  return { params: { a, b, c, d }, ...ffItem(`${a}/${b} × ${c}/${d} 是多少？${SIMPLE}`, a, b, c, d, '',
    R(1, '分母為什麼也要相乘？', ['每一份又被平分，份數變成相乘的積', '分母相加會太小，所以改用乘的', '分子用乘的，分母只是照著做一樣的事'], `先平分成 ${b} 份，每一份再平分成 ${d} 份，全部就有 ${b} × ${d} = ${b * d} 份。所以分母相乘。`)) }
})
T('s2.d2.a', 2, 2, false, rng => {
  const [a, b, c, d] = rng.pick(REDUCE)
  return { params: { a, b, c, d }, ...ffItem(`${a}/${b} × ${c}/${d} 是多少？${SIMPLE}`, a, b, c, d, '',
    R(2, '為什麼要約分？', ['題目要最簡分數，分子分母不能再有公因數', '約分以後分數會變小，才是正確的積', '分母超過兩位數的分數不能當答案'], '約分不會改變分數的大小，只是把分子和分母都換成比較小的數。題目要求寫成最簡分數。'),
    [E('top_only', '只約了分子', fr(a * c / gcd(a * c, b * d), b * d), '約分時，分子和分母要同除以一樣的數。', 2)]) }
})
// A part of a fractional amount: [prompt builder, unit].
const PARTOF = [
  [(x, y) => `一瓶果汁有 ${x} 公升。小安喝了這瓶果汁的 ${y}。小安喝了幾公升？`, '公升'],
  [(x, y) => `一塊長方形的布長 ${x} 公尺、寬 ${y} 公尺。這塊布的面積是幾平方公尺？`, '平方公尺'],
  [(x, y) => `一包米重 ${x} 公斤。媽媽用掉這包米的 ${y}。用掉幾公斤？`, '公斤'],
  [(x, y) => `小美有 ${x} 小時的自由時間，其中的 ${y} 用來畫畫。畫畫用了幾小時？`, '小時']]
T('s2.d2.b', 2, 2, true, rng => {
  const [a, b, c, d] = rng.pick(REDUCE), k = rng.int(0, 3), [text, unit] = PARTOF[k]
  return { params: { a, b, c, d, k }, ...ffItem(text(`${a}/${b}`, `${c}/${d}`) + '寫成最簡分數，不用寫單位。', a, b, c, d, unit,
    R(0, '這一題為什麼用乘法？', k === 1 ? ['長方形的面積 = 長 × 寬', '長和寬都是分數，分數只能相乘', '面積比長和寬都小，變小就用乘的'] : ['求一個量的幾分之幾，用乘法', '兩個數都是分數，分數只能相乘', '題目裡的量變少了，變少就用乘的'],
      k === 1 ? '長方形的面積是長乘以寬。長和寬是分數時，算法一樣。' : '「一個量的幾分之幾」是取這個量的一部分，用這個量乘以那個分數。')) }
})
T('s2.d3.a', 2, 3, false, rng => {
  const [a, b] = rng.pick(PF.filter(([, y]) => y <= 6)), w = rng.int(1, 3), [c, d] = rng.pick(PF.filter(([, y]) => y <= 8)), N = w * b + a
  return { params: { w, a, b, c, d }, ...ffItem(`帶分數「${w} 又 ${a}/${b}」乘以 ${c}/${d}，積是多少？${BIG}`, N, b, c, d, '',
    R(0, '為什麼先把帶分數化成假分數？', ['整數部分和分數部分都要乘到', '假分數的分母比較小，比較好算', '帶分數比 1 大，比 1 大的數不能乘'], '帶分數是整數加分數。化成假分數以後，分子乘分子、分母乘分母，整數部分就不會漏掉。'),
    [E('whole_apart', '整數部分沒有乘', fr(w * b * d + a * c, b * d), '整數部分也要乘。先把帶分數化成假分數。', 0),
      E('dropped_whole', '漏了整數部分', fr(a * c, b * d), '帶分數的整數部分不見了。先化成假分數。', 0)],
    [S('把帶分數化成假分數，寫出分子', `${w} × ${b} + ${a} = ${N}。${w} 又 ${a}/${b} = ${N}/${b}。`, I(N), '整數乘以分母，再加上原來的分子。', `${w} 又 ${a}/${b} 化成假分數，分子是多少？`)]) }
})
// A fractional amount x, of which the part y is used; the question asks what is left.
const REMAIN = [
  [(x, y) => `冰箱裡的蛋糕還有 ${x} 個。小安吃了這些蛋糕的 ${y}。現在還有幾個蛋糕？`, '個'],
  [(x, y) => `水壺裡有 ${x} 公升的水。小美喝了壺裡的水的 ${y}。現在壺裡還有幾公升？`, '公升'],
  [(x, y) => `一條繩子長 ${x} 公尺。剪掉這條繩子的 ${y}。剩下的繩子長幾公尺？`, '公尺'],
  [(x, y) => `桶子裡有 ${x} 公斤的米。用掉桶裡的米的 ${y}。桶裡還有幾公斤？`, '公斤']]
T('s2.d3.b', 2, 3, true, rng => {
  const [a, b] = rng.pick(PF.filter(([, y]) => y <= 8)), [c, d] = rng.pick(PF.filter(([, y]) => y <= 6)), k = rng.int(0, 3), [text, unit] = REMAIN[k], e = d - c
  return { params: { a, b, c, d, k }, ...ffItem(text(`${a}/${b}`, `${c}/${d}`) + '寫成最簡分數，不用寫單位。', a, b, e, d, unit,
    R(0, `用掉的是 ${c}/${d}，為什麼要算 1 − ${c}/${d}？`, ['題目問剩下的，剩下的是沒用掉的那部分', '分數相乘以前，都要先用 1 去減', '用掉的分數比較大，要先換成小的'], `把原來的量看成 1。用掉其中的 ${c}/${d}，沒用掉的就是 ${e}/${d}。剩下的量 = 原來的量 × ${e}/${d}。`),
    [E('gave_used', '寫成用掉的量', fr(a * c, b * d), '這是用掉的量。題目問的是還剩多少。', 0),
      a * d > b * c && E('subtracted', '兩個分數直接相減', fr(a * d - b * c, b * d), '用掉的是「原來的幾分之幾」，不是那麼多的量。要先用乘法。', 0)],
    [S('算沒有用掉的部分是幾分之幾', `1 − ${c}/${d} = ${e}/${d}。`, F(`${e}/${d}`), '把原來的量看成一，減掉用掉的幾分之幾。', `用掉 ${c}/${d}，沒用掉的部分是原來的幾分之幾？`)]) }
})

const o1 = ['把 18 平分成 3 份，取 2 份', '把 18 平分成 2 份，取 3 份', '把 18 加上 2，再平分成 3 份', '算 18 裡面有幾個 2/3']
B('s1.b1', 1, 1, false, item('「18 的 2/3 倍」寫成 18 × 2/3。它表示什麼？', [
  S('看分母：平分成幾份', '分母是 3，表示把 18 平分成 3 份。', I(3), undefined, '分母表示把 18 平分成幾份？'),
  S('看分子，選出意思', '分子是 2，表示取其中 2 份。「2/3 倍」和「的 2/3」意思相同。', C(o1, 0))],
R(0, '分母為什麼是「平分的份數」？', ['幾分之一，就是平分成幾份的一份', '分母寫在下面，下面的數要先算', '分母比分子大，大的數用來平分'], '2/3 是 2 個 1/3。1/3 是平分成 3 份裡的 1 份，所以分母 3 是平分的份數。'),
['分母表示平分成幾份。', '分子表示取其中幾份。'],
[E('swapped', '分子分母的意思反了', 1, '平分的份數看分母，取的份數看分子。', 0),
  E('added', '當成加法', 2, '分子不是加上去的數，是取的份數。', 1),
  E('division', '當成除法', 3, '這是除法的意思。乘以分數是取全部的幾分之幾。', 1)]))
const o2 = ['24 × 3/4', '24 × 5/4', '24 × 7/8', '24 × 3/3', '24 × 1 又 1/6', '24 × 2/3']
B('s1.b2', 1, 2, false, item('哪些算式的積比 24 小？不用算出積。選出全部。', [
  S('數一數：有幾個乘數比 1 小', '3/4、7/8、2/3 的分子比分母小，都比 1 小。共 3 個。', I(3), undefined, '六個算式裡，乘數比 1 小的有幾個？'),
  S('選出乘數比 1 小的算式', '乘以比 1 小的數，積比 24 小。', M(o2, [0, 2, 5]))],
R(1, '24 × 3/3 的積為什麼不比 24 小？', ['3/3 等於 1，乘以 1 大小不變', '3/3 是分數，乘以分數都會變小', '3/3 還沒約分，沒約分就不能比'], '3/3 = 1。24 × 1 = 24，和原來一樣大，不是比 24 小。'),
['先看每個乘數比一大、比一小，還是等於一。', '乘數比一小，積才會比原來的數小。'],
[E('picked_one', '選到乘數等於一的', [0, 3, 5], '有一個乘數剛好等於一，積不會變小。還漏了一個。', 0),
  E('picked_big', '選到乘數比一大的', [0, 1, 2], '有一個乘數的分子比分母大，積會變大。還漏了一個。', 0),
  E('picked_mixed', '選到帶分數', [0, 2, 4], '帶分數比一大，積會變大。還漏了一個。', 0)]))
const o3 = ['18 × 7/6', '18 × 1/2', '18 × 1', '18 × 2/3']
B('s1.b3', 1, 2, true, item('不用算出積，把四個算式照積的大小排好：最小的排最上面。', [
  S('決定比較的方法', '被乘數都是 18，所以乘數越小，積越小。', C(['比較乘數的大小', '比較分母的大小', '比較分子的大小'], 0), undefined, '被乘數都相同時，要比較什麼？'),
  S('排出順序', '1/2 < 2/3 < 1 < 7/6，所以積也照這個順序。', O(o3, [1, 3, 2, 0]))],
R(0, '為什麼不用算出積也能排？', ['同一個數乘以越大的數，積越大', '分母越大的分數，積一定越大', '分子越大的分數，積一定越大'], '四個算式都是 18 乘以一個數。乘數越大，取的份量越多，積就越大。'),
['四個算式的被乘數相同。', '比較四個乘數的大小。和一比，會比較快。'],
[E('by_top', '照分子排', [1, 2, 3, 0], '只看分子不夠。要比較整個乘數的大小。', 0),
  E('one_first', '把乘以一排最前面', [2, 1, 3, 0], '乘以一，積和原來一樣大。乘以真分數，積比較小。', 1),
  E('reversed', '排成由大到小', [0, 2, 3, 1], '方向反了。最小的要排最上面。', 1)]))
const o4 = ['分子和分母用反了', '20 × 4 算錯了', '應該用減法：20 − 3/4', '沒有錯，只是 80 ÷ 3 除不盡']
B('s1.b4', 1, 3, false, item('小明算 20 × 3/4：「先算 20 × 4 = 80，再算 80 ÷ 3。」他錯在哪裡？', [
  S('算正確的一份', '把 20 平分成 4 份。20 ÷ 4 = 5。', I(5), undefined, '把 20 平分成 4 份，一份是多少？'),
  S('對照小明的算法，找出錯', '小明乘以分母、除以分子，用反了。正確是 20 ÷ 4 × 3 = 15。', C(o4, 0))],
R(1, '不用算，怎麼看出小明的答案不合理？', ['乘以比 1 小的數，積應該比 20 小', '80 ÷ 3 除不盡，除不盡就代表算錯', '整數乘以分數，答案不可能比 20 小'], '3/4 比 1 小，所以 20 × 3/4 應該比 20 小。小明算出的數比 20 大，不合理。'),
['分母是平分的份數，要用除的。', '分子是取的份數，要用乘的。'],
[E('arithmetic', '以為乘法算錯', 1, '這個乘法沒有算錯。看看他乘的是分子還是分母。', 1),
  E('minus', '以為要用減法', 2, '乘以一個分數，是取其中的一部分，不是減掉那個分數。', 1),
  E('no_error', '以為沒有錯', 3, '他的結果比原來的數大。乘以比一小的數，積應該變小。', 1)]))

B('s2.b1', 2, 1, false, item('圖的第 1 條塗了 1/2。把塗色的部分平分成 3 份，只留 1 份，就是第 2 條。第 2 條塗色的部分，是整條的幾分之幾？寫分數。', [
  S('數一數：整條分成幾格', '第 2 條整條分成 6 格。', I(6), undefined, '第 2 條整條一共分成幾格？'),
  S('寫出塗色部分是整條的幾分之幾', '塗了 1 格，是整條的 1/6。也就是 1/2 × 1/3 = 1/6。', F('1/6'))],
R(1, '「1/2 的 1/3」要用哪一個算式？', ['1/2 × 1/3', '1/2 × 3', '1/2 + 1/3'], '「一個量的幾分之幾」用乘法。1/2 的 1/3 就是 1/2 × 1/3。'),
['先看整條被分成幾格。', '塗色的格數當分子，全部的格數當分母。'],
[E('part_of_part', '寫成塗色部分的幾分之幾', '1/3', '這是它占第一條塗色部分的幾分之幾。題目問的是占整條的幾分之幾。', 1),
  E('bottom_added', '分母用加的', '1/5', '分母要相乘，不是相加。數一數整條有幾格。', 0)],
{ type: 'fraction_bar', data: [[3, 6], [1, 6]], alt: '兩條分數條，都分成一樣多格。第 1 條塗了一半，第 2 條只塗最左邊的格子。' }))
const o6 = ['兩個積相等', '前面的積比較大，因為 2/3 比 3/5 大', '後面的積比較大，因為先乘的數比較小', '不能比較，要先通分才知道']
B('s2.b2', 2, 2, false, item('比較 2/3 × 3/5 和 3/5 × 2/3 的積。哪一個說法正確？', [
  S('算 2/3 × 3/5 的分子', '2 × 3 = 6。', I(6), undefined, '2/3 × 3/5 的分子相乘是多少？'),
  S('再算 3/5 × 2/3，比較兩個積', '兩邊的分子都是 6，分母都是 15。約分後都是 2/5。', C(o6, 0))],
R(1, '交換位置後，積為什麼不變？', ['分子相乘、分母相乘，都和順序無關', '兩個分數通分以後，分母會變成相同', '兩個分數都比 1 小，所以積相同'], '2 × 3 和 3 × 2 相等，3 × 5 和 5 × 3 也相等。分子、分母都一樣，所以積一樣。'),
['兩個算式都算出分子和分母。', '整數相乘時，交換位置會不會改變積？'],
[E('first_bigger', '以為前面的大', 1, '積的分子和分母都是相乘得到的。把兩邊都算出來比一比。', 1),
  E('second_bigger', '以為後面的大', 2, '積的分子和分母都是相乘得到的。把兩邊都算出來比一比。', 1),
  E('need_common', '以為要先通分', 3, '乘法不用通分。直接分子乘分子、分母乘分母。', 0)]))
const o7 = ['分子 4 和分母 8 同除以 4', '分子 3 和分母 9 同除以 3', '分子 4 和分子 3 互相約分', '分母 9 和分母 8 互相約分', '分子 4 和分母 9 同除以 3']
B('s2.b3', 2, 2, true, item('算 4/9 × 3/8 時，想先約分再乘。哪些約分的做法是對的？選出全部。', [
  S('數一數：有幾個選項是「一個分子配一個分母」', '有 3 個：4 和 8、3 和 9、4 和 9。', I(3), undefined, '五個選項裡，有幾個是一個分子配一個分母？'),
  S('從這些裡面，選出兩個數有公因數的', '4 和 8 有公因數 4。3 和 9 有公因數 3。4 和 9 沒有 1 以外的公因數。', M(o7, [0, 1]))],
R(0, '兩個分子為什麼不能互相約分？', ['約分是分子、分母同除以一個數', '兩個分子相差太小，約了會變成 0', '分子要留到最後，才能和答案核對'], '約分是把分子和分母同除以一個數，分數的大小才不變。兩個分子互相除，積就變了。'),
['約分要一個分子配一個分母。', '這兩個數要有比一大的公因數，才能約。'],
[E('two_tops', '選到兩個分子互約', [0, 2], '約分要一個分子配一個分母。兩個分子不能互相約。', 0),
  E('two_bottoms', '選到兩個分母互約', [1, 3], '約分要一個分子配一個分母。兩個分母不能互相約。', 0),
  E('no_common', '選到沒有公因數的', [0, 4], '有一組的兩個數沒有比一大的公因數，不能約。', 1)]))
const o8 = ['整數 1 沒有乘以 2/3', '1/2 × 2/3 算錯了', '2/6 約分約錯了', '沒有錯，答案是 1 又 1/3']
B('s2.b4', 2, 3, false, item('小美算「1 又 1/2」乘以 2/3：「1 不動。1/2 × 2/3 = 2/6 = 1/3。所以答案是 1 又 1/3。」她錯在哪裡？', [
  S('把帶分數化成假分數，寫出分子', '1 × 2 + 1 = 3。1 又 1/2 = 3/2。', I(3), undefined, '1 又 1/2 化成假分數，分子是多少？'),
  S('算出正確的積，找出她的錯', '3/2 × 2/3 = 6/6 = 1。她的整數部分沒有乘。', C(o8, 0))],
R(0, '為什麼要先化成假分數？', ['整數部分和分數部分都要乘到', '假分數的分母比較小，比較好算', '帶分數不是分數，所以不能用來乘'], '1 又 1/2 是 1 + 1/2。兩部分都要乘以 2/3。化成假分數 3/2 再乘，就不會漏掉整數部分。'),
['帶分數是整數加分數，兩部分都要乘。', '先化成假分數，再分子乘分子、分母乘分母。'],
[E('part_wrong', '以為分數部分算錯', 1, '分數部分的乘法沒有算錯。看看整數部分有沒有乘到。', 1),
  E('reduce_wrong', '以為約分約錯', 2, '這個約分沒有錯。看看整數部分有沒有乘到。', 1),
  E('no_error', '以為沒有錯', 3, '把帶分數化成假分數，重新算一次，再和她的答案比。', 0)]))

// Thirds, fourths and fifths without 1/2, so "a/b used" and "the rest" never coincide.
const PFM = PF.filter(([, b]) => b >= 3 && b <= 5)
X(1, rng => {
  const [a, b] = rng.pick(PFM), [c, d] = rng.pick(PF.filter(([, y]) => y <= 5)), k = rng.pick([10, 20, 30]), N = b * d * k
  const P = N / b * a, Rm = N - P, Sv = Rm / d * c, L = Rm - Sv
  const rest = item(`第 2 步。小安有 ${N} 元，買書用了 ${P} 元。買完書還剩下幾元？${NOUNIT}`, [
    S('決定用哪一種算法', '剩下的 = 原來的 − 用掉的。', C(['減法', '乘法', '除法'], 0), undefined, '求剩下的錢，要用哪一種算法？'),
    S('算出剩下的錢', `${N} − ${P} = ${Rm}。`, I(Rm, '元'), '原來的錢減掉買書的錢。')],
  R(1, '剩下的錢也可以用哪一個算式算？', [`${N} × ${b - a}/${b}`, `${N} × ${a}/${b}`, `${N} − ${a}/${b}`], `用掉 ${a}/${b}，剩下的是原來的 ${b - a}/${b}。所以也可以算 ${N} × ${b - a}/${b}。`),
  ['買書是把錢用掉。', '原來的錢減掉用掉的錢。'],
  [E('added', '用成相加', N + P, '買書是用掉，錢會變少。要用減的。', 0),
    E('one_share', '寫成一份的量', N / b, '這是平分後一份的量。剩下的要用全部減掉用掉的。', 1)])
  const hand = item(`第 4 步。剩下的 ${Rm} 元裡，存了其中的 ${c}/${d}。沒有存的錢留在手上。小安手上還有幾元？${NOUNIT}`, [
    S('算沒存的部分是幾分之幾，寫出分子', `${d} − ${c} = ${d - c}。沒存的是剩下的錢的 ${d - c}/${d}。`, I(d - c), '把剩下的錢看成和分母一樣多份，減掉存起來的份數。', `存了 ${c}/${d}，沒存的部分是 ${d} 分之幾？寫分子。`),
    S('算一份是多少', `${Rm} ÷ ${d} = ${Rm / d}。`, I(Rm / d), '用剩下的錢除以分母。', `把 ${Rm} 平分成 ${d} 份，一份是多少？`),
    S(`取 ${d - c} 份`, `${Rm / d} × ${d - c} = ${L}。`, I(L, '元'), '一份的量乘以沒存的份數。')],
  R(1, `這一步為什麼用 ${Rm} 去平分，不是用 ${N}？`, ['存錢時，手上只有買書後剩下的錢', '比較小的數比較好除，所以選小的', '一開始的錢在第 1 步已經用過一次'], `題目說存的是「剩下的錢」的 ${c}/${d}。剩下的錢是 ${Rm} 元，所以用 ${Rm} 去算。`),
  ['先想：沒存的部分是剩下的錢的幾分之幾。', '再算剩下的錢的幾分之幾是多少。'],
  [E('gave_saved', '寫成存起來的錢', Sv, '這是存起來的錢。題目問的是手上還有的。', 2),
    Number.isInteger(N / d) && E('from_start', '用一開始的錢去算', N / d * (d - c), '存錢時手上已經不是原來那麼多錢。要用買書以後剩下的錢。', 1),
    E('one_share', '只算了一份', Rm / d, '這是一份的量。還要乘以沒存的份數。', 2)])
  return { params: { a, b, c, d, k }, context: `小安有 ${N} 元。他用其中的 ${a}/${b} 買書，再把剩下的錢的 ${c}/${d} 存進撲滿。`, items: [
    [1, partItem(`第 1 步。小安有 ${N} 元，用其中的 ${a}/${b} 買書。買書用了幾元？${NOUNIT}`, N, a, b, '元',
      R(1, `「${N} 元的 ${a}/${b}」為什麼用乘法？`, ['求一個量的幾分之幾，用乘法', '錢變少了，變少的時候用乘法', '題目有分數，有分數就用乘法'], `「${N} 的 ${a}/${b}」就是 ${N} × ${a}/${b}：平分成 ${b} 份，取 ${a} 份。`))],
    [1, rest],
    [1, partItem(`第 3 步。買完書剩下 ${Rm} 元。小安把剩下的錢的 ${c}/${d} 存進撲滿。存了幾元？${NOUNIT}`, Rm, c, d, '元',
      R(0, `這一步的分母 ${d}，是把什麼平分？`, [`買書後剩下的 ${Rm} 元`, `一開始的 ${N} 元`, `買書用掉的 ${P} 元`], `題目說「剩下的錢的 ${c}/${d}」，所以是把剩下的 ${Rm} 元平分成 ${d} 份。`),
      [Number.isInteger(N / d) && E('from_start', '用一開始的錢去算', N / d * c, '存的是「剩下的錢」的幾分之幾，不是一開始的錢。', 0)])],
    [1, hand]] }
})
// Minutes in a/b of an hour, in rising order.
const HOUR = [[1, 6, 10], [1, 4, 15], [1, 3, 20], [2, 5, 24], [1, 2, 30], [3, 5, 36], [2, 3, 40], [3, 4, 45], [5, 6, 50]]
X(2, rng => {
  const i = rng.int(0, 7), j = rng.int(i + 1, 8), n = rng.pick([4, 5, 6]), [a, b, v] = HOUR[i], [c, d, w] = HOUR[j]
  const tot = v * n, T = (Math.floor(tot / 30) + 1) * 30, need = T - tot, next = w * n
  const week = item(`第 2 步。小美每天練琴 ${v} 分鐘，這個星期練了 ${n} 天。一共練了幾分鐘？${NOUNIT}`, [
    S('決定算式', `每天一樣多，${n} 天就是 ${n} 個 ${v} 分鐘。`, C([`${v} × ${n}`, `${v} + ${n}`, `${v} ÷ ${n}`], 0), undefined, '每天一樣多，求幾天的總量，用哪個算式？'),
    S('算出總分鐘數', `${v} × ${n} = ${tot}。`, I(tot, '分鐘'), '一天的分鐘數乘以天數。')],
  R(0, '為什麼用乘法？', ['每天的分鐘數相同，是同一個數連加', '天數比分鐘數小，小的數當乘數', '一個星期有七天，七天要用乘的'], `每天都是 ${v} 分鐘。${n} 天的總量是 ${n} 個 ${v} 相加，也就是 ${v} × ${n}。`),
  ['每天練的時間一樣多。', '一天的分鐘數乘以天數。'],
  [E('added', '用成相加', v + n, '分鐘數和天數不能相加。每天一樣多，用乘的。', 0),
    E('one_day', '只寫一天的量', v, '這是一天的分鐘數。題目問的是這個星期的總量。', 1)])
  const short = item(`第 3 步。老師希望小美一個星期練滿 ${T} 分鐘。她已經練了 ${tot} 分鐘。還差幾分鐘？${NOUNIT}`, [
    S('決定算法', '還差的 = 目標 − 已經練的。', C(['目標減掉已經練的', '目標加上已經練的', '目標除以練的天數'], 0), undefined, '求還差多少，要怎麼算？'),
    S('算出還差的分鐘數', `${T} − ${tot} = ${need}。`, I(need, '分鐘'), '目標的分鐘數減掉已經練的分鐘數。')],
  R(1, '「還差幾分鐘」是在比較哪兩個量？', ['目標的總量和已經練的總量', '目標的總量和一天練的量', '已經練的總量和練的天數'], `目標是 ${T} 分鐘，已經練了 ${tot} 分鐘。兩個都是一個星期的總量，相減就是還差的。`),
  ['目標比已經練的多。', '多出來的部分，就是還差的。'],
  [E('added', '用成相加', T + tot, '已經練的要從目標裡扣掉，不是加上去。', 0),
    E('minus_day', '只減掉一天的量', T - v, '已經練的是好幾天的總量，不是一天的量。', 1)])
  const more = item(`第 4 步。下星期小美改成每天練 ${c}/${d} 小時，一樣練 ${n} 天。下星期會比這星期的 ${tot} 分鐘多練幾分鐘？${NOUNIT}`, [
    S(`算 ${c}/${d} 小時是幾分鐘`, `60 ÷ ${d} × ${c} = ${w}。`, I(w), '一小時的分鐘數除以分母，再乘以分子。', `${c}/${d} 小時是幾分鐘？`),
    S(`算 ${n} 天一共幾分鐘`, `${w} × ${n} = ${next}。`, I(next), '一天的分鐘數乘以天數。', `每天 ${w} 分鐘，${n} 天一共幾分鐘？`),
    S('減掉這星期的總量', `${next} − ${tot} = ${next - tot}。`, I(next - tot, '分鐘'), '下星期的總量減掉這星期的總量。')],
  R(2, '為什麼要先算出下星期的總量，才能比？', ['要比的是兩個星期的總量', '分數不能和整數比大小', '下星期的天數和這星期不同'], `這星期的 ${tot} 分鐘是 ${n} 天的總量。下星期也要算出 ${n} 天的總量，兩個總量才能相減。`),
  ['先把下星期每天練的時間換成分鐘。', '再算下星期的總量。', '兩個星期的總量相減。'],
  [E('one_day_gap', '只比了一天', w - v, '這是一天多練的量。題目問的是整個星期多練的量。', 1),
    E('gave_total', '寫成下星期的總量', next, '這是下星期的總量。題目問的是比這星期多多少。', 2),
    E('day_minus_week', '用一天的量去減', Math.abs(tot - w), '要用下星期的總量去減，不是一天的量。', 1)])
  return { params: { i, j, n }, context: `小美每天練琴 ${a}/${b} 小時，這個星期練了 ${n} 天。老師希望她一個星期練滿 ${T} 分鐘。`, items: [
    [1, partItem(`第 1 步。小美每天練琴 ${a}/${b} 小時。${a}/${b} 小時是幾分鐘？${NOUNIT}`, 60, a, b, '分鐘',
      R(0, '為什麼是把 60 平分？', ['1 小時是 60 分鐘，要求它的幾分之幾', '分母能整除 60，所以選 60 來除', '時間的題目，都是用 60 去除'], `1 小時 = 60 分鐘。${a}/${b} 小時就是 60 分鐘的 ${a}/${b}，所以把 60 平分成 ${b} 份。`),
      [Number.isInteger(100 / b) && E('hundred', '把一小時當成一百分鐘', 100 / b * a, '一小時不是一百分鐘。再想一次一小時有幾分鐘。', 0)])],
    [1, week], [1, short], [1, more]] }
})
X(3, rng => {
  const [a, b] = rng.pick([[1, 4], [3, 4], [2, 5], [3, 5], [1, 3], [2, 3], [3, 8], [5, 8]]), n = rng.pick([2, 3, 5].filter(v => v % b))
  const [c, d] = rng.pick([[1, 2], [2, 3], [3, 4], [1, 3]]), [e, f] = rng.pick([[1, 2], [2, 3], [1, 4], [3, 4]])
  const g = gcd(n * a, b), ft = n * a / g, fb = b / g, P = b * 10, gs = gcd(a * c, b * d), st = a * c / gs, sb = b * d / gs
  const big = fr(n * a, b), small = fr(a * c, b * d)
  return { params: { a, b, n, c, d, e, f }, context: `做一份大餅乾要用 ${a}/${b} 公斤的麵粉。小安要做 ${n} 份大餅乾，再做一份小餅乾。一份小餅乾用的麵粉，是一份大餅乾的 ${c}/${d}。`, items: [
    [1, timesItem(`第 1 步。一份大餅乾用 ${a}/${b} 公斤的麵粉。做 ${n} 份大餅乾，一共用幾公斤的麵粉？寫分數，不用寫單位。答案比 1 大時，寫假分數或帶分數都可以。`, n, a, b, '公斤',
      R(1, `${n} 份的麵粉，分母為什麼還是 ${b}？`, ['每一小份的大小沒有變，只是份數變多', '分母是題目給的數，題目給的都不能改', `${n} 比 ${b} 小，小的數不能乘到分母`], `做 ${n} 份，就是 ${n} 個 ${a}/${b} 相加，寫成 ${a}/${b} × ${n}。每一小份還是 1/${b} 公斤，只是份數變成 ${n * a} 份。`), [], true)],
    [1, partItem(`第 2 步。${n} 份大餅乾一共用 ${big} 公斤的麵粉。麵粉每公斤 ${P} 元。這些麵粉要幾元？${NOUNIT}`, P, ft, fb, '元',
      R(1, `為什麼是 ${P} 乘以 ${big}？`, ['每公斤的價錢 × 公斤數 = 總價', '價錢比較大，大的數要寫在前面', '公斤數是分數，分數只能用乘的'], `1 公斤 ${P} 元。${big} 公斤就是 ${P} 元的 ${big} 倍，所以用 ${P} × ${big}。`))],
    [2, ffItem(`第 3 步。一份大餅乾用 ${a}/${b} 公斤的麵粉。一份小餅乾用的麵粉是它的 ${c}/${d}。一份小餅乾用幾公斤的麵粉？寫成最簡分數，不用寫單位。`, a, b, c, d, '公斤',
      R(0, `小餅乾的麵粉為什麼是 ${a}/${b} × ${c}/${d}？`, ['它是大餅乾麵粉量的幾分之幾', '兩個數都比 1 小，比 1 小的要相乘', '小餅乾比較小，變小要用乘法'], `「一份大餅乾的 ${c}/${d}」是取 ${a}/${b} 公斤的一部分，所以用 ${a}/${b} × ${c}/${d}。`))],
    [2, ffItem(`第 4 步。一份小餅乾用 ${small} 公斤的麵粉。小餅乾用的糖，重量是麵粉的 ${e}/${f}。一份小餅乾用幾公斤的糖？寫成最簡分數，不用寫單位。`, st, sb, e, f, '公斤',
      R(1, '糖的重量會比麵粉的重量多還是少？', ['比較少，因為乘以比 1 小的數', '比較多，因為乘法會讓數變大', '一樣多，因為兩個都是分數'], `${e}/${f} 比 1 小。麵粉的重量乘以比 1 小的數，積比麵粉的重量小。所以糖比麵粉少。`),
      [E('gave_flour', '寫成麵粉的重量', small, '這是麵粉的重量。糖是它的幾分之幾，還要再乘。', 0)])]] }
})
export const unit = U
// these questions accept a whole number, a decimal or a mixed number: show the extra cell
withMixed(unit,['mathg5.s1.d3.a', 'mathg5.s2.d3.a', 'mathg5.m3#0'])
