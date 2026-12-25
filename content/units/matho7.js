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
init('matho7', 7, '線對稱的性質與基本圖形', '用對稱線段等長、對稱角相等、對稱軸垂直平分對稱點的連線，來推理等腰三角形、箏形、菱形、正方形和正多邊形。', ['線對稱的性質', '基本圖形的線對稱'], ['S-7-4', 'S-7-5'], [
  { up: '要用對稱軸上的點，或把對摺剪紙打開以後再算。', down: '先做一組對稱點到對稱軸距離的題目。' },
  { up: '要用對稱角加上四邊形的內角和，或分辨正多邊形的兩種對稱軸。', down: '先做等腰三角形底角的題目。' }])

const poly = (alt, shapes, lines) => ({ type: 'polygon', alt, data: { shapes, ...(lines && { lines }) } })
const grid = (alt, data) => ({ type: 'grid', alt, data })
const r2 = v => Math.round(v * 100) / 100
const rad = d => d * Math.PI / 180
const NAMES = ['小安', '小美', '小明']
// House-shaped pentagon ABCDE: axis through A and the midpoint of CD. p = AB, q = BC, r = CD.
const housePts = (p, q, r) => { const h = r2(Math.sqrt(p * p - r * r / 4)); return [[r / 2, q + h, 'A'], [0, q, 'B'], [0, 0, 'C'], [r, 0, 'D'], [r, q, 'E']] }
const houseAxis = (p, q, r) => { const top = housePts(p, q, r)[0][1]; return [{ from: [r / 2, top + 1], to: [r / 2, -1], dashed: true, label: '對稱軸' }] }

K('對稱點、對稱線段、對稱角', ['線對稱圖形沿對稱軸對摺，兩邊會完全重疊。', '重疊的點叫對稱點，重疊的線段叫對稱線段，重疊的角叫對稱角。', '因為完全重疊，所以對稱線段等長，對稱角相等。'],
  ['五邊形 ABCDE 的對稱軸通過 A 和線段 CD 的中點。線段 BC 的對稱線段是哪一條？', '對摺時 B 和 E 重疊，C 和 D 重疊，所以線段 BC 和線段 ED 重疊。',
    '線段 ED', ['線段 AE', '線段 AE 對摺後和線段 AB 重疊，不是和線段 BC 重疊。'], ['線段 CD', '線段 CD 被對稱軸分成兩半，對摺後是它自己的左半和右半重疊。'], ['線段 AB', '線段 AB 和線段 BC 在對稱軸的同一邊，對摺時不會重疊。']],
  { figure: poly('五邊形 ABCDE。A 在最上面，B、C 在左邊，D、E 在右邊。一條直的虛線是對稱軸，通過 A 和線段 CD 的中點。', [{ points: housePts(5, 4, 6), sides: [null, null, null, null, null] }], houseAxis(5, 4, 6)) })
K('對稱軸是對稱點連線的中垂線', ['A 和 B 是一組對稱點，線段 AB 和對稱軸 L 交於 M。', '對摺時線段 MA 和線段 MB 重疊，所以一樣長。M 旁邊的兩個角也重疊，又合成平角，所以各是 90 度。', 'L 垂直平分線段 AB，也就是線段 AB 的中垂線。'],
  ['P 和 Q 是一組對稱點，線段 PQ 長 10 公分。P 到對稱軸的距離是多少？', '對稱軸平分線段 PQ。10 ÷ 2 = 5，P 到對稱軸是 5 公分。',
    '5 公分', ['10 公分', '這是 P 到 Q 的距離。對稱軸在兩點的正中間。'], ['20 公分', '對稱軸把線段 PQ 平分，距離要除以 2，不是乘以 2。'], ['不能確定', '對稱軸一定平分對稱點的連線，所以可以算出來。']],
  { steps: ['A 到對稱軸的距離是 4 公分。', 'B 是 A 的對稱點，所以 B 到對稱軸也是 4 公分。', '線段 AB = 4 + 4 = 8 公分，而且 AB ⊥ 對稱軸。'] })
K('對稱軸上的點', ['對稱軸上的點，對摺時留在原地，它的對稱點就是自己。', '所以對稱軸上任何一點 P，到一組對稱點 A、B 的距離相等，也就是 PA = PB。', '知道其中一邊的長度，就知道另一邊的長度。'],
  ['P 在對稱軸上，A 和 B 是一組對稱點。PA = 7 公分。PB 是多少？', '對摺時 P 不動，A 和 B 重疊，所以線段 PA 和線段 PB 重疊，PB = 7 公分。',
    '7 公分', ['14 公分', '14 是把 7 加倍。線段 PA 和線段 PB 是對稱線段，長度相同，不用加倍。'], ['3.5 公分', '對稱軸平分的是線段 AB，不是線段 PA。'], ['要先知道 AB 才能算', '不用知道 AB。PA 和 PB 對摺時重疊，一定等長。']],
  { figure: poly('三角形 PAB。P 在上面，A 在左下，B 在右下。一條直的虛線從 P 畫到線段 AB 的中點 M，和線段 AB 垂直。', [{ points: [[4, 6, 'P'], [0, 0, 'A'], [8, 0, 'B']], sides: [null, null, null], ticks: [1, 0, 1] }], [{ from: [4, 6], to: [4, 0, 'M'], dashed: true, right: true }]) })
K('等腰三角形和箏形', ['等腰三角形有一條對稱軸，通過頂角的頂點和底邊的中點。兩個底角是對稱角，所以相等。', '箏形有兩組相鄰的邊等長。它的對稱軸是其中一條對角線，這條對角線垂直平分另一條。'],
  ['等腰三角形的頂角是 100 度。一個底角是幾度？', '兩個底角的和是 180 − 100 = 80 度。兩個底角相等，80 ÷ 2 = 40 度。',
    '40 度', ['80 度', '80 度是兩個底角的和。兩個底角一樣大，還要平分。'], ['50 度', '50 是把頂角平分。要先用 180 減掉頂角，再平分。'], ['100 度', '底角和頂角不是對稱角。兩個底角才是。']],
  { steps: ['等腰三角形 ABC 中，AB = AC，∠A = 40°。', '∠B 和 ∠C 是對稱角，一樣大。兩個角的和是 180° − 40° = 140°。', '∠B = 140° ÷ 2 = 70°。'] })
K('菱形、正方形和正多邊形', ['菱形的兩條對角線都是對稱軸，所以互相垂直平分。正方形有 4 條對稱軸。', '正 n 邊形有 n 條對稱軸。n 是奇數時，每條都通過一個頂點和對邊中點。', 'n 是偶數時，一半通過兩個頂點，一半通過兩邊中點。'],
  ['箏形 ABCD 中，AB = AD，CB = CD。哪一個說法正確？', '箏形的對稱軸是直線 AC。B 和 D 是對稱點，所以直線 AC 垂直平分線段 BD。',
    '直線 AC 垂直平分線段 BD', ['直線 BD 垂直平分線段 AC', 'A 和 C 不是對稱點。AO 和 CO 不一定等長。'], ['線段 AC 和線段 BD 等長', '箏形的兩條對角線不一定等長。'], ['直線 BD 也是對稱軸', '沿直線 BD 對摺，A 和 C 不會重疊，因為 AB 和 CB 不等長。']],
  { steps: ['菱形 ABCD 的對角線 AC = 8 公分，BD = 6 公分，交於 O。', '對角線互相平分：AO = 4 公分，BO = 3 公分。', '對角線互相垂直，所以 ∠AOB = 90°。'] })

// ---------- skill 1: properties ----------
const PAIRS = [['A', 'B'], ['P', 'Q'], ['C', 'D'], ['E', 'F']]
T('s1.d1', 1, 1, false, rng => {
  const k = rng.int(2, 8), mode = rng.int(0, 1), [a, b] = rng.pick(PAIRS), row = rng.int(2, 4)
  const fig = grid(`格子圖。一條直的對稱軸，左邊有點 ${a}，右邊有點 ${b}，兩點一樣高。對稱軸和線段 ${a}${b} 的交點是 M。`, { cols: 2 * k + 2, rows: 6, axes: [{ from: [k + 1, 0], to: [k + 1, 6] }], shapes: [{ points: [[1, row], [2 * k + 1, row]], open: true, dashed: true }], points: [[1, row, a], [2 * k + 1, row, b], [k + 1, row, 'M']] })
  const head = `格子圖每一格的邊長是 1 公分。${a} 和 ${b} 是一組對稱點，線段 ${a}${b} 和對稱軸交於 M。`
  const why = R(0, `為什麼線段 ${a}M 和線段 M${b} 一樣長？`, ['對摺時這兩段會重疊', 'M 剛好在格子線的交點上', `${a} 和 ${b} 離圖的左右邊界一樣遠`], `沿對稱軸對摺，${a} 和 ${b} 重疊，M 在對稱軸上不動，所以線段 ${a}M 和線段 M${b} 重疊，長度相同。`)
  if (mode === 0) return { params: { k, mode, a, row }, ...item(`${head}線段 ${a}M 長 ${k} 公分。線段 ${a}${b} 長幾公分？寫整數，不用寫單位。`, [
    S('寫出另一段的長度', `對稱軸平分線段 ${a}${b}，所以線段 M${b} 和線段 ${a}M 一樣長，是 ${k} 公分。`, I(k), '對稱軸把這條線段分成一樣長的兩段。', `線段 M${b} 長幾公分？`),
    S('兩段加起來', `${k} + ${k} = ${2 * k}。`, I(2 * k, '公分'))], why,
  ['對稱軸在兩個對稱點的正中間。', '先寫出對稱軸另一邊那一段的長度，再把兩段加起來。'],
  [E('half', '只寫了一半', k, '這是到對稱軸為止的長度。對稱點在另一邊，還有一樣長的一段。', 1), E('twice_more', '加倍了兩次', 4 * k, '兩段加起來一次就好，不用再加倍。', 1)], fig) }
  return { params: { k, mode, a, row }, ...item(`${head}線段 ${a}${b} 長 ${2 * k} 公分。${a} 到對稱軸的距離是幾公分？寫整數，不用寫單位。`, [
    S('找出 M 在線段上的位置', `對稱軸垂直平分線段 ${a}${b}，所以 M 是線段 ${a}${b} 的中點。${a} 到對稱軸的距離就是線段 ${a}M 的長。`, C(['正中間', '靠近左邊的端點', '靠近右邊的端點'], 0), '對稱軸把對稱點的連線分成兩段。比一比這兩段的長度。', `M 在線段 ${a}${b} 的什麼位置？`),
    S('平分成兩段', `${2 * k} ÷ 2 = ${k}。`, I(k, '公分'))], why,
  ['對稱軸在兩個對稱點的正中間。', '把整條線段平分成兩段，其中一段就是到對稱軸的距離。'],
  [E('whole', '沒有平分', 2 * k, '這是兩個對稱點之間的距離。到對稱軸只有其中一段。', 1), E('doubled', '反而加倍', 4 * k, '到對稱軸的距離比整條線段短，要平分，不是加倍。', 1)], fig) }
})
T('s1.d2.a', 1, 2, false, rng => {
  const r = rng.pick([4, 6, 8, 10]), q = rng.int(2, 7), p = r / 2 + rng.int(1, 5), mode = rng.int(0, 1), P = 2 * p + 2 * q + r
  const fig = poly('五邊形 ABCDE。A 在最上面，B、C 在左邊，D、E 在右邊。一條直的虛線是對稱軸，通過 A 和線段 CD 的中點。圖上只標了左邊和下面的邊。', [{ points: housePts(p, q, r), sides: [`${p} 公分`, mode ? '?' : `${q} 公分`, `${r} 公分`, null, null] }], houseAxis(p, q, r))
  const head = '五邊形 ABCDE 是線對稱圖形，對稱軸通過 A 和線段 CD 的中點。'
  if (mode === 0) return { params: { p, q, r, mode }, ...item(`${head}AB = ${p} 公分，BC = ${q} 公分，CD = ${r} 公分。這個五邊形的周長是幾公分？寫整數，不用寫單位。`, [
    S('找出線段 AE 的長度', `對摺時線段 AE 和線段 AB 重疊，所以 AE = ${p} 公分。同樣地，線段 ED 和線段 BC 重疊，ED = ${q} 公分。`, I(p), '對摺時，這條邊和左邊的哪一條邊重疊？', '線段 AE 長幾公分？'),
    S('五條邊加起來', `${p} + ${q} + ${r} + ${q} + ${p} = ${P}。`, I(P, '公分'))],
  R(0, '為什麼線段 AE 和線段 AB 一樣長？', ['它們是對稱線段', 'A 是五邊形最高的頂點', '五邊形相鄰的邊會等長'], '沿對稱軸對摺，B 和 E 重疊，A 在對稱軸上不動，所以線段 AB 和線段 AE 重疊，是對稱線段，長度相同。'),
  ['對稱軸右邊的邊，長度和左邊對稱的邊一樣。', '被對稱軸平分的那條邊只有一條。其他的邊左右各一條。'],
  [E('one_side', '只加了圖上寫的三條邊', p + q + r, '這只是標了長度的三條邊。右邊對稱的兩條邊也要加。', 1), E('base_twice', '底邊也算了兩次', 2 * (p + q + r), '被對稱軸平分的那條邊只有一條，不要加兩次。', 1), E('no_base', '漏了底邊', 2 * p + 2 * q, '還有一條被對稱軸平分的邊沒有加進去。', 1)], fig) }
  return { params: { p, q, r, mode }, ...item(`${head}AB = ${p} 公分，CD = ${r} 公分，五邊形的周長是 ${P} 公分。線段 BC 長幾公分？寫整數，不用寫單位。`, [
    S('算出 AB 和 AE 的和', `線段 AE 和線段 AB 是對稱線段，AE = ${p} 公分。${p} + ${p} = ${2 * p}。`, I(2 * p), '對摺時這兩條邊會重疊，所以一樣長。', '線段 AB 和線段 AE 合起來幾公分？'),
    S('周長減掉已經知道的三條邊', `${P} − ${2 * p} − ${r} = ${2 * q}。這是線段 BC 和線段 ED 的和。`, I(2 * q), '周長減掉兩條斜邊，再減掉底邊。', '線段 BC 和線段 ED 合起來幾公分？'),
    S('兩條對稱線段一樣長，平分', `${2 * q} ÷ 2 = ${q}。`, I(q, '公分'))],
  R(2, '最後為什麼要除以 2？', ['線段 BC 和線段 ED 一樣長', '對稱軸把五邊形的周長分成兩個部分', '五邊形有兩條邊是斜的'], '線段 BC 和線段 ED 對摺時重疊，長度相同。它們的和除以 2，就是其中一條的長度。'),
  ['先找出和已知的邊對稱的邊。', '周長減掉知道的邊，剩下的是兩條一樣長的邊。'],
  [E('no_halve', '沒有平分', 2 * q, '這是兩條對稱線段的和。兩條一樣長，要平分。', 2), E('one_slant', '只減了一條斜邊', (P - p - r) / 2, '右邊還有一條和線段 AB 對稱的斜邊，也要減掉。', 0)], fig) }
})
// Objects in front of a mirror: each has its own distance range (cm) and step size.
const MIRRORS = [
  { head: n => `${n}站在舞蹈教室的鏡子前`, who: n => n, ds: [120, 150, 180, 200, 240, 250], ss: [30, 40, 50, 60], near: '往鏡子走近', far: '往後退' },
  { head: () => '書桌上的鏡子前放了一個鬧鐘', who: () => '鬧鐘', ds: [20, 25, 30, 35, 40, 50], ss: [5, 10, 15], near: '被往鏡子推近', far: '被往後移' },
  { head: () => '小狗坐在玄關的穿衣鏡前', who: () => '小狗', ds: [60, 80, 90, 100, 120], ss: [10, 20, 30, 40], near: '往鏡子走近', far: '往後退' }]
T('s1.d2.b', 1, 2, true, rng => {
  const o = rng.int(0, 2), m = MIRRORS[o], name = rng.pick(NAMES), d = rng.pick(m.ds), s = rng.pick(m.ss), back = rng.int(0, 1) === 1, who = m.who(name), n = back ? d + s : d - s
  return { params: { o, d, s, back, name: o ? '' : name }, ...item(`${m.head(name)}，離鏡面 ${d} 公分。鏡子裡的像和實物，以鏡面為對稱軸互相對稱。${who}${back ? m.far : m.near} ${s} 公分以後，${who}和鏡子裡的像相距幾公分？寫整數，不用寫單位。`, [
    S('算出現在離鏡面多遠', `${d} ${back ? '+' : '−'} ${s} = ${n}。現在離鏡面 ${n} 公分。`, I(n), back ? '後退以後，離鏡面的距離變長了。' : '靠近以後，離鏡面的距離變短了。', `移動以後，${who}離鏡面幾公分？`),
    S('像到鏡面的距離一樣，兩段相加', `像和實物對稱，所以像離鏡面也是 ${n} 公分。${n} + ${n} = ${2 * n}。`, I(2 * n, '公分'))],
  R(1, '為什麼像到鏡面的距離，和實物到鏡面的距離一樣？', ['一組對稱點到對稱軸的距離相等', '鏡子會把東西照得比較近', '像的大小和實物的大小一樣'], '像和實物以鏡面為對稱軸互相對稱。對稱軸垂直平分對稱點的連線，所以兩邊到鏡面的距離相等。'),
  ['先算移動以後離鏡面多遠。', '像在鏡面的另一邊，離鏡面一樣遠。實物到像的距離是兩段合起來。'],
  [E('one_side', '只算到鏡面', n, '這是到鏡面的距離。像在鏡面的另一邊，還有一樣長的一段。', 1), E('no_move', '沒有算移動', 2 * d, '這是移動以前的距離。先算現在離鏡面多遠。', 0), E('move_once', '移動的距離只算一次', back ? 2 * d + s : 2 * d - s, '實物移動時，像也跟著移動一樣的距離。先算現在離鏡面多遠，再加倍。', 0), E('wrong_way', '方向反了', back ? 2 * (d - s) : 2 * (d + s), '方向反了。再看一次題目，是靠近鏡子還是遠離鏡子。', 0)]) }
})
// Symmetric hexagons ABCDEF. cfg 0: axis through A and D. cfg 1: axis through the midpoints of AB and DE.
const HEX = [
  { axis: '對稱軸通過 A 和 D', pts: [[4, 8, 'A'], [1, 6, 'B'], [2, 1, 'C'], [4, 0, 'D'], [6, 1, 'E'], [7, 6, 'F']], line: { from: [4, 9], to: [4, -1], dashed: true, label: '對稱軸' },
    alt: '六邊形 ABCDEF。A 在最上面，D 在最下面，B、C 在左邊，F、E 在右邊。一條直的虛線是對稱軸，通過 A 和 D。', mate: ['F', 'E', 'D', 'C'], pairs: 'B 和 F 重疊，C 和 E 重疊。A 和 D 在對稱軸上，不動。',
    yes: ['線段 BC 和線段 FE 等長', '∠B 和 ∠F 相等', '∠C 和 ∠E 相等', '線段 AB 和線段 AF 等長', '線段 CD 和線段 ED 等長', '對稱軸垂直平分線段 BF', '對稱軸垂直平分線段 CE'],
    no: [['線段 AB 和線段 BC 等長', '線段 AB 和線段 BC 在對稱軸的同一邊，對摺時不會重疊，不一定等長。'], ['∠B 和 ∠C 相等', '∠B 和 ∠C 在對稱軸的同一邊，不是對稱角。'], ['線段 BC 和線段 CD 等長', '線段 BC 和線段 CD 在對稱軸的同一邊，不是對稱線段。'], ['∠A 和 ∠D 相等', 'A 和 D 都在對稱軸上，∠A 和 ∠D 對摺時不會互相重疊。'], ['對稱軸垂直平分線段 BC', 'B 和 C 不是對稱點。對稱軸只垂直平分對稱點的連線。'], ['線段 AB 和線段 DE 等長', '線段 AB 的對稱線段是線段 AF，不是線段 DE。']] },
  { axis: '對稱軸通過線段 AB 的中點和線段 DE 的中點', pts: [[3, 7, 'A'], [0, 4, 'F'], [2.5, 0, 'E'], [5.5, 0, 'D'], [8, 4, 'C'], [5, 7, 'B']], line: { from: [4, 8], to: [4, -1], dashed: true, label: '對稱軸' },
    alt: '六邊形 ABCDEF。A、B 在上面，A 在左，B 在右。C 在右邊，F 在左邊。D、E 在下面，E 在左，D 在右。一條直的虛線是對稱軸，通過線段 AB 的中點和線段 DE 的中點。', mate: ['A', 'C', 'F', 'E'], pairs: 'A 和 B 重疊，F 和 C 重疊，E 和 D 重疊。',
    yes: ['線段 AF 和線段 BC 等長', '∠A 和 ∠B 相等', '∠F 和 ∠C 相等', '線段 FE 和線段 CD 等長', '∠E 和 ∠D 相等', '對稱軸垂直平分線段 FC', '對稱軸垂直平分線段 AB'],
    no: [['線段 AB 和線段 BC 等長', '線段 AB 被對稱軸平分，它的對稱線段是自己。線段 BC 的對稱線段是線段 AF。'], ['∠B 和 ∠C 相等', '∠B 和 ∠C 在對稱軸的同一邊，不是對稱角。'], ['線段 BC 和線段 CD 等長', '線段 BC 和線段 CD 在對稱軸的同一邊，不是對稱線段。'], ['∠A 和 ∠D 相等', 'A 的對稱點是 B，不是 D。∠A 和 ∠D 不是對稱角。'], ['對稱軸垂直平分線段 BC', 'B 和 C 不是對稱點。對稱軸只垂直平分對稱點的連線。'], ['線段 AB 和線段 DE 等長', '線段 AB 和線段 DE 都被對稱軸平分，對摺時不會互相重疊。']] }]
T('s1.d2.c', 1, 2, false, rng => {
  const cfg = rng.int(0, 1), h = HEX[cfg], ti = rng.shuffle([0, 1, 2, 3, 4, 5, 6]).slice(0, 2).sort(), fi = rng.shuffle([0, 1, 2, 3, 4, 5]).slice(0, 3).sort()
  const opts = [...ti.map(i => h.yes[i]), ...fi.map(i => h.no[i][0])]
  const errors = fi.flatMap((f, j) => [0, 1].map(t => E('not_pair_' + j + t, '選到不是對稱的一組', [t, 2 + j], h.no[f][1] + '另外，還有一個成立的選項沒有選到。', 1)))
  return { params: { cfg, ti, fi }, ...item(`六邊形 ABCDEF 是線對稱圖形，${h.axis}。下面哪些一定成立？選出全部。`, [
    S('找出每個頂點的對稱點', `沿對稱軸對摺，${h.pairs}`, C(h.mate, 0), '看圖：這個頂點對摺到對稱軸另一邊時，會和哪個頂點重疊？', 'B 的對稱點是哪一點？'),
    S('用對稱點檢查每個選項', `兩端都換成對稱點以後剛好是另一條線段，這兩條才是對稱線段；角也一樣。成立的是：${ti.map(i => h.yes[i]).join('；')}。`, M(opts, [0, 1]))],
  R(1, '怎麼判斷兩條線段是不是對稱線段？', ['看兩條線段的端點是不是對稱點', '看兩條線段是不是連在一起', '看兩條線段是不是在對稱軸的同一邊'], '對摺時會重疊的兩條線段才是對稱線段。把一條線段的兩個端點都換成對稱點，如果得到另一條線段，它們就會重疊。'),
  ['先找出每個頂點的對稱點。對稱軸上的點，對稱點是自己。', '在對稱軸同一邊的兩條邊或兩個角，對摺時不會互相重疊。'],
  errors, poly(h.alt, [{ points: h.pts, sides: [null, null, null, null, null, null] }], [h.line])) }
})
T('s1.d3.a', 1, 3, false, rng => {
  const k = rng.int(2, 8), p = k + rng.int(1, 8), mode = rng.int(0, 1), Q = 2 * p + 2 * k, h = r2(Math.sqrt(p * p - k * k))
  const fig = poly('三角形 PAB。P 在上面，A 在左下，B 在右下。一條直的虛線是對稱軸 L，從 P 畫到線段 AB 上的 M，和線段 AB 垂直。', [{ points: [[k, h, 'P'], [0, 0, 'A'], [2 * k, 0, 'B']], sides: [mode ? '?' : `${p} 公分`, null, null] }], [{ from: [k, h], to: [k, 0, 'M'], dashed: true, right: true }, { from: [0, 0], to: [k, 0], label: `${k} 公分` }])
  const head = `A 和 B 是一組對稱點，對稱軸 L 和線段 AB 交於 M，P 是 L 上的一點。AM = ${k} 公分，`
  const why = step => R(step, '為什麼線段 PA 和線段 PB 一樣長？', ['對摺時線段 PA 和線段 PB 重疊', 'P 到 M 的距離等於 A 到 M 的距離', '三角形 PAB 的三條邊都等長'], '沿 L 對摺，P 在對稱軸上不動，A 和 B 重疊，所以線段 PA 和線段 PB 重疊，長度相同。')
  if (mode === 0) return { params: { k, p, mode }, ...item(`${head}PA = ${p} 公分。△PAB 的周長是幾公分？寫整數，不用寫單位。`, [
    S('求線段 PB', `P 在對稱軸上，A 和 B 是對稱點，所以 PB = PA = ${p} 公分。`, I(p), '對摺時，線段 PA 和哪一條線段重疊？', '線段 PB 長幾公分？'),
    S('求線段 AB', `對稱軸平分線段 AB，MB = AM = ${k} 公分。AB = ${k} + ${k} = ${2 * k} 公分。`, I(2 * k), '對稱軸把線段 AB 分成一樣長的兩段。', '線段 AB 長幾公分？'),
    S('三條邊加起來', `${p} + ${p} + ${2 * k} = ${Q}。`, I(Q, '公分'))], why(0),
  ['對稱軸上的點，到一組對稱點的距離相等。', '對稱軸平分對稱點的連線。', '先求出三條邊各是多長，再相加。'],
  [E('half_base', '線段 AB 只算一半', 2 * p + k, '線段 AB 在對稱軸兩邊各有一段，兩段都要算。', 1), E('one_slant', '漏了線段 PB', p + 2 * k, '還有一條和線段 PA 對稱的邊沒有加。', 0), E('given_only', '只加了題目給的兩個數', p + k, '這只是對稱軸左邊的兩條線段。三角形的三條邊要完整。', 0)], fig) }
  return { params: { k, p, mode }, ...item(`${head}△PAB 的周長是 ${Q} 公分。線段 PA 長幾公分？寫整數，不用寫單位。`, [
    S('求線段 AB', `對稱軸平分線段 AB，MB = AM = ${k} 公分。AB = ${k} + ${k} = ${2 * k} 公分。`, I(2 * k), '對稱軸把線段 AB 分成一樣長的兩段。', '線段 AB 長幾公分？'),
    S('周長減掉線段 AB', `${Q} − ${2 * k} = ${2 * p}。這是線段 PA 和線段 PB 的和。`, I(2 * p), '周長是三條邊的和。減掉底邊，剩下兩條斜邊。', '線段 PA 和線段 PB 合起來幾公分？'),
    S('兩條邊一樣長，平分', `PA = PB，${2 * p} ÷ 2 = ${p}。`, I(p, '公分'))], why(2),
  ['對稱軸平分對稱點的連線，先求出底邊。', '對稱軸上的點，到一組對稱點的距離相等。', '周長減掉底邊以後，剩下的是兩條一樣長的邊。'],
  [E('no_halve', '沒有平分', 2 * p, '這是兩條斜邊的和。它們一樣長，要平分。', 2), E('half_base', '底邊只減了一半', (Q - k) / 2, '線段 AB 在對稱軸兩邊各有一段。要先算出整條線段 AB。', 0)], fig) }
})
// Fold-and-cut objects: [edge on the fold, edge perpendicular to the fold, slanted cut] in cm, per object.
const CUTS = [
  { name: '三角旗', paper: '色紙', list: [[12, 5, 13], [15, 8, 17], [12, 9, 15], [16, 12, 20], [24, 10, 26], [20, 15, 25]] },
  { name: '聖誕樹卡片', paper: '綠色卡紙', list: [[8, 6, 10], [12, 5, 13], [15, 8, 17], [24, 7, 25]] },
  { name: '屋頂形狀的小吊飾', paper: '厚紙', list: [[3, 4, 5], [6, 8, 10], [5, 12, 13]] }]
const cutFig = (a, b, c) => poly('打開後的三角形。中間直的虛線是摺線，摺線和底邊垂直。圖上標了摺線的長、左半邊底邊的長和一條斜邊的長。', [{ points: [[b, a], [0, 0], [2 * b, 0]], sides: [`${c} 公分`, null, null] }], [{ from: [b, a], to: [b, 0], dashed: true, right: true, label: `摺線 ${a} 公分` }, { from: [0, 0], to: [b, 0], label: `${b} 公分` }])
const cutHead = (name, o, a, b, c) => `${name}把${o.paper}對摺，從摺線的地方剪下一個直角三角形：沿著摺線的邊長 ${a} 公分，和摺線垂直的邊長 ${b} 公分，斜的那一刀長 ${c} 公分。把剪下的紙打開，是一個線對稱的三角形，可以做${o.name}。`
T('s1.d3.b', 1, 3, true, rng => {
  const oi = rng.int(0, 2), o = CUTS[oi], [a, b, c] = rng.pick(o.list), mode = rng.int(0, 1), name = rng.pick(NAMES)
  const base = S('求打開後的底邊', `摺線兩邊各有一條和摺線垂直的邊，長度相同，接成一條直線。${b} + ${b} = ${2 * b}。`, I(2 * b), '摺線兩邊各有一條和摺線垂直的邊。它們接成底邊。', '打開後，三角形的底邊長幾公分？')
  const why = R(0, '打開後，為什麼底邊是剪的那條邊的兩倍長？', ['摺線兩邊的圖形對稱，兩條一樣長的邊接成一條', '紙對摺以後厚度變成兩倍', '斜的那一刀比其他的邊長'], '摺線是對稱軸。剪的那條邊和它的對稱線段一樣長，而且都和摺線垂直，所以接成一條直線，長度是兩倍。')
  if (mode === 0) return { params: { oi, a, b, mode }, ...item(cutHead(name, o, a, b, c) + '打開後的三角形，面積是幾平方公分？寫整數，不用寫單位。', [base,
    S('用底 × 高 ÷ 2 算面積', `摺線和底邊垂直，所以摺線上的邊是高，長 ${a} 公分。${2 * b} × ${a} ÷ 2 = ${a * b}。`, I(a * b, '平方公分'))], why,
  ['先想打開以後的三角形：底邊是哪裡，高是哪裡。', '摺線和底邊垂直，所以摺線上的那條邊是高。'],
  [E('half', '只算了對摺時的一半', a * b / 2, '這是還沒打開時的直角三角形面積。打開後有兩個一樣的直角三角形。', 0), E('no_div', '沒有除以二', 2 * a * b, '三角形的面積是底乘以高，再除以二。', 1), E('slant_height', '把斜邊當成高', b * c, '高要和底邊垂直。斜的那一刀不是高。', 1)], cutFig(a, b, c)) }
  return { params: { oi, a, b, mode }, ...item(cutHead(name, o, a, b, c) + '沿著打開後的三角形邊緣貼一圈緞帶，緞帶要幾公分？寫整數，不用寫單位。', [base,
    S('三條邊加起來', `兩條斜邊是對稱線段，都是 ${c} 公分。摺線在三角形裡面，不是邊緣。${2 * b} + ${c} + ${c} = ${2 * b + 2 * c}。`, I(2 * b + 2 * c, '公分'))], why,
  ['先想打開以後的三角形有哪三條邊。', '摺線在三角形的中間，不是邊緣。斜的那一刀在摺線兩邊各有一條。'],
  [E('with_fold', '把摺線也算進去', 2 * b + 2 * c + a, '摺線在三角形裡面，不是邊緣，不用貼緞帶。', 1), E('folded', '算成對摺時的周長', a + b + c, '這是還沒打開時的直角三角形周長。打開後摺線不是邊緣，另外兩條邊各有兩條。', 0), E('one_slant', '斜邊只算一條', 2 * b + c, '打開後有兩條斜邊，它們是對稱線段。', 1)], cutFig(a, b, c)) }
})
B('s1.b1', 1, 1, false, item('A 和 B 是一組對稱點，對稱軸是直線 L。哪一個說法正確？', [
  S('想線段 AB 和 L 的夾角', '對摺時，交點旁邊的兩個角重疊，又合成一個平角，所以各是 90 度。', I(90), '兩個一樣大的角合成一個平角。平角的一半是幾度？', '線段 AB 和 L 的夾角是幾度？'),
  S('再想 L 把線段 AB 分成怎樣的兩段，選出說法', 'L 和線段 AB 垂直，又把它分成一樣長的兩段，所以 L 是線段 AB 的中垂線。', C(['L 是線段 AB 的中垂線', 'L 和線段 AB 平行', 'L 平分線段 AB，但是不一定和它垂直', 'L 通過 A 和 B'], 0))],
R(1, '為什麼 L 會把線段 AB 分成一樣長的兩段？', ['對摺時這兩段重疊', 'L 是一條直線，線段 AB 也是直的', 'A 和 B 到紙的邊緣一樣遠'], '沿 L 對摺，A 和 B 重疊，交點不動，所以交點到 A 和交點到 B 的兩段重疊，長度相同。'),
['想像沿著 L 對摺，A 會疊到 B 上面。', '看線段 AB 和 L 的交點：它兩邊的線段和角，對摺時都會重疊。'],
[E('parallel', '以為是平行', 1, '如果平行，L 和線段 AB 不會相交，對摺時 A 也疊不到 B。', 0), E('bisect_only', '以為不一定垂直', 2, '交點旁邊的兩個角對摺時重疊，又合成平角，所以一定是直角。', 0), E('through', '以為對稱軸通過對稱點', 3, '在對稱軸上的點，對稱點是自己。A 和 B 是不同的兩點，所以都不在 L 上。', 1)]))
B('s1.b2', 1, 2, false, item('紙上有一條對稱軸 L 和一點 A。要畫出 A 的對稱點 B。把四個步驟排成正確的順序。', [
  S('想第一步要畫什麼', '對稱點的連線和對稱軸垂直，所以先從 A 畫一條和 L 垂直的直線。', C(['和 L 垂直的直線', '和 L 平行的直線', '通過 A 的任意一條直線'], 0), '對稱點的連線和對稱軸之間的夾角是固定的。', '第一步要從 A 畫出哪一種直線？'),
  S('排出全部的順序', '先畫垂線，找到它和 L 的交點 M，量出線段 AM 的長，再到 L 的另一邊取一樣長的距離。', O(['從 A 畫一條和 L 垂直的直線', '把這條直線和 L 的交點記作 M', '量出線段 AM 的長度', '在直線上 L 的另一邊，取一點 B，讓 MB 和 AM 一樣長'], [0, 1, 2, 3]))],
R(0, '第一步為什麼要畫垂線？', ['對稱點的連線和對稱軸垂直', '垂線是最容易畫的一種直線', '對稱點到對稱軸的距離和 A 到紙邊的距離一樣'], '對稱軸是對稱點連線的中垂線。所以 B 一定在「通過 A、和 L 垂直」的那條直線上。'),
['對稱軸垂直平分對稱點的連線。先處理「垂直」，再處理「平分」。', '要先有交點，才能量 A 到對稱軸的距離。'],
[E('measure_first', '還沒有交點就先量', [0, 2, 1, 3], '要先標出垂線和對稱軸的交點，才量得出 A 到交點的長度。', 1), E('point_first', '先標交點才畫垂線', [1, 0, 2, 3], '交點是垂線和對稱軸相交的地方。要先畫垂線才有交點。', 0), E('reverse_end', '最後兩步顛倒', [0, 1, 3, 2], '要先量出一邊的長度，才知道另一邊要取多長。', 1)]))
B('s1.b3', 1, 2, true, item('格子圖上有一條直的對稱軸。小美說：「P 和 Q 到對稱軸都是 3 格，所以 Q 是 P 的對稱點。」她的說法哪裡有問題？', [
  S('檢查線段 PQ 和對稱軸的夾角', '對稱軸是直的。P 和 Q 不一樣高，線段 PQ 是斜的，和對稱軸的夾角不是 90 度。', C(['不是直角', '是直角'], 0), '對稱軸是直的。和它垂直的線段要是橫的。看看 P 和 Q 有沒有一樣高。', '線段 PQ 和對稱軸的夾角是不是直角？'),
  S('對照對稱點要符合的條件，選出問題', '對稱點要符合兩件事：到對稱軸一樣遠，而且連線和對稱軸垂直。小美只檢查了第一件。', C(['線段 PQ 沒有和對稱軸垂直', 'P 和 Q 到對稱軸的距離不一樣', '對稱點應該在對稱軸的同一邊', '對稱軸應該通過 P'], 0))],
R(1, '只知道兩點到對稱軸一樣遠，為什麼還不夠？', ['對摺時，P 會疊到和它一樣高的位置', '兩點的距離要用尺量才準', '格子圖上不能有斜的線段'], '沿直的對稱軸對摺，一個點只會左右翻過去，高度不變。Q 比 P 高，所以對摺後 P 疊不到 Q。'),
['對稱點要同時符合兩件事。小美只說了一件。', '想像沿對稱軸對摺：P 會疊到哪一格？那一格和 Q 一樣嗎？'],
[E('distance', '以為距離不一樣', 1, '兩點到對稱軸都是三格，距離是一樣的。問題在別的地方。', 0), E('same_side', '以為對稱點在同一邊', 2, '對稱點分別在對稱軸的兩邊，這一點小美沒有錯。', 1), E('through', '以為對稱軸要通過 P', 3, '在對稱軸上的點，對稱點是自己。P 不必在對稱軸上。', 1)],
grid('格子圖。中間一條直的對稱軸。P 在對稱軸左邊，Q 在對稱軸右邊。Q 的位置比 P 高。', { cols: 10, rows: 7, axes: [{ from: [5, 0], to: [5, 7] }], points: [[2, 2, 'P'], [8, 5, 'Q']] })))
B('s1.b4', 1, 3, false, item('A 和 B 是一組對稱點，對稱軸 L 和線段 AB 交於 M。P 是 L 上另一個點，不是 M。下面哪些一定成立？選出全部。', [
  S('想 ∠PMA 的大小', 'L 垂直平分線段 AB，所以 ∠PMA 是直角。', I(90), '對稱軸和對稱點的連線垂直。', '∠PMA 是幾度？'),
  S('檢查每個選項', '對摺時 P、M 不動，A 和 B 重疊。所以 PA = PB，∠PAM = ∠PBM，△PMA 和 △PMB 的面積相同。PM 和 AM 不會互相重疊，不一定等長。∠APB 也不一定是直角。', M(['PA = PB', '∠PAM = ∠PBM', '△PMA 和 △PMB 的面積相同', 'PM = AM', '∠APB 是直角'], [0, 1, 2]))],
R(1, '△PMA 和 △PMB 的面積為什麼相同？', ['沿 L 對摺，這兩個三角形完全重疊', '兩個三角形都有一個頂點是 P', '兩個三角形的面積合起來是 △PAB'], '沿 L 對摺時，P 和 M 不動，A 和 B 重疊，所以 △PMA 和 △PMB 完全重疊，面積相同。'),
['想像沿 L 對摺。會重疊的線段等長，會重疊的角相等。', '只在對稱軸同一邊的兩條線段，對摺時不會互相重疊。'],
[E('pm_am', '以為 PM 和 AM 等長', [0, 1, 3], 'PM 和 AM 在對稱軸的同一邊，對摺時不會互相重疊。P 可以在 L 上的很多位置，所以 PM 的長度不固定。另外，還有一個成立的選項沒有選到。', 1), E('right_angle', '以為 ∠APB 是直角', [0, 1, 4], '直角是在 M 的地方。P 離 M 越遠，∠APB 越小，不一定是直角。另外，還有一個成立的選項沒有選到。', 1), E('right_angle_b', '以為 ∠APB 是直角', [0, 2, 4], '直角是在 M 的地方。P 離 M 越遠，∠APB 越小，不一定是直角。另外，還有一個成立的選項沒有選到。', 1), E('pm_am_b', '以為 PM 和 AM 等長', [1, 2, 3], 'PM 和 AM 在對稱軸的同一邊，對摺時不會互相重疊。另外，還有一個成立的選項沒有選到。', 1)]))

// ---------- skill 2: basic figures ----------
const isoFig = (base, marks) => poly('等腰三角形 ABC。A 在上面，B 在左下，C 在右下。線段 AB 和線段 AC 畫了一樣的等長記號。圖上標了一個角的度數，要求的角寫問號。', [{ points: [[5, r2(5 * Math.tan(rad(base))), 'A'], [0, 0, 'B'], [10, 0, 'C']], sides: [null, null, null], ticks: [1, 0, 1], angles: marks }])
const TOPS = Array.from({ length: 61 }, (_, i) => 20 + 2 * i).filter(x => x !== 60), BASES = Array.from({ length: 56 }, (_, i) => 25 + i).filter(y => y !== 60)
T('s2.d1', 2, 1, false, rng => {
  const mode = rng.int(0, 1)
  if (mode === 0) {
    const x = rng.pick(TOPS), y = (180 - x) / 2
    return { params: { mode, x }, ...item(`等腰三角形 ABC 中，AB = AC，∠A = ${x}°。∠B 是幾度？寫整數，不用寫單位。`, [
      S('算出兩個底角的和', `三角形三個角的和是 180°。180 − ${x} = ${180 - x}。`, I(180 - x), '三角形三個角的和是一百八十度。先減掉頂角。', '∠B 和 ∠C 合起來幾度？'),
      S('兩個底角相等，平分', `∠B 和 ∠C 是對稱角，一樣大。${180 - x} ÷ 2 = ${y}。`, I(y, '度'))],
    R(1, '為什麼 ∠B 和 ∠C 一樣大？', ['它們是對稱角', '它們比頂角 ∠A 小', '∠B 和 ∠C 是三角形裡比較小的兩個角'], '等腰三角形的對稱軸通過 A 和線段 BC 的中點。對摺時 B 和 C 重疊，所以 ∠B 和 ∠C 重疊，是對稱角。'),
    ['等腰三角形的兩個底角是對稱角。', '先用三個角的和減掉頂角，剩下的是兩個底角的和。'],
    [E('no_halve', '沒有平分', 180 - x, '這是兩個底角的和。兩個底角一樣大，要平分。', 1), E('top', '寫成頂角', x, '∠B 是底角。底角和頂角不是對稱角。', 0), E('half_top', '把頂角平分', x / 2, '把頂角平分得到的不是底角。要先用三個角的和減掉頂角。', 0)], isoFig(y, [{ at: 0, label: x + '°' }, { at: 1, label: '?' }])) }
  }
  const y = rng.pick(BASES), x = 180 - 2 * y
  return { params: { mode, y }, ...item(`等腰三角形 ABC 中，AB = AC，∠B = ${y}°。∠A 是幾度？寫整數，不用寫單位。`, [
    S('算出兩個底角的和', `∠C 和 ∠B 是對稱角，∠C = ${y}°。${y} + ${y} = ${2 * y}。`, I(2 * y), '兩個底角是對稱角，一樣大。', '∠B 和 ∠C 合起來幾度？'),
    S('用 180° 減掉兩個底角', `180 − ${2 * y} = ${x}。`, I(x, '度'))],
  R(0, '為什麼 ∠C 和 ∠B 一樣大？', ['對摺時 ∠B 和 ∠C 重疊', '∠B 和 ∠C 在三角形的下面', '等腰三角形的三個角一樣大'], '等腰三角形的對稱軸通過 A 和線段 BC 的中點。對摺時 B 和 C 重疊，所以 ∠B 和 ∠C 重疊，大小相同。'),
  ['等腰三角形的兩個底角是對稱角。', '三個角的和減掉兩個底角，剩下的就是頂角。'],
  [E('one_base', '只減了一個底角', 180 - y, '兩個底角都要減掉。', 1), E('same', '寫成和底角一樣', y, '∠A 是頂角。只有兩個底角才是對稱角。', 0), E('sum_only', '寫成兩個底角的和', 2 * y, '這是兩個底角的和。還要用三個角的和去減。', 1)], isoFig(y, [{ at: 1, label: y + '°' }, { at: 0, label: '?' }])) }
})
// [half base, height, leg] of isosceles triangles.
const ISO = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [12, 5, 13], [8, 6, 10], [4, 3, 5], [15, 8, 17], [12, 16, 20], [7, 24, 25], [20, 21, 29], [12, 9, 15], [10, 24, 26]]
T('s2.d2.a', 2, 2, false, rng => {
  const [m, h, s] = rng.pick(ISO), mode = rng.int(0, 1)
  const fig = poly('等腰三角形 ABC。A 在上面，B 在左下，C 在右下。一條直的虛線是對稱軸，從 A 畫到線段 BC 上的 D。圖上標了線段 AB、線段 BC 和線段 AD 的長。', [{ points: [[m, h, 'A'], [0, 0, 'B'], [2 * m, 0, 'C']], sides: [`${s} 公分`, `${2 * m} 公分`, null] }], [{ from: [m, h], to: [m, 0, 'D'], dashed: true, label: `${h} 公分` }])
  const head = `等腰三角形 ABC 中，AB = AC = ${s} 公分，BC = ${2 * m} 公分。對稱軸和線段 BC 交於 D，AD = ${h} 公分。`
  if (mode === 0) return { params: { m, h, mode }, ...item(head + '△ABD 的周長是幾公分？寫整數，不用寫單位。', [
    S('求線段 BD', `B 和 C 是對稱點，對稱軸平分線段 BC。${2 * m} ÷ 2 = ${m}。`, I(m), '對稱軸把底邊分成一樣長的兩段。', '線段 BD 長幾公分？'),
    S('三條邊加起來', `AB + BD + AD = ${s} + ${m} + ${h} = ${s + m + h}。`, I(s + m + h, '公分'))],
  R(0, '為什麼 D 是線段 BC 的中點？', ['對稱軸平分對稱點 B、C 的連線', '線段 AD 是三角形裡最長的線段', 'D 到 A 的距離和 D 到 B 的距離一樣'], 'AB = AC，對摺時 B 和 C 重疊，是一組對稱點。對稱軸垂直平分對稱點的連線，所以 D 是線段 BC 的中點。'),
  ['對稱軸垂直平分底邊。', '△ABD 的三條邊是線段 AB、線段 BD 和線段 AD。'],
  [E('whole_base', '用了整條底邊', s + 2 * m + h, '線段 BD 只是線段 BC 的一半。', 0), E('big', '算成大三角形的周長', 2 * s + 2 * m, '這是△ABC 的周長。題目問的是△ABD。', 1), E('no_ad', '漏了線段 AD', s + m, '線段 AD 也是△ABD 的一條邊。', 1)], fig) }
  return { params: { m, h, mode }, ...item(head + '△ABC 的面積是幾平方公分？寫整數，不用寫單位。', [
    S('判斷線段 AD 和線段 BC 的關係', '對稱軸垂直平分線段 BC，所以 AD ⊥ BC。線段 AD 是底邊 BC 上的高。', C(['互相垂直', '互相平行', '長度相同'], 0), 'B 和 C 是對稱點。對稱軸和對稱點的連線之間有固定的夾角。', '線段 AD 和線段 BC 有什麼關係？'),
    S('用底 × 高 ÷ 2 算面積', `${2 * m} × ${h} ÷ 2 = ${m * h}。`, I(m * h, '平方公分'))],
  R(0, '為什麼線段 AD 可以當作底邊 BC 上的高？', ['對稱軸和對稱點的連線垂直', '線段 AD 把三角形分成兩塊', '線段 AD 比線段 AB 短'], 'B 和 C 是一組對稱點，對稱軸垂直平分線段 BC，所以 AD ⊥ BC。和底邊垂直的線段才是高。'),
  ['高要和底邊垂直。想想對稱軸和底邊的夾角。', '三角形的面積是底乘以高，再除以二。'],
  [E('no_div', '沒有除以二', 2 * m * h, '三角形的面積是底乘以高，再除以二。', 1), E('slant', '把斜的邊當成高', m * s, '高要和底邊垂直。線段 AB 是斜的，不是高。', 1), E('half', '只算了一半', m * h / 2, '這是△ABD 的面積。△ABC 有兩個這樣的三角形。', 1)], fig) }
})
// Kite-shaped objects: each has its own side lengths and unit.
const KITES = [
  { head: n => `${n}做了一個箏形的風箏`, u: '公分', ps: [30, 35, 40, 45], qs: [55, 60, 65, 70, 80], rim: '沿著風箏的邊緣拉一圈細繩，細繩要' },
  { head: () => '美術館有一扇箏形的窗戶', u: '公分', ps: [40, 50, 60], qs: [80, 90, 100, 110], rim: '沿著窗戶的邊緣裝一圈木框，木框要' },
  { head: () => '公園有一塊箏形的花圃', u: '公尺', ps: [3, 4, 5, 6], qs: [7, 8, 9, 10, 12], rim: '沿著花圃的邊緣圍一圈籬笆，籬笆要' }]
const kitePts = (p, q) => { const w = 0.6 * p; return [[0, r2(Math.sqrt(p * p - w * w)), 'A'], [-w, 0, 'B'], [0, -r2(Math.sqrt(q * q - w * w)), 'C'], [w, 0, 'D']] }
T('s2.d2.b', 2, 2, true, rng => {
  const o = rng.int(0, 2), k = KITES[o], name = rng.pick(NAMES), p = rng.pick(k.ps), q = rng.pick(k.qs), mode = rng.int(0, 1), u = k.u, total = 2 * p + 2 * q, pts = kitePts(p, q)
  const fig = poly('箏形 ABCD。A 在上面，C 在下面，B 在左邊，D 在右邊。一條直的虛線是對稱軸，通過 A 和 C。圖上只標了左邊的邊。', [{ points: pts, sides: [`${p} ${u}`, mode ? '?' : `${q} ${u}`, null, null] }], [{ from: [0, pts[0][1] + 2], to: [0, pts[2][1] - 2], dashed: true, label: '對稱軸' }])
  const head = `${k.head(name)} ABCD，直線 AC 是對稱軸。`
  if (mode === 0) return { params: { o, p, q, mode, name: o ? '' : name }, ...item(`${head}AB = ${p} ${u}，BC = ${q} ${u}。${k.rim}幾${u}？寫整數，不用寫單位。`, [
    S('找出線段 CD 的長度', `直線 AC 是對稱軸，B 和 D 是對稱點。線段 CD 和線段 CB 是對稱線段，CD = ${q} ${u}。同樣地，AD = AB = ${p} ${u}。`, I(q), '直線 AC 是對稱軸。對摺時，線段 CD 和哪一條邊重疊？', `線段 CD 長幾${u}？`),
    S('四條邊加起來', `${p} + ${q} + ${q} + ${p} = ${total}。`, I(total, u))],
  R(0, '為什麼線段 CD 和線段 CB 一樣長？', ['C 在對稱軸上，B 和 D 是對稱點', '線段 CD 和線段 CB 都是比較長的邊', '四邊形的對邊一樣長'], '沿直線 AC 對摺，C 不動，B 和 D 重疊，所以線段 CB 和線段 CD 重疊，是對稱線段。'),
  ['對稱軸右邊的兩條邊，和左邊的兩條邊對稱。', '先寫出四條邊各是多長，再相加。'],
  [E('half', '只加了左邊兩條', p + q, '這只是對稱軸一邊的兩條邊。另一邊還有兩條。', 1), E('all_short', '四條邊都當成短的', 4 * p, '箏形的四條邊不是都一樣長。對稱的兩條才等長。', 0), E('all_long', '四條邊都當成長的', 4 * q, '箏形的四條邊不是都一樣長。對稱的兩條才等長。', 0)], fig) }
  return { params: { o, p, q, mode, name: o ? '' : name }, ...item(`${head}AB = ${p} ${u}。${k.rim.replace(/，.*$/, '')}，剛好用了 ${total} ${u}。線段 BC 長幾${u}？寫整數，不用寫單位。`, [
    S('算出對稱軸一邊的兩條邊的和', `對稱軸兩邊的邊長一樣：AB + BC = AD + DC。${total} ÷ 2 = ${p + q}。`, I(p + q), '對稱軸兩邊各有兩條邊，兩邊的總長一樣。', `線段 AB 和線段 BC 合起來幾${u}？`),
    S('減掉線段 AB', `${p + q} − ${p} = ${q}。`, I(q, u))],
  R(0, '為什麼可以先把全長除以 2？', ['對稱軸兩邊的邊完全重疊，總長相同', '箏形的四條邊分成上面兩條和下面兩條', '箏形的邊數是偶數'], '沿直線 AC 對摺，左邊的線段 AB、BC 和右邊的線段 AD、DC 重疊。所以左邊兩條的和等於右邊兩條的和，各是全長的一半。'),
  ['對稱軸把一圈分成一樣長的兩半。', '一半裡面有一條已經知道的邊和一條要求的邊。'],
  [E('minus_once', '只減了一條短邊', total - p, '一圈有四條邊。線段 AD 和線段 AB 一樣長，也要減掉，剩下的還要平分。', 0), E('no_halve', '減掉兩條短邊後沒有平分', total - 2 * p, '這是線段 BC 和線段 CD 的和。兩條一樣長，要平分。', 1), E('quarter', '直接分成四份', total / 4, '箏形的四條邊不是都一樣長，不能直接分成四份。', 0)], fig) }
})
// [half diagonal, half diagonal, side] of rhombi.
const RHO = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [12, 16, 20], [7, 24, 25], [20, 21, 29], [10, 24, 26], [15, 20, 25]]
T('s2.d2.c', 2, 2, false, rng => {
  const t = rng.pick(RHO), flip = rng.int(0, 1), mode = rng.int(0, 1), a = t[flip], b = t[1 - flip], s = t[2]
  // drawn with the longer diagonal lying flat, so the names have room; lengths are given in the question, not on the figure
  const flat = a >= b, [pa, pb, pc, pd] = flat ? [[-a, 0], [0, -b], [a, 0], [0, b]] : [[0, a], [-b, 0], [0, -a], [b, 0]]
  const fig = { type: 'geometry', alt: `菱形 ABCD。${flat ? 'A 在左邊，B 在下面，C 在右邊，D 在上面' : 'A 在上面，B 在左邊，C 在下面，D 在右邊'}。兩條虛線是對角線 AC 和 BD，交點是 O。圖上沒有寫長度。`, data: { shapes: [[pa, pb, pc, pd]],
    lines: [{ from: pa, to: pc, kind: 'segment', dashed: true }, { from: pb, to: pd, kind: 'segment', dashed: true }], points: [[...pa, 'A'], [...pb, 'B'], [...pc, 'C'], [...pd, 'D'], [0, 0, 'O']] } }
  const head = `菱形 ABCD 的兩條對角線 AC 和 BD 交於 O。AC = ${2 * a} 公分，BD = ${2 * b} 公分，AB = ${s} 公分。`
  if (mode === 0) return { params: { a, b, mode }, ...item(head + '△AOB 的周長是幾公分？寫整數，不用寫單位。', [
    S('求線段 AO', `直線 BD 是對稱軸，A 和 C 是對稱點，所以 O 是線段 AC 的中點。${2 * a} ÷ 2 = ${a}。`, I(a), '菱形的兩條對角線互相平分。', '線段 AO 長幾公分？'),
    S('求線段 BO', `直線 AC 也是對稱軸，O 是線段 BD 的中點。${2 * b} ÷ 2 = ${b}。`, I(b), '另一條對角線也被平分。', '線段 BO 長幾公分？'),
    S('三條邊加起來', `${a} + ${b} + ${s} = ${a + b + s}。`, I(a + b + s, '公分'))],
  R(0, '為什麼 O 是線段 AC 的中點？', ['A 和 C 是對稱點，連線被對稱軸平分', '兩條線段相交時，交點就是兩條線段各自的中點', '線段 AC 比線段 AB 長'], '沿直線 BD 對摺，A 和 C 重疊，是一組對稱點。對稱軸垂直平分對稱點的連線，所以 O 是線段 AC 的中點。'),
  ['菱形的兩條對角線都是對稱軸，所以互相垂直平分。', '△AOB 的三條邊是線段 AO、線段 BO 和線段 AB。'],
  [E('whole_diag', '用了整條對角線', 2 * a + 2 * b + s, '線段 AO 和線段 BO 都只是對角線的一半。', 0), E('rhombus', '算成菱形的周長', 4 * s, '這是菱形的周長。題目問的是△AOB。', 2), E('no_side', '漏了線段 AB', a + b, '線段 AB 也是△AOB 的一條邊。', 2)], fig) }
  return { params: { a, b, mode }, ...item(head + '菱形 ABCD 的面積是幾平方公分？寫整數，不用寫單位。', [
    S('求線段 BO', `直線 AC 是對稱軸，B 和 D 是對稱點，所以 O 是線段 BD 的中點。${2 * b} ÷ 2 = ${b}。`, I(b), '菱形的兩條對角線互相平分。', '線段 BO 長幾公分？'),
    S('求△ABC 的面積', `對角線互相垂直，所以用線段 AC 當底，線段 BO 就是高。${2 * a} × ${b} ÷ 2 = ${a * b}。`, I(a * b), '對角線互相垂直，所以其中一段可以當高。底是另一條對角線。', '△ABC 的面積是幾平方公分？'),
    S('加上對稱的另一半', `△ADC 和 △ABC 對稱，面積相同。${a * b} × 2 = ${2 * a * b}。`, I(2 * a * b, '平方公分'))],
  R(1, '為什麼線段 BO 可以當△ABC 的高？', ['菱形的兩條對角線互相垂直', '線段 BO 是對角線的一半', '線段 BO 比線段 AB 短，高要比邊短'], '直線 AC 是對稱軸，B 和 D 是對稱點，所以 AC ⊥ BD。線段 BO 和底邊 AC 垂直，就是高。'),
  ['用一條對角線把菱形分成兩個對稱的三角形。', '這個三角形的底是一條對角線，高是另一條對角線的一半。'],
  [E('product', '兩條對角線直接相乘', 4 * a * b, '兩條對角線相乘，是外面長方形的面積。菱形只有它的一半。', 1), E('one_triangle', '只算了一個三角形', a * b, '這是△ABC 的面積。菱形還有對稱的另一半。', 2), E('side_square', '用邊長乘邊長', s * s, '邊長乘邊長是正方形的算法。菱形要用對角線來算。', 1)], fig) }
})
const KA = [50, 60, 70, 80, 90, 100, 110, 120], KX = [85, 90, 95, 100, 105, 110, 115, 120, 125]
const ANGLES = KA.flatMap(a => KX.map(x => [a, x, 360 - a - 2 * x])).filter(([a, , c]) => c >= 30 && c !== a)
const angleFig = (a, x, c, marks) => {
  const len = Math.sin(rad(x)) / Math.sin(rad(c / 2)), sx = Math.sin(rad(a / 2)), cy = Math.cos(rad(a / 2))
  return poly('箏形 ABCD。A 在上面，C 在下面，B 在左邊，D 在右邊。線段 AB 和線段 AD 有一樣的等長記號，線段 CB 和線段 CD 有另一種等長記號。圖上標了兩個角的度數，要求的角寫問號。', [{ points: [[0, 0, 'A'], [r2(-10 * sx), r2(-10 * cy), 'B'], [0, r2(-10 * len), 'C'], [r2(10 * sx), r2(-10 * cy), 'D']], sides: [null, null, null, null], ticks: [1, 2, 2, 1], angles: marks }])
}
T('s2.d3.a', 2, 3, false, rng => {
  const [a, x, c] = rng.pick(ANGLES), mode = rng.int(0, 1)
  const why = step => R(step, '為什麼 ∠B 和 ∠D 一樣大？', ['對摺時 ∠B 和 ∠D 重疊', '四邊形裡面相對的角會一樣大', '∠B 和 ∠D 比 ∠A 大，所以一樣大'], 'AB = AD，CB = CD，所以直線 AC 是對稱軸，B 和 D 是對稱點。對摺時 ∠B 和 ∠D 重疊，是對稱角。')
  if (mode === 0) return { params: { a, x, mode }, ...item(`箏形 ABCD 中，AB = AD，CB = CD。∠A = ${a}°，∠B = ${x}°。∠C 是幾度？寫整數，不用寫單位。`, [
    S('寫出 ∠D', `直線 AC 是對稱軸，∠D 和 ∠B 是對稱角，∠D = ${x}°。`, I(x), '直線 AC 是對稱軸。對摺時，∠D 和哪一個角重疊？', '∠D 是幾度？'),
    S('用四個角的和去減', `四邊形四個角的和是 360°。360 − ${a} − ${x} − ${x} = ${c}。`, I(c, '度'))], why(0),
  ['先找出對稱軸，再找出哪兩個角是對稱角。', '四邊形四個角的和是固定的。減掉知道的三個角。'],
  [E('one_b', '只減了一個 ∠B', 360 - a - x, '∠D 也要減掉。它和 ∠B 一樣大。', 1), E('same_as_a', '寫成和 ∠A 一樣', a, 'A 和 C 都在對稱軸上，∠A 和 ∠C 不是對稱角，不一定相等。', 0), E('triangle_sum', '用了三角形的內角和', 180 - a - x, '四邊形四個角的和是三百六十度，不是一百八十度。而且有兩個角要減。', 1)], angleFig(a, x, c, [{ at: 0, label: a + '°' }, { at: 1, label: x + '°' }, { at: 2, label: '?' }])) }
  return { params: { a, x, mode }, ...item(`箏形 ABCD 中，AB = AD，CB = CD。∠A = ${a}°，∠C = ${c}°。∠B 是幾度？寫整數，不用寫單位。`, [
    S('算出 ∠B 和 ∠D 的和', `四邊形四個角的和是 360°。360 − ${a} − ${c} = ${2 * x}。`, I(2 * x), '四邊形四個角的和是三百六十度。先減掉知道的兩個角。', '∠B 和 ∠D 合起來幾度？'),
    S('兩個對稱角相等，平分', `∠B 和 ∠D 是對稱角，一樣大。${2 * x} ÷ 2 = ${x}。`, I(x, '度'))], why(1),
  ['先找出對稱軸，再找出哪兩個角是對稱角。', '四個角的和減掉知道的兩個角，剩下的是兩個一樣大的角。'],
  [E('no_halve', '沒有平分', 2 * x, '這是 ∠B 和 ∠D 的和。兩個角一樣大，要平分。', 1), E('average', '取 ∠A 和 ∠C 的平均', (a + c) / 2, '∠B 不是 ∠A 和 ∠C 的平均。要用四個角的和去減。', 0), E('triangle_sum', '用了三角形的內角和', 180 - a - c > 0 ? (180 - a - c) / 2 : null, '四邊形四個角的和是三百六十度，不是一百八十度。', 0)].filter(e => e.match != null), angleFig(a, x, c, [{ at: 0, label: a + '°' }, { at: 2, label: c + '°' }, { at: 1, label: '?' }])) }
})
const CNUM = ['', '', '', '三', '四', '五', '六', '七', '八', '九', '十', '', '十二']
// name of a regular polygon in words: 正三角形, 正方形, 正五邊形 ...
const NG = n => n === 3 ? '正三角形' : n === 4 ? '正方形' : `正${CNUM[n]}邊形`
// Regular-polygon objects, each with the side counts that are realistic for it.
const NGONS = [
  { head: (n, name) => `${name}在工藝課做了一個${NG(n)}的杯墊`, ns: [4, 5, 6, 7, 8, 9, 10, 12] },
  { head: n => `公園的涼亭，地板是${NG(n)}`, ns: [5, 6, 8] },
  { head: (n, name) => `${name}設計了一個${NG(n)}的徽章`, ns: [3, 4, 5, 6, 7, 8, 9, 10, 12] }]
const ngonFig = n => poly(`一個${NG(n)}，沒有畫對稱軸。`, [{ points: Array.from({ length: n }, (_, i) => [r2(5 * Math.sin(rad(360 * i / n + (n === 4 ? 45 : 0)))), r2(5 * Math.cos(rad(360 * i / n + (n === 4 ? 45 : 0))))]), sides: Array(n).fill(null) }])
T('s2.d3.b', 2, 3, true, rng => {
  const o = rng.int(0, 2), g = NGONS[o], name = rng.pick(NAMES), n = rng.pick(g.ns), even = n % 2 === 0, mode = rng.pick(even ? [0, 1, 2] : [0, 2])
  const head = `${g.head(n, name)}。接著沿著每一條對稱軸畫一條線：通過頂點的畫紅線，不通過任何頂點的畫藍線。`
  const count = S('寫出對稱軸的條數', `${NG(n)}有 ${n} 條對稱軸。`, I(n), '正多邊形有幾條邊，就有幾條對稱軸。', `${NG(n)}一共有幾條對稱軸？`)
  const params = { o, n, mode, name: o === 1 ? '' : name }
  if (mode === 2) return { params, ...item(head + `這些線都通過中心。紅線和藍線合起來，把這個${NG(n)}分成幾塊？寫整數，不用寫單位。`, [count,
    S('每條線通過中心，算出塊數', `${n} 條線都通過中心。每條線在中心的兩邊各有一段，一共 ${2 * n} 段，圍著中心隔出 ${2 * n} 塊。`, I(2 * n, '塊'))],
  R(1, '為什麼塊數是線的條數的兩倍？', ['每條線在中心的兩邊各有一段', '每條線有兩個端點', '紅線和藍線各算一次'], '這些線都通過中心。從中心看出去，每條線往兩個方向各伸出一段。相鄰兩段之間夾出一塊，段數就是塊數。'),
  ['先算一共畫了幾條線。紅線和藍線都要算。', '這些線都通過同一點。數一數從中心往外伸出幾段。'],
  [E('lines', '寫成線的條數', n, '這是線的條數。每條線通過中心，會把圖形切成更多塊。', 1), E('plus_one', '當成平行線來算', n + 1, '這些線都通過同一點，不是平行的線。數數看中心周圍有幾塊。', 1)], ngonFig(n)) }
  const red = even ? n / 2 : n, ans = mode === 0 ? red : n / 2
  const split = even ? `${n} 是偶數。通過兩個相對頂點的對稱軸有 ${n / 2} 條，是紅線。通過兩條對邊中點的對稱軸有 ${n / 2} 條，是藍線。` : `${n} 是奇數。每一條對稱軸都通過一個頂點和它對邊的中點，所以 ${n} 條都是紅線，沒有藍線。`
  const errors = even ? [E('all', '全部都算', n, mode === 0 ? '邊數是偶數時，有一半的對稱軸通過兩條對邊的中點，不通過頂點。' : '邊數是偶數時，有一半的對稱軸通過頂點，那些是紅線。', 1), E('double', '算成兩倍', 2 * n, '一條對稱軸只畫一條線，不管它通過幾個頂點。', 1)]
    : [E('half', '用了偶數邊的分法', (n - 1) / 2, '邊數是奇數時，沒有「相對的頂點」。每一條對稱軸都通過一個頂點和它對邊的中點。', 1), E('double', '算成兩倍', 2 * n, '一條對稱軸只畫一條線，不管它通過幾個點。', 1)]
  return { params, ...item(head + (mode === 0 ? '紅線有幾條？' : '藍線有幾條？') + '寫整數，不用寫單位。', [count,
    S('看邊數是奇數還是偶數，分出兩種對稱軸', split, I(ans, '條'))],
  R(1, '正多邊形的對稱軸，為什麼要先看邊數是奇數還是偶數？', ['偶數邊才有相對的頂點和相對的邊', '奇數邊的正多邊形沒有對稱軸', '偶數邊的對稱軸條數比較多'], '邊數是偶數時，頂點的正對面是另一個頂點，邊的正對面是另一條邊，所以對稱軸有兩種。邊數是奇數時，頂點的正對面是邊的中點，只有一種。'),
  ['先算一共有幾條對稱軸。', '從一個頂點往中心畫過去，看正對面是頂點還是邊的中點。'],
  errors, ngonFig(n)) }
})
B('s2.b1', 2, 1, false, item('正方形 ABCD 中，對角線 AC 是一條對稱軸。∠BAC 是幾度？寫整數，不用寫單位。', [
  S('寫出 ∠BAD', '正方形的每個角都是直角，∠BAD = 90°。', I(90), '正方形的四個角一樣大，都是直角。', '∠BAD 是幾度？'),
  S('對稱軸把這個角分成兩個對稱角', '沿直線 AC 對摺，B 和 D 重疊，所以 ∠BAC 和 ∠DAC 重疊，一樣大。90 ÷ 2 = 45。', I(45, '度'))],
R(1, '為什麼 ∠BAC 和 ∠DAC 一樣大？', ['它們是對稱角', '它們在正方形的左下方', '正方形的四個角是直角'], '直線 AC 是對稱軸。對摺時 A、C 不動，B 和 D 重疊，所以 ∠BAC 和 ∠DAC 重疊，是對稱角。'),
['對角線通過 A，把 A 的直角分成兩個角。', '這兩個角對摺時會重疊。'],
[E('whole', '寫成整個直角', 90, '這是整個 ∠BAD。對角線把它分成兩個角。', 0), E('third', '分成三份', 30, '對稱軸把這個角分成兩個一樣大的角，不是三個。', 1), E('sixty', '當成正三角形的角', 60, '△ABC 有一個直角，不是正三角形。', 1)]))
B('s2.b2', 2, 2, false, item('哪些圖形的「兩條對角線都是對稱軸」？選出全部。', [
  S('想箏形有幾條對角線是對稱軸', '箏形只有一條對稱軸，就是通過兩個「等長的邊夾出的頂點」的那條對角線。', I(1), '箏形有幾條對稱軸，就最多有幾條對角線是對稱軸。', '箏形有幾條對角線是對稱軸？'),
  S('一個一個檢查', '菱形和正方形沿任一條對角線對摺都會重疊。長方形和平行四邊形沿對角線對摺不會重疊。等腰梯形的對稱軸通過上底和下底的中點，不是對角線。', M(['菱形', '正方形', '長方形（不是正方形）', '箏形（不是菱形）', '平行四邊形（不是菱形）', '等腰梯形'], [0, 1]))],
R(1, '長方形（不是正方形）沿對角線對摺，為什麼不會重疊？', ['相鄰的兩條邊不一樣長', '長方形沒有對稱軸', '長方形的對角線不一樣長'], '沿對角線對摺時，長的邊會疊到短的邊那一側。兩條邊不等長，所以頂點疊不在一起。'),
['想像沿著對角線對摺，看另外兩個頂點會不會疊在一起。', '對角線是對稱軸時，它兩側相鄰的邊要等長。'],
[E('rectangle', '把長方形算進去', [1, 2], '長方形（不是正方形）的對稱軸通過對邊的中點，不是對角線。另外，還有一個符合的圖形沒有選到。', 1), E('kite', '把箏形算進去', [0, 3], '箏形只有一條對角線是對稱軸。另外，還有一個符合的圖形沒有選到。', 0), E('kite_b', '把箏形算進去', [1, 3], '箏形只有一條對角線是對稱軸。另外，還有一個符合的圖形沒有選到。', 0), E('parallelogram', '把平行四邊形算進去', [0, 4], '平行四邊形（不是菱形）沒有對稱軸。另外，還有一個符合的圖形沒有選到。', 1), E('trapezoid', '把等腰梯形算進去', [1, 5], '等腰梯形的對稱軸通過上底和下底的中點，不是對角線。另外，還有一個符合的圖形沒有選到。', 1)]))
B('s2.b3', 2, 2, true, item('小安做了一個箏形的風箏 ABCD，AB = AD，CB = CD，兩根竹條 AC 和 BD 交於 O。他說：「箏形是線對稱圖形，所以兩根竹條互相垂直平分。」他的說法哪裡有問題？', [
  S('找出對稱軸', 'AB = AD，CB = CD。沿直線 AC 對摺，B 和 D 重疊。對稱軸是直線 AC。', C(['直線 AC', '直線 BD', '直線 AC 和直線 BD 都是'], 0), '對稱軸兩側相鄰的邊要等長。看哪一條對角線符合。', '風箏的對稱軸是哪一條直線？'),
  S('看哪一根竹條被平分，選出問題', 'B 和 D 是對稱點，所以直線 AC 垂直平分線段 BD。A 和 C 都在對稱軸上，不是對稱點，線段 AO 和線段 CO 不一定等長。', C(['只有竹條 BD 被平分，竹條 AC 不一定被平分', '兩根竹條其實不垂直', '只有竹條 AC 被平分，竹條 BD 不一定被平分', '箏形不是線對稱圖形'], 0))],
R(1, '為什麼竹條 AC 不一定被 O 平分？', ['A 和 C 不是對稱點', '竹條 AC 比竹條 BD 長', '兩根竹條的交點不在風箏的正中央'], '對稱軸只平分對稱點的連線。A 和 C 都在對稱軸上，它們的對稱點是自己，所以線段 AO 和線段 CO 不會互相重疊。'),
['先找出哪一條對角線是對稱軸。', '對稱軸垂直平分的是對稱點的連線。看哪兩個頂點是對稱點。'],
[E('not_perpendicular', '以為不垂直', 1, '直線 AC 是對稱軸，B 和 D 是對稱點，所以兩根竹條是垂直的。', 1), E('reversed', '弄反了被平分的竹條', 2, '被平分的是對稱點的連線。A 和 C 在對稱軸上，不是對稱點。', 1), E('no_symmetry', '以為箏形不對稱', 3, '沿直線 AC 對摺，B 和 D 會重疊，箏形是線對稱圖形。', 0)]))
B('s2.b4', 2, 3, false, item('等腰三角形 ABC 中，AB = AC，D 是線段 BC 的中點。下面哪些一定成立？選出全部。', [
  S('找出對稱軸', '等腰三角形的對稱軸通過頂角的頂點 A 和底邊的中點 D，就是直線 AD。', C(['直線 AD', '直線 BC', '直線 AB'], 0), '等腰三角形的對稱軸通過頂角的頂點。', '△ABC 的對稱軸是哪一條直線？'),
  S('用對摺檢查每個選項', '沿直線 AD 對摺，B 和 C 重疊。所以 AD ⊥ BC，∠BAD = ∠CAD，∠B = ∠C。線段 AD 和線段 BD 不會互相重疊；線段 AB 和線段 BC 也不會。', M(['AD ⊥ BC', '∠BAD = ∠CAD', '∠B = ∠C', 'AD = BD', 'AB = BC'], [0, 1, 2]))],
R(1, '為什麼 AD ⊥ BC？', ['對稱軸和對稱點的連線垂直', '等腰三角形有一個角是直角', '線段 AD 是三角形裡最短的線段'], 'B 和 C 是一組對稱點，直線 AD 是對稱軸。對稱軸垂直平分對稱點的連線，所以 AD ⊥ BC。'),
['先找出對稱軸，再想像沿著它對摺。', '對摺時會重疊的才一定相等。在對稱軸同一邊的兩條線段，不一定等長。'],
[E('ad_bd', '以為 AD 和 BD 等長', [0, 1, 3], '線段 AD 和線段 BD 在對稱軸的同一邊，對摺時不會互相重疊，不一定等長。另外，還有一個成立的選項沒有選到。', 1), E('ab_bc', '以為三條邊都等長', [0, 2, 4], '題目只說 AB 和 AC 等長。線段 BC 被對稱軸平分，不一定和它們等長。另外，還有一個成立的選項沒有選到。', 1), E('ab_bc_b', '以為三條邊都等長', [1, 2, 4], '題目只說 AB 和 AC 等長。線段 BC 被對稱軸平分，不一定和它們等長。另外，還有一個成立的選項沒有選到。', 1), E('ad_bd_b', '以為 AD 和 BD 等長', [1, 2, 3], '線段 AD 和線段 BD 在對稱軸的同一邊，對摺時不會互相重疊，不一定等長。另外，還有一個成立的選項沒有選到。', 1)]))

// ---------- mix sets ----------
const FLAG_CUTS = [...CUTS[0].list, [24, 7, 25], [21, 20, 29], [28, 21, 35], [24, 18, 30]]
X(1, rng => {
  const [a, b, c] = rng.pick(FLAG_CUTS), name = rng.pick(NAMES), per = 2 * b + 2 * c, roll = 100
  const n = rng.pick([4, 5, 6, 7, 8, 9].filter(v => per * v % roll !== 0)), total = per * n, whole = Math.floor(total / roll)
  const first = item(`第 1 步。${name}把色紙對摺，從摺線的地方剪下一個直角三角形：沿著摺線的邊長 ${a} 公分，和摺線垂直的邊長 ${b} 公分，斜的那一刀長 ${c} 公分。打開後是一面線對稱的三角旗。三角旗的底邊長幾公分？寫整數，不用寫單位。`, [
    S('想打開後兩條邊怎麼排', '摺線兩邊各有一條和摺線垂直的邊。兩條都和摺線垂直，又在摺線上的同一點相接，所以接成一條直線。', C(['接成一條直線', '疊在一起', '互相垂直'], 0), '兩條邊都和摺線垂直，又接在摺線上的同一點。', '摺線兩邊各有一條和摺線垂直的邊。打開後它們怎麼排？'),
    S('兩條一樣長的邊相加', `對稱線段等長。${b} + ${b} = ${2 * b}。`, I(2 * b, '公分'))],
  R(1, '摺線兩邊的那兩條邊，為什麼一樣長？', ['它們是對稱線段', '它們都比斜的那一刀短', '色紙的四條邊一樣長'], '摺線是對稱軸。剪出來的邊和打開後另一側的邊，對摺時重疊，是對稱線段，所以等長。'),
  ['摺線是對稱軸。對稱軸兩邊的圖形一樣。', '底邊是由兩條和摺線垂直的邊接成的。'],
  [E('one_side', '只寫了一邊', b, '這只是摺線一邊的長度。打開後另一邊還有一樣長的一段。', 1), E('slant', '用了斜的那一刀', 2 * c, '斜的那一刀打開後是兩條斜邊，不是底邊。', 0), E('fold', '用了摺線上的邊', 2 * a, '沿著摺線的邊在三角旗的中間，打開後還是一條，不會變成兩倍。', 0)])
  const second = item(`第 2 步。打開後的三角旗，底邊長 ${2 * b} 公分。剪的時候，斜的那一刀長 ${c} 公分，摺線上的邊長 ${a} 公分。沿著三角旗的邊緣貼一圈緞帶，一面旗要幾公分的緞帶？寫整數，不用寫單位。`, [
    S('寫出另一條斜邊的長度', `兩條斜邊是對稱線段。另一條也是 ${c} 公分。`, I(c), '斜的那一刀剪過兩層紙，打開後摺線兩邊各有一條。', '打開後有兩條斜邊。另一條斜邊長幾公分？'),
    S('三條邊加起來', `摺線在三角旗的裡面，不是邊緣。${2 * b} + ${c} + ${c} = ${per}。`, I(per, '公分'))],
  R(1, '摺線上的那條邊，為什麼不用貼緞帶？', ['打開後它在三角旗的裡面，不是邊緣', '它比兩條斜邊短，緞帶要先貼在長的邊上', '緞帶要貼在斜的邊上'], '摺線是對稱軸，打開後在三角旗的正中間。邊緣只有底邊和兩條斜邊。'),
  ['三角旗的邊緣有三條邊：一條底邊和兩條斜邊。', '摺線在三角旗的裡面。'],
  [E('one_slant', '斜邊只算一條', 2 * b + c, '打開後有兩條斜邊，它們是對稱線段。', 0), E('with_fold', '把摺線也算進去', per + a, '摺線在三角旗裡面，不是邊緣，不用貼緞帶。', 1), E('folded', '算成對摺時的周長', a + b + c, '這是還沒打開時的周長。打開後摺線不是邊緣，底邊也變長了。', 1)])
  const third = item(`第 3 步。一面三角旗要 ${per} 公分的緞帶。班上要做 ${n} 面一樣的三角旗。一共要幾公分的緞帶？寫整數，不用寫單位。`, [
    S('選出算式', `每一面都要 ${per} 公分，一共 ${n} 面，所以是 ${n} 個 ${per}。`, C([`${per} × ${n}`, `${per} + ${n}`, `${per} ÷ ${n}`], 0), '每一面旗用掉的緞帶一樣長。同樣的長度重複很多次。', '哪一個算式可以算出全部的緞帶長度？'),
    S('算出來', `${per} × ${n} = ${total}。`, I(total, '公分'))],
  R(0, '為什麼每一面旗要的緞帶都一樣長？', ['每一面旗的形狀和大小都一樣', '緞帶是從同一捲剪下來的', '每一面旗都有三條邊'], '題目說做的是一樣的三角旗。形狀和大小相同，邊緣的長度就相同。'),
  ['每一面旗要的緞帶一樣長。', '把一面旗的長度重複加，加的次數是旗子的面數。'],
  [E('add', '相加', per + n, '面數不是長度，不能和公分直接相加。', 0), E('one_less', '少算一面', per * (n - 1), '每一面旗都要算，數一數面數。', 1), E('one_more', '多算一面', per * (n + 1), '每一面旗只算一次，數一數面數。', 1)])
  const fourth = item(`第 4 步。一共要 ${total} 公分的緞帶。緞帶一捲長 ${roll} 公分，只能整捲買。至少要買幾捲？寫整數，不用寫單位。`, [
    S('看需要的長度裡有幾個整捲', `${total} ÷ ${roll} = ${whole} 餘 ${total % roll}。`, I(whole), '用需要的長度除以一捲的長度，先看商。', `${total} 公分裡面，有幾個完整的 ${roll} 公分？`),
    S('剩下的長度也要一捲', `還剩 ${total % roll} 公分沒有緞帶可用，要多買一捲。${whole} + 1 = ${whole + 1}。`, I(whole + 1, '捲'))],
  R(1, '有餘數時，為什麼要多買一捲？', ['剩下的那一段也需要緞帶', '多買一捲可以留著下次用', '除法的答案要再加 1 才對'], `買 ${whole} 捲只有 ${whole * roll} 公分，比需要的 ${total} 公分少。剩下的部分也要有緞帶，所以要再買一捲。`),
  ['先用除法看需要幾個整捲。', '如果還有剩下的長度，買的捲數不夠，要再多一捲。'],
  [E('floor', '沒有進位', whole, '這樣買的緞帶不夠長。剩下的那一段也需要一捲。', 1), E('total', '寫成總長度', total, '這是需要的緞帶長度。題目問的是要買幾捲。', 0)])
  return { params: { a, b, n, name }, context: `${name}的班上要布置教室。大家把色紙對摺，再剪出線對稱的三角旗，然後在旗子的邊緣貼緞帶。`, items: [[1, first], [1, second], [1, third], [1, fourth]] }
})
const ROOMS = ['舞蹈教室', '體操教室', '韻律教室']
X(2, rng => {
  const name = rng.pick(NAMES), room = rng.pick(ROOMS), d = rng.pick([180, 200, 220, 240, 250, 260, 280, 300]), s = rng.pick([30, 40, 50, 60, 70, 80]), w = rng.pick([10, 20, 30, 40]), now = d - s, target = 2 * (now - w)
  const first = item(`第 1 步。${name}站在${room}的大鏡子前，離鏡面 ${d} 公分。鏡子裡的像和${name}，以鏡面為對稱軸互相對稱。${name}和像相距幾公分？寫整數，不用寫單位。`, [
    S('寫出像到鏡面的距離', `像和${name}是對稱的，到鏡面的距離相等，也是 ${d} 公分。`, I(d), '一組對稱點到對稱軸的距離相等。', '鏡子裡的像離鏡面幾公分？'),
    S('兩段相加', `${d} + ${d} = ${2 * d}。`, I(2 * d, '公分'))],
  R(0, '像到鏡面的距離，為什麼和人到鏡面的距離一樣？', ['對稱軸平分對稱點的連線', '鏡子的寬度固定，所以兩邊的距離也固定', '像和人一樣高，所以距離也一樣'], '人和像以鏡面為對稱軸互相對稱。對稱軸垂直平分對稱點的連線，所以兩邊到鏡面一樣遠。'),
  ['像在鏡面的另一邊。', '人到像的距離，是「人到鏡面」和「鏡面到像」兩段合起來。'],
  [E('one_side', '只算到鏡面', d, '這是人到鏡面的距離。像在鏡面的另一邊，還有一樣長的一段。', 1), E('half', '除以二', d / 2, '鏡面在人和像的正中間，所以人到像的距離比人到鏡面遠。', 1)])
  const second = item(`第 2 步。${name}原來離鏡面 ${d} 公分，和像相距 ${2 * d} 公分。${name}往鏡子走近 ${s} 公分。現在${name}和像相距幾公分？寫整數，不用寫單位。`, [
    S('算出現在離鏡面多遠', `${d} − ${s} = ${now}。`, I(now), '走近以後，離鏡面的距離變短了。', `走近以後，${name}離鏡面幾公分？`),
    S('像到鏡面的距離一樣，兩段相加', `像離鏡面也是 ${now} 公分。${now} + ${now} = ${2 * now}。`, I(2 * now, '公分'))],
  R(1, `${name}走近時，鏡子裡的像會怎樣？`, ['像也往鏡面靠近一樣的距離', '像留在原來的位置，只有人在動', '像往遠離鏡面的方向移動'], '像和人永遠對稱。人離鏡面多遠，像就離鏡面多遠。人靠近，像也靠近一樣多。'),
  ['先算走近以後離鏡面多遠。', '像永遠和人對稱，離鏡面一樣遠。'],
  [E('once', '只減一次', 2 * d - s, '人走近時，像也跟著走近一樣的距離。先算現在離鏡面多遠，再加倍。', 0), E('one_side', '只算到鏡面', now, '這是人到鏡面的距離。像在鏡面的另一邊。', 1), E('away', '方向反了', 2 * (d + s), '走近以後，距離會變短，不會變長。', 0)])
  const third = item(`第 3 步。${name}往鏡子走近了 ${s} 公分，現在和像相距 ${2 * now} 公分。和走近以前比，人和像的距離減少了幾公分？寫整數，不用寫單位。`, [
    S('寫出像往鏡面靠近了多少', `像和人永遠對稱。人靠近 ${s} 公分，像也靠近 ${s} 公分。`, I(s), '人離鏡面多遠，像就離鏡面多遠。人靠近時，像跟著怎麼動？', '鏡子裡的像往鏡面靠近了幾公分？'),
    S('兩邊縮短的距離相加', `${s} + ${s} = ${2 * s}。`, I(2 * s, '公分'))],
  R(1, '人只走了一段，為什麼人和像的距離減少得比較多？', ['像也同時往鏡面靠近一樣的距離', '鏡子會把人走過的距離放大成兩倍', '人往前走的時候，每一步都跨得比較大'], '人和像永遠對稱。人往鏡面靠近多少，像也靠近多少。兩邊都縮短，所以總共縮短兩份。'),
  ['人走近時，鏡面另一邊的像也在動。', '把人這一邊縮短的距離，和像那一邊縮短的距離加起來。'],
  [E('walked', '只算人走的距離', s, '這只是人這一邊縮短的距離。像那一邊也縮短了。', 1), E('now', '寫成現在的距離', 2 * now, '這是現在人和像的距離。題目問的是比原來減少了多少。', 0), E('to_mirror', '寫成現在離鏡面的距離', now, '這是現在人到鏡面的距離。題目問的是人和像的距離減少了多少。', 0)])
  const fourth = item(`第 4 步。${name}每走近 1 公分，人和像的距離就減少 2 公分。現在${name}和像相距 ${2 * now} 公分。老師請${name}站到和像相距 ${target} 公分的位置。${name}還要往鏡子走近幾公分？寫整數，不用寫單位。`, [
    S('算出距離要減少多少', `${2 * now} − ${target} = ${2 * w}。`, I(2 * w), '用現在的距離減掉老師要的距離。', '人和像的距離要減少幾公分？'),
    S('人只要走其中的一半', `人走近時，像也走近一樣多。${2 * w} ÷ 2 = ${w}。`, I(w, '公分'))],
  R(1, '為什麼人只要走「要減少的距離」的一半？', ['另一半由像靠近鏡面補上', '鏡子把距離縮小成一半', '人走到鏡面就要停下來'], '人和像永遠對稱。人走近多少，像也走近多少。兩邊各負責一半。'),
  ['先算人和像的距離要減少多少。', '人走近時，像也同時走近一樣的距離。'],
  [E('no_halve', '沒有平分', 2 * w, '這是人和像的距離要減少的量。人走近時像也走近，人只要走其中一半。', 1), E('to_mirror', '寫成到時候離鏡面的距離', target / 2, '這是到時候離鏡面的距離。題目問的是還要走多遠。', 0)])
  return { params: { d, s, w, name, room }, context: `${name}在${room}照鏡子。鏡子裡的像和${name}，以鏡面為對稱軸互相對稱。`, items: [[1, first], [1, second], [1, third], [1, fourth]] }
})
// Kites for the bamboo-frame story: [BO, AO, OC, AB, CB] in cm. AC is the axis; AO < OC.
const FRAMES = [[12, 5, 16, 13, 20], [12, 9, 16, 15, 20], [15, 8, 20, 17, 25], [15, 8, 36, 17, 39], [15, 20, 36, 25, 39], [16, 12, 30, 20, 34], [20, 15, 48, 25, 52], [20, 21, 48, 29, 52], [21, 20, 28, 29, 35], [24, 7, 32, 25, 40], [24, 10, 32, 26, 40], [24, 18, 32, 30, 40], [24, 18, 45, 30, 51], [28, 21, 45, 35, 53], [30, 16, 40, 34, 50], [36, 15, 48, 39, 60], [36, 27, 48, 45, 60], [40, 30, 42, 50, 58], [48, 20, 64, 52, 80], [48, 36, 64, 60, 80]].filter(([b, a1, a2]) => (a1 + a2) * b % 2 === 0)
X(3, rng => {
  const [b, a1, a2] = rng.pick(FRAMES), name = rng.pick(NAMES), ac = a1 + a2, bd = 2 * b, area = ac * b
  const first = item(`第 1 步。${name}的風箏 ABCD 是箏形，AB = AD，CB = CD。直的竹條 AC 和橫的竹條 BD 交於 O，BO = ${b} 公分。橫的竹條 BD 長幾公分？寫整數，不用寫單位。`, [
    S('寫出線段 OD 的長度', `直線 AC 是對稱軸，B 和 D 是對稱點，所以對稱軸平分線段 BD。OD = BO = ${b} 公分。`, I(b), '直線 AC 是對稱軸。它把對稱點的連線分成一樣長的兩段。', '線段 OD 長幾公分？'),
    S('兩段相加', `${b} + ${b} = ${bd}。`, I(bd, '公分'))],
  R(0, '為什麼線段 OD 和線段 BO 一樣長？', ['B 和 D 是對稱點', 'O 是直的竹條的中點', '兩根竹條一樣長'], 'AB = AD，CB = CD，所以直線 AC 是對稱軸，B 和 D 是對稱點。對稱軸垂直平分線段 BD。'),
  ['先找出風箏的對稱軸是哪一根竹條。', '對稱軸平分對稱點的連線。'],
  [E('half', '只寫了一半', b, '這只是 O 到 B 的長度。O 的另一邊還有一樣長的一段。', 1), E('halved', '反而除以二', b / 2, 'BO 是橫的竹條的一半。整根竹條比它長。', 1)])
  const second = item(`第 2 步。橫的竹條 BD 長 ${bd} 公分。直的竹條上，AO = ${a1} 公分，OC = ${a2} 公分。兩根竹條合起來一共長幾公分？寫整數，不用寫單位。`, [
    S('算出直的竹條的長度', `AC = AO + OC = ${a1} + ${a2} = ${ac} 公分。A 和 C 不是對稱點，所以 AO 和 OC 不必一樣長，這裡是 ${a1} 公分和 ${a2} 公分。`, I(ac), '直的竹條是線段 AO 和線段 OC 接起來的。', '直的竹條 AC 長幾公分？'),
    S('兩根竹條相加', `${ac} + ${bd} = ${ac + bd}。`, I(ac + bd, '公分'))],
  R(0, '線段 AO 和線段 OC 為什麼可以不一樣長？', ['A 和 C 都在對稱軸上，不是對稱點', '直的竹條比橫的竹條長', 'O 不在橫的竹條的中點'], '對稱軸只平分對稱點的連線。A 和 C 在對稱軸上，對稱點是自己，線段 AO 和線段 OC 不會互相重疊。'),
  ['直的竹條被 O 分成兩段，兩段不一樣長。', '先算出直的竹條，再加上橫的竹條。'],
  [E('upper_only', '直的竹條只算上半段', a1 + bd, '直的竹條包含線段 AO 和線段 OC 兩段。', 0), E('lower_only', '直的竹條只算下半段', a2 + bd, '直的竹條包含線段 AO 和線段 OC 兩段。', 0), E('no_cross', '漏了橫的竹條', ac, '這只是直的竹條。橫的竹條也要加。', 1)])
  const third = item(`第 3 步。直的竹條 AC 長 ${ac} 公分，橫的竹條 BD 長 ${bd} 公分，BO = ${b} 公分，而且 AC ⊥ BD。風箏面的面積是幾平方公分？寫整數，不用寫單位。`, [
    S('求△ABC 的面積', `用線段 AC 當底。BO ⊥ AC，所以線段 BO 是高。${ac} × ${b} ÷ 2 = ${area / 2}。`, I(area / 2), '用直的竹條當底。和它垂直的線段 BO 是高。', '△ABC 的面積是幾平方公分？'),
    S('加上對稱的另一半', `△ADC 和 △ABC 對稱，面積相同。${area / 2} × 2 = ${area}。`, I(area, '平方公分'))],
  R(1, '△ADC 的面積為什麼和△ABC 相同？', ['沿直線 AC 對摺，兩個三角形完全重疊', '兩個三角形都有一個直角，所以形狀和大小都相同', '兩個三角形的周長相同，面積就相同'], '直線 AC 是對稱軸。對摺時 A、C 不動，B 和 D 重疊，所以△ABC 和△ADC 完全重疊，面積相同。'),
  ['用對稱軸把風箏面分成兩個一樣的三角形。', '其中一個三角形：底是直的竹條，高是橫的竹條的一半。'],
  [E('product', '兩根竹條直接相乘', ac * bd, '兩根竹條的長度相乘，是外面長方形的面積。風箏面比它小。', 0), E('one_triangle', '只算了一個三角形', area / 2, '這是風箏面左半邊的面積。右半邊還有一個對稱的三角形。', 1)])
  const fourth = item(`第 4 步。風箏面的面積是 ${area} 平方公分。${name}用一張長 ${ac} 公分、寬 ${bd} 公分的長方形紙來剪風箏面，四個頂點剛好都碰到紙的邊。剪掉不用的紙一共幾平方公分？寫整數，不用寫單位。`, [
    S('算出整張紙的面積', `${ac} × ${bd} = ${ac * bd}。`, I(ac * bd), '長方形的面積是長乘以寬。', '長方形紙的面積是幾平方公分？'),
    S('減掉風箏面', `${ac * bd} − ${area} = ${ac * bd - area}。`, I(ac * bd - area, '平方公分'))],
  R(1, '剪掉的紙和風箏面一樣大。這是巧合嗎？', ['不是，風箏面占每個小長方形的一半', '是，換一組竹條的長度，兩塊就不會一樣大', '不是，因為紙的長和寬是偶數'], '兩根竹條互相垂直，把長方形紙分成四個小長方形。風箏面的每一條邊，都是一個小長方形的對角線，剛好把它分成一半。'),
  ['先算整張紙的面積。', '整張紙減掉風箏面，就是剪掉的部分。'],
  [E('paper', '寫成整張紙的面積', ac * bd, '這是整張紙的面積。還要減掉風箏面。', 0), E('sum', '相加', ac * bd + area, '剪掉的部分是整張紙減掉風箏面，不是相加。', 1)])
  return { params: { b, a1, a2, name }, context: `${name}要做一個箏形的風箏 ABCD，AB = AD，CB = CD。風箏用兩根竹條當骨架：直的竹條 AC 和橫的竹條 BD，交於 O。`, items: [[1, first], [2, second], [2, third], [2, fourth]] }
})
export const unit = U
