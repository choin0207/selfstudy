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
init('mathj5', 5, '除到小數和取概數', '有餘數就換成更小的單位繼續除。數太長就取概數。', ['除到小數：整數或小數除以整數', '用四捨五入法取概數'], ['N-5-9', 'N-5-11'], [
  { up: '把分數寫成小數，或先除再乘。', down: '先做商只有一位小數的題目。' },
  { up: '從概數反過來想原來的數，或比較兩家店的單價。', down: '先做直接取概數的題目。' }])

K('有餘數可以繼續除', ['3 ÷ 4：3 個 1 不夠分成 4 份。以前會寫「商 0 餘 3」。', '現在可以繼續分：把 3 換成 30 個 0.1，再除以 4。還有餘數，就再換成更小的單位。', '下面一步一步做。'],
  ['1 ÷ 2 是多少？', '1 換成 10 個 0.1。10 ÷ 2 = 5，是 5 個 0.1，也就是 0.5。', '0.5', ['2', '這是 2 ÷ 1。被除數是 1，除數是 2。'], ['0.2', '10 個 0.1 平分成 2 份，每份是 5 個 0.1。'], ['1.2', '這是把兩個數寫在小數點兩邊。要用除的。']],
  { steps: ['3 換成 30 個 0.1。30 ÷ 4 = 7 餘 2。商的十分位寫 7。', '餘下 2 個 0.1，換成 20 個 0.01。20 ÷ 4 = 5。商的百分位寫 5。', '3 ÷ 4 = 0.75。'] })
K('小數除以整數', ['7.2 公尺的繩子平分成 3 段，每段是 7.2 ÷ 3 公尺。', '7.2 是 72 個 0.1。72 ÷ 3 = 24，是 24 個 0.1，也就是 2.4。', '直式的做法和整數一樣。商的小數點，要對齊被除數的小數點。'],
  ['0.84 ÷ 4 是多少？', '0.84 是 84 個 0.01。84 ÷ 4 = 21，是 21 個 0.01，也就是 0.21。', '0.21', ['21', '這是 84 ÷ 4。21 個 0.01 要寫成小數。'], ['2.1', '0.84 有 2 位小數，商也要對齊，有 2 位小數。'], ['0.84', '平分成 4 份以後，每一份會比原來小。']])
K('分數和小數', ['分數就是分子除以分母。例：3/4 = 3 ÷ 4 = 0.75。', '分母是 2、4、5、8 的分數都除得盡。常用的幾個要記住：1/2 = 0.5，1/4 = 0.25，1/5 = 0.2，1/8 = 0.125。', '其他的用幾倍來算。例：3/8 是 3 個 1/8，0.125 × 3 = 0.375。'],
  ['3/5 寫成小數是多少？', '3/5 = 3 ÷ 5。3 換成 30 個 0.1，30 ÷ 5 = 6，所以是 0.6。', '0.6', ['3.5', '分數線不是小數點。要用分子除以分母。'], ['0.35', '不能把分子和分母直接寫在小數點後面。'], ['1.6', '這是 5 ÷ 3 的樣子。分子要當被除數。']])
K('用四捨五入法取概數', ['數太長時可以取概數，只留到需要的那一位。', '四捨五入法：看要留的那一位的右邊一位。是 0 到 4 就捨去，是 5 到 9 就進一。只看這一位。', '例：3.46 取到小數第一位，看 6，進一，約 3.5。3.44 看 4，捨去，約 3.4。'],
  ['2.449 用四捨五入法取概數到小數第一位，是多少？', '取到小數第一位，只看小數第二位。這一位是 4，捨去，約 2.4。', '2.4', ['2.5', '不可以先進到第二位，再進一次。只看小數第二位。'], ['2.45', '這是取到小數第二位。題目要取到小數第一位。'], ['2', '這是取到個位。題目要取到小數第一位。']])
K('除不盡時用概數', ['10 ÷ 3 = 3.333…，每一位都有餘數，除不完。', '這時照題目的要求取概數。要取到小數第一位，就除到小數第二位，再四捨五入。', '10 ÷ 3 除到第二位是 3.33，約 3.3。概數是很接近的數，不是剛好。', '檢查：3.3 × 3 = 9.9，很接近 10。'],
  ['20 ÷ 6 的商，用四捨五入法取概數到小數第一位，是多少？', '20 ÷ 6 除到小數第二位是 3.33。看第二位的 3，捨去，約 3.3。', '3.3', ['3.4', '小數第二位是 3，比 5 小，要捨去。'], ['3.33', '這是除到小數第二位的商。還要取概數到第一位。'], ['3', '這是取到個位。題目要取到小數第一位。']])

// n / 10^k as text: dec trims trailing zeros, raw keeps them.
const raw = (n, k) => { const s = String(n).padStart(k + 1, '0'); return k ? s.slice(0, -k) + '.' + s.slice(-k) : s }
const dec = (n, k) => k ? raw(n, k).replace(/0+$/, '').replace(/\.$/, '') : String(n)
const NUM = '寫小數或整數，不用寫單位。', SMALL = ['1', '0.1', '0.01', '0.001']
const PL = ['個位', '小數第一位', '小數第二位'], NEXT = ['小數第一位', '小數第二位', '小數第三位']
// V / 10^K rounded half up to k decimal places; returns the mantissa with k places.
const rnd = (V, K, k) => { const u = 10 ** (K - k), t = V + u / 2; return (t - t % u) / u }
const HOW = k => `用四捨五入法取概數到${PL[k]}。`

// a divided by b where the quotient ends within three decimal places: remainder, smaller unit, quotient.
function longItem(prompt, a, b, unit, reason, lead = [], extra = []) {
  const q0 = Math.floor(a / b), r0 = a % b, ds = []
  for (let r = r0; r;) { const t = r * 10; ds.push([t, Math.floor(t / b), t % b]); r = t % b }
  const K = ds.length, Qm = Number(String(q0) + ds.map(d => d[1]).join('')), ans = dec(Qm, K), n = lead.length
  const tail = ds.slice(1).map((d, i) => `餘下的換成 ${d[0]} 個 ${SMALL[i + 2]}，${d[0]} ÷ ${b} = ${d[1]}${d[2] ? ` 餘 ${d[2]}` : ''}。`).join('')
  return item(prompt, [...lead,
    S('先分整數的部分，寫出餘數', `${a} ÷ ${b} = ${q0} 餘 ${r0}。`, I(r0), '先看被除數裡面有幾個除數，剩下的就是餘數。', `${a} ÷ ${b}，整數的部分分完，餘多少？`),
    K === 1
      ? S('把餘數換成 0.1', `1 是 10 個 0.1。餘下的 ${r0} 換成 ${r0 * 10} 個 0.1。`, I(r0 * 10), '一個一可以換成十個零點一。', `餘下的 ${r0}，可以換成幾個 0.1？`)
      : S('把餘數換成 0.1 再除，寫出新的餘數', `${r0} 換成 ${ds[0][0]} 個 0.1。${ds[0][0]} ÷ ${b} = ${ds[0][1]} 餘 ${ds[0][2]}。`, I(ds[0][2]), '一個一可以換成十個零點一。換好以後再除一次。', `餘下的 ${r0} 換成 0.1 再除以 ${b}，又餘幾個 0.1？`),
    S('繼續除到沒有餘數，寫出商', K === 1 ? `${ds[0][0]} ÷ ${b} = ${ds[0][1]}，是 ${ds[0][1]} 個 0.1。商是 ${ans}。` : `${tail}商是 ${ans}。`, D(ans, unit), '每次有餘數，就換成更小的單位再除。商的每個數字寫在對應的位上。')],
  reason, ['先分整數的部分，看餘多少。', '把餘數換成更小的單位，再除一次。', '一直做到沒有餘數為止。'],
  [...extra, E('rem_as_decimal', '把餘數直接寫在小數點後面', dec(q0 * 10 + r0, 1), '餘數不能直接寫在小數點後面。要先換成更小的單位，再除一次。', n + 1),
    E('no_point', '沒有點小數點', Qm, '商的整數部分和小數部分之間，要點上小數點。', n + 2),
    E('int_only', '只寫整數部分', q0, '還有餘數。可以換成更小的單位繼續除。', n),
    E('misplaced', '商的數字寫錯位', dec(Qm, K + 1), '商的位數錯了。再對一次每個數字寫在哪一位。', n + 2)])
}
// V / 10^K divided by n with no remainder at the same place: count small units, divide, write the quotient.
function exactItem(prompt, V, K, n, unit, reason, lead = [], extra = []) {
  const U = SMALL[K], q = V / n, x = dec(V, K), ans = dec(q, K), m = lead.length
  return item(prompt, [...lead,
    S(`想一想：${x} 是幾個 ${U}`, `${x} 是 ${V} 個 ${U}。`, I(V), '想一想一個一可以換成幾個這樣的小單位，再算全部有幾個。', `${x} 是幾個 ${U}？`),
    S('當成整數來除', `${V} ÷ ${n} = ${q}。`, I(q), '先不看小數點，像整數一樣除。', `${V} ÷ ${n} 是多少？`),
    S('寫出商', `${q} 個 ${U} 是 ${ans}。商的小數點對齊被除數的小數點。`, D(ans, unit), '商是幾個小單位，就照那個單位寫成小數。')],
  reason, ['先看被除數是幾個小單位。', '像整數一樣除。', '商的小數點，對齊被除數的小數點。'],
  [...extra, E('no_point', '沒有點小數點', q, '這是有幾個小單位。還要寫成小數。', m + 2),
    E('one_less', '小數點往右錯一位', dec(q, K - 1), '商的小數點要對齊被除數的小數點。再對一次。', m + 2),
    E('one_more', '小數點往左錯一位', dec(q, K + 1), '商的小數點要對齊被除數的小數點。再對一次。', m + 2),
    E('times', '用成乘法', dec(V * n, K), '平分以後，每一份比原來小。要用除的。', m + 1)])
}
// V / 10^K rounded to k places: the digit to look at, drop or carry, the rounded number.
function roundItem(prompt, V, K, k, unit, reason, lead = [], extra = []) {
  const d = Math.floor(V / 10 ** (K - k - 1)) % 10, R = rnd(V, K, k), up = d >= 5, x = dec(V, K), m = lead.length
  const twice = rnd(rnd(V, K, k + 1), k + 1, k)
  return item(prompt, [...lead,
    S('找出要看的那一位，寫出這一位的數字', `取概數到${PL[k]}，要看右邊一位：${NEXT[k]}。這一位是 ${d}。`, I(d), '要留到哪一位，就看它右邊的那一位。只看這一位。', `${x} 要取概數到${PL[k]}。它右邊一位的數字是多少？`),
    S('決定捨去或進一', up ? `${d} 是 5 以上，要進一。` : `${d} 比 5 小，要捨去。`, C(['捨去', '進一'], up ? 1 : 0), undefined, `這一位是 ${d}。要捨去，還是進一？`),
    S('寫出概數', `${x} 約 ${dec(R, k)}。`, D(dec(R, k), unit), '捨去時，留下的數字不變。進一時，留下的最後一位加一。')],
  reason, ['先找到要留的最後一位。', '看它右邊的那一位，比五小就捨去，五以上就進一。', '右邊其他的數字都不用看。'],
  [...extra, ...(K > k + 1 ? [E('twice', '連續進位兩次', dec(twice, k), '不可以先取到下一位，再取一次。只看右邊的那一位。', m)] : []),
    E('wrong_way', '捨去和進一弄反', dec(up ? R - 1 : R + 1, k), '看一看右邊那一位，和五比一比。捨去和進一弄反了。', m + 1),
    E('kept_more', '多留了一位', dec(Math.floor(V / 10 ** (K - k - 1)), k + 1), '留的位數太多了。再看一次題目要取到哪一位。', m + 2)])
}
// a divided by b never ends: divide one place further than asked, then round to k places.
function quoRoundItem(prompt, a, b, k, unit, reason, lead = [], extra = []) {
  const T = Math.floor(a * 10 ** (k + 1) / b), R = rnd(T, k + 1, k), d = T % 10, m = lead.length
  return item(prompt, [...lead,
    S('想一想：要除到小數第幾位', `要取概數到${PL[k]}，就要多除一位，除到${NEXT[k]}。`, I(k + 1), '要比留下的位數多除一位，才知道要捨去還是進一。', `商要取概數到${PL[k]}。要除到小數第幾位？`),
    S('除到那一位，先不取概數', `${a} ÷ ${b} 除到${NEXT[k]}，商是 ${raw(T, k + 1)}，還有餘數。`, D(raw(T, k + 1)), '有餘數就換成更小的單位繼續除，除到需要的那一位就停。', `${a} ÷ ${b}，除到${NEXT[k]}，商是多少？`),
    S('四捨五入，寫出概數', `${NEXT[k]}是 ${d}，${d >= 5 ? '是 5 以上，進一' : '比 5 小，捨去'}。約 ${dec(R, k)}。`, D(dec(R, k), unit), '看最後除出來的那一位，比五小就捨去，五以上就進一。')],
  reason, ['這個除法除不完，所以要取概數。', '比要留的位數多除一位。', '看多除出來的那一位，決定捨去或進一。'],
  [...extra, E('wrong_way', '捨去和進一弄反', dec(d >= 5 ? R - 1 : R + 1, k), '看一看多除出來的那一位，和五比一比。捨去和進一弄反了。', m + 2),
    E('kept_more', '沒有取概數', raw(T, k + 1), '這是多除一位的商。還要四捨五入到題目要的那一位。', m + 2),
    E('int_only', '只寫整數部分', Math.floor(a / b), '還有餘數。照題目的要求，繼續除到需要的那一位。', m)])
}
const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)

T('s1.d1', 1, 1, false, rng => {
  const b = rng.pick([2, 4, 5]), a = rng.pick(range(3, 39).filter(v => b === 4 ? v % 4 === 2 : v % b))
  return { params: { a, b }, ...longItem(`${a} ÷ ${b} 是多少？除到沒有餘數，寫小數。`, a, b, '',
    R(1, '餘數為什麼可以再除？', ['把它換成更小的單位，個數變多就夠分', '餘數比除數大，所以還可以再除一次', '只要在後面補 0，任何數都會變大'], `餘下的數不夠分成 ${b} 份。把 1 換成 10 個 0.1，個數變成 10 倍，就可以再分。數的大小沒有變。`)) }
})
T('s1.d2.a', 1, 2, false, rng => {
  const K = rng.int(1, 2), n = rng.int(2, 9), q = rng.pick(range(12, 98).filter(v => v % 10 && (v * n) % 10)), V = q * n
  return { params: { V, K, n }, ...exactItem(`${dec(V, K)} ÷ ${n} 是多少？寫小數。`, V, K, n, '',
    R(2, '商的小數點為什麼對齊被除數的小數點？', [`被除數是幾個 ${SMALL[K]}，商也是幾個 ${SMALL[K]}`, '小數點對齊是加減法的規定，除法只是照著用而已', '這樣商的位數會和被除數一樣多'], `${dec(V, K)} 是 ${V} 個 ${SMALL[K]}。平分以後每份是 ${q} 個 ${SMALL[K]}。單位相同，所以小數點的位置相同。`)) }
})
// a units shared equally into b parts, b is 4 or 8: [prompt builder, unit].
const SHARE = [
  [(a, b) => `${a} 公尺的緞帶，平分成 ${b} 段。每段長幾公尺？`, '公尺'],
  [(a, b) => `${a} 公升的果汁，平分倒進 ${b} 個杯子。每杯有幾公升？`, '公升'],
  [(a, b) => `${a} 公斤的米，平分裝成 ${b} 袋。每袋重幾公斤？`, '公斤'],
  [(a, b) => `小安繞著湖騎腳踏車，騎了 ${b} 圈，一共騎了 ${a} 公里。每圈都一樣長。一圈是幾公里？`, '公里']]
T('s1.d2.b', 1, 2, true, rng => {
  const k = rng.int(0, 3), b = rng.pick([4, 8]), a = rng.pick(range(1, 15).filter(v => v % 2)), [text, unit] = SHARE[k]
  return { params: { a, b, k }, ...longItem(text(a, b) + '除到沒有餘數，' + NUM, a, b, unit,
    R(0, '這一題為什麼用除法？', ['把全部的量平分，求其中一份', '題目裡比較大的數寫在前面，所以用除法', '答案是小數的題目都用除法'], `全部是 ${a}，平分成 ${b} 份，求一份是多少，用 ${a} ÷ ${b}。`)) }
})
// w and a/b written as a decimal; the proper fractions with denominators 2, 4, 5 and 8.
const FRACS = [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 8], [3, 8], [5, 8], [7, 8]]
function fracItem(prompt, w, a, b, unit, reason) {
  const f = a * 1000 / b, o = [`${a} ÷ ${b}`, `${b} ÷ ${a}`, `${a} × ${b}`], digits = String(a) + String(b)
  return item(prompt, [
    S('選出算式：分數是分子除以分母', `${a}/${b} = ${a} ÷ ${b}。`, C(o, 0), undefined, `${a}/${b} 要用哪一個算式寫成小數？`),
    S('算出這個除法', `${a} ÷ ${b} = ${dec(f, 3)}。`, D(dec(f, 3), w ? '' : unit), '分子不夠除，就換成更小的單位再除。', `${a} ÷ ${b} 是多少？寫小數。`),
    ...(w ? [S('加上整數的部分', `${w} + ${dec(f, 3)} = ${dec(w * 1000 + f, 3)}。`, D(dec(w * 1000 + f, 3), unit), '帶分數是整數加上分數。把兩個部分合起來。')] : [])],
  reason, ['分數是分子除以分母。', '分子不夠除，就換成更小的單位再除。', ...(w ? ['最後加上帶分數的整數部分。'] : [])],
  [E('line_as_point', '把分數線當成小數點', dec(w * 10 ** digits.length + Number(digits), digits.length), '分數線不是小數點。要用分子除以分母。', 0),
    E('a_point_b', '分子和分母寫在小數點兩邊', dec(a * 10 + b, 1), '不能把分子和分母直接寫在小數點兩邊。要用除的。', 0),
    E('frac_only', '漏了整數的部分', dec(f, 3), '這只是分數的部分。還要加上整數的部分。', 2)])
}
T('s1.d3.a', 1, 3, false, rng => {
  const [a, b] = rng.pick(FRACS), w = rng.int(0, 2)
  return { params: { w, a, b }, ...fracItem(`把 ${w ? `${w} 又 ` : ''}${a}/${b} 寫成小數。`, w, a, b, '',
    R(0, `${a}/${b} 為什麼等於 ${a} ÷ ${b}？`, [`把 ${a} 平分成 ${b} 份，每份就是 ${a}/${b}`, '分數線和除號長得很像，所以可以直接換過來用', `${a} 比 ${b} 小，小的數要放前面`], `${a} ÷ ${b} 是把 ${a} 平分成 ${b} 份。每一份是 ${a}/${b}。所以分數可以用除法寫成小數。`)) }
})
// n equal things make X in all; how much do m of them make: [prompt builder, unit].
const PACK = [
  [(n, x, m) => `${n} 瓶同樣的果汁，一共有 ${x} 公升。${m} 瓶一共有幾公升？`, '公升'],
  [(n, x, m) => `${n} 顆一樣重的西瓜，一共重 ${x} 公斤。${m} 顆一共重幾公斤？`, '公斤'],
  [(n, x, m) => `同樣長的緞帶 ${n} 段，接起來長 ${x} 公尺。${m} 段接起來長幾公尺？`, '公尺']]
T('s1.d3.b', 1, 3, true, rng => {
  const k = rng.int(0, 2), K = [2, 1, rng.int(1, 2)][k], n = rng.int(3, 9), q = rng.pick(range(12, 68).filter(v => v % 10 && (v * n) % 10)), m = rng.pick(range(2, 9).filter(v => v !== n)), V = q * n, [text, unit] = PACK[k], x = dec(V, K)
  return { params: { V, K, n, m, k }, ...item(text(n, x, m) + NUM, [
    S(`想一想：${x} 是幾個 ${SMALL[K]}`, `${x} 是 ${V} 個 ${SMALL[K]}。`, I(V), '把小數點拿掉，就是有幾個這樣的小單位。', `${x} 是幾個 ${SMALL[K]}？`),
    S('先算 1 份是多少', `${V} ÷ ${n} = ${q}，是 ${q} 個 ${SMALL[K]}。${x} ÷ ${n} = ${dec(q, K)}。`, D(dec(q, K)), '全部的量除以份數。商的小數點對齊被除數的小數點。', `${x} ÷ ${n} 是多少？`),
    S('再算題目要的份數', `${dec(q, K)} × ${m} = ${dec(q * m, K)}。`, D(dec(q * m, K), unit), '一份的量乘以份數。先當整數乘，再點小數點。')],
  R(1, '為什麼要先算 1 份？', ['知道 1 份是多少，幾份都可以用乘的算', '題目的第一個數是份數，要先用掉', '除法一定要比乘法先算'], `每一份都相同。先用除法算出 1 份是 ${dec(q, K)}，再乘以 ${m}，就是 ${m} 份的量。`),
  ['先算一份是多少，用除法。', '商的小數點，對齊被除數的小數點。', '再把一份的量乘以題目要的份數。'],
  [E('one_only', '只算到一份', dec(q, K), '這是一份的量。題目問的不只一份。', 2),
    E('times_all', '用全部的量去乘', dec(V * m, K), '要先算出一份的量，再乘以份數。', 1),
    E('no_point', '一份的量沒有點小數點', q * m, '一份的量是小數。商的小數點要對齊被除數的小數點。', 1)]) }
})

T('s2.d1', 2, 1, false, rng => {
  const k = rng.int(0, 2), more = k < 2 ? rng.int(0, 1) : 0, d = rng.int(1, 9), Rm = rng.pick(k ? range(11, 98).filter(v => v % 10) : range(3, 60))
  const base = (d >= 5 ? Rm - 1 : Rm) * 10 + d, V = more ? base * 10 + rng.int(1, 9) : base, K = k + 1 + more
  return { params: { V, K, k }, ...roundItem(`${dec(V, K)} ${HOW(k)}寫出概數。`, V, K, k, '',
    R(0, '為什麼只看右邊的那一位？', ['這一位決定它離哪一個數比較近', '這一位的數字通常是最大的', '右邊其他的數字，不管有幾個都一定是 0'], `要留到${PL[k]}，就看它比較接近哪一個數。右邊一位是 5 以上，就比較接近大的那個，所以進一。`)) }
})
T('s2.d2.a', 2, 2, false, rng => {
  const k = rng.int(1, 2), b = rng.pick([3, 6, 7, 9]), a = rng.pick(range(2, 40).filter(v => (v * 1000) % b && rnd(Math.floor(v * 10 ** (k + 1) / b), k + 1, k) % 10))
  return { params: { a, b, k }, ...quoRoundItem(`${a} ÷ ${b} 除不盡。把商${HOW(k)}寫小數。`, a, b, k, '',
    R(0, '為什麼要比留下的位數多除一位？', ['要看那一位，才知道捨去還是進一', '多除一位，餘數就會剛好變成 0', '商的位數要和被除數一樣多'], `要取概數到${PL[k]}，得知道${NEXT[k]}的數字是多少。所以要除到${NEXT[k]}。`)) }
})
// a shared into b equal parts that never divides evenly: [prompt builder, unit, places kept].
const ABOUT = [
  [(a, b) => `${a} 公尺的繩子，平分成 ${b} 段。每段大約長幾公尺？`, '公尺', 1],
  [(a, b) => `${b} 枝同樣的筆一共賣 ${a} 元。平均一枝大約幾元？`, '元', 0],
  [(a, b) => `${a} 公升的水，平分倒進 ${b} 個水桶。每個水桶大約有幾公升？`, '公升', 2],
  [(a, b) => `一條長 ${a} 公分的紙條，平分剪成 ${b} 段。每段大約長幾公分？`, '公分', 1]]
T('s2.d2.b', 2, 2, true, rng => {
  const c = rng.int(0, 3), [text, unit, k] = ABOUT[c], b = rng.pick([3, 6, 7, 9]), [lo, hi] = c === 1 ? [40, 99] : c === 3 ? [20, 60] : [2, 30]
  const a = rng.pick(range(lo, hi).filter(v => (v * 1000) % b && (k === 0 || rnd(Math.floor(v * 10 ** (k + 1) / b), k + 1, k) % 10)))
  return { params: { a, b, c }, ...quoRoundItem(text(a, b) + HOW(k) + '不用寫單位。', a, b, k, unit,
    R(2, '答案為什麼說「大約」？', ['這個除法除不完，寫出來的是很接近的數', '題目裡的數都是整數，整數相除的商都是大約的', '平分的題目，答案都要加「大約」'], `${a} ÷ ${b} 每一位都有餘數，除不完。取概數以後是很接近的數，不是剛好，所以說「大約」。`)) }
})
T('s2.d3.a', 2, 3, false, rng => {
  const k = rng.int(0, 1), big = rng.int(0, 1), Rm = rng.pick(k ? range(11, 98).filter(v => v % 10) : range(3, 40)), V = Rm * 10 + (big ? 4 : -5), r = dec(Rm, k)
  return { params: { Rm, k, big }, ...item(`有一個數，它有 ${k + 1} 位小數。把它${HOW(k).slice(0, -1)}，得到 ${r}。這個數最${big ? '大' : '小'}可能是多少？寫小數。`, [
    S(`想一想：最${big ? '大' : '小'}的數是捨去還是進一得到的`, big ? `比 ${r} 大的數，要捨去才會變成 ${r}。` : `比 ${r} 小的數，要進一才會變成 ${r}。`, C(['捨去', '進一'], big ? 0 : 1), undefined, `原來的數比 ${r} ${big ? '大' : '小'}。它是捨去還是進一變成 ${r} 的？`),
    S(`寫出這時右邊那一位最${big ? '大' : '小'}的數字`, big ? '捨去時，右邊那一位是 0 到 4。最大是 4。' : '進一時，右邊那一位是 5 到 9。最小是 5。', I(big ? 4 : 5), big ? '會捨去的數字裡，找最大的。' : '會進一的數字裡，找最小的。', `${big ? '捨去' : '進一'}時，右邊那一位最${big ? '大' : '小'}是多少？`),
    S('寫出這個數', big ? `留下的部分是 ${r}，右邊一位是 4。這個數是 ${dec(V, k + 1)}。` : `進一以後是 ${r}，所以進一以前是 ${dec(Rm - 1, k)}，右邊一位是 5。這個數是 ${dec(V, k + 1)}。`, D(dec(V, k + 1)), big ? '捨去時，留下的數字和概數相同。' : '進一以前，留下的最後一位比概數少一。')],
  R(0, `${dec(V, k + 1)} 為什麼是最${big ? '大' : '小'}的？`, big ? ['再大一點，右邊那一位變成 5，就會進一', '這個數的每一個數字都是最大的', '4 是最大的數字'] : ['再小一點，右邊那一位變成 4，就會捨去', '再小一點點，它就不再是有這麼多位小數的數了', '5 是最小的數字'],
    big ? `比它大一點的是 ${dec(V + 1, k + 1)}，右邊那一位是 5，會進一，變成 ${dec(Rm + 1, k)}，不是 ${r}。` : `比它小一點的是 ${dec(V - 1, k + 1)}，右邊那一位是 4，會捨去，變成 ${dec(Rm - 1, k)}，不是 ${r}。`),
  ['原來的數可能比概數大，也可能比概數小。', '比概數大的數是捨去的，比概數小的數是進一的。', '想一想會捨去和會進一的數字各有哪些。'],
  big ? [E('five', '右邊一位寫成五', dec(V + 1, k + 1), '右邊那一位是五，就會進一，變成比較大的概數。', 1),
    E('nine', '右邊一位寫成九', dec(V + 5, k + 1), '右邊那一位是九，就會進一，變成比較大的概數。', 1),
    E('smallest', '寫成最小的', dec(V - 9, k + 1), '這是最小的。題目問的是最大的。', 0)]
    : [E('four', '右邊一位寫成四', dec(V - 1, k + 1), '右邊那一位是四，就會捨去，變成比較小的概數。', 1),
      E('no_step_back', '進一以前的數沒有少一', dec(V + 10, k + 1), '這個數進一以後，會比題目的概數大。進一以前要少一。', 2),
      E('largest', '寫成最大的', dec(V + 9, k + 1), '這是最大的。題目問的是最小的。', 0)]) }
})
// Two shops, unit prices rounded to one place: [n1, P1, n2, P2] where the two rounded prices differ by 0.3 to 1.5.
const tenth = (P, n) => rnd(Math.floor(P * 100 / n), 2, 1)
const SHOPS = [3, 6].flatMap(n1 => [7, 9].flatMap(n2 => range(n1 * 5, n1 * 14).flatMap(P1 => range(n2 * 5, n2 * 14).filter(P2 => {
  const u1 = tenth(P1, n1), u2 = tenth(P2, n2), gap = Math.abs(u1 - u2)
  return (P1 * 1000) % n1 && (P2 * 1000) % n2 && u1 % 10 && u2 % 10 && gap >= 3 && gap <= 15 && (P1 + P2) % 4 === 0
}).map(P2 => [n1, P1, n2, P2]))))
const GOODS = [['蘋果', '顆'], ['鉛筆', '枝'], ['麵包', '個']]
T('s2.d3.b', 2, 3, true, rng => {
  const [n1, P1, n2, P2] = rng.pick(SHOPS), g = rng.int(0, 2), [thing, cnt] = GOODS[g], u1 = tenth(P1, n1), u2 = tenth(P2, n2), t1 = Math.floor(P1 * 100 / n1), t2 = Math.floor(P2 * 100 / n2), low = Math.min(u1, u2)
  return { params: { n1, P1, n2, P2, g }, ...item(`甲店：${n1} ${cnt}${thing}賣 ${P1} 元。乙店：${n2} ${cnt}${thing}賣 ${P2} 元。先算兩家店平均一${cnt}大約幾元（${HOW(1).slice(0, -1)}），再比較。比較便宜的那一家，平均一${cnt}大約幾元？不用寫單位。`, [
    S(`算甲店一${cnt}大約幾元`, `${P1} ÷ ${n1} 除到小數第二位是 ${raw(t1, 2)}，約 ${dec(u1, 1)}。`, D(dec(u1, 1)), '總價除以數量。除到小數第二位，再四捨五入到第一位。', `甲店：${P1} ÷ ${n1}，取概數到小數第一位是多少？`),
    S(`算乙店一${cnt}大約幾元`, `${P2} ÷ ${n2} 除到小數第二位是 ${raw(t2, 2)}，約 ${dec(u2, 1)}。`, D(dec(u2, 1)), '總價除以數量。除到小數第二位，再四捨五入到第一位。', `乙店：${P2} ÷ ${n2}，取概數到小數第一位是多少？`),
    S('比一比，寫出比較小的', `${dec(Math.min(u1, u2), 1)} 比 ${dec(Math.max(u1, u2), 1)} 小。${u1 < u2 ? '甲' : '乙'}店比較便宜。`, D(dec(low, 1), '元'), '兩個概數比大小。比較小的那個就是比較便宜的。')],
  R(2, '為什麼不能只比兩家店的總價？', ['兩家店賣的數量不同，要比一份的價錢', '總價比較高的店，東西一定比較貴', '總價是整數，整數不能用來比較'], `甲店是 ${n1} ${cnt}的價錢，乙店是 ${n2} ${cnt}的價錢。數量不同，要先各算出一${cnt}大約幾元，才能比。`),
  ['兩家店各算一份的價錢：總價除以數量。', '除不完，所以多除一位，再四捨五入。', '最後比較兩個概數，選比較小的。'],
  [E('dearer', '寫成比較貴的', dec(Math.max(u1, u2), 1), '這是比較貴的那一家。題目問的是比較便宜的。', 2),
    E('cut_off', '直接把後面的數字丟掉', dec(Math.floor(Math.min(t1, t2) / 10), 1), '取概數要看右邊的那一位，五以上要進一。', 0),
    E('kept_more', '沒有取概數', raw(u1 < u2 ? t1 : t2, 2), '這是多除一位的商。還要四捨五入到小數第一位。', 0)]) }
})

const o1 = ['30 個 0.1', '30 個 1', '30 個 10', '30 個 0.01']
B('s1.b1', 1, 1, false, item('用直式算 3 ÷ 4 時，在 3 的後面補 0，變成 30。這個 30 表示什麼？', [
  S('想一想：1 可以換成幾個 0.1', '1 是 10 個 0.1。', I(10), undefined, '1 可以換成幾個 0.1？'),
  S('選出意思', '3 個 1 換成 30 個 0.1。30 ÷ 4 = 7 餘 2，所以商的十分位是 7。', C(o1, 0))],
R(1, '30 ÷ 4 的商 7，要寫在哪一位？', ['十分位，因為是 7 個 0.1', '個位，因為 7 是整數', '十位，因為 30 是兩位數'], '30 個 0.1 平分成 4 份，每份 7 個 0.1。所以 7 寫在十分位。'),
['補零不是把數變大。', '想一想一個一可以換成幾個更小的單位。'],
[E('ones', '當成三十個一', 1, '被除數沒有變大。補零是把它換成更小的單位。', 1),
  E('tens', '當成三十個十', 2, '被除數還是原來那麼大，只是換了單位來數。', 1),
  E('hundredths', '當成百分之一', 3, '第一次補零，是換成十分之一，不是百分之一。', 0)]))
const o2 = ['3/4', '3 ÷ 4', '6 ÷ 8', '4 ÷ 3', '7.5', '0.34']
B('s1.b2', 1, 2, false, item('哪些和 0.75 一樣大？選出全部。', [
  S('數一數：有幾個和 0.75 一樣大', '3/4、3 ÷ 4、6 ÷ 8 都是 0.75。共 3 個。', I(3), undefined, '六個選項裡，和 0.75 一樣大的有幾個？'),
  S('選出一樣大的', '3/4 就是 3 ÷ 4。6 ÷ 8 的被除數和除數都是 2 倍，商不變。', M(o2, [0, 1, 2]))],
R(1, '6 ÷ 8 為什麼和 3 ÷ 4 一樣大？', ['6/8 約分以後就是 3/4', '6 和 8 都是偶數，偶數相除都相等', '兩個算式的數都相差 2'], '6 ÷ 8 = 6/8。分子和分母同除以 2，是 3/4。'),
['分數是分子除以分母。', '除不出整數的，可以先寫成分數再約分。'],
[E('flipped', '選到寫反的除法', [0, 1, 3], '有一個把被除數和除數寫反了，商比一大。還漏了一個。', 0),
  E('digits', '選到數字相同的小數', [0, 1, 5], '有一個只是把分子和分母寫在小數點後面。還漏了一個。', 0),
  E('point', '選到小數點位置不同的', [0, 1, 4], '有一個數字相同，但是小數點的位置不同。還漏了一個。', 0)]))
const o3 = ['2/5', '1/4', '3/8', '0.3']
B('s1.b3', 1, 2, true, item('把四個數照大小排好：最小的排最上面。', [
  S('先把 3/8 寫成小數', '3 ÷ 8 = 0.375。', D('0.375'), '分子除以分母。不夠除就換成更小的單位。', '3/8 寫成小數是多少？'),
  S('都寫成小數，排出順序', '1/4 = 0.25，0.3，3/8 = 0.375，2/5 = 0.4。', O(o3, [1, 3, 2, 0]))],
R(1, '為什麼要先都寫成小數？', ['寫成同一種樣子，才能一位一位比', '小數一定比分數小，所以要先換', '分數不能比大小，只有小數可以'], '有分數也有小數，不好直接比。都寫成小數以後，從十分位開始一位一位比。'),
['把每個分數都用除法寫成小數。', '從十分位開始比。十分位相同，再比百分位。'],
[E('by_top', '照分子的大小排', [1, 3, 0, 2], '分數的大小不能只看分子。都寫成小數再比。', 1),
  E('reversed', '排成由大到小', [0, 2, 3, 1], '方向反了。最小的要排最上面。', 1),
  E('swap_mid', '中間兩個排反了', [1, 2, 3, 0], '中間兩個數的十分位相同嗎？寫成小數再比一次。', 1)]))
const o4 = ['商少了小數點，應該是 2.1', '63 ÷ 3 算錯了，應該是 31', '小數點點錯了，應該是 0.21', '沒有錯，6.3 ÷ 3 的商就是 21']
B('s1.b4', 1, 3, false, item('小明算 6.3 ÷ 3：「63 ÷ 3 = 21，所以 6.3 ÷ 3 = 21。」他錯在哪裡？', [
  S('想一想：6.3 是幾個 0.1', '6.3 是 63 個 0.1。', I(63), undefined, '6.3 是幾個 0.1？'),
  S('對照小明的算法，找出錯', '63 個 0.1 平分成 3 份，每份是 21 個 0.1，也就是 2.1。', C(o4, 0))],
R(1, '不用算，怎麼看出 21 不合理？', ['平分以後，每份應該比 6.3 小', '21 是奇數，6.3 的商要是偶數', '商的位數應該比被除數多'], '6.3 平分成 3 份，每一份一定比 6.3 小。21 比 6.3 大，不合理。'),
['他當成整數來除，這一步沒有錯。', '除出來的是幾個小單位，要寫成小數。'],
[E('arithmetic', '以為整數除法算錯', 1, '整數的除法沒有算錯。看看他有沒有點小數點。', 1),
  E('two_places', '小數點多移一位', 2, '被除數只有一位小數，商也只有一位小數。', 0),
  E('no_error', '以為沒有錯', 3, '他的商比被除數還大。平分以後應該變小。', 1)]))

const o5 = ['小數第二位的 6', '小數第一位的 3', '個位和小數第一位合起來的 43', '個位的 4']
B('s2.b1', 2, 1, false, item('4.36 用四捨五入法取概數到小數第一位。要看哪一個數字，來決定捨去或進一？', [
  S('先找要留的最後一位，寫出這一位的數字', '取到小數第一位。這一位是 3。', I(3), undefined, '4.36 的小數第一位，數字是多少？'),
  S('選出要看的數字', '看要留的那一位的右邊一位：小數第二位的 6。6 是 5 以上，進一，約 4.4。', C(o5, 0))],
R(1, '4.36 比較接近 4.3 還是 4.4？', ['4.4，因為它比 4.35 大', '4.3，因為前兩個數字相同', '一樣近，因為它在兩個數的中間'], '4.3 和 4.4 的正中間是 4.35。4.36 比 4.35 大，所以比較接近 4.4。'),
['先找到要留的最後一位。', '要看的是它右邊的那一位。'],
[E('same_place', '看要留的那一位', 1, '這是要留下來的那一位。要看的是它右邊的那一位。', 1),
  E('both', '看兩位合起來', 2, '只看一個數字就夠了：要留的那一位的右邊一位。', 1),
  E('ones', '看個位', 3, '個位在要留的那一位的左邊。要看的是右邊的那一位。', 1)]))
const o6 = ['2.45', '2.54', '2.55', '2.44', '2.449', '2.549']
B('s2.b2', 2, 2, false, item('哪些數用四捨五入法取概數到小數第一位，會得到 2.5？選出全部。', [
  S('數一數：有幾個數會得到 2.5', '2.45 進一，2.54 和 2.549 捨去，都約 2.5。共 3 個。', I(3), undefined, '六個數裡，取概數以後得到 2.5 的有幾個？'),
  S('選出這些數', '2.55 約 2.6。2.44 和 2.449 的小數第二位是 4，捨去，約 2.4。', M(o6, [0, 1, 5]))],
R(1, '2.449 為什麼不會得到 2.5？', ['只看小數第二位的 4，要捨去', '它有三位小數，三位小數不能取概數', '9 太大了，會一直進到個位'], '取到小數第一位，只看小數第二位。2.449 的小數第二位是 4，捨去，約 2.4。不可以先進到 2.45 再進一次。'),
['每個數都只看小數第二位。', '比五小就捨去，五以上就進一。'],
[E('half_up', '選到會進到下一個數的', [0, 1, 2], '有一個數的小數第二位是五，進一以後變得太大。還漏了一個。', 0),
  E('twice', '選到連續進位的', [0, 1, 4], '有一個數不可以先取到第二位再取一次。還漏了一個。', 0),
  E('missed_up', '漏了進一得到的', [1, 3, 5], '有一個數的小數第二位比五小，會捨去，變得太小。還漏了一個進一得到的。', 0)]))
const o7 = ['一直除都有餘數，除不完', '10 比 3 大，所以商一定是概數', '除數是奇數，奇數都除不盡', '題目沒有說要算到哪一位']
B('s2.b3', 2, 2, true, item('10 公尺的繩子平分成 3 段。算每段的長度時，為什麼要用概數？', [
  S('除除看：除到小數第二位', '10 ÷ 3 除到小數第二位是 3.33。每一位都餘 1。', D('3.33'), '有餘數就換成更小的單位，再除一次。', '10 ÷ 3，除到小數第二位，商是多少？'),
  S('選出理由', '每次都餘 1。換成更小的單位再除，還是餘 1，除不完。所以取概數，例如約 3.3 公尺。', C(o7, 0))],
R(1, '「約 3.3 公尺」的「約」表示什麼？', ['這是很接近的數，不是剛好', '這個數一定比真正的長度長', '這個數是隨便猜出來的'], '3.3 × 3 = 9.9，比 10 少一點。3.3 很接近每段真正的長度，但不是剛好，所以說「約」。'),
['動手除除看，注意每一次的餘數。', '餘數一直相同，會發生什麼事？'],
[E('bigger', '以為被除數大就是概數', 1, '被除數比除數大，也可能除得盡。看看餘數。', 1),
  E('odd', '以為奇數都除不盡', 2, '除數是奇數，也可能除得盡。看看每一次的餘數。', 1),
  E('not_told', '以為是題目沒有說', 3, '就算題目說了要算到哪一位，這個除法還是除不完。看看餘數。', 1)]))
const o8 = ['只能看小數第二位的 4，要捨去，約 2.4', '第一步就錯了，應該先變成 2.44', '沒有錯，一位一位進上去就是 2.5', '要看個位的 2，比 5 小，所以約 2']
B('s2.b4', 2, 3, false, item('小美把 2.449 用四捨五入法取概數到小數第一位：「先看 9，進一變成 2.45。再看 5，進一變成 2.5。」她錯在哪裡？', [
  S('寫出 2.449 小數第二位的數字', '2.449 的小數第二位是 4。', I(4), undefined, '2.449 的小數第二位，數字是多少？'),
  S('對照小美的算法，找出錯', '取到小數第一位，只看小數第二位。4 比 5 小，捨去，約 2.4。', C(o8, 0))],
R(1, '2.449 比較接近 2.4 還是 2.5？', ['2.4，因為它比 2.45 小', '2.5，因為最後的 9 很大', '一樣近，因為它在正中間'], '2.4 和 2.5 的正中間是 2.45。2.449 比 2.45 小，所以比較接近 2.4。'),
['取概數只做一次，不可以分兩次進位。', '要留到小數第一位，只看小數第二位。'],
[E('first_step', '以為第一步算錯', 1, '問題不在第一步怎麼算。取概數不可以分兩次做。', 1),
  E('no_error', '以為沒有錯', 2, '分兩次進位，會把比較接近小的數，進成大的數。', 1),
  E('ones', '以為要看個位', 3, '要留到小數第一位，個位不用看。看小數第二位。', 0)]))

// Juice: a litres into b bottles, one bottle into n cups (all exact), m cups drunk.
const JUICE = [2, 4, 5, 8].flatMap(b => range(1, 12).filter(a => a % b).flatMap(a => range(3, 6).filter(n => (a * 1000 / b) % n === 0 && (a * 1000 / b / n) % 10 && a * 1000 / b / n >= 100 && a * 1000 / b / n <= 600 && a * 1000 / b <= 2000).map(n => [a, b, n])))
X(1, rng => {
  const [a, b, n] = rng.pick(JUICE), m = rng.int(2, n - 1), q = a * 1000 / b, c = q / n, qs = dec(q, 3), cs = dec(c, 3), drunk = c * m
  const cups = item(`第 3 步。每杯有 ${cs} 公升。小安喝了 ${m} 杯。他一共喝了幾公升？${NUM}`, [
    S('先不看小數點，當成整數相乘', `${c} × ${m} = ${c * m}。`, I(c * m), '把小數點拿掉，再相乘。', `先不看小數點：${c} × ${m} 是多少？`),
    S('點上小數點', `${cs} 有 3 位小數，所以積也有 3 位小數：${raw(drunk, 3)}${raw(drunk, 3) !== dec(drunk, 3) ? `，也就是 ${dec(drunk, 3)}` : ''}。`, D(dec(drunk, 3), '公升'), '被乘數有幾位小數，積就有幾位小數。')],
  R(0, '這一步為什麼用乘法？', ['每杯一樣多，幾杯就是幾倍', '前面用了除法，接下來要換乘法', '喝掉的要用乘的，剩下的要用除的'], `每杯都是 ${cs} 公升。${m} 杯就是 ${cs} 的 ${m} 倍。`),
  ['每杯一樣多，用乘的。', '先當整數乘，再點小數點。'],
  [E('one_cup', '寫成一杯的量', cs, '這是一杯的量。他喝了不只一杯。', 0), E('no_point', '沒有點小數點', c * m, '這是整數相乘的結果。還要點上小數點。', 1)])
  const left = item(`第 4 步。這一瓶原來有 ${qs} 公升。小安喝了 ${dec(drunk, 3)} 公升。瓶子裡還剩下幾公升？${NUM}`, [
    S('決定算法', '剩下的 = 原來的 − 喝掉的。', C(['減法', '加法', '除法'], 0), undefined, '求剩下的量，要用哪一種算法？'),
    S('小數點對齊，相減', `${qs} − ${dec(drunk, 3)} = ${dec(q - drunk, 3)}。`, D(dec(q - drunk, 3), '公升'), '小數點對齊，相同的位相減。位數不夠就補零。')],
  R(1, '這個答案也可以怎麼算？', [`剩下 ${n - m} 杯，用一杯的量乘以 ${n - m}`, `用一瓶的量乘以 ${m}，就是剩下的量`, `用一杯的量加上 ${m}`], `一瓶分成 ${n} 杯，喝了 ${m} 杯，剩下 ${n - m} 杯。${cs} × ${n - m} = ${dec(q - drunk, 3)}。`),
  ['原來的量減掉喝掉的量。', '小數點要對齊再減。'],
  [E('added', '用成相加', dec(q + drunk, 3), '喝掉以後會變少，要用減的。', 0), E('gave_drunk', '寫成喝掉的量', dec(drunk, 3), '這是喝掉的量。題目問的是剩下的。', 1)])
  return { params: { a, b, n, m }, context: `${a} 公升的果汁，平分裝成 ${b} 瓶。小安拿了其中 1 瓶，再平分倒成 ${n} 杯。`, items: [
    [1, longItem(`第 1 步。${a} 公升的果汁，平分裝成 ${b} 瓶。每瓶有幾公升？除到沒有餘數，${NUM}`, a, b, '公升',
      R(0, '每瓶的量為什麼可以寫成小數？', ['不夠分的部分，可以換成更小的單位再分', '果汁是液體，液體的量都要寫成小數', '瓶數比公升數多，所以一定是小數'], `${a} ÷ ${b} 有餘數。把餘數換成 0.1、0.01 這些更小的單位，就可以繼續分。`))],
    [1, exactItem(`第 2 步。每瓶有 ${qs} 公升。把 1 瓶平分倒成 ${n} 杯。每杯有幾公升？${NUM}`, q, 3, n, '公升',
      R(2, '每杯的量會比一瓶的量大還是小？', ['比較小，因為是把一瓶再平分', '比較大，因為杯子的數量比瓶子的數量多', '一樣大，因為果汁沒有變多'], `把 ${qs} 公升平分成 ${n} 份，每一份比 ${qs} 小。`))],
    [1, cups], [1, left]] }
})
// Two shops with exact unit prices: [n1, P1, n2, P2], prices from 6 to 15 each, different by 0.25 to 2.
const unitK = (P, n) => P * 1000 / n
const STORES = [[4, 5], [5, 8], [8, 5], [4, 8], [8, 4], [5, 4]].flatMap(([n1, n2]) => range(n1 * 6, n1 * 15).filter(P => P % n1 && (P * 100) % n1 === 0).flatMap(P1 => range(n2 * 6, n2 * 15).filter(P => P % n2 && (P * 100) % n2 === 0).filter(P2 => {
  const gap = Math.abs(unitK(P1, n1) - unitK(P2, n2)); return gap >= 250 && gap <= 2000 && (P1 + P2) % 5 === 0
}).map(P2 => [n1, P1, n2, P2])))
X(2, rng => {
  const [n1, P1, n2, P2] = rng.pick(STORES), u1 = unitK(P1, n1), u2 = unitK(P2, n2), low = Math.min(u1, u2), k = rng.pick([10, 12, 16, 20, 24, 40].filter(v => (low * v) % 1000 === 0)), s1 = dec(u1, 3), s2 = dec(u2, 3), who = u1 < u2 ? '甲' : '乙'
  const gap = item(`第 3 步。甲店平均一枝 ${s1} 元，乙店平均一枝 ${s2} 元。比較貴的那一家，平均一枝貴了幾元？${NUM}`, [
    S('比一比：哪一家比較貴', `${dec(Math.max(u1, u2), 3)} 比 ${dec(low, 3)} 大。${u1 < u2 ? '乙' : '甲'}店比較貴。`, C(['甲店', '乙店'], u1 < u2 ? 1 : 0), undefined, '哪一家店一枝的價錢比較貴？'),
    S('小數點對齊，相減', `${dec(Math.max(u1, u2), 3)} − ${dec(low, 3)} = ${dec(Math.abs(u1 - u2), 3)}。`, D(dec(Math.abs(u1 - u2), 3), '元'), '小數點對齊，大的減小的。位數不夠就補零。')],
  R(0, '比小數的大小，要從哪裡開始比？', ['從最高的位開始，一位一位比', '從最右邊的數字開始比', '先比誰的小數位數比較多，位數多的就比較大'], '先比整數的部分。整數相同，再比十分位，然後比百分位。'),
  ['先比兩個單價的大小。', '小數點對齊，大的減小的。'],
  [E('added', '用成相加', dec(u1 + u2, 3), '題目問貴了多少，要用減的。', 1), E('gave_low', '寫成便宜的單價', dec(low, 3), '這是比較便宜的單價。題目問的是相差多少。', 1)])
  const kk = low % 100 ? low % 10 ? 3 : 2 : 1, mant = low / 10 ** (3 - kk), pay = mant * k
  const buy = item(`第 4 步。${who}店比較便宜，平均一枝 ${dec(low, 3)} 元。老師照這個價錢，向${who}店買 ${k} 枝。要付幾元？${NUM}`, [
    S('先不看小數點，當成整數相乘', `${mant} × ${k} = ${pay}。`, I(pay), '把單價的小數點拿掉，再乘以枝數。', `先不看小數點：${mant} × ${k} 是多少？`),
    S('點上小數點，寫出總價', `單價有 ${kk} 位小數，積也有 ${kk} 位小數：${raw(pay, kk)}${raw(pay, kk) !== dec(pay, kk) ? `，也就是 ${dec(pay, kk)}` : ''}。`, D(dec(pay, kk), '元'), '單價有幾位小數，積就有幾位小數。')],
  R(1, '為什麼先算出一枝的價錢，買幾枝都好算？', ['每枝的價錢相同，乘以枝數就是總價', '一枝的價錢是小數，小數乘起來比整數容易', '店家規定一定要一枝一枝買'], `每枝都是 ${dec(low, 3)} 元。買 ${k} 枝，就是 ${dec(low, 3)} 的 ${k} 倍。`),
  ['單價乘以枝數。', '先當整數乘，再點小數點。'],
  [E('dearer', '用比較貴的單價', dec(Math.max(u1, u2) * k, 3), '題目是向比較便宜的那一家買。', 0), E('one_only', '寫成一枝的價錢', dec(low, 3), '這是一枝的價錢。要買的不只一枝。', 0)])
  return { params: { n1, P1, n2, P2, k }, context: `老師要買獎品鉛筆。甲店 ${n1} 枝賣 ${P1} 元，乙店 ${n2} 枝賣 ${P2} 元。兩家的鉛筆相同。`, items: [
    [1, longItem(`第 1 步。甲店的鉛筆 ${n1} 枝賣 ${P1} 元。平均一枝是幾元？除到沒有餘數，${NUM}`, P1, n1, '元',
      R(0, '為什麼用總價除以枝數？', ['總價平分給每一枝，就是一枝的價錢', '總價的數比枝數大，比較大的數就要當被除數', '題目先說枝數，所以枝數當除數'], `${n1} 枝一共 ${P1} 元。平分給 ${n1} 枝，每枝是 ${P1} ÷ ${n1} 元。`))],
    [1, longItem(`第 2 步。乙店的鉛筆 ${n2} 枝賣 ${P2} 元。平均一枝是幾元？除到沒有餘數，${NUM}`, P2, n2, '元',
      R(1, '有餘數時，為什麼不寫「餘幾元」就好？', ['一枝的價錢要算清楚，才能和另一家比', '買東西的題目規定不能有餘數', '餘數寫出來，答案就會太長'], '要比較兩家店，得知道一枝剛好是幾元。所以把餘數換成更小的單位，繼續除。'))],
    [1, gap], [1, buy]] }
})
// Flour: w and a/b kg shared into n buns never divides evenly: [w, a, b, n].
const FLOUR = range(0, 2).flatMap(w => FRACS.flatMap(([a, b]) => [3, 6, 7, 9].filter(n => {
  const f = w * 1000 + a * 1000 / b, t = Math.floor(f / n)
  return (f * 1000) % n && f % n && t % 10 && rnd(t, 3, 2) % 10 && rnd(t, 3, 2) > 0
}).map(n => [w, a, b, n])))
X(3, rng => {
  const [w, a, b, n] = rng.pick(FLOUR), f = w * 1000 + a * 1000 / b, t = Math.floor(f / n), Rm = rnd(t, 3, 2), d = t % 10, fs = dec(f, 3), rs = dec(Rm, 2), tot = Rm * n, mixed = `${w ? `${w} 又 ` : ''}${a}/${b}`
  const each = item(`第 2 步。${fs} 公斤的麵粉，平分做成 ${n} 個麵包。每個麵包大約用幾公斤？${HOW(2)}不用寫單位。`, [
    S('除到小數第三位，先不取概數', `${fs} 是 ${f} 個 0.001。${f} ÷ ${n} = ${t} 餘 ${f % n}。除到小數第三位是 ${raw(t, 3)}。`, D(raw(t, 3)), '要取概數到小數第二位，就要除到小數第三位。', `${fs} ÷ ${n}，除到小數第三位，商是多少？`),
    S('四捨五入，寫出概數', `小數第三位是 ${d}，${d >= 5 ? '是 5 以上，進一' : '比 5 小，捨去'}。約 ${rs}。`, D(rs, '公斤'), '看小數第三位，比五小就捨去，五以上就進一。')],
  R(0, '為什麼要除到小數第三位？', ['要看第三位，才知道第二位要不要進一', '除到第三位，餘數就會剛好變成 0', '麵粉的重量規定要寫三位小數'], '要取概數到小數第二位，得看小數第三位的數字。所以多除一位。'),
  ['這個除法除不完，所以取概數。', '比要留的位數多除一位。', '看多除出來的那一位，決定捨去或進一。'],
  [E('wrong_way', '捨去和進一弄反', dec(d >= 5 ? Rm - 1 : Rm + 1, 2), '看一看小數第三位，和五比一比。捨去和進一弄反了。', 1), E('kept_more', '沒有取概數', raw(t, 3), '這是除到小數第三位的商。還要四捨五入到第二位。', 1)])
  const used = item(`第 3 步。每個麵包大約用 ${rs} 公斤。照這個概數秤麵粉，做 ${n} 個麵包，一共用了幾公斤？${NUM}`, [
    S('先不看小數點，當成整數相乘', `${Rm} × ${n} = ${tot}。`, I(tot), '把小數點拿掉，再相乘。', `先不看小數點：${Rm} × ${n} 是多少？`),
    S('點上小數點', `${rs} 有 2 位小數，所以積也有 2 位小數：${dec(tot, 2)}。`, D(dec(tot, 2), '公斤'), '被乘數有幾位小數，積就有幾位小數。')],
  R(1, `算出來的數為什麼不是剛好 ${fs}？`, ['每個麵包用的量是概數，不是剛好的數', '乘法和除法本來就不能互相檢查', '一定是前面的除法算錯了'], `${rs} 是取概數得到的，和真正的商差一點點。乘以 ${n} 以後，就和 ${fs} 差一點點。`),
  ['每個麵包用的量相同，用乘的。', '先當整數乘，再點小數點。'],
  [E('no_point', '沒有點小數點', tot, '這是整數相乘的結果。還要點上小數點。', 1), E('original', '寫成食譜上的量', fs, '照概數去秤，用掉的量和食譜上的量會差一點。用乘的算算看。', 0)])
  const off = item(`第 4 步。食譜上的麵粉是 ${fs} 公斤。照概數秤，一共用了 ${dec(tot, 2)} 公斤。兩個數相差幾公斤？${NUM}`, [
    S('比一比：哪一個數比較大', `${dec(Math.max(f, tot * 10), 3)} 比 ${dec(Math.min(f, tot * 10), 3)} 大。`, C(['食譜上的量', '照概數秤的量'], f > tot * 10 ? 0 : 1), undefined, '食譜上的量和照概數秤的量，哪一個比較大？'),
    S('小數點對齊，相減', `${dec(Math.max(f, tot * 10), 3)} − ${dec(Math.min(f, tot * 10), 3)} = ${dec(Math.abs(f - tot * 10), 3)}。`, D(dec(Math.abs(f - tot * 10), 3), '公斤'), '小數點對齊，大的減小的。位數不夠就補零。')],
  R(0, '這個差很小，表示什麼？', ['概數和真正的商很接近', '前面每一步的計算一定都有錯', '麵包做出來會少一個'], '取概數時只改了很小的一點。所以照概數秤出來的總量，和食譜上的量很接近。'),
  ['先比兩個數的大小。', '小數點對齊，大的減小的。'],
  [E('added', '用成相加', dec(f + tot * 10, 3), '題目問相差多少，要用減的。', 1), E('gave_used', '寫成用掉的量', dec(tot, 2), '這是照概數秤的量。題目問的是相差多少。', 1)])
  return { params: { w, a, b, n }, context: `食譜上寫：麵粉 ${mixed} 公斤。小美要用這些麵粉，做 ${n} 個一樣大的麵包。她用電子秤秤麵粉。`, items: [
    [1, fracItem(`第 1 步。食譜上寫：麵粉 ${mixed} 公斤。電子秤上的數是小數。把 ${mixed} 寫成小數，是幾公斤？不用寫單位。`, w, a, b, '公斤',
      R(1, '分數為什麼可以寫成小數？', ['分數是分子除以分母，除出來就是小數', '分數和小數都有一條線或一個點', '電子秤裡面的電腦，會自動把分數都變成小數'], `${a}/${b} = ${a} ÷ ${b}。把分子換成更小的單位去除，就得到小數。`))],
    [2, each], [2, used], [2, off]] }
})
export const unit = U
// reviewed false positives of dev/lint_content.mjs
const lintOk={"mathj5.m2": {"M2": "平均單價可以有小數"}, "mathj5.s2.d3.b": {"M2": "平均單價可以有小數"}}
for(const x of [...unit.templates,...unit.bank,...unit.mix_sets,...unit.concept])if(lintOk[x.id])x.lint_ok=lintOk[x.id]
