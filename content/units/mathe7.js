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
init('mathe7', 7, '數線、絕對值與兩點距離', '在含負數的數線上讀數、比大小，並用絕對值表示一個點到 0 的距離和兩點之間的距離。', ['數線與比大小', '絕對值與兩點距離'], ['N-7-5'], [
  { up: '要比較負的分數，或要從生活資料排出順序。', down: '先做在數線上讀出一個點的題目。' },
  { up: '要從距離反推位置，或要找兩點的正中間。', down: '先做求兩個絕對值的和或差的題目。' }])

K('數線上的正數和負數', ['數線上，0 的右邊是正數，0 的左邊是負數。', '從 0 往左數 3 格的點是 −3，往右數 3 格的點是 3。', '小數和分數也在數線上，例如 −2.5 在 −3 和 −2 的正中間。'],
  ['從 0 往左數 4 格，到達的點表示哪一個數？', '0 的左邊是負數。往左數 4 格，到達的點是 −4。',
    '−4', ['4', '往左走是負的方向。4 在 0 的右邊。'], ['−3', '要數滿 4 格。−3 只離 0 有 3 格。'], ['0', '0 是出發的地方，不是到達的點。']],
  { figure: { type: 'number_line', data: [-4, -2.5, 0, 3], alt: '一條數線，標出四個點。兩個點在零的左邊，一個點在零，一個點在零的右邊。' } })
K('在數線上比大小', ['數線上，越右邊的數越大，越左邊的數越小。', '所以正數比 0 大，負數比 0 小，正數比所有的負數都大。', '兩個負數比大小：離 0 比較遠的在左邊，所以比較小。例如 −5 比 −2 小。', '負的分數先通分，再比。'],
  ['−0.8 和 −0.3，哪一個比較大？', '−0.8 離 0 比較遠，在 −0.3 的左邊。右邊的 −0.3 比較大。',
    '−0.3', ['−0.8', '−0.8 在 −0.3 的左邊。越左邊的數越小。'], ['一樣大', '兩個數在數線上的位置不同，不會一樣大。'], ['不能比', '任何兩個數都可以在數線上比位置。']],
  { steps: ['比較 −2/3 和 −3/4：通分成 −8/12 和 −9/12。', '−9/12 離 0 比較遠，在左邊。', '所以 −3/4 比 −2/3 小。'] })
K('絕對值', ['一個數的絕對值，是數線上這個數的點到 0 的距離。', '記號是兩條直線：|−3| = 3，|3| = 3，|0| = 0。', '距離不會是負的，所以絕對值是正數或 0。', '互為相反數的兩個數，絕對值相同。'],
  ['|−2.5| 是多少？', '−2.5 的點到 0 的距離是 2.5 個單位，所以 |−2.5| = 2.5。',
    '2.5', ['−2.5', '絕對值是距離，不會是負數。'], ['0', '只有 0 的絕對值是 0。−2.5 的點不在 0 上。'], ['5', '不用把兩個方向的距離加起來。只算這個點到 0 的距離。']])
K('數線上兩點的距離', ['數線上 a、b 兩點的距離是 |a − b|。', '也可以用右邊的數減左邊的數，結果相同。', '例如 −2 和 5 的距離：|(−2) − 5| = |−7| = 7，或 5 − (−2) = 7。', '順序交換不影響：|5 − (−2)| 也是 7。'],
  ['數線上 −4 和 3 兩點的距離是多少？', '3 − (−4) = 3 + 4 = 7。兩個點在 0 的兩邊，距離是兩段相加。',
    '7', ['1', '兩個點在 0 的兩邊。−4 到 0 有 4 格，0 到 3 有 3 格，要相加。'], ['−7', '距離不會是負數，要取絕對值。'], ['12', '距離是用減的，不是把兩個數相乘。']],
  { steps: ['求 −6 和 −1.5 的距離。', '右邊的數是 −1.5，左邊的數是 −6。', '(−1.5) − (−6) = (−1.5) + 6 = 4.5。'] })
K('從一個點出發', ['從一個點往右走，數變大，用加的。往左走，數變小，用減的。', '和一個點距離相同的點有兩個：左邊一個，右邊一個。', '例如和 −1 距離 3 的點：往右是 2，往左是 −4。', '兩個點的正中間，到兩個點的距離一樣。'],
  ['從 −1 出發，往左走 3 個單位，會到哪一個數？', '往左走用減的：(−1) − 3 = −4。',
    '−4', ['2', '這是往右走的結果。往左走要用減的。'], ['−3', '要從 −1 出發，不是從 0 出發。'], ['4', '往左走以後，位置在 0 的左邊，是負數。']],
  { figure: { type: 'number_line', data: [[-4, '左'], [-1, '起點'], [2, '右']], alt: '一條數線，標出起點和它左右兩邊距離相同的兩個點。' } })

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)
// Signed number in running text, and as an operand (negative numbers get brackets).
const num = v => v < 0 ? `−${-v}` : String(v)
const par = v => v < 0 ? `(−${-v})` : String(v)
const DN = (v, unit) => ({ type: 'decimal', value: v, allow_negative: true, ...(unit && { unit }) })
const IN = (v, unit) => ({ type: 'int', value: v, allow_negative: true, ...(unit && { unit }) })
const FM = v => ({ type: 'fraction', value: v, form: 'any', mixed: true })
const EN = (...a) => ({ ...E(...a), neg: true })
const SUFD = '寫小數或整數。答案是負數時，前面寫 -。'
const SUFI = '寫整數。答案是負數時，前面寫 -。'
const NAMES = ['小安', '小美', '小明']
// Picks n different members of a list.
const sample = (rng, list, n) => rng.shuffle([...list]).slice(0, n)
// Index orders of a value list: ascending, descending, by distance from 0, and ascending with the negative numbers reversed.
const asc = v => v.map((_, i) => i).sort((x, y) => v[x] - v[y])
const orderErrors = (v, at) => {
  const up = asc(v), neg = up.filter(i => v[i] < 0), rest = up.filter(i => v[i] >= 0)
  return [E('descending', '排成由大到小', [...up].reverse(), '這是由大到小。題目要的是相反的方向。', at),
    E('by_distance', '用絕對值排', v.map((_, i) => i).sort((x, y) => Math.abs(v[x]) - Math.abs(v[y]) || v[x] - v[y]), '這是照「離 0 多遠」排的。負數都在 0 的左邊，要排在正數的前面。', at),
    E('negatives_reversed', '負數的順序反了', [...neg].reverse().concat(rest), '負數的順序反了。兩個負數，離 0 比較遠的比較小。', at)]
}
const LINE_ALT = '一條數線，每一格是一個單位，每一條刻度線下面都標了數字。'

T('s1.d1', 1, 1, false, rng => {
  const [a, b] = sample(rng, range(-8, -1), 2).sort((x, y) => x - y), c = rng.int(1, 10 + a), ask = rng.int(0, 1), v = [a, b][ask], other = [b, a][ask], name = 'AB'[ask]
  return { params: { a, b, c, ask }, ...item(`看數線。${name} 點表示的數是多少？${SUFI}`, [
    S(`數 ${name} 點離 0 幾格`, `從 0 往左數到 ${name} 點，一共 ${-v} 格。`, I(-v), '從零開始，一格一格往左數到這個點。', `從 0 數到 ${name} 點，一共幾格？`),
    S('看方向，決定正負', `${name} 點在 0 的左邊，是負數。${name} 點表示 ${num(v)}。`, IN(v))],
  R(1, `${name} 點表示的數為什麼是負數？`, ['它在 0 的左邊', '因為它離 0 的格數比 C 點多', '因為數線上有字母的點都是負數'], '數線上，0 的右邊是正數，0 的左邊是負數。正負只看在 0 的哪一邊，和離 0 多遠沒有關係。'),
  ['先找到零的位置。', '數這個點離零幾格，再看它在零的左邊還是右邊。'],
  [EN('no_sign', '沒有寫負號', -v, '這個點在零的左邊，要寫成負數。', 1),
    EN('other_point', '讀到另一個點', other, '這是另一個點。再看一次題目問的是哪一個字母。', 0),
    EN('positive_point', '讀到右邊的點', c, '這是零右邊的那個點。題目問的點在零的左邊。', 0)],
  { type: 'number_line', data: [[a, 'A'], [b, 'B'], [c, 'C']], alt: LINE_ALT + '標出 A、B、C 三個點，其中兩個在零的左邊。' }) }
})
T('s1.d2.a', 1, 2, false, rng => {
  const k = rng.int(2, 3), v = rng.shuffle([...sample(rng, range(-95, -1), k), ...sample(rng, range(0, 95), 4 - k)]), text = v.map(x => num(x / 10)), up = asc(v), low = v[up[0]]
  return { params: { v }, ...item(`把 ${text.join('、')} 四個數，由小到大排列。`, [
    S('先找最小的數', `負數比 0 和正數都小。負數裡，離 0 最遠的是 ${num(low / 10)}，它最小。`, DN(low / 10), '最小的數在數線的最左邊。先看負數，再找離零最遠的。', '四個數裡，最小的是多少？負數的前面寫 -。'),
    S('排出全部順序', `在數線上由左到右是：${up.map(i => text[i]).join('、')}。`, O(text, up))],
  R(1, '兩個負數要怎麼比大小？', ['在數線上比位置，越左邊的數越小', '負號後面的數字比較大的，數就比較大', '有小數的比較小'], '數線上越左邊的數越小。兩個負數都在 0 的左邊，離 0 比較遠的更靠左，所以比較小。'),
  ['由小到大，就是數線上由左到右。', '負數在零的左邊，正數在零的右邊。', '負數裡，離零越遠的越小。'],
  orderErrors(v, 1)) }
})
// Moves along a line; every setting has its own ranges, all in tenths: start, first move (towards positive), second move (towards negative).
const MOVES = [
  { start: [-45, -5], up: [10, 60], down: [20, 90], whole: false, text: (s, u, d) => `一台機器人在一條標了刻度的軌道上移動。軌道就是一條數線，單位是公尺，右邊是正的方向。機器人現在的位置是 ${s}。它先往右走 ${u} 公尺，再往左走 ${d} 公尺。最後的位置是多少？`, names: ['往右走以後的位置', '最後的位置'], way: ['往右', '往左'] },
  { start: [-9, -1], up: [2, 8], down: [3, 12], whole: true, text: (s, u, d) => `桌上遊戲的棋盤上有一條數線，每一格是 1。棋子現在在 ${s}。抽到的第一張卡片要它往右走 ${u} 格，第二張卡片要它往左走 ${d} 格。棋子最後停在哪一個數？`, names: ['往右走以後停的數', '最後停的數'], way: ['往右', '往左'] },
  { start: [-30, -10], up: [2, 8], down: [3, 15], whole: true, text: (s, u, d) => `潛水艇用一條直的數線記錄位置：海平面是 0，海面下是負數，每一格代表 10 公尺。潛水艇現在在 ${s}。它先上升 ${u} 格，再下降 ${d} 格。最後的位置是哪一個數？`, names: ['上升以後的位置', '最後的位置'], way: ['上升', '下降'] }]
T('s1.d2.b', 1, 2, true, rng => {
  const i = rng.int(0, 2), c = MOVES[i], k = c.whole ? 1 : 10, s = rng.int(...c.start), u = rng.int(...c.up), d = rng.int(...c.down), m = s + u, f = m - d
  // A stop exactly on 0 is moved one step further so that the answer is never 0.
  const d2 = f === 0 ? d + 1 : d, f2 = m - d2
  return { params: { i, s, u, d: d2 }, ...item(`${c.text(num(s / k), u / k, d2 / k)}${c.whole ? SUFI : SUFD}`, [
    S(`${c.way[0]}：數變大，用加的`, `${par(s / k)} + ${u / k} = ${num(m / k)}。`, DN(m / k), '往正的方向走，數變大，用加法。', `${c.names[0]}是多少？負數的前面寫 -。`),
    S(`${c.way[1]}：數變小，用減的`, `${par(m / k)} − ${d2 / k} = ${num(f2 / k)}。`, DN(f2 / k))],
  R(1, `${c.way[1]}為什麼用減的？`, ['往負的方向走，數會變小', '因為後走的那一段都要用減的', '因為起點是負數'], '數線上往右（或往上）是變大的方向，用加的。往左（或往下）是變小的方向，用減的。和起點是正是負沒有關係。'),
  ['把位置想成數線上的點。', '往正的方向走用加的，往負的方向走用減的。', '照順序一步一步算。'],
  [EN('second_added', '第二段用了加法', (m + d2) / k, '第二段是往負的方向走，要用減的。', 1),
    EN('first_subtracted', '第一段用了減法', (s - u - d2) / k, '第一段是往正的方向走，要用加的。', 0),
    EN('first_only', '只走了第一段', m / k, '這是走完第一段的位置。後面還有一段。', 1),
    EN('wrong_sign', '正負號錯', -f2 / k, '正負號反了。看最後的位置在零的哪一邊。', 1)]) }
})
T('s1.d2.c', 1, 2, false, rng => {
  const lo = rng.pick(range(-95, -5).filter(v => v % 10)), hi = rng.pick(range(lo + 15, lo + 90).filter(v => v % 10 && Math.floor(v / 10) > Math.ceil(lo / 10))), first = Math.ceil(lo / 10), last = Math.floor(hi / 10), count = last - first + 1
  return { params: { lo, hi }, ...item(`比 ${num(lo / 10)} 大、而且比 ${num(hi / 10)} 小的整數，一共有幾個？`, [
    S('找出最小的那個整數', `在數線上，${num(lo / 10)} 的右邊第一個整數是 ${num(first)}。`, IN(first), '在數線上找這個數右邊最近的整數。負數往右，絕對值會變小。', `比 ${num(lo / 10)} 大的整數裡，最小的是多少？負數的前面寫 -。`),
    S('找出最大的那個整數', `在數線上，${num(hi / 10)} 的左邊第一個整數是 ${num(last)}。`, IN(last), '在數線上找這個數左邊最近的整數。', `比 ${num(hi / 10)} 小的整數裡，最大的是多少？負數的前面寫 -。`),
    S('從最小數到最大', `從 ${num(first)} 數到 ${num(last)}：${par(last)} − ${par(first)} + 1 = ${count}。一共 ${count} 個。`, I(count, '個'))],
  R(0, `比 ${num(lo / 10)} 大的最小整數，為什麼不是 ${num(first - 1)}？`, [`${num(first - 1)} 在 ${num(lo / 10)} 的左邊`, '因為小數要用四捨五入的方法變成整數', '因為題目要找的是絕對值最小的整數'], `${num(first - 1)} 在 ${num(lo / 10)} 的左邊，比它小，不符合「比它大」。往右邊找到的第一個整數才是 ${num(first)}。`),
  ['在數線上標出這兩個數，要找的整數在它們中間。', '先找中間最左邊的整數，再找最右邊的整數。', '從第一個整數數到最後一個，頭和尾都要算。'],
  [E('ends_missed', '少算一個', count - 1, '兩個整數相減以後還要加一，頭和尾都要算。', 2),
    E('one_more', '多算一個', count + 1, '多算了一個。題目的兩個數本身不是整數，它們左右兩邊最近的整數要找對。', 0),
    E('two_more', '多算兩個', count + 2, '多算了。只能算在兩個數中間的整數，外面的不算。', 0)]) }
})
// Triples of different negative fractions whose common denominator stays small.
const PARTS = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [4, 5], [1, 6], [5, 6], [3, 8], [5, 8], [7, 8], [3, 10], [7, 10], [5, 12], [7, 12]]
const TRIPLES = PARTS.flatMap((p, i) => PARTS.slice(i + 1).flatMap((q, j) => PARTS.slice(i + j + 2).map(r => [p, q, r])))
  .filter(t => { const L = t.reduce((m, f) => lcm(m, f[1]), 1); return L <= 40 && new Set(t.map(f => f[1])).size >= 2 })
T('s1.d3.a', 1, 3, false, rng => {
  const t = rng.shuffle([...rng.pick(TRIPLES)]), L = t.reduce((m, f) => lcm(m, f[1]), 1), tops = t.map(f => -f[0] * L / f[1]), text = t.map(f => `−${f[0]}/${f[1]}`), up = asc(tops), low = tops[up[0]]
  // Wrong order from comparing only the numerators, then only the denominators.
  const byTop = t.map((_, i) => i).sort((x, y) => t[y][0] - t[x][0] || tops[x] - tops[y]), dens = [...new Set(t.map(f => f[1]))].sort((x, y) => x - y).join('、')
  return { params: { t }, ...item(`把 ${text.join('、')} 三個數，由小到大排列。`, [
    S('找出公分母', `${dens} 的最小公倍數是 ${L}。`, I(L), '找分母的最小公倍數。', `分母 ${dens} 的最小公倍數是多少？`),
    S('通分，找出最小的分子', `${text.map((x, i) => `${x} = ${par(tops[i])}/${L}`).join('，')}。分子裡最小的是 ${num(low)}。`, IN(low), '分母變成幾倍，分子也乘以幾倍，負號不變。負的分子裡，絕對值最大的最小。', '通分以後，三個分子（帶著負號）裡最小的是多少？'),
    S('照分子由小到大排', `分子由小到大是 ${up.map(i => num(tops[i])).join('、')}，所以順序是 ${up.map(i => text[i]).join('、')}。`, O(text, up))],
  R(0, '比較分數的大小，為什麼要先通分？', ['分母相同，才能直接用分子比大小', '因為通分以後負號會消失', '因為分母大的分數比較大'], '分母不同時，每一份的大小不一樣，不能直接比分子。通分以後每一份一樣大，分子的大小就是分數的大小。負號不會因為通分而改變。'),
  ['三個數都是負數。先通分。', '通分以後比分子。分子都是負的，絕對值大的比較小。', '由小到大，就是數線上由左到右。'],
  [E('descending', '負數的順序反了', [...up].reverse(), '順序反了。三個數都是負數，離 0 最遠的最小，要排在最前面。', 2),
    E('by_numerator', '只比分子', byTop, '分母不同，不能只看原來的分子。要先通分再比。', 1)]) }
})
// Records to rank; each setting has its own labels and ranges (all in tenths).
const RANKS = [
  { labels: ['甲地', '乙地', '丙地', '丁地'], neg: [-120, -5], pos: [0, 80], k: [2, 3], unit: ' ℃', lead: '四個地方今天清晨的氣溫', ask: '把四個地方由氣溫最低排到最高。', low: '最低的氣溫是幾 ℃？負數的前面寫 -。', suffix: '℃' },
  { labels: ['第一台', '第二台', '第三台', '第四台'], neg: [-250, -120], pos: [0, 0], k: [4, 4], unit: ' ℃', lead: '超市四台冷凍櫃現在的溫度', ask: '把四台冷凍櫃由溫度最低排到最高。', low: '最低的溫度是幾 ℃？負數的前面寫 -。', suffix: '℃' },
  { labels: ['東邊的井', '西邊的井', '南邊的井', '北邊的井'], neg: [-90, -10], pos: [0, 0], k: [4, 4], unit: '', lead: '四口井的水面高度。地面記成 0，比地面低記成負數，單位是公尺', ask: '把四口井由水面最低排到最高。', low: '最低的水面記成多少？負數的前面寫 -。', suffix: '' }]
T('s1.d3.b', 1, 3, true, rng => {
  const i = rng.int(0, 2), c = RANKS[i], k = rng.int(...c.k), v = rng.shuffle([...sample(rng, range(...c.neg), k), ...sample(rng, range(...c.pos), 4 - k)]), text = v.map((x, j) => `${c.labels[j]} ${num(x / 10)}${c.unit}`), up = asc(v), low = v[up[0]]
  return { params: { i, v }, ...item(`${c.lead}：${text.join('、')}。${c.ask}`, [
    S('先找最低的', `負數裡，離 0 最遠的是 ${num(low / 10)}，它最低。`, DN(low / 10, c.suffix), '最低的數在數線的最左邊。負數裡，離零越遠的越低。', c.low),
    S('排出全部順序', `數由小到大是 ${up.map(j => num(v[j] / 10)).join('、')}，所以順序是${up.map(j => c.labels[j]).join('、')}。`, O(text, up))],
  R(0, '負數裡，為什麼離 0 最遠的最低？', ['它在數線的最左邊', '因為負數的數字越大，表示的量就越多', '因為零下的數要先加上負號，才可以比較'], '數線上越左邊的數越小。負數都在 0 的左邊，離 0 越遠就越靠左，所以越小、越低。'),
  ['最低到最高，就是數由小到大。', '負數比零和正數都小。', '負數裡，離零越遠的越小。'],
  orderErrors(v, 1)) }
})

const b1 = ['數線上，右邊的數比左邊的數大', '負數的數字越大，這個數就越大', '0 比所有的負數都小', '−5 在 −3 的右邊']
B('s1.b1', 1, 1, false, item('下面哪一個說法是對的？', [
  S('比較 −5 和 −3 的位置', '−5 離 0 有 5 格，−3 離 0 有 3 格，都在 0 的左邊。−5 比較遠，所以在比較左邊。', IN(-5), undefined, '−5 和 −3，在數線上比較左邊的是哪一個？負數的前面寫 -。'),
  S('選出正確的說法', '數線上右邊的數比左邊的數大。−5 在 −3 的左邊，所以 −5 比較小。0 在所有負數的右邊，所以 0 比負數大。', C(b1, 0))],
R(1, '「負數的數字越大，這個數就越大」錯在哪裡？', ['負數的數字越大，離 0 越遠，反而越小', '因為負數和負數之間不能比大小，只能和正數比', '因為負數都一樣大'], '負號後面的數字是它離 0 的距離。距離越大，點越靠左邊，數就越小。例如 −5 比 −3 小。'),
['把每個說法裡的數放到數線上看。', '數線上越右邊的數越大。'],
[E('bigger_digits', '以為數字大就大', 1, '負數的數字越大，離零越遠，位置越靠左，所以越小。', 0),
  E('zero_smallest', '以為 0 最小', 2, '零在所有負數的右邊，所以零比負數大。', 1),
  E('position', '位置看反了', 3, '這兩個負數裡，數字大的那個離零比較遠，在比較左邊。', 0)]))
const b2 = ['−2.4', '−3', '0', '−2.6', '−5/2', '−9/4']
B('s1.b2', 1, 2, false, item('下面哪些數比 −2.5 大？選出全部。', [
  S('把 −9/4 換成小數', '9 ÷ 4 = 2.25，所以 −9/4 = −2.25。', DN(-2.25), undefined, '−9/4 換成小數是多少？負數的前面寫 -。'),
  S('選出在 −2.5 右邊的數', '−2.4、−2.25 和 0 都在 −2.5 的右邊，比它大。−3 和 −2.6 在左邊，比它小。−5/2 就是 −2.5，一樣大，不算比它大。', M(b2, [0, 2, 5]))],
R(1, '−2.4 為什麼比 −2.5 大？', ['它離 0 比較近', '因為它的數字比較小，所以要反過來', '因為它小數點後面的數字比較小'], '兩個負數都在 0 的左邊。−2.4 離 0 比較近，位置在 −2.5 的右邊，所以比較大。'),
['比它大的數，在數線上它的右邊。', '分數先換成小數再比。和它相等的數不算。'],
[E('equal_counted', '相等的也選了', [0, 2, 4], '有一個數和題目的數一樣大，不算比它大。另外，還有一個比它大的沒有選到。', 0),
  E('left_side', '選到左邊的數', [1, 2, 3], '有兩個數在題目的數的左邊，比它小。兩個負數，離零比較遠的比較小。', 1),
  E('one_left', '選到一個比較小的', [0, 2, 3], '有一個數離零比較遠，在左邊，比題目的數小。另外，還有一個比它大的沒有選到。', 1)]))
const b3 = ['兩個負數，數字大的離 0 遠，反而比較小', '0.75 其實比 0.5 小，所以他一開始就比錯了', '負數不能比大小', '他沒有錯']
B('s1.b3', 1, 2, true, item('小明說：「−0.75 比 −0.5 大，因為 75 比 50 大。」他的說法哪裡有問題？', [
  S('比較兩個數在數線上的位置', '−0.75 離 0 有 0.75，−0.5 離 0 有 0.5。−0.75 比較遠，在比較左邊。', DN(-0.75), undefined, '−0.75 和 −0.5，在數線上比較左邊的是哪一個？負數的前面寫 -。'),
  S('選出問題在哪裡', '左邊的數比較小，所以 −0.75 比 −0.5 小。0.75 比 0.5 大沒有錯，但是加上負號以後，大小會反過來。', C(b3, 0))],
R(1, '加上負號以後，大小為什麼會反過來？', ['離 0 越遠，位置越靠左邊', '因為負號會把數字變小', '因為小數的位數越多，這個數就越小'], '0.75 離 0 比 0.5 遠。到了 0 的左邊，離 0 越遠就越靠左，而越左邊的數越小。'),
['把兩個數放到數線上，看哪一個在左邊。', '正數是離零越遠越大。負數呢？'],
[E('magnitude', '以為 0.75 比較小', 1, '不看負號時，他比的大小沒有錯。問題出在負號。', 1),
  E('cannot_compare', '以為不能比', 2, '任何兩個數都可以在數線上比位置，負數也可以。', 1),
  E('fine', '以為沒有錯', 3, '把兩個數放到數線上。離零比較遠的負數在左邊還是右邊？', 0)]))
B('s1.b4', 1, 3, false, item(`−17/5 在哪兩個相鄰的整數之間？寫出兩個整數裡比較小的那一個。${SUFI}`, [
  S('把 17/5 換成小數', '17 ÷ 5 = 3.4，所以 −17/5 = −3.4。', D(3.4), undefined, '17/5 換成小數是多少？'),
  S('找右邊最近的整數', '−3.4 的右邊第一個整數是 −3。', IN(-3), undefined, '在數線上，−3.4 的右邊第一個整數是多少？負數的前面寫 -。'),
  S('找左邊最近的整數', '−3.4 的左邊第一個整數是 −4。−3.4 在 −4 和 −3 之間，比較小的是 −4。', IN(-4))],
R(2, '−3.4 的左邊第一個整數，為什麼是 −4？', ['往左走，負數的數字會變大', '因為 3.4 用四捨五入會變成 4', '因為負數取整數都要進位'], '在 0 的左邊，越往左離 0 越遠，數字越大。從 −3.4 往左，先遇到的整數是 −4。'),
['先把分數換成小數。', '在數線上找這個數左右兩邊最近的整數。', '兩個整數裡，左邊的那個比較小。'],
[EN('larger_one', '寫了比較大的', -3, '這是右邊的整數。題目問比較小的那一個，在左邊。', 2),
  EN('no_sign', '沒有寫負號', 4, '這個數在零的左邊，兩邊的整數都是負的。', 2),
  EN('one_further', '多往左一格', -5, '往左找到的第一個整數就可以了，不用再往左。', 2)]))

T('s2.d1', 2, 1, false, rng => {
  const a = -rng.int(5, 95), b0 = rng.pick(range(5, 95).filter(v => v !== -a)), b = rng.int(0, 2) ? -b0 : b0, plus = rng.int(0, 1) === 1, A = -a, res = plus ? A + b0 : A - b0, raw = plus ? a + b : a - b
  return { params: { a, b, plus }, ...item(`|${num(a / 10)}| ${plus ? '+' : '−'} |${num(b / 10)}| 是多少？${SUFD}`, [
    S(`算 |${num(a / 10)}|`, `${num(a / 10)} 的點到 0 的距離是 ${A / 10}。`, D(A / 10), '絕對值是這個數的點到零的距離。', `|${num(a / 10)}| 是多少？`),
    S(`算 |${num(b / 10)}|`, `${num(b / 10)} 的點到 0 的距離是 ${b0 / 10}。`, D(b0 / 10), '絕對值是這個數的點到零的距離。', `|${num(b / 10)}| 是多少？`),
    S(plus ? '兩個絕對值相加' : '兩個絕對值相減', `${A / 10} ${plus ? '+' : '−'} ${b0 / 10} = ${num(res / 10)}。`, DN(res / 10))],
  R(0, `|${num(a / 10)}| 為什麼不是負數？`, ['距離不會是負的', '因為兩條直線會把後面的運算變成加法', '因為絕對值的意思是把這個數變成它的相反數'], '絕對值是數線上的點到 0 的距離。距離只有多長，沒有方向，所以不會是負數。正數的絕對值是它自己，不是相反數。'),
  ['先分別算出兩個絕對值。', '絕對值是到零的距離，不會是負數。', '最後才做中間的加法或減法。'],
  [EN('signs_kept', '沒有取絕對值', raw / 10, '兩個數都要先取絕對值，變成到零的距離，再計算。', 0),
    EN('whole_absolute', '最後又取絕對值', Math.abs(res) / 10, '絕對值的記號只包住各自的數。兩個絕對值相減的結果可以是負數。', 2),
    EN('operation', '加減用反', (plus ? A - b0 : A + b0) / 10, '中間的運算符號要照題目的。', 2)]) }
})
T('s2.d2.a', 2, 2, false, rng => {
  const a = rng.pick(range(-95, 60).filter(v => v !== 0)), b = rng.pick(range(-95, 95).filter(v => v !== a && v !== 0 && (a < 0 || v < 0) && v !== -a)), diff = a - b, same = a < 0 && b < 0, A = Math.abs(a), Bv = Math.abs(b)
  return { params: { a, b }, ...item(`數線上，A 點表示 ${num(a / 10)}，B 點表示 ${num(b / 10)}。用 |a − b| 算出 A、B 兩點的距離。`, [
    S('先算兩個數相減', `${par(a / 10)} − ${par(b / 10)} = ${par(a / 10)} + ${par(-b / 10)} = ${num(diff / 10)}。`, DN(diff / 10), '減一個數，等於加它的相反數。', `${par(a / 10)} − ${par(b / 10)} 是多少？負數的前面寫 -。`),
    S('取絕對值', `|${num(diff / 10)}| = ${Math.abs(diff) / 10}。兩點的距離是 ${Math.abs(diff) / 10}。`, D(Math.abs(diff) / 10))],
  R(1, '如果改成用 B 點的數減 A 點的數，距離會不一樣嗎？', ['不會。兩個差互為相反數，絕對值相同', '會。被減數換了，距離就變了', '會。要用大的減小的才對'], 'a − b 和 b − a 互為相反數，例如 7 和 −7。相反數的絕對值相同，所以哪一個當被減數都可以。'),
  ['距離是兩個數相減以後，再取絕對值。', '減一個負數，等於加一個正數。', '距離不會是負數。'],
  [E(same ? 'added' : 'subtracted', same ? '同一邊卻相加' : '兩邊卻相減', (same ? A + Bv : Math.abs(A - Bv)) / 10, same ? '兩個點在零的同一邊，距離是兩段相減，不是相加。' : '兩個點在零的兩邊，距離是兩段相加，不是相減。', 0),
    EN('negative', '沒有取絕對值', -Math.abs(diff) / 10, '距離不會是負數。相減以後要取絕對值。', 1)]) }
})
T('s2.d2.b', 2, 2, false, rng => {
  const a = rng.int(-8, -1), b = rng.int(1, 10 + a), d = b - a
  return { params: { a, b }, ...item('看數線。A、B 兩點的距離是多少？', [
    S('讀出 A 點', `A 點在 0 的左邊 ${-a} 格，表示 ${num(a)}。`, IN(a), 'A 點在零的左邊，是負數。數它離零幾格。', 'A 點表示的數是多少？負數的前面寫 -。'),
    S('讀出 B 點', `B 點在 0 的右邊 ${b} 格，表示 ${b}。`, I(b), 'B 點在零的右邊，是正數。數它離零幾格。', 'B 點表示的數是多少？'),
    S('右邊的數減左邊的數', `${b} − ${par(a)} = ${b} + ${-a} = ${d}。`, I(d))],
  R(2, '這裡的距離，為什麼是兩段相加？', ['兩個點在 0 的兩邊', '因為數線上的距離都是用加法算的', '因為 B 點表示的數比 A 點表示的數大'], 'A 點在 0 的左邊，B 點在 0 的右邊。從 A 走到 B 要先走到 0，再走到 B，所以是兩段相加。兩個點在同一邊時，是兩段相減。'),
  ['先讀出兩個點表示的數。', '距離是右邊的數減左邊的數。', '減一個負數，等於加一個正數。'],
  [E('subtracted', '兩段相減', Math.abs(b + a), '兩個點在零的兩邊，要把兩段相加。', 2),
    E('ticks_counted', '數了刻度線', d + 1, '距離是數格子，不是數刻度線。', 2),
    E('one_side', '只算一邊', b, '這只是零到右邊那個點的距離。左邊那一段也要算。', 2),
    E('other_side', '只算另一邊', -a, '這只是左邊那個點到零的距離。右邊那一段也要算。', 2)].filter(e => e.match !== 0),
  { type: 'number_line', data: [[a, 'A'], [b, 'B']], alt: LINE_ALT + '標出 A、B 兩個點，A 點在零的左邊，B 點在零的右邊。' }) }
})
// Two places on a line; each setting has its own ranges. lo is below 0, hi above 0; k turns stored integers into shown numbers.
const GAPS = [
  rng => { const lo = -rng.int(3, 45), hi = rng.int(3, 50); return { lo, hi, k: 10, unit: '公里', text: (a, b) => `一條東西向的馬路，把車站的位置記成 0，東邊記成正數，西邊記成負數，單位是公里。超商的位置是 ${a}，學校的位置是 ${b}。超商和學校相距幾公里？` } },
  rng => { const lo = -rng.int(15, 80), hi = rng.int(120, 950); return { lo, hi, k: 1, unit: '公尺', text: (a, b) => `把海平面的高度記成 0，單位是公尺。海底沉船的位置記成 ${a}，山上觀景台的位置記成 ${b}。觀景台比沉船高幾公尺？` } },
  rng => { const lo = -rng.int(150, 240), hi = rng.int(180, 320); return { lo, hi, k: 10, unit: '℃', text: (a, b) => `冷凍庫裡的溫度是 ${a} ℃，冷凍庫外面的室溫是 ${b} ℃。裡面和外面的溫度相差幾 ℃？` } }]
T('s2.d2.c', 2, 2, true, rng => {
  const i = rng.int(0, 2), { lo, hi, k, unit, text } = GAPS[i](rng), d = hi - lo
  return { params: { i, lo, hi }, ...item(text(num(lo / k), hi / k), [
    S('列式：大的數減小的數', `${hi / k} − ${par(lo / k)}。減 ${num(lo / k)} 等於加 ${-lo / k}。`, D(-lo / k), '減一個負數，等於加它的相反數。', `列式是 ${hi / k} − ${par(lo / k)}。把減法改成加法，要加的數是多少？`),
    S('算出距離', `${hi / k} + ${-lo / k} = ${d / k}。`, D(d / k, unit))],
  R(0, '為什麼用大的數減小的數？', ['這樣差是正的，剛好是距離', '因為正數一定要寫在負數的前面才能計算', '因為減法可以交換前後兩個數的順序'], '距離是 |a − b|。用大的減小的，差是正數，不用再取絕對值。減法交換順序以後，結果會變成相反數。'),
  ['兩個量在零的兩邊。', '相差多少，是大的數減小的數。', '減一個負數，等於加一個正數。'],
  [E('subtracted', '絕對值相減', Math.abs(hi + lo) / k, '兩個數在零的兩邊，相差的量是兩段相加。', 1),
    E('positive_only', '只看正的那個', hi / k, '這只是零到正的那個數的距離。負的那一段也要算。', 1),
    E('negative_only', '只看負的那個', -lo / k, '這只是負的那個數到零的距離。正的那一段也要算。', 1)]) }
})
T('s2.d3.a', 2, 3, false, rng => {
  const a = rng.pick(range(-60, 60).filter(v => v !== 0)), d = rng.pick(range(5, 80).filter(v => v !== Math.abs(a) && v !== 2 * Math.abs(a))), right = a + d, left = a - d, wantLeft = rng.int(0, 1) === 1
  const stepR = last => S('往右走：用加的', `${par(a / 10)} + ${d / 10} = ${num(right / 10)}。`, DN(right / 10), '往右走，數變大，用加法。', last ? undefined : '右邊的那個點表示的數是多少？負數的前面寫 -。')
  const stepL = last => S('往左走：用減的', `${par(a / 10)} − ${d / 10} = ${num(left / 10)}。`, DN(left / 10), '往左走，數變小，用減法。', last ? undefined : '左邊的那個點表示的數是多少？負數的前面寫 -。')
  const want = wantLeft ? left : right, other = wantLeft ? right : left
  return { params: { a, d, wantLeft }, ...item(`數線上，和 ${num(a / 10)} 的點距離 ${d / 10} 個單位的點有兩個。在${wantLeft ? '左' : '右'}邊的那一個，表示的數是多少？${SUFD}`,
    wantLeft ? [stepR(false), stepL(true)] : [stepL(false), stepR(true)],
  R(0, '符合條件的點，為什麼有兩個？', ['往左、往右各走同樣的距離，都符合', '因為每個數都有一個相反數', '因為距離要算兩次'], '距離只管多遠，不管方向。從這個點往左走和往右走同樣的距離，會到兩個不同的點，它們都符合。這兩個點不一定互為相反數。'),
  ['從題目給的點出發，不是從零出發。', '往右走用加的，往左走用減的。', '兩個點都算出來，再看題目要哪一個。'],
  [EN('other_side', '寫了另一邊的點', other / 10, '這是另一邊的那個點。再看一次題目要左邊還是右邊。', 1),
    EN('from_zero', '從 0 出發', (wantLeft ? -d : d) / 10, '要從題目給的點出發，不是從零出發。', 0),
    EN('wrong_sign', '正負號錯', -want / 10, '正負號反了。看這個點在零的哪一邊。', 1)]) }
})
// Midpoints; each setting has its own ranges. Stored integers divided by k are the shown numbers; the gap is always even.
const MIDS = [
  rng => { const lo = -rng.int(5, 45), gap = 2 * rng.int(8, 45); return { lo, gap, k: 10, text: (a, b, who) => `一條東西向的馬路，把郵局的位置記成 0，東邊記成正數，西邊記成負數，單位是公里。${who[0]}家的位置是 ${a}，${who[1]}家的位置是 ${b}。兩個人約在兩家的正中間見面。見面地點的位置是多少？` } },
  rng => { const lo = -rng.int(3, 9), gap = 2 * rng.int(9, 24); return { lo, gap, k: 1, text: (a, b) => `一棟大樓，把一樓的地板高度記成 0，單位是公尺。地下停車場的地板記成 ${a}，頂樓的地板記成 ${b}。要在這兩層地板的正中間的高度裝一個水箱。水箱的高度要記成多少？` } },
  rng => { const lo = -rng.int(2, 20) * 5, gap = 10 * rng.int(4, 16); return { lo, gap, k: 10, text: (a, b) => `步道旁邊有一排路標，把遊客中心的位置記成 0，往山上記成正數，往山下記成負數，單位是公里。第一座涼亭的位置是 ${a}，第二座涼亭的位置是 ${b}。要在兩座涼亭的正中間設一個飲水機。飲水機的位置是多少？` } }]
T('s2.d3.b', 2, 3, true, rng => {
  const i = rng.int(0, 2), made = MIDS[i](rng), { lo, k, text } = made
  // A midpoint exactly on 0 is avoided by widening the gap by one step of 2.
  const gap = lo + made.gap / 2 === 0 ? made.gap + 2 * (i === 2 ? 5 : 1) : made.gap, hi = lo + gap, half = gap / 2, mid = lo + half, who = sample(rng, NAMES, 2)
  return { params: { i, lo, hi, who: i === 0 ? who : [] }, ...item(`${text(num(lo / k), num(hi / k), who)}${SUFD}`, [
    S('算出兩個位置的距離', `${par(hi / k)} − ${par(lo / k)} = ${gap / k}。`, D(gap / k), '用大的數減小的數。減一個負數，等於加一個正數。', '兩個位置相距多少？'),
    S('算出一半的距離', `${gap / k} ÷ 2 = ${half / k}。`, D(half / k), '正中間到兩邊一樣遠，所以是全部距離的一半。', '正中間到其中一邊的距離是多少？'),
    S('從小的那個數往正的方向走', `${par(lo / k)} + ${half / k} = ${num(mid / k)}。`, DN(mid / k))],
  R(2, '最後一步為什麼從小的那個數出發，用加的？', ['正中間在它的右邊，往右走用加的', '因為負數一定要先算', '因為一半的距離是正數，只能加'], '正中間的點在兩個位置的中間，比小的那個數大。從小的數出發要往正的方向走，所以用加的。也可以從大的數出發，用減的。'),
  ['先算兩個位置相距多少。', '正中間到兩邊一樣遠，是全部距離的一半。', '從其中一個位置出發，走一半的距離。'],
  [EN('half_only', '只寫一半的距離', half / k, '這是一半的距離。還要從其中一個位置出發，才知道正中間在哪裡。', 2),
    EN('whole_gap', '只寫全部的距離', gap / k, '這是兩個位置的距離。題目問的是正中間的位置。', 1),
    EN('wrong_way', '走錯方向', (lo - half) / k, '從小的那個數出發，要往正的方向走，用加的。', 2),
    EN('wrong_sign', '正負號錯', -mid / k, '正負號反了。看正中間在零的哪一邊。', 2)]) }
})

const c1 = ['−7 的點到 0 的距離是 7 個單位', '−7 和 7 是同一個數，只是寫法不一樣', '−7 比 7 大', '負數其實都是正數']
B('s2.b1', 2, 1, false, item('|−7| = 7 這個式子，表示什麼意思？', [
  S('數 −7 的點離 0 幾格', '−7 的點在 0 的左邊 7 格。', I(7), undefined, '在數線上，−7 的點離 0 幾格？'),
  S('選出正確的意思', '絕對值是點到 0 的距離。−7 的點到 0 的距離是 7 個單位。−7 和 7 是不同的數，只是到 0 的距離相同。', C(c1, 0))],
R(1, '−7 和 7 的絕對值為什麼相同？', ['兩個點到 0 的距離一樣', '因為 −7 和 7 一樣大', '因為絕對值會把所有的數都變成 7'], '−7 在 0 的左邊 7 格，7 在 0 的右邊 7 格。兩個點到 0 一樣遠，所以絕對值相同。它們是互為相反數的兩個數。'),
['絕對值的意思是到零的距離。', '距離一樣，不代表是同一個數。'],
[E('same_number', '以為是同一個數', 1, '這兩個數在零的兩邊，是不同的數，只是到零的距離一樣。', 1),
  E('order', '以為負的比較大', 2, '這個式子說的是距離，不是比大小。負數在零的左邊，比正數小。', 1),
  E('all_positive', '以為負數都是正數', 3, '負數還是負數。絕對值說的是它到零的距離。', 1)]))
const c2 = ['−3.5', '2.9', '−4', '3', '10/3', '−2.99']
B('s2.b2', 2, 2, false, item('下面哪些數的絕對值比 3 大？選出全部。', [
  S('算 |−3.5|', '−3.5 的點到 0 的距離是 3.5。', D(3.5), undefined, '|−3.5| 是多少？'),
  S('每個數都看到 0 的距離，選出比 3 遠的', '−3.5、−4 到 0 的距離是 3.5 和 4。10/3 大約是 3.33。這三個都比 3 大。2.9 和 −2.99 的距離比 3 小。3 的距離剛好是 3，不算比 3 大。', M(c2, [0, 2, 4]))],
R(1, '−4 比 3 小，為什麼它的絕對值比 3 大？', ['它離 0 比較遠', '因為負數的絕對值要多加 1', '因為絕對值會把大小的順序全部反過來'], '比大小看的是左右的位置，絕對值看的是離 0 多遠。−4 在 0 的左邊 4 格，比 3 離 0 還遠。只有負數之間，順序才會和絕對值相反。'),
['絕對值比它大，就是離零比它遠，左邊和右邊都可以。', '分數先換成小數。剛好一樣遠的不算。'],
[E('equal_counted', '相等的也選了', [0, 2, 3], '有一個數到零的距離剛好和題目的數一樣，不算比較大。另外，還有一個沒有選到。', 1),
  E('too_near', '選到比較近的', [1, 3, 5], '這三個數到零的距離都沒有比題目的數大。', 1),
  E('negatives_missed', '只看數的大小', [2, 3, 4], '要看到零的距離，不是比數的大小。有一個選到的不對，還有一個沒有選到。', 1)]))
const c3 = ['第二步：絕對值不能拆開算', '第一步：列式錯了', '第三步：2 − 5 的減法算錯了', '沒有錯']
B('s2.b3', 2, 2, true, item('小美算數線上 −2 和 5 兩點的距離。第一步：|(−2) − 5|。第二步：= |−2| − |5|。第三步：= 2 − 5 = −3。哪一步開始錯？', [
  S('自己算 (−2) − 5', '(−2) − 5 = (−2) + (−5) = −7。', IN(-7), undefined, '(−2) − 5 是多少？負數的前面寫 -。'),
  S('取絕對值，再和她的算法比', '|−7| = 7，距離是 7。第一步的列式沒有錯。第二步把絕對值拆成兩個再相減，結果變成 −3，和 7 不一樣，所以第二步開始錯。', C(c3, 0))],
R(1, '從答案 −3，怎麼馬上知道她算錯了？', ['距離不會是負數', '因為 −3 的絕對值太小了', '因為兩個數裡面沒有 3'], '距離是兩點之間有多遠，不會是負數。算出負的距離，表示前面一定有地方錯了。'),
['三個步驟分開檢查。', '絕對值的記號裡面要先算完，才取絕對值。'],
[E('first', '以為列式錯', 1, '兩點的距離是兩個數相減再取絕對值，第一步沒有錯。', 1),
  E('third', '以為第三步算錯', 2, '第三步的減法沒有算錯。問題出在更前面。', 1),
  E('fine', '以為沒有錯', 3, '她的答案是負數。距離可以是負數嗎？', 1)]))
B('s2.b4', 2, 3, false, item('|(−7/2) − 3/4| 是多少？可以寫分數、小數或整數。', [
  S('通分以後相減', '(−7/2) − 3/4 = (−14/4) + (−3/4) = −17/4。', { ...FM('-17/4') }, undefined, '(−7/2) − 3/4 是多少？負數按「正負號」或在前面寫 -。'),
  S('取絕對值', '|−17/4| = 17/4。', FM('17/4'))],
R(1, '絕對值的記號裡面，為什麼要先算完？', ['它和括號一樣，裡面先算', '因為分數不能直接取絕對值', '因為這樣才可以把減法改成加法'], '絕對值的記號把裡面的式子包起來，要先算出裡面的結果，再看這個結果到 0 的距離。'),
['先算絕對值記號裡面的減法。', '兩個分數通分以後再減。減一個數，等於加它的相反數。', '最後取絕對值，結果不會是負數。'],
[EN('negative', '沒有取絕對值', '-17/4', '這是記號裡面的結果。還要取絕對值，變成到零的距離。', 1),
  EN('split', '拆開分別取絕對值', '11/4', '絕對值不能拆開來分別算。記號裡面要先算完。', 0),
  EN('tops_and_bottoms', '分子減分子、分母減分母', '5', '分母不同不能直接相減。要先通分。', 0)]))

// Four dawn temperatures in tenths, none a whole number, two or three below zero.
X(1, rng => {
  const frac = (lo, hi) => range(lo, hi).filter(v => v % 10), k = rng.int(2, 3), v = rng.shuffle([...sample(rng, frac(-88, -6), k), ...sample(rng, frac(6, 75), 4 - k)]), days = ['星期一', '星期二', '星期三', '星期四'], t = x => x / 10
  const text = v.map((x, j) => `${days[j]} ${num(t(x))} ℃`), up = asc(v), low = v[up[0]], high = v[up[3]], negs = v.filter(x => x < 0), nearest = Math.max(...negs), first = Math.ceil(low / 10), last = Math.floor(high / 10), count = last - first + 1
  const rise = rng.pick(range(8, 70).filter(r => !v.includes(low + r) && (low + r) % 10)), fri = low + rise, rank = 1 + v.filter(x => x < fri).length
  const q1 = item(`第 1 步。山上的氣象站記錄了四天清晨的氣溫：${text.join('、')}。四天裡最低的氣溫是幾 ℃？${SUFD}`, [
    S('數一數有幾天是負數', `負數有 ${negs.map(x => num(t(x))).join('、')}，一共 ${k} 天。`, I(k), '負數是零下的氣溫，前面有負號。', '四天裡，氣溫是負數的有幾天？'),
    S('在負數裡找離 0 最遠的', `負數裡，離 0 最遠的是 ${num(t(low))}。最低氣溫是 ${num(t(low))} ℃。`, DN(t(low), '℃'))],
  R(1, '為什麼只要在負數裡找？', ['負數比 0 和正數都小', '因為負數的天數比較多', '因為正數和負數不能放在一起比大小'], '數線上負數都在 0 的左邊，比 0 和所有的正數都小。所以最小的數一定在負數裡。'),
  ['最低的氣溫在數線的最左邊。', '先看負數。負數裡，離零越遠的越低。'],
  [EN('nearest_negative', '選了離 0 最近的負數', t(nearest), '兩個負數，離零比較遠的比較小。這個數離零比較近。', 1), EN('highest', '選了最高的', t(high), '這是最高的氣溫。題目問的是最低的。', 1), EN('no_sign', '沒有寫負號', -t(low), '最低的氣溫在零下，要寫成負數。', 1)])
  const q2 = item(`第 2 步。四天的氣溫是${text.join('、')}，最低的是 ${num(t(low))} ℃。把四天由氣溫最低排到最高。`, [
    S('找出最高的氣溫', `正數裡最大的是 ${t(high)}。最高氣溫是 ${t(high)} ℃。`, D(t(high)), '最高的氣溫在數線的最右邊。正數比零和負數都大。', '四天裡最高的氣溫是幾 ℃？'),
    S('排出全部順序', `數由小到大是 ${up.map(j => num(t(v[j]))).join('、')}，所以順序是${up.map(j => days[j]).join('、')}。`, O(text, up))],
  R(1, '由最低排到最高，在數線上是什麼方向？', ['由左到右', '由右到左', '由 0 往兩邊'], '數線上越右邊的數越大。由最低排到最高就是由小到大，也就是由左到右。'),
  ['最低到最高，就是數由小到大。', '負數在前面，正數在後面。負數裡，離零越遠的越前面。'],
  orderErrors(v, 1))
  const q3 = item(`第 3 步。這四天的最低氣溫是 ${num(t(low))} ℃，最高氣溫是 ${t(high)} ℃。在最低和最高之間，整數的溫度一共有幾個？`, [
    S('找出最小的那個整數', `${num(t(low))} 的右邊第一個整數是 ${num(first)}。`, IN(first), '在數線上找最低氣溫右邊最近的整數。', `比 ${num(t(low))} 大的整數裡，最小的是多少？負數的前面寫 -。`),
    S('找出最大的那個整數', `${t(high)} 的左邊第一個整數是 ${last}。`, I(last), '在數線上找最高氣溫左邊最近的整數。', `比 ${t(high)} 小的整數裡，最大的是多少？`),
    S('從最小數到最大', `${last} − ${par(first)} + 1 = ${count}。一共 ${count} 個，其中包含 0。`, I(count, '個'))],
  R(2, '相減以後，為什麼還要加 1？', ['頭和尾兩個整數都要算，相減只算了間隔', '因為 0 不是正數也不是負數，要另外加', '因為最低氣溫不是整數'], '兩個整數相減，得到的是中間有幾個間隔。整數的個數比間隔多 1，所以要加 1。0 已經包含在裡面，不用另外加。'),
  ['在數線上，要找的整數在最低和最高中間。', '先找最左邊的整數，再找最右邊的整數。', '從第一個數到最後一個，頭和尾都要算。'],
  [E('ends_missed', '少算一個', count - 1, '兩個整數相減以後還要加一，頭和尾都要算。', 2), E('one_more', '多算一個', count + 1, '多算了一個。最低和最高氣溫本身不是整數，兩邊最近的整數要找對。', 0), E('zero_missed', '少算兩個', count - 2, '零也是整數，要算進去。頭和尾也都要算。', 2)].filter(e => e.match > 0))
  const q4 = item(`第 4 步。四天的氣溫是${text.join('、')}。星期五清晨的氣溫比這四天的最低氣溫高 ${t(rise)} ℃。把五天的氣溫由低到高排，星期五排第幾？`, [
    S('算出星期五的氣溫', `最低氣溫是 ${num(t(low))} ℃。${par(t(low))} + ${t(rise)} = ${num(t(fri))}。`, DN(t(fri)), '比最低氣溫高，就是從最低氣溫往右走，用加的。', '星期五的氣溫是幾 ℃？負數的前面寫 -。'),
    S('數比星期五低的有幾天', `比 ${num(t(fri))} 低的有 ${rank - 1} 天，所以星期五排第 ${rank}。`, I(rank))],
  R(1, '怎麼知道星期五排第幾？', ['比它低的天數加 1', '看它的氣溫是正數還是負數', '看它比最低氣溫高了幾度'], '由低到高排，排在它前面的都是比它低的。比它低的有幾天，它就排在下一個。'),
  ['先用最低氣溫算出星期五的氣溫。', '在數線上，星期五的左邊有幾個點？', '排在它前面的天數加一，就是它的名次。'],
  [E('not_counted_itself', '只數了比它低的', rank - 1, '這是比它低的天數。它自己排在下一個。', 1), E('one_late', '多數一天', rank + 1, '多數了一天。只數氣溫比它低的。', 1), E('from_top', '從最高排起', 6 - rank, '題目是由低到高排，要從最低的開始數。', 1)])
  return { params: { v, rise }, context: '山上的氣象站記錄了四天清晨的氣溫。', items: [[1, q1], [1, q2], [1, q3], [1, q4]] }
})
// Shuttle run on a line drawn across the playground: start A and cone B are read from the figure.
X(2, rng => {
  const a = rng.int(-8, -2), b = rng.int(1, 10 + a), run = rng.pick(range(25, 115).filter(v => v % 10)), back = rng.pick(range(30, 140).filter(v => v % 10 && v !== run && 10 * a + run - v !== 10 * b)), who = rng.pick(NAMES), t = x => x / 10
  const c = 10 * a + run, d = c - back, v = [10 * a, 10 * b, c, d], names = ['起點 A', '角錐 B', '第一個折返點', '終點'], text = v.map((x, j) => `${names[j]}（${num(t(x))}）`), up = asc(v)
  const figure = { type: 'number_line', data: [[a, 'A'], [b, 'B']], alt: LINE_ALT + '標出 A、B 兩個點，A 點在零的左邊，B 點在零的右邊。' }
  const q1 = item(`第 1 步。操場上畫了一條東西向的直線當數線，中線是 0，東邊是正的方向，每一格是 1 公尺。${who}從圖上的 A 點起跑。A 點表示的數是多少？${SUFI}`, [
    S('數 A 點離 0 幾格', `從 0 往左數到 A 點，一共 ${-a} 格。`, I(-a), '從零開始，一格一格往左數到這個點。', '從 0 數到 A 點，一共幾格？'),
    S('看方向，決定正負', `A 點在 0 的左邊（西邊），是負數。A 點表示 ${num(a)}。`, IN(a))],
  R(1, 'A 點表示的數為什麼是負數？', ['A 點在 0 的西邊，而東邊才是正的方向', '因為 A 點是起點', '因為 A 點離 0 比 B 點遠'], '這條數線把東邊定成正的方向，所以 0 的西邊是負數。正負只看在 0 的哪一邊。'),
  ['先找到零的位置。', '數這個點離零幾格，再看它在零的哪一邊。'],
  [EN('no_sign', '沒有寫負號', -a, '這個點在零的左邊，要寫成負數。', 1), EN('other_point', '讀到 B 點', b, '這是另一個點。題目問的是起跑的那個點。', 0)], figure)
  const q2 = item(`第 2 步。${who}從 A 點（${num(a)}）往東跑 ${t(run)} 公尺，到達第一個折返點。第一個折返點的位置是多少？${SUFD}`, [
    S('決定用加還是用減', `往東是正的方向，數變大，用加的：${par(a)} + ${t(run)}。先不看正負號，${Math.max(-10 * a, run) / 10} − ${Math.min(-10 * a, run) / 10} = ${Math.abs(c) / 10}。`, D(Math.abs(c) / 10), '一個負數加一個正數：先用絕對值大的減小的。', `${par(a)} + ${t(run)}，先不看正負號，絕對值大的減小的是多少？`),
    S('決定正負號', `絕對值大的是 ${c > 0 ? t(run) : num(a)}，所以答案是${c > 0 ? '正' : '負'}的。折返點在 ${num(t(c))}。`, DN(t(c)))],
  R(0, '往東跑為什麼用加的？', ['東邊是正的方向，往東數會變大', '因為跑步的距離都是正數', '因為起點是負數，要加才會變成正數'], '這條數線把東邊定成正的方向。往東走，位置的數變大，所以用加的。結果不一定是正數，要看跑了多遠。'),
  ['往東是正的方向，用加的。', '負數加正數：絕對值大的減小的，再用絕對值大的那個數的符號。'],
  [EN('subtracted', '用了減法', t(10 * a - run), '往東是正的方向，要用加的。', 0), EN('wrong_sign', '正負號錯', -t(c), '正負號反了。看哪一個數的絕對值大。', 1), EN('magnitudes_added', '絕對值相加', t(run - 10 * a), '一個負數加一個正數，要用絕對值大的減小的。', 0)])
  const q3 = item(`第 3 步。${who}從第一個折返點（${num(t(c))}）往西跑 ${t(back)} 公尺，到達終點。終點的位置是多少？${SUFD}`, [
    S('把往西跑寫成加一個負數', `往西是負的方向。往西跑 ${t(back)} 公尺，就是加上 ${num(-t(back))}。`, DN(-t(back)), '往西是負的方向，數變小。減一個數，等於加它的相反數。', '往西跑的這一段，寫成要加的數是多少？負數的前面寫 -。'),
    S('算出終點的位置', `${par(t(c))} + ${par(-t(back))} = ${num(t(d))}。`, DN(t(d)))],
  R(1, `終點的位置為什麼${d < 10 * a ? '比起點 A 還要西邊' : '還在起點 A 的東邊'}？`, d < 10 * a ? ['往西跑的距離比往東跑的多', '因為往西跑的時候是用減的', '因為終點都在起點的西邊'] : ['往西跑的距離比往東跑的少', '因為往東跑的時候是用加的', '因為終點都在起點的東邊'], `往東跑了 ${t(run)} 公尺，往西跑了 ${t(back)} 公尺。${d < 10 * a ? '往西的比較多，所以最後比起點更靠西邊。' : '往西的比較少，所以最後還在起點的東邊。'}`),
  ['往西是負的方向，用減的。', '減一個數，等於加它的相反數。'],
  [EN('added', '用了加法', t(c + back), '往西是負的方向，要用減的。', 0), EN('wrong_sign', '正負號錯', -t(d), '正負號反了。看哪一個數的絕對值大。', 1), EN('from_start', '從起點出發', t(10 * a - back), '這一段是從第一個折返點出發，不是從起點出發。', 1)])
  const q4 = item(`第 4 步。這條直線上有四個位置：${text.join('、')}。把它們由最西邊排到最東邊。`, [
    S('找出最西邊的位置', `最西邊就是數最小的。四個數裡最小的是 ${num(t(v[up[0]]))}。`, DN(t(v[up[0]])), '西邊是負的方向。最西邊的位置，數最小。', '四個位置裡，最西邊的那個數是多少？負數的前面寫 -。'),
    S('排出全部順序', `數由小到大是 ${up.map(j => num(t(v[j]))).join('、')}，所以順序是${up.map(j => names[j]).join('、')}。`, O(text, up))],
  R(1, '由最西邊排到最東邊，為什麼就是數由小到大？', ['東邊是正的方向，越東邊數越大', '因為西邊的點比較多', '因為跑步是從西邊開始的'], '這條數線把東邊定成正的方向，就像一般數線的右邊。越往東數越大，所以由西到東就是由小到大。'),
  ['西邊是數線的左邊，東邊是右邊。', '由西到東，就是數由小到大。', '負數裡，離零越遠的越西邊。'],
  orderErrors(v, 1))
  return { params: { a, b, run, back, who }, context: `操場上畫了一條東西向的直線當數線，中線是 0，東邊是正的方向，單位是公尺。${who}在這條線上練習折返跑。`, items: [[1, q1], [1, q2], [1, q3], [1, q4]] }
})
// A street with the station at 0: bookshop west of home, school to the east (tenths of a kilometre).
// Home 0.5 to 2 km west, the bookshop further west (at most 2.5 km), the school 0.5 to 2 km east: a walkable street.
const STREETS = range(5, 20).flatMap(h => range(10, 25).filter(k => k > h).flatMap(k => range(5, 20).map(s => [-h, -k, s]))).filter(([h, k, s]) => -h !== s && (k - h) % 5 === 0 && s % 5 === 0 && h % 5 === 0)
X(3, rng => {
  const [h, k, s] = rng.pick(STREETS), who = rng.pick(NAMES), t = x => x / 10, v = [0, h, k, s], names = ['車站', `${who}家`, '書店', '學校'], text = v.map((x, j) => `${names[j]}（${num(t(x))}）`), up = asc(v)
  const direct = s - h, near = Math.min(-h, s), toShop = h - k, shopToSchool = s - k, total = toShop + shopToSchool, extra = total - direct
  const q1 = item(`第 1 步。一條東西向的街，把車站的位置記成 0，東邊記成正數，西邊記成負數，單位是公里。街上有${text.join('、')}。把四個地點由最西邊排到最東邊。`, [
    S('找出最西邊的位置', `最西邊就是數最小的。最小的是 ${num(t(k))}。`, DN(t(k)), '西邊是負的方向。負數裡，離零越遠的越西邊。', '四個位置裡，最西邊的那個數是多少？負數的前面寫 -。'),
    S('排出全部順序', `數由小到大是 ${up.map(j => num(t(v[j]))).join('、')}，所以順序是${up.map(j => names[j]).join('、')}。`, O(text, up))],
  R(1, '車站為什麼排在兩個負數的後面？', ['0 比所有的負數都大', '因為車站是出發的地方', '因為 0 不是正數也不是負數，要放在最後'], '負數都在 0 的左邊（西邊），所以 0 比每一個負數都大，排在它們的後面、正數的前面。'),
  ['由西到東，就是數由小到大。', '負數在零的西邊。負數裡，離零越遠的越西邊。'],
  orderErrors(v, 1))
  const q2 = item(`第 2 步。${who}家在 ${num(t(h))}，學校在 ${t(s)}。${who}家和學校相距幾公里？`, [
    S('列式：大的數減小的數', `${t(s)} − ${par(t(h))}。減 ${num(t(h))} 等於加 ${t(-h)}。`, D(t(-h)), '減一個負數，等於加它的相反數。', `列式是 ${t(s)} − ${par(t(h))}。把減法改成加法，要加的數是多少？`),
    S('算出距離', `${t(s)} + ${t(-h)} = ${t(direct)}。`, D(t(direct), '公里'))],
  R(1, '這個距離為什麼是兩段相加？', ['家和學校在車站的兩邊', '因為距離都要用加法算', '因為學校的位置是正數'], `${who}家在車站的西邊，學校在車站的東邊。從家走到學校會經過車站，所以是「家到車站」和「車站到學校」兩段相加。`),
  ['距離是大的數減小的數。', '減一個負數，等於加一個正數。'],
  [E('subtracted', '絕對值相減', Math.abs(s + h) / 10, '家和學校在車站的兩邊，距離要把兩段相加。', 1), E('school_only', '只算一段', t(s), '這只是車站到學校的距離。家到車站的那一段也要算。', 1), E('home_only', '只算另一段', t(-h), '這只是家到車站的距離。車站到學校的那一段也要算。', 1)])
  const q3 = item(`第 3 步。${who}家在 ${num(t(h))}，書店在 ${num(t(k))}，學校在 ${t(s)}。這三個地點裡，離車站最近的那一個，離車站幾公里？`, [
    S(`算 |${num(t(h))}|`, `${who}家離車站 ${t(-h)} 公里。`, D(t(-h)), '到車站的距離，就是這個數的絕對值。', `|${num(t(h))}| 是多少？`),
    S(`算 |${num(t(k))}|`, `書店離車站 ${t(-k)} 公里。`, D(t(-k)), '到車站的距離，就是這個數的絕對值。', `|${num(t(k))}| 是多少？`),
    S('比較三個距離', `三個距離是 ${t(-h)}、${t(-k)}、${t(s)}。最小的是 ${t(near)}，所以最近的是${near === s ? '學校' : who + '家'}。`, D(t(near), '公里'))],
  R(2, '比誰離車站近，為什麼要用絕對值？', ['只看離 0 多遠，不看在哪一邊', '因為負數和正數不能放在一起直接比大小', '因為車站剛好在這條街最中間的位置'], '離車站的遠近只看距離，和在東邊還是西邊沒有關係。絕對值就是到 0 的距離。'),
  ['離車站多遠，就是位置的絕對值。', '三個地點的絕對值都算出來。', '絕對值最小的最近。'],
  [E('smallest_number', '用最小的數', t(-k), '最小的數在最西邊，離車站反而最遠。要比的是絕對值。', 2), E('other_near', '選了另一個', t(Math.max(-h, s)), '還有一個地點離車站更近。再比一次三個距離。', 2)])
  const q4 = item(`第 4 步。${who}上學以前要先去書店。${who}從家（${num(t(h))}）先走到書店（${num(t(k))}），再從書店走到學校（${t(s)}）。這樣比從家直接走到學校（${t(direct)} 公里）多走幾公里？`, [
    S('算家到書店的距離', `${par(t(h))} − ${par(t(k))} = ${par(t(h))} + ${t(-k)} = ${t(toShop)}。`, D(t(toShop)), '家和書店都在車站的西邊。用大的數減小的數。', '家到書店的距離是幾公里？'),
    S('算書店到學校的距離', `${t(s)} − ${par(t(k))} = ${t(s)} + ${t(-k)} = ${t(shopToSchool)}。`, D(t(shopToSchool)), '書店和學校在車站的兩邊。用大的數減小的數。', '書店到學校的距離是幾公里？'),
    S('算一共走多遠', `${t(toShop)} + ${t(shopToSchool)} = ${t(total)}。`, D(t(total)), '把兩段路加起來。', '先到書店再到學校，一共走幾公里？'),
    S('減掉直接走的距離', `${t(total)} − ${t(direct)} = ${t(extra)}。`, D(t(extra), '公里'))],
  R(0, '家到書店的距離，為什麼是兩個絕對值相減？', ['家和書店在車站的同一邊', '因為兩個數都是負數，負負得正', '因為書店比較遠'], `家和書店都在車站的西邊。書店離車站 ${t(-k)} 公里，家離車站 ${t(-h)} 公里，兩個地點的距離是這兩段的差。`),
  ['分成兩段路：家到書店、書店到學校。', '每一段都用大的數減小的數。', '兩段相加以後，再減掉直接走的距離。'],
  [E('total_only', '只算一共走多遠', t(total), '這是一共走的距離。題目問的是比直接走多了多少。', 3), E('one_way', '只算去書店', t(toShop), '去書店以後還要走回來。多走的是來回兩趟。', 2), E('shop_added', '同一邊卻相加', t(-h - k + shopToSchool - direct), '家和書店在車站的同一邊，距離是兩段相減。', 0)])
  return { params: { h, k, s, who }, context: `一條東西向的街，把車站的位置記成 0，東邊記成正數，西邊記成負數，單位是公里。${who}家、書店和學校都在這條街上。`, items: [[1, q1], [2, q2], [2, q3], [2, q4]] }
})
export const unit = U
