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
init('math6', 6, '比與比值', '寫出比，算比值，再用相等的比求未知的量。', ['比值與最簡比', '用比求未知量'], ['N-6-6'], [
  { up: '兩個量的單位不同，或是小數，要先整理再化簡。', down: '先做兩項都是整數、公因數容易找的題目。' },
  { up: '倍數不是整數，或要先算總份數。', down: '先做倍數是整數的題目。' }])

K('比：兩個量照順序寫', ['比用來比較兩個量。', '果汁 2 杯配水 3 杯，果汁和水的比寫成 2：3。', '順序很重要：先說的量寫在前面，叫前項；後面的叫後項。', '2：3 和 3：2 是不同的比。'],
  ['糖 1 匙配水 5 匙。「水和糖的比」是哪一個？', '題目先說水，再說糖。水 5 匙寫前面，糖 1 匙寫後面。',
    '5：1', ['1：5', '這是糖和水的比。題目問水和糖，水要寫前面。'], ['1：6', '6 是糖和水的總和，不是題目問的量。']])
K('比值：前項除以後項', ['前項除以後項的結果叫比值。', '2：3 的比值是 2 ÷ 3 = 2/3。', '比值說前項是後項的幾倍。', '比值相同的比是相等的比，例如 2：3 和 4：6 的比值都是 2/3。'],
  ['6：8 的比值是多少？', '6 ÷ 8 = 6/8，約分後是 3/4。', '3/4', ['4/3', '這是後項除以前項。比值是前項除以後項。'], ['2', '這是 8 − 6。比值用除法，不是減法。']])
K('最簡比：同除以最大公因數', ['前項和後項同乘或同除一個不是 0 的數，比值不變。', '把兩項同除以最大公因數，就得到最簡比。', '最簡比的兩項都是整數，而且不能再同除。'],
  ['哪一個是 20：30 的最簡比？', '20 和 30 的最大公因數是 10。同除以 10 得到 2：3。', '2：3', ['10：15', '10 和 15 還能同除以 5，還不是最簡。'], ['3：2', '前後項的順序反了。']],
  { steps: ['12：18。12 和 18 的最大公因數是 6。', '12 ÷ 6 = 2，18 ÷ 6 = 3。', '最簡比是 2：3。檢查：12 ÷ 18 和 2 ÷ 3 的比值都是 2/3。'] })
K('生活例子：照比例調油漆', ['粉紅漆的配方：紅漆和白漆的比是 2：5。', '現在用了 6 公升紅漆，要配幾公升白漆？', '相等的比，兩項要乘相同的倍數。照下面三步做。'],
  ['上面的例子，為什麼白漆是 5 × 3，不是 5 + 4？', '紅漆變成 3 倍，白漆也要變成 3 倍，比值才一樣。各加 4 會變成 6：9，比值變了。',
    '兩項乘相同的倍數，比值才不變', ['兩種算法答案一樣，都可以', '5 × 3 = 15，5 + 4 = 9，答案不同。只有乘法能保持比值。'], ['3 是 5 − 2', '3 是 6 ÷ 2 算出來的倍數，不是相減來的。']],
  { steps: ['紅漆從 2 變成 6：6 ÷ 2 = 3，是 3 倍。', '白漆也要 3 倍：5 × 3 = 15 公升。', '檢查：6：15 同除以 3 是 2：5，和配方相同。'] })
K('最常見的錯，什麼時候用', ['最常見的錯有兩種。', '第一種是順序顛倒，把甲比乙寫成乙比甲。', '第二種是用加的，例如把 2：5 變成 6：9。', '看到「照同樣的比例放大或縮小」，就用乘或除。'],
  ['食譜：米 1 杯配水 2 杯。小明用 3 杯米配 4 杯水（各加 2 杯）。會怎樣？', '米變成 3 倍，水也要 3 倍，是 6 杯。4 杯太少。',
    '水太少，要 6 杯才對', ['水量剛好', '1：2 和 3：4 的比值不同。各加相同的數，比會改變。'], ['水太多', '照 1：2，3 杯米要 6 杯水。4 杯比 6 杯少。']])

const C3 = (rng, lo, hi) => { const m = rng.int(lo, hi); let n = rng.int(lo, hi); while (gcd(m, n) > 1 || m === n) n = n % hi + 1; return [m, n] }
const sp = g => [2, 3, 5, 7].find(p => g % p === 0)
// Second reason sets for shared builders; each one asks about the step it frames.
const WHY_MEANS = (front, back, wrong = `${front}占兩個量總和的幾分之幾`) => R(1, '算出來的比值代表什麼？', [`${front}是${back}的幾倍`, `${front}比${back}多了多少`, wrong], '比值是前項除以後項，表示前項是後項的幾倍。這個倍數可以是分數。')
const WHY_BACK = R(2, '為什麼後項也要除以相同的數？', ['兩項同除以一個數，比值才不變', '後項比前項大，所以也要跟著變小', '只除前項的話，前項會變成分數'], '只有兩項同乘或同除以相同的數，比值才不變。只除其中一項，比就改變了。')
// Ratio value a / b as a reduced fraction.
function rv(prompt, a, b, front = '前項', back = '後項') {
  const g = gcd(a, b)
  return item(prompt + '寫成最簡分數；比值是整數時寫整數。', [
    S('選比值的算法', `比值 = ${front} ÷ ${back} = ${a} ÷ ${b}。`, C([`${front} ÷ ${back}`, `${back} ÷ ${front}`, `${front} − ${back}`], 0), undefined, `「${front}：${back}」的比值，用哪一個算式算？`),
    S('寫成分數，再約分', `${a} ÷ ${b} = ${a}/${b}` + (g > 1 ? `。分子分母同除以 ${g}，得到 ${fr(a, b)}。` : '。不能再約分。'), F(fr(a, b), '', 'reduced'), '除法可以寫成分數：被除數當分子，除數當分母。再約分。')],
  R(0, '為什麼是前面的量除以後面的量？', ['比值是前項除以後項，順序反了意思不同', '比值要用大的數除以小的數，才會比 1 大', '除法可以交換順序，但習慣把前項寫前面'], '比值表示前項是後項的幾倍。順序反過來，會變成後項是前項的幾倍。'),
  ['先確認哪個量是前項，哪個量是後項。', '比值是前項除以後項，寫成分數後約分。'],
  [E('reversed', '前後項顛倒', fr(b, a), '比值是前項除以後項。檢查是誰除以誰。', 0),
    E('subtracted', '用減法', Math.abs(a - b), '比值用除法算，不是算兩個量相差多少。', 0),
    E('over_total', '除以總和', fr(a, a + b), '後項是題目說的第二個量，不是兩個量的總和。', 0)])
}
// Back term of the simplest ratio of a : b (gcd must be above 1).
function simp(prompt, a, b) {
  const g = gcd(a, b), p = sp(g)
  return item(prompt + '寫整數。', [
    S('找前項和後項的最大公因數', `${a} 和 ${b} 的最大公因數是 ${g}。`, I(g), '找能同時整除兩項的最大的數。', `${a} 和 ${b} 的最大公因數是多少？`),
    S('算最簡比的前項', `${a} ÷ ${g} = ${a / g}。`, I(a / g), '前項除以最大公因數。', `${a}：${b} 化成最簡比，前項是多少？`),
    S('算最簡比的後項', `${b} ÷ ${g} = ${b / g}。最簡比是 ${a / g}：${b / g}。`, I(b / g), '後項也要除以相同的數。')],
  R(0, '為什麼要用「最大」公因數去除？', ['除完後兩項不能再同除，一次就到最簡', '用比較小的公因數去除，比值會跟著改變', '最大公因數除完，前項一定會變成 1'], '用任何公因數去除，比值都不變。用最大公因數，除一次就不能再除，直接得到最簡比。'),
  ['找出前項和後項的最大公因數。', '兩項都除以這個數。題目問的是比號後面那一項。'],
  [p < g && E('not_simplest', '沒有化到最簡', b / p, '兩項還能再同除一個數。除到不能再除為止。', 0),
    E('gave_front', '寫成前項', a / g, '題目問後項，就是比號後面的數。', 2),
    E('gave_gcd', '寫成公因數', g, '這是用來除的數。還要用後項除以它。', 2),
    E('subtracted_gcd', '兩項同減公因數', b - g, '化簡要用除的，不是用減的。', 2),
    E('unchanged', '後項沒有除', b, '後項也要除以相同的數。', 2)])
}
// Known ratio m : n. One term is scaled by k and given; find the other. askBack: the front is given.
function scaleQ(prompt, m, n, k, askBack, unit) {
  const from = askBack ? m : n, to = askBack ? n : m, given = from * k, ans = to * k
  return item(prompt + '寫整數，不用寫單位。', [
    S('算放大的倍數', `${given} ÷ ${from} = ${k}。是 ${k} 倍。`, I(k), '用已知的量除以比裡面對應的那一項。', `${given} 是 ${from} 的幾倍？`),
    S('另一項乘相同的倍數', `${to} × ${k} = ${ans}。檢查：${askBack ? given + '：' + ans : ans + '：' + given} 化簡後是 ${m}：${n}。`, I(ans, unit), '另一項也要乘相同的倍數。')],
  R(1, '為什麼另一項也要乘相同的倍數？', ['兩項乘相同的倍數，比值才不會改變', '兩項相差多少要保持一樣才對', '另一項乘了以後，兩項的和才是整數'], '相等的比，比值相同。兩項同乘一個數，比值不變；加相同的數，比值會改變。'),
  ['先看已知的量對應比的前項還是後項。', '算出它放大了幾倍，另一項也乘相同的倍數。'],
  [E('added', '用加的', to + given - from, '照比例放大要用乘的。兩項加相同的數，比會改變。', 1),
    E('wrong_term', '對應到另一項', fr(given * from, to), '先確認已知的量對應比的前項還是後項，再算倍數。', 0),
    E('gave_factor', '只寫了倍數', k, '這是倍數。還要把另一項乘上它。', 1)])
}
// Split total T by a : b; ask the first share.
function share(prompt, T, a, b, unit) {
  const each = T / (a + b)
  return item(prompt + '寫整數，不用寫單位。', [
    S('算總份數', `${a} + ${b} = ${a + b}。全部共 ${a + b} 份。`, I(a + b), '把比的兩項加起來。', `${a}：${b} 的兩項相加，全部共幾份？`),
    S('算一份是多少', `${T} ÷ ${a + b} = ${each}。`, I(each), '用總量除以總份數。', `全部是 ${T}，平分成 ${a + b} 份，一份是多少？`),
    S('算前項那一邊的量', `${a} × ${each} = ${a * each}。`, I(a * each, unit), '用前項的份數乘一份的量。')],
  R(0, '為什麼要先把比的兩項加起來？', ['總量是兩邊合起來的，先算一共幾份', '兩項相加以後，才知道哪一邊拿得多', '相加得到的數，就是每一份有多少'], '比的兩項說兩邊各占幾份。兩項相加是總份數，總量除以總份數才是一份的量。'),
  ['比的兩項是兩邊各占的份數。', '先算總份數，再算一份是多少。', '題目問的是前項那一邊。'],
  [E('gave_each', '寫成一份的量', each, '這是一份的量。還要乘上前項的份數。', 2),
    E('gave_other', '寫成另一邊的量', b * each, '這是後項那一邊的量。題目問前項那一邊。', 2),
    E('no_total', '沒有算總份數', fr(T * a, b), '總量是兩邊合起來的。要先把兩項相加，算出總份數。', 0),
    E('divide_by_own', '總量直接除以前項', fr(T, a), '總量是兩邊合起來的。要先把兩項相加，算出總份數。', 0)])
}
// Which mix has the larger sugar-to-water ratio value.
function cmpR(prompt, a, b, c, d, n1, n2, same) {
  const v = a * d === c * b ? 2 : a * d > c * b ? 0 : 1, L = lcm(b / gcd(a, b), d / gcd(c, d))
  return item(prompt, [
    S(`算${n1}的比值`, `${a} ÷ ${b} = ${fr(a, b)}。`, F(fr(a, b)), '前項除以後項，寫成分數。', `${n1}的比值 ${a} ÷ ${b} 是多少？寫成分數或整數。`),
    S(`算${n2}的比值`, `${c} ÷ ${d} = ${fr(c, d)}。`, F(fr(c, d)), '前項除以後項，寫成分數。', `${n2}的比值 ${c} ÷ ${d} 是多少？寫成分數或整數。`),
    S('比較兩個比值', `通分成分母 ${L}：${a * L / b}/${L} 和 ${c * L / d}/${L}。` + (v === 2 ? '兩個比值相等。' : `${v ? n2 : n1}的比值比較大。`), C([n1, n2, same], v))],
  R(2, '為什麼要比「比值」，不能只比前項？', ['前項多，後項也可能更多，要看倍數', '比值是小數或分數，算起來比前項準確', '前項要和後項相加，得到總量才能比'], '只看前項不公平，因為後項也不同。比值把兩邊換成「前項是後項的幾倍」，才能比較。'),
  ['分別算出兩邊的比值。', '把兩個比值通分，再比大小。'],
  [0, 1, 2].filter(i => i !== v).map(i => E(i === 2 ? 'thought_equal' : 'compare_front', i === 2 ? '以為相等' : '沒有比比值', i, '不能只看其中一項。兩邊都算出比值，通分後再比。', 2)))
}

T('s1.d1', 1, 1, false, rng => {
  const [m, n] = C3(rng, 1, 7), g = rng.int(1, 3)
  return { params: { a: m * g, b: n * g }, ...rv(`${m * g}：${n * g} 的比值是多少？`, m * g, n * g) }
})
T('s1.d2.a', 1, 2, false, rng => {
  const [m, n] = C3(rng, 1, 7), g = rng.pick([2, 3, 4, 5, 6, 8])
  return { params: { a: m * g, b: n * g }, ...simp(`把 ${m * g}：${n * g} 化成最簡比。最簡比的後項是多少？`, m * g, n * g) }
})
T('s1.d2.b', 1, 2, true, rng => {
  const m = rng.int(1, 3), cm = rng.pick([20, 25, 40, 50, 60, 75, 80]), a = 100 * m
  const it = item(`緞帶長 ${m} 公尺，紙條長 ${cm} 公分。緞帶長度和紙條長度的比值是多少？寫成最簡分數；比值是整數時寫整數。`, [
    S('把緞帶的長度換成公分', `1 公尺 = 100 公分。${m} 公尺 = ${a} 公分。`, I(a, '公分'), '兩個量的單位要相同。把公尺換成公分。', `緞帶長 ${m} 公尺，是幾公分？`),
    S('前項除以後項，再約分', `${a} ÷ ${cm} = ${a}/${cm} = ${fr(a, cm)}。`, F(fr(a, cm), '', 'reduced'), '用換好單位的緞帶長度除以紙條長度。')],
  R(0, '為什麼要先換成相同的單位？', ['單位不同時，數字不能直接相比', '公分的數字比較大，算出來的比值才夠大', '比值規定要用最小的單位來算'], '1 公尺和 1 公分不一樣長。兩個量的單位相同，數字相除才是真正的倍數。'),
  ['先看兩個量的單位是不是相同。', '把公尺換成公分，再用前項除以後項。'],
  [E('unit_ignored', '沒有換單位', fr(m, cm), '兩個量的單位不同。先換成相同的單位，再算比值。', 0),
    E('reversed', '前後項顛倒', fr(cm, a), '題目先說緞帶，緞帶是前項。比值是前項除以後項。', 1)])
  return { params: { m, cm }, ...it }
})
T('s1.d3.a', 1, 3, false, rng => {
  const [m, n] = C3(rng, 1, 7), g = rng.pick([2, 3, 4, 5, 6]), a = m * g, b = n * g
  const it = item(`把 ${a / 10}：${b / 10} 化成最簡整數比。最簡比的後項是多少？寫整數。`, [
    S('兩項同乘 10，寫出新的後項', `${a / 10} × 10 = ${a}，${b / 10} × 10 = ${b}。變成 ${a}：${b}。`, I(b), '兩項同乘十，把小數變成整數。', `${a / 10}：${b / 10} 的兩項同乘 10，新的後項是多少？`),
    S(`找 ${a} 和 ${b} 的最大公因數`, `最大公因數是 ${g}。`, I(g), '找能同時整除兩項的最大的數。', `${a} 和 ${b} 的最大公因數是多少？`),
    S('後項除以最大公因數', `${b} ÷ ${g} = ${n}。最簡比是 ${m}：${n}。`, I(n), '兩項都除以最大公因數。題目問後項。')],
  R(0, '為什麼可以把兩項同乘 10？', ['兩項同乘一個不是 0 的數，比值不變', '比的兩項規定是整數，小數不算是比', '同乘 10 以後比值變 10 倍，最後再除回來'], '前項和後項同乘一個數，比值不變。乘 10 可以先把小數變成整數，再化簡。'),
  ['先把兩項同乘一個數，變成整數。', '再把兩項同除以最大公因數。'],
  [E('not_simplest', '變成整數後沒有化簡', b, '兩項變成整數後，還能再同除一個數。', 1),
    E('gave_front', '寫成前項', m, '題目問後項，就是比號後面的數。', 2),
    E('gave_gcd', '寫成公因數', g, '這是用來除的數。還要用後項除以它。', 2)])
  return { params: { a, b }, ...it }
})
T('s1.d3.b', 1, 3, true, rng => {
  const a = rng.int(1, 4), b = rng.int(2, 9), c = rng.int(1, 4), d = rng.int(2, 9)
  return { params: { a, b, c, d }, ...cmpR(`兩杯糖水。甲杯：糖 ${a} 匙、水 ${b} 匙。乙杯：糖 ${c} 匙、水 ${d} 匙。比較「糖和水的比值」，哪一杯比較甜？`, a, b, c, d, '甲杯', '乙杯', '一樣甜') }
})

T('s2.d1', 2, 1, false, rng => {
  const [m, n] = C3(rng, 1, 6), k = rng.int(2, 6)
  return { params: { m, n, k }, ...scaleQ(`${m}：${n} = ${m * k}：□。□ 是多少？`, m, n, k, true) }
})
T('s2.d2.a', 2, 2, false, rng => {
  const [m, n] = C3(rng, 1, 7).sort((x, y) => x - y), k = rng.int(2, 8), back = rng.int(0, 1) === 1
  return { params: { m, n, k, back }, ...scaleQ(back ? `調粉紅漆，紅漆和白漆的比是 ${m}：${n}。紅漆用了 ${m * k} 公升，白漆要用幾公升？` : `調粉紅漆，紅漆和白漆的比是 ${m}：${n}。白漆用了 ${n * k} 公升，紅漆要用幾公升？`, m, n, k, back, '公升') }
})
T('s2.d2.b', 2, 2, true, rng => {
  const [m, n] = C3(rng, 2, 7), k = rng.int(3, 9)
  return { params: { m, n, k }, ...scaleQ(`一張照片寬和高的比是 ${m}：${n}。照相同的比例放大，放大後寬是 ${m * k} 公分。放大後的高是幾公分？`, m, n, k, true, '公分') }
})
T('s2.d3.a', 2, 3, false, rng => {
  const [m, n] = C3(rng, 1, 5), g = rng.pick([2, 4, 6]), k = rng.pick([3, 5, 7, 9]), a = m * g, b = n * g, c = m * k
  const it = item(`${a}：${b} = ${c}：□。□ 是多少？寫整數。`, [
    S('先把左邊化成最簡比，寫出後項', `${a} 和 ${b} 同除以 ${g}，得到 ${m}：${n}。`, I(n), '兩項同除以最大公因數。', `${a}：${b} 化成最簡比，後項是多少？`),
    S('算最簡比放大幾倍', `${c} ÷ ${m} = ${k}。`, I(k), '用右邊的前項除以最簡比的前項。', `前項從最簡比的 ${m} 變成 ${c}，是乘以多少？`),
    S('後項乘相同的倍數', `${n} × ${k} = ${n * k}。`, I(n * k), '後項也要乘相同的倍數。')],
  R(0, '為什麼先化成最簡比？', ['先化簡，倍數才是整數，比較好算', '不先化簡，兩邊的比值就不相等', '兩邊的前項要先變成一樣的數'], `${c} 不是 ${a} 的整數倍。先化成最簡比，倍數就變成整數，比值沒有改變。`),
  ['右邊的前項不是左邊前項的整數倍。先把左邊化成最簡比。', '再算最簡比放大幾倍，後項乘相同的倍數。'],
  [E('added', '用加的', b + c - a, '相等的比要用乘或除。兩項加減相同的數，比會改變。', 2),
    E('gave_factor', '只寫了倍數', k, '這是倍數。還要把最簡比的後項乘上它。', 2),
    E('front_scaled', '寫成前項', c, '題目問等號右邊的後項。', 2)])
  return { params: { a, b, c }, ...it }
})
T('s2.d3.b', 2, 3, true, rng => {
  const [a, b] = C3(rng, 1, 6), each = rng.int(2, 9), T0 = (a + b) * each
  return { params: { a, b, each }, ...share(`哥哥和弟弟分 ${T0} 張貼紙。哥哥和弟弟的張數比是 ${a}：${b}。哥哥拿到幾張？`, T0, a, b, '張') }
})

const o1 = ['15：12', '12：15', '12：27', '15：27']
B('s1.b1', 1, 1, false, item('班上男生 12 人，女生 15 人。「女生人數和男生人數的比」是哪一個？', [
  S('找出題目先說的量是幾人', '題目問女生和男生的比。先說女生，女生是 15 人。', I(15), undefined, '題目問的比，先說的那個量是幾人？'),
  S('先說的量寫在前面', '女生 15 人寫前面，男生 12 人寫後面。', C(o1, 0))],
R(1, '為什麼不能寫成 12：15？', ['12：15 是男生比女生，順序和題目相反', '大的數 15 要寫在前面，比值才大於 1', '12：15 還沒化簡，化簡後才是正確的'], '比的順序要照題目說的順序。題目問女生和男生，所以女生寫前面。'),
['看題目先說哪一個量。', '先說的量寫在比號前面。'],
[E('reversed', '前後項顛倒', 1, '題目問女生和男生。先說的量要寫前面。', 1),
  E('used_total', '用了全班人數', 2, '題目只比女生和男生，沒有問全班。', 0),
  E('used_total', '用了全班人數', 3, '題目只比女生和男生，沒有問全班。', 0)]))
const o2 = ['4：6', '6：9', '3：2', '4：5', '20：30']
B('s1.b2', 1, 2, false, item('哪些比和 2：3 相等？選出全部。', [
  S('算 2：3 的比值', '2 ÷ 3 = 2/3。', F('2/3'), undefined, '2：3 的比值是多少？寫成分數。'),
  S('選出比值也是 2/3 的比', '4/6、6/9、20/30 約分後都是 2/3。3：2 的比值是 3/2，4：5 的比值是 4/5。', M(o2, [0, 1, 4]))],
R(1, '4：5 是 2：3 各加 2，為什麼不相等？', ['兩項各加相同的數以後，比值會跟著改變', '4：5 化簡以後才會是 2：3', '加法只能用在前項，不能用在後項'], '2 ÷ 3 = 2/3，4 ÷ 5 = 4/5，比值不同。只有同乘或同除才能保持比值。'),
['相等的比，比值相同。', '把每個比的比值算出來，約分後比較。'],
[E('picked_reversed', '選到順序相反的比', [0, 1, 2], '有一個比的順序反了，比值不同。', 1),
  E('picked_added', '選到各加相同數的比', [0, 1, 3], '兩項加相同的數，比值會改變。算算看它的比值。', 1),
  E('picked_added', '選到各加相同數的比', [0, 3, 4], '兩項加相同的數，比值會改變。算算看它的比值。', 1)]))
const o3 = ['1：2', '1：5', '2：3', '1：4']
B('s1.b3', 1, 2, true, item('四杯糖水的「糖和水的比」是 1：2、1：5、2：3、1：4。比值越大越甜。從最不甜排到最甜。', [
  S('算 2：3 的比值', '2 ÷ 3 = 2/3。其他三杯是 1/2、1/5、1/4。', F('2/3'), undefined, '2：3 的比值是多少？寫成分數。'),
  S('把比值從小排到大', '1/5 < 1/4 < 1/2 < 2/3。', O(o3, [1, 3, 0, 2]))],
R(1, '為什麼 1：5 最不甜？', ['同樣 1 匙糖，配的水最多', '水有 5 匙，是四杯裡數字最大的，所以最濃', '1：5 的比值是 5，比其他三杯都大'], '糖都是 1 匙時，水越多越不甜。1：5 的水最多，比值 1/5 最小。'),
['算出每一杯的比值。', '比值小的排前面。分子相同時，分母大的分數比較小。'],
[E('reversed_order', '排成最甜到最不甜', [2, 0, 3, 1], '題目要從最不甜排到最甜，比值小的在前面。', 1),
  E('by_back_term', '照後項由小到大排', [0, 2, 3, 1], '後項大不代表比較甜。要比比值。', 1)]))
const o4 = ['各減 3 以後，比值從 2/3 變成 1/2', '化簡只能除前項，不能動後項', '6：9 已經是最簡比，不能再化簡', '應該各加 3 才對']
B('s1.b4', 1, 3, false, item('小明把 6：9 化簡。他把兩項各減 3，寫成 3：6。他錯在哪裡？', [
  S('找 6 和 9 的最大公因數', '6 和 9 的最大公因數是 3。', I(3), undefined, '6 和 9 的最大公因數是多少？'),
  S('比較原來和小明寫的比值', '6 ÷ 9 = 2/3，3 ÷ 6 = 1/2，比值變了。正確是同除以 3，得到 2：3。', C(o4, 0))],
R(1, '化簡為什麼用「同除」，不用「同減」？', ['同除以一個數比值不變，同減一個數比值會變', '減法只能用在整數的比', '同除算出來的數比較小才叫最簡'], '化簡後的比要和原來相等，也就是比值相同。只有同乘、同除能保持比值。'),
['化簡前後，比值要相同。', '算一算小明寫的比，比值和原來一樣嗎？'],
[E('one_term', '以為只能動前項', 1, '化簡時前項和後項都要除以相同的數。', 1),
  E('already_simple', '以為已經最簡', 2, '這兩項還有大於一的公因數，可以再化簡。', 0),
  E('add_instead', '以為要用加的', 3, '加和減都會改變比值。化簡要用除的。', 1)]))
const o5 = ['水也變成原來的 2 倍', '水多加 1 杯', '水不用變', '水變成原來的一半']
B('s2.b1', 2, 1, false, item('果汁原汁和水的比是 1：3。原汁變成原來的 2 倍。要喝起來一樣濃，水要怎麼變？', [
  S('原汁變成 2 倍後，前項是多少', '1 × 2 = 2。', I(2), undefined, '比的前項 1 變成 2 倍，新的前項是多少？'),
  S('後項做一樣的事', '水也乘 2：3 × 2 = 6。2：6 化簡後是 1：3，一樣濃。', C(o5, 0))],
R(1, '「水多加 1 杯」為什麼不行？', ['2：4 的比值是 1/2，原來是 1/3', '加水會讓果汁變淡，所以一杯水都不能加', '原汁變多以後，水應該減少才會一樣濃'], '原汁 2、水 4 的比是 2：4，化簡是 1：2，比原來的 1：3 濃。'),
['一樣濃，表示原汁和水的比不變。', '前項乘幾，後項就乘幾。'],
[E('added', '用加的', 1, '原汁多了一杯，水也多一杯，比值會改變。要用乘的。', 1),
  E('unchanged', '以為水不用變', 2, '原汁變多而水不變，會變濃。', 1),
  E('opposite', '以為水要變少', 3, '原汁變多，水要跟著變多，才會一樣濃。', 1)]))
const o6 = ['水太少，應該用 6 杯水', '水太多，應該用 3 杯水', '水量剛好', '水太少，應該用 5 杯水']
B('s2.b2', 2, 2, false, item('食譜：米 1 杯配水 2 杯。小明用 3 杯米，配了 4 杯水（米和水各多加 2 杯）。結果會怎樣？', [
  S('米從 1 杯變 3 杯，是幾倍', '3 ÷ 1 = 3。', I(3), undefined, '米從 1 杯變成 3 杯，是原來的幾倍？'),
  S('水也乘相同的倍數，再和 4 杯比', '2 × 3 = 6。要 6 杯水，小明只用 4 杯，太少。', C(o6, 0))],
R(1, '為什麼「各多加 2 杯」不對？', ['比會從 1：2 變成 3：4，比值不同', '水一次加 2 杯太多，應該只加 1 杯才對', '米和水各加 2 杯以後，總量變成太多了'], '1：2 的比值是 1/2，3：4 的比值是 3/4。比值變了，飯會比較硬。'),
['照食譜，米和水的比不能變。', '先算米變成幾倍，水也乘相同的倍數。'],
[E('too_much', '以為水太多', 1, '米變多了，水也要變多。算算看米變成幾倍。', 0),
  E('add_ok', '以為各加相同的量可以', 2, '加相同的量，比會改變。算算看兩個比的比值。', 1),
  E('wrong_amount', '倍數算錯', 3, '水要乘上和米相同的倍數，不是用加的。', 1)]))
const o7 = ['紅漆 4 公升，白漆 10 公升', '紅漆 6 公升，白漆 15 公升', '紅漆 5 公升，白漆 8 公升', '紅漆 5 公升，白漆 2 公升']
B('s2.b3', 2, 2, true, item('粉紅漆的配方是紅漆和白漆 2：5。哪些配法調出來的顏色和配方相同？選出全部。', [
  S('算配方的比值', '2 ÷ 5 = 2/5。', F('2/5'), undefined, '配方 2：5 的比值是多少？寫成分數。'),
  S('選出比值也是 2/5 的配法', '4：10 和 6：15 化簡後都是 2：5。5：8 是各加 3，5：2 是順序反了。', M(o7, [0, 1]))],
R(1, '紅漆 5 公升、白漆 2 公升，為什麼顏色不同？', ['紅漆和白漆的量對調了，紅漆變得比白漆多', '總量只有 7 公升，比配方少太多', '5：2 化簡以後會變成 3：1'], '配方是紅 2、白 5，白漆比較多。反過來紅漆比較多，顏色會深很多。'),
['顏色相同，表示紅漆和白漆的比和配方相等。', '把每一種配法化成最簡比，和配方比較。'],
[E('picked_added', '選到各加相同量的配法', [0, 2], '有一種配法是配方各加三公升，比值已經改變。', 1),
  E('picked_added', '選到各加相同量的配法', [1, 2], '有一種配法是配方各加三公升，比值已經改變。', 1),
  E('picked_reversed', '選到順序相反的配法', [0, 3], '有一種配法把紅漆和白漆的量對調了。', 1)]))
const o8 = ['算一份：40 ÷ 5 = 8', '檢查：16 + 24 = 40', '算總份數：2 + 3 = 5', '算兩人各得：2 × 8 = 16，3 × 8 = 24']
B('s2.b4', 2, 3, false, item('40 顆糖照 2：3 分給兩個人。把四個步驟排成正確的順序。', [
  S('決定第一步要先算什麼', '要先知道全部分成幾份，才能算一份是多少。', C(['總份數', '一份的顆數', '兩人相差幾顆'], 0), undefined, '按比例分配，第一步要先算什麼？'),
  S('排出全部順序', '總份數，一份的量，兩人各得的量，最後檢查總和。', O(o8, [2, 0, 3, 1]))],
R(0, '為什麼不能直接用 40 ÷ 2？', ['2 只是一個人的份數，40 顆是兩人的', '40 ÷ 2 = 20，超過全部糖果的一半了', '要先除以比較大的 3，再除以 2 才對'], '40 顆是兩人合起來的量，對應的是總份數 5 份，不是其中一人的 2 份。'),
['總量對應的是總份數。', '先算總份數，再算一份，最後乘各自的份數。'],
[E('each_first', '先算一份', [0, 2, 3, 1], '還不知道總份數時，算不出一份是多少。', 0),
  E('check_early', '太早檢查', [2, 0, 1, 3], '要先算出兩人各得多少，才能檢查總和。', 1)]))

X(1, rng => {
  const [m, n] = C3(rng, 2, 7), g = rng.int(2, 4), a = m * g, b = n * g, c = rng.int(2, 6), d = rng.int(3, 8)
  return { params: { a, b, c, d }, alt: { 2: WHY_MEANS('女生人數', '全班人數', '女生人數是男生人數的幾倍') }, context: `六年甲班有男生 ${a} 人、女生 ${b} 人。一步一步整理這個班的男女生比。`, items: [
    [1, rv(`第 1 步。男生人數和女生人數的比值是多少？`, a, b, '男生人數', '女生人數')],
    [1, simp(`第 2 步。把男生和女生的比 ${a}：${b} 化成最簡比。最簡比的後項是多少？`, a, b)],
    [1, rv(`第 3 步。全班共 ${a + b} 人。女生人數和全班人數的比值是多少？`, b, a + b, '女生人數', '全班人數')],
    [1, cmpR(`第 4 步。甲班男生和女生的比是 ${m}：${n}。乙班男生 ${c} 人、女生 ${d} 人。哪一班「男生和女生的比值」比較大？`, m, n, c, d, '甲班', '乙班', '一樣大')]] }
})
X(2, rng => {
  const m = rng.int(1, 3), cm = rng.pick([40, 50, 60, 80]), a = 100 * m, g = gcd(a, cm)
  const unitQ = item(`第 1 步。桌子的長是 ${m} 公尺。換成公分是幾公分？寫整數，不用寫單位。`, [
    S('寫出 1 公尺是幾公分', '1 公尺 = 100 公分。', I(100), undefined, '1 公尺是幾公分？'),
    S('乘上公尺數', `${m} × 100 = ${a}。`, I(a, '公分'))],
  R(1, '為什麼要先把長換成公分？', ['寬的單位是公分，單位相同才能比', '公分比公尺小，量出來的長度比較準', '比的前項要比後項大，所以要換成大的數'], '長和寬要用相同的單位，數字才能直接比。'),
  ['一公尺等於一百公分。', '把公尺數乘上一百。'],
  [E('times_ten', '乘成十倍', 10 * m, '一公尺是一百公分，不是十公分。', 0), E('divided', '用成除法', fr(m, 100), '公尺換成公分，數字會變大。要用乘的。', 1)])
  return { params: { m, cm }, alt: { 2: WHY_BACK, 3: WHY_MEANS('寬', '長') }, context: `一張桌子長 ${m} 公尺、寬 ${cm} 公分。一步一步算出長和寬的比。`, items: [
    [1, unitQ],
    [1, rv(`第 2 步。長 ${a} 公分，寬 ${cm} 公分。長和寬的比值是多少？`, a, cm, '長', '寬')],
    [1, simp(`第 3 步。把長和寬的比 ${a}：${cm} 化成最簡比。最簡比的後項是多少？`, a, cm)],
    [1, rv(`第 4 步。反過來看：寬和長的比 ${cm / g}：${a / g}，比值是多少？`, cm / g, a / g, '寬', '長')]] }
})
X(3, rng => {
  const [m, n] = C3(rng, 1, 5).sort((x, y) => x - y), g = rng.int(2, 4), k = rng.int(5, 9), each = rng.int(2, 6)
  return { params: { m, n, g, k, each }, alt: { 0: WHY_BACK, 1: WHY_MEANS('紅漆', '白漆') }, context: `油漆行調了一桶粉紅漆，用了紅漆 ${m * g} 公升、白漆 ${n * g} 公升。客人想要一樣的顏色。`, items: [
    [1, simp(`第 1 步。把紅漆和白漆的比 ${m * g}：${n * g} 化成最簡比。最簡比的後項是多少？`, m * g, n * g)],
    [1, rv(`第 2 步。紅漆和白漆的最簡比是 ${m}：${n}。紅漆和白漆的比值是多少？`, m, n, '紅漆', '白漆')],
    [2, scaleQ(`第 3 步。照 ${m}：${n} 的比，紅漆用 ${m * k} 公升時，白漆要用幾公升？`, m, n, k, true, '公升')],
    [2, share(`第 4 步。另一位客人總共要 ${(m + n) * each} 公升的粉紅漆，紅漆和白漆的比還是 ${m}：${n}。紅漆要用幾公升？`, (m + n) * each, m, n, '公升')]] }
})
export const unit = U
// these questions accept a whole number, a decimal or a mixed number: show the extra cell
withMixed(unit,['math6.s1.d1', 'math6.s1.d2.b', 'math6.s1.d3.b', 'math6.m1#0', 'math6.m1#2', 'math6.m1#3', 'math6.m2#1', 'math6.m2#3', 'math6.m3#1'])
