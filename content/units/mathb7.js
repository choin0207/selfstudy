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
init('mathb7', 7, '負數的四則運算', '先決定符號，再算絕對值，做出負數的加減乘除。', ['負數的加減', '負數的乘除與混合運算'], ['N-7-3'], [
  { up: '三個數連續加減，或要從表格讀出變化量。', down: '先做兩個數相加的題目。' },
  { up: '加減乘除混在一起，或有中括號。', down: '先做兩個數相乘或相除的題目。' }])

K('負數、絕對值、相反數', ['比 0 小的數叫負數，例如 −3。', '數線上，負數在 0 的左邊。越右邊的數越大，所以 −5 比 −2 小。', '一個數到 0 的距離叫絕對值，−3 的絕對值是 3。', '3 和 −3 到 0 一樣遠，互為相反數。'],
  ['−5 和 −2，哪一個比較大？', '數線上越右邊越大。−2 在 −5 的右邊，所以 −2 比較大。', '−2 比較大', ['−5 比較大', '5 比 2 大，但 −5 在 −2 的左邊，所以 −5 比較小。'], ['兩個一樣大', '兩個數在數線上的位置不同，不一樣大。']],
  { figure: { type: 'number_line', data: [-5, -2, 0, 3], alt: '一條數線，標出 −5、−2、0、3 四個點。−5 和 −2 在 0 的左邊，3 在 0 的右邊。' } })
K('加法和減法', ['同號相加：絕對值相加，符號不變。', '異號相加：絕對值大的減小的，再用絕對值大的那個數的符號。', '減法：減一個數，等於加它的相反數。'],
  ['(−6) + 2 是多少？', '異號相加。6 − 2 = 4。絕對值大的是 −6，所以答案是 −4。', '−4', ['4', '絕對值大的是 −6，答案要用負號。'], ['−8', '異號相加是絕對值相減，不是相加。'], ['8', '異號相加是絕對值相減，而且答案要用 −6 的符號。']],
  { steps: ['(−3) + (−4)：同號。3 + 4 = 7，答案是 −7。', '(−3) + 5：異號。5 − 3 = 2，5 的絕對值大，答案是 2。', '4 − (−2)：減 −2 改成加 2。4 + 2 = 6。'] })
K('乘法和除法', ['兩個數相乘或相除，先決定符號，再算絕對值。', '同號得正：(−2) × (−3) = 6。', '異號得負：(−2) × 3 = −6。', '為什麼？(−2) × 3 是 3 個 −2 相加，所以是 −6。把 3 換成 −3，答案變成相反數，所以 (−2) × (−3) = 6。除法的符號規則相同。'],
  ['(−12) ÷ (−4) 是多少？', '同號相除得正。12 ÷ 4 = 3，答案是 3。', '3', ['−3', '兩個數都是負的，同號相除得正。'], ['−16', '這是 (−12) + (−4)。題目是除法。'], ['−8', '這是 (−12) − (−4)。題目是除法。']])
K('生活例子：一天的氣溫', ['早上氣溫是 −2℃。中午上升 7℃，晚上又下降 9℃。', '晚上是幾℃？', '上升用加，下降用減。照順序一步一步算。', '答案是負數，表示在零度以下。'],
  ['氣溫從 3℃ 下降 8℃，變成幾℃？', '3 − 8 = 3 + (−8)。異號相加：8 − 3 = 5，用 −8 的符號，答案是 −5℃。',
    '−5℃', ['5℃', '8 − 3 = 5 只算了絕對值的差。3 比 8 小，結果在零度以下。'], ['11℃', '下降要用減的，不是加。'], ['−11℃', '這是 (−3) − 8。開始的氣溫是 3℃，不是 −3℃。']],
  { steps: ['列式：(−2) + 7 − 9。', '(−2) + 7 = 5。', '5 − 9 = 5 + (−9) = −4。晚上是 −4℃。'] })
K('常見的錯，什麼時候用', ['常見的錯：減負數時沒有改成加；把「負負得正」用在加法上。', '例如 (−2) + (−3) 是 −5，不是 5。', '混合運算先乘除、後加減，有括號先算括號。', '表示比 0 低、支出、往反方向的量時，用負數。'],
  ['小明算 6 − (−2) = 4。他錯在哪裡？', '減 −2 等於加 2。6 − (−2) = 6 + 2 = 8。',
    '減 −2 要改成加 2', ['答案的符號要改成負的', '6 + 2 = 8 是正數。問題在減負數沒有改成加。'], ['6 − 2 的減法算錯了', '6 − 2 = 4 沒有算錯。但題目是減 −2，不是減 2。']])

// Signed operand in an expression, signed value in running text, and an error row that may be negative.
const N = v => v < 0 ? `(−${-v})` : String(v)
const V = v => v < 0 ? `−${-v}` : String(v)
const EN = (...a) => ({ ...E(...a), neg: true })
const SUF = '寫整數。答案是負數時，前面寫 -。'
const sameSign = (x, y) => x * y > 0
// Magnitude and sign steps for x + y (x, y not zero, x + y not zero).
function sumSteps(x, y) {
  const same = sameSign(x, y), ax = Math.abs(x), ay = Math.abs(y), mag = same ? ax + ay : Math.abs(ax - ay), big = ax >= ay ? x : y
  return [
    S(same ? '兩個數同號：把絕對值相加' : '兩個數異號：用絕對值大的減小的', same ? `${ax} + ${ay} = ${mag}。` : `${Math.max(ax, ay)} − ${Math.min(ax, ay)} = ${mag}。`, I(mag), '先不看符號，只算絕對值。同號相加，異號相減。', `${N(x)} + ${N(y)}：先不看正負號，絕對值${same ? '相加' : '大的減小的'}是多少？`),
    S('加上符號，寫出答案', same ? `兩個數都是${x < 0 ? '負' : '正'}數，符號不變。答案是 ${V(x + y)}。` : `絕對值大的是 ${V(big)}，用它的符號。答案是 ${V(x + y)}。`, I(x + y), '同號：符號不變。異號：用絕對值大的那個數的符號。')]
}
const sumErrors = (x, y, at) => {
  const same = sameSign(x, y), other = same ? Math.abs(Math.abs(x) - Math.abs(y)) : Math.abs(x) + Math.abs(y), sg = x + y < 0 ? -1 : 1
  return [EN('wrong_sign', '符號錯', -(x + y), '同號相加符號不變。異號相加用絕對值大的那個數的符號。', at + 1),
    EN('wrong_magnitude', same ? '同號卻把絕對值相減' : '異號卻把絕對值相加', sg * other, same ? '同號相加，絕對值要相加。' : '異號相加，絕對值要相減。', at),
    EN('wrong_both', '絕對值和符號都錯', -sg * other, '先判斷同號或異號，再決定絕對值相加還是相減。', at)]
}
function addItem(prompt, x, y, reason) {
  const same = sameSign(x, y)
  return item(prompt + SUF, [
    S('判斷：兩個數同號還是異號', same ? '兩個數的符號相同，是同號。' : '一個正、一個負，是異號。', C(['同號', '異號'], same ? 0 : 1), undefined, `${N(x)} 和 ${N(y)} 是同號還是異號？`), ...sumSteps(x, y)],
  reason, ['先看兩個數同號還是異號。', '同號：絕對值相加。異號：絕對值大的減小的。', '最後決定符號。'], sumErrors(x, y, 1))
}
// x − y, rewritten as x + (−y). lead: extra first steps; extra: extra error rows.
function subItem(prompt, x, y, unit, reason, lead = [], extra = []) {
  const steps = sumSteps(x, -y), k = lead.length
  steps[1] = S(steps[1].name, steps[1].text, I(x - y, unit), steps[1].hint_on_wrong)
  return item(prompt + SUF + (unit ? '不用寫單位。' : ''), [...lead,
    S('把減法改成加法，寫出要加的數', `減 ${V(y)} 等於加它的相反數 ${V(-y)}。式子變成 ${N(x)} + ${N(-y)}。`, I(-y), '減一個數，等於加它的相反數。', `減 ${V(y)} 改成加法，要加的數是多少？負數的前面寫 -。`), ...steps],
  reason, ['減一個數，等於加它的相反數。', '改成加法後，看兩個數同號還是異號。', '同號：絕對值相加。異號：絕對值大的減小的，用絕對值大的符號。'],
  [EN('not_flipped', '減號後面的數沒有換成相反數', x + y, '減一個數，要改成加它的相反數。', k), ...extra, ...sumErrors(x, -y, k + 1)])
}
// Sign first, then magnitude, for x × y or x ÷ y.
function signItem(prompt, x, y, op, reason) {
  const res = op === '×' ? x * y : x / y, ax = Math.abs(x), ay = Math.abs(y)
  return item(prompt + SUF, [
    S('判斷答案的符號', sameSign(x, y) ? '兩個數同號，結果是正的。' : '兩個數異號，結果是負的。', C(['正', '負'], res > 0 ? 0 : 1), undefined, `${N(x)} ${op} ${N(y)} 的答案是正的還是負的？`),
    S('算絕對值', `${ax} ${op} ${ay} = ${Math.abs(res)}。`, I(Math.abs(res)), '先不看符號，只算兩個絕對值。', `先不看正負號，${ax} ${op} ${ay} 是多少？`),
    S('加上符號，寫出答案', `答案是 ${V(res)}。`, I(res), '同號得正，異號得負。')],
  reason, ['先決定符號：同號得正，異號得負。', '再算絕對值。'],
  [EN('wrong_sign', '符號錯', -res, '同號得正，異號得負。再看一次兩個數的符號。', 0),
    EN('added', '用成加減法', op === '×' ? x + y : x - y, '題目是乘除，不是加減。先決定符號，再算絕對值。', 1),
    EN('added_abs', '把絕對值相加減', op === '×' ? ax + ay : ax - ay, '絕對值要照題目的運算來算。', 1)])
}

T('s1.d1', 1, 1, false, rng => {
  const kind = rng.int(0, 2), a = rng.int(1, 12), b0 = rng.int(1, 11), b = b0 >= a ? b0 + 1 : b0, [x, y] = [[-a, b], [a, -b], [-a, -b]][kind]
  return { params: { x, y }, ...addItem(`${N(x)} + ${N(y)} 是多少？`, x, y,
    R(2, '異號相加時，為什麼用絕對值大的那個數的符號？', ['絕對值大的那邊，抵銷後有剩', '寫在前面的數比較重要，符號跟著它', '負數比正數小，所以有負數就用負號'], '正數和負數會互相抵銷。絕對值大的那一邊抵銷後還有剩，所以答案的符號跟它相同。同號相加則符號不變。')) }
})
T('s1.d2.a', 1, 2, false, rng => {
  const kind = rng.int(0, 3), a = rng.int(1, 12), b0 = rng.int(1, 11), b = b0 >= a ? b0 + 1 : b0
  const [x, y] = [[a, -b], [-a, b], [-a, -b], [Math.min(a, b), Math.max(a, b)]][kind]
  return { params: { x, y }, ...subItem(`${N(x)} − ${N(y)} 是多少？`, x, y, '',
    R(0, '為什麼可以把減法改成「加相反數」？', ['減去一個數和加上它的相反數，結果相同', '減號和負號長得一樣，兩個可以互相消掉', '負數不能當被減數，所以一定要改成加法'], '例如 5 − 3 = 2，而 5 + (−3) 也是 2。減一個數和加它的相反數，結果永遠相同。改成加法後就能用加法的規則。')) }
})
// Difference between a higher and a lower value: [prompt builder, unit, range builder].
const GAP = [
  [(h, l) => `某一天的最高氣溫是 ${V(h)}℃，最低氣溫是 ${V(l)}℃。最高氣溫比最低氣溫高幾℃？`, '℃'],
  [(h, l) => `以海平面為 0 公尺。甲地的高度是 ${V(h)} 公尺，乙地的高度是 ${V(l)} 公尺。甲地比乙地高幾公尺？`, '公尺']]
T('s1.d2.b', 1, 2, true, rng => {
  const k = rng.int(0, 1), l = k ? -10 * rng.int(1, 15) : -rng.int(1, 9), h = k ? 10 * rng.int(-5, 30) : rng.int(-5, 12), h1 = h <= l ? l + (k ? 20 : 3) : h, hi = h1 === 0 ? (k ? 10 : 1) : h1
  return { params: { k, h: hi, l }, ...subItem(GAP[k][0](hi, l), hi, l, GAP[k][1],
    R(0, '求「高多少」，為什麼用高的減低的？', ['差是用大的減小的', '題目先寫的數要放在減號的前面', '低的是負數，負數只能放在減號後面'], '「甲比乙高多少」是求兩個量的差：甲 − 乙。乙是負數時，減負數要改成加它的相反數。'),
    [S('選出算式', '求高多少，用高的減低的。', C([`${N(hi)} − ${N(l)}`, `${N(l)} − ${N(hi)}`, `${N(hi)} + ${N(l)}`], 0), undefined, '求高多少，要用哪一個算式？')],
    [EN('reversed', '用低的減高的', l - hi, '求高多少，要用高的減低的。', 0)]) }
})
// Three-term patterns: [expression builder, terms after rewriting as additions, value when "minus a negative" is mistaken].
const TRI = [
  (a, b, c) => [`(−${a}) + ${b} − (−${c})`, [-a, b, c], -a + b - c],
  (a, b, c) => [`${a} − (−${b}) + (−${c})`, [a, b, -c], a - b - c],
  (a, b, c) => [`(−${a}) − (−${b}) + (−${c})`, [-a, b, -c], -a - b - c],
  (a, b, c) => [`${a} − ${b} − (−${c})`, [a, -b, c], a - b - c]]
function triItem(prompt, kind, a, b, c, reason) {
  const [, terms, slip] = TRI[kind](a, b, c), pos = terms.filter(v => v > 0), neg = terms.filter(v => v < 0)
  const ps = pos.reduce((s, v) => s + v, 0), ns = neg.reduce((s, v) => s + v, 0), res = ps + ns
  return item(prompt + SUF, [
    S('把減法都改成加相反數。寫出全部正數的和', `式子變成 ${terms.map(N).join(' + ')}。${pos.length > 1 ? `正數：${pos.join(' + ')} = ${ps}` : `正數只有 ${ps}`}。`, I(ps), '先把每個減法改成加相反數，再把正數挑出來相加。', '把減法都改成加相反數以後，全部正數的和是多少？'),
    S('寫出全部負數的和', neg.length > 1 ? `負數：${neg.map(N).join(' + ')} = ${V(ns)}。` : `負數只有 ${V(ns)}。`, I(ns), '把負數挑出來相加。同號相加，符號不變。', '全部負數的和是多少？負數的前面寫 -。'),
    S('把兩個和相加', `${ps} + ${N(ns)} = ${V(res)}。`, I(res), '一正一負相加：絕對值大的減小的，用絕對值大的符號。')],
  reason, ['先把每個減法改成加相反數。', '正數和正數先加，負數和負數先加。', '最後把兩個和相加。'],
  [EN('minus_negative', '減負數沒有改成加', slip, '減一個負數，要改成加它的相反數，也就是加正數。', 0),
    EN('wrong_sign', '符號錯', -res, '最後一步是異號相加。用絕對值大的那個數的符號。', 2),
    EN('all_added', '全部絕對值相加', a + b + c, '負數和正數會互相抵銷，不能全部當正數相加。', 1)])
}
const triPick = rng => {
  const kind = rng.int(0, 3), a = rng.int(1, 9), b = rng.int(1, 9), c0 = rng.int(1, 9), [, t] = TRI[kind](a, b, c0)
  return { kind, a, b, c: t[0] + t[1] + t[2] === 0 ? c0 + 1 : c0 }
}
T('s1.d3.a', 1, 3, false, rng => {
  const p = triPick(rng)
  return { params: p, ...triItem(`${TRI[p.kind](p.a, p.b, p.c)[0]} 是多少？`, p.kind, p.a, p.b, p.c,
    R(0, '為什麼可以先把正數加在一起、負數加在一起？', ['改成加法後，可以交換順序', '正數比較大，大的數要先算', '負數要留到最後，才不會變成正的'], '減法都改成加法以後，式子只剩加法。加法交換順序，結果不變，所以可以先把同號的數合在一起。')) }
})
T('s1.d3.b', 1, 3, true, rng => {
  const s = rng.int(-6, 4), u = rng.int(2, 8), d1 = rng.int(2, 6), d2 = rng.int(2, 5), tot = u - d1 - d2, res = s + tot
  return { params: { s, u, d1, d2 }, ...item(`某地早上 6 點的氣溫是 ${V(s)}℃。下表是之後三個時段的氣溫變化，+ 表示上升，− 表示下降。晚上的氣溫是幾℃？${SUF}不用寫單位。`, [
    S('把兩個下降的變化量相加', `(−${d1}) + (−${d2}) = −${d1 + d2}。`, I(-d1 - d2), '同號相加：絕對值相加，符號不變。', `兩個下降的變化量 (−${d1}) + (−${d2}) 是多少？負數的前面寫 -。`),
    S('再加上上升的變化量，寫出全部的變化', `${u} + (−${d1 + d2}) = ${V(tot)}。`, I(tot), '一正一負相加：絕對值大的減小的，用絕對值大的符號。', `三個時段全部的變化 ${u} + (−${d1 + d2}) 是多少？負數的前面寫 -。`),
    S('把全部的變化加到早上的氣溫', `${N(s)} + ${N(tot)} = ${V(res)}。`, I(res, '℃'), '早上的氣溫加上全部的變化量。')],
  R(2, '為什麼最後要加上早上的氣溫？', ['表格只有變化量，要從開始的氣溫算起', '早上的氣溫最低，最低的要最後加', '變化量的單位不同，加了氣溫才能相同'], '表格寫的是「變了多少」，不是「變成多少」。晚上的氣溫 = 早上的氣溫 + 全部的變化量。'),
  ['上升是正的變化量，下降是負的變化量。', '把三個變化量加起來。', '再加到早上的氣溫。'],
  [EN('ignored_start', '沒有加上早上的氣溫', tot, '這是全部的變化量。還要加到早上的氣溫。', 2),
    EN('all_up', '把下降也當成上升', s + u + d1 + d2, '下降是負的變化量，要用減的。', 0),
    EN('wrong_sign', '符號錯', -res, '最後一步用絕對值大的那個數的符號。', 2),
    EN('first_only', '只算了上午', s + u, '後面兩個時段的變化也要算進去。', 1)],
  { type: 'table', data: [['時段', '氣溫變化（℃）'], ['上午', `+${u}`], ['下午', `−${d1}`], ['晚上', `−${d2}`]], alt: '表格有三列：上午、下午、晚上的氣溫變化，單位是℃。上午是上升，下午和晚上是下降。' }) }
})

T('s2.d1', 2, 1, false, rng => {
  const kind = rng.int(0, 5), a = rng.int(2, 9), b = rng.int(2, 9), p = a * b
  const [x, y, op] = [[-a, b, '×'], [a, -b, '×'], [-a, -b, '×'], [-p, b, '÷'], [-p, -b, '÷'], [p, -b, '÷']][kind]
  return { params: { x, y, op }, ...signItem(`${N(x)} ${op} ${N(y)} 是多少？`, x, y, op,
    R(0, '為什麼先決定符號？', ['符號只看同號或異號', '符號寫在最前面，所以要最先算出來', '先決定符號，絕對值才會變成整數'], '乘除的符號只由「同號或異號」決定，和數字大小無關。先決定符號，再算絕對值，比較不會漏掉負號。')) }
})
// x + y × z or x − y × z. lead: extra first steps.
function mixItem(prompt, x, y, z, minus, unit, reason, lead = [], extra = []) {
  const p = y * z, res = minus ? x - p : x + p, k = lead.length
  return item(prompt + SUF + (unit ? '不用寫單位。' : ''), [...lead,
    S('先算乘法', `${N(y)} × ${N(z)} = ${V(p)}。`, I(p), '同號得正，異號得負。再算絕對值。', `${N(y)} × ${N(z)} 是多少？負數的前面寫 -。`),
    S(minus ? '再算減法' : '再算加法', minus ? `${N(x)} − ${N(p)} = ${N(x)} + ${N(-p)} = ${V(res)}。` : `${N(x)} + ${N(p)} = ${V(res)}。`, I(res, unit), minus ? '減一個數，等於加它的相反數。' : '同號：絕對值相加。異號：絕對值大的減小的。')],
  reason, ['先乘除，後加減。', '乘法先決定符號，再算絕對值。', '最後做加減。減法先改成加相反數。'],
  [EN('left_to_right', '由左到右算', (minus ? x - y : x + y) * z, '乘法要先算，不是由左到右。', k),
    EN('product_sign', '乘積的符號錯', minus ? x + p : x - p, '乘法：同號得正，異號得負。再檢查一次。', k), ...extra,
    EN('wrong_sign', '答案的符號錯', -res, '最後一步的符號：異號相加用絕對值大的那個數的符號。', k + 1)])
}
T('s2.d2.a', 2, 2, false, rng => {
  const minus = rng.int(0, 1) === 1, x = rng.pick([-9, -8, -7, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7, 8, 9]), a = rng.int(2, 6), b = rng.int(2, 6), [y, z] = [[-a, b], [a, -b], [-a, -b]][rng.int(0, 2)]
  return { params: { x, y, z, minus }, ...mixItem(`${N(x)} ${minus ? '−' : '+'} ${N(y)} × ${N(z)} 是多少？`, x, y, z, minus, '',
    R(0, '為什麼不能由左到右，先算前面的加減？', ['運算順序是先乘除、後加減', '前面的數是負的，負數要留到最後', '乘法的兩個數比較大，大的先算'], '加減乘除混在一起時，大家約定先算乘除，再算加減。不照這個順序，同一個式子會算出不同的答案。')) }
})
// Repeated change stories: start value x, each step changes by -a, t steps. [prompt builder, unit, ranges].
const DROP = [
  [(x, a, t) => `冷凍庫剛啟動，現在的溫度是 ${x}℃。溫度每小時下降 ${a}℃。${t} 小時後是幾℃？`, '℃', [2, 9], [2, 3], [3, 8]],
  [(x, a, t) => `以海面為 0 公尺。潛水員現在的位置是 ${V(x)} 公尺。他每分鐘再下降 ${a} 公尺。${t} 分鐘後的位置是幾公尺？`, '公尺', [-15, -5], [2, 4], [2, 5]],
  [(x, a, t) => `小安的儲值卡有 ${x} 元。每天扣 ${a} 元的餐費，錢不夠時記成負數。${t} 天後卡片記錄的金額是幾元？`, '元', [10, 30], [6, 9], [4, 7]]]
T('s2.d2.b', 2, 2, true, rng => {
  const k = rng.int(0, 2), [text, unit, rx, ra, rt] = DROP[k], x = rng.int(...rx) * (k === 2 ? 10 : 1), a = rng.int(...ra) * (k === 2 ? 10 : 1), t = rng.int(...rt)
  return { params: { k, x, a, t }, ...mixItem(text(x, a, t), x, -a, t, false, unit,
    R(0, '每次的變化量為什麼寫成負數？', ['下降或扣掉是減少，減少用負數表示', '變化量比開始的量小，小的數寫成負數', '乘法裡一定要有一個負數才能算'], '增加用正數，減少用負數。每次減少的量寫成負數，乘以次數，就是全部的變化量。'),
    [S('寫出每一次的變化量（減少用負數）', `每次減少 ${a}，記成 −${a}。全部的變化是 (−${a}) × ${t}。`, I(-a), '減少的量，前面加上負號。', '每一次的變化量是多少？減少用負數，前面寫 -。')],
    [EN('no_change_sign', '把減少當成增加', x + a * t, '下降或扣掉是減少。變化量要用負數。', 0), EN('one_step', '只算了一次', x - a, '每次都會減少，要乘以次數。', 1)]) }
})
// Mixed expressions for difficulty 3: returns [expression, steps, value, error rows].
function hardParts(kind, a, b, c, d) {
  if (kind === 0) { // (−a) × b − (c·d) ÷ (−d)
    const m = -a * b, q = -c, res = m - q
    return [`(−${a}) × ${b} − ${c * d} ÷ (−${d})`, [
      S('算乘法', `(−${a}) × ${b} = ${V(m)}。`, I(m), '異號相乘得負。', `(−${a}) × ${b} 是多少？負數的前面寫 -。`),
      S('算除法', `${c * d} ÷ (−${d}) = ${V(q)}。`, I(q), '異號相除得負。', `${c * d} ÷ (−${d}) 是多少？負數的前面寫 -。`),
      S('把兩個結果相減', `${N(m)} − ${N(q)} = ${N(m)} + ${-q} = ${V(res)}。`, I(res), '減一個負數，等於加它的相反數。')], res,
    [EN('minus_negative', '減負數沒有改成加', m + q, '減一個負數，要改成加正數。', 2), EN('product_sign', '乘法的符號錯', a * b - q, '異號相乘得負。', 0), EN('wrong_sign', '符號錯', -res, '最後一步是異號相加。用絕對值大的符號。', 2)]]
  }
  if (kind === 1) { // [a + (−b)] × (−c)
    const s = a - b, res = s * -c
    return [`[${a} + (−${b})] × (−${c})`, [
      S('先算中括號裡面', `${a} + (−${b}) = ${V(s)}。`, I(s), '異號相加：絕對值大的減小的，用絕對值大的符號。', `中括號裡面 ${a} + (−${b}) 是多少？負數的前面寫 -。`),
      S('判斷乘積的符號', s < 0 ? '兩個數都是負的，同號得正。' : '一正一負，異號得負。', C(['正', '負'], res > 0 ? 0 : 1), undefined, `${N(s)} × (−${c}) 的答案是正的還是負的？`),
      S('算出答案', `${N(s)} × (−${c}) = ${V(res)}。`, I(res), '先決定符號，再把絕對值相乘。')], res,
    [EN('wrong_sign', '乘積的符號錯', -res, '同號得正，異號得負。看中括號算出的數是正還是負。', 1), EN('bracket_added', '中括號裡把絕對值相加', (a + b) * -c, '中括號裡是異號相加，絕對值要相減。', 0), EN('no_bracket', '沒有先算中括號', a + b * c, '有括號要先算括號裡面。', 0)]]
  }
  // (−(a·b)) ÷ b + c × (−d)
  const q = -a, m = -c * d, res = q + m
  return [`(−${a * b}) ÷ ${b} + ${c} × (−${d})`, [
    S('算除法', `(−${a * b}) ÷ ${b} = ${V(q)}。`, I(q), '異號相除得負。', `(−${a * b}) ÷ ${b} 是多少？負數的前面寫 -。`),
    S('算乘法', `${c} × (−${d}) = ${V(m)}。`, I(m), '異號相乘得負。', `${c} × (−${d}) 是多少？負數的前面寫 -。`),
    S('把兩個結果相加', `${N(q)} + ${N(m)} = ${V(res)}。`, I(res), '同號相加：絕對值相加，符號不變。')], res,
  [EN('negatives_positive', '兩個負數相加算成正的', -res, '同號相加符號不變。「負負得正」只用在乘除。', 2), EN('product_sign', '乘法的符號錯', q - m, '異號相乘得負。', 1), EN('subtracted', '絕對值用成相減', -Math.abs(a - c * d), '兩個負數相加，絕對值要相加。', 2)]]
}
T('s2.d3.a', 2, 3, false, rng => {
  const kind = rng.int(0, 2), a = rng.int(2, 7), b0 = rng.int(2, 7), b = kind === 1 && b0 === a ? b0 + 1 : b0, c = rng.int(2, 6), d = rng.int(2, 5)
  const [expr, steps, , errors] = hardParts(kind, a, b, c, d)
  return { params: { kind, a, b, c, d }, ...item(`${expr} 是多少？${SUF}`, steps,
    R(0, '第一步為什麼不是從最左邊的數開始算？', ['括號最先，再來乘除，最後才是加減', '左邊的數有負號，有負號的要最後算', '要從絕對值最大的數開始算'], '運算順序：有括號先算括號，再算乘除，最後算加減。同一級的運算才由左到右。'),
    ['先看有沒有括號。有的話先算括號裡面。', '再算乘法和除法。同號得正，異號得負。', '最後算加減。'], errors) }
})
T('s2.d3.b', 2, 3, true, rng => {
  const m = -rng.int(1, 6), e1 = rng.int(1, 4), e2 = rng.int(0, 3), temps = rng.shuffle([m + e1, m - e1, m + e2, m - e2]), sum = 4 * m
  const pos = temps.filter(v => v > 0).reduce((s, v) => s + v, 0), neg = temps.filter(v => v < 0).reduce((s, v) => s + v, 0)
  return { params: { temps }, ...item(`下表是某地連續四天的最低氣溫。這四天最低氣溫的平均是幾℃？${SUF}不用寫單位。`, [
    S('把四個氣溫裡的負數相加', `負數的和是 ${V(neg)}。`, I(neg), '同號相加：絕對值相加，符號不變。', '四個氣溫裡，全部負數的和是多少？負數的前面寫 -。'),
    S('再加上其他的數，寫出四個氣溫的總和', `${N(neg)} + ${pos} = ${V(sum)}。`, I(sum), '正數的和與負數的和相加。零不影響總和。', '四個氣溫的總和是多少？負數的前面寫 -。'),
    S('把總和除以天數', `${N(sum)} ÷ 4 = ${V(m)}。`, I(m, '℃'), '異號相除得負。')],
  R(2, '總和是負數，除以 4 以後為什麼還是負數？', ['負數除以正數，異號得負', '平均一定比總和小，所以要更負', '天數是偶數，偶數不會改變符號'], '平均 = 總和 ÷ 天數。總和是負數，天數是正數，異號相除得負。'),
  ['平均是總和除以個數。', '先把負數相加，再加上正數。', '最後除以天數。注意符號。'],
  [EN('gave_sum', '寫成總和', sum, '這是四天的總和。還要除以天數。', 2),
    EN('wrong_sign', '平均的符號錯', -m, '負數除以正數，結果是負的。', 2),
    temps.reduce((s, v) => s + Math.abs(v), 0) % 4 === 0 && EN('abs_mean', '把負號都拿掉再平均', temps.reduce((s, v) => s + Math.abs(v), 0) / 4, '負號不能拿掉。正數和負數相加時會互相抵銷。', 1)],
  { type: 'table', data: [['日期', '最低氣溫（℃）'], ...temps.map((v, i) => [`第 ${i + 1} 天`, V(v)])], alt: '表格有四列，列出第 1 天到第 4 天的最低氣溫，單位是℃。' }) }
})

const o1 = ['−8', '−3', '0', '5']
B('s1.b1', 1, 1, false, item('−8、−3、0、5 四個數裡，哪一個最小？', [
  S('數一數：四個數裡，在數線上 0 的左邊的有幾個', '−8 和 −3 是負數，在 0 的左邊。共 2 個。', I(2), undefined, '四個數裡，在數線上 0 的左邊的有幾個？'),
  S('選出最左邊的數', '−8 在 −3 的左邊。越左邊越小，所以 −8 最小。', C(o1, 0))],
R(1, '−8 為什麼比 −3 小？', ['數線上 −8 在 −3 的左邊', '−8 的絕對值比 −3 的絕對值小', '負號後面的數越小，這個數就越小'], '數線上越左邊的數越小。−8 離 0 比較遠，而且在左邊，所以比 −3 小。'),
['在數線上，越左邊的數越小。', '負數都在零的左邊。絕對值越大的負數，離零越遠。'],
[E('smallest_abs_negative', '選了絕對值小的負數', 1, '負數的絕對值越大，在數線上越左邊，也就越小。', 1),
  E('zero', '以為零最小', 2, '零的左邊還有負數。負數比零小。', 0),
  E('largest', '選到最大的數', 3, '題目問的是最小的數。看數線的最左邊。', 1)]))
const o2 = ['(−5) + 3', '(−2) − (−6)', '4 − 9', '(−1) + (−1)', '7 + (−7)']
B('s1.b2', 1, 2, false, item('哪些算式的結果是負數？選出全部。', [
  S('算 (−2) − (−6)', '減 −6 改成加 6。(−2) + 6 = 4，是正數。', I(4), undefined, '(−2) − (−6) 是多少？'),
  S('每一個都算出來，選出結果是負數的', '(−5) + 3 = −2。4 − 9 = −5。(−1) + (−1) = −2。7 + (−7) = 0，0 不是負數。', M(o2, [0, 2, 3]))],
R(1, '7 + (−7) 為什麼不選？', ['結果是 0，0 不是正數也不是負數', '式子裡有正數，有正數的結果就是正的', '兩個數的絕對值相同，所以不能相加'], '7 和 −7 互為相反數，相加是 0。0 不是正數，也不是負數。'),
['每個算式都算出結果，再看符號。', '式子裡有負號，結果不一定是負數。'],
[E('picked_minus_negative', '看到負號就選', [0, 1, 3], '有一個算式是減負數。減負數要改成加正數，結果是正的。', 0),
  E('picked_zero', '把零當成負數', [0, 3, 4], '有一個算式的結果是零。零不是負數。再檢查「小的減大的」。', 1),
  E('missed_small_minus_big', '漏了小的減大的，多選了兩個', [0, 1, 4], '兩個正數相減，小的減大的，結果是負的。', 1)]))
const o3 = ['3', '−6', '0', '−2']
B('s1.b3', 1, 2, true, item('把 3、−6、0、−2 四個數，由小到大排列。', [
  S('決定最小的數是哪一個', '−6 在數線上最左邊，所以最小。', C(['−6', '−2', '0'], 0), undefined, '3、−6、0、−2 之中，最小的數是哪一個？'),
  S('排出全部順序', '由左到右是 −6、−2、0、3。', O(o3, [1, 3, 2, 0]))],
R(0, '為什麼最小的是 −6，不是 −2？', ['−6 離 0 比較遠，在更左邊', '−2 的數字小，數字小的比較大', '−6 是偶數，偶數的負數比較小'], '負數的絕對值越大，離 0 越遠，在數線上越左邊，所以越小。'),
['想像四個數在數線上的位置。', '由左到右，就是由小到大。'],
[E('negatives_swapped', '兩個負數的順序反了', [3, 1, 2, 0], '負數的絕對值越大，這個數越小。', 0),
  E('by_absolute', '照絕對值排', [2, 3, 0, 1], '要比的是數本身的大小，不是到零的距離。負數都比零小。', 0)]))
const o4 = ['減 −2 要改成加 2', '6 − 2 的減法算錯了', '答案的符號要改成負的', '沒有錯，答案就是 4']
B('s1.b4', 1, 3, false, item('小明算 6 − (−2) = 4。他錯在哪裡？', [
  S('寫出 −2 的相反數', '−2 的相反數是 2。減 −2 等於加 2。', I(2), undefined, '−2 的相反數是多少？'),
  S('算出正確答案 6 + 2 = 8，再找出他的錯', '小明算成 6 − 2。他沒有把減負數改成加。', C(o4, 0))],
R(0, '「減 −2」為什麼會讓結果變大？', ['拿走一個負的量，剩下的就變多', '兩個負號寫在一起，數字會變兩倍', '減法的結果，本來就都比原來的數大'], '減 −2 等於加 2。可以想成：拿掉 2 元的欠款，等於多了 2 元。'),
['減一個數，等於加它的相反數。', '自己把正確的式子寫一次，再和他的比。'],
[E('arithmetic', '以為減法算錯', 1, '他的減法沒有算錯。問題在減號後面是負數。', 1),
  E('sign_only', '以為只是符號錯', 2, '正確答案是正數。問題在減負數要改成加。', 1),
  E('no_error', '以為沒有錯', 3, '減號後面是負數時，要改成加它的相反數。', 0)]))
const o5 = ['15', '−15', '−8', '8']
B('s2.b1', 2, 1, false, item('(−3) × (−5) 的結果是哪一個？', [
  S('判斷答案的符號', '兩個數都是負的，同號得正。', C(['正', '負'], 0), undefined, '(−3) × (−5) 的答案是正的還是負的？'),
  S('算絕對值 3 × 5，選出結果', '3 × 5 = 15。答案是 15。', C(o5, 0))],
R(0, '判斷這一題的符號，用的是哪一條規則？', ['乘法：同號得正，異號得負', '加法：同號相加，符號不變', '用絕對值大的那個數的符號'], '乘除法只看兩個數同號還是異號。同號得正，異號得負。這兩個數都是負的，是同號。'),
['先決定符號：兩個數同號還是異號？', '再把絕對值相乘。'],
[E('wrong_sign', '符號錯', 1, '兩個數都是負的，是同號。同號相乘得正。', 0),
  E('added', '用成加法', 2, '這是兩個數相加的結果。題目是乘法。', 1),
  E('added_abs', '把絕對值相加', 3, '題目是乘法。絕對值要相乘。', 1)]))
const o6 = ['(−2) × (−7)', '(−12) ÷ 3', '(−1) × (−1) × (−1)', '(−20) ÷ (−5)', '0 × (−4)', '5 × (−2) × (−3)']
B('s2.b2', 2, 2, false, item('哪些算式的結果是正數？不用算出數字，看符號就可以。選出全部。', [
  S('數一數：(−1) × (−1) × (−1) 裡有幾個負數', '有 3 個負數。前兩個相乘得正，再乘第三個得負。', I(3), undefined, '(−1) × (−1) × (−1) 裡有幾個負數？'),
  S('選出結果是正數的算式', '負數的個數是偶數時，乘除的結果是正的。0 乘以任何數是 0，不是正數。', M(o6, [0, 3, 5]))],
R(1, '0 × (−4) 為什麼不選？', ['積是 0，0 不是正數', '有一個負數，所以積是負數', '0 不能和負數相乘'], '0 乘以任何數都是 0。0 不是正數，也不是負數。'),
['數一數每個算式裡有幾個負數。', '負數有偶數個，結果是正的。有奇數個，結果是負的。有零的要另外看。'],
[E('picked_three_negatives', '三個負數相乘也選了', [0, 2, 3], '三個負數相乘：前兩個得正，再乘一個負數就變負。', 0),
  E('picked_zero', '把零當成正數', [0, 3, 4], '有一個算式的積是零。零不是正數。', 1),
  E('missed_two_of_three', '漏了有兩個負數的連乘', [0, 2, 5], '三個數相乘時，數一數負數有幾個。兩個負數相乘得正。', 1)]))
const o7 = ['寫下原式：(−2) + 3 × (−4)', '算加法：(−2) + (−12) = −14', '算乘法：3 × (−4) = −12', '檢查：乘法先算了，符號也對']
B('s2.b3', 2, 2, true, item('把計算 (−2) + 3 × (−4) 的四個步驟，排成正確的順序。', [
  S('決定寫下原式後，先做哪一個運算', '先乘除，後加減。所以先算乘法。', C(['乘法', '加法', '由左到右'], 0), undefined, '寫下原式後，先做哪一個運算？'),
  S('排出全部順序', '原式，乘法，加法，最後檢查。', O(o7, [0, 2, 1, 3]))],
R(0, '如果先算 (−2) + 3，結果會怎樣？', ['會得到 1 × (−4) = −4，和正確答案不同', '結果一樣是 −14，只是比較慢', '會得到 1 × (−4) = 4，剛好變成正的'], '先算加法會得到 1 × (−4) = −4。正確的順序是先乘：3 × (−4) = −12，再加：(−2) + (−12) = −14。'),
['先乘除，後加減。', '檢查是最後一步。'],
[E('add_first', '先算加法', [0, 1, 2, 3], '加法和乘法在一起時，乘法要先算。', 0),
  E('check_early', '太早檢查', [0, 2, 3, 1], '要全部算完，才能檢查。', 1)]))
const o8 = ['「負負得正」不能用在加法', '絕對值相加算錯，2 + 3 不是 5', '兩個負數相加，結果應該是 0', '沒有錯，兩個負數相加是正數']
B('s2.b4', 2, 3, false, item('小美算 (−2) + (−3) = 5。她的理由是「負負得正」。她錯在哪裡？', [
  S('自己算：(−2) + (−3) 的絕對值部分', '同號相加，絕對值相加：2 + 3 = 5。', I(5), undefined, '先不看正負號：2 + 3 是多少？'),
  S('決定符號，再找出她的錯', '同號相加，符號不變，答案是 −5。「負負得正」是乘除法的規則。', C(o8, 0))],
R(1, '「負負得正」是哪一種運算的規則？', ['乘法和除法', '加法和減法', '四種運算都可以用'], '「同號得正、異號得負」是乘法和除法的符號規則。加法要看同號或異號，再決定絕對值相加還是相減。'),
['先想：這是加法，還是乘法？', '同號相加，符號不變。'],
[E('arithmetic', '以為絕對值算錯', 1, '絕對值的部分她算對了。問題在符號。', 0),
  E('zero', '以為結果是零', 2, '相反數相加才會是零。這兩個數都是負的。', 1),
  E('no_error', '以為沒有錯', 3, '兩個負數相加，在數線上是往左再往左，結果是負的。', 1)]))

// m1: morning x (negative), noon x+u, night x+u−d, with one period strictly farthest from zero.
const M1 = []
for (let x = -9; x <= -1; x++) for (let u = 3; u <= 12; u++) for (let d = 5; d <= 15; d++) {
  const v = [x, x + u, x + u - d].map(Math.abs), top = Math.max(...v)
  if (v.filter(t => t === top).length === 1 && x + u !== 0 && u !== d && x + u - d !== 0) M1.push([x, u, d])
}
X(1, rng => {
  const [x, u, d] = rng.pick(M1), noon = x + u, night = noon - d, names = ['早上', '中午', '晚上'], vals = [x, noon, night], far = vals.map(Math.abs).indexOf(Math.max(...vals.map(Math.abs)))
  return { params: { x, u, d }, context: `某地早上的氣溫是 ${V(x)}℃。到了中午，氣溫上升 ${u}℃。到了晚上，氣溫比中午下降 ${d}℃。`, items: [
    [1, addItem(`第 1 步。早上是 ${V(x)}℃，中午上升 ${u}℃。算 ${N(x)} + ${u}，寫出中午的氣溫。`, x, u,
      R(0, '「上升」為什麼用加法？', ['上升是增加，增加的量用加的', '早上的氣溫是負數，負數只能用加的', '中午在早上的後面，後面的用加的'], '氣溫上升是變多，所以把上升的量加到原來的氣溫。'))],
    [1, subItem(`第 2 步。中午是 ${V(noon)}℃，晚上下降 ${d}℃。算 ${N(noon)} − ${d}，寫出晚上的氣溫。`, noon, d, '',
      R(0, `「減 ${d}」改成加法時，要加什麼？`, ['加它的相反數，也就是一個負數', '加它的絕對值，也就是同一個正數', '加中午的氣溫，再把符號反過來'], '減一個數，等於加它的相反數。正數的相反數是負數。'))],
    [1, subItem(`第 3 步。晚上的氣溫 ${V(night)}℃ 減早上的氣溫 ${V(x)}℃，差是多少？算 ${N(night)} − ${N(x)}。`, night, x, '',
      R(0, '差是負數，表示什麼？', ['晚上的氣溫比早上低', '晚上的氣溫在零度以下', '減法的順序寫反了，要重算'], '「晚上 − 早上」是負數，表示晚上的值比較小，也就是晚上比早上冷。差是正數就表示晚上比較暖。'))],
    [1, item(`第 4 步。早上 ${V(x)}℃、中午 ${V(noon)}℃、晚上 ${V(night)}℃。哪一個時段的氣溫，絕對值最大？`, [
      S('寫出晚上氣溫的絕對值', `${V(night)} 到 0 的距離是 ${Math.abs(night)}。`, I(Math.abs(night)), undefined, `晚上的氣溫 ${V(night)}℃，絕對值是多少？`),
      S('比較三個絕對值，選出最大的', `三個絕對值是 ${vals.map(Math.abs).join('、')}。最大的是${names[far]}。`, C(names, far))],
    R(0, '絕對值最大，表示什麼？', ['這個氣溫離 0℃ 最遠', '這個氣溫是三個裡面最高的', '這個氣溫是三個裡面最低的'], '絕對值是到 0 的距離。絕對值最大，只表示離 0℃ 最遠，可能是最熱，也可能是最冷。'),
    ['絕對值是到零的距離，不看正負號。', '把三個氣溫的負號拿掉，再比大小。'],
    [0, 1, 2].filter(i => i !== far).map(i => E('not_farthest', '選到不是離零最遠的', i, '把三個氣溫的絕對值都寫出來，再比一次。', 1)))]] }
})
X(2, rng => {
  const a = rng.int(1, 9), b = rng.int(2, 9), c0 = rng.int(1, 12), c = c0 === a + b || c0 === a - b ? c0 + 1 : c0, his = a - b - c, right = a + b - c
  const expr = `${a} − (−${b}) + (−${c})`, opts = [`減 −${b} 要改成加 ${b}`, `加 −${c} 要改成加 ${c}`, `${a} 的前面要補上負號`, '沒有錯，這樣改寫是對的']
  return { params: { a, b, c }, context: `小明算 ${expr}。他把式子改寫成 ${a} − ${b} − ${c}。一步一步檢查，再改正。`, items: [
    [1, item(`第 1 步。照小明的式子算：${a} − ${b} − ${c} 是多少？${SUF}`, [
      S('先算要減掉的總量', `${b} + ${c} = ${b + c}。`, I(b + c), '兩個要減掉的數先相加。', `要減掉的 ${b} 和 ${c}，合起來是多少？`),
      S('用第一個數減掉它', `${a} − ${b + c} = ${V(his)}。`, I(his), '小的減大的，結果是負數。')],
    R(0, '連續減兩個數，為什麼可以先把它們加起來？', ['減兩次，和一次減掉兩個數的和相同', '減法可以交換順序，先減哪個都相同', '兩個減號相鄰，可以變成一個加號'], '先減一個數，再減另一個數，一共減掉的就是這兩個數的和。'),
    ['把兩個要減掉的數加起來。', '再用第一個數去減。不夠減時，答案是負數。'],
    [EN('wrong_sign', '符號錯', -his, '小的減大的，結果是負數。', 1), EN('minus_plus', '後面的數用成加的', a - b + c, '小明的式子是連續減兩個數。', 0), EN('correct_value', '直接算了正確的式子', right, '這一步先照小明寫的式子算。', 0)])],
    [1, item(`第 2 步。小明把 ${expr} 改寫成 ${a} − ${b} − ${c}。他錯在哪裡？`, [
      S(`寫出 −${b} 的相反數`, `−${b} 的相反數是 ${b}。減 −${b} 等於加 ${b}。`, I(b), undefined, `−${b} 的相反數是多少？`),
      S('對照小明的式子，選出他的錯', `小明把「減 −${b}」寫成「減 ${b}」。「加 −${c}」寫成「減 ${c}」是對的。`, C(opts, 0))],
    R(1, `「加 −${c}」寫成「減 ${c}」為什麼是對的？`, ['加一個負數，等於減它的相反數', '加號遇到負號，兩個符號都可以省略', '正數加負數的結果一定是負數'], '減一個數等於加它的相反數。反過來，加一個負數等於減去它的絕對值。'),
    ['減一個數，等於加它的相反數。', '一項一項對照：哪一項的改寫和這個規則不符？'],
    [E('blame_plus_negative', '以為加負數改錯', 1, '加負數寫成減正數是對的。看另一項。', 1), E('blame_first', '以為第一個數要變號', 2, '第一個數沒有被改。看有減號的那一項。', 1), E('no_error', '以為沒有錯', 3, '減號後面是負數時，要改成加正數。', 0)])],
    [1, triItem(`第 3 步。用正確的做法算 ${expr}。`, 1, a, b, c,
      R(2, '最後一步是一正一負相加，符號怎麼決定？', ['用絕對值大的那個數的符號', '用寫在前面的那個數的符號', '有負數參加，結果就用負號'], '異號相加：絕對值大的減小的，答案用絕對值大的那個數的符號。'))],
    [1, subItem(`第 4 步。正確答案 ${V(right)} 減小明的答案 ${V(his)}，差是多少？算 ${N(right)} − ${N(his)}。`, right, his, '',
      R(0, `差為什麼剛好是 ${b} 的兩倍？`, ['該加的被改成減，一來一往差兩倍', '式子裡有兩個負號，所以差兩倍', '小明算了兩次，所以差兩倍'], `正確的式子是加 ${b}，小明的式子是減 ${b}。一個多 ${b}、一個少 ${b}，所以相差 ${2 * b}。`))]] }
})
X(3, rng => {
  const p = rng.pick([5, 10]), q = rng.pick([3, 4, 6, 8]), r = rng.int(2, 5), w0 = rng.int(4, 8), w = r * p === q * w0 ? w0 + 1 : w0, lose = -q * w, change = r * p + lose, s0 = -rng.int(5, 20), s = s0 + change === 0 ? s0 - 1 : s0, now = s + change, t = Math.min(now, 0) - rng.int(3, 15)
  return { params: { p, q, r, w, s, t }, context: `問答遊戲：答對一題得 ${p} 分，答錯一題扣 ${q} 分。小安原來的分數是 ${V(s)} 分。這一回合他答對 ${r} 題，答錯 ${w} 題。`, items: [
    [2, signItem(`第 1 步。答錯一題記成 −${q} 分。答錯 ${w} 題，分數的變化是多少？算 (−${q}) × ${w}。`, -q, w, '×',
      R(0, '扣分乘以題數，結果為什麼是負的？', ['負數乘以正數是異號，異號得負', '題數比扣的分數大，所以是負的', '乘法會讓負數變得更小'], '每題的變化是負的，題數是正的。異號相乘得負，表示分數減少。'))],
    [2, mixItem(`第 2 步。答對 ${r} 題共得 ${r * p} 分。再加上答錯的變化，這一回合分數的變化是多少？算 ${r * p} + (−${q}) × ${w}。`, r * p, -q, w, false, '',
      R(0, '這個式子為什麼先算後面的乘法？', ['先乘除、後加減，乘法是答錯的總變化', '後面的數有負號，有負號的先算', '前面的得分已經算好，算好的不能再用'], '運算順序是先乘除、後加減。先算出答錯一共扣多少，再和得分相加。'))],
    [1, addItem(`第 3 步。小安原來是 ${V(s)} 分，這一回合的變化是 ${V(change)} 分。算 ${N(s)} + ${N(change)}，寫出他現在的分數。`, s, change,
      R(0, '為什麼先看同號還是異號？', ['同號和異號的算法不同', '同號的題目不用算，直接寫 0', '異號的題目一定是負數'], '同號相加要把絕對值相加，異號相加要把絕對值相減。先判斷，才知道用哪一種算法。'))],
    [1, subItem(`第 4 步。小美現在是 ${V(t)} 分。小安的分數 ${V(now)} 減小美的分數 ${V(t)}，差是多少？算 ${N(now)} − ${N(t)}。`, now, t, '分',
      R(0, '差是正數，表示什麼？', ['小安的分數比小美高', '小安的分數是正數', '兩個人的分數都是負的'], '「小安 − 小美」是正數，表示小安的分數比較大，也就是小安領先。'))]] }
})
export const unit = U
// reviewed false positives of dev/lint_content.mjs
const lintOk={"mathb7.s1.d2.b": {"M5": "海拔和深度可以是負數"}, "mathb7.s2.d2.b": {"M5": "海拔和深度可以是負數"}}
for(const x of [...unit.templates,...unit.bank,...unit.mix_sets,...unit.concept])if(lintOk[x.id])x.lint_ok=lintOk[x.id]
