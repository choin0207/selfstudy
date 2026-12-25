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
// Reason options: all three options of one question open the same way, so the opening gives nothing away.
// About half of the "為什麼" questions (picked by a hash of the prompt without its numbers) get 「因為」 in front of every
// option, the rest get none. A question whose options open with a verdict (可以／不行…) is never given 「因為」.
const VERDICT = /^(可以|不行|不能|不是|不會|不對|沒有|是，|對，|會，|有，)/
const promptKey = s => [...s.replace(/[\d⁰¹²³⁴⁵⁶⁷⁸⁹.−\s]/g, '')].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 9973, 7)
const R = (step, prompt, options, explain) => {
  const bare = options.map(o => o.replace(/^因為\s*/, ''))
  const because = prompt.includes('為什麼') && !bare.some(o => VERDICT.test(o)) && promptKey(prompt) % 2 === 0
  return { step, prompt, options: because ? bare.map(o => '因為' + (/^[\w(−]/.test(o) ? ' ' : '') + o) : bare, answer: 0, explain }
}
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
init('mathr7', 7, '平均數、中位數與眾數', '算出一組資料的平均數、中位數和眾數，再判斷哪一個最能代表這組資料。', ['求平均數、中位數與眾數', '選代表的數與資料改變的影響'], ['D-7-2'], [
  { up: '資料改用次數表呈現，或要反過來求看不清楚的那一筆。', down: '先做五筆資料求中位數的題目。' },
  { up: '要判斷資料更正以後，哪些代表的數會跟著改變。', down: '先做有一筆離很遠的資料，比較平均數和中位數的題目。' }])

K('三個代表資料的數', ['平均數：全部加起來，除以資料的筆數。', '中位數：由小到大排好，排在正中間的數。', '眾數：出現次數最多的數。', '這三個數都可以用來代表一組資料，但意思不同。'],
  ['五個人一週看書的天數是 2、3、3、5、7。哪一個說法是對的？', '總和是 20，平均數是 20 ÷ 5 = 4。排好以後第 3 筆是 3，中位數是 3。3 出現 2 次最多，眾數是 3。',
    '中位數和眾數都是 3', ['平均數是 3', '2 + 3 + 3 + 5 + 7 = 20，20 ÷ 5 = 4。平均數是 4。'], ['中位數是 5', '中位數是排在正中間的第 3 筆，是 3。'], ['眾數是 7', '眾數是出現最多次的數，不是最大的數。3 出現了 2 次。']],
  { steps: ['資料：2、3、3、5、7，一共 5 筆。平均數是 (2 + 3 + 3 + 5 + 7) ÷ 5 = 4。', '已經由小到大排好，正中間是第 3 筆，中位數是 3。', '3 出現 2 次，其他的數各出現 1 次，眾數是 3。'] })
K('中位數怎麼找', ['先把資料由小到大排好。', '奇數筆：正中間那一筆就是中位數。7 筆時是第 4 筆。', '偶數筆：正中間有兩筆，把這兩筆相加再除以 2。8 筆時是第 4 筆和第 5 筆。'],
  ['資料 8、3、12、5 的中位數是多少？', '排好是 3、5、8、12。一共 4 筆，正中間是第 2 筆和第 3 筆。(5 + 8) ÷ 2 = 6.5。',
    '6.5', ['7.5', '這是沒有排好就取中間兩筆。要先由小到大排成 3、5、8、12。'], ['7', '這是平均數。中位數要排好以後看正中間。'], ['5', '偶數筆時正中間有兩筆，要把 5 和 8 相加再除以 2。']],
  { steps: ['資料：12、7、9、15、10、8。排好是 7、8、9、10、12、15。', '一共 6 筆，正中間是第 3 筆和第 4 筆：9 和 10。', '中位數是 (9 + 10) ÷ 2 = 9.5。'] })
K('用次數表算', ['資料很多時，常整理成次數表。', '表上寫「4 球有 5 人」，意思是 4 這個數出現 5 次。', '算總和時，每個數要乘以它的次數。', '眾數是次數最多的那個數，不是次數。'],
  ['看這張次數表。眾數是多少？', '4 球的有 5 人，人數最多。眾數是 4 球。',
    '4 球', ['5 球', '5 球只有 3 人。人數最多的是 4 球。'], ['5 人', '5 人是次數。眾數要寫出現最多次的那個數，也就是球數。'], ['3 球', '3 球只有 2 人，是人數最少的。']],
  { figure: { type: 'table', data: [['進球數（球）', '人數（人）'], ['3', '2'], ['4', '5'], ['5', '3']], alt: '次數表。左欄是進球數，右欄是人數，一共三列。' },
    steps: ['總人數：2 + 5 + 3 = 10 人。', '總球數：3 × 2 + 4 × 5 + 5 × 3 = 41 球。', '平均數：41 ÷ 10 = 4.1 球。'] })
K('離很遠的值會拉動平均數', ['五個人的零用錢是 100、100、120、130、550 元。', '平均數是 200 元，但有四個人都不到 200 元。', '550 這種離其他資料很遠的值，叫極端值。', '極端值會把平均數拉過去，中位數 120 元幾乎不受影響。'],
  ['資料 3、4、5、6、7 的最大值 7 改成 70。哪一個說法是對的？', '總和多了 63，平均數變大。排好以後第 3 筆還是 5，中位數不變。',
    '平均數變大，中位數不變', ['平均數和中位數都變大', '排好以後正中間還是原來那一筆，中位數沒有變。'], ['平均數不變，中位數變大', '總和變大了，平均數會跟著變大。中位數沒有變。'], ['兩個數都不變', '總和變大了，平均數會跟著變大。']],
  { steps: ['把 550 元換成 150 元：100、100、120、130、150。', '平均數變成 600 ÷ 5 = 120 元，少了 80 元。', '中位數還是第 3 筆的 120 元，沒有變。'] })
K('什麼時候用哪一個', ['資料大小差不多：用平均數，每一筆都算進去。', '有極端值：用中位數，它不會被拉走。', '想知道哪一種最多，或資料不是數量（口味、尺寸）：用眾數。', '報告時說清楚用的是哪一個。'],
  ['鞋店要決定哪一個尺寸進貨最多。看哪一個數最合適？', '進貨最多的應該是最多人買的尺寸，也就是出現次數最多的眾數。',
    '眾數', ['平均數', '平均數可能是 24.3 這種店裡沒有賣的尺寸。'], ['中位數', '中位數是排在正中間的尺寸，不代表買的人最多。'], ['最大值', '最大的尺寸只是號碼最大，買的人可能很少。']])

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)
const sum = a => a.reduce((x, y) => x + y, 0)
const asc = a => [...a].sort((x, y) => x - y)
const list = a => a.join('、')
// Text of n ÷ 2 and of n ÷ 10 from whole numbers, so no floating point tail can appear.
const half = n => n % 2 ? (n - 1) / 2 + '.5' : String(n / 2)
const tenth = n => n % 10 ? Math.floor(n / 10) + '.' + n % 10 : String(n / 10)
// Number answer from its text: decimal spec when the text has a decimal point, else integer spec.
const N = (text, unit) => String(text).includes('.') ? D(String(text), unit) : I(+text, unit)
// Twice the median (a whole number even when the median ends in .5).
const med2 = a => { const s = asc(a), n = s.length; return n % 2 ? 2 * s[(n - 1) / 2] : s[n / 2 - 1] + s[n / 2] }
// [value, count] rows in ascending value order, and the values with the highest count.
const tally = a => { const m = new Map(); for (const v of asc(a)) m.set(v, (m.get(v) || 0) + 1); return [...m] }
const modesOf = a => { const t = tally(a), top = Math.max(...t.map(r => r[1])); return t.filter(r => r[1] === top).map(r => r[0]) }
const drop = errors => errors.filter(e => e && e.match != null)

// Each kind of data has its own range, step and unit so the numbers look real.
// xmax: largest believable value for one more record; floor: smallest believable corrected value.
const KINDS = [
  { key: 'read', lo: 20, hi: 60, step: 5, unit: '分鐘', xmax: 80, floor: 5, cnt: '天', title: n => `小安記錄了 ${n} 天看書的時間（分鐘）`, next: '第 8 天要看幾分鐘' },
  { key: 'rope', lo: 85, hi: 130, step: 1, unit: '下', xmax: 145, floor: 60, cnt: '位', title: n => `跳繩社 ${n} 位同學一分鐘跳繩的次數（下）`, next: '第 8 位同學要跳幾下' },
  { key: 'height', lo: 148, hi: 170, step: 1, unit: '公分', xmax: 182, floor: 140, cnt: '位', title: n => `籃球隊 ${n} 位隊員的身高（公分）`, next: '新加入的第 8 位隊員身高要是幾公分' },
  { key: 'quiz', lo: 62, hi: 98, step: 1, unit: '分', title: n => `小美 ${n} 次數學小考的分數（分）` },
  { key: 'money', lo: 50, hi: 200, step: 10, unit: '元', xmax: 250, floor: 20, cnt: '位', title: n => `${n} 位同學每週的零用錢（元）` }]
const kindOf = (rng, keys) => { const key = rng.pick(keys); return KINDS.find(k => k.key === key) }
const ALL = KINDS.map(k => k.key)
// Draws n values of one kind. needMean asks for a whole-number mean; ok is an extra test. Retries are bounded.
function draw(rng, k, n, ok = () => true, needMean = true) {
  const top = (k.hi - k.lo) / k.step
  for (let t = 0; t < 3000; t++) {
    const a = Array.from({ length: n }, () => k.lo + k.step * rng.int(0, top))
    if ((!needMean || sum(a) % n === 0) && ok(a)) return a
  }
  throw Error('no data for ' + k.key)
}

T('s1.d1', 1, 1, false, rng => {
  const k = kindOf(rng, ALL), n = rng.pick([5, 7]), mid = (n - 1) / 2
  // one seed in three asks for the mode of seven records instead of the median
  if (rng.int(0, 2) === 0) {
    const a = draw(rng, k, 7, a => { const ms = modesOf(a), s = asc(a); return ms.length === 1 && ms[0] !== s[6] && ms[0] !== s[3] }, false)
    const s = asc(a), mode = modesOf(a)[0], times = a.filter(x => x === mode).length
    return { params: { k: k.key, a, ask: 'mode' }, ...item(`${k.title(7)}：${list(a)}。這組資料的眾數是多少？不用寫單位。`, [
      S('由小到大排好，數一數重複的數', `排好是 ${list(s)}。${mode} 出現 ${times} 次，是最多的。`, I(times), '排好以後，相同的數會排在一起。數一數最多的有幾個。', '出現最多次的數，出現了幾次？'),
      S('寫出出現最多次的數', `出現最多次的是 ${mode}，眾數是 ${mode}。`, I(mode, k.unit))],
    R(0, '找眾數時，先由小到大排好有什麼好處？', ['相同的數會排在一起，容易數', '排好以後，最大的數就是眾數', '排好以後，正中間的數就是眾數'], '眾數要比每個數出現的次數。排好以後相同的數連在一起，不容易漏數。'),
    ['眾數是出現次數最多的數。', '先排好，再找哪一個數重複最多次。'],
    [E('max', '寫成最大的數', s[6], '這是最大的數。眾數要看出現次數，不是看大小。', 1),
      E('median', '寫成中位數', s[3], '這是排在正中間的數，是中位數。眾數要看出現次數。', 1),
      E('times', '寫成出現的次數', times, '這是出現的次數。眾數要寫出現最多次的那個數。', 0)]) }
  }
  const a = draw(rng, k, n, a => { const s = asc(a); return a[mid] !== s[mid] && s[mid - 1] < s[mid] && s[mid] < s[mid + 1] }, false)
  const s = asc(a), med = s[mid]
  return { params: { k: k.key, a }, ...item(`${k.title(n)}：${list(a)}。這組資料的中位數是多少？不用寫單位。`, [
    S('算出中位數排在第幾筆', `一共 ${n} 筆，是奇數。(${n} + 1) ÷ 2 = ${mid + 1}，中位數是排好以後的第 ${mid + 1} 筆。`, I(mid + 1), '筆數加一，再除以二。', '由小到大排好以後，中位數是第幾筆？'),
    S('由小到大排好，取出那一筆', `排好是 ${list(s)}。第 ${mid + 1} 筆是 ${med}。`, I(med, k.unit), '從最小的開始，一筆一筆往後數。')],
  R(1, '找中位數以前，為什麼要先由小到大排好？', ['中位數是照大小排在正中間的那一筆', '排好以後，總和才不會加錯', '排好以後，出現最多次的數會排到正中間'], '中位數的「中」是大小排在中間，不是寫的位置在中間。所以要先照大小排好，再找正中間。'),
  ['中位數是排好以後正中間的那一筆。', '先由小到大排好，再數出正中間是第幾筆。'],
  [E('unsorted', '沒有排序就取中間', a[mid], '這是還沒排好時寫在中間的數。先由小到大排好。', 1),
    E('one_more', '多數了一筆', s[mid + 1], '多數了一筆。從最小的開始再數一次。', 1),
    E('one_less', '少數了一筆', s[mid - 1], '少數了一筆。從最小的開始再數一次。', 1),
    E('position', '寫成第幾筆', mid + 1, '這是中位數排在第幾筆。題目問的是那一筆的值。', 0)]) }
})
T('s1.d2.a', 1, 2, false, rng => {
  const k = kindOf(rng, ALL), n = rng.pick([6, 8]), h = n / 2
  const a = draw(rng, k, n, a => { const s = asc(a); return s[h - 2] < s[h - 1] && s[h - 1] < s[h] && s[h] < s[h + 1] && a[h - 1] + a[h] !== s[h - 1] + s[h] }, false)
  const s = asc(a), p = s[h - 1], q = s[h], m = half(p + q)
  return { params: { k: k.key, a }, ...item(`${k.title(n)}：${list(a)}。這組資料的中位數是多少？可以寫小數，不用寫單位。`, [
    S('找出正中間是哪兩筆', `一共 ${n} 筆，是偶數。${n} ÷ 2 = ${h}，正中間是第 ${h} 筆和第 ${h + 1} 筆。`, I(h), '偶數筆時，正中間有兩筆。前面那一筆的位置是筆數的一半。', '正中間的兩筆裡，前面那一筆是第幾筆？'),
    S('由小到大排好，把正中間兩筆相加', `排好是 ${list(s)}。第 ${h} 筆是 ${p}，第 ${h + 1} 筆是 ${q}。${p} + ${q} = ${p + q}。`, I(p + q), '從最小的開始數到正中間的兩筆，再把它們加起來。', '排好以後，正中間兩筆的和是多少？'),
    S('把和除以 2', `${p + q} ÷ 2 = ${m}。`, N(m, k.unit))],
  R(2, '偶數筆時，為什麼要取正中間兩筆的平均？', ['沒有單獨一筆在正中間', '兩筆裡比較大的那一筆不能算是資料', '這樣算出來才會和平均數一樣大'], '偶數筆時，前半和後半一樣多，正中間落在兩筆之間。所以用這兩筆的平均當中位數。'),
  ['先由小到大排好。', '偶數筆時，正中間有兩筆。', '把正中間兩筆相加，再除以二。'],
  [E('lower', '只取前面那一筆', p, '這是正中間兩筆裡比較小的那一筆。兩筆要相加再除以二。', 2),
    E('upper', '只取後面那一筆', q, '這是正中間兩筆裡比較大的那一筆。兩筆要相加再除以二。', 2),
    E('unsorted', '沒有排序就取中間', half(a[h - 1] + a[h]), '這是還沒排好時寫在中間的兩筆的平均。先由小到大排好。', 1),
    E('no_half', '忘了除以二', p + q, '這是正中間兩筆的和。還要除以二。', 2)]) }
})
// Frequency-table stories. lo..hi4 / lo..hi5: allowed first value of a table with 4 / 5 rows of consecutive values.
const FREQ = [
  { key: 'shot', col: '進球數（球）', unit: '球', lo: 2, hi4: 6, hi5: 6, lead: '體育課每人投籃 10 球，老師記下每人的進球數，', what: '進球數', each: '進幾球', all: '一共進了幾球', verb: '進', total: s => `一共進了 ${s} 球` },
  { key: 'days', col: '運動天數（天）', unit: '天', lo: 1, hi4: 4, hi5: 3, lead: '老師調查同學上週運動的天數，', what: '運動天數', each: '運動幾天', all: '一共運動了幾天', verb: '運動', total: s => `一共運動了 ${s} 天` },
  { key: 'right', col: '答對題數（題）', unit: '題', lo: 5, hi4: 7, hi5: 6, lead: '英文小考一共 10 題，老師記下每人答對的題數，', what: '答對題數', each: '答對幾題', all: '一共答對幾題', verb: '答對', total: s => `一共答對 ${s} 題` },
  { key: 'water', col: '喝水杯數（杯）', unit: '杯', lo: 3, hi4: 6, hi5: 5, lead: '健康課調查同學昨天喝水的杯數，', what: '喝水杯數', each: '喝幾杯水', all: '一共喝了幾杯水', verb: '喝', total: s => `一共喝了 ${s} 杯水` }]
const ROWS = ['', '', '', '三', '四', '五']
const ftable = (c, v, f) => ({ type: 'table', data: [[c.col, '人數（人）'], ...v.map((x, i) => [String(x), String(f[i])])], alt: `次數表。左欄是${c.what}，右欄是人數，一共${ROWS[v.length]}列。` })
const rowText = (c, v, f) => v.map((x, i) => `${c.verb} ${x} ${c.unit}的有 ${f[i]} 人`).join('，')
const expand = (v, f) => v.flatMap((x, i) => Array(f[i]).fill(x))
const dot = (v, f) => sum(v.map((x, i) => x * f[i]))
// Table whose total is 10 or 20 people, so the mean has at most one decimal place. One row has the most people.
function meanTable(rng) {
  const c = rng.pick(FREQ), v0 = rng.int(c.lo, c.hi4), v = range(v0, v0 + 3), n = rng.pick([10, 20])
  for (let t = 0; t < 3000; t++) {
    const f = [1, 1, 1, 1]
    for (let i = 4; i < n; i++) f[rng.int(0, 3)]++
    const s = dot(v, f)
    if (s * 10 % n === 0 && f.filter(x => x === Math.max(...f)).length === 1 && Math.max(...f) <= 9 && s * 2 !== n * (2 * v0 + 3)) return { c, v, f, n, s, mean: tenth(s * 10 / n), mode: v[f.indexOf(Math.max(...f))] }
  }
  throw Error('no table')
}
T('s1.d2.b', 1, 2, true, rng => {
  const { c, v, f, n, s, mean, mode } = meanTable(rng)
  return { params: { c: c.key, v, f }, ...item(`${c.lead}結果整理成次數表。平均每人${c.each}？可以寫小數，不用寫單位。`, [
    S('算出總人數', `${f.join(' + ')} = ${n} 人。`, I(n, '人'), '把右欄的人數全部加起來。', '一共有幾個人？'),
    S('每個數乘以人數，再全部加起來', `${v.map((x, i) => `${x} × ${f[i]}`).join(' + ')} = ${s}。`, I(s), '左欄的數乘以右欄的人數，四列都算，再加起來。', `全部的人${c.all}？`),
    S('總數除以總人數', `${s} ÷ ${n} = ${mean}。`, N(mean, c.unit))],
  R(1, '算全部的總數時，每個數為什麼要乘以人數？', ['這個數在資料裡出現的次數就是人數', '人數愈多的數愈重要，所以要另外加重計算', '乘了以後，除出來的平均數才會是整數'], '次數表把相同的數合成一列。人數是幾，這個數就出現幾次，所以用乘的代替連加。'),
  ['先算總人數，再算全部的總數。', '每一列都是「左欄的數 × 人數」。', '平均數 = 總數 ÷ 總人數。'],
  drop([E('plain', '沒有乘以人數', half(2 * v[0] + 3), '這是左欄四個數直接平均。每個數出現的次數不同，要先乘以人數。', 1),
    E('mode', '寫成眾數', mode, '這是人數最多的那個數，是眾數。平均數要用總數除以總人數。', 2),
    E('rows', '除以列數', s % 4 ? null : s / 4, '除數要用總人數，不是表的列數。', 2),
    E('people', '寫成總人數', n, '這是總人數。還要算出總數，再除以總人數。', 0)]), ftable(c, v, f)) }
})
T('s1.d2.c', 1, 2, false, rng => {
  const c = rng.pick(FREQ), v0 = rng.int(c.lo, c.hi5), v = range(v0, v0 + 4)
  let f, all, m2, mode
  for (let t = 0; ; t++) {
    if (t > 3000) throw Error('no table')
    f = v.map(() => rng.int(1, 6)); all = expand(v, f); m2 = med2(all)
    const top = Math.max(...f)
    mode = v[f.indexOf(top)]
    if (f.filter(x => x === top).length === 1 && (2 * mode !== m2 || 2 * v[2] !== m2)) break
  }
  const n = all.length, odd = n % 2 === 1, pos = odd ? (n + 1) / 2 : n / 2, x = all[pos - 1], y = all[pos], med = half(m2)
  let run = 0
  const cum = f.map(k => run += k)
  return { params: { c: c.key, v, f }, ...item(`${c.lead}結果整理成次數表。${c.what}的中位數是多少？可以寫小數，不用寫單位。`, [
    S('算出總人數', `${f.join(' + ')} = ${n} 人。`, I(n, '人'), '把右欄的人數全部加起來。', '一共有幾個人？'),
    S('算出正中間在第幾筆', odd ? `${n} 是奇數。(${n} + 1) ÷ 2 = ${pos}，中位數是第 ${pos} 筆。` : `${n} 是偶數。${n} ÷ 2 = ${pos}，正中間是第 ${pos} 筆和第 ${pos + 1} 筆。`, I(pos), odd ? '筆數加一，再除以二。' : '偶數筆時，前面那一筆的位置是筆數的一半。', odd ? '由小到大排好以後，中位數是第幾筆？' : '正中間的兩筆裡，前面那一筆是第幾筆？'),
    S('從第一列往下累加人數，找到那一筆', `累加人數：${v.map((k, i) => `${k} ${c.unit}排到第 ${cum[i]} 筆`).join('，')}。` + (odd ? `第 ${pos} 筆是 ${x}，中位數是 ${x}。` : `第 ${pos} 筆是 ${x}，第 ${pos + 1} 筆是 ${y}。(${x} + ${y}) ÷ 2 = ${med}。`), N(med, c.unit))],
  R(2, '為什麼可以從表的第一列往下累加人數，來找第幾筆？', ['表上的數已經照大小由小排到大', '人數最多的那一列寫在最上面', '每往下一列，表上的人數就剛好多出一個人'], '次數表的左欄由小到大排列。第一列的人排在最前面，接著是第二列的人，所以累加人數就知道每一筆落在哪一列。'),
  ['先算總人數，再算正中間是第幾筆。', '表的左欄已經由小到大排好。', '把人數一列一列往下累加，看那一筆落在哪一列。'],
  drop([E('mode', '寫成眾數', mode, '這是人數最多的那個數，是眾數。中位數要照人數累加去找。', 2),
    E('middle_row', '取表的中間那一列', v[2], '表的中間那一列不代表排在正中間的人。要照人數往下累加。', 2),
    E('position', '寫成第幾筆', pos, '這是位置。題目問的是那一筆的值。', 1),
    E('lower', '只取前面那一筆', odd || x === y ? null : x, '正中間有兩筆，而且落在不同列。兩筆要相加再除以二。', 2)]), ftable(c, v, f)) }
})
T('s1.d3.a', 1, 3, false, rng => {
  const k = kindOf(rng, ALL), n = rng.pick([5, 6]), a = draw(rng, k, n, a => a[n - 1] * n !== sum(a)), m = sum(a) / n, x = a[n - 1], rest = a.slice(0, n - 1), known = sum(rest)
  return { params: { k: k.key, a }, ...item(`${k.title(n)}，其中 ${n - 1} 筆是 ${list(rest)}，還有 1 筆看不清楚。已知這 ${n} 筆的平均數是 ${m}。看不清楚的那一筆是多少？不用寫單位。`, [
    S('用平均數算出全部的總和', `總和 = 平均數 × 筆數：${m} × ${n} = ${m * n}。`, I(m * n), '平均數乘以全部的筆數。', `${n} 筆資料的總和是多少？`),
    S('算出看得到的幾筆的和', `${rest.join(' + ')} = ${known}。`, I(known), '把看得到的幾筆全部加起來。', `看得到的 ${n - 1} 筆加起來是多少？`),
    S('總和減掉看得到的和', `${m * n} − ${known} = ${x}。`, I(x, k.unit))],
  R(0, '為什麼平均數乘以筆數會等於總和？', ['平均數就是總和除以筆數算出來的', '每一筆資料的大小就是平均數', '筆數愈多的資料，平均數也跟著愈大'], '平均數 = 總和 ÷ 筆數。反過來，總和 = 平均數 × 筆數。知道平均數和筆數，就能算回總和。'),
  ['先想：全部的總和是多少？', '總和 = 平均數 × 筆數。', '總和減掉看得到的幾筆，剩下的就是看不清楚的那一筆。'],
  drop([E('total', '寫成總和', m * n, '這是全部的總和。還要減掉看得到的幾筆。', 0),
    E('mean', '寫成平均數', m, '這是平均數。看不清楚的那一筆不會剛好等於平均數，要用總和去減。', 0),
    E('rest_mean', '只平均看得到的幾筆', known % (n - 1) ? null : known / (n - 1), '這是看得到的幾筆的平均數。要先算全部的總和，再減掉看得到的和。', 1),
    E('short', '總和少算一筆', m * (n - 1) - known, '算總和時，筆數要用全部的筆數，看不清楚的那一筆也要算。', 0)])) }
})
// Two groups of different sizes: [n1, n2, smallest difference of the two means that gives a whole combined mean].
const PAIRS = [[10, 20, 3], [12, 18, 5], [20, 30, 5], [10, 15, 5], [10, 30, 4], [8, 12, 5], [15, 25, 8], [6, 9, 5]]
const GROUPS = [
  { key: 'quiz', a: '甲組', b: '乙組', what: '數學小考分數', unit: '分', lo: 66, hi: 80, maxd: 16, g: '組' },
  { key: 'rope', a: '七年級組', b: '八年級組', what: '一分鐘跳繩次數', unit: '下', lo: 90, hi: 115, maxd: 16, g: '組' },
  { key: 'height', a: '籃球隊', b: '排球隊', what: '身高', unit: '公分', lo: 152, hi: 162, maxd: 8, g: '隊' },
  { key: 'read', a: '甲班', b: '乙班', what: '每天看書的時間', unit: '分鐘', lo: 25, hi: 40, maxd: 10, g: '班' }]
T('s1.d3.b', 1, 3, true, rng => {
  const c = rng.pick(GROUPS), [p, q, u] = rng.pick(PAIRS.filter(r => r[2] <= c.maxd)), d = u * rng.int(1, Math.floor(c.maxd / u)), flip = rng.int(0, 1), lowMean = rng.int(c.lo, c.hi)
  // the smaller group gets the lower or the higher mean
  const [n1, n2] = flip ? [q, p] : [p, q], m1 = rng.int(0, 1) ? lowMean : lowMean + d, m2 = 2 * lowMean + d - m1
  const t1 = n1 * m1, t2 = n2 * m2, all = n1 + n2, mean = (t1 + t2) / all
  return { params: { c: c.key, n1, n2, m1, m2 }, ...item(`${c.a}有 ${n1} 人，${c.what}的平均數是 ${m1} ${c.unit}。${c.b}有 ${n2} 人，平均數是 ${m2} ${c.unit}。兩${c.g}合起來一共 ${all} 人，平均數是多少？不用寫單位。`, [
    S(`算出${c.a}的總和`, `${m1} × ${n1} = ${t1}。`, I(t1), '平均數乘以人數。', `${c.a} ${n1} 人的總和是多少？`),
    S(`算出${c.b}的總和`, `${m2} × ${n2} = ${t2}。`, I(t2), '平均數乘以人數。', `${c.b} ${n2} 人的總和是多少？`),
    S('兩個總和相加，再除以總人數', `(${t1} + ${t2}) ÷ ${all} = ${t1 + t2} ÷ ${all} = ${mean}。`, I(mean, c.unit))],
  R(2, '兩個平均數為什麼不能直接相加再除以 2？', ['兩邊的人數不一樣多，人多的那邊對總和的影響比較大', '平均數是除出來的數，不能再拿去相加', '相加再除以 2 會得到小數'], '平均數是「總和 ÷ 人數」。兩邊人數不同時，要回到總和：先各自算出總和，相加以後再除以總人數。'),
  ['平均數不能直接相加。先回到總和。', '每一邊的總和 = 平均數 × 人數。', '合起來的平均數 = 兩個總和相加 ÷ 總人數。'],
  drop([E('plain', '兩個平均數直接平均', half(m1 + m2), '這是把兩個平均數直接平均。兩邊人數不同，要用總和去算。', 2),
    E('swapped', '人數配反', (n2 * m1 + n1 * m2) / all, '平均數和人數配反了。每一邊要用自己的人數去乘。', 0),
    E('added', '只把平均數相加', m1 + m2, '這是兩個平均數的和。要先各自算出總和。', 0),
    E('halved', '總和除以二', (t1 + t2) % 2 ? null : (t1 + t2) / 2, '除數要用總人數，不是組數。', 2)])) }
})
const o1 = ['6', '6.5', '7', '10']
B('s1.b1', 1, 1, false, item('資料：4、6、6、7、9、10。哪一個是這組資料的眾數？', [
  S('數每個數出現幾次', '6 出現 2 次，其他的數各出現 1 次。', I(2), '找出重複出現的那個數，數它出現幾次。', '出現最多次的數，出現了幾次？'),
  S('選出出現最多次的數', '6 出現最多次，眾數是 6。6.5 是中位數，7 是平均數，10 是最大值。', C(o1, 0))],
R(1, '10 是最大的數，為什麼不是眾數？', ['眾數看次數，不看大小', '眾數要取排在正中間的那個數', '10 沒有被算進這組資料的總和'], '眾數的意思是出現次數最多的數。10 只出現 1 次，6 出現 2 次。'),
['眾數是出現次數最多的數。', '看哪一個數重複出現。'],
[E('median', '選成中位數', 1, '這是正中間兩筆的平均，是中位數。眾數要看出現次數。', 1),
  E('mean', '選成平均數', 2, '這是總和除以筆數，是平均數。眾數要看出現次數。', 1),
  E('max', '選成最大值', 3, '這是最大的數。眾數要看出現次數，不是看大小。', 1)]))
const o2 = ['把這兩筆相加', '把資料由小到大排好', '把和除以 2', '找出第 4 筆和第 5 筆']
B('s1.b2', 1, 2, false, item('要找 8 筆資料的中位數。把四個步驟排成正確的順序。', [
  S('決定第一步', '中位數是大小排在正中間的數，所以第一步是由小到大排好。8 筆時正中間是第 4 筆和第 5 筆，一共 2 筆。', I(2), '偶數筆時，正中間的筆數比一筆多。', '8 筆資料排好以後，正中間有幾筆？'),
  S('排出全部順序', '先排好，再找出第 4 筆和第 5 筆，把這兩筆相加，最後除以 2。', O(o2, [1, 3, 0, 2]))],
R(1, '為什麼不能還沒排好就去找第 4 筆和第 5 筆？', ['沒排好時，寫在中間的不是大小在中間的', '沒排好時，資料的筆數會算錯', '沒排好時，兩筆的和會變成奇數'], '中位數看的是大小。還沒排好時，寫在第 4、第 5 個位置的數，大小不見得在正中間。'),
['第一步和大小有關。', '先知道是哪兩筆，才能相加。'],
[E('find_first', '還沒排好就找', [3, 1, 0, 2], '還沒排好就去找第幾筆，找到的不是大小在中間的數。先排好。', 0),
  E('divide_first', '先除再加', [1, 3, 2, 0], '要先把兩筆相加，才有「和」可以除。', 1),
  E('sort_last', '最後才排', [3, 0, 2, 1], '排好是第一步。沒排好，後面三步找到的數都不對。', 0)]))
const o3 = ['3、8、15', '2、8、1', '6、10', '7、8、9、10', '4、8、8、12']
B('s1.b3', 1, 2, true, item('下面五組資料裡，哪幾組的中位數是 8？選出全部。', [
  S('先排好「2、8、1」這一組', '排好是 1、2、8，正中間是 2，中位數不是 8。', I(2), '由小到大排好，取正中間那一筆。', '「2、8、1」這一組的中位數是多少？'),
  S('算出「6、10」這一組', '只有 2 筆，(6 + 10) ÷ 2 = 8，中位數是 8。', I(16), '兩筆資料時，這兩筆就是正中間的兩筆。先相加。', '「6、10」這一組，兩筆的和是多少？'),
  S('每一組都排好再找正中間', '3、8、15 的中位數是 8。4、8、8、12 的中位數是 (8 + 8) ÷ 2 = 8。7、8、9、10 的中位數是 (8 + 9) ÷ 2 = 8.5。', M(o3, [0, 2, 4]))],
R(0, '「2、8、1」這一組，8 寫在中間，為什麼中位數不是 8？', ['照大小排好以後，8 排在最後面', '8 是最大的數，最大的數不能列入計算', '三筆資料要取前兩筆的平均'], '中位數看的是大小排在中間。排好是 1、2、8，正中間是 2。'),
['每一組都先由小到大排好。', '奇數筆取正中間一筆，偶數筆取正中間兩筆的平均。'],
[E('unsorted', '沒有排序', [0, 1, 4], '有一組還沒排好。排好以後，它正中間的數會換掉。另外還有一組符合的沒有選到。', 0),
  E('even', '偶數筆沒有取平均', [0, 3, 4], '有一組是偶數筆，正中間兩筆不一樣大，要相加再除以二。另外還有一組符合的沒有選到。', 2),
  E('both', '沒有排序，偶數筆也沒有取平均', [0, 1, 3], '有一組還沒排好，還有一組的正中間兩筆要取平均。再一組一組檢查。', 0)]))
B('s1.b4', 1, 3, false, item('小考成績的次數表：70 分有 3 人，80 分有 □ 人，90 分有 4 人，100 分有 2 人。已知眾數只有一個，是 80 分。□ 最小是多少？寫整數。', [
  S('找出其他分數裡最多的人數', '70 分 3 人，90 分 4 人，100 分 2 人。最多的是 4 人。', I(4), '先不看八十分那一列，比較其他三列的人數。', '除了 80 分以外，人數最多的那一列有幾人？'),
  S('80 分的人數要比它多', '眾數只有 80 分一個，所以 80 分的人數要比 4 多。最小是 5。', I(5, '人'))],
R(1, '如果 80 分的人數和 90 分一樣多，會怎麼樣？', ['80 和 90 一樣是眾數，眾數有兩個', '眾數是分數比較低的 80', '這組資料就沒有眾數了'], '出現次數最多的數如果有兩個，兩個都是眾數。題目說眾數只有一個，所以 80 分的人數要比 90 分多。'),
['眾數是人數最多的那一列。', '八十分的人數要比其他每一列都多。'],
[E('tie', '和最多的一樣多', 4, '這樣會有兩列的人數一樣多，眾數就有兩個。題目說眾數只有一個。', 1),
  E('second', '比第二多的少', 3, '這個人數沒有超過九十分那一列，眾數會變成九十分。', 1),
  E('sum', '把其他人數加起來', 9, '不用把其他人數加起來。只要比其他每一列都多就可以。', 0)]))

// Stories where one record lies far from the rest. grid: ordinary values; ext: the far value; high: far above or far below.
const grid = (lo, hi, step) => range(0, (hi - lo) / step).map(i => lo + i * step)
const OUT = [
  { key: 'money', title: '五位同學這個月的零用錢（元）', unit: '元', grid: grid(100, 200, 10), ext: grid(600, 900, 50), high: true, goal: '大部分同學這個月的零用錢大約是多少', more: x => `後來又問了第六位同學，他這個月有 ${x} 元。` },
  { key: 'read', title: '小安五天看書的時間（分鐘）', unit: '分鐘', grid: grid(15, 45, 5), ext: grid(120, 180, 10), high: true, goal: '小安平常一天大約看書多久', more: x => `第六天放假，小安看了 ${x} 分鐘。` },
  { key: 'rope', title: '小明五次練習一分鐘跳繩的次數（下）', unit: '下', grid: grid(100, 130, 5), ext: grid(20, 40, 5), high: false, goal: '小明平常一分鐘大約跳幾下', more: x => `第六次練習時繩子打結，只跳了 ${x} 下。` },
  { key: 'cups', title: '園遊會五個飲料攤位賣出的杯數（杯）', unit: '杯', grid: grid(40, 80, 5), ext: grid(250, 400, 10), high: true, goal: '一般的攤位大約賣出幾杯', more: x => `第六個攤位在校門口，賣出 ${x} 杯。` }]
// nb different ordinary values plus one far value, in mixed order.
function outlier(rng, o, nb, ok = () => true) {
  for (let t = 0; t < 3000; t++) {
    const base = rng.shuffle(o.grid).slice(0, nb), ext = rng.pick(o.ext), a = rng.shuffle([...base, ext])
    if (ok(a, base, ext)) return { a, base, ext }
  }
  throw Error('no data for ' + o.key)
}
T('s2.d1', 2, 1, false, rng => {
  const o = rng.pick(OUT), { a, ext } = outlier(rng, o, 4), s = asc(a), total = sum(a), mean = total / 5, med = s[2], diff = Math.abs(mean - med)
  return { params: { o: o.key, a }, ...item(`${o.title}：${list(a)}。這組資料的平均數和中位數相差多少？不用寫單位。`, [
    S('算出平均數', `總和是 ${total}。${total} ÷ 5 = ${mean}。`, I(mean), '五筆全部加起來，再除以筆數。', '這組資料的平均數是多少？'),
    S('找出中位數', `排好是 ${list(s)}。第 3 筆是 ${med}。`, I(med), '由小到大排好，取正中間那一筆。', '這組資料的中位數是多少？'),
    S('大的減小的', o.high ? `${mean} − ${med} = ${diff}。` : `${med} − ${mean} = ${diff}。`, I(diff, o.unit))],
  R(2, '平均數和中位數為什麼不一樣？', ['有一筆離其他四筆很遠，把平均數拉過去了', '中位數只算了五筆裡面的三筆', '平均數的除數用錯了，應該除以 4'], `${ext} 離其他四筆很遠。算平均數時它也加進總和，所以平均數被拉${o.high ? '高' : '低'}。中位數只看正中間那一筆，幾乎不受影響。`),
  ['先分別算出平均數和中位數。', '平均數 = 總和 ÷ 筆數。中位數要先排好。', '兩個數相減，用大的減小的。'],
  [E('mean', '寫成平均數', mean, '這是平均數。還要找出中位數，再相減。', 0),
    E('median', '寫成中位數', med, '這是中位數。還要算出平均數，再相減。', 1),
    E('far', '用離最遠的那一筆去減', Math.abs(ext - med), '這是離最遠的那一筆和中位數的差。題目問的是平均數和中位數的差。', 0)]) }
})
const WHICH = ['平均數', '中位數', '眾數', '最大值']
// Nine records with exactly one most common value; it is not the median, not the largest and not the mean.
function modeData(rng, lo, hi) {
  for (let t = 0; t < 3000; t++) {
    const a = Array.from({ length: 9 }, () => rng.int(lo, hi)), ms = modesOf(a), s = asc(a)
    if (ms.length === 1 && ms[0] !== s[4] && ms[0] !== s[8] && ms[0] * 9 !== sum(a)) return a
  }
  throw Error('no mode data')
}
const TOTALS = [
  { k: 'rope', ask: n => `教練只記一個數，之後要用「這個數 × ${n}」算出 ${n} 個人合起來跳了幾下。要記哪一個數？` },
  { k: 'read', ask: n => `小安只想記一個數，之後要用「這個數 × ${n}」算出 ${n} 天一共看了幾分鐘。要記哪一個數？` },
  { k: 'money', ask: n => `班長只記一個數，之後要用「這個數 × ${n}」算出 ${n} 個人每週合起來有多少零用錢。要記哪一個數？` }]
const MOST = [
  { key: 'shoe', lo: 22, hi: 27, text: a => `鞋店上週賣出 9 雙球鞋，尺寸（號）是：${list(a)}。店長要選一個尺寸多進貨，想選最多人買的。要看哪一個數？` },
  { key: 'date', lo: 12, hi: 17, text: a => `9 位同學各寫下一個可以參加校外教學的日期（幾號）：${list(a)}。老師要選最多人可以的那一天。要看哪一個數？` },
  { key: 'meal', lo: 1, hi: 5, text: a => `午餐店記下 9 位客人點的套餐編號（1 到 5 號）：${list(a)}。老闆想知道哪一個套餐最多人點。要看哪一個數？` }]
T('s2.d2.a', 2, 2, false, rng => {
  const type = rng.int(0, 2)
  if (type === 0) {
    const o = rng.pick(OUT), { a, ext } = outlier(rng, o, 4), s = asc(a), mean = sum(a) / 5, med = s[2]
    return { params: { type, o: o.key, a }, ...item(`${o.title}：${list(a)}。要用一個數說明「${o.goal}」。用哪一個數最合適？`, [
      S('找出離其他資料很遠的那一筆', `${ext} 和其他四筆差很遠，是極端值。`, I(ext), '找出和其他四筆差最多的那一筆。', '哪一筆和其他資料差很遠？寫出那個數。'),
      S('選出不會被那一筆拉走的數', `平均數是 ${mean}，被 ${ext} 拉${o.high ? '高' : '低'}了。中位數是 ${med}，和大部分的資料接近。`, C(WHICH, 1))],
    R(1, '這裡為什麼不用平均數？', ['有一筆極端值把它拉走了', '平均數要用在偶數筆的資料才準', '這組資料的筆數太少，不能算平均數'], `算平均數時，${ext} 也加進總和，平均數變成 ${mean}，和大部分的資料差很多。`),
    ['先看資料裡有沒有離其他資料很遠的值。', '有極端值時，選不會被它拉走的那個數。'],
    [E('mean', '選平均數', 0, '有一筆離其他資料很遠，會把平均數拉過去。', 1),
      E('mode', '選眾數', 2, '這組資料每個數都只出現一次，找不出一個出現最多次的數。', 1),
      E('max', '選最大值', 3, '最大值只是其中最大的一筆，不能代表大部分的資料。', 0)]) }
  }
  if (type === 1) {
    const c = rng.pick(TOTALS), k = KINDS.find(x => x.key === c.k), n = rng.pick([5, 7])
    const a = draw(rng, k, n, a => { const m = sum(a) / n, s = asc(a); return m !== s[(n - 1) / 2] && m !== s[n - 1] && !modesOf(a).includes(m) })
    const total = sum(a), mean = total / n, med = asc(a)[(n - 1) / 2]
    return { params: { type, k: k.key, a }, ...item(`${k.title(n)}：${list(a)}。${c.ask(n)}`, [
      S('算出總和', `${a.join(' + ')} = ${total}。`, I(total), '把每一筆都加起來。', '全部的資料加起來是多少？'),
      S('找出乘以筆數會等於總和的數', `平均數是 ${total} ÷ ${n} = ${mean}，所以 ${mean} × ${n} = ${total}。中位數 ${med} 乘以 ${n} 是 ${med * n}，不等於總和。`, C(WHICH, 0))],
    R(1, '為什麼只有平均數可以這樣用？', ['平均數是總和除以筆數，乘回去就是總和', '平均數是這幾個數裡面最大的', '中位數和眾數不是數量，不能相乘'], '平均數 = 總和 ÷ 筆數，所以平均數 × 筆數 = 總和。中位數和眾數不是用總和算出來的，乘以筆數不會剛好等於總和。'),
    ['想一想：哪一個數是用總和算出來的？', '把那個數乘以筆數，看會不會等於總和。'],
    [E('median', '選中位數', 1, '中位數是排在正中間的那一筆，乘以筆數不會剛好等於總和。', 1),
      E('mode', '選眾數', 2, '眾數是出現最多次的數，和總和沒有關係。', 1),
      E('max', '選最大值', 3, '最大值乘以筆數會比總和大。', 1)]) }
  }
  const c = rng.pick(MOST), a = modeData(rng, c.lo, c.hi), mode = modesOf(a)[0], times = a.filter(v => v === mode).length, med = asc(a)[4]
  return { params: { type, c: c.key, a }, ...item(c.text(a), [
    S('數一數出現最多次的數出現幾次', `${mode} 出現 ${times} 次，是最多的。`, I(times), '每個數各出現幾次？找出次數最多的。', '出現最多次的那個數，出現了幾次？'),
    S('選出代表「最多」的數', `出現最多次的數叫眾數，這裡是 ${mode}。中位數是 ${med}，不是最多人選的。`, C(WHICH, 2))],
  R(1, '這裡為什麼不看中位數？', ['正中間的值不代表最多人選', '中位數要用在有小數的資料', '這些號碼不能由小到大排'], `中位數是排在正中間的值。這組資料的中位數是 ${med}，但出現最多次的是 ${mode}。`),
  ['題目要找的是「最多人」的那一個。', '出現次數最多的數有自己的名字。'],
  [E('mean', '選平均數', 0, '平均數算出來可能不是任何一個人選的號碼，看不出哪一個最多。', 1),
    E('median', '選中位數', 1, '中位數是排在正中間的值，不是出現最多次的值。', 1),
    E('max', '選最大值', 3, '最大值只是號碼最大，不是出現最多次。', 1)]) }
})
T('s2.d2.b', 2, 2, true, rng => {
  const k = kindOf(rng, ['read', 'rope', 'height', 'money']), n = rng.pick(k.key === 'read' ? [5] : [5, 6]), unit = lcm(k.step, n)
  // believable corrections: [direction, size] pairs that keep the corrected value inside the kind's range
  const moves = s => [1, 2, 3].flatMap(j => [[1, j], [-1, j]]).filter(([dir, j]) => dir > 0 ? s[n - 1] + unit * j <= k.xmax : s[0] - unit * j >= k.floor)
  const a = draw(rng, k, n, a => { const s = asc(a); return s[0] < s[1] && s[n - 2] < s[n - 1] && moves(s).length > 0 })
  const s = asc(a), [dir, j] = rng.pick(moves(s)), d = unit * j, down = dir < 0
  const old = down ? s[0] : s[n - 1], nv = down ? old - d : old + d, total = sum(a), newMean = (down ? total - d : total + d) / n
  return { params: { k: k.key, a, nv }, ...item(`${k.title(n)}：${list(a)}。後來發現${down ? '最小' : '最大'}的那一筆登記錯了，應該是 ${nv}。更正以後，平均數會${down ? '減少' : '增加'}多少？不用寫單位。`, [
    S('算出這一筆改變了多少', down ? `${old} − ${nv} = ${d}。總和也少了 ${d}。` : `${nv} − ${old} = ${d}。總和也多了 ${d}。`, I(d), '更正後的值和原來的值，用大的減小的。', '這一筆更正前後相差多少？'),
    S('把總和的變化除以筆數', `筆數還是 ${n}。${d} ÷ ${n} = ${d / n}。`, I(d / n, k.unit))],
  R(1, '為什麼不用把全部的資料重新加一次？', ['總和的變化就是那一筆的變化', '平均數只跟最大和最小的兩筆有關', '其他幾筆更正以後也會照比例一起改變'], `只有一筆改了 ${d}，其他幾筆沒有動，所以總和剛好改變 ${d}。平均數的變化就是 ${d} ÷ ${n}。`),
  ['只有一筆改變。總和改變了多少？', '平均數 = 總和 ÷ 筆數。筆數沒有變。'],
  drop([E('whole', '寫成那一筆的變化', d, '這是那一筆自己的變化。平均數要把這個變化平分給每一筆。', 0),
    E('one_less', '除以少一筆', d % (n - 1) ? null : d / (n - 1), '筆數沒有變，更正的那一筆也要算在裡面。', 1),
    E('new_mean', '寫成更正後的平均數', newMean, '這是更正後的平均數。題目問的是平均數改變了多少。', 1),
    E('new_value', '寫成更正後的值', nv, '這是更正後的那一筆。題目問的是平均數改變了多少。', 0)])) }
})
T('s2.d2.c', 2, 2, false, rng => {
  const o = rng.pick(OUT), { base, ext } = outlier(rng, o, 5), a = base, s = asc(a), six = asc([...a, ext]), p = six[2], q = six[3], m = half(p + q)
  return { params: { o: o.key, a, ext }, ...item(`${o.title}：${list(a)}。${o.more(ext)}加進這一筆以後，6 筆資料的中位數是多少？可以寫小數，不用寫單位。`, [
    S('找出原來 5 筆的中位數', `排好是 ${list(s)}。第 3 筆是 ${s[2]}。`, I(s[2]), '把原來的五筆由小到大排好，取正中間那一筆。', '原來 5 筆的中位數是多少？'),
    S('加進新的一筆，把正中間兩筆相加', `6 筆排好是 ${list(six)}。正中間是第 3 筆和第 4 筆：${p} + ${q} = ${p + q}。`, I(p + q), '六筆重新排好。正中間是第三筆和第四筆。', '6 筆排好以後，正中間兩筆的和是多少？'),
    S('把和除以 2', `${p + q} ÷ 2 = ${m}。原來的中位數是 ${s[2]}，只變了一點。`, N(m, o.unit))],
  R(2, '加進一筆離很遠的值，中位數為什麼只變一點？', ['中位數只看排在正中間的位置，那一筆排在最旁邊', '新加進去的那一筆不算在筆數裡', '中位數是最大值和最小值的平均'], `${ext} 排好以後在最${o.high ? '後' : '前'}面。它只讓正中間的位置移動半筆，所以中位數只變一點。平均數會被它拉走很多。`),
  ['加進一筆以後變成偶數筆。', '六筆重新排好，找正中間的兩筆。', '把那兩筆相加，再除以二。'],
  [E('old', '還是寫原來的中位數', s[2], '多了一筆，變成偶數筆。正中間換成兩筆，要取它們的平均。', 1),
    E('with_far', '把新的一筆和原來的中位數平均', half(s[2] + ext), '新的一筆排好以後在最旁邊，不是正中間的兩筆之一。', 1),
    E('one_side', '只取正中間的另一筆', o.high ? q : p, '正中間有兩筆，要相加再除以二。', 2),
    E('no_half', '忘了除以二', p + q, '這是正中間兩筆的和。還要除以二。', 2)]) }
})
const CH = ['平均數', '中位數', '最大值', '最小值']
// Why each of the four numbers changes [0] or stays [1] after a correction.
const FACT = [
  ['總和變了，平均數會跟著變。', '兩筆的變化互相抵消，總和沒有變，平均數也不變。'],
  ['更正以後重新排好，正中間那一筆換成別的值了。', '更正以後重新排好，正中間那一筆還是原來的值。'],
  ['最大的那一筆被更正了。', '最大的那一筆沒有被更正，也沒有別的值超過它。'],
  ['最小的那一筆被更正了。', '最小的那一筆沒有被更正，也沒有別的值比它小。']]
const PAIRS2 = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]
T('s2.d3.a', 2, 3, false, rng => {
  const k = kindOf(rng, ['rope', 'height', 'money']), top = (k.hi - k.lo) / k.step, gaps = [0, 1, 2, 3].map(() => rng.int(2, 3)), first = rng.int(0, top - sum(gaps))
  let at = first
  const s = [first, ...gaps.map(g => at += g)].map(i => k.lo + i * k.step), a = rng.shuffle(s), st = k.step, v = rng.int(0, 5), g = rng.int(1, 2) * st * (k.step === 1 ? 2 : 1)
  // variant -> [corrections [old, new]..., indexes of the numbers that change]
  const plan = [
    [[[s[4], s[4] + g]], [0, 2]], [[[s[0], s[0] - g]], [0, 3]], [[[s[1], s[2] + st]], [0, 1]],
    [[[s[3], s[2] - st]], [0, 1]], [[[s[4], s[4] + g], [s[0], s[0] - g]], [2, 3]], [[[s[2], s[2] + st]], [0, 1]]][v]
  const [fix, ans] = plan, after = asc(a.map(x => (fix.find(f => f[0] === x) ?? [x, x])[1])), shift = Math.abs(sum(after) - sum(s))
  const change = fix.length === 1 ? `後來發現 ${fix[0][0]} 登記錯了，應該是 ${fix[0][1]}。` : `後來發現有兩筆登記錯了：${fix[0][0]} 應該是 ${fix[0][1]}，${fix[1][0]} 應該是 ${fix[1][1]}。`
  const why = pair => [0, 1, 2, 3].filter(i => pair.includes(i) !== ans.includes(i)).map(i => FACT[i][ans.includes(i) ? 0 : 1]).join('')
  return { params: { k: k.key, a, v, g }, ...item(`${k.title(5)}：${list(a)}。${change}更正以後，下面哪些數會和原來不一樣？選出全部。`, [
    S('算出總和改變了多少', shift ? `更正以後，總和和原來相差 ${shift}，所以平均數會改變。` : `一筆多了 ${g}，一筆少了 ${g}，總和相差 0，所以平均數不變。`, I(shift), '把更正後的值和原來的值相減。兩筆都改時，把兩個變化合起來看。', '更正以後，總和和原來相差多少？沒有改變就寫 0。'),
    S('找出更正後的中位數', `更正後排好是 ${list(after)}，中位數是 ${after[2]}。原來的中位數是 ${s[2]}。`, I(after[2]), '把更正後的資料重新由小到大排好，取正中間那一筆。', '更正以後的中位數是多少？'),
    S('四個數一個一個比', `原來排好是 ${list(s)}，更正後是 ${list(after)}。會改變的是${ans.map(i => CH[i]).join('和')}。`, M(CH, ans))],
  R(1, '判斷中位數有沒有改變，要看什麼？', ['重新排好後，正中間那一筆的值', '總和比原來多了還是少了', '最大值減最小值的差有沒有比原來大'], '中位數是排好以後正中間的那一筆。更正以後要重新排好，再看正中間那一筆的值和原來一不一樣。'),
  ['平均數看總和有沒有變。', '中位數要重新排好，再看正中間那一筆。', '最大值和最小值，看最旁邊的兩筆有沒有換。'],
  PAIRS2.filter(p => String(p) !== String(ans)).map((p, i) => E('pair' + i, '選成' + p.map(j => CH[j]).join('和'), p, why(p), ans.includes(0) === p.includes(0) ? 1 : 0))) }
})
// Stories for "leave the far value out": nb ordinary values (repeats allowed) and one far value.
const TRIM = [
  { key: 'pay', title: n => `一家小公司 ${n} 個人的月薪（萬元）`, unit: '萬元', grid: range(3, 6), ext: range(14, 40) },
  { key: 'views', title: n => `小美 ${n} 支影片的觀看次數（次）`, unit: '次', grid: grid(100, 300, 10), ext: grid(3000, 6000, 100) },
  { key: 'bill', title: n => `一棟公寓 ${n} 戶上個月的水費（元）`, unit: '元', grid: grid(300, 800, 50), ext: grid(3000, 6000, 100) },
  { key: 'wait', title: n => `早餐店 ${n} 位客人等餐的時間（分鐘）`, unit: '分鐘', grid: range(3, 9), ext: range(25, 45) }]
T('s2.d3.b', 2, 3, true, rng => {
  const c = rng.pick(TRIM), nb = rng.pick([4, 5]), n = nb + 1
  let base, exts
  for (let t = 0; ; t++) {
    if (t > 3000) throw Error('no data for ' + c.key)
    base = Array.from({ length: nb }, () => rng.pick(c.grid))
    exts = c.ext.filter(x => (sum(base) + x) % n === 0)
    if (sum(base) % nb === 0 && exts.length && new Set(base).size > 1) break
  }
  const ext = rng.pick(exts), a = rng.shuffle([...base, ext]), part = sum(base), total = part + ext, all = total / n, rest = part / nb
  return { params: { c: c.key, a }, ...item(`${c.title(n)}：${list(a)}。其中 ${ext} 和其他幾筆差很遠。不算這一筆，其他 ${nb} 筆的平均數，比全部 ${n} 筆的平均數少多少？不用寫單位。`, [
    S(`算出全部 ${n} 筆的平均數`, `總和是 ${total}。${total} ÷ ${n} = ${all}。`, I(all), '每一筆都加起來，再除以全部的筆數。', `全部 ${n} 筆的平均數是多少？`),
    S(`算出其他 ${nb} 筆的平均數`, `${total} − ${ext} = ${part}。${part} ÷ ${nb} = ${rest}。`, I(rest), '總和先減掉離很遠的那一筆，再除以剩下的筆數。', `不算 ${ext}，其他 ${nb} 筆的平均數是多少？`),
    S('兩個平均數相減', `${all} − ${rest} = ${all - rest}。`, I(all - rest, c.unit))],
  R(1, '不算那一筆以後，除數為什麼要跟著改？', ['筆數少了一筆', '除數要和最大的那一筆一樣', '原來的除數除不盡'], `平均數 = 總和 ÷ 筆數。不算 ${ext} 以後只剩 ${nb} 筆，所以除以 ${nb}。`),
  ['先算全部的平均數。', '再算不含那一筆的平均數。總和和筆數都要改。', '兩個平均數相減。'],
  drop([E('rest', '寫成其他幾筆的平均數', rest, '這是不算那一筆時的平均數。題目問的是兩個平均數相差多少。', 1),
    E('all', '寫成全部的平均數', all, '這是全部的平均數。還要算出不含那一筆的平均數，再相減。', 0),
    E('same_count', '去掉一筆後還是除以原來的筆數', part % n ? null : all - part / n, '不算那一筆以後，筆數也少了一筆。除數要跟著改。', 1),
    E('far', '用離很遠的那一筆去減', ext - all, '這是離很遠的那一筆和平均數的差。題目問的是兩個平均數的差。', 2)])) }
})
const p1 = ['眾數', '平均數', '中位數', '三個都可以']
B('s2.b1', 2, 1, false, item('班上投票選班服的顏色：藍色 12 票、白色 9 票、黑色 7 票、綠色 2 票。要用一個「代表的數」說明全班的選擇，可以用哪一個？', [
  S('算出一共有幾票', '12 + 9 + 7 + 2 = 30 票。資料是 30 個顏色，不是 30 個數量。', I(30, '票'), '把四種顏色的票數加起來。', '全班一共投了幾票？'),
  S('選出可以用在顏色上的', '顏色不能相加，也不能由小到大排，所以算不出平均數和中位數。出現最多次的是藍色，眾數是藍色。', C(p1, 0))],
R(1, '顏色為什麼不能算平均數？', ['顏色不是數量，不能相加', '顏色的種類太少，只有四種', '全部的票數加起來不是奇數'], '平均數要先算總和。藍色、白色這些顏色是類別，不是數量，沒有辦法相加。'),
['每一票的內容是一個顏色。', '想一想：顏色能不能相加？能不能排大小？'],
[E('mean', '選平均數', 1, '顏色不是數量，不能相加，算不出平均數。', 1),
  E('median', '選中位數', 2, '顏色沒有大小，不能由小到大排，找不出正中間。', 1),
  E('all', '選三個都可以', 3, '顏色不能相加，也不能排大小。有兩個代表的數算不出來。', 1)]))
const p2 = ['一組資料裡，可能有一半以上的資料都比平均數小', '偶數筆時，中位數可能不是資料裡出現過的數', '眾數就是資料裡最大的那個數', '把最大的一筆改得更大，中位數會跟著變大', '平均數乘以筆數，會等於總和']
B('s2.b2', 2, 2, false, item('下面哪些說法是對的？選出全部。', [
  S('用例子檢查第一個說法', '資料 1、1、1、1、16 的平均數是 20 ÷ 5 = 4。比 4 小的有 4 筆，超過一半。', I(4), '先算出平均數，再數有幾筆比它小。', '資料 1、1、1、1、16 裡，比平均數小的有幾筆？'),
  S('一個一個判斷', '第一、二、五個說法是對的。眾數是出現最多次的數，不是最大的數。最大的一筆變大，正中間那一筆不會變。', M(p2, [0, 1, 4]))],
R(0, '哪一組資料可以說明「可能有一半以上的資料比平均數小」？', ['1、1、1、1、16', '2、4、6、8、10', '5、5、5、5、5'], '1、1、1、1、16 的平均數是 4，有 4 筆比 4 小。一筆很大的值把平均數拉高了。'),
['每個說法都找一組小資料來試。', '注意「眾數」看的是次數，「中位數」看的是位置。'],
[E('max_shift', '以為最大值會改變中位數', [0, 3, 4], '最大的一筆改得更大，排好以後正中間還是原來那一筆。另外，還有一個對的說法沒有選到。', 1),
  E('mode_max', '把眾數當成最大的數', [1, 2, 4], '眾數是出現次數最多的數，不看大小。另外，還有一個對的說法沒有選到。', 1),
  E('half', '以為比平均數小的不會超過一半', [1, 3, 4], '用 1、1、1、1、16 試試看：平均數會被很大的那一筆拉高。另外，最大的一筆變大不會改變中位數。', 0)]))
const p3 = ['多數套房不到 9000 元，平均數被一間拉高了', '廣告算錯了，平均數不是 12000 元', '一般的套房月租大約就是 12000 元', '要看最貴的那一間，才知道一般的月租']
B('s2.b3', 2, 2, true, item('租屋廣告寫：「這條街 5 間套房的平均月租是 12000 元。」五間的月租是 7000、7000、8000、8000、30000 元。小美想租一般的套房。哪一個說法最合理？', [
  S('檢查廣告的平均數', '總和是 60000 元。60000 ÷ 5 = 12000 元，廣告沒有算錯。', I(12000, '元'), '五間的月租加起來，再除以間數。', '五間套房月租的平均數是多少？'),
  S('找出中位數，和平均數比一比', '排好以後第 3 間是 8000 元。五間裡有四間不到 9000 元，只有一間是 30000 元。', C(p3, 0))],
R(1, '廣告說的平均數有什麼問題？', ['它被一間很貴的套房拉高了', '它的總和少算了一間套房', '它應該除以 4，不是除以 5'], '平均數沒有算錯。但是 30000 元那一間離其他四間很遠，把平均數拉到 12000 元，比四間套房都貴很多。'),
['先自己算一次平均數。', '再看五間裡面，有幾間接近這個平均數。'],
[E('wrong_sum', '以為廣告算錯', 1, '自己加一次：五間的總和除以間數，和廣告寫的一樣。', 0),
  E('trust_mean', '把平均數當成一般的月租', 2, '五間裡面沒有任何一間接近這個平均數。有四間都便宜很多。', 1),
  E('max', '看最貴的那一間', 3, '最貴的那一間離其他四間很遠，不能代表一般的套房。', 1)]))
B('s2.b4', 2, 3, false, item('資料：5、7、8、10、15。再加進一個整數以後，6 筆資料的中位數還是 8。加進去的整數是多少？', [
  S('算出正中間兩筆的和要是多少', '6 筆時，中位數是正中間兩筆的平均。平均要是 8，兩筆的和要是 16。', I(16), '偶數筆的中位數是正中間兩筆的平均。平均乘以二就是兩筆的和。', '6 筆時，正中間兩筆的和要是多少？'),
  S('找出加進去的數', '原來的 8 是正中間兩筆之一，另一筆要是 16 − 8 = 8。加進 8 以後是 5、7、8、8、10、15，正中間兩筆都是 8。', I(8))],
R(0, '正中間兩筆的和為什麼要是 16？', ['兩筆的平均要等於 8', '六筆的總和要等於 16', '最大的兩筆相加是 16'], '6 筆是偶數，中位數 = 正中間兩筆的和 ÷ 2。中位數要是 8，所以和要是 8 × 2 = 16。'),
['加進一筆以後是偶數筆。', '正中間有兩筆。它們的平均要和原來的中位數一樣。', '試著把加進去的數排進去，看正中間是哪兩筆。'],
[E('next', '加進比中位數大一點的數', 9, '排進去以後，正中間兩筆不一樣大，平均會比原來的中位數大。', 1),
  E('before', '加進比中位數小一點的數', 7, '排進去以後，正中間兩筆不一樣大，平均會比原來的中位數小。', 1),
  E('sum', '寫成兩筆的和', 16, '這是正中間兩筆的和。題目問的是加進去的那個數。', 0)]))

// Mix set 1: one frequency table, four questions (people, total, mean, median).
X(1, rng => {
  const { c, v, f, n, s, mean, mode } = meanTable(rng), rows = rowText(c, v, f), fig = ftable(c, v, f), all = expand(v, f), h = n / 2, x = all[h - 1], y = all[h], med = half(x + y)
  let run = 0
  const cum = f.map(k => run += k)
  const people = item(`第 1 步。${c.lead}結果是：${rows}。一共有幾個人？寫整數。`, [
    S('把前兩列的人數相加', `${f[0]} + ${f[1]} = ${f[0] + f[1]}。`, I(f[0] + f[1]), '把表上前兩列的人數加起來。', '前兩列一共有幾人？'),
    S('再加上後兩列的人數', `${f[0] + f[1]} + ${f[2]} + ${f[3]} = ${n}。`, I(n, '人'))],
  R(1, '總人數為什麼是把右欄的人數加起來？', ['每個人只會算在其中一列', '左欄的數加起來就是人數', '人數最多的那一列代表全班'], '每個人只有一個結果，所以只會被算進其中一列。把每一列的人數加起來，就是全部的人。'),
  ['人數寫在右欄。', '四列的人數都要加。'],
  [E('values', '把左欄的數加起來', sum(v), '這是左欄四個數的和。人數寫在右欄。', 0),
    E('rows', '寫成列數', 4, '這是表的列數。每一列有好幾個人，要把人數加起來。', 0),
    E('top', '只寫最多的那一列', Math.max(...f), '這只是人數最多的那一列。四列都要加。', 1)], fig)
  const total = item(`第 2 步。${rows}。全部的人${c.all}？寫整數。`, [
    S('先算前兩列', `${v[0]} × ${f[0]} + ${v[1]} × ${f[1]} = ${v[0] * f[0] + v[1] * f[1]}。`, I(v[0] * f[0] + v[1] * f[1]), '每一列都是左欄的數乘以人數。', `前兩列的人${c.all}？`),
    S('加上後兩列', `${v[0] * f[0] + v[1] * f[1]} + ${v[2]} × ${f[2]} + ${v[3]} × ${f[3]} = ${s}。`, I(s))],
  R(0, `「${c.verb} ${v[1]} ${c.unit}的有 ${f[1]} 人」這一列，要怎麼算？`, ['左欄的數乘以右欄的人數', '左欄的數加上右欄的人數', '右欄的人數除以左欄的數'], `${f[1]} 個人都是 ${v[1]} ${c.unit}，合起來是 ${v[1]} × ${f[1]} = ${v[1] * f[1]} ${c.unit}。`),
  ['每一列要算「左欄的數 × 人數」。', '四列都算完再加起來。'],
  [E('values', '沒有乘以人數', sum(v), '這是左欄四個數的和。每個數要先乘以它的人數。', 0),
    E('people', '寫成總人數', n, '這是總人數。題目問的是全部的人合起來的總數。', 0)], fig)
  const average = item(`第 3 步。一共 ${n} 人，${c.total(s)}。平均每人${c.each}？可以寫小數，不用寫單位。`, [
    S('決定除數', `平均數 = 總數 ÷ 總人數。除數是總人數 ${n}。`, I(n), '平均分給每一個人，所以除數是人數。', '算平均數時，要除以多少？'),
    S('總數除以總人數', `${s} ÷ ${n} = ${mean}。`, N(mean, c.unit))],
  R(1, '平均數為什麼可以不是整數？', ['它是除出來的，不必是資料裡的數', '表上的人數有算錯的地方', '總數忘了先四捨五入'], '平均數是把總數平分給每個人的結果。除出來是多少就是多少，不必等於任何一個人的紀錄。'),
  ['平均數 = 總數 ÷ 總人數。', '除不盡時寫成小數。'],
  drop([E('rows', '除以列數', s % 4 ? null : s / 4, '除數要用總人數，不是表的列數。', 0),
    E('plain', '左欄四個數直接平均', half(2 * v[0] + 3), '這是左欄四個數直接平均。每個數出現的次數不同，要用總數除以總人數。', 1),
    E('total', '寫成總數', s, '這是總數。還要除以總人數。', 1)]), fig)
  const median = item(`第 4 步。${rows}，一共 ${n} 人。${c.what}的中位數是多少？可以寫小數，不用寫單位。`, [
    S('算出正中間在第幾筆', `${n} 是偶數。${n} ÷ 2 = ${h}，正中間是第 ${h} 筆和第 ${h + 1} 筆。`, I(h), '偶數筆時，前面那一筆的位置是筆數的一半。', '正中間的兩筆裡，前面那一筆是第幾筆？'),
    S('從第一列往下累加人數，找到那兩筆', `累加人數：${v.map((k, i) => `${k} ${c.unit}排到第 ${cum[i]} 筆`).join('，')}。第 ${h} 筆是 ${x}，第 ${h + 1} 筆是 ${y}。(${x} + ${y}) ÷ 2 = ${med}。`, N(med, c.unit))],
  R(1, '正中間的兩筆如果落在不同列，要怎麼做？', ['把兩列的數相加再除以 2', '取人數比較多的那一列', '取比較上面的那一列'], '偶數筆的中位數是正中間兩筆的平均。兩筆不一樣大時，就把它們相加再除以 2。'),
  ['表的左欄已經由小到大排好。', '把人數一列一列往下累加，看正中間的兩筆落在哪一列。'],
  drop([E('mean', '寫成平均數', mean, '這是平均數。中位數要照人數累加，找正中間的兩筆。', 1),
    E('mode', '寫成眾數', mode, '這是人數最多的那個數，是眾數。中位數要照人數累加去找。', 1),
    E('middle_rows', '取表中間兩列的平均', half(2 * v[0] + 3), '表的中間兩列不代表排在正中間的人。要照人數往下累加。', 1),
    E('position', '寫成第幾筆', h, '這是位置。題目問的是那兩筆的平均。', 0)]), fig)
  return { params: { c: c.key, v, f }, context: `${c.lead}結果整理成次數表。`, items: [[1, people], [1, total], [1, average], [1, median]] }
})
// Mix set 2: seven records, then an eighth one that moves the mean to a target.
X(2, rng => {
  const k = kindOf(rng, ['read', 'rope', 'height'])
  const a = draw(rng, k, 7, a => { const s = asc(a), ms = modesOf(a); return ms.length === 1 && a[3] !== s[3] && ms[0] !== s[6] && s[2] < s[3] && s[3] < s[4] && tally(a).length < 7 && sum(a) !== 7 * s[3] })
  const s = asc(a), mode = modesOf(a)[0], times = a.filter(x => x === mode).length, med = s[3], total = sum(a), mean = total / 7
  const step = rng.pick([-2, -1, 1, 2].filter(d => mean + 8 * d >= k.lo && mean + 8 * d <= k.xmax)), goal = mean + step, x = mean + 8 * step, data = `${k.title(7)}：${list(a)}。`
  const most = item(`第 1 步。${data}這組資料的眾數是多少？不用寫單位。`, [
    S('由小到大排好，找出重複的數', `排好是 ${list(s)}。${mode} 出現 ${times} 次，是最多的。`, I(times), '排好以後，相同的數會排在一起。數一數最多的有幾個。', '出現最多次的數，出現了幾次？'),
    S('寫出那個數', `出現最多次的是 ${mode}，眾數是 ${mode}。`, I(mode, k.unit))],
  R(1, '眾數為什麼不是最大的那個數？', ['眾數是比次數，不是比大小', '最大的數已經被當成中位數了', '眾數要從排好的前半段裡找'], `眾數是出現次數最多的數。最大的 ${s[6]} 沒有出現最多次。`),
  ['先由小到大排好，相同的數會排在一起。', '找出現次數最多的那個數。'],
  drop([E('max', '寫成最大的數', s[6], '這是最大的數。眾數要看出現次數。', 1),
    E('median', '寫成中位數', med, '這是排在正中間的數，是中位數。眾數要看出現次數。', 1),
    E('times', '寫成出現的次數', times, '這是出現的次數。眾數要寫出現最多次的那個數。', 0)]))
  const middle = item(`第 2 步。${data}這組資料的中位數是多少？不用寫單位。`, [
    S('算出中位數排在第幾筆', '一共 7 筆。(7 + 1) ÷ 2 = 4，中位數是排好以後的第 4 筆。', I(4), '筆數加一，再除以二。', '由小到大排好以後，中位數是第幾筆？'),
    S('由小到大排好，取出那一筆', `排好是 ${list(s)}。第 4 筆是 ${med}。`, I(med, k.unit))],
  R(0, '7 筆資料的中位數為什麼是第 4 筆？', ['它的前面和後面各有 3 筆', '第 4 筆最接近這組資料的平均數', '第 4 筆出現的次數最多'], '第 4 筆的前面有 3 筆，後面也有 3 筆，所以它在正中間。'),
  ['先由小到大排好。', '七筆資料，正中間那一筆的前後一樣多。'],
  drop([E('unsorted', '沒有排序就取中間', a[3], '這是還沒排好時寫在中間的數。先由小到大排好。', 1),
    E('mode', '寫成眾數', mode, '這是出現最多次的數，是眾數。中位數要找排在正中間的那一筆。', 1),
    E('one_more', '多數了一筆', s[4], '多數了一筆。從最小的開始再數一次。', 1)]))
  const average = item(`第 3 步。${data}這組資料的平均數是多少？不用寫單位。`, [
    S('算出總和', `${a.join(' + ')} = ${total}。`, I(total), '七筆全部加起來。', '7 筆資料的總和是多少？'),
    S('總和除以筆數', `${total} ÷ 7 = ${mean}。`, I(mean, k.unit))],
  R(1, '平均數和中位數不一樣，可以說明什麼？', ['兩個數的算法不同，結果可以不同', '其中一個算錯了，要重算', '資料沒有先排好，所以平均數不準'], '平均數用總和去算，中位數看正中間的位置。兩個數的算法不同，結果不必相同。'),
  ['平均數 = 總和 ÷ 筆數。', '七筆都要加進去。'],
  drop([E('median', '寫成中位數', med, '這是中位數。平均數要用總和除以筆數。', 1),
    E('total', '寫成總和', total, '這是總和。還要除以筆數。', 1),
    E('six', '除以少一筆', total % 6 ? null : total / 6, '一共有七筆，除數要用七。', 1)]))
  const eighth = item(`第 4 步。前 7 筆的平均數是 ${mean}。${k.next}，8 筆的平均數才會剛好是 ${goal}？不用寫單位。`, [
    S('算出 8 筆需要的總和', `${goal} × 8 = ${goal * 8}。`, I(goal * 8), '新的平均數乘以新的筆數。', '8 筆的總和要是多少？'),
    S('算出前 7 筆的總和', `${mean} × 7 = ${total}。`, I(total), '前面的平均數乘以前面的筆數。', '前 7 筆的總和是多少？'),
    S('兩個總和相減', `${goal * 8} − ${total} = ${x}。`, I(x, k.unit))],
  R(0, '新的平均數為什麼要乘以 8，不是乘以 7？', ['加進新的一筆以後，資料變成 8 筆', '新的那一筆要算兩次才公平', '原來的 7 筆裡有一筆不算'], '總和 = 平均數 × 筆數。新的平均數是 8 筆的平均數，所以乘以 8。'),
  ['先算八筆需要的總和。', '再算前七筆已經有的總和。', '兩個總和相減，就是新的一筆。'],
  drop([E('goal', '寫成新的平均數', goal, '新的一筆不會剛好等於新的平均數。要用兩個總和相減。', 0),
    E('total', '寫成八筆的總和', goal * 8, '這是八筆的總和。還要減掉前七筆的總和。', 0),
    E('seven', '新的平均數乘以七', Math.abs(goal * 7 - total), '新的平均數是八筆的平均數，要乘以八。', 0)]))
  return { params: { k: k.key, a, step }, context: `${data}`, items: [[1, most], [1, middle], [1, average], [1, eighth]] }
})
// Mix set 3: five records with one far value (both skills).
const BEST = ['中位數', '全部 5 筆的平均數', '最大值', '最小值']
X(3, rng => {
  const o = rng.pick(OUT)
  const { a, ext } = outlier(rng, o, 4, (a, base, ext) => { const m = (sum(base) + ext) / 5, r = sum(base) / 4, md = asc(a)[2]; return sum(base) % 4 === 0 && Math.abs(md - r) < Math.abs(m - r) && md !== r && !a.includes(m) })
  const s = asc(a), total = sum(a), mean = total / 5, med = s[2], part = total - ext, rest = part / 4, data = `${o.title}：${list(a)}。`
  const first = item(`第 1 步。${data}這組資料的平均數是多少？不用寫單位。`, [
    S('算出總和', `${a.join(' + ')} = ${total}。`, I(total), '五筆全部加起來。', '5 筆資料的總和是多少？'),
    S('總和除以筆數', `${total} ÷ 5 = ${mean}。`, I(mean, o.unit))],
  R(1, '平均數為什麼沒有出現在資料裡？', ['它是把總和平分以後的結果', '資料裡有一筆登記錯了', '平均數要取最接近的那一筆'], '平均數是總和除以筆數，是「平分」以後的結果，不必等於任何一筆資料。'),
  ['平均數 = 總和 ÷ 筆數。', '離很遠的那一筆也要加進去。'],
  drop([E('median', '寫成中位數', med, '這是中位數。平均數要用總和除以筆數。', 1),
    E('four', '沒有算離很遠的那一筆', rest, '離很遠的那一筆也是資料，要加進總和，筆數也要算它。', 0),
    E('total', '寫成總和', total, '這是總和。還要除以筆數。', 1)]))
  const second = item(`第 2 步。${data}這組資料的中位數是多少？不用寫單位。`, [
    S('算出中位數排在第幾筆', '一共 5 筆。(5 + 1) ÷ 2 = 3，中位數是排好以後的第 3 筆。', I(3), '筆數加一，再除以二。', '由小到大排好以後，中位數是第幾筆？'),
    S('由小到大排好，取出那一筆', `排好是 ${list(s)}。第 3 筆是 ${med}。`, I(med, o.unit))],
  R(1, '這組資料有一筆離得很遠。找中位數時要怎麼處理它？', ['照樣排進去，它排在最旁邊', '先把它拿掉，再找正中間', '把它換成平均數，再重新排'], `每一筆都要排進去。${ext} 排好以後在最${o.high ? '後' : '前'}面，正中間還是第 3 筆。`),
  ['先由小到大排好。', '五筆資料的正中間是第三筆。'],
  drop([E('unsorted', '沒有排序就取中間', a[2], '這是還沒排好時寫在中間的數。先由小到大排好。', 1),
    E('mean', '寫成平均數', mean, '這是平均數。中位數要排好再找正中間。', 1),
    E('one_off', '數錯一筆', o.high ? s[3] : s[1], '數錯了一筆。從最小的開始再數一次。', 1)]))
  const third = item(`第 3 步。${data}全部 5 筆的平均數是 ${mean}。不算 ${ext} 這一筆，其他 4 筆的平均數是多少？不用寫單位。`, [
    S('算出其他 4 筆的總和', `全部的總和是 ${mean} × 5 = ${total}。${total} − ${ext} = ${part}。`, I(part), '先用平均數乘以筆數算出全部的總和，再減掉不算的那一筆。', '其他 4 筆的總和是多少？'),
    S('除以剩下的筆數', `${part} ÷ 4 = ${rest}。`, I(rest, o.unit))],
  R(1, '去掉一筆以後，為什麼除以 4？', ['剩下來要平分的只有 4 筆', '5 筆裡面有 4 筆比平均數小', '除以 4 的結果才會是整數'], '平均數 = 總和 ÷ 筆數。去掉一筆以後，總和和筆數都變了，筆數是 4。'),
  ['先算其他四筆的總和。', '除數是剩下的筆數。'],
  drop([E('five', '還是除以五', part % 5 ? null : part / 5, '去掉一筆以後只剩四筆。除數要跟著改。', 1),
    E('all', '寫成全部的平均數', mean, '這是全部五筆的平均數。題目問的是不算那一筆時的平均數。', 0),
    E('part', '寫成其他四筆的總和', part, '這是其他四筆的總和。還要除以筆數。', 1)]))
  const gap = Math.abs(mean - rest), near = Math.abs(med - rest)
  const fourth = item(`第 4 步。${data}全部 5 筆的平均數是 ${mean}，中位數是 ${med}。不算 ${ext} 時，其他 4 筆的平均數是 ${rest}。要用一個數說明「${o.goal}」，用哪一個最合適？`, [
    S('算出全部的平均數離其他 4 筆的平均多遠', `${mean} 和 ${rest} 相差 ${gap}。`, I(gap), '兩個平均數，用大的減小的。', `全部 5 筆的平均數和 ${rest} 相差多少？`),
    S('再看中位數離多遠，選比較近的', `中位數 ${med} 和 ${rest} 只相差 ${near}，比 ${gap} 小很多。中位數比較接近大部分的資料。`, C(BEST, 0))],
  R(1, '中位數為什麼比較適合？', ['它和其他四筆的平均比較接近', '它是五筆裡面最大的數', '它是用全部五筆的總和算出來的'], `${ext} 把平均數拉到 ${mean}，離其他四筆很遠。中位數 ${med} 沒有被拉走，和其他四筆的平均 ${rest} 接近。`),
  ['看哪一個數離「其他四筆的平均」比較近。', '有極端值時，選不會被它拉走的數。'],
  [E('mean', '選全部的平均數', 1, '這個數被離很遠的那一筆拉走了，和其他四筆的平均差很多。', 0),
    E('max', '選最大值', 2, o.high ? '最大值就是離很遠的那一筆，不能代表大部分的資料。' : '最大值只是其中最大的一筆，不能代表大部分的資料。', 1),
    E('min', '選最小值', 3, o.high ? '最小值只是其中最小的一筆，不能代表大部分的資料。' : '最小值就是離很遠的那一筆，不能代表大部分的資料。', 1)])
  return { params: { o: o.key, a }, context: data, items: [[1, first], [1, second], [2, third], [2, fourth]] }
})
export const unit = U
