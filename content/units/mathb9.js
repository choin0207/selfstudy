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
init('mathb9', 9, '相似形與比例線段', '找出對應邊，列比例式，求出相似形和平行線截出的未知長度。', ['相似形的對應邊與面積', '平行線截比例線段與測量'], ['S-9-1', 'S-9-2', 'S-9-3', 'S-9-4'], [
  { up: '放大的倍數不是整數，或要用面積比。', down: '先做大的邊是小的邊整數倍的題目。' },
  { up: '要先算整條邊，或要把生活情境看成相似三角形。', down: '先做兩段的比是整數倍的題目。' }])

K('相似形是什麼', ['形狀相同、大小不一定相同的兩個圖形，叫相似形。', '把圖形放大或縮小，得到的就是相似形。', '相似形的對應角相等，對應邊的比都相同。這個比叫相似比。', '下表的兩個三角形，每一組對應邊都是 1：2。'],
  ['上表中，如果小三角形多一條 6 公分的中線，大三角形對應的中線是幾公分？', '相似比是 1：2。對應的長度都變成 2 倍：6 × 2 = 12。', '12 公分', ['9 公分', '不是每條邊都加 3。相似是乘以相同的倍數。'], ['6 公分', '大三角形的每個長度都是小三角形的 2 倍，不會一樣長。']],
  { figure: { type: 'table', data: [['', '小三角形', '大三角形'], ['最短邊（公分）', '3', '6'], ['中間的邊（公分）', '4', '8'], ['最長邊（公分）', '5', '10']], alt: '表格列出兩個相似三角形的三組對應邊長。大三角形的每一邊都是小三角形對應邊的 2 倍。' } })
K('用比例式求未知的邊', ['相似形的對應邊成比例，所以可以列比例式。', '比例式 a：b = c：d 可以交叉相乘：a × d = b × c。', '關鍵是先找對「對應邊」：同一個位置的邊才能配成一組。'],
  ['△ABC 和 △DEF 相似，A 對應 D，B 對應 E，C 對應 F。BC 的對應邊是哪一條？', '照頂點的對應順序：B 對應 E，C 對應 F，所以 BC 對應 EF。', 'EF', ['DE', 'DE 的兩個端點對應 A 和 B，所以它對應 AB。'], ['DF', 'DF 的兩個端點對應 A 和 C，所以它對應 AC。']],
  { steps: ['AB = 4，DE = 6，BC = 10，求 EF。列式 4：6 = 10：EF。', '交叉相乘：4 × EF = 6 × 10 = 60。', 'EF = 60 ÷ 4 = 15。'] })
K('怎麼知道兩個三角形相似', ['兩個三角形只要有兩組對應角相等，就一定相似。這個判別法叫 AA。', '因為三角形內角和是 180 度，兩組角相等時，第三組角也會相等。', '兩個直角三角形只要再有一個銳角相等，就相似。'],
  ['△ABC 的兩個角是 50 度、60 度。△DEF 的兩個角是 50 度、70 度。它們相似嗎？', '△ABC 的第三個角是 180 − 50 − 60 = 70 度。兩個三角形都有 50 度和 70 度，所以相似。',
    '相似，都有 50 度和 70 度的角', ['不相似，60 度和 70 度不相等', '要先算出第三個角。△ABC 的第三個角是 70 度。'], ['不能判斷，因為不知道邊長', '有兩組角相等就能判斷相似，不需要邊長。']])
K('平行線截比例線段', ['△ABC 中，D 在 AB 上，E 在 AC 上。', '如果 DE 和 BC 平行，就有 AD：DB = AE：EC。', '這時 △ADE 和 △ABC 相似，所以 DE：BC = AD：AB。', '這個性質叫平行線截比例線段。', '注意：DE 和 BC 的比要用整條 AB，不是用 DB。'],
  ['DE 和 BC 平行，AD = 2，DB = 4，BC = 9。DE 是多少？', 'AB = 2 + 4 = 6。DE：9 = 2：6，所以 DE = 9 × 2 ÷ 6 = 3。', '3', ['4.5', '這是用 AD：DB = 2：4 算的。DE 和 BC 的比要用 AD：AB。'], ['6', '6 是 AB 的長度，不是 DE。']],
  { steps: ['AD = 3，DB = 6，AE = 4，求 EC。', '列式 3：6 = 4：EC。', '3 × EC = 24，EC = 8。'] })
K('生活例子、常見的錯、什麼時候用', ['同一時間，陽光照射的角度相同。物體和影子組成的直角三角形彼此相似。', '常見的錯：用「加相同的數」代替「乘相同的倍數」，或把對應邊配錯。', '量不到的高度或距離，可以用相似形來算。'],
  ['同一時間，2 公尺的竿子影長 3 公尺，樹的影長 12 公尺。小明說樹高是 2 + 9 = 11 公尺。他錯在哪裡？', '影長變成 4 倍，高度也要變成 4 倍：2 × 4 = 8 公尺。相似是乘，不是加。',
    '應該乘以相同的倍數', ['應該用影長減高度', '相似形的對應邊是成比例，不是相減。'], ['應該把兩個影長相加', '影長相加沒有意義。要看樹影是竿影的幾倍。']],
  { steps: ['2 公尺的竿子影長 3 公尺，樹的影長 12 公尺。', '列式：竿高：竿影 = 樹高：樹影，2：3 = 樹高：12。', '3 × 樹高 = 24，樹高 = 8 公尺。'] })

// Proportion a : c = b : x with labels [A1, A2, B1, B2] for a, c, b, x. x = b*c/a must be a whole number.
function propItem(prompt, a, b, c, [A1, A2, B1, B2], unit, reason, lead = [], extra = []) {
  const bc = b * c, x = bc / a, k = lead.length
  return item(prompt + '寫整數' + (unit ? '，不用寫單位。' : '。'), [...lead,
    S('列出比例式', `對應的量配成一組：${a}：${c} = ${b}：${B2}。`, C([`${A1}：${A2} = ${B1}：${B2}`, `${A1}：${B1} = ${B2}：${A2}`, `${A1} − ${A2} = ${B1} − ${B2}`], 0), undefined, '哪一個比例式把對應的量配在一起？'),
    S(`交叉相乘：算${sp(A2).trimEnd()} × ${sp(B1).trim()}`, `${c} × ${b} = ${bc}。所以 ${a} × ${B2} = ${bc}。`, I(bc), '比例式裡，內項的積等於外項的積。', `${a}：${c} = ${b}：${B2}。交叉相乘，${c} × ${b} 是多少？`),
    S(`兩邊除以${sp(A1)}`.trimEnd(), `${B2} = ${bc} ÷ ${a} = ${x}。`, I(x, unit), '把上一步的積除以已經知道的那個外項。')],
  reason, ['先找出哪兩個量互相對應。', '對應的量寫成比，兩個比相等。', '交叉相乘，再用除法求出未知的量。'],
  [c > a && E('additive', '用成加相同的數', b + c - a, '相似和比例是乘以相同的倍數，不是加相同的數。', k),
    E('inverted', '比例放反', fr(a * b, c), '對應的量要放在比例式裡相同的位置。', k),
    E('not_divided', '沒有除', bc, '這是交叉相乘的積。還要除以已經知道的外項。', k + 2), ...extra])
}
// Scale pairs (q, p) with q : p in lowest terms.
// Label inside a sentence: Latin names keep a blank on each side, Chinese names do not.
const sp = t => /^[A-Z]/.test(t) ? ` ${t} ` : t
const PQ = [[2, 3], [3, 2], [3, 4], [4, 3], [2, 5], [5, 2], [3, 5], [5, 3], [4, 5], [5, 4]]
const UP = PQ.filter(([q, p]) => p > q)
const ABC = '△ABC 和 △DEF 相似，A 對應 D，B 對應 E，C 對應 F。'
const TRI = '△ABC 中，D 在 AB 上，E 在 AC 上，DE 和 BC 平行。'
// Whole-number scale: sides a and b become k*a and k*b.
function scaleItem(prompt, a, b, k, [A1, A2, B1, B2], unit, reason) {
  return item(prompt + '寫整數' + (unit ? '，不用寫單位。' : '。'), [
    S(`算${sp(A2)}是${sp(A1)}的幾倍`, `${k * a} ÷ ${a} = ${k}。`, I(k), '用大的除以小的。', `${sp(A2).trimStart()}是${sp(A1)}的幾倍？`),
    S(`${sp(B1).trimStart()}也乘以相同的倍數`, `${B2} = ${b} × ${k} = ${k * b}。`, I(k * b, unit), '對應的長度都乘以相同的倍數。')],
  reason, ['先看已知的一組對應量：大的是小的幾倍？', '另一組對應量也是相同的倍數。'],
  [E('additive', '用成加相同的數', b + k * a - a, '相似和比例是乘以相同的倍數，不是加相同的數。', 1),
    E('gave_other', '寫成已知的那個量', k * a, '這是題目已經給的量。要求的是另一組的對應量。', 1),
    E('divided', '用成除法', fr(b, k), '大的圖形裡，對應的長度也比較長，要用乘的。', 1),
    E('gave_ratio', '只寫了倍數', k, '這是倍數。還要用它去乘。', 1)])
}
T('s1.d1', 1, 1, false, rng => {
  const k = rng.int(2, 3), a = rng.int(2, 9), b = rng.pick([2, 3, 4, 5, 6, 7, 8, 9].filter(v => v !== a && v <= 2 * a && a <= 2 * v))
  return { params: { a, b, k }, ...scaleItem(`${ABC}AB = ${a}，DE = ${k * a}，BC = ${b}。EF 是多少？`, a, b, k, ['AB', 'DE', 'BC', 'EF'], '',
    R(1, 'BC 為什麼也要乘以相同的倍數？', ['相似形每一組對應邊的比都相同', 'BC 比 AB 長，長的邊要放大比較多', '三角形的周長要維持不變'], '相似形的對應邊成比例。一組對應邊放大幾倍，其他每一組對應邊也放大幾倍。')) }
})
// Two different numbers from 2 to 7 whose ratio is at most r (keeps the drawn shapes from getting thin).
const pick2 = (rng, r = 3) => { const m = rng.int(2, 7); return [m, rng.pick([2, 3, 4, 5, 6, 7].filter(v => v !== m && v <= r * m && m <= r * v))] }
T('s1.d2.a', 1, 2, false, rng => {
  const [q, p] = rng.pick(PQ), [m, n] = pick2(rng)
  return { params: { a: q * m, b: q * n, c: p * m }, ...propItem(`${ABC}AB = ${q * m}，BC = ${q * n}，DE = ${p * m}。EF 是多少？`, q * m, q * n, p * m, ['AB', 'DE', 'BC', 'EF'], '',
    R(0, '為什麼 AB 要和 DE 配成一組？', ['A 對 D、B 對 E，是對應邊', 'AB 和 DE 都是題目先寫出來的邊', '兩條邊的長度最接近，所以配在一起'], '頂點的對應順序是 A 對 D、B 對 E。AB 的兩個端點對應到 D 和 E，所以 AB 的對應邊是 DE。')) }
})
T('s1.d2.b', 1, 2, true, rng => {
  const [q, p] = rng.pick(UP), [m0, n0] = pick2(rng, 2), m = Math.max(m0, n0), n = Math.min(m0, n0)
  return { params: { a: q * m, b: q * n, c: p * m }, ...propItem(`一張照片長 ${q * m} 公分、寬 ${q * n} 公分。把它放大，形狀不變，長變成 ${p * m} 公分。寬變成幾公分？`, q * m, q * n, p * m, ['原來的長', '放大的長', '原來的寬', '放大的寬'], '公分',
    R(0, '「形狀不變」在這一題表示什麼？', ['放大前後是相似形，長和寬的比不變', '放大前後的面積相同，只有邊長改變', '長增加幾公分，寬也增加幾公分'], '形狀不變就是相似。原來的長：放大的長 = 原來的寬：放大的寬。')) }
})
// Areas of similar figures: sides a < b, small area S = a²·t, large area b²·t.
function areaItem(prompt, a, b, t, reason) {
  const S0 = a * a * t, big = b * b * t
  return item(prompt + '寫整數，不用寫單位。', [
    S(`邊長比是 ${a}：${b}。算前項 ${a} 的平方`, `${a}² = ${a * a}。`, I(a * a), '這一步用化簡後的邊長比來算，不是用題目的長度。前項自己乘自己。', `邊長比 ${a}：${b} 的前項 ${a}，平方是多少？`),
    S(`算後項 ${b} 的平方`, `${b}² = ${b * b}。面積比是 ${a * a}：${b * b}。`, I(b * b), '這一步用化簡後的邊長比來算，不是用題目的長度。後項自己乘自己。', `邊長比 ${a}：${b} 的後項 ${b}，平方是多少？`),
    S('用量和面積成正比。用面積比求大三角形的用量', `${S0} ÷ ${a * a} × ${b * b} = ${big}。`, I(big, '毫升'), '小三角形的用量除以面積比的前項，再乘以後項。')],
  reason, ['塗滿的用量和面積成正比，所以用量比等於面積比。', '相似形的面積比，是邊長比的平方。先把邊長比的兩項各自平方。', '小的用量：大的用量 = 面積比的前項：後項。'],
  [E('side_ratio', '直接用邊長比', fr(S0 * b, a), '面積比是邊長比的平方，不是邊長比。', 0),
    E('additive', '用成加相同的數', S0 + b * b - a * a, '比例是乘以相同的倍數，不是加相同的數。', 2),
    E('gave_square', '寫成後項的平方', b * b, '這是面積比的後項。還要用比例算出用量。', 2)])
}
const AB2 = [[1, 2], [1, 3], [2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [1, 4]]
T('s1.d3.a', 1, 3, false, rng => {
  const [a, b] = rng.pick(AB2), t = rng.int(1, 4), u = rng.int(1, 2)
  // 20au cm side and 2a²t mL keep the paint layer under 1 mm for the drawn triangle
  return { params: { a: 20 * a * u, b: 20 * b * u, S: 2 * a * a * t }, ...areaItem(`兩塊形狀相似的三角形木板，一組對應邊的長是 ${20 * a * u} 公分和 ${20 * b * u} 公分（邊長比是 ${a}：${b}）。油漆的用量和面積成正比。漆滿小木板的一面用了 ${2 * a * a * t} 毫升油漆。用同樣的漆法漆滿大木板的一面，要用幾毫升？`, a, b, 2 * t,
    R(0, '面積比為什麼是邊長比的「平方」？', ['底和高都放大，面積是兩者相乘', '面積的單位有平方，所以數字也要平方', '三角形有三個邊，但只算其中兩個邊'], '面積 = 底 × 高 ÷ 2。底放大幾倍，高也放大幾倍，所以面積放大「倍數 × 倍數」。')) }
})
T('s1.d3.b', 1, 3, true, rng => {
  const x = 5 * rng.int(6, 16), z = 5 * rng.int(6, 14), z2 = x + z >= 175 ? z - 5 * Math.ceil((x + z - 170) / 5) : z, y = 180 - x - z2
  return { params: { x, z: z2 }, ...item(`${ABC}∠A = ${x} 度，∠C = ${z2} 度。∠E 是幾度？寫整數，不用寫單位。`, [
    S('找出 ∠E 的對應角', 'B 對應 E，所以 ∠E 和 ∠B 相等。', C(['∠B', '∠A', '∠C'], 0), undefined, '∠E 的對應角是哪一個角？'),
    S('用內角和算出這個角', `180 − ${x} − ${z2} = ${y}。∠E = ∠B = ${y} 度。`, I(y, '度'), '三角形的內角和減掉另外兩個角。')],
  R(0, '為什麼 ∠E 和它的對應角相等？', ['相似形的對應角相等', '相似形的對應角成比例', '兩個角都排在第二個，位置相同就相等'], '相似形的形狀相同，所以每一組對應角都相等。會改變的只有邊長。'),
  ['先找對應角：看頂點的對應順序。', '三角形的三個角加起來是一百八十度。'],
  [E('angle_a', '寫成 ∠A', x, '∠E 的對應角不是 ∠A。看頂點的對應順序。', 0),
    E('angle_c', '寫成 ∠C', z2, '∠E 的對應角不是 ∠C。看頂點的對應順序。', 0),
    E('one_subtracted', '只減了一個角', 180 - x, '內角和要減掉另外兩個角。', 1),
    E('sum', '寫成兩個角的和', x + z2, '要用內角和減掉這兩個角。', 1)]) }
})

T('s2.d1', 2, 1, false, rng => {
  const k = rng.int(2, 3), a = rng.int(2, 9), c = rng.pick([2, 3, 4, 5, 6, 7, 8, 9].filter(v => v !== a && 3 * v <= 5 * a && 3 * a <= 5 * v))
  return { params: { a, b: c, k }, ...scaleItem(`${TRI}AD = ${a}，DB = ${k * a}，AE = ${c}。EC 是多少？`, a, c, k, ['AD', 'DB', 'AE', 'EC'], '',
    R(1, 'EC 為什麼是 AE 乘以相同的倍數？', ['平行線把兩邊截成相同的比', 'EC 在下面，下面的線段都比較長', 'AC 和 AB 一樣長，所以截出的線段相同'], 'DE 和 BC 平行時，AD：DB = AE：EC。DB 是 AD 的幾倍，EC 就是 AE 的幾倍。')) }
})
T('s2.d2.a', 2, 2, false, rng => {
  const [q, p] = rng.pick(PQ), [m, n] = pick2(rng, 5 / 3)
  return { params: { a: q * m, b: q * n, c: p * m }, ...propItem(`${TRI}AD = ${q * m}，DB = ${p * m}，AE = ${q * n}。EC 是多少？`, q * m, q * n, p * m, ['AD', 'DB', 'AE', 'EC'], '',
    R(0, '這個比例式為什麼成立？', ['DE 和 BC 平行，兩邊被截成相同的比', 'AD 和 AE 都從 A 出發，所以一樣長', 'D 和 E 分別是兩邊的中點'], '三角形中，平行於一邊的直線會把另外兩邊截成比例線段：AD：DB = AE：EC。')) }
})
T('s2.d2.b', 2, 2, true, rng => {
  const h = rng.int(1, 4), s = rng.pick([1, 2, 3, 4, 5, 6].filter(v => v !== h && v <= 2 * h && h <= 2 * v)), t = rng.int(2, 3)
  return { params: { a: s, b: h, c: t * s }, ...propItem(`同一時間，一根 ${h} 公尺高的竿子，影長是 ${s} 公尺。旁邊一棵樹的影長是 ${t * s} 公尺。樹高是幾公尺？`, s, h, t * s, ['竿影', '樹影', '竿高', '樹高'], '公尺',
    R(0, '竿子和樹為什麼可以列比例式？', ['陽光角度相同，兩個直角三角形相似', '竿子和樹都是直的，直的東西高度成比例', '影子都在地上，地上的長度可以互相換算'], '同一時間，陽光和地面的夾角相同。竿子、樹都和地面垂直，所以「高、影長」組成的兩個直角三角形相似（AA）。')) }
})
// DE : BC = AD : AB with AD = q·m, DB = (p−q)·m, BC = p·n, DE = q·n.
function midItem(prompt, q, p, m, n, reason) {
  const ad = q * m, db = (p - q) * m, bc = p * n
  return propItem(prompt, p * m, bc, ad, ['AB', 'AD', 'BC', 'DE'], '', reason,
    [S('算整條 AB', `AB = AD + DB = ${ad} + ${db} = ${p * m}。`, I(p * m), '把 AB 上的兩段相加。', `AD = ${ad}，DB = ${db}。整條 AB 是多少？`)],
    [E('used_db', '用 DB 代替 AB', fr(bc * ad, db), 'DE 和 BC 是相似三角形的對應邊。要用整條 AB，不是 DB。', 0), E('gave_ab', '寫成 AB', p * m, '這是 AB 的長度。題目問的是 DE。', 0)])
}
T('s2.d3.a', 2, 3, false, rng => {
  const [q, p] = rng.pick(UP), m = rng.int(q === 4 ? 2 : 1, 4), n2 = rng.pick([1, 2, 3, 4, 5, 6].filter(v => v !== m && v <= 2 * m && m <= 2 * v && !(q === 4 && v === 2 * m)))
  return { params: { q, p, m, n: n2 }, ...midItem(`${TRI}AD = ${q * m}，DB = ${(p - q) * m}，BC = ${p * n2}。DE 是多少？`, q, p, m, n2,
    R(0, '求 DE 時，為什麼要用整條 AB？', ['AD 在大三角形裡的對應邊是 AB', 'AB 比 DB 長，比例式要用比較長的邊', 'DB 不在三角形裡面，所以不能用'], 'DE 和 BC 是 △ADE 和 △ABC 的對應邊。在這兩個三角形裡，AD 對應的是整條 AB。DB 只是 AB 的一部分。')) }
})
T('s2.d3.b', 2, 3, true, rng => {
  const [q, p] = rng.pick(UP), m = rng.pick([5, 10, 20]), n = rng.int(1, 3)
  return { params: { a: q * m, b: q * n, c: p * m }, ...propItem(`一條筆直的斜坡，坡度處處相同。沿水平方向前進 ${q * m} 公尺，高度上升 ${q * n} 公尺。沿水平方向前進 ${p * m} 公尺，高度上升幾公尺？`, q * m, q * n, p * m, ['第一段水平距離', '第二段水平距離', '第一段上升高度', '第二段上升高度'], '公尺',
    R(0, '「坡度處處相同」在這一題表示什麼？', ['上升高度和水平距離的比固定', '每前進一公尺，上升的高度會越來越多', '斜坡的長度和水平距離一樣長'], '坡度相同，斜坡和地面的夾角就相同。兩個直角三角形有一個銳角相等，所以相似，「上升高度：水平距離」的比值固定。')) }
})

const o1 = ['對應角相等', '對應邊相等', '面積一定相等', '周長一定相等']
B('s1.b1', 1, 1, false, item('兩個相似三角形，下面哪一件事一定成立？', [
  S('想一想：把一個三角形放大 2 倍，邊長變成原來的幾倍', '每一邊都變成 2 倍。邊長改變了。', I(2), undefined, '把一個三角形放大 2 倍，邊長變成原來的幾倍？'),
  S('選出放大後不會改變的', '放大只改變大小，不改變形狀。角度不變。', C(o1, 0))],
R(1, '對應邊為什麼不一定相等？', ['相似形大小可以不同，邊長只是成比例', '相似形的邊長一定不相等', '對應邊相等的圖形不算相似形'], '相似形是形狀相同、大小不一定相同。對應邊成比例；比是 1：1 時才會相等。'),
['相似是「形狀相同」。', '放大或縮小時，什麼不會變？'],
[E('sides', '以為邊長相等', 1, '放大以後邊長會改變。相等的是別的量。', 1),
  E('area', '以為面積相等', 2, '放大以後面積會變大。', 1),
  E('perimeter', '以為周長相等', 3, '放大以後周長會變長。', 1)]))
const o2 = ['任意兩個正方形', '任意兩個長方形', '任意兩個正三角形', '任意兩個圓', '任意兩個等腰三角形', '任意兩個菱形']
B('s1.b2', 1, 2, false, item('哪些圖形一定相似？選出全部。', [
  S('想一想：長 2 寬 1 和長 3 寬 1 的兩個長方形，對應邊的比相同嗎', '2：3 和 1：1 不相同，所以不相似。', C(['不相同', '相同', '無法比較'], 0), undefined, '長 2 寬 1 和長 3 寬 1 的兩個長方形，對應邊的比相同嗎？'),
  S('選出形狀只有一種的圖形', '正方形、正三角形、圓的形狀都只有一種，大小不同也相似。', M(o2, [0, 2, 3]))],
R(1, '兩個菱形為什麼不一定相似？', ['四邊相等，但角度可以不同', '菱形的邊長一定不成比例', '菱形沒有對應角'], '菱形四邊等長，所以邊一定成比例。但角度可以不同，例如一個比較扁、一個比較方，形狀就不同。'),
['相似要對應角相等，而且對應邊成比例。', '想想每種圖形有沒有「扁一點」或「瘦一點」的樣子。'],
[E('rectangle', '選到長方形', [0, 1, 2], '有一種圖形的角都相等，但長和寬的比可以不同。', 0),
  E('isosceles', '選到等腰三角形', [0, 2, 4], '有一種圖形的頂角可以不同，形狀就不同。', 1),
  E('rhombus', '選到菱形', [0, 3, 5], '有一種圖形的邊都相等，但角度可以不同。', 1)]))
const o3 = ['交叉相乘：6 × EF = 9 × 8', '找出對應邊：AB 對 DE，BC 對 EF', '算出 EF = 72 ÷ 6 = 12', '列比例式：6：9 = 8：EF']
B('s1.b3', 1, 2, true, item(`${ABC}AB = 6，DE = 9，BC = 8，求 EF。把四個步驟排成正確的順序。`, [
  S('決定第一步要做什麼', '要先知道哪些邊互相對應，才能列式。', C(['找出對應邊', '交叉相乘', '直接相除'], 0), undefined, '求相似形的未知邊，第一步要做什麼？'),
  S('排出全部順序', '找對應邊，列比例式，交叉相乘，算出答案。', O(o3, [1, 3, 0, 2]))],
R(0, '為什麼不能一開始就交叉相乘？', ['還沒有比例式，不知道誰乘誰', '交叉相乘只能用在整數', '要先把四個數由小到大排好'], '交叉相乘是比例式的性質。要先找出對應邊、列出比例式，才知道哪兩個數相乘。'),
['先確定對應邊，再列式。', '算出答案是最後一步。'],
[E('cross_first', '先交叉相乘再列式', [1, 0, 3, 2], '要先列出比例式，才能交叉相乘。', 1),
  E('list_first', '先列式再找對應邊', [3, 1, 0, 2], '要先找出對應邊，才知道比例式怎麼列。', 0)]))
const o4 = ['相似是乘以相同的倍數', '6 − 3 的減法算錯了', '應該用 4 減掉 3', '沒有錯，EF 就是 7']
B('s1.b4', 1, 3, false, item(`${ABC}AB = 3，DE = 6，BC = 4。小明說：「DE 比 AB 多 3，所以 EF = 4 + 3 = 7。」他錯在哪裡？`, [
  S('算 DE 是 AB 的幾倍', '6 ÷ 3 = 2。', I(2), undefined, 'DE 是 AB 的幾倍？'),
  S('算出正確的 EF = 4 × 2 = 8，再找出他的錯', '對應邊要乘以相同的倍數。小明用成加相同的數。', C(o4, 0))],
R(1, '用「加 3」為什麼不行？', ['加了以後，兩組對應邊的比不相同', '加法只能用在比較短的那條邊', '3 不是 4 的因數，所以不能加'], '3：6 是 1：2，但 4：7 不是 1：2。相似形每一組對應邊的比都要相同，所以要用乘的。'),
['相似形的對應邊「成比例」。', '比一比：三比六，和四比他的答案，相同嗎？'],
[E('arithmetic', '以為減法算錯', 1, '他的減法沒有算錯。問題在做法。', 1),
  E('subtract', '以為要用減的', 2, '放大以後邊會變長。而且相似是用乘的。', 1),
  E('no_error', '以為沒有錯', 3, '檢查兩組對應邊的比是不是相同。', 0)]))
const o5 = ['AD：DB = AE：EC', 'AD：DB = EC：AE', 'AD：DB = DE：BC', 'AD：AB = AE：EC']
B('s2.b1', 2, 1, false, item(`${TRI}哪一個比例式一定成立？`, [
  S('數一數：AB 被 D 分成幾段', 'AB 被分成 AD 和 DB，共 2 段。AC 也被 E 分成 AE 和 EC。', I(2), undefined, 'AB 被 D 分成幾段？'),
  S('兩邊上面的一段配上面的一段，下面配下面，選出比例式', '上面：AD 和 AE。下面：DB 和 EC。AD：DB = AE：EC。', C(o5, 0))],
R(1, 'AD：DB = DE：BC 為什麼不成立？', ['DE：BC 等於 AD：AB，要用整條 AB', 'DE 和 BC 平行，平行的線段不能列比', 'DE 比 BC 長，所以比的順序要反過來'], 'DE 和 BC 是相似三角形 △ADE、△ABC 的對應邊，它們的比等於 AD：AB，不是 AD：DB。'),
['平行線把兩邊截成比例線段。', '比例式的兩邊，上段和下段的順序要相同。'],
[E('order', '一邊的順序反了', 1, '兩個比都要照「上段：下段」的順序。', 1),
  E('parallel_sides', '用平行的兩條線段', 2, '平行的兩條線段的比，要用整條邊來配。', 1),
  E('mixed', '一邊用整條、一邊用下段', 3, '兩個比要用相同的配法：都是上段比下段，或都是上段比整條。', 1)]))
const o6 = ['AE：EC = 1：2', 'AD：AB = 1：3', 'DE：BC = 1：2', 'DE：BC = 1：3', 'AE：AC = 1：2']
B('s2.b2', 2, 2, false, item(`${TRI}AD = 2，DB = 4。哪些說法正確？選出全部。`, [
  S('算整條 AB', 'AB = 2 + 4 = 6。', I(6), undefined, 'AD = 2，DB = 4。整條 AB 是多少？'),
  S('分清楚「上段：下段」和「上段：整條」，選出正確的', 'AD：DB = 2：4 = 1：2，所以 AE：EC = 1：2。AD：AB = 2：6 = 1：3，所以 DE：BC = 1：3，AE：AC = 1：3。', M(o6, [0, 1, 3]))],
R(1, 'AE：AC 為什麼是 1：3，不是 1：2？', ['AC 是整條邊，是 AE 加 EC，共 3 份', 'AC 比 AB 長，所以後項要加 1', 'AE 是 1 份，AC 是 2 份，再多加 1 份'], 'AE 是 1 份，EC 是 2 份。整條 AC = AE + EC 是 3 份，所以 AE：AC = 1：3。'),
['上段比下段是一種比。上段比整條是另一種比。', '整條邊 = 上段 + 下段。'],
[E('de_half', '平行線段用成上段比下段', [0, 1, 2], '平行的兩條線段的比，等於上段比整條邊。', 1),
  E('whole_half', '整條邊用成下段', [0, 3, 4], '整條邊是上段加下段。算出它有幾份。', 1),
  E('both_half', '兩個都用成上段比下段', [0, 2, 4], '和整條邊或平行線段有關的比，要用上段比整條。', 1)]))
const o7 = ['陽光角度相同，三角形才相似', '這樣兩個影子才會一樣長', '這樣樹和竿子才會一樣高', '這樣影子才會落在同一個位置']
B('s2.b3', 2, 2, true, item('用竿子的影子來算樹高時，為什麼要在「同一時間」量兩個影子？', [
  S('想一想：早上和中午，同一根竿子的影子一樣長嗎', '不一樣長。太陽的高度不同，影子的長度就不同。', C(['不一樣長', '一樣長', '中午沒有影子'], 0), undefined, '早上和中午，同一根竿子的影子一樣長嗎？'),
  S('選出要在同一時間量的原因', '同一時間，陽光和地面的夾角相同。竿子和樹的直角三角形有兩組角相等，所以相似。', C(o7, 0))],
R(1, '兩個直角三角形相似，用的是哪一個判別法？', ['兩組角相等（AA）：直角，和陽光的夾角', '三組邊相等：高、影長、斜邊', '一組角和一組邊相等：直角，和影長'], '兩個三角形都有直角，陽光和地面的夾角又相同。兩組對應角相等，所以相似。'),
['影子的長短和太陽的高度有關。', '要列比例式，兩個三角形必須相似。'],
[E('same_shadow', '以為影子一樣長', 1, '樹和竿子高度不同，影子不會一樣長。', 1),
  E('same_height', '以為高度相同', 2, '樹和竿子的高度本來就不同。', 1),
  E('same_place', '以為和位置有關', 3, '影子的位置不影響計算。重要的是陽光的角度。', 0)]))
const o8 = ['應該用 AD：AB = 2：6', '應該用 DB：AD = 4：2', '9 應該放在比的前項', '沒有錯，DE 就是 4.5']
B('s2.b4', 2, 3, false, item(`${TRI}AD = 2，DB = 4，BC = 9。小美列式 DE：9 = 2：4，算出 DE = 4.5。她錯在哪裡？`, [
  S('算整條 AB', 'AB = 2 + 4 = 6。', I(6), undefined, 'AD = 2，DB = 4。整條 AB 是多少？'),
  S('想 DE 和 BC 是哪兩個三角形的對應邊，找出她的錯', 'DE 和 BC 是 △ADE、△ABC 的對應邊。AD 對應 AB，所以是 DE：9 = 2：6，DE = 3。', C(o8, 0))],
R(1, 'AD：DB 可以用在哪一種題目？', ['求另一邊被截出的兩段，例如 AE 和 EC', '求平行的兩條線段，例如 DE 和 BC', '求三角形的面積，例如 △ADE'], '平行線截比例線段：AD：DB = AE：EC，用來求兩邊上的線段。求 DE 和 BC 時，要用相似三角形的對應邊 AD：AB。'),
['兩條平行線段是兩個相似三角形的對應邊。', '小三角形的一邊是上段，大三角形的對應邊是整條。'],
[E('reversed', '以為比的順序反了', 1, '順序反過來，仍然是上段和下段的比。問題在該用整條邊。', 1),
  E('position', '以為數字的位置錯', 2, '位置沒有錯。問題在右邊的比用了下段。', 1),
  E('no_error', '以為沒有錯', 3, '平行線段的比，要用上段比整條邊。', 0)]))

X(1, rng => {
  const k = rng.int(2, 3), a = rng.int(5, 7), b = rng.pick([3, 4, 5].filter(v => v < a)), per = 2 * (a + b)
  return { params: { k, a, b }, context: `一張長方形照片長 ${a} 公分、寬 ${b} 公分。把它放大，形狀不變，長變成 ${k * a} 公分。`, items: [
    [1, scaleItem(`第 1 步。照片的長從 ${a} 公分變成 ${k * a} 公分，原來的寬是 ${b} 公分。放大後的寬是幾公分？`, a, b, k, ['原來的長', '放大的長', '原來的寬', '放大的寬'], '公分',
      R(1, '寬為什麼不是加上長增加的公分數？', ['形狀不變，長寬要乘相同的倍數', '寬比長短，比較短的邊不可以用加的', '加了以後，照片的面積會變小'], '放大後形狀不變，就是相似。相似形每一組對應邊都乘以相同的倍數。'))],
    [1, item(`第 2 步。原來的周長是 2 × (${a} + ${b}) = ${per} 公分。邊長放大成 ${k} 倍後，周長是幾公分？寫整數，不用寫單位。`, [
      S('寫出放大的倍數', `長從 ${a} 變成 ${k * a}，是 ${k} 倍。`, I(k), '用放大的長除以原來的長。', `長從 ${a} 公分變成 ${k * a} 公分，是原來的幾倍？`),
      S('周長乘以相同的倍數', `${per} × ${k} = ${per * k}。`, I(per * k, '公分'), '每一邊都放大相同的倍數，周長也放大相同的倍數。')],
    R(1, '周長為什麼也乘以相同的倍數？', ['每一邊都乘以這個倍數，加起來也是', '周長有四個邊，所以要乘以 4', '周長和面積一樣，要乘以倍數的平方'], '周長是四個邊的和。每一邊都變成相同的倍數，和也變成相同的倍數。'),
    ['周長是長度。', '相似形的每一個長度，都放大相同的倍數。'],
    [E('squared', '乘以倍數的平方', per * k * k, '周長是長度，乘以倍數就好。面積才乘以倍數的平方。', 1), E('unchanged', '以為周長不變', per, '每一邊都變長了，周長也會變長。', 1), E('added', '加上倍數', per + k, '放大是乘以倍數，不是加。', 1)])],
    [1, item(`第 3 步。照片從長 ${a}、寬 ${b} 公分，放大成長 ${k * a}、寬 ${k * b} 公分，邊長是 ${k} 倍。面積變成原來的幾倍？寫整數。`, [
      S('長變成幾倍', `長變成 ${k} 倍。`, I(k), undefined, '長變成原來的幾倍？'),
      S('寬也變成相同的倍數，兩個相乘', `${k} × ${k} = ${k * k}。`, I(k * k), '面積是長乘寬。兩個方向的倍數相乘。')],
    R(1, '面積的倍數為什麼是「倍數 × 倍數」？', ['長和寬各放大一次，面積是兩者相乘', '周長變成幾倍，面積就再多一倍', '面積的倍數要和周長的倍數相加'], '面積 = 長 × 寬。長變成幾倍，寬也變成幾倍，面積就變成「倍數 × 倍數」。'),
    ['面積是長乘寬。', '長和寬都放大了。'],
    [E('same', '和邊長的倍數相同', k, '長和寬都放大，面積放大的倍數是兩者相乘。', 1), E('doubled', '倍數乘以二', 2 * k, '兩個方向的倍數要相乘，不是相加。', 1)])],
    [1, item(`第 4 步。原來的面積是 ${a} × ${b} = ${a * b} 平方公分。放大後的面積是幾平方公分？寫整數，不用寫單位。`, [
      S('寫出面積放大的倍數', `邊長是 ${k} 倍，面積是 ${k * k} 倍。`, I(k * k), '邊長的倍數自己乘自己。', `邊長是 ${k} 倍，面積是原來的幾倍？`),
      S('原來的面積乘以這個倍數', `${a * b} × ${k * k} = ${a * b * k * k}。檢查：${k * a} × ${k * b} = ${a * b * k * k}。`, I(a * b * k * k, '平方公分'), '原來的面積乘以面積的倍數。')],
    R(1, '怎麼檢查這個答案？', ['用放大後的長乘以放大後的寬', '用放大後的周長除以 2', '用原來的面積加上倍數的平方'], '放大後的面積 = 放大後的長 × 放大後的寬。兩種算法的結果要相同。'),
    ['面積放大的倍數，是邊長倍數的平方。', '也可以直接用放大後的長乘寬來算。'],
    [E('side_scale', '只乘以邊長的倍數', a * b * k, '面積要乘以倍數的平方。', 0), E('unchanged', '以為面積不變', a * b, '長和寬都變大了，面積也會變大。', 1), E('new_length', '寫成放大後的長', k * a, '這是長度。題目問的是面積。', 1)])]] }
})
X(2, rng => {
  const k = rng.int(2, 3), a = rng.int(2, 6), b = rng.pick([2, 3, 4, 5, 6, 7, 8, 9].filter(v => v !== a && v <= 2 * a && a <= 2 * v)), his = b + k * a - a
  const opts = ['該乘倍數，卻用加的', '加法算錯，和應該再多 1', '應該用 DE 減 BC 來算', '沒有錯，這個答案是對的']
  return { params: { k, a, b }, context: `${ABC}AB = ${a}，DE = ${k * a}，BC = ${b}。小明說：「DE 比 AB 多 ${k * a - a}，所以 EF 也比 BC 多 ${k * a - a}。」`, items: [
    [1, item(`第 1 步。照小明的做法，BC = ${b} 再加 ${k * a - a}，EF 會是多少？寫整數。`, [
      S('算 DE 比 AB 多多少', `${k * a} − ${a} = ${k * a - a}。`, I(k * a - a), '大的減小的。', 'DE 比 AB 多多少？'),
      S('加到 BC', `${b} + ${k * a - a} = ${his}。`, I(his), '照小明說的，把差加到另一條邊。')],
    R(1, '這一步為什麼先照小明的做法算？', ['先得到他的答案，下一步才能檢查', '小明的做法比較快，算出來就是答案', '他只是數字加錯，要找出加錯的地方'], '要判斷一個做法對不對，先算出它的結果，再用相似形的性質檢查。'),
    ['先算兩條已知對應邊相差多少。', '再照小明說的加到另一條邊。'],
    [E('correct_value', '直接算了正確答案', k * b, '這一步先照小明的做法算。', 1), E('difference', '只寫了差', k * a - a, '還要把差加到另一條邊。', 1), E('subtracted', '用成減的', b - (k * a - a), '小明說的是「多」，要用加的。', 1)])],
    [1, item(`第 2 步。檢查對應邊的比。DE = ${k * a}，AB = ${a}。DE 是 AB 的幾倍？寫整數。`, [
      S('列出除法：大的除以小的。寫出被除數', `DE ÷ AB，被除數是 ${k * a}。`, I(k * a), undefined, '大的除以小的：DE ÷ AB 的被除數是多少？'),
      S('算出倍數', `${k * a} ÷ ${a} = ${k}。而小明的 EF ÷ BC = ${his} ÷ ${b}，不是 ${k}。`, I(k), '用 DE 除以 AB。')],
    R(1, '小明的 EF 除以 BC 不是相同的倍數，說明什麼？', ['兩組對應邊不成比例，他的 EF 是錯的', 'BC 的長度量錯了，要重新量', '兩個三角形其實不相似'], '相似形每一組對應邊的比都相同。小明的答案讓兩組比不相同，所以他的答案不對。'),
    ['倍數是用除法算的。', '大的除以小的。'],
    [E('difference', '寫成相差的數', k * a - a, '「幾倍」是用除的，不是用減的。', 1), E('gave_side', '寫成邊長', k * a, '這是邊長。還要除以另一條邊。', 1)])],
    [1, item(`第 3 步。小明用 ${b} + ${k * a - a} 來算 EF。他錯在哪裡？`, [
      S('回想第 2 步：DE 是 AB 的幾倍', `DE 是 AB 的 ${k} 倍。`, I(k), undefined, '第 2 步算出 DE 是 AB 的幾倍？'),
      S('選出他的錯', '相似形的對應邊要乘以相同的倍數。小明用成加相同的數。', C(opts, 0))],
    R(1, '相似形的邊長關係是哪一種？', ['每一邊乘以相同的倍數', '每一邊加上相同的長度', '每一邊減去相同的長度'], '放大或縮小時，每一個長度都乘以相同的倍數，形狀才不會變。'),
    ['相似形的對應邊「成比例」。', '成比例是乘除的關係，不是加減的關係。'],
    [E('arithmetic', '以為加法算錯', 1, '他的加法沒有算錯。問題在不該用加的。', 1), E('subtract', '以為要用減的', 2, '相似是乘以倍數。加和減都不對。', 1), E('no_error', '以為沒有錯', 3, '第二步已經知道兩組邊的比不相同。', 0)])],
    [1, scaleItem(`第 4 步。用正確的做法：AB = ${a}，DE = ${k * a}，BC = ${b}。EF 是多少？`, a, b, k, ['AB', 'DE', 'BC', 'EF'], '',
      R(0, '為什麼先算倍數？', ['知道一組對應邊的倍數，就能用在另一組', '倍數一定是整數，整數比較好算', '倍數算出來，就是 EF 的長度'], '相似形每一組對應邊的倍數都相同。從已知的一組算出倍數，再乘到另一組。'))]] }
})
// (m, n) with sides m, n, n + 1 forming a triangle whose angles are all at least 25 degrees.
const MN3 = []
for (let m = 2; m <= 5; m++) for (let n = 1; n <= 6; n++) {
  const ang = (x, y, z) => Math.acos((x * x + y * y - z * z) / (2 * x * y)) * 180 / Math.PI
  if (n !== m && m < 2 * n + 1 && ang(m, n + 1, n) >= 36 && Math.min(ang(m, n, n + 1), ang(n, n + 1, m)) >= 30) MN3.push([m, n])
}
X(3, rng => {
  const [q, p] = rng.pick([[1, 2], [1, 3], [2, 3], [3, 4], [2, 5], [3, 5]]), [m, n] = rng.pick(MN3), t = rng.int(1, 3)
  const ad = q * m, db = (p - q) * m, ae = q * (n + 1), bc = p * n, small = 2 * q * q * t
  return { params: { q, p, m, n, t }, context: `${TRI}AD = ${ad}，DB = ${db}，AE = ${ae}，BC = ${bc}。`, items: [
    [2, item(`第 1 步。AD = ${ad}，DB = ${db}，AE = ${ae}。EC 是多少？寫整數。`, [
      S('列出比例式', '上段：下段，兩邊的比相同。', C(['AD：DB = AE：EC', 'AD：DB = EC：AE', 'AD：AE = EC：DB'], 0), undefined, '平行線截出的線段，哪一個比例式正確？'),
      S('交叉相乘：算 DB × AE', `${db} × ${ae} = ${db * ae}。`, I(db * ae), '內項的積等於外項的積。', `DB × AE，也就是 ${db} × ${ae} 是多少？`),
      S('兩邊除以 AD', `EC = ${db * ae} ÷ ${ad} = ${db * ae / ad}。`, I(db * ae / ad), '把上一步的積除以已經知道的外項。')],
    R(0, '比例式兩邊的順序為什麼要相同？', ['兩個比都是上段比下段，才會相等', '順序相同，數字才會由小排到大', 'AD 和 AE 互相平行，所以放在相同位置'], '平行線截比例線段：AD：DB = AE：EC。兩個比都照「上段：下段」寫，才是相等的比。'),
    ['平行線把兩邊截成相同的比。', '列出比例式，交叉相乘，再除。'],
    [E('inverted', '比例放反', fr(ad * ae, db), '兩個比都要照上段比下段的順序。', 0), E('not_divided', '沒有除', db * ae, '這是交叉相乘的積。還要除以已經知道的外項。', 2), E('additive', '用成加相同的數', ae + db - ad, '比例是乘以相同的倍數，不是加相同的數。', 0)])],
    [2, midItem(`第 2 步。AD = ${ad}，DB = ${db}，BC = ${bc}。DE 是多少？`, q, p, m, n,
      R(1, 'DE 和 BC 的比，等於哪兩條線段的比？', ['AD 和 AB：上段和整條邊', 'AD 和 DB：AB 上的上段和下段', 'DB 和 AB：下段和整條邊'], '△ADE 和 △ABC 相似。DE 對應 BC，AD 對應 AB，所以 DE：BC = AD：AB。'))],
    [1, areaItem(`第 3 步。△ADE 和 △ABC 相似，對應邊的比是 ${q}：${p}。顏料的用量和面積成正比。把 △ADE 塗滿顏色用了 ${small} 毫升顏料。用同樣的塗法塗滿整個 △ABC，要用幾毫升？`, q, p, 2 * t,
      R(1, '面積比的後項為什麼是邊長比後項的平方？', ['底和高都放大相同的倍數，面積是兩者相乘', '大三角形有三個邊，三個邊都要平方', '後項比較大，大的數才需要平方'], '面積 = 底 × 高 ÷ 2。底和高都照相似比放大，所以面積比是相似比的平方。'))],
    [1, item(`第 4 步。顏料的用量和面積成正比。塗滿整個 △ABC 要 ${2 * p * p * t} 毫升，塗滿 △ADE 要 ${small} 毫升。只塗四邊形 DBCE，要用幾毫升？寫整數，不用寫單位。`, [
      S('想一想：四邊形 DBCE 是大三角形去掉哪一塊', '△ABC 去掉上面的 △ADE，剩下四邊形 DBCE。', C(['△ADE', '△ABC', '△DBC'], 0), undefined, '四邊形 DBCE 是大三角形去掉哪一塊？'),
      S('用大三角形的用量減掉它的用量', `${2 * p * p * t} − ${small} = ${2 * (p * p - q * q) * t}。`, I(2 * (p * p - q * q) * t, '毫升'), '大三角形的用量減掉小三角形的用量。')],
    R(0, '為什麼用減法？', ['大三角形是由小三角形和四邊形合成的', '四邊形有四個邊，比三角形多，所以用減的', '相似形的面積只能相減，不能相加'], 'DE 把 △ABC 分成兩塊：上面的 △ADE 和下面的四邊形 DBCE。全部減掉一塊，就是另一塊。'),
    ['DE 把大三角形分成兩塊。', '全部的用量減掉上面那一塊的用量。'],
    [E('added', '用成相加', 2 * (p * p + q * q) * t, '四邊形是大三角形的一部分，要用減的。', 1), E('gave_small', '寫成小三角形的用量', small, '這是上面那一塊。題目問的是下面的四邊形。', 0), E('gave_big', '寫成大三角形的用量', 2 * p * p * t, '這是全部。還要減掉上面的小三角形。', 1)])]] }
})

// ---- Figures (polygon). All coordinates are computed from the numbers of each item, so drawings are to scale. ----
const r3 = v => Math.round(v * 1000) / 1000
const rad = d => d * Math.PI / 180
const pt = (p, n) => n ? [r3(p[0]), r3(p[1]), n] : [r3(p[0]), r3(p[1])]
// Triangle [P, Q, R] with |PQ| = pq, |QR| = qr and the given angle (degrees) at Q; QR lies on the x axis.
const tri = (pq, qr, deg) => [[pq * Math.cos(rad(deg)), pq * Math.sin(rad(deg))], [0, 0], [qr, 0]]
// Triangle [A, B, C] with |AB| = ab, |AC| = ac and the given angle at A; A is at the top.
const apex = (ab, ac, deg) => [[0, 0], [ab * Math.cos(rad(-90 - deg / 2)), ab * Math.sin(rad(-90 - deg / 2))], [ac * Math.cos(rad(-90 + deg / 2)), ac * Math.sin(rad(-90 + deg / 2))]]
// Triangle [A, B, C] from three side lengths.
const sss = (ab, bc, ac) => { const x = (ab * ab + bc * bc - ac * ac) / (2 * bc); return [[x, Math.sqrt(ab * ab - x * x)], [0, 0], [bc, 0]] }
// Scale by k, then: mode 0 keep, 1 mirror left-right, 2 turn by 140 degrees.
const moved = (pts, k, mode) => pts.map(([x, y]) => [x * k, y * k]).map(([x, y]) => mode === 1 ? [-x, y] : mode === 2 ? [x * Math.cos(rad(140)) - y * Math.sin(rad(140)), x * Math.sin(rad(140)) + y * Math.cos(rad(140))] : [x, y])
const TURN = ['兩個圖形的方向相同。', '第二個圖形左右翻轉了。', '第二個圖形轉了方向。']
// Two similar shapes side by side. n1, n2: vertex names (or ''); l1, l2: side labels.
const simFig = (pts, k, mode, n1, n2, l1, l2, alt) => ({ type: 'polygon', alt: alt + TURN[mode],
  data: { shapes: [{ points: pts.map((p, i) => pt(p, n1[i])), sides: l1 }, { points: moved(pts, k, mode).map((p, i) => pt(p, n2[i])), sides: l2 }] } })
const PAIR_ALT = '兩個相似三角形 ABC 和 DEF，頂點旁邊標有名稱。圖上標出題目給的邊長，要求的邊標問號。'
// △ABC ∼ △DEF with AB = a, BC = b, scale k; EF is the unknown side.
const pairFig = (a, b, k, mode) => simFig(tri(a, b, 60 + 10 * ((a + b) % 3)), k, mode, 'ABC', 'DEF', [String(a), String(b), null], [String(r3(k * a)), '?', null], PAIR_ALT)
// Triangle ABC with D on AB, E on AC and DE parallel to BC; f = AD / AB. lab: texts for AD, DB, AE, EC, BC, DE.
function parFig([A, B, C], f, lab = {}) {
  const on = (P, Q) => [P[0] + (Q[0] - P[0]) * f, P[1] + (Q[1] - P[1]) * f], D = on(A, B), E = on(A, C)
  const seg = (p, q, label) => label && { from: pt(p), to: pt(q), label }
  return { type: 'polygon', alt: '三角形 ABC。D 在 AB 上，E 在 AC 上，線段 DE 和 BC 平行。' + (Object.keys(lab).length ? '圖上標出題目給的長度' + (Object.values(lab).includes('?') ? '，要求的長度標問號。' : '。') : '圖上沒有標長度。'),
    data: { shapes: [{ points: [pt(A, 'A'), pt(B, 'B'), pt(C, 'C')], sides: [null, lab.BC || null, null] }],
      lines: [{ from: pt(D, 'D'), to: pt(E, 'E'), ...(lab.DE && { label: lab.DE }) }, seg(A, D, lab.AD), seg(D, B, lab.DB), seg(A, E, lab.AE), seg(E, C, lab.EC)].filter(Boolean) } }
}
// Photo a by b enlarged by k: two rectangles.
const rectFig = (a, b, k, known) => simFig([[0, 0], [a, 0], [a, b], [0, b]], k, 0, '', '', [`${a} 公分`, `${b} 公分`, null, null], [`${r3(k * a)} 公分`, known ? `${r3(k * b)} 公分` : '?', null, null], '兩個長方形，表示原來的照片和放大的照片。橫的邊是長，直的邊是寬。' + (known ? '圖上標出兩張照片的長和寬。' : '圖上標出題目給的長度，放大後的寬標問號。'))
const apexDeg = (a, b) => 60 + 10 * ((a + b) % 3)
const TFIG = {
  's1.d1': p => pairFig(p.a, p.b, p.k, (p.a + p.b + p.k) % 3),
  's1.d2.a': p => pairFig(p.a, p.b, p.c / p.a, (p.a + p.c) % 3),
  's1.d2.b': p => rectFig(p.a, p.b, p.c / p.a),
  's1.d3.a': p => simFig(tri(0.8 * p.a, p.a, 65), p.b / p.a, (p.a + p.b) % 3, '', '', [null, `${p.a} 公分`, null], [null, `${p.b} 公分`, null], '兩塊相似的三角形木板，一小一大。圖上標出題目給的一組對應邊。'),
  's1.d3.b': p => { const ab = 10 * Math.sin(rad(p.z)) / Math.sin(rad(p.x + p.z))
    return simFig([[0, 0], [ab * Math.cos(rad(p.x)), ab * Math.sin(rad(p.x))], [10, 0]], 0.7, 1 + (p.x + p.z) / 5 % 2, 'ABC', 'DEF', [null, null, null], [null, null, null], '兩個相似三角形 ABC 和 DEF，頂點旁邊標有名稱。圖上沒有標角度。') },
  's2.d1': p => parFig(apex(p.a * (1 + p.k), p.b * (1 + p.k), apexDeg(p.a, p.b)), 1 / (1 + p.k), { AD: String(p.a), DB: String(p.k * p.a), AE: String(p.b), EC: '?' }),
  's2.d2.a': p => parFig(apex(p.a + p.c, p.b + p.b * p.c / p.a, apexDeg(p.a, p.b)), p.a / (p.a + p.c), { AD: String(p.a), DB: String(p.c), AE: String(p.b), EC: '?' }),
  's2.d2.b': p => simFig([[0, 0], [p.a, 0], [p.a, p.b]], p.c / p.a, 0, '', '', [`${p.a} 公尺`, `${p.b} 公尺`, null], [`${p.c} 公尺`, '?', null], '兩個直角三角形。小的是竿子和它的影子，大的是樹和它的影子。橫的邊是影長，直的邊是高度，樹高標問號。'),
  's2.d3.a': p => parFig(tri(p.p * p.m, p.p * p.n, 55 + 10 * ((p.m + p.n) % 3)), p.q / p.p, { AD: String(p.q * p.m), DB: String((p.p - p.q) * p.m), BC: String(p.p * p.n), DE: '?' })
}
for (const t of templates) {
  const f = TFIG[t.id.slice(U.id.length + 1)], g = t.gen
  if (f) t.gen = rng => { const q = g(rng); return { ...q, figure: f(q.params) } }
}
const BFIG = {
  's1.b3': pairFig(6, 8, 1.5, 1), 's1.b4': pairFig(3, 4, 2, 2),
  's2.b1': parFig(apex(7.5, 9, 55), 0.4), 's2.b2': parFig(tri(6, 7, 65), 1 / 3, { AD: '2', DB: '4' }),
  's2.b4': parFig(tri(6, 9, 65), 1 / 3, { AD: '2', DB: '4', BC: '9', DE: '?' })
}
for (const b of bank) { const f = BFIG[b.id.slice(U.id.length + 1)]; if (f) b.figure = f }
// Mix sets: figure for each item index, from the set parameters.
const MFIG = [
  p => i => rectFig(p.a, p.b, p.k, i > 0),
  p => () => pairFig(p.a, p.b, p.k, (p.a + p.b) % 2 + 1),
  p => i => parFig(sss(p.p * p.m, p.p * p.n, p.p * (p.n + 1)), p.q / p.p, { AD: String(p.q * p.m), DB: String((p.p - p.q) * p.m), AE: String(p.q * (p.n + 1)), BC: String(p.p * p.n), ...(i === 0 && { EC: '?' }), ...(i === 1 && { DE: '?' }) })]
mix_sets.forEach((m, k) => { const g = m.gen; m.gen = rng => { const r = g(rng), f = MFIG[k](r.params); return { ...r, items: r.items.map((it, i) => ({ ...it, figure: f(i) })) } } })
concept[1].figure = pairFig(4, 10, 1.5, 0)
concept[3].figure = parFig(apex(9, 12, 55), 1 / 3, { AD: '3', DB: '6', AE: '4', EC: '?' })
export const unit = U
