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
init('mathn7', 7, '幾何符號、垂直與點到直線的距離', '用符號記錄點、線、角和三角形，認識垂直和中垂線，再求點到直線的距離。', ['點、線、角與三角形的符號', '垂直、中垂線與點到直線的距離'], ['S-7-1', 'S-7-3'], [
  { up: '線段有重疊的部分，或要用中點倒推整條線段的長度。', down: '先做三個點在同一條直線上、兩段相加或相減的題目。' },
  { up: '要自己找出哪一條線段才是距離，再接著算角度或另一邊的距離。', down: '先做圖上已經畫好垂直線段、直接讀出距離的題目。' }])

// Triangle PAB with the foot H of the perpendicular from P on AB. Lengths are written on the figure.
const footFig = (x1, x2, h, labels, alt) => ({ type: 'polygon', alt, data: {
  shapes: [{ points: [[-x1, 0, 'A'], [x2, 0, 'B'], [0, h, 'P']], sides: [null, labels[2], labels[0]] }],
  lines: [{ from: [0, h], to: [0, 0, 'H'], label: labels[1], dashed: true, right: true }] } })
const FOOT_ALT = '三角形 PAB。從 P 畫一條虛線到邊 AB 上的 H 點，H 的地方有直角記號。三條線段的長度寫在圖上。'

K('直線、線段和射線', ['直線沒有端點，兩邊一直延伸。線段有兩個端點，可以量長度。射線只有一個端點，只往一邊延伸。', '通過 A、B 兩點的直線叫直線 AB，寫成 {直線AB}。端點是 A、B 的線段叫線段 AB，寫成 {線段AB}。', '射線 AB 從 A 出發，通過 B，寫成 {射線AB}。'],
  ['射線 PQ 和射線 QP 是同一條射線嗎？', '射線 PQ 的端點是 P，往 Q 的方向延伸。射線 QP 的端點是 Q，往 P 的方向延伸。端點和方向都不同。',
    '不是，兩條的端點不同', ['是，兩條射線通過同樣的兩個點', '通過相同的兩點還不夠。射線要看端點是哪一點、往哪一邊延伸。'], ['是，字母的順序不影響', '直線和線段可以換順序。射線的第一個字母是端點，不能換。'], ['不是，射線 QP 的長度比較短', '射線往一邊一直延伸，沒有長度可以比。']],
  { figure: { type: 'geometry', alt: '三條橫線。上面是線段 AB，兩端各有一個圓點。中間是射線 CD，C 是端點，通過 D 以後有箭頭。下面是直線 EF，兩端都有箭頭。', data: { lines: [{ from: [0, 4], to: [6, 4], kind: 'segment' }, { from: [0, 2], to: [5, 2], kind: 'ray' }, { from: [1, 0], to: [5, 0], kind: 'line' }], points: [[0, 4, 'A'], [6, 4, 'B'], [0, 2, 'C'], [5, 2, 'D'], [1, 0, 'E'], [5, 0, 'F']] } } })
K('角和三角形的符號', ['兩條射線有同一個端點，就形成角。這個端點叫頂點。', '頂點是 B 的角寫成 ∠ABC，頂點的字母寫在中間。頂點 B 只有一個角時，可以寫成 ∠B。', '三個頂點是 A、B、C 的三角形，寫成 △ABC。'],
  ['圖中，D 在線段 BC 上。哪一個寫法和 ∠ABD 是同一個角？', 'D 在線段 BC 上，所以射線 BD 和射線 BC 是同一條。∠ABD 和 ∠ABC 的頂點相同，兩邊也相同。',
    '∠ABC', ['∠ADB', '中間的字母是 D，這個角的頂點在 D，不在 B。'], ['∠BAD', '中間的字母是 A，這個角的頂點在 A。'], ['∠ACB', '中間的字母是 C，這個角的頂點在 C。']],
  { figure: { type: 'polygon', alt: '三角形 ABC。D 在邊 BC 上，一條線段從 A 連到 D。', data: { shapes: [{ points: [[0, 0, 'B'], [9, 0, 'C'], [3, 6, 'A']], sides: [null, null, null] }], lines: [{ from: [3, 6], to: [5, 0, 'D'] }] } } })
K('垂直和中垂線', ['兩條直線相交成 90 度的角，叫互相垂直，交點叫垂足。直線 AB 和直線 CD 垂直，寫成 AB ⊥ CD。', '通過線段的中點，又和這條線段垂直的直線，叫這條線段的中垂線。兩個條件都要符合。'],
  ['直線 L 通過線段 AB 的中點 M，L 和 AB 的交角是 60 度。L 是不是線段 AB 的中垂線？', '中垂線有兩個條件：通過中點，而且和線段垂直。L 和 AB 的交角是 60 度，不是 90 度。',
    '不是，L 沒有和 AB 垂直', ['是，L 通過中點就可以了', '通過中點的直線有很多條。還要和線段垂直才是中垂線。'], ['是，L 把 AB 分成一樣長的兩段', '分成一樣長只代表通過中點。交角還要是直角。'], ['不是，中垂線要通過 A 點才可以', '中垂線通過的是中點 M，不是端點 A。']],
  { steps: ['線段 AB 長 10 公分。先找中點 M：AM = 10 ÷ 2 = 5 公分。', '通過 M 畫一條直線 L，讓 L 和線段 AB 的交角是 90 度。', 'L 通過中點，又和 AB 垂直，所以 L 是線段 AB 的中垂線。'] })
K('點到直線的距離', ['從直線外的 P 點，畫一條和直線垂直的線段，碰到直線的地方是垂足 H。', '線段 PH 的長度，叫 P 點到這條直線的距離。', 'P 連到直線上其他的點，線段都比 PH 長。所以距離是最短的那一段。'],
  ['圖中，線段 PH 和直線 AB 垂直。P 點到直線 AB 的距離是多少？', '距離要看和直線垂直的線段。線段 PH 和直線 AB 垂直，長 12 公分。',
    '12 公分', ['13 公分', '這是線段 PA 的長度。PA 是斜的，比垂直的線段長。'], ['15 公分', '這是線段 PB 的長度。PB 是斜的，比垂直的線段長。'], ['14 公分', '這是線段 AB 的長度。AB 在直線上，不是 P 到直線的距離。']],
  { figure: footFig(5, 9, 12, ['13 公分', '12 公分', '15 公分'], FOOT_ALT),
    steps: ['找出和直線 AB 垂直的線段：圖上有直角記號的是線段 PH。', '讀出線段 PH 的長度。', 'P 到直線 AB 的距離就是這個長度。'] })
K('常見的錯和用到的地方', ['常見的錯有三種：把斜的線段當成距離、把射線的兩個字母寫反、說直線有長度。', '量跳遠的成績、量人到牆壁的距離，都是在求點到直線的距離。', '量的時候，尺要和那條直線垂直。'],
  ['跳遠時，要量落地點到起跳線的距離。皮尺要怎麼拉？', '成績是落地點到起跳線的距離，所以皮尺要和起跳線垂直。斜著拉，量到的數會比較大。',
    '從落地點拉到起跳線，和起跳線垂直', ['從落地點拉到起跳時腳踩的位置', '腳踩的位置不在落地點的正後方時，這樣拉是斜的，量到的數比較大。'], ['從落地點拉到起跳線最左邊的端點', '這樣拉是斜的。距離要量垂直的那一段。'], ['沿著沙坑的邊緣拉到起跳線', '沙坑的邊緣不通過落地點，量到的不是落地點的距離。']])

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)
const TRI = [['A', 'B', 'C'], ['P', 'Q', 'R'], ['D', 'E', 'F']]
const CN = ['零', '一', '二', '三', '四', '五', '六']

// ---------- skill 1: points, lines, angles and their symbols ----------
T('s1.d1', 1, 1, false, rng => {
  const [A, B, Z] = rng.pick(TRI), a = rng.int(3, 12), b = rng.pick(range(3, 12).filter(v => v !== a)), find = rng.int(0, 2), all = a + b
  const given = [`線段 ${A}${B} 長 ${a} 公分，線段 ${B}${Z} 長 ${b} 公分。線段 ${A}${Z} 長幾公分？`,
    `線段 ${A}${Z} 長 ${all} 公分，線段 ${A}${B} 長 ${a} 公分。線段 ${B}${Z} 長幾公分？`,
    `線段 ${A}${Z} 長 ${all} 公分，線段 ${B}${Z} 長 ${b} 公分。線段 ${A}${B} 長幾公分？`][find]
  const ans = [all, b, a][find], known = [a, a, b][find]
  const last = find === 0 ? S('把兩段的長度加起來', `${a} + ${b} = ${all}。`, I(all, '公分'), '整段是兩個小段合起來。')
    : S('整段減掉已經知道的小段', `${all} − ${known} = ${ans}。`, I(ans, '公分'), '整段的長度減掉另一個小段的長度。')
  const errors = find === 0 ? [E('subtract', '兩段相減', Math.abs(a - b), '這是兩段的差。整段是兩段合起來，要用加的。', 1), E('one_part', '只寫了一段', a, '這只是其中一段的長度。還要加上另一段。', 1)]
    : [E('add', '把整段和小段相加', all + known, `線段 ${A}${Z} 已經是整段。要求的是它裡面的一小段，用減的。`, 1), E('whole', '寫成整段的長度', all, '這是整段的長度。題目問的是其中一小段。', 0)]
  return { params: { A, a, b, find }, ...item(`${A}、${B}、${Z} 三點在同一條直線上，${B} 在 ${A} 和 ${Z} 之間。${given}`, [
    S('找出哪一條線段是整段', `${B} 在 ${A} 和 ${Z} 之間，所以線段 ${A}${Z} 是整段，線段 ${A}${B} 和線段 ${B}${Z} 是它的兩個小段。`, C([`線段 ${A}${Z}`, `線段 ${A}${B}`, `線段 ${B}${Z}`], 0), `看哪一點在中間。兩端的點連成的線段最長。`, '三條線段裡，哪一條是整段？'),
    last],
  R(0, `為什麼線段 ${A}${Z} 是整段？`, [`${B} 在 ${A} 和 ${Z} 之間`, `線段 ${A}${Z} 的字母順序排在最後面`, `題目先寫 ${A}，最後才寫到 ${Z}`], `${B} 在 ${A} 和 ${Z} 之間，所以從 ${A} 走到 ${Z} 會經過 ${B}。線段 ${A}${Z} 等於線段 ${A}${B} 加上線段 ${B}${Z}。`),
  ['看圖上三個點的順序：中間的點把整段分成兩個小段。', '看題目要的是整段，還是其中一小段。'], errors,
  { type: 'geometry', alt: `線段 ${A}${Z}。${B} 在這條線段上，在 ${A} 和 ${Z} 之間。圖上沒有寫長度。`, data: { lines: [{ from: [0, 0], to: [all, 0], kind: 'segment' }], points: [[0, 0, A], [a, 0, B], [all, 0, Z]] } }) }
})
T('s1.d2.a', 1, 2, false, rng => {
  const kind = rng.int(0, 2), m = rng.int(3, 9), c = rng.pick(range(2, 9).filter(v => v !== m)), AB = 2 * m, AC = AB + c, MC = m + c
  const head = 'A、M、B、C 四點在同一條直線上，照這個順序排列。M 是線段 AB 的中點。'
  const q = [`線段 AB 長 ${AB} 公分，線段 BC 長 ${c} 公分。線段 MC 長幾公分？`,
    `線段 AM 長 ${m} 公分，線段 AC 長 ${AC} 公分。線段 BC 長幾公分？`,
    `線段 MC 長 ${MC} 公分，線段 BC 長 ${c} 公分。線段 AB 長幾公分？`][kind]
  const steps = [[S('用中點求線段 MB', `M 是線段 AB 的中點，MB = ${AB} ÷ 2 = ${m}。`, I(m), '中點把線段分成一樣長的兩段。', '線段 MB 長幾公分？'),
    S('把 MB 和 BC 加起來', `MC = MB + BC = ${m} + ${c} = ${MC}。`, I(MC, '公分'), '從 M 走到 C 會經過 B。')],
  [S('用中點求線段 AB', `M 是線段 AB 的中點，AB = ${m} × 2 = ${AB}。`, I(AB), '中點把線段分成一樣長的兩段，整條是其中一段的兩倍。', '線段 AB 長幾公分？'),
    S('從 AC 減掉 AB', `BC = AC − AB = ${AC} − ${AB} = ${c}。`, I(c, '公分'), '從 A 走到 C 會經過 B。')],
  [S('求線段 MB', `從 M 走到 C 會經過 B。MB = MC − BC = ${MC} − ${c} = ${m}。`, I(m), '線段 MC 減掉線段 BC。', '線段 MB 長幾公分？'),
    S('用中點求線段 AB', `M 是線段 AB 的中點，AB = MB × 2 = ${m} × 2 = ${AB}。`, I(AB, '公分'), '整條線段是中點到端點那一段的兩倍。')]][kind]
  const errors = [[E('no_half', '沒有取一半', AB + c, '這是線段 AC 的長度。M 在中點，要先把線段 AB 取一半。', 0), E('only_half', '只算到 MB', m, '這只是線段 MB。還要加上線段 BC。', 1)],
    [E('minus_half', '只減掉 AM', AC - m, '這是線段 MC 的長度。要減掉的是整條線段 AB。', 0), E('whole_ab', '寫成線段 AB', AB, '這是線段 AB 的長度。題目問的是線段 BC。', 1)],
    [E('no_double', '沒有乘以二', m, '這是線段 MB 的長度。線段 AB 是它的兩倍。', 1), E('double_mc', '把 MC 乘以二', 2 * MC, 'M 是線段 AB 的中點，不是線段 AC 的中點。要先減掉線段 BC。', 0)]][kind]
  return { params: { kind, m, c }, ...item(head + q, steps,
    R(0, 'M 是線段 AB 的中點。這句話告訴我們什麼？', ['線段 AM 和線段 MB 一樣長', '線段 AM 比線段 MB 短', 'M 到 B、C 兩點一樣遠'], '中點把線段分成一樣長的兩段。所以 AM = MB，而且 AB 是 AM 的 2 倍。C 不是線段 AB 的端點，和中點沒有關係。'),
    ['照順序畫出四個點，把已經知道的長度寫在圖上。', '中點左右的兩段一樣長。', '看要求的線段是由哪幾段合成，或是哪一段減掉哪一段。'], errors) }
})
// Straight routes with four places in order. Each kind of route has its own spacing.
const ROUTES = [
  { road: '公車路線', at: ['車站', '圖書館', '體育館', '動物園'], lo: 4, hi: 9, step: 100 },
  { road: '登山步道', at: ['登山口', '涼亭', '觀景台', '山頂'], lo: 4, hi: 12, step: 50 },
  { road: '河濱自行車道', at: ['租車站', '籃球場', '溜冰場', '碼頭'], lo: 3, hi: 8, step: 200 }]
T('s1.d2.b', 1, 2, true, rng => {
  const r = rng.pick(ROUTES), kind = rng.int(0, 2), [g1, g2, g3] = [0, 1, 2].map(() => r.step * rng.int(r.lo, r.hi)), [P1, P2, P3, P4] = r.at
  const x = g1 + g2, y = g2 + g3, all = g1 + g2 + g3
  const head = `一條筆直的${r.road}上，依序有${P1}、${P2}、${P3}、${P4}。`
  const q = [`${P1}到${P3}是 ${x} 公尺，${P2}到${P4}是 ${y} 公尺，${P2}到${P3}是 ${g2} 公尺。${P1}到${P4}是幾公尺？`,
    `${P1}到${P3}是 ${x} 公尺，${P2}到${P4}是 ${y} 公尺，${P1}到${P4}是 ${all} 公尺。${P2}到${P3}是幾公尺？`,
    `${P1}到${P4}是 ${all} 公尺，${P1}到${P2}是 ${g1} 公尺，${P3}到${P4}是 ${g3} 公尺。${P2}到${P3}是幾公尺？`][kind]
  const sum = S('把重疊的兩段加起來', `${x} + ${y} = ${x + y}。${P2}到${P3}這一段算了兩次。`, I(x + y), `${P1}到${P3}、${P2}到${P4}這兩段直接相加。`, `${P1}到${P3}、${P2}到${P4}，兩段加起來是幾公尺？`)
  const steps = [[sum, S('減掉多算的一段', `${x + y} − ${g2} = ${all}。`, I(all, '公尺'), `${P2}到${P3}算了兩次，要減掉一次。`)],
    [sum, S('減掉全長，剩下重疊的一段', `${x + y} − ${all} = ${g2}。多出來的就是算了兩次的那一段。`, I(g2, '公尺'), '兩段的和比全長多出來的部分，就是重疊的那一段。')],
    [S('把頭尾兩段加起來', `${g1} + ${g3} = ${g1 + g3}。`, I(g1 + g3), `${P1}到${P2}、${P3}到${P4}這兩段相加。`, `${P1}到${P2}、${P3}到${P4}，兩段加起來是幾公尺？`),
      S('全長減掉頭尾兩段', `${all} − ${g1 + g3} = ${g2}。`, I(g2, '公尺'), '全長減掉上一步的結果。')]][kind]
  const errors = [[E('no_overlap', '沒有減掉重疊', x + y, `${P2}到${P3}這一段被算了兩次，要減掉一次。`, 1), E('add_all', '三個數全部相加', x + y + g2, '重疊的那一段要減掉，不是再加一次。', 1)],
    [E('minus_one', '只用一段去減', all - x, `這是${P3}到${P4}的長度。題目問的是${P2}到${P3}。`, 1), E('minus_other', '只用一段去減', all - y, `這是${P1}到${P2}的長度。題目問的是${P2}到${P3}。`, 1), E('sum_only', '只把兩段相加', x + y, '這是兩段的和。還要減掉全長，才是重疊的那一段。', 1)],
    [E('one_end', '只減掉一段', all - g1, `這是${P2}到${P4}的長度。還要再減掉${P3}到${P4}。`, 1), E('other_end', '只減掉一段', all - g3, `這是${P1}到${P3}的長度。還要再減掉${P1}到${P2}。`, 1), E('ends', '寫成頭尾兩段的和', g1 + g3, '這是頭尾兩段的和。要用全長去減它。', 1)]][kind]
  const reason = kind === 2 ? R(1, `為什麼用全長減掉頭尾兩段，就是${P2}到${P3}？`, ['全長剛好由這三段接成', `${P2}和${P3}在整條路的正中間`, '頭尾兩段的長度相同'], `${P1}到${P4}的路，由${P1}到${P2}、${P2}到${P3}、${P3}到${P4}三段接成，沒有重疊。所以全長減掉頭尾兩段，就是中間那一段。`)
    : R(0, `${P1}到${P3}、${P2}到${P4}這兩段，哪一段路重疊了？`, [`${P2}到${P3}`, `${P1}到${P2}`, `${P3}到${P4}`], `${P1}到${P3}會經過${P2}到${P3}，${P2}到${P4}也會經過${P2}到${P3}。這一段在兩段裡都出現。`)
  return { params: { road: r.road, kind, g1, g2, g3 }, ...item(head + q, steps, reason,
    ['畫一條直線，照順序標出四個地點。', '把每個已知的距離畫成一段，看有沒有重疊。', '重疊的部分只能算一次。'], errors) }
})
const SETS = [['A', 'B', 'C', 'D', 'E', 'F'], ['P', 'Q', 'R', 'S', 'T', 'U']]
T('s1.d2.c', 1, 2, false, rng => {
  const kind = rng.int(0, 4), L = rng.pick(SETS), n = kind === 1 ? rng.int(2, 5) : rng.int(3, 6), pts = L.slice(0, n), pairs = n * (n - 1) / 2
  const down = range(1, n - 1).reverse().join(' + ')
  // points in a row on one line (kinds 0, 1); rays from O in order (kind 2)
  const rowFig = { type: 'geometry', alt: `一條橫的直線，上面從左到右有 ${pts.join('、')} 這些點。`, data: { lines: [{ from: [-1, 0], to: [2 * n - 1, 0], kind: 'line' }], points: pts.map((p, i) => [2 * i, 0, p]) } }
  const ends = pts.map((_, i) => { const t = (20 + 140 * i / (n - 1)) * Math.PI / 180; return [+(5 * Math.cos(t)).toFixed(2), +(5 * Math.sin(t)).toFixed(2)] })
  const raysFig = { type: 'geometry', alt: `從 O 點畫出幾條射線，從右到左依序通過 ${pts.join('、')}。`, data: { lines: ends.map(e => ({ from: [0, 0], to: e, kind: 'ray' })), points: [[0, 0, 'O'], ...ends.map((e, i) => [...e, pts[i]])] } }
  if (kind === 1) return { params: { kind, n, L: L[0] }, ...item(`一條直線上有 ${pts.join('、')} 共 ${n} 個點。端點是這些點，而且落在這條直線上的射線，一共有幾條？寫整數。`, [
    S('數一個點可以畫出幾條射線', `以 ${pts[0]} 為端點，可以沿著直線往左延伸，也可以往右延伸，是 2 條不同的射線。`, I(2), '射線只往一邊延伸。一條直線上有兩個方向。', `以 ${pts[0]} 為端點，沿著這條直線的射線有幾條？`),
    S('乘以點的個數', `每個點都有 2 條，${n} × 2 = ${2 * n}。`, I(2 * n, '條'), '每一個點都是兩條射線的端點。')],
  R(0, '同一個端點、同一條直線，為什麼算兩條不同的射線？', ['延伸的方向不同', '兩條射線的長度不一樣', '因為直線上還有其他的點'], '射線由端點和延伸的方向決定。端點相同，一條往左、一條往右，就是兩條不同的射線。'),
  ['射線有一個端點，只往一邊延伸。', '先數一個點有幾條，再看一共有幾個點。'],
  [E('one_each', '每個點只算一條', n, '每個點可以往兩個方向延伸，各是一條射線。', 0), E('as_segments', '數成線段的條數', pairs, '這是線段的條數。射線要看端點和方向。', 0), E('ends_once', '兩端的點只算一條', 2 * n - 2, '最左邊的點也可以往左延伸，最右邊的點也可以往右延伸。', 1)], rowFig) }
  if (kind === 4) {
    const xs = pts.map((_, i) => +(-5 + 10 * i / (n - 1)).toFixed(2)), [a, b] = pts, z = pts[n - 1]
    const fig = { type: 'polygon', alt: `三角形 O${a}${z}，O 在上面。邊 ${a}${z} 上從左到右有 ${pts.join('、')} 這些點，O 和每一個點各連一條線段。`, data: {
      shapes: [{ points: [[xs[0], 0, a], [xs[n - 1], 0, z], [0, 6, 'O']], sides: [null, null, null] }], lines: pts.slice(1, -1).map((name, i) => ({ from: [0, 6], to: [xs[i + 1], 0, name] })) } }
    return { params: { kind, n, L: L[0] }, ...item(`圖中，${pts.join('、')} 這 ${n} 個點在同一條直線上，從左到右排列。O 點和每一個點各連一條線段。圖裡一共有幾個三角形？寫整數。`, [
      S(`先數用到線段 O${a} 的三角形`, `${pts.slice(1).map(v => '△O' + a + v).join('、')}，有 ${n - 1} 個。`, I(n - 1), `線段 O${a} 可以和 O 連出的其他每一條線段，各圍成一個三角形。`, `用線段 O${a} 當一條邊的三角形有幾個？`),
      S('依序往後數，不重複，全部加起來', `接下來每換一條線段，新的三角形就少 1 個。${down} = ${pairs}。`, I(pairs, '個'), '數過的不要再數。每換一條線段，可以配的線段就少一條。')],
    R(1, `△O${a}${b} 和 △O${b}${a} 為什麼只算一個三角形？`, ['三個頂點相同，是同一個圖形', '兩個三角形的面積相同', `${a} 排在 ${b} 的前面`], `三角形用三個頂點來表示。△O${a}${b} 和 △O${b}${a} 的頂點都是 O、${a}、${b}，是同一個三角形。`),
    ['每個三角形都有一個頂點是 O，另外兩個頂點在直線上。', '先數用到最左邊那條線段的三角形，再數還沒數過的。', '把每一輪數到的個數加起來。'],
    [E('small_only', '只數最小的三角形', n - 1, '這只是相鄰兩條線段圍成的三角形。隔一條、隔兩條的線段也會圍成比較大的三角形。', 0),
      E('twice', '每一個都算了兩次', n * (n - 1), '同一個三角形算了兩次。頂點相同，就是同一個三角形。', 1),
      E('count', '寫成點的個數', n, '這是直線上的點的個數。題目問的是三角形的個數。', 0)], fig) }
  }
  const what = [`一條直線上有 ${pts.join('、')} 共 ${n} 個點。用這些點當端點的線段，一共有幾條？寫整數。`, '',
    `從 O 點畫出 ${n} 條射線，分別通過 ${pts.join('、')}，照這個順序排列。最外面兩條射線的夾角 ∠${pts[0]}O${pts[n - 1]} 比 180 度小。用其中兩條射線當邊的角，一共有幾個？寫整數。`,
    `平面上有 ${pts.join('、')} 共 ${n} 個點，其中任何三個點都不在同一條直線上。通過其中兩個點畫直線，一共可以畫出幾條不同的直線？寫整數。`][kind]
  const thing = ['線段', '', '角', '直線'][kind], unit = kind === 2 ? '個' : '條'
  const first = [`用 ${pts[0]} 和它右邊的點當端點：${pts.slice(1).map(p => '線段 ' + pts[0] + p).join('、')}，有 ${n - 1} 條。`, '',
    `用射線 O${pts[0]} 當一邊：${pts.slice(1).map(p => '∠' + pts[0] + 'O' + p).join('、')}，有 ${n - 1} 個。`,
    `通過 ${pts[0]} 和另一個點：${pts.slice(1).map(p => '直線 ' + pts[0] + p).join('、')}，有 ${n - 1} 條。`][kind]
  const ask = [`用 ${pts[0]} 和它右邊的點當端點的線段有幾條？`, '', `用射線 O${pts[0]} 當其中一邊的角有幾個？`, `通過 ${pts[0]} 和另一個點的直線有幾條？`][kind]
  const reason = [R(1, `數完 ${pts[0]} 以後，為什麼 ${pts[1]} 只要和它右邊的點配？`, [`線段 ${pts[1]}${pts[0]} 就是線段 ${pts[0]}${pts[1]}，已經數過`, `${pts[1]} 的左邊沒有別的點`, `線段只能從左邊畫到右邊`], `線段 ${pts[0]}${pts[1]} 和線段 ${pts[1]}${pts[0]} 是同一條。前面數 ${pts[0]} 的時候已經算過，不能再算一次。`), null,
    R(1, `∠${pts[0]}O${pts[1]} 和 ∠${pts[1]}O${pts[0]} 為什麼只算一個角？`, ['頂點相同，兩邊也相同', '因為兩個寫法的字母一樣多', `因為射線 O${pts[0]} 排在最前面`], `兩個寫法的頂點都是 O，兩邊都是射線 O${pts[0]} 和射線 O${pts[1]}，是同一個角。`),
    R(0, `通過 ${pts[0]} 和 ${pts[1]} 的直線，為什麼只有一條？`, ['通過兩個不同的點，剛好只能畫出一條直線', `${pts[0]} 和 ${pts[1]} 排在最前面`, '直線沒有端點，再畫也是同一條'], '通過兩個不同的點，剛好可以畫出一條直線。直線 ' + pts[0] + pts[1] + ' 和直線 ' + pts[1] + pts[0] + ' 是同一條。')][kind]
  return { params: { kind, n, L: L[0] }, ...item(what, [
    S(`先數用到 ${pts[0]} 的${thing}`, first, I(n - 1), `${pts[0]} 可以和其他每一個點各配一次。`, ask),
    S('依序往後數，不重複，全部加起來', `接下來每換一個點，新的${thing}就少 1 ${unit}。${down} = ${pairs}。`, I(pairs, unit), '數過的不要再數。每換一個點，可以配的點就少一個。')], reason,
  ['照順序數：先數用到第一個點的，再數用到第二個點、還沒數過的。', '同一對點只能算一次。', '把每一輪數到的個數加起來。'],
  [E('neighbours', '只數相鄰的', n - 1, kind === 2 ? '這只是相鄰兩條射線夾的角。隔一條、隔兩條的射線也會夾出角。' : kind === 0 ? '這只是相鄰兩點連成的線段。隔一個點、隔兩個點也可以連成線段。' : '這只是通過第一個點的直線。其他的點兩兩之間也可以畫直線。', 0),
    E('twice', '每一個都算了兩次', n * (n - 1), '同一對點算了兩次。換字母的順序，還是同一個圖形。', 1),
    E('count', '寫成點或射線的個數', n, kind === 2 ? '這是射線的條數。題目問的是角的個數。' : '這是點的個數。題目問的是' + thing + '的條數。', 0)], kind === 0 ? rowFig : kind === 2 ? raysFig : undefined) }
})
// Fan: O on top, A, B, C, D on one base line. Angles AOB = p, BOC = q, COD = r.
const fanFig = (p, q, r) => {
  const t = p + q + r, x = a => +(6 * Math.tan((a - t / 2) * Math.PI / 180)).toFixed(2)
  return { type: 'polygon', alt: '三角形 OAD，O 在上面。B、C 在邊 AD 上，從左到右是 A、B、C、D。O 連到 B，也連到 C。', data: {
    shapes: [{ points: [[x(0), 0, 'A'], [x(t), 0, 'D'], [0, 6, 'O']], sides: [null, null, null] }],
    lines: [{ from: [0, 6], to: [x(p), 0, 'B'] }, { from: [0, 6], to: [x(p + q), 0, 'C'] }] } }
}
const DEG = [15, 20, 25, 30, 35, 40]
T('s1.d3.a', 1, 3, false, rng => {
  const kind = rng.int(0, 2), p = rng.pick(DEG), q = rng.pick(DEG.filter(v => v !== p)), r = rng.pick(DEG.filter(v => v !== p && v !== q)), t = p + q + r, x = p + q, y = q + r
  const head = '圖中，B、C 在線段 AD 上，從左到右是 A、B、C、D。O 點和這四個點各連一條線段。'
  const q3 = [`∠AOC = ${x} 度，∠BOD = ${y} 度，∠AOD = ${t} 度。∠BOC 是幾度？`,
    `∠AOD = ${t} 度，∠AOB = ${p} 度，∠COD = ${r} 度。∠BOC 是幾度？`,
    `∠AOC = ${x} 度，∠BOD = ${y} 度，∠BOC = ${q} 度。∠AOD 是幾度？`][kind]
  const sum = S('把 ∠AOC 和 ∠BOD 加起來', `${x} + ${y} = ${x + y}。∠BOC 在兩個角裡都有，算了兩次。`, I(x + y), '這兩個角的度數直接相加。', '∠AOC 和 ∠BOD 的度數加起來是多少？')
  const steps = [[sum, S('減掉 ∠AOD', `${x + y} − ${t} = ${q}。多出來的就是算了兩次的 ∠BOC。`, I(q, '度'), '兩個角的和比整個大角多出來的部分，就是重疊的角。')],
    [S('把兩邊的角加起來', `∠AOB + ∠COD = ${p} + ${r} = ${p + r}。`, I(p + r), '∠AOB 和 ∠COD 的度數相加。', '∠AOB 和 ∠COD 的度數加起來是多少？'),
      S('用 ∠AOD 去減', `∠AOD 由 ∠AOB、∠BOC、∠COD 合成。${t} − ${p + r} = ${q}。`, I(q, '度'), '整個大角減掉兩邊的角。')],
    [sum, S('減掉多算的 ∠BOC', `${x + y} − ${q} = ${t}。`, I(t, '度'), '重疊的角算了兩次，要減掉一次。')]][kind]
  const errors = [[E('sum_only', '只把兩個角相加', x + y, '這是兩個角的和。還要減掉整個大角。', 1), E('side_left', '寫成旁邊的角', t - y, '這是 ∠AOB 的度數。題目問的是中間的 ∠BOC。', 1), E('side_right', '寫成旁邊的角', t - x, '這是 ∠COD 的度數。題目問的是中間的 ∠BOC。', 1)],
    [E('minus_left', '只減掉一個角', t - p, '這是 ∠BOD 的度數。還要再減掉 ∠COD。', 1), E('minus_right', '只減掉一個角', t - r, '這是 ∠AOC 的度數。還要再減掉 ∠AOB。', 1), E('sides', '寫成兩邊的和', p + r, '這是兩邊的角加起來的度數。要用整個大角去減它。', 1)],
    [E('no_overlap', '沒有減掉重疊', x + y, '∠BOC 在兩個角裡都有，被算了兩次，要減掉一次。', 1), E('add_all', '三個角全部相加', x + y + q, '重疊的角要減掉，不是再加一次。', 1)]][kind]
  const reason = kind === 1 ? R(1, '∠AOD 可以分成哪幾個角？', ['∠AOB、∠BOC、∠COD', '∠AOC、∠BOD', '∠AOB、∠BOD、∠COD'], 'B、C 把 ∠AOD 分成三個不重疊的角：∠AOB、∠BOC、∠COD。∠AOC 和 ∠BOD 有重疊，不能直接拿來分。')
    : R(0, '∠AOC 和 ∠BOD 重疊的部分是哪一個角？', ['∠BOC', '∠AOB', '∠COD'], '∠AOC 由 ∠AOB 和 ∠BOC 合成，∠BOD 由 ∠BOC 和 ∠COD 合成。兩個角裡都有 ∠BOC。')
  return { params: { kind, p, q, r }, ...item(head + q3, steps, reason,
    ['角的符號中間的字母是頂點。這一題的角，頂點都是 O。', '看每個角是由哪幾個小角合成。', '重疊的小角只能算一次。'], errors, fanFig(p, q, r)) }
})
// Straight paths with a midpoint and a quarter point. Each place has its own length range (a multiple of 4).
const PATHS = [
  { road: '步道', A: '起點', B: '終點', M: '涼亭', C: '飲水機', lo: 10, hi: 30, step: 40 },
  { road: '吊橋', A: '橋頭', B: '橋尾', M: '觀景平台', C: '解說牌', lo: 10, hi: 30, step: 8 },
  { road: '自行車道', A: '起點', B: '終點', M: '休息站', C: '打氣站', lo: 10, hi: 30, step: 200 }]
T('s1.d3.b', 1, 3, true, rng => {
  const w = rng.pick(PATHS), kind = rng.int(0, 2), L = w.step * rng.int(w.lo, w.hi), half = L / 2, quarter = L / 4
  if (kind === 2) {
    const x = w.step / 4 * 2 * rng.int(3, 2 * w.lo - 3), rest = L - x
    return { params: { road: w.road, kind, L, x }, ...item(`一條筆直的${w.road}，${w.A} A 到${w.B} B 長 ${L} 公尺。P 點在線段 AB 上，離 A 點 ${x} 公尺。${w.M} M 在線段 AP 的中點，${w.C} N 在線段 PB 的中點。M 到 N 是幾公尺？`, [
      S('求線段 MP', `M 是線段 AP 的中點，MP = ${x} ÷ 2 = ${x / 2}。`, I(x / 2), '線段 AP 的一半。', '線段 MP 長幾公尺？'),
      S('求線段 PN', `PB = ${L} − ${x} = ${rest}。N 是線段 PB 的中點，PN = ${rest} ÷ 2 = ${rest / 2}。`, I(rest / 2), '先算線段 PB，再取一半。', '線段 PN 長幾公尺？'),
      S('把 MP 和 PN 加起來', `MN = ${x / 2} + ${rest / 2} = ${half}。`, I(half, '公尺'), '從 M 走到 N 會經過 P。')],
    R(2, 'P 點換到線段 AB 上別的位置，M 到 N 的距離會改變嗎？', ['不會，MN 是全長的一半', '不會，MN 和線段 AB 一樣長', '會，P 要在中點才會是全長的一半'], 'MN = AP 的一半 + PB 的一半 = AB 的一半。不管 P 在線段 AB 上的哪裡，MN 都是全長的一半。'),
    ['M 和 N 各是哪一條線段的中點？先分清楚。', '中點到端點的長度，是那條線段的一半。', '從 M 走到 N 會經過 P，把兩小段加起來。'],
    [E('first_half', '只算了一段', x / 2, '這只是線段 MP。還要加上線段 PN。', 2), E('second_half', '只算了一段', rest / 2, '這只是線段 PN。還要加上線段 MP。', 2), E('whole', '寫成全長', L, '這是線段 AB 的長度。M 和 N 都不在端點上。', 0), E('ap', '寫成線段 AP', x, '這是線段 AP 的長度。題目問的是 M 到 N。', 0)]) }
  }
  const head = `一條筆直的${w.road}，${w.A} A 到${w.B} B 是線段 AB。${w.M} M 在線段 AB 的中點，${w.C} C 在線段 MB 的中點。`
  const fwd = kind === 0
  return { params: { road: w.road, kind, L }, ...item(head + (fwd ? `線段 AB 長 ${L} 公尺。從 A 走到 C 是幾公尺？` : `線段 CB 長 ${quarter} 公尺。線段 AB 長幾公尺？`), fwd ? [
    S('求線段 AM', `M 是線段 AB 的中點，AM = ${L} ÷ 2 = ${half}。`, I(half), '線段 AB 的一半。', '線段 AM 長幾公尺？'),
    S('求線段 MC', `MB 也是 ${half} 公尺。C 是線段 MB 的中點，MC = ${half} ÷ 2 = ${quarter}。`, I(quarter), '線段 MB 的一半。', '線段 MC 長幾公尺？'),
    S('把 AM 和 MC 加起來', `AC = ${half} + ${quarter} = ${half + quarter}。`, I(half + quarter, '公尺'), '從 A 走到 C 會經過 M。')] : [
    S('求線段 MB', `C 是線段 MB 的中點，MB = ${quarter} × 2 = ${half}。`, I(half), '線段 MB 是線段 CB 的兩倍。', '線段 MB 長幾公尺？'),
    S('求線段 AB', `M 是線段 AB 的中點，AB = ${half} × 2 = ${L}。`, I(L, '公尺'), '線段 AB 是線段 MB 的兩倍。')],
  fwd ? R(1, 'C 是線段 MB 的中點。線段 MC 是線段 AB 的幾分之幾？', ['四分之一', '二分之一', '三分之一'], '線段 MB 是線段 AB 的一半。線段 MC 又是線段 MB 的一半，所以是線段 AB 的四分之一。')
    : R(0, '為什麼要先求線段 MB，再求線段 AB？', ['C 是線段 MB 的中點，只能先推出 MB', '線段 MB 比線段 CB 更靠近 A 點，要先算靠近 A 的', '題目裡 M 寫在 C 的前面'], '題目說 C 在線段 MB 的中點，所以 CB 只能先推出 MB。M 才是線段 AB 的中點，再用 MB 推出 AB。'),
  ['畫一條線段 AB，先標中點 M，再標線段 MB 的中點 C。', '每一個中點，都把它所在的線段分成一樣長的兩段。', fwd ? '從 A 走到 C 會經過 M。' : '由小段往大段推：先求線段 MB。'],
  fwd ? [E('half', '只算到 M', half, '這是線段 AM 的長度。C 在 M 的後面，還要加上線段 MC。', 2), E('quarter', '寫成線段 MC', quarter, '這是線段 MC 的長度。題目問的是 A 到 C。', 2), E('whole', '寫成全長', L, 'C 不在終點。C 在線段 MB 的中點。', 1)]
    : [E('double', '只乘了一次二', half, '這是線段 MB 的長度。線段 AB 還要再乘以二。', 1), E('triple', '當成三段', quarter * 3, '這是線段 AC 的長度。線段 AB 是四段這樣的長度。', 1)]) }
})
B('s1.b1', 1, 1, false, item('哪一個是「射線 AB」？', [
  S('找出端點', '射線的第一個字母是端點。射線 AB 的端點是 A。', C(['A 點', 'B 點', 'A 點和 B 點'], 0), '射線只有一個端點，寫在前面。', '射線 AB 的端點是哪一點？'),
  S('找出延伸的方向', '從 A 出發，通過 B，再一直延伸下去。', C(['從 A 出發，通過 B，一直延伸', '從 B 出發，通過 A，一直延伸', '從 A 到 B 就停止', '通過 A 和 B，兩邊都一直延伸'], 0))],
R(0, '射線 AB 的第一個字母 A 代表什麼？', ['射線的端點', '射線通過的點裡，離我們最近的一點', '射線延伸過去的方向'], '射線用兩個字母表示：第一個字母是端點，第二個字母是射線通過的另一點，表示方向。'),
['射線只有一個端點。', '第一個字母是端點，第二個字母表示往哪邊延伸。'],
[E('reversed', '端點和方向寫反', 1, '這是射線 BA。射線 AB 的端點是 A。', 0), E('segment', '當成線段', 2, '到 B 就停止的是線段 AB。射線通過 B 以後還會延伸。', 1), E('line', '當成直線', 3, '兩邊都延伸的是直線 AB。射線只往一邊延伸。', 1)]))
B('s1.b2', 1, 2, false, item('圖中，D 在線段 BC 上。下面哪些說法是對的？選出全部。', [
  S('數頂點是 A 的角', '頂點是 A 的角有 ∠BAD、∠DAC、∠BAC，一共 3 個。', I(3), '線段 AD 把 A 的角分成兩個小角，再加上整個大角。', '頂點是 A 的角有幾個？'),
  S('一句一句判斷', '頂點 A 有三個角，所以 ∠A 不清楚是哪一個。D 在線段 BC 上，∠ABD 和 ∠ABC 是同一個角。圖裡有 △ABC、△ABD、△ADC 三個三角形。∠ADB 的頂點是 D，不是 B。', M(['只寫 ∠A，看不出是哪一個角', '∠ABD 和 ∠ABC 是同一個角', '圖裡一共有 3 個三角形', '∠ADB 的頂點是 B', '線段 AD 是 △ABC 的一條邊'], [0, 1, 2]))],
R(0, '什麼時候可以只用一個字母表示角？', ['那個頂點只有一個角的時候', '角的度數比 90 度小的時候', '頂點的字母是 A 的時候'], '用一個字母表示角，是用頂點來代表。同一個頂點有好幾個角時，就要用三個字母寫清楚。'),
['角的符號裡，中間的字母是頂點。', '同一個頂點有幾個角？一個一個數。', '三角形的邊，是連接兩個頂點的線段。'],
[E('vertex', '看錯頂點的位置', [0, 1, 3], '∠ADB 中間的字母是 D，頂點在 D。另外，再數一次圖裡的三角形。', 1), E('edge', '把 AD 當成 △ABC 的邊', [0, 1, 4], '△ABC 的三條邊是線段 AB、BC、CA。另外，再數一次圖裡的三角形。', 1), E('same_angle', '沒看出同一個角', [0, 2, 3], '∠ADB 的頂點在 D。另外，射線 BD 和射線 BC 是同一條。', 1)],
{ type: 'polygon', alt: '三角形 ABC。D 在邊 BC 上，一條線段從 A 連到 D。', data: { shapes: [{ points: [[0, 0, 'B'], [9, 0, 'C'], [3, 6, 'A']], sides: [null, null, null] }], lines: [{ from: [3, 6], to: [5, 0, 'D'] }] } }))
B('s1.b3', 1, 2, true, item('小明在筆記上寫：「直線 AB 長 5 公分。」這句話哪裡要修改？', [
  S('想直線有沒有端點', '直線兩邊一直延伸，沒有端點。', C(['沒有端點', '有一個端點', '有兩個端點'], 0), '直線往兩邊一直延伸。', '直線有幾個端點？'),
  S('選出要修改的地方', '沒有端點就量不出長度。有兩個端點的線段才有長度，要改成「線段 AB 長 5 公分」。', C(['直線沒有長度，要改成線段 AB', '直線的長度要用公尺當單位', 'A 和 B 的順序要對調', '直線 AB 要改成射線 AB'], 0))],
R(1, '為什麼線段可以量長度，直線不行？', ['線段有兩個端點，直線沒有端點', '線段畫得比較短，直線畫得比較長', '線段是用尺畫的，直線不是'], '長度是從一個端點量到另一個端點。直線沒有端點，一直延伸，所以沒有長度。'),
['想一想：直線、線段、射線各有幾個端點？', '要量長度，需要從一個端點量到另一個端點。'],
[E('unit', '以為是單位的問題', 1, '換單位以後，直線還是沒有端點，一樣量不出長度。', 1), E('order', '以為是字母順序', 2, '直線 AB 和直線 BA 是同一條。問題不在順序。', 1), E('ray', '改成射線', 3, '射線只有一個端點，另一邊一直延伸，也沒有長度。', 0)]))
B('s1.b4', 1, 3, false, item('A、B 是不同的兩個點。下面哪些說法是對的？選出全部。', [
  S('數射線 AB 和射線 BA 的端點', '射線 AB 的端點是 A，射線 BA 的端點是 B，是 2 條不同的射線。', I(2), '第一個字母是端點。兩種寫法的端點相同嗎？', '射線 AB 和射線 BA 是幾條不同的射線？'),
  S('一句一句判斷', '線段和直線換字母的順序，還是同一個圖形。射線不行。∠ABC 和 ∠CBA 的頂點都是 B，兩邊也相同。△ABC 和 △BCA 的三個頂點相同。', M(['線段 AB 和線段 BA 是同一條線段', '射線 AB 和射線 BA 是同一條射線', '直線 AB 和直線 BA 是同一條直線', '∠ABC 和 ∠CBA 是同一個角', '∠ABC 和 ∠ACB 是同一個角'], [0, 2, 3]))],
R(1, '∠ABC 和 ∠ACB 為什麼不是同一個角？', ['中間的字母不同，頂點不同', '兩個角的度數相加不是 180 度', '字母的個數一樣，但第一個字母相同'], '∠ABC 的頂點是 B，∠ACB 的頂點是 C。頂點不同，就是不同的角。'),
['射線要看端點和方向。', '角要看中間的字母，也就是頂點。', '線段、直線、三角形換字母的順序，圖形不變。'],
[E('ray_same', '以為射線可以換順序', [0, 1, 2], '射線 AB 的端點是 A，射線 BA 的端點是 B，不是同一條。另外，還有一句對的沒選到。', 0), E('angle_any', '以為三個字母相同就是同一個角', [0, 2, 4], '角要看中間的字母。∠ACB 的頂點是 C。另外，還有一句對的沒選到。', 1), E('ray_and_angle', '射線和角都看錯', [1, 3, 4], '射線不能換順序；角要看中間的字母。再一句一句檢查。', 1)]))

// ---------- skill 2: perpendicular lines, perpendicular bisectors and the distance from a point to a line ----------
// [offset along the line, distance, slanted length]: right triangles with whole-number sides.
const TRIPLES = [[5, 12, 13], [9, 12, 15], [16, 12, 20], [35, 12, 37], [6, 8, 10], [15, 8, 17], [8, 15, 17], [20, 15, 25], [36, 15, 39], [7, 24, 25], [10, 24, 26], [18, 24, 30], [32, 24, 40],
  [15, 20, 25], [21, 20, 29], [12, 9, 15], [12, 16, 20], [30, 16, 34], [24, 10, 26], [8, 6, 10]]
// Pairs of triples with the same distance and different offsets: a point P above a line AB. Very flat triangles are left out (labels collide).
const FEET = TRIPLES.flatMap(s => TRIPLES.filter(t => t[1] === s[1] && t[0] !== s[0] && Math.max(s[0], t[0]) <= 3 * Math.min(s[0], t[0]) + 6 && 3 * s[1] >= s[0] + t[0]).map(t => [s, t]))
T('s2.d1', 2, 1, false, rng => {
  const [[x1, h, c1], [x2, , c2]] = rng.pick(FEET)
  return { params: { x1, x2, h }, ...item(`圖中，H 在直線 AB 上，PH ⊥ AB。線段 PA 長 ${c1} 公分，線段 PH 長 ${h} 公分，線段 PB 長 ${c2} 公分。P 點到直線 AB 的距離是幾公分？`, [
    S('找出和直線 AB 垂直的線段', '⊥ 是垂直的符號。PH ⊥ AB 表示線段 PH 和直線 AB 垂直。圖上 H 的地方有直角記號。', C(['線段 PH', '線段 PA', '線段 PB'], 0), '看圖上哪裡有直角記號。', '從 P 畫出的三條線段，哪一條和直線 AB 垂直？'),
    S('寫出這條線段的長度', `P 點到直線 AB 的距離是線段 PH 的長度，${h} 公分。`, I(h, '公分'), '距離是垂直的那條線段的長度。')],
  R(1, '為什麼不用線段 PA 或線段 PB 的長度？', ['它們沒有和直線 AB 垂直，比線段 PH 長', 'A 和 B 是直線的端點', '它們的長度不一樣，沒辦法選'], '點到直線的距離，是垂直的那條線段的長度，也是 P 連到直線上各點的線段裡最短的。PA 和 PB 是斜的，都比 PH 長。'),
  ['點到直線的距離，要看和直線垂直的線段。', '在圖上找直角記號。'],
  [E('slant_a', '用了斜的線段', c1, '這是線段 PA 的長度。PA 沒有和直線 AB 垂直。', 0), E('slant_b', '用了斜的線段', c2, '這是線段 PB 的長度。PB 沒有和直線 AB 垂直。', 0), E('base', '寫成線段 AB 的長度', x1 + x2, '這是 A 到 B 的長度。題目問的是 P 到直線的距離。', 0)],
  footFig(x1, x2, h, [c1 + ' 公分', h + ' 公分', c2 + ' 公分'], FOOT_ALT)) }
})
T('s2.d2.a', 2, 2, false, rng => {
  const kind = rng.int(0, 2)
  if (kind === 0) {
    const m = rng.int(3, 14)
    return { params: { kind, m }, ...item(`直線 L 是線段 AB 的中垂線，L 和線段 AB 交於 M 點。線段 MB 長 ${m} 公分。線段 AB 長幾公分？`, [
      S('想中垂線通過哪裡', '中垂線通過線段的中點，所以 M 是線段 AB 的中點。', C(['線段 AB 的中點', '線段 AB 的端點 A', '線段 AB 上的任何一點'], 0), '中垂線有兩個條件。其中一個和線段的位置有關。', '中垂線通過線段 AB 的哪裡？'),
      S('把 MB 乘以 2', `M 是中點，AM = MB = ${m}。AB = ${m} × 2 = ${2 * m}。`, I(2 * m, '公分'), '中點兩邊的線段一樣長。')],
    R(0, '中垂線的「中」，代表什麼？', ['通過線段的中點', '畫在兩條直線的中間', '長度是線段的一半'], '中垂線的「中」是通過中點，「垂」是和線段垂直。兩個條件都要符合。'),
    ['中垂線通過線段的中點，而且和線段垂直。', '中點把線段分成一樣長的兩段。'],
    [E('same', '沒有乘以二', m, '這是線段 MB 的長度。線段 AB 是 AM 和 MB 合起來。', 1), E('square', '把兩段相乘', m * m, 'AM 和 MB 要相加，不是相乘。', 1)]) }
  }
  if (kind === 1) {
    const y = rng.int(3, 9), d = rng.int(1, 5), x = y + 2 * d
    return { params: { kind, x, y }, ...item(`直線 L 和線段 AB 垂直，交點是 N。線段 AN 長 ${x} 公分，線段 NB 長 ${y} 公分。把直線 L 往 A 的方向平行移動幾公分，L 才會變成線段 AB 的中垂線？`, [
      S('求線段 AB', `AB = AN + NB = ${x} + ${y} = ${x + y}。`, I(x + y), '把線段 AN 和線段 NB 加起來。', '線段 AB 長幾公分？'),
      S('求中點離 A 多遠', `中點 M 離 A 是 ${x + y} ÷ 2 = ${(x + y) / 2}。`, I((x + y) / 2), '線段 AB 的一半。', '線段 AB 的中點離 A 點幾公分？'),
      S('算 N 和中點差多少', `N 離 A 是 ${x} 公分，中點離 A 是 ${(x + y) / 2} 公分。${x} − ${(x + y) / 2} = ${d}。`, I(d, '公分'), '用線段 AN 的長度，減掉中點到 A 的長度。')],
    R(2, '直線 L 已經和線段 AB 垂直。為什麼還不是中垂線？', ['交點 N 不是線段 AB 的中點', '垂直的直線不能當中垂線', 'L 要通過端點 A，才能算是線段 AB 的中垂線'], '中垂線要通過中點，也要和線段垂直。L 只符合垂直。AN 和 NB 不一樣長，所以 N 不是中點。'),
    ['中垂線要通過線段的中點。先找中點在哪裡。', '算出線段 AB 的長度，再取一半。', '比一比 N 和中點的位置。'],
    [E('no_half', '直接相減', x - y, '這是兩段的差。直線 L 移動時，一段變短、另一段同時變長。', 2), E('middle', '寫成中點的位置', (x + y) / 2, '這是中點到 A 的長度。題目問的是 L 要移動多少。', 2), E('short', '寫成較短的一段', y, '這是線段 NB 的長度。題目問的是 L 要移動多少。', 0)]) }
  }
  const m = rng.int(3, 8), n = m + rng.int(2, 7)
  return { params: { kind, m, n }, ...item(`C、A、B、D 四點在同一條直線上，照這個順序排列。直線 L 是線段 AB 的中垂線，也是線段 CD 的中垂線，L 和這條直線交於 M 點。線段 AB 長 ${2 * m} 公分，線段 CD 長 ${2 * n} 公分。線段 CA 長幾公分？`, [
    S('求線段 MC', `L 是線段 CD 的中垂線，M 是線段 CD 的中點。MC = ${2 * n} ÷ 2 = ${n}。`, I(n), '線段 CD 的一半。', '線段 MC 長幾公分？'),
    S('求線段 MA', `L 是線段 AB 的中垂線，M 也是線段 AB 的中點。MA = ${2 * m} ÷ 2 = ${m}。`, I(m), '線段 AB 的一半。', '線段 MA 長幾公分？'),
    S('把 MC 減掉 MA', `A 在 C 和 M 之間。CA = MC − MA = ${n} − ${m} = ${n - m}。`, I(n - m, '公分'), '從 C 走到 M 會經過 A。')],
  R(1, 'M 為什麼同時是線段 AB 和線段 CD 的中點？', ['中垂線通過線段的中點', '兩條線段的長度相同', 'M 排在字母的中間'], 'L 是線段 AB 的中垂線，所以通過線段 AB 的中點。L 也是線段 CD 的中垂線，所以也通過線段 CD 的中點。L 和這條直線只有一個交點 M。'),
  ['中垂線通過線段的中點。這裡 M 是兩條線段的中點。', '分別算出 M 到 C、M 到 A 的長度。', '照順序畫出 C、A、M、B、D，看線段 CA 是哪一段減哪一段。'],
  [E('no_half', '沒有取一半', 2 * n - 2 * m, '這是兩條線段的差。多出來的部分分在左右兩邊，左邊只有一半。', 2), E('mc', '寫成線段 MC', n, '這是線段 MC 的長度。還要減掉線段 MA。', 2), E('ma', '寫成線段 MA', m, '這是線段 MA 的長度。題目問的是線段 CA。', 2)]) }
})
// Places where someone walks to a straight edge. hs: realistic distances for that place (metres).
const EDGES = [
  { who: '小安站在草地上的 P 點', line: '河岸', mark: '碼頭', hs: [12, 15, 16, 20, 24] },
  { who: '小美站在田裡的 P 點', line: '公路', mark: '公車站牌', hs: [8, 9, 10, 12] },
  { who: '小明站在沙灘上的 P 點', line: '海岸線', mark: '救生站', hs: [15, 16, 20, 24] },
  { who: '小安站在操場上的 P 點', line: '圍牆', mark: '側門', hs: [6, 8, 9, 10] }]
T('s2.d2.b', 2, 2, true, rng => {
  const e = rng.pick(EDGES), [x, h, c] = rng.pick(TRIPLES.filter(t => e.hs.includes(t[1]))), kind = rng.int(0, 2)
  const head = `${e.who}，前面有一條筆直的${e.line}。從 P 點朝${e.line}垂直走 ${h} 公尺，會到${e.line}上的 H 點。${e.mark}也在${e.line}上，離 H 點 ${x} 公尺。從 P 點直線走到${e.mark}是 ${c} 公尺。`
  const q = [`從 P 點直線走到${e.mark}，比「先走到 H 點，再沿著${e.line}走到${e.mark}」少走幾公尺？`,
    `從 P 點走到${e.line}再走回 P 點，最少要走幾公尺？`,
    `從 P 點直線走到${e.mark}的路，比 P 點到${e.line}的距離多幾公尺？`][kind]
  const dist = S(`找出 P 點到${e.line}的距離`, `線段 PH 和${e.line}垂直，所以 P 點到${e.line}的距離是 ${h} 公尺。`, I(h), '距離是垂直走的那一段。', `P 點到${e.line}的距離是幾公尺？`)
  const steps = [[S('算出先垂直走、再沿著邊走的路', `${h} + ${x} = ${h + x}。`, I(h + x), `垂直走的一段，加上沿著${e.line}走的一段。`, `先走到 H 點，再走到${e.mark}，一共幾公尺？`),
    S('減掉直線走的路', `${h + x} − ${c} = ${h + x - c}。`, I(h + x - c, '公尺'), '用上一步的結果減掉直線走的長度。')],
  [dist, S('來回一趟，乘以 2', `最短的路是垂直走。${h} × 2 = ${2 * h}。`, I(2 * h, '公尺'), '去和回各走一次最短的路。')],
  [dist, S('用直線走的路去減', `${c} − ${h} = ${c - h}。`, I(c - h, '公尺'), `直線走到${e.mark}的長度，減掉上一步的結果。`)]][kind]
  const errors = [[E('no_minus', '沒有減', h + x, '這是先垂直走、再沿著邊走的全部長度。題目問的是少走多少。', 1), E('minus_h', '只和垂直的一段比', c - h, '要比的是兩條都走到同一個地方的路。垂直那一段只走到 H 點。', 0), E('minus_x', '只和沿著邊的一段比', c - x, '要比的是兩條都走到同一個地方的路。只沿著邊走的那一段不是從 P 點出發。', 0)],
    [E('slant', '用了斜的路', 2 * c, `走到${e.mark}的路是斜的，不是最短的。`, 0), E('one_way', '只算單程', h, '這是走過去的長度。題目問的是來回一趟。', 1), E('triangle', '繞了一圈', h + x + c, '題目問的是走到邊上再走回來，最少要走多少。', 0)],
    [E('minus_x', '減掉沿著邊的長度', c - x, `${x} 公尺是沿著${e.line}量的，不是 P 點到${e.line}的距離。`, 0), E('distance', '只寫了距離', h, `這是 P 點到${e.line}的距離。題目問的是多幾公尺。`, 1), E('add', '把兩段相加', c + h, '題目問的是多幾公尺，要用減的。', 1)]][kind]
  const reason = kind === 0 ? R(1, `為什麼直線走到${e.mark}會比較短？`, ['兩點之間，直線的路最短', `因為${e.mark}離 H 點很近`, '斜著走的時候，每一步可以跨得比較大'], `從 P 點到${e.mark}，直線走是一條線段。先到 H 點再轉彎，走的是兩條線段，合起來比較長。`)
    : R(0, `P 點到${e.line}的距離，為什麼是垂直走的那一段？`, ['垂直的線段最短', `因為 H 點比${e.mark}更靠近${e.line}的起點`, `因為垂直走的時候不會經過${e.mark}`], `從 P 點連到${e.line}上的每一個點，垂直的那條線段最短。點到直線的距離就是這個最短的長度。`)
  return { params: { line: e.line, x, h, kind }, ...item(head + q, steps, reason,
    ['畫出 P 點、H 點和另一個地點，連成一個三角形。', '垂直走的那一段，才是 P 點到那條邊的距離。', '看題目要比的是哪兩條路。'], errors) }
})
const SCALE = [1, 2, 5, 10]
T('s2.d2.c', 2, 2, false, rng => {
  const flat = rng.int(0, 1) === 1, far = rng.int(0, 1) === 1, k = rng.int(2, 5), s = rng.pick(SCALE), len = flat ? 10 : 8, wide = flat ? 8 : 10
  // the line sits one or two cells from the edge; P is k cells away from it
  const at = far ? wide - rng.int(1, 2) : rng.int(1, 2), pk = far ? at - k : at + k, t = rng.int(3, len - 3), o1 = rng.int(1, Math.min(3, t - 1)), o2 = rng.int(1, Math.min(3, len - 1 - t))
  const pt = (along, across, name) => flat ? [along, across, name] : [across, along, name]
  const side = flat ? (far ? '下方' : '上方') : (far ? '左邊' : '右邊')
  // the alt gives positions in Chinese numerals, so the reader can count the cells without seeing the figure
  const zh = n => '零一二三四五六七八九十'[n], edge = flat ? '下' : '左'
  const where = flat ? (far ? ['左上方', '右上方'] : ['左下方', '右下方']) : (far ? ['右下方', '右上方'] : ['左下方', '左上方'])
  const fig = { type: 'grid', alt: `格子圖，橫的有十格，直的有八格。粗線是直線 L，是${flat ? '橫' : '直'}的，離格子圖的${edge}邊界${zh(at)}格。P 點在 L 的${side}，離${edge}邊界${zh(pk)}格。甲、乙兩點在 L 上，甲在 P 的${where[0]}，乙在 P 的${where[1]}。`, data: { cols: 10, rows: 8,
    shapes: [{ points: [pt(0, at), pt(len, at)].map(p => p.slice(0, 2)), open: true }], points: [pt(t, pk, 'P'), pt(t - o1, at, '甲'), pt(t + o2, at, '乙')] } }
  return { params: { flat, far, k, s, t, at, o1, o2 }, ...item(`格子圖上，每一格的邊長代表 ${s} 公尺。粗線是直線 L，甲、乙兩點在 L 上。P 點到直線 L 的距離是幾公尺？`, [
    S('數垂直方向的格數', `從 P 點沿著格線、垂直走到直線 L，要走 ${k} 格。`, I(k), '格線和直線 L 垂直。沿著格線走，不要斜著走。', '從 P 點垂直走到直線 L，要走幾格？'),
    S('換成公尺', `每一格代表 ${s} 公尺。${k} × ${s} = ${k * s}。`, I(k * s, '公尺'), '格數乘以每一格代表的長度。')],
  R(0, '為什麼不數 P 點到甲點、乙點的格線？', ['P 連到甲、乙的線段沒有和 L 垂直', '甲、乙兩點不在格線的交點上，沒辦法沿著格線數', '甲、乙兩點離 P 點比較近'], '距離要量和直線 L 垂直的線段。甲、乙都不在 P 點的正對面，P 連到它們的線段是斜的，比較長。'),
  ['先找 P 點正對面、直線 L 上的那個點。', '沿著格線數格數，再看每一格代表多長。'],
  [E('cells', '只寫格數', k, '這是格數。每一格代表的長度不是一公尺，要再換算。', 1), E('to_first', '走到甲點', (k + o1) * s, '這是沿著格線走到甲點的長度。甲點不在 P 點的正對面。', 0), E('to_second', '走到乙點', (k + o2) * s, '這是沿著格線走到乙點的長度。乙點不在 P 點的正對面。', 0)], fig) }
})
// Quadrilateral ACBD with perpendicular diagonals AB and CD meeting at O; E on side AC with angle AOE = x.
const crossFig = x => {
  const rad = x * Math.PI / 180, r = 5 / (Math.cos(rad) + 1.25 * Math.sin(rad)), e = [+(-r * Math.cos(rad)).toFixed(2), +(r * Math.sin(rad)).toFixed(2), 'E']
  return { type: 'polygon', alt: '四邊形 ACBD。對角線 AB 是橫的，對角線 CD 是直的，兩條畫成虛線，交點是 O。C 在上面，D 在下面。E 在邊 AC 上，一條線段從 O 連到 E。', data: {
    shapes: [{ points: [[-5, 0, 'A'], [0, 4, 'C'], [4, 0, 'B'], [0, -3, 'D']], sides: [null, null, null, null] }],
    lines: [{ from: [-5, 0], to: [4, 0], dashed: true }, { from: [0, 4], to: [0, -3], dashed: true }, { from: [0, 0, 'O'], to: e }] } }
}
T('s2.d3.a', 2, 3, false, rng => {
  const kind = rng.int(0, 2), x = rng.pick(range(4, 14).map(v => 5 * v).filter(v => v !== 45))
  const head = `圖中，四邊形 ACBD 的兩條對角線 AB ⊥ CD，交點是 O。E 在邊 AC 上。∠AOE = ${x} 度。`
  const q = ['∠EOC 是幾度？', '∠EOB 是幾度？', '∠EOD 是幾度？'][kind], ans = [90 - x, 180 - x, 90 + x][kind]
  const steps = [[S('找出直角 ∠AOC', 'AB ⊥ CD，所以 ∠AOC = 90 度。', I(90), '互相垂直的兩條直線，交角是直角。', '∠AOC 是幾度？'),
    S('減掉 ∠AOE', `∠AOC 由 ∠AOE 和 ∠EOC 合成。90 − ${x} = ${ans}。`, I(ans, '度'), '直角減掉已經知道的角。')],
  [S('找出平角 ∠AOB', 'A、O、B 在同一條直線上，所以 ∠AOB = 180 度。', I(180), '三個點在同一條直線上，中間的點當頂點，是平角。', '∠AOB 是幾度？'),
    S('減掉 ∠AOE', `∠AOB 由 ∠AOE 和 ∠EOB 合成。180 − ${x} = ${ans}。`, I(ans, '度'), '平角減掉已經知道的角。')],
  [S('找出直角 ∠AOD', 'AB ⊥ CD，所以 ∠AOD = 90 度。', I(90), '互相垂直的兩條直線，四個交角都是直角。', '∠AOD 是幾度？'),
    S('加上 ∠AOE', `∠EOD 由 ∠EOA 和 ∠AOD 合成。${x} + 90 = ${ans}。`, I(ans, '度'), 'E 和 D 在直線 AB 的兩側，兩個角要合起來。')]][kind]
  const errors = [[E('straight', '用平角去減', 180 - x, '這是 ∠EOB 的度數。∠EOC 在直角 ∠AOC 的裡面。', 0), E('same', '寫成 ∠AOE', x, '這是 ∠AOE 的度數。題目問的是 ∠EOC。', 1), E('plus', '用加的', 90 + x, '∠EOC 是直角 ∠AOC 的一部分，要用減的。', 1)],
    [E('right', '用直角去減', 90 - x, '這是 ∠EOC 的度數。∠EOB 還要加上直角 ∠COB。', 0), E('plus', '用直角去加', 90 + x, '這是 ∠EOD 的度數。∠EOB 在直線 AB 的上方。', 0)],
    [E('minus', '用減的', 90 - x, '這是 ∠EOC 的度數。E 和 D 在直線 AB 的兩側，∠EOD 比直角大。', 1), E('straight', '用平角去減', 180 - x, '這是 ∠EOB 的度數。題目問的是 ∠EOD。', 0), E('right_only', '只寫直角', 90, '這是 ∠AOD 的度數。還要加上 ∠AOE。', 1)]][kind]
  const reason = kind === 1 ? R(0, '∠AOB 為什麼是 180 度？', ['A、O、B 在同一條直線上', 'O 是線段 AB 的中點', '四邊形的四個角合起來是 360 度，這裡取一半'], 'O 在線段 AB 上，射線 OA 和射線 OB 方向相反，合成一條直線，所以 ∠AOB 是平角。')
    : R(0, 'AB ⊥ CD 這個符號告訴我們什麼？', ['兩條直線的交角是 90 度', '兩條直線的長度相等', '兩條直線在交點把對方分成一樣長的兩段'], '⊥ 是垂直的符號。AB ⊥ CD 表示直線 AB 和直線 CD 相交成直角，四個交角都是 90 度。')
  return { params: { kind, x }, ...item(head + q, steps, reason,
    ['先在圖上找出題目問的角，看它的兩邊是哪兩條射線。', '垂直的兩條直線，交角是直角。', '看題目問的角，是直角或平角的一部分，還是比直角多一塊。'], errors, crossFig(x)) }
})
// Rectangular places ABCD: [long side AB, short side BC] ranges in metres, each place with its own sizes.
const ROOMS = [
  { name: '教室', who: '講桌放', as: [9, 10, 11], bs: [7, 8] },
  { name: '籃球場', who: '球停', as: [26, 28], bs: [14, 15] },
  { name: '游泳池', who: '浮板漂', as: [25], bs: [13, 15, 16, 20] },
  { name: '停車場', who: '一輛車停', as: [30, 35, 40, 45], bs: [18, 20, 24] }]
T('s2.d3.b', 2, 3, true, rng => {
  const room = rng.pick(ROOMS), a = rng.pick(room.as), b = rng.pick(room.bs), kind = rng.int(0, 2)
  // p: distance to AB (bottom), q: distance to AD (left); the four distances are all different
  const cand = range(2, b - 2).flatMap(p => range(2, a - 2).map(q => [p, q])).filter(([p, q]) => new Set([p, q, b - p, a - q]).size === 4)
  const [p, q] = rng.pick(cand), toCD = b - p, toBC = a - q, least = Math.min(p, q, toCD, toBC)
  const head = `長方形的${room.name} ABCD，邊 AB 長 ${a} 公尺，邊 BC 長 ${b} 公尺。${room.who}在 P 點。P 點到直線 AB 的距離是 ${p} 公尺，到直線 AD 的距離是 ${q} 公尺。`
  const fig = { type: 'polygon', alt: `長方形 ABCD，A 在左下角，B 在右下角，C 在右上角，D 在左上角。P 點在長方形裡面。從 P 往下畫一條虛線到邊 AB，往左畫一條虛線到邊 AD，兩條都有直角記號。長度寫在圖上。`, data: {
    shapes: [{ points: [[0, 0, 'A'], [a, 0, 'B'], [a, b, 'C'], [0, b, 'D']], sides: [a + ' 公尺', b + ' 公尺', null, null] }],
    lines: [{ from: [q, p, 'P'], to: [q, 0], label: p + ' 公尺', dashed: true, right: true }, { from: [q, p], to: [0, p], label: q + ' 公尺', dashed: true, right: true }] } }
  const hints = ['長方形相對的兩條邊互相平行，兩條邊之間的距離，是另一組邊的長度。', '從 P 點往相反的方向畫垂直線，兩段合起來，剛好是長方形一條邊的長度。', '分清楚：哪一個距離要配哪一條邊的長度。']
  if (kind === 2) return { params: { room: room.name, a, b, p, q, kind }, ...item(head + 'P 點到長方形四條邊所在的直線，各有一個距離。四個距離裡，最短的是幾公尺？', [
    S('求 P 點到直線 CD 的距離', `AB 和 CD 之間的距離是邊 BC 的長度。${b} − ${p} = ${toCD}。`, I(toCD), '用邊 BC 的長度，減掉 P 點到直線 AB 的距離。', 'P 點到直線 CD 的距離是幾公尺？'),
    S('求 P 點到直線 BC 的距離', `AD 和 BC 之間的距離是邊 AB 的長度。${a} − ${q} = ${toBC}。`, I(toBC), '用邊 AB 的長度，減掉 P 點到直線 AD 的距離。', 'P 點到直線 BC 的距離是幾公尺？'),
    S('比較四個距離', `四個距離是 ${p}、${q}、${toCD}、${toBC} 公尺。最短的是 ${least} 公尺。`, I(least, '公尺'), '題目給的兩個距離，加上前兩步算出的兩個距離，一起比。')],
  R(2, '為什麼要算出四個距離再比？', ['題目只給了其中兩個距離', '因為四個距離加起來要等於周長', '因為 P 點在長方形的正中央'], '題目只給 P 點到直線 AB 和直線 AD 的距離。到直線 CD 和直線 BC 的距離要自己算，四個都知道才能比出最短的。'),
  hints, [E('given_only', '只比題目給的兩個', Math.min(p, q), '還有兩條邊沒有算。先算出 P 點到另外兩條邊的距離。', 2), E('largest', '寫成最長的', Math.max(p, q, toCD, toBC), '這是四個距離裡最長的。題目問的是最短的。', 2), E('wrong_side', '用錯邊的長度', Math.min(p, q, a - p, b - q), '到直線 CD 的距離要用邊 BC 的長度去減；到直線 BC 的距離要用邊 AB 的長度去減。', 0)], fig) }
  const top = kind === 0
  return { params: { room: room.name, a, b, p, q, kind }, ...item(head + (top ? 'P 點到直線 CD 的距離是幾公尺？' : 'P 點到直線 BC 的距離是幾公尺？'), [
    S('判斷要用哪一條邊的長度', top ? '直線 AB 和直線 CD 平行。兩條直線之間的距離，等於邊 BC 的長度。' : '直線 AD 和直線 BC 平行。兩條直線之間的距離，等於邊 AB 的長度。',
      C(top ? ['邊 BC 的長度', '邊 AB 的長度', '對角線 AC 的長度'] : ['邊 AB 的長度', '邊 BC 的長度', '對角線 AC 的長度'], 0), '找和這兩條平行的邊都垂直的那一條邊。', top ? '直線 AB 和直線 CD 之間的距離，等於哪一個長度？' : '直線 AD 和直線 BC 之間的距離，等於哪一個長度？'),
    S('減掉已經知道的距離', top ? `${b} − ${p} = ${toCD}。` : `${a} − ${q} = ${toBC}。`, I(top ? toCD : toBC, '公尺'), '用上一步選的長度，減掉 P 點到對面那條邊的距離。')],
  top ? R(0, '為什麼用邊 BC 的長度，不用邊 AB 的長度？', ['邊 BC 同時垂直直線 AB 和直線 CD', '邊 BC 比邊 AB 短', '邊 BC 離 P 點比較遠'], '距離要量垂直的線段。邊 BC 和直線 AB、直線 CD 都垂直，所以它的長度就是這兩條平行線之間的距離。')
    : R(1, `為什麼要減掉 ${q} 公尺，不是減掉 ${p} 公尺？`, [`${q} 公尺是沿著邊 AB 的方向量的`, `${q} 公尺是題目裡後面才寫到的數`, `${q} 公尺是 P 點到直線 AB 的距離`], `P 點到直線 AD、到直線 BC 的兩條垂直線段，接起來和邊 AB 一樣長。所以用邊 AB 的長度減掉 P 點到直線 AD 的距離。`),
  hints, top ? [E('wrong_side', '用錯邊的長度', a - p, '直線 AB 和直線 CD 之間的距離是邊 BC 的長度，不是邊 AB 的長度。', 0), E('wrong_distance', '減錯距離', b - q, '要減的是 P 點到直線 AB 的距離。', 1), E('same', '寫成到 AB 的距離', p, 'P 點不在正中央，到直線 AB 和到直線 CD 的距離不一樣。', 1)]
    : [E('wrong_side', '用錯邊的長度', b - q, '直線 AD 和直線 BC 之間的距離是邊 AB 的長度，不是邊 BC 的長度。', 0), E('wrong_distance', '減錯距離', a - p, '要減的是 P 點到直線 AD 的距離。', 1), E('same', '寫成到 AD 的距離', q, 'P 點不在正中央，到直線 AD 和到直線 BC 的距離不一樣。', 1)], fig) }
})
B('s2.b1', 2, 1, false, item('「直線 L 是線段 AB 的中垂線」。這句話的意思是哪一個？', [
  S('想「中」代表什麼', '「中」表示 L 通過線段 AB 的中點。', C(['通過線段 AB 的中點', '通過 A 點', '在線段 AB 的上方'], 0), '中垂線的名字有兩個字，各代表一個條件。', '「中」表示直線 L 通過哪裡？'),
  S('加上「垂」的條件', '「垂」表示 L 和線段 AB 垂直。兩個條件都要有。', C(['L 通過線段 AB 的中點，而且 L ⊥ AB', 'L 通過線段 AB 的中點，交角不限', 'L ⊥ AB，交點在線段 AB 上的哪裡都可以', 'L 通過 A 點，而且 L ⊥ AB'], 0))],
R(1, '只通過中點、沒有垂直的直線，有幾條？', ['很多條', '只有 1 條', '沒有這種直線'], '通過同一個點可以畫很多條方向不同的直線。其中只有和線段垂直的那一條是中垂線。'),
['中垂線的名字裡有兩個條件。', '一個條件說通過哪裡，另一個條件說交角是幾度。'],
[E('mid_only', '只記得中點', 1, '通過中點的直線有很多條。還要和線段垂直。', 1), E('perp_only', '只記得垂直', 2, '和線段垂直的直線有很多條。還要通過中點。', 0), E('endpoint', '以為通過端點', 3, '中垂線通過的是中點，不是端點。', 0)]))
B('s2.b2', 2, 2, false, item('用三角板量 P 點到直線 L 的距離。把四個步驟排成正確的順序。', [
  S('想三角板的直角要怎麼用', '三角板直角的一邊貼齊直線 L，另一邊就和 L 垂直。', C(['一邊貼齊直線 L', '頂點對準 P 點', '斜邊貼齊直線 L'], 0), '要畫出和直線 L 垂直的線，直角的一邊要先對齊 L。', '三角板直角的一邊要先對齊哪裡？'),
  S('排出順序', '先貼齊，再移到 P 點，畫出垂直線段，最後量長度。', O(['把三角板直角的一邊貼齊直線 L', '沿著直線 L 移動三角板，讓直角的另一邊通過 P 點', '沿著通過 P 點的那一邊，從 P 點畫線段到直線 L', '用尺量這條線段的長度'], [0, 1, 2, 3]))],
R(0, '為什麼要用三角板的直角？', ['距離要量和直線垂直的線段', '三角板的直角那一邊刻度比較清楚', '直角的兩邊長度相同'], '點到直線的距離是垂直線段的長度。用直角貼齊直線，另一邊畫出來的線段就和直線垂直。'),
['距離是垂直線段的長度，所以要先畫出垂直的線段。', '線段畫好以後才能量。'],
[E('measure_first', '還沒畫就先量', [3, 0, 1, 2], '線段還沒畫出來，沒有東西可以量。', 1), E('draw_first', '沒對準 P 點就畫', [0, 2, 1, 3], '要先讓三角板的邊通過 P 點，畫出來的線段才會從 P 點出發。', 1), E('move_first', '還沒貼齊就移動', [1, 0, 2, 3], '要先把直角的一邊貼齊直線 L，再沿著 L 移動。', 0)]))
B('s2.b3', 2, 2, true, item('跳遠比賽，小安落地後，兩位同學各量一次。甲同學的皮尺和起跳線垂直，量到 352 公分。乙同學的皮尺斜斜地拉到起跳線上，量到 360 公分。小安的成績是落地點到起跳線的距離。哪一個說法是對的？', [
  S('找出哪一位量的是距離', '點到直線的距離要量垂直的線段。甲同學的皮尺和起跳線垂直。', C(['甲同學', '乙同學', '兩位都是'], 0), '看哪一條皮尺和起跳線垂直。', '哪一位同學量的是落地點到起跳線的距離？'),
  S('選出正確的說法', '成績是 352 公分。斜的線段比垂直的線段長，所以乙同學量到的數比較大。', C(['成績是 352 公分，斜著量會比較長', '成績是 360 公分，要取比較大的數', '成績是 356 公分，要取兩個數的中間', '兩個數都可以當成績'], 0))],
R(1, '乙同學量到的數為什麼比較大？', ['斜的線段比垂直的線段長', '乙同學的皮尺拉得比較鬆', '乙同學站得離落地點比較遠'], '從落地點連到起跳線上的各點，垂直的那條線段最短。乙同學拉的是斜的，所以比較長。'),
['成績是落地點到起跳線的距離。', '距離要量和直線垂直的線段。'],
[E('larger', '取比較大的數', 1, '斜著量的數比較大，但那不是距離。', 0), E('middle', '取中間的數', 2, '距離只看垂直的那一條，不用和斜的平均。', 0), E('either', '以為都可以', 3, '點到直線的距離只有一個，就是垂直線段的長度。', 0)]))
B('s2.b4', 2, 3, false, item('下面哪些說法是對的？選出全部。', [
  S('數兩條垂直的直線有幾個直角', '兩條直線互相垂直，四個交角都是 90 度，有 4 個直角。', I(4), '兩條直線相交有四個角。其中一個是直角時，其他的呢？', '兩條互相垂直的直線，交角裡有幾個直角？'),
  S('一句一句判斷', '垂直的兩條直線，四個交角都是直角。一條線段只有一個中點，通過中點又垂直的直線只有一條。通過中點但沒有垂直的直線不是中垂線。P 連到直線上不同的點，長度不同，只有垂直的那一段是距離。', M(['兩條直線互相垂直時，四個交角都是 90 度', '一條線段的中垂線只有一條', '通過線段中點的直線，都是這條線段的中垂線', 'P 點連到直線上任何一點的長度，都是 P 點到直線的距離', '從 P 點到直線的線段裡，垂直的那一條最短'], [0, 1, 4]))],
R(1, '一條線段的中垂線為什麼只有一條？', ['中點只有一個，通過中點又垂直的直線也只有一條', '因為線段只有兩個端點', '線段的長度是固定的'], '線段只有一個中點。通過這個中點、又和線段垂直的直線，只能畫出一條。'),
['中垂線要同時通過中點、和線段垂直。', '點到直線的距離只看垂直的線段。'],
[E('mid_only', '以為通過中點就是中垂線', [0, 1, 2], '通過中點的直線有很多條，還要垂直才是中垂線。另外，還有一句對的沒選到。', 1), E('any_point', '以為連到哪一點都是距離', [0, 3, 4], '只有垂直的那條線段才是距離。另外，還有一句對的沒選到。', 1), E('both', '兩個地方都看錯', [0, 2, 3], '通過中點還要垂直才是中垂線；距離只看垂直的線段。', 1)]))

// ---------- mix sets ----------
// Light-rail line: stations A, B, C, D in order; a bike station M at the midpoint of AC.
const STOPS = ['車站 A', '圖書館 B', '體育館 C', '動物園 D']
X(1, rng => {
  const g1 = 100 * rng.int(4, 9), g2 = 100 * rng.pick(range(4, 9).filter(v => 100 * v !== g1)), g3 = 100 * rng.int(4, 9), AC = g1 + g2, AM = AC / 2, MB = Math.abs(AM - g1), MD = AM + g3
  const first = item(`第 1 步。一條筆直的輕軌路線上，依序有 A、B、C、D 四站。線段 AB 長 ${g1} 公尺，線段 BC 長 ${g2} 公尺。線段 AC 長幾公尺？`, [
    S('看線段 AC 由哪兩段接成', 'B 在 A 和 C 之間，所以線段 AC 由線段 AB 和線段 BC 接成。', C(['線段 AB 和線段 BC', '線段 AB 和線段 BD', '線段 BC 和線段 CD'], 0), '從 A 走到 C 會經過哪一站？', '線段 AC 可以分成哪兩段？'),
    S('把兩段加起來', `${g1} + ${g2} = ${AC}。`, I(AC, '公尺'), '兩段的長度相加。')],
  R(0, '線段 AC 為什麼不包含線段 CD？', ['D 不在 A 和 C 之間', '線段 CD 和線段 AC 沒有共同的點', 'D 站是最後一站'], '線段 AC 只有 A 到 C 之間的部分。四站照 A、B、C、D 的順序排，D 在 C 的外面。'),
  ['照順序畫出四站。', '線段 AC 是從 A 到 C 的那一段。'],
  [E('subtract', '兩段相減', Math.abs(g1 - g2), '這是兩段的差。線段 AC 是兩段接起來，要用加的。', 1), E('one', '只寫一段', g1, '這只是線段 AB。還要加上線段 BC。', 1)])
  const second = item(`第 2 步。線段 AC 長 ${AC} 公尺，線段 AB 長 ${g1} 公尺。市政府要在線段 AC 的中點 M 設一個腳踏車租借站。M 點離 B 站幾公尺？`, [
    S('求線段 AM', `M 是線段 AC 的中點，AM = ${AC} ÷ 2 = ${AM}。`, I(AM), '線段 AC 的一半。', '線段 AM 長幾公尺？'),
    S('比較 AM 和 AB，算出相差多少', AM > g1 ? `AM 比 AB 長，M 在 B 和 C 之間。${AM} − ${g1} = ${MB}。` : `AM 比 AB 短，M 在 A 和 B 之間。${g1} − ${AM} = ${MB}。`, I(MB, '公尺'), 'M 和 B 都從 A 量起。兩個長度相減。')],
  R(1, '怎麼知道 M 在 B 的哪一邊？', ['比較 AM 和 AB 的長度', '看 M 和 B 哪一個字母排在前面', '中點在第二站的右邊'], 'M 和 B 都在線段 AC 上，都從 A 量起。AM 比 AB 長，M 就在 B 的右邊；AM 比 AB 短，M 就在 B 的左邊。'),
  ['中點把線段分成一樣長的兩段。', 'M 和 B 到 A 的長度相減，就是 M 和 B 之間的長度。'],
  [E('half', '只算到 AM', AM, '這是線段 AM 的長度。題目問的是 M 離 B 站多遠。', 1), E('half_ab', '把線段 AB 取一半', g1 / 2, 'M 是線段 AC 的中點，不是線段 AB 的中點。', 0), E('add', '把兩個長度相加', AM + g1, 'M 和 B 都從 A 量起，要用減的。', 1)])
  const right = AM > g1, other = right ? g2 + MB : g2 - MB
  const third = item(`第 3 步。租借站 M 離 B 站 ${MB} 公尺，M 在${right ? ' B 站和 C 站' : ' A 站和 B 站'}之間。線段 BC 長 ${g2} 公尺，線段 CD 長 ${g3} 公尺。從 M 點到 D 站是幾公尺？`, [
    S('求線段 MC', right ? `M 在 B 和 C 之間，MC = BC − BM = ${g2} − ${MB} = ${AM}。` : `M 在 A 和 B 之間，從 M 到 C 會經過 B。MC = MB + BC = ${MB} + ${g2} = ${AM}。`, I(AM), right ? 'M 在線段 BC 上。用線段 BC 減掉線段 BM。' : '從 M 走到 C 會先經過 B。把兩段相加。', '線段 MC 長幾公尺？'),
    S('加上線段 CD', `從 M 到 D 會經過 C。${AM} + ${g3} = ${MD}。`, I(MD, '公尺'), '線段 MC 加上線段 CD。')],
  R(1, '從 M 到 D，為什麼是 MC 加 CD？', ['C 在 M 和 D 之間', 'C 是線段 MD 的中點', 'M 和 D 不是端點'], 'M 在 C 的左邊，D 在 C 的右邊。從 M 走到 D 會經過 C，所以 MD = MC + CD。'),
  ['先看 M 在 B 的哪一邊，求出 M 到 C 的長度。', '再加上 C 到 D。'],
  [E('wrong_side', '看錯 M 在 B 的哪一邊', other + g3, right ? 'M 在 B 和 C 之間，線段 MC 比線段 BC 短，要用減的。' : 'M 在 A 和 B 之間，線段 MC 比線段 BC 長，要用加的。', 0), E('from_b', '從 B 站算起', g2 + g3, '這是 B 站到 D 站的長度。出發點是 M，不是 B。', 0), E('mc_only', '只寫線段 MC', AM, '這只是 M 到 C。還要加上 C 到 D。', 1)])
  const total = 2 * MD + AM
  const fourth = item(`第 4 步。線段 AM 長 ${AM} 公尺，線段 MD 長 ${MD} 公尺。維修車從 M 點出發，先開到 D 站，再沿著原路折回，一直開到 A 站。維修車一共開了幾公尺？`, [
    S('求線段 AD', `從 A 到 D 會經過 M。AD = ${AM} + ${MD} = ${AM + MD}。`, I(AM + MD), '線段 AM 加上線段 MD。', '線段 AD 長幾公尺？'),
    S('把去程和回程加起來', `去程是 MD，回程是 DA。${MD} + ${AM + MD} = ${total}。`, I(total, '公尺'), '去程從 M 到 D，回程從 D 到 A。')],
  R(1, '回程為什麼比去程長？', ['回程還要多開線段 MA', '回程的速度比較慢，花的時間比較多', '回程繞了另一條路'], '去程只走線段 MD。回程從 D 開到 A，走的是線段 DA，等於線段 DM 再加線段 MA。'),
  ['把路線分成兩段：M 到 D，D 到 A。', 'D 到 A 的路會經過 M。'],
  [E('one_way', '只算到 AD', AM + MD, '這是 D 到 A 的長度。去程 M 到 D 也要算。', 1), E('there_back', '回程只開到 M', 2 * MD, '回程要一直開到 A 站，不是回到 M 點就停。', 1), E('double_all', '把 AD 算兩次', 2 * (AM + MD), '去程是從 M 點出發，不是從 A 站出發。', 1)])
  return { params: { g1, g2, g3 }, context: `一條筆直的輕軌路線上，依序有${STOPS.join('、')}四站。A、B、C、D 四點在同一條直線上。`, items: [[1, first], [1, second], [1, third], [1, fourth]] }
})
// Angles between neighbouring water jets: three different sizes, the whole fan stays under 180 degrees.
const SPRAY = [20, 30, 40, 50, 60, 70].flatMap((p, _, all) => all.flatMap(q => all.map(r => [p, q, r]))).filter(([p, q, r]) => p !== q && q !== r && p !== r && p + q + r <= 170)
X(2, rng => {
  const [p, q, r] = rng.pick(SPRAY), t = p + q + r, AOC = p + q
  const big = Math.max(p, q, r), small = Math.min(p, q, r)
  const first = item(`第 1 步。灑水器在 O 點，四條水柱是射線 OA、OB、OC、OD，照這個順序排列。∠AOB = ${p} 度，∠BOC = ${q} 度。∠AOC 是幾度？`, [
    S('看 ∠AOC 由哪兩個角合成', '射線 OB 在 ∠AOC 的內部，把它分成 ∠AOB 和 ∠BOC。', C(['∠AOB 和 ∠BOC', '∠AOB 和 ∠COD', '∠BOC 和 ∠COD'], 0), '哪一條射線在射線 OA 和射線 OC 之間？', '∠AOC 可以分成哪兩個角？'),
    S('把兩個角加起來', `${p} + ${q} = ${AOC}。`, I(AOC, '度'), '兩個角的度數相加。')],
  R(0, '∠AOC 的頂點是哪一點？怎麼看出來？', ['O 點，中間的字母是頂點', 'A 點，第一個字母是頂點', 'C 點，最後一個字母是頂點'], '角的符號用三個字母時，中間的字母是頂點。∠AOC 的頂點是 O，兩邊是射線 OA 和射線 OC。'),
  ['四條射線照 OA、OB、OC、OD 的順序排。', '看射線 OA 和射線 OC 之間夾了哪一條射線。'],
  [E('subtract', '兩個角相減', Math.abs(p - q), '這是兩個角的差。∠AOC 是兩個角合起來，要用加的。', 1), E('one', '只寫一個角', p, '這只是 ∠AOB。還要加上 ∠BOC。', 1)])
  const second = item(`第 2 步。四條水柱是射線 OA、OB、OC、OD，照這個順序排列。∠AOC = ${AOC} 度，最外面兩條水柱的夾角 ∠AOD = ${t} 度。∠COD 是幾度？`, [
    S('看 ∠AOD 由哪兩個角合成', '射線 OC 在 ∠AOD 的內部，把它分成 ∠AOC 和 ∠COD。', C(['∠AOC 和 ∠COD', '∠AOC 和 ∠BOD', '∠AOB 和 ∠COD'], 0), '找兩個不重疊、合起來剛好是 ∠AOD 的角。', '∠AOD 可以分成哪兩個不重疊的角？'),
    S('用 ∠AOD 減掉 ∠AOC', `${t} − ${AOC} = ${r}。`, I(r, '度'), '大角減掉已經知道的那一部分。')],
  R(0, '∠AOC 和 ∠BOD 為什麼不能直接合成 ∠AOD？', ['兩個角裡各有一個 ∠BOC，重疊了', '兩個角的頂點不同', '兩個角合起來比 180 度大'], '∠AOC 包含 ∠AOB 和 ∠BOC，∠BOD 包含 ∠BOC 和 ∠COD。∠BOC 重複了，直接相加會多算一次。'),
  ['∠AOD 是最外面兩條射線的夾角。', '大角減掉其中一部分，剩下另一部分。'],
  [E('add', '兩個角相加', t + AOC, '∠COD 是 ∠AOD 的一部分，比 ∠AOD 小，要用減的。', 1), E('given', '寫成 ∠AOC', AOC, '這是 ∠AOC 的度數。題目問的是 ∠COD。', 1)])
  const third = item(`第 3 步。相鄰兩條水柱的夾角有三個：∠AOB = ${p} 度，∠BOC = ${q} 度，∠COD = ${r} 度。最大的夾角比最小的夾角大幾度？`, [
    S('找出最大的夾角', `${p}、${q}、${r} 裡最大的是 ${big}。`, I(big), '比較三個度數。', '三個夾角裡，最大的是幾度？'),
    S('減掉最小的夾角', `最小的是 ${small}。${big} − ${small} = ${big - small}。`, I(big - small, '度'), '最大的度數減掉最小的度數。')],
  R(1, '「相鄰兩條水柱的夾角」為什麼只有三個？', ['相鄰的射線只有三對', '四條射線只能形成三個角', '最外面的 ∠AOD 太大，不算角'], '相鄰的射線是 OA 和 OB、OB 和 OC、OC 和 OD，一共三對。隔一條的射線也會夾出角，但不算相鄰。'),
  ['先把三個度數排大小。', '最大的減最小的。'],
  [E('largest', '只寫最大的', big, '這是最大的夾角。題目問的是它比最小的大多少。', 1), E('smallest', '只寫最小的', small, '這是最小的夾角。題目問的是相差多少。', 1), E('middle', '和中間的比', big - (t - big - small), '要和最小的夾角比，不是和中間的比。', 1)])
  const gap = big - small, even = (big + small) / 2
  const fourth = item(`第 4 步。相鄰兩條水柱的夾角裡，最大的是 ${big} 度，它比最小的夾角大 ${gap} 度。管理員要轉動水柱，把最大的夾角調小、最小的夾角調大，調的度數相同，讓這兩個夾角變成一樣大。調整以後，這兩個夾角各是幾度？`, [
    S('算出要調幾度', `兩個夾角相差 ${gap} 度。一個調小、一個調大，各調一半：${gap} ÷ 2 = ${gap / 2}。`, I(gap / 2), '大的變小、小的變大，兩邊各調相差度數的一半。', '最大的夾角要調小幾度？'),
    S('算出調整後的度數', `${big} − ${gap / 2} = ${even}。`, I(even, '度'), '最大的夾角減掉調小的度數。')],
  R(0, '為什麼只要調相差度數的一半？', ['大的減少、小的增加，差距一次縮小兩份', '夾角調整以後要變成原來的一半', '水柱一共有四條，取其中的一半'], `最大的夾角每調小 1 度，最小的夾角同時調大 1 度，兩個夾角的差就少 2 度。所以相差 ${gap} 度時，各調 ${gap / 2} 度就一樣大。`),
  ['兩個夾角一個變小、一個變大。', '先算各要調幾度，再算調整後是幾度。'],
  [E('all_gap', '把相差的度數全部減掉', small, '這是原來最小的夾角。兩個夾角同時在變，各調一半就會相等。', 0), E('half_gap', '只寫調整的度數', gap / 2, '這是要調的度數。題目問的是調整以後的夾角。', 1), E('half_big', '把最大的夾角取一半', big / 2, '不是把夾角取一半。要調的是兩個夾角相差的度數的一半。', 0)])
  return { params: { p, q, r }, context: '公園的自動灑水器在 O 點，同時噴出四條水柱。四條水柱是射線 OA、OB、OC、OD，照這個順序排列，射線 OB 和射線 OC 都在 ∠AOD 的內部。', items: [[1, first], [1, second], [1, third], [1, fourth]] }
})
// Long jump: take-off line through A, sand pit from B to C on the centre line. Lengths in centimetres.
X(3, rng => {
  const a = 20 * rng.int(5, 10), b = 50 * rng.int(12, 16), AC = a + b, h = 10 * rng.int(30, 40), slant = h + rng.int(4, 15), left = AC - h, e = 2 * rng.int(5, 20), h2 = h + e, mid = (h + h2) / 2
  const first = item(`第 1 步。跳遠場地的中線上，依序有 A、B、C 三點。A 在起跳線上，B 在沙坑的前緣，C 在沙坑的後緣。線段 AB 長 ${a} 公分，線段 BC 長 ${b} 公分。線段 AC 長幾公分？`, [
    S('看三個點的順序', 'B 在 A 和 C 之間，線段 AC 由線段 AB 和線段 BC 接成。', C(['B 點', 'A 點', 'C 點'], 0), '沙坑的前緣在起跳線和沙坑的後緣之間。', '哪一個點在另外兩個點的中間？'),
    S('把兩段加起來', `${a} + ${b} = ${AC}。`, I(AC, '公分'), '兩段的長度相加。')],
  R(1, '線段 BC 的長度，代表場地上的什麼？', ['沙坑前緣到後緣的長度', '起跳線到沙坑的長度', '整個跳遠場地的長度'], 'B 在沙坑的前緣，C 在沙坑的後緣，所以線段 BC 是沙坑的長度。'),
  ['A、B、C 在同一條直線上，B 在中間。', '整段是兩個小段合起來。'],
  [E('subtract', '兩段相減', b - a, '這是兩段的差。線段 AC 是兩段接起來，要用加的。', 1), E('pit', '只寫沙坑的長度', b, '這只是線段 BC。還要加上線段 AB。', 1)])
  const second = item(`第 2 步。起跳線和沙坑的後緣是兩條平行的直線，相距 ${AC} 公分。小安跳完，落地點是 P。皮尺從 P 垂直拉到起跳線，量到 ${h} 公分；斜斜地拉到起跳線的端點，量到 ${slant} 公分。P 點離沙坑後緣還有幾公分？`, [
    S('找出 P 點到起跳線的距離', `距離要量垂直的線段，是 ${h} 公分。斜著量的 ${slant} 公分不是距離。`, I(h), '看哪一次皮尺和起跳線垂直。', 'P 點到起跳線的距離是幾公分？'),
    S('用兩條線的距離去減', `${AC} − ${h} = ${left}。`, I(left, '公分'), '起跳線到沙坑後緣的長度，減掉 P 點到起跳線的距離。')],
  R(0, '為什麼不用斜著量的那個數？', ['斜的線段比垂直的線段長，不是距離', '斜著量的時候皮尺會彎', '斜著量的數比較大，要留到最後才用'], '點到直線的距離是垂直線段的長度。斜著拉的皮尺比較長，量到的不是距離。'),
  ['P 點到起跳線的距離，是垂直量的那個數。', '兩條平行線之間的距離，減掉 P 點到其中一條的距離。'],
  [E('slant', '用了斜著量的數', AC - slant, '斜著量的不是距離。要用垂直量的那個數。', 0), E('distance', '只寫 P 到起跳線的距離', h, '這是 P 點到起跳線的距離。題目問的是離沙坑後緣還有多遠。', 1), E('extra', '寫成兩次量的差', slant - h, '這是斜著量多出來的長度。題目問的是 P 點離沙坑後緣多遠。', 1)])
  const third = item(`第 3 步。起跳線和沙坑後緣相距 ${AC} 公分。第一跳的落地點離沙坑後緣 ${left} 公分。第二跳的落地點 Q，離沙坑後緣比第一跳近 ${e} 公分。Q 點到起跳線的距離是幾公分？`, [
    S('求 Q 點離沙坑後緣多遠', `比第一跳近 ${e} 公分。${left} − ${e} = ${left - e}。`, I(left - e), '第一跳離後緣的長度，減掉靠近的長度。', 'Q 點離沙坑後緣幾公分？'),
    S('用兩條線的距離去減', `${AC} − ${left - e} = ${h2}。`, I(h2, '公分'), '起跳線到沙坑後緣的長度，減掉 Q 點到後緣的距離。')],
  R(1, 'Q 點離沙坑後緣比較近，代表第二跳的成績怎麼樣？', ['比第一跳遠', '比第一跳近', '和第一跳相同'], '起跳線和沙坑後緣的距離固定。離後緣越近，離起跳線就越遠，成績越好。'),
  ['先求 Q 點離沙坑後緣多遠。', 'Q 點到兩條平行線的距離，合起來是兩條線的距離。'],
  [E('farther', '以為離後緣更遠', AC - (left + e), '「近」表示離沙坑後緣的長度變小，要用減的。', 0), E('to_back', '寫成離後緣的長度', left - e, '這是 Q 點離沙坑後緣的長度。題目問的是 Q 點到起跳線的距離。', 1)])
  const fourth = item(`第 4 步。第一跳的落地點到起跳線的距離是 ${h} 公分，第二跳是 ${h2} 公分。老師要在沙坑裡拉一條和起跳線平行的標示線，位置在兩個落地點的正中間。標示線到起跳線的距離是幾公分？`, [
    S('把兩個距離加起來', `${h} + ${h2} = ${h + h2}。`, I(h + h2), '兩次的距離相加。', '兩次落地點到起跳線的距離，加起來是多少？'),
    S('取一半', `${h + h2} ÷ 2 = ${mid}。`, I(mid, '公分'), '正中間的位置，是兩個距離的和的一半。')],
  R(1, '正中間的位置為什麼是「加起來再取一半」？', ['它到兩個落地點一樣遠，像線段的中點', '兩次的距離相差不多', '因為一共跳了兩次，所以除以 2'], '標示線在兩個落地點的正中間，到兩邊一樣遠。這和找線段的中點一樣：兩端的位置相加，再取一半。'),
  ['正中間的位置，到兩個落地點一樣遠。', '把兩個距離相加，再取一半。'],
  [E('sum', '只加沒有取一半', h + h2, '這是兩個距離的和。正中間要再取一半。', 1), E('half_gap', '只取差的一半', e / 2, '這是標示線到落地點的長度。題目問的是標示線到起跳線的距離。', 1), E('gap', '寫成兩次的差', e, '這是兩次成績的差。題目問的是標示線的位置。', 0)])
  return { params: { a, b, h, slant: slant - h, e }, context: '體育課測跳遠。起跳線是一條直線。成績是落地點到起跳線的距離。跳遠場地的中線和起跳線垂直。', items: [[1, first], [2, second], [2, third], [2, fourth]] }
})
export const unit = U
