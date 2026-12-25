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
init('mathm7', 7, '一元一次不等式', '認識不等號的意思，把生活情境列成一元一次不等式，再解出來，並用數線表示解的範圍。', ['不等式的意義與列式', '解不等式、數線表示與應用'], ['A-7-7', 'A-7-8'], [
  { up: '要從生活情境自己列出不等式，或判斷邊界的數算不算。', down: '先做「一個數符不符合不等式」的題目。' },
  { up: '係數是負數時要改變不等號的方向，或答案要依情境取整數。', down: '先做一步就能解出來的不等式。' }])

K('不等式是什麼', ['用 >、<、≥、≤ 表示兩邊大小關係的式子，叫做不等式。', 'x > 3 讀作「x 大於 3」，3 本身不算。x ≥ 3 讀作「x 大於或等於 3」，3 也算。', '只有一個未知數，而且未知數是一次的，叫做一元一次不等式。'],
  ['下面哪一個數符合 x ≥ 5？', '≥ 是大於或等於。5 等於 5，所以 5 符合。4.9 和 4 都比 5 小。',
    '5', ['4.9', '4.9 很接近 5，可是比 5 小。'], ['4', '4 比 5 小。開口對著 x，表示 x 是比較大的那一邊。']])
K('生活用語和不等號', ['「至少」「不低於」「以上」是大於或等於，用 ≥。', '「最多」「不超過」「以下」是小於或等於，用 ≤。', '「超過」用 >，「不到」「未滿」用 <。這兩種不包含那個數本身。'],
  ['遊樂設施規定「身高未滿 120 公分不能搭」。能搭的人身高 x 公分，符合哪一個不等式？', '未滿 120 公分不能搭。剛好 120 公分不是未滿，可以搭，所以是 x ≥ 120。',
    'x ≥ 120', ['x > 120', '剛好 120 公分不算「未滿」，所以也可以搭。'], ['x < 120', '這是不能搭的身高。題目問的是能搭的身高。']])
K('解不等式：和解方程式很像', ['讓不等式成立的數都是它的解。找出解的範圍，叫做解不等式。', '兩邊同時加、減同一個數，或同時乘、除以同一個正數，不等號的方向不變。', '所以移項的做法和方程式一樣，移項要變號。'],
  ['解 3x − 2 ≤ 10，結果是哪一個？', '移項：3x ≤ 10 + 2，也就是 3x ≤ 12。兩邊同時除以 3，方向不變：x ≤ 4。',
    'x ≤ 4', ['x ≥ 4', '除以的 3 是正數，不等號的方向不用改。'], ['x ≤ 8/3', '把 −2 移到右邊要變號，是 10 + 2。']],
  { steps: ['2x + 3 > 11：把 3 移到右邊，2x > 11 − 3，也就是 2x > 8。', '兩邊同時除以 2。2 是正數，方向不變：x > 4。', '檢查：x = 5 時，2 × 5 + 3 = 13，比 11 大，成立。'] })
K('乘、除負數，方向要改', ['3 < 5。兩邊同時乘以 −1，變成 −3 和 −5。數線上 −3 在 −5 的右邊，所以 −3 > −5。', '兩邊同時乘以或除以同一個負數，不等號的方向要反過來。', '加、減一個數或移項，方向都不用改。'],
  ['解 −4x ≥ 8，結果是哪一個？', '兩邊同時除以 −4。8 ÷ (−4) = −2，而且除以負數，≥ 要改成 ≤：x ≤ −2。',
    'x ≤ −2', ['x ≥ −2', '除以的 −4 是負數，不等號的方向要反過來。'], ['x ≤ 2', '8 ÷ (−4) 是異號相除，結果是負數。']],
  { steps: ['−2x < 6：兩邊同時除以 −2。', '除以負數，< 要改成 >：x > −3。', '檢查：x = 0 時，−2 × 0 = 0，比 6 小，成立。0 也比 −3 大。'] })
K('數線上的解，生活題取整數', ['畫 x > 2：在 2 畫空心圓，表示不包含 2，再往右畫線。畫 x ≤ 2：在 2 畫實心圓，再往左畫線。', '生活題的答案常要是整數。解出 x ≤ 4.5，最多是 4。解出 x ≥ 4.5，至少是 5。'],
  ['解出 x > 6.2，x 是人數。最少是幾人？', '人數要是整數。比 6.2 大的整數裡，最小的是 7。6 比 6.2 小，不符合。',
    '7', ['6', '6 比 6.2 小，不符合 x > 6.2。'], ['6.2', '人數要是整數，不能是小數。']],
  { figure: { type: 'number_line', data: [{ at: 2, open: true, ray: 'right' }], alt: '數線。2 的位置是空心圓，從這裡向右畫射線。這是 x > 2 的畫法。' } })

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)
const nz = (lo, hi) => range(lo, hi).filter(v => v)
// Signed value in running text, signed operand, one term "ax" and "ax + b" with the usual shorthand.
const V = v => v < 0 ? `−${-v}` : String(v)
const N = v => v < 0 ? `(−${-v})` : String(v)
const t1 = (a, v = 'x') => a === 1 ? v : a === -1 ? `−${v}` : `${V(a)}${v}`
const sg = v => `${v < 0 ? '−' : '+'} ${Math.abs(v)}`
const lin = (a, b, v = 'x') => b === 0 ? t1(a, v) : `${t1(a, v)} ${sg(b)}`
const NEG = '寫整數。答案是負數時，前面寫 -。'
const EN = (...a) => ({ ...E(...a), neg: true })
// Inequality signs: reversed direction, with/without equality, reading, and the everyday wording.
const OPS = ['>', '<', '≥', '≤']
const FLIP = { '>': '<', '<': '>', '≥': '≤', '≤': '≥' }
const EQ = { '>': '≥', '<': '≤', '≥': '>', '≤': '<' }
const WORD = { '>': '大於', '<': '小於', '≥': '大於或等於', '≤': '小於或等於' }
const TELL = { '>': '超過', '<': '不到', '≥': '至少', '≤': '不超過' }
const isUp = op => op === '>' || op === '≥'
const isStrict = op => op === '>' || op === '<'
// How an inequality x op k is drawn on a number line (worded, for the questions that ask how to draw it).
const DRAW = (op, k) => `在 ${V(k)} 畫${isStrict(op) ? '空心' : '實心'}圓，往${isUp(op) ? '右' : '左'}畫線`

T('s1.d1', 1, 1, false, rng => {
  const op = rng.pick(OPS), a = rng.int(-6, 9), up = isUp(op), strict = isStrict(op), s = up ? 1 : -1
  const d1 = rng.int(1, 3), d2 = rng.int(2, 4), d3 = d2 + rng.int(1, 3), inside = rng.int(0, 1)
  // Strict sign: the boundary is a wrong option. Sign with equality: the right option is the boundary or a number past it.
  const nums = strict ? [a + s * d1, a, a - s * d2, a - s * d3] : [inside ? a + s * d1 : a, a - s, a - s * (1 + d2), a - s * (1 + d3)], o = nums.map(V)
  const MEAN = [`比 ${V(a)} 大，不包含 ${V(a)}`, `比 ${V(a)} 小，不包含 ${V(a)}`, `比 ${V(a)} 大，或剛好是 ${V(a)}`, `比 ${V(a)} 小，或剛好是 ${V(a)}`], mi = OPS.indexOf(op)
  return { params: { op, a, d1, d2, d3, inside }, ...item(`下面哪一個數符合 x ${op} ${V(a)}？`, [
    S('先看不等號的意思', `x ${op} ${V(a)} 的意思是：x ${MEAN[mi]}。`, C(MEAN, mi), '開口對著比較大的那一邊。符號下面多一條橫線，表示也可以相等。', `x ${op} ${V(a)} 是什麼意思？`),
    S('一個一個檢查', strict ? `${o[0]} 比 ${V(a)} ${up ? '大' : '小'}，符合。${V(a)} 和邊界相等，這個符號不包含相等，所以不符合。其他兩個數在另一邊。` : (inside ? `${o[0]} 比 ${V(a)} ${up ? '大' : '小'}，符合。` : `${V(a)} 剛好等於邊界，${op} 包含相等，所以符合。`) + `其他三個數都比 ${V(a)} ${up ? '小' : '大'}，不符合。`, C(o, 0))],
  R(0, '「≥」和「>」差在哪裡？', ['≥ 多了相等的情形', '≥ 表示的數比 > 表示的數大', '兩個符號的開口方向相反'], '兩個符號的開口方向相同，都是左邊比較大。≥ 下面多一條橫線，表示兩邊相等時也成立。'),
  ['先看不等號的開口對著哪一邊，再看有沒有包含相等。', '把每個數和邊界的數比大小。負數可以用數線想：越右邊越大。'],
  strict ? [E('boundary', '選到邊界的數', 1, '這個數剛好等於邊界。這個不等號不包含相等。', 0),
    E('wrong_side', '選到另一邊的數', 2, '這個數在邊界的另一邊。在數線上看它和邊界誰在右邊。', 1),
    E('far_side', '選到另一邊更遠的數', 3, '這個數在邊界的另一邊，而且離得更遠。在數線上，越右邊的數越大。', 1)]
    : [E('next', '選到差一點的數', 1, '這個數和邊界只差一，可是它在邊界的另一邊。', 1),
      E('wrong_side', '選到另一邊的數', 2, '這個數在邊界的另一邊。在數線上看它和邊界誰在右邊。', 1),
      E('far_side', '選到另一邊更遠的數', 3, '這個數在邊界的另一邊，而且離得更遠。在數線上，越右邊的數越大。', 1)]) }
})
// One everyday rule -> x op n. Each rule has its own realistic values.
const PHRASE = [
  rng => { const n = rng.pick([100, 110, 120, 130, 140]); return { n, op: '≥', key: '至少', p: `雲霄飛車規定：身高至少 ${n} 公分才能搭。能搭的人身高是 x 公分。`, why: `「至少 ${n}」是最少要有 ${n}，剛好 ${n} 也可以。` } },
  rng => { const n = rng.pick([450, 600, 750, 900, 1000]); return { n, op: '≤', key: '不超過', p: `電梯規定：載重不超過 ${n} 公斤。電梯可以啟動時，裡面的總重量是 x 公斤。`, why: `「不超過 ${n}」是不能比 ${n} 多，剛好 ${n} 可以。` } },
  rng => { const n = rng.pick([6, 12, 15, 18]); return { n, op: '<', key: '未滿', p: `電影分級規定：未滿 ${n} 歲不能看這部電影。不能看這部電影的人年齡是 x 歲。`, why: `「未滿 ${n}」是還沒有到 ${n}，剛好 ${n} 歲不算。` } },
  rng => { const n = rng.pick([7, 10, 20, 23, 30]); return { n, op: '>', key: '超過', p: `航空公司規定：行李超過 ${n} 公斤要加收費用。要加收費用的行李重量是 x 公斤。`, why: `「超過 ${n}」是比 ${n} 多，剛好 ${n} 不算。` } },
  rng => { const n = rng.pick([30, 40, 45, 60, 90]); return { n, op: '≤', key: '最多', p: `家裡約定：一天玩遊戲的時間最多 ${n} 分鐘。符合約定的遊戲時間是 x 分鐘。`, why: `「最多 ${n}」是不能比 ${n} 多，剛好 ${n} 可以。` } },
  rng => { const n = rng.pick([60, 70, 80, 85, 90]); return { n, op: '≥', key: '不低於', p: `老師說：小考成績不低於 ${n} 分的人，可以得到一張貼紙。得到貼紙的人成績是 x 分。`, why: `「不低於 ${n}」是不能比 ${n} 低，剛好 ${n} 可以。` } },
  rng => { const n = rng.pick([10, 12, 14, 15]); return { n, op: '<', key: '不到', p: `學校規定：氣溫不到 ${n} 度時，學生可以加穿便服外套。可以加穿便服外套時的氣溫是 x 度。`, why: `「不到 ${n}」是比 ${n} 低，剛好 ${n} 不算。` } },
  rng => { const n = rng.pick([490, 599, 800, 1000, 1200]); return { n, op: '≥', key: '買滿', p: `網路書店規定：一次買滿 ${n} 元就免運費。免運費的訂單金額是 x 元。`, why: `「買滿 ${n}」是金額到達 ${n} 就可以，剛好 ${n} 也算。` } }]
T('s1.d2.a', 1, 2, false, rng => {
  const i = rng.int(0, PHRASE.length - 1), t = PHRASE[i](rng), o = OPS.map(op => `x ${op} ${t.n}`), ai = OPS.indexOf(t.op)
  const msg = op => op === EQ[t.op] ? `方向對了。再想一想：「${t.key}」的時候，剛好相等算不算？` : op === FLIP[t.op] ? `方向反了。照「${t.key}」的意思，想一想 x 在那個數的哪一邊。` : `方向反了，相等算不算也要再想一次。先照「${t.key}」的意思想 x 在哪一邊。`
  return { params: { i, n: t.n }, ...item(t.p + 'x 符合哪一個不等式？', [
    S('想剛好相等的情形', t.why, C(['符合', '不符合'], isStrict(t.op) ? 1 : 0), `看「${t.key}」這個用語有沒有包含那個數本身。`, `x 剛好是 ${t.n} 的時候，符不符合這段話？`),
    S('寫成不等式', `${t.why}所以是 x ${t.op} ${t.n}。`, C(o, ai))],
  R(0, '為什麼要先想「剛好相等」的情形？', ['它決定符號下面要不要多一條橫線', '相等的情形最常發生', '相等時就不用寫不等式'], '大於和大於或等於，差別只在相等的情形。先確定剛好相等算不算，才知道要用哪一個符號。'),
  ['先找出題目裡表示大小的用語。', '想兩件事：x 在那個數的哪一邊？剛好相等算不算？'],
  OPS.filter(op => op !== t.op).map(op => E(op === EQ[t.op] ? 'equal_case' : op === FLIP[t.op] ? 'direction' : 'both', op === EQ[t.op] ? '相等的情形弄錯' : '方向相反', OPS.indexOf(op), msg(op), op === EQ[t.op] ? 0 : 1))) }
})
// One situation -> one linear inequality. msg explains the three wrong inequalities.
const STORY = [
  rng => { const p = rng.pick([12, 15, 18, 20, 25]), M = rng.pick([100, 150, 200, 250, 300])
    return { p: `一枝原子筆 ${p} 元，小安買 x 枝。他帶了 ${M} 元，錢要夠付。`, ask: 'x 枝原子筆一共幾元？', first: [`${p}x 元`, `x + ${p} 元`, `${M}x 元`], w1: `一枝 ${p} 元，x 枝是 ${p}x 元。`,
      o: [`${p}x ≤ ${M}`, `${p}x ≥ ${M}`, `${p}x < ${M}`, `x + ${p} ≤ ${M}`], why: `花的錢 ${p}x 元不能比帶的 ${M} 元多，剛好用完也可以：${p}x ≤ ${M}。`,
      msg: ['這個式子表示花的錢比帶的錢多，或一樣多。這樣錢可能不夠。', '剛好把錢用完也付得出來。這個式子少了相等的情形。', '每一枝的價錢要乘以枝數，不是加上枝數。'] } },
  rng => { const a = rng.pick([200, 250, 300, 400, 500, 600]), b = rng.pick([50, 60, 80, 100]), G = rng.pick([1200, 1500, 1800, 2000])
    return { p: `小美的存錢筒裡有 ${a} 元。她每週再存 ${b} 元，存了 x 週以後，想要至少有 ${G} 元。`, ask: 'x 週一共再存幾元？', first: [`${b}x 元`, `${a}x 元`, `x + ${b} 元`], w1: `每週 ${b} 元，x 週是 ${b}x 元。`,
      o: [`${a} + ${b}x ≥ ${G}`, `${a} + ${b}x > ${G}`, `${a} + ${b}x ≤ ${G}`, `${a + b}x ≥ ${G}`], why: `原來的 ${a} 元加上再存的 ${b}x 元，最少要有 ${G} 元，剛好 ${G} 元也可以。`,
      msg: ['「至少」包含剛好相等。這個式子少了相等的情形。', '這個式子表示錢不能比目標多。題目說的是最少要有這麼多。', '原來就有的錢只算一次，不會每週都增加。'] } },
  rng => { const w = rng.pick([15, 20, 25]), m = rng.pick([55, 60, 65, 70]), L = rng.pick([400, 450, 500, 600])
    return { p: `貨梯的載重不超過 ${L} 公斤。搬運員的體重是 ${m} 公斤，他帶 x 箱貨一起搭貨梯，每箱 ${w} 公斤。`, ask: 'x 箱貨一共幾公斤？', first: [`${w}x 公斤`, `${m}x 公斤`, `x + ${w} 公斤`], w1: `每箱 ${w} 公斤，x 箱是 ${w}x 公斤。`,
      o: [`${w}x + ${m} ≤ ${L}`, `${w}x + ${m} < ${L}`, `${w}x + ${m} ≥ ${L}`, `${w}x ≤ ${L}`], why: `貨 ${w}x 公斤加上搬運員 ${m} 公斤，不能比 ${L} 公斤多，剛好 ${L} 公斤可以。`,
      msg: ['「不超過」包含剛好相等。這個式子少了相等的情形。', '這個式子表示總重量比載重上限多，或一樣多。', '搬運員也在貨梯裡，他的體重也要算進去。'] } },
  rng => { const s = rng.pick([150, 155, 160, 165, 170, 175, 180]), G = s + rng.pick([60, 70, 75, 80, 85])
    return { p: `小安前兩次數學小考合起來是 ${s} 分，第三次考 x 分。老師說：三次的總分超過 ${G} 分，就可以少寫一次作業。小安想少寫一次作業。`, ask: '三次的總分是多少分？', first: [`${s} + x 分`, `${s}x 分`, `2x + ${s} 分`], w1: `前兩次合起來 ${s} 分，再加第三次的 x 分。`,
      o: [`${s} + x > ${G}`, `${s} + x ≥ ${G}`, `${s} + x < ${G}`, `${s}x > ${G}`], why: `總分 ${s} + x 要比 ${G} 多，剛好 ${G} 分不算超過。`,
      msg: ['「超過」不包含剛好相等。這個式子多了相等的情形。', '這個式子表示總分比標準低。題目說的是要比標準高。', '三次的分數是加起來，不是相乘。'] } },
  rng => { const w = rng.pick([3, 4, 5, 6]), P = rng.pick([30, 36, 40])
    return { p: `長方形菜園的寬是 ${w} 公尺，長是 x 公尺。學校規定菜園的周長必須小於 ${P} 公尺。`, ask: '菜園的周長是多少公尺？', first: [`2(x + ${w}) 公尺`, `x + ${w} 公尺`, `${w}x 公尺`], w1: `長方形的周長是長加寬的 2 倍：2(x + ${w})。`,
      o: [`2(x + ${w}) < ${P}`, `2(x + ${w}) ≤ ${P}`, `2(x + ${w}) > ${P}`, `x + ${w} < ${P}`], why: `周長 2(x + ${w}) 要比 ${P} 少，剛好 ${P} 公尺不算。`,
      msg: ['「不到」不包含剛好相等。這個式子多了相等的情形。', '這個式子表示周長比規定的長。題目說的是要比較短。', '周長是四個邊合起來。長和寬相加以後，還要乘以二。'] } }]
T('s1.d2.b', 1, 2, true, rng => {
  const i = rng.int(0, STORY.length - 1), t = STORY[i](rng)
  return { params: { i, p: t.p }, ...item(t.p + '哪一個不等式符合題意？', [
    S('先用 x 表示一個數量', t.w1, C(t.first, 0), undefined, t.ask),
    S('照用語選不等號，寫成不等式', t.why, C(t.o, 0))],
  R(1, '列不等式時，怎麼決定用哪一個不等號？', ['看用語：哪邊大、相等算不算', '未知數寫在左邊時，用開口向右的符號', '看題目裡的數，數比較大就用大於'], '不等號由題目的用語決定。先看哪一邊比較大，再看剛好相等的時候算不算。'),
  ['先看 x 代表什麼，再把要比較的數量用 x 寫出來。', '找出表示大小的用語，想剛好相等的時候算不算。'],
  [1, 2, 3].map(j => E('wrong_' + j, '式子和題意不符', j, t.msg[j - 1], j === 3 ? 0 : 1))) }
})
T('s1.d2.c', 1, 2, false, rng => {
  const op = rng.pick(OPS), a = rng.int(2, 5), b = rng.int(1, 9), xb = rng.int(5, 9), c = a * xb + b, up = isUp(op), strict = isStrict(op), s = up ? 1 : -1
  // xb makes both sides equal. Strict: xb is a wrong option. With equality: xb may be the right option.
  const good = strict ? xb + s * rng.int(1, 2) : rng.pick([xb, xb + 2 * s]), nums = strict ? [good, xb, xb - s, xb - 3 * s] : [good, xb - s, xb - 2 * s, xb - 4 * s]
  const L = v => a * v + b, L1 = L(nums[1]), L0 = L(good), side = up ? '小' : '大'
  return { params: { op, a, b, xb, good }, ...item(`下面哪一個 x 的值，讓 ${a}x + ${b} ${op} ${c} 成立？`, [
    S(`先試 x = ${nums[1]}，算左邊`, `${a} × ${nums[1]} + ${b} = ${L1}。` + (strict ? `左邊和右邊相等，不是${WORD[op]}，所以不成立。` : `${L1} 比 ${c} ${side}，所以不成立。`), I(L1), '先算乘法，再算加法。', `x = ${nums[1]} 時，左邊 ${a}x + ${b} 是多少？`),
    S(`再試 x = ${good}，算左邊`, `${a} × ${good} + ${b} = ${L0}。`, I(L0), '先算乘法，再算加法。', `x = ${good} 時，左邊 ${a}x + ${b} 是多少？`),
    S('選出讓不等式成立的值', good === xb ? `x = ${good} 時，左邊和右邊相等。${op} 包含相等，所以成立。` : `x = ${good} 時，左邊 ${L0} 比 ${c} ${up ? '大' : '小'}，所以成立。`, C(nums.map(String), 0))],
  R(2, '怎麼判斷一個數是不是不等式的解？', ['代進去，看大小關係成不成立', '代進去，看左邊和右邊相不相等', '看這個數有沒有比右邊的數大'], '把數代進未知數，算出左邊，再和右邊比大小。大小關係和不等號說的一樣，這個數就是解。'),
  ['把每個值代進左邊，先乘再加。', '把算出來的數和右邊比大小，再對照不等號。'],
  strict ? [E('equal', '代進去兩邊相等', 1, '這個值代進去，左邊和右邊剛好相等。這個不等號不包含相等。', 0),
    E('wrong_side', '大小關係相反', 2, `這個值代進去，左邊比右邊${side}，和不等號說的相反。`, 1),
    E('far_side', '大小關係相反', 3, `這個值代進去，左邊比右邊${side}很多，和不等號說的相反。`, 1)]
    : [E('next', '差一點', 1, `這個值代進去，左邊比右邊${side}一點，不成立。`, 0),
      E('wrong_side', '大小關係相反', 2, `這個值代進去，左邊比右邊${side}，和不等號說的相反。`, 1),
      E('far_side', '大小關係相反', 3, `這個值代進去，左邊比右邊${side}很多，和不等號說的相反。`, 1)]) }
})
T('s1.d3.a', 1, 3, false, rng => {
  const op = rng.pick(OPS), up = isUp(op), strict = isStrict(op), half = rng.int(0, 1), n = rng.int(-8, 8)
  // Boundary n or n + 0.5, written from integers so no float text appears.
  const bt = half ? (n >= 0 ? `${n}.5` : n === -1 ? '−0.5' : `−${-n - 1}.5`) : V(n)
  const ans = up ? (half || strict ? n + 1 : n) : (half ? n : strict ? n - 1 : n)
  const where = '這個整數在邊界的另一邊，不符合不等式。在數線上看它和邊界誰在右邊。', far = '這個整數符合，可是還有更靠近邊界的整數也符合。'
  return { params: { op, half, n }, ...item(`x 是整數，而且 x ${op} ${bt}。x ${up ? '最小' : '最大'}是多少？${NEG}`, [
    S('想 x 在邊界的哪一邊', `x ${op} ${bt}：x 在 ${bt} 的${up ? '右' : '左'}邊${half ? '' : strict ? `，不包含 ${bt}` : `，也可以是 ${bt}`}。`, C(['右邊，比它大的那一邊', '左邊，比它小的那一邊'], up ? 0 : 1), '開口對著比較大的那一邊。', `在數線上，x 在 ${bt} 的哪一邊？`),
    S('找最靠近邊界的整數', half ? `${bt} 不是整數。在它${up ? '右' : '左'}邊的整數裡，最靠近的是 ${V(ans)}。` : strict ? `${bt} 不算在內。往${up ? '右' : '左'}數一個整數，是 ${V(ans)}。` : `${bt} 是整數，而且這個符號包含相等，所以就是 ${bt}。`, I(ans))],
  half ? R(1, '把這一題的符號加上或拿掉等號，答案會不會變？', ['不會變', '會，要再加一', '會，要再減一'], '邊界不是整數，x 不可能剛好等於它。所以有沒有包含相等，符合的整數都一樣。')
    : R(1, '把這一題的符號加上或拿掉等號，答案會不會變？', ['會變，邊界的整數算不算不同', '不會變，不等號的方向沒有改變', '不會變，x 是整數就沒有差別'], '邊界是整數。包含相等時，邊界本身符合；不包含相等時，邊界不符合，要往旁邊數一個。'),
  ['先在數線上找到邊界，再看 x 在它的哪一邊。', '從邊界往那一邊找第一個整數。邊界本身算不算，要看符號有沒有包含相等。'],
  half ? [EN('other_side', '取到另一邊的整數', up ? n : n + 1, where, 0), EN('far', '不是最靠近的', up ? n + 2 : n - 1, far, 1)]
    : strict ? [EN('boundary', '寫成邊界的數', n, '邊界的數本身不符合。這個不等號不包含相等。', 1), EN('far', '不是最靠近的', up ? n + 2 : n - 2, far, 1), EN('other_side', '取到另一邊的整數', up ? n - 1 : n + 1, where, 0)]
      : [EN('skip_boundary', '跳過邊界', up ? n + 1 : n - 1, '邊界的數本身也符合。這個不等號包含相等。', 1), EN('other_side', '取到另一邊的整數', up ? n - 1 : n + 1, where, 0)]) }
})
// An inequality -> the situation it describes. Each situation has its own values; w3 swaps the two roles.
const SCENE = [
  rng => { const p = rng.pick([15, 20, 25, 30]), b = rng.pick([35, 40, 45, 60]), M = rng.pick([150, 200, 250, 300])
    return { a: p, b, c: M, say: (p, b, w) => `一枝筆 ${p} 元，買 x 枝，再買一本 ${b} 元的筆記本，一共花的錢${w} ${M} 元。`, each: '一枝筆的價錢', once: '筆記本的價錢' } },
  rng => { const w = rng.pick([12, 15, 18, 20]), c = rng.pick([8, 10, 14, 16]), L = rng.pick([100, 120, 150, 180])
    return { a: w, b: c, c: L, say: (w, c, t) => `每箱水果重 ${w} 公斤，把 x 箱放在重 ${c} 公斤的推車上，總重量${t} ${L} 公斤。`, each: '每箱水果的重量', once: '推車的重量' } },
  rng => { const m = rng.pick([3, 4, 5, 6]), r = rng.pick([10, 15, 20]), G = rng.pick([45, 50, 60, 90])
    return { a: m, b: r, c: G, say: (m, r, t) => `每一題寫 ${m} 分鐘，寫 x 題，再花 ${r} 分鐘檢查，總時間${t} ${G} 分鐘。`, each: '每一題的時間', once: '檢查的時間' } }]
T('s1.d3.b', 1, 3, true, rng => {
  const i = rng.int(0, SCENE.length - 1), t = SCENE[i](rng), op = rng.pick(OPS)
  const o = [t.say(t.a, t.b, TELL[op]), t.say(t.a, t.b, TELL[EQ[op]]), t.say(t.a, t.b, TELL[FLIP[op]]), t.say(t.b, t.a, TELL[op])], words = OPS.map(v => TELL[v])
  return { params: { i, op, a: t.a, b: t.b, c: t.c }, ...item(`哪一段話可以列成不等式 ${t.a}x + ${t.b} ${op} ${t.c}？`, [
    S('先看不等號對應的用語', `${op} 是${WORD[op]}，生活用語是「${TELL[op]}」。`, C(words, OPS.indexOf(op)), '想兩件事：左邊比較大還是比較小？相等算不算？', `「${op}」對應哪一個生活用語？`),
    S('再看哪一個數乘以 x', `乘以 x 的 ${t.a} 是${t.each}，單獨加上去的 ${t.b} 是${t.once}。`, C(o, 0))],
  R(1, '不等式裡和 x 相乘的數，代表什麼？', ['每一份的量', '只出現一次的固定數量', '全部合起來的總量'], '同樣的東西有 x 份，每一份的量乘以 x 就是這些東西的總量。只出現一次的數量直接加上去。'),
  ['先把不等號讀出來，換成生活用語。', '再看每段話裡，哪個數量有 x 份，哪個數量只有一份。'],
  [E('equal_case', '相等的情形弄錯', 1, '這段話的用語和不等號差在相等的情形。想一想剛好相等算不算。', 0),
    E('direction', '方向相反', 2, '這段話說的大小方向，和不等號相反。', 0),
    E('roles', '兩個數放反', 3, '這段話裡，有 x 份的數量和只有一份的數量放反了。', 1)]) }
})

const m1 = ['−2', '0', '3.5', '−3', '−2.5', '−5']
B('s1.b1', 1, 1, false, item('下面哪些數符合 x ≥ −2？選出全部。', [
  S('先看邊界的數', '≥ 包含相等。−2 等於 −2，所以 −2 符合。', C(['符合', '不符合'], 0), undefined, '−2 符不符合 x ≥ −2？'),
  S('再看其他的數', '0 和 3.5 在 −2 的右邊，符合。−3、−2.5、−5 在 −2 的左邊，不符合。', M(m1, [0, 1, 2]))],
R(1, '−2.5 符不符合 x ≥ −2？', ['不符合，它在 −2 的左邊', '符合，2.5 比 2 大', '不符合，它不是整數'], '負數的絕對值越大，數越小。−2.5 在 −2 的左邊，比 −2 小，所以不符合。'),
['在數線上找到邊界的數。', '在邊界右邊的數比較大。邊界本身算不算，要看符號有沒有包含相等。'],
[E('no_boundary', '漏掉邊界', [1, 2, 4], '邊界的數本身也符合。另外，有一個選到的負數其實在邊界的左邊。', 0),
  E('abs', '用絕對值比大小', [1, 2, 3], '邊界的數本身也符合。另外，有一個選到的負數比邊界小。', 1),
  E('one_left', '選到邊界左邊的數', [0, 1, 4], '有一個選到的負數在邊界的左邊。還有一個比邊界大的數沒有選到。', 1)]))
const m2 = ['x ≤ 7', 'x < 7', 'x ≥ 7', 'x > 7']
B('s1.b2', 1, 2, false, item('「x 不大於 7」寫成不等式，是哪一個？', [
  S('先想「不大於」包含哪些情形', '不大於 7，就是沒有比 7 大：可以比 7 小，也可以剛好是 7。', C(['比 7 小，或等於 7', '比 7 小，不可以等於 7', '比 7 大，或等於 7'], 0), undefined, '「不大於 7」包含哪些情形？'),
  S('寫成不等式', '小於或等於 7，寫成 x ≤ 7。', C(m2, 0))],
R(0, '7 本身符不符合「不大於 7」？', ['符合，7 沒有比 7 大', '不符合，「不大於」就是小於', '不符合，7 和 7 一樣大'], '「不大於」只排除比 7 大的數。7 沒有比 7 大，所以 7 也符合。'),
['「不大於」是「大於」的相反。', '想一想：剛好相等的時候，算不算「大於」？'],
[E('equal_case', '少了相等', 1, '方向對了。剛好相等的時候沒有「大於」，所以相等也符合。', 0),
  E('direction', '方向相反', 2, '這個式子表示 x 比較大，或兩邊相等。題目說的是 x 沒有比較大。', 1),
  E('ignore_not', '沒有看到「不」', 3, '這個式子是「大於」。題目說的是「不大於」。', 0)]))
const m3 = ['x ≤ 2', 'x < 2', 'x > 2', 'x ≥ 2']
B('s1.b3', 1, 2, true, item('停車場規定：車子的高度超過 2 公尺不能進入。能進入的車子高度是 x 公尺。x 符合哪一個不等式？', [
  S('先寫出不能進入的高度', '超過 2 公尺不能進入，所以不能進入的是 x > 2。', C(['x > 2', 'x ≥ 2', 'x < 2'], 0), undefined, '不能進入的車子高度，符合哪一個不等式？'),
  S('其餘的高度都能進入', '沒有超過 2 公尺的都能進入，剛好 2 公尺也可以：x ≤ 2。', C(m3, 0))],
R(1, '剛好 2 公尺高的車子，能不能進入？', ['能，2 公尺沒有超過 2 公尺', '不能，規定裡寫到的高度就是不行', '不能，車子要比 2 公尺矮才安全'], '規定只擋「超過 2 公尺」的車。剛好 2 公尺沒有超過，所以能進入。'),
['規定說的是不能進入的車。題目問的是能進入的車。', '想一想：剛好和規定的高度一樣高，算不算超過？'],
[E('equal_case', '少了相等', 1, '方向對了。剛好和規定一樣高的車沒有超過，也能進入。', 1),
  E('blocked', '寫成不能進入的', 2, '這是不能進入的高度。題目問的是能進入的高度。', 0),
  E('both', '方向和相等都不對', 3, '這個式子表示車子比規定高，或一樣高。能進入的車要比較矮，或一樣高。', 1)]))
B('s1.b4', 1, 3, false, item('x 是正整數，而且 3x < 16。符合的 x 一共有幾個？寫整數。', [
  S('從 x = 1 開始試，試到 x = 5', 'x = 1、2、3、4、5 時，3x 是 3、6、9、12、15，都比 16 小。', I(15), undefined, 'x = 5 時，3x 是多少？'),
  S('再試 x = 6', '3 × 6 = 18，比 16 大，不成立。更大的 x 也不成立。', I(18), undefined, 'x = 6 時，3x 是多少？'),
  S('數一數', '符合的 x 是 1、2、3、4、5，一共 5 個。', I(5))],
R(2, 'x = 0 為什麼不算？', ['題目說 x 是正整數', '0 代進去不成立', '0 不是整數'], '0 代進去是 0，比 16 小，不等式成立。可是題目限定 x 是正整數，0 不是正數，所以不算。'),
['從最小的正整數開始，一個一個代進去。', '找到第一個不成立的數就可以停。再數前面有幾個。'],
[E('one_more', '多算一個', 6, '多算了一個。把最大的那個數代進去檢查。也要注意零不是正整數。', 1),
  E('one_less', '少算一個', 4, '少算了一個。把下一個數代進去，看看是不是還成立。', 0),
  E('right_side', '寫成右邊的數', 16, '這是不等式右邊的數。題目問的是符合的 x 有幾個。', 2)]))

T('s2.d1', 2, 1, false, rng => {
  const kind = rng.int(0, 2), op = rng.pick(OPS), k = rng.int(-5, 9), b = rng.int(2, 9), a = rng.int(2, 6)
  // kind 0: x + b op c. kind 1: x − b op c. kind 2: ax op c with a positive.
  const [lhs, c, how, calc, acts] = kind === 0 ? [`x + ${b}`, k + b, `兩邊同時減 ${b}`, `${V(k + b)} − ${b}`, [`同時減 ${b}`, `同時加 ${b}`, `同時除以 ${b}`]]
    : kind === 1 ? [`x − ${b}`, k - b, `兩邊同時加 ${b}`, `${V(k - b)} + ${b}`, [`同時加 ${b}`, `同時減 ${b}`, `同時乘以 ${b}`]]
      : [`${a}x`, a * k, `兩邊同時除以 ${a}`, `${N(a * k)} ÷ ${a}`, [`同時除以 ${a}`, `同時乘以 ${a}`, `同時減 ${a}`]]
  return { params: { kind, op, k, a, b }, ...item(`解不等式 ${lhs} ${op} ${V(c)}。答案寫成「x ${op} □」，□ 是多少？${NEG}`, [
    S('決定兩邊要做什麼', `${how}，左邊就只剩 x。`, C(acts, 0), '做和左邊相反的運算，才能把那個數消掉。', '要讓左邊只剩 x，兩邊要同時做什麼？'),
    S('算出右邊', `${calc} = ${V(k)}。${kind === 2 ? '除以正數' : '加、減同一個數'}，不等號的方向不變：x ${op} ${V(k)}。`, I(k))],
  kind === 2 ? R(1, '這一題的不等號方向為什麼不用改？', ['除以的數是正數', '右邊的數比係數大', '只做了一次運算'], '兩邊同時乘以或除以正數，大小順序不變。除以負數的時候，方向才要反過來。')
    : R(1, '這一題的不等號方向為什麼不用改？', ['兩邊加、減同一個數，大小順序不變', '加上去的數是正數', '只做了一次運算'], '兩邊同時加或減同一個數，就像兩個點在數線上一起移動，誰在右邊不會變。'),
  ['左邊除了 x 還有一個數。想辦法把它消掉。', '兩邊要做同樣的運算。這一題的不等號方向不用改。'],
  kind === 0 ? [EN('reversed', '運算做反', c + b, '運算做反了。左邊是加，兩邊要同時減。', 0), EN('given', '寫成原來的數', c, '這是原來右邊的數。兩邊還要做同樣的運算。', 1)]
    : kind === 1 ? [EN('reversed', '運算做反', c - b, '運算做反了。左邊是減，兩邊要同時加。', 0), EN('given', '寫成原來的數', c, '這是原來右邊的數。兩邊還要做同樣的運算。', 1)]
      : [EN('reversed', '運算做反', c * a, '運算做反了。左邊是乘，兩邊要同時除。', 0), EN('minus', '用減的', c - a, '左邊的數和 x 是相乘。要用除的，不是用減的。', 0), EN('given', '寫成原來的數', c, '這是原來右邊的數。兩邊還要做同樣的運算。', 1)]) }
})
T('s2.d2.a', 2, 2, false, rng => {
  const op = rng.pick(OPS), a = rng.int(2, 6), m = rng.pick(nz(-4, 4)), b = a * m, k = rng.int(-4, 8), c = a * k + b
  const o = [`x ${op} ${V(k)}`, `x ${FLIP[op]} ${V(k)}`, `x ${op} ${V(k + 2 * m)}`, `x ${EQ[op]} ${V(k)}`]
  return { params: { op, a, m, k }, ...item(`解不等式 ${lin(a, b)} ${op} ${V(c)}。結果是哪一個？`, [
    S('移項', `把 ${sg(b)} 移到右邊要變號：${a}x ${op} ${V(c)} ${b > 0 ? '−' : '+'} ${Math.abs(b)}，也就是 ${a}x ${op} ${V(c - b)}。`, I(c - b), '移項要變號：加變減，減變加。', `移項以後，${a}x 的右邊是多少？`),
    S('兩邊同時除以係數', `${N(c - b)} ÷ ${a} = ${V(k)}。除以正數，方向不變：x ${op} ${V(k)}。`, C(o, 0))],
  R(0, '移項為什麼要變號？', ['就是兩邊同時加或減同一個數', '不等式的移項規定和方程式相反', '移到右邊的數會變成負數'], `把 ${sg(b)} 移到右邊，其實是兩邊同時${b > 0 ? '減' : '加'} ${Math.abs(b)}。左邊消掉了，右邊就多了相反的運算。`),
  ['先把不含 x 的數移到右邊。', '再把兩邊同時除以 x 的係數。注意係數是正數還是負數。'],
  [E('flipped', '多改了方向', 1, '除以的是正數，不等號的方向不用改。', 1),
    E('no_sign_change', '移項沒有變號', 2, '移項的時候沒有變號。', 0),
    E('equal_case', '等號加上或拿掉', 3, '原來的符號有沒有包含相等，解出來也要一樣。', 1)]) }
})
// Everyday problems whose answer must be a whole number. R is never a multiple of per, so rounding is always needed.
const APPS = [
  rng => { const p = rng.pick([12, 15, 18, 35, 45]), M = rng.pick([100, 150, 200, 300, 500].filter(v => v % p))
    return { p: `一枝自動鉛筆 ${p} 元。小安帶了 ${M} 元，最多可以買幾枝？`, per: p, B: M, m: 0, up: false, unit: '枝',
      o: [`${p}x ≤ ${M}`, `${p}x ≥ ${M}`, `x + ${p} ≤ ${M}`], w1: `設買 x 枝。x 枝要 ${p}x 元，不能比帶的 ${M} 元多：${p}x ≤ ${M}。` } },
  rng => { const a = rng.pick([150, 200, 250, 350]), b = rng.pick([60, 70, 80, 90, 120]), G = rng.pick([1000, 1280, 1500, 1990].filter(v => (v - a) % b))
    return { p: `小美有 ${a} 元。她每週存 ${b} 元，想買一副 ${G} 元的耳機。至少要再存幾週，錢才夠？`, per: b, B: G, m: a, up: true, unit: '週',
      o: [`${a} + ${b}x ≥ ${G}`, `${a} + ${b}x ≤ ${G}`, `${a + b}x ≥ ${G}`], w1: `設再存 x 週。原來的 ${a} 元加上 ${b}x 元，至少要 ${G} 元：${a} + ${b}x ≥ ${G}。` } },
  rng => { const w = rng.pick([18, 24, 32]), m = rng.pick([58, 64, 72]), L = rng.pick([400, 500, 600].filter(v => (v - m) % w))
    return { p: `貨梯的載重上限是 ${L} 公斤，剛好 ${L} 公斤也可以。搬運員的體重是 ${m} 公斤，每箱貨重 ${w} 公斤。他和貨一起搭貨梯，一次最多可以帶幾箱？`, per: w, B: L, m, up: false, unit: '箱',
      o: [`${m} + ${w}x ≤ ${L}`, `${m} + ${w}x ≥ ${L}`, `${m + w}x ≤ ${L}`], w1: `設帶 x 箱。搬運員 ${m} 公斤加上貨 ${w}x 公斤，不能超過 ${L} 公斤：${m} + ${w}x ≤ ${L}。` } },
  rng => { const s = rng.pick([4, 6, 8]), N0 = s * rng.int(4, 7) + rng.int(1, s - 1)
    return { p: `七年級有 ${N0} 人要坐船遊湖，每艘船最多坐 ${s} 人。至少要租幾艘船，全部的人才坐得下？`, per: s, B: N0, m: 0, up: true, unit: '艘',
      o: [`${s}x ≥ ${N0}`, `${s}x ≤ ${N0}`, `x + ${s} ≥ ${N0}`], w1: `設租 x 艘。x 艘船最多坐 ${s}x 人，座位至少要有 ${N0} 個：${s}x ≥ ${N0}。` } }]
T('s2.d2.b', 2, 2, true, rng => {
  const i = rng.int(0, APPS.length - 1), t = APPS[i](rng), R0 = t.B - t.m, q = Math.floor(R0 / t.per), ans = t.up ? q + 1 : q, op = t.up ? '≥' : '≤'
  return { params: { i, per: t.per, B: t.B, m: t.m }, ...item(t.p + '寫整數，不用寫單位。', [
    S('列出不等式', t.w1, C(t.o, 0), undefined, '哪一個不等式符合題意？'),
    S('找出 x 的範圍', (t.m ? `移項：${t.per}x ${op} ${t.B} − ${t.m}，也就是 ${t.per}x ${op} ${R0}。` : '') + `${t.per} × ${q} = ${t.per * q}，${t.per} × ${q + 1} = ${t.per * (q + 1)}。${R0} 在這兩個數中間，所以 x 的邊界在 ${q} 和 ${q + 1} 中間。`, I(q), '用乘法試：找出乘起來最接近、又沒有超過的整數。', `${t.per} 乘以哪一個整數，最接近 ${R0} 而且不超過 ${R0}？`),
    S('依情境取整數', t.up ? `x 要是整數，而且 ${t.per}x 至少要 ${R0}。x = ${q} 還不夠，所以至少是 ${q + 1}。` : `x 要是整數，而且 ${t.per}x 不能超過 ${R0}。x = ${q + 1} 會超過，所以最多是 ${q}。`, I(ans, t.unit))],
  R(2, '最後一步為什麼不用四捨五入？', ['要看情境夠不夠用', '四捨五入只能用在小數的乘法', '不等式的答案要無條件捨去'], '「最多」的題目，多取一個就會超過；「至少」的題目，少取一個就不夠。所以要照情境決定往哪一邊取整數。'),
  ['先設 x，照題目的用語列出不等式。', '解出範圍以後，想一想 x 只能是整數時，要往哪一邊取。'],
  [t.up ? E('short', '少取一個', q, '這個數量還不夠。把它代回不等式檢查。', 2) : E('over', '多取一個', q + 1, '這個數量會超過上限。把它代回不等式檢查。', 2),
    t.m ? E('no_fixed', '沒有算原有的量', t.up ? Math.ceil(t.B / t.per) : Math.floor(t.B / t.per), '題目裡原來就有的那個數量也要算進去。先移項，再除。', 1) : null,
    t.up ? E('extra', '多取了', q + 2, '這個數量夠，可是還可以更少。', 2) : E('fewer', '少取了', q - 1, '這個數量可以，可是還可以更多。', 2),
    E('not_divided', '沒有除以係數', R0, t.m ? '這是移項以後右邊的數。還要除以 x 的係數。' : '這是題目給的總數。還要除以每一份的量。', 1)]) }
})
T('s2.d2.c', 2, 2, false, rng => {
  const op = rng.pick(OPS), a = rng.int(2, 6), k = rng.pick(nz(-6, 6)), c = -a * k
  const o = [`x ${FLIP[op]} ${V(k)}`, `x ${op} ${V(k)}`, `x ${FLIP[op]} ${V(-k)}`, `x ${op} ${V(-k)}`]
  return { params: { op, a, k }, ...item(`解不等式 −${a}x ${op} ${V(c)}。結果是哪一個？`, [
    S('兩邊同時除以 x 的係數', `x 的係數是 −${a}。${N(c)} ÷ (−${a}) = ${V(k)}。`, I(k), '同號相除得正，異號相除得負。', `右邊的 ${V(c)} 除以 −${a} 是多少？`),
    S('決定不等號的方向', `除以負數，${op} 要改成 ${FLIP[op]}：x ${FLIP[op]} ${V(k)}。`, C(o, 0))],
  R(1, '這一題的不等號為什麼要改方向？', ['兩邊同時除以負數', '右邊的數是負數', 'x 移到了另一邊'], '兩邊同時乘以或除以負數，大小順序會反過來。要不要改方向，看的是除以的那個數，不是右邊的數。'),
  ['兩邊同時除以 x 的係數。注意係數的正負號。', '除以負數的時候，不等號的方向要反過來。'],
  [E('no_flip', '沒有改方向', 1, '除以負數的時候，不等號的方向要反過來。', 1),
    E('sign', '正負號算錯', 2, '方向改對了。右邊相除的正負號要再算一次。', 0),
    E('both', '方向和正負號都錯', 3, '右邊相除的正負號不對，不等號的方向也沒有改。', 0)]) }
})
T('s2.d2.d', 2, 2, false, rng => {
  const dir = rng.int(0, 1), op = rng.pick(OPS), k = rng.pick(nz(-6, 6)), all = [op, EQ[op], FLIP[op], FLIP[EQ[op]]], up = isUp(op), strict = isStrict(op)
  const figure = { type: 'number_line', data: [{ at: k, open: strict, ray: up ? 'right' : 'left' }], alt: `一條數線。${V(k)} 的位置是${strict ? '空心圓' : '實心圓'}，從這裡向${up ? '右' : '左'}畫一條射線。` }
  if (dir === 0) return { params: { dir, op, k }, ...item(`要在數線上畫出 x ${op} ${V(k)} 的解。哪一種畫法是對的？`, [
    S('決定圓圈', strict ? `${op} 不包含 ${V(k)}，所以在 ${V(k)} 畫空心圓。` : `${op} 包含 ${V(k)}，所以在 ${V(k)} 畫實心圓。`, C(['空心圓', '實心圓'], strict ? 0 : 1), '想一想：邊界的那個數本身是不是解？', `${V(k)} 這一點要畫哪一種圓？`),
    S('決定方向', `x 比 ${V(k)} ${up ? '大' : '小'}，在數線上是 ${V(k)} 的${up ? '右' : '左'}邊：${DRAW(op, k)}。`, C(all.map(v => DRAW(v, k)), 0))],
  R(0, '空心圓和實心圓差在哪裡？', ['邊界的數算不算解', '線要往左還是往右畫', '邊界的數是正數還是負數'], '實心圓表示邊界的數也是解，對應 ≥ 和 ≤。空心圓表示邊界的數不是解，對應 > 和 <。'),
  ['先看符號有沒有包含相等，決定圓圈。', '再看 x 比邊界大還是小。數線上越右邊的數越大。'],
  [E('circle', '圓圈畫錯', 1, '方向對了。再想一想邊界的數算不算解，圓圈要畫哪一種。', 0),
    E('direction', '方向畫反', 2, '圓圈對了。方向反了：比邊界大的數在右邊，比邊界小的數在左邊。', 1),
    E('both', '圓圈和方向都錯', 3, '圓圈和方向都要再想一次。先看符號有沒有包含相等。', 0)]) }
  return { params: { dir, op, k }, ...item('圖上的數線畫出了一個不等式的解。這個圖表示哪一個不等式？', [
    S('看圓圈', strict ? `圖上在 ${V(k)} 的位置是空心圓，表示不包含 ${V(k)}。` : `圖上在 ${V(k)} 的位置是實心圓，表示包含 ${V(k)}。`, C(['不包含邊界的數', '包含邊界的數'], strict ? 0 : 1), '實心圓是把那一點塗滿，表示那個數也算。', '這個圓圈表示包不包含邊界的數？'),
    S('看方向', `射線往${up ? '右' : '左'}畫，表示 x 比 ${V(k)} ${up ? '大' : '小'}。合起來是 x ${op} ${V(k)}。`, C(all.map(v => `x ${v} ${V(k)}`), 0))],
  R(1, '線往右畫，表示什麼？', ['解比邊界的數大', '解是正數', '不等號的開口向右'], '數線上越右邊的數越大。線往右畫，表示比邊界大的數都是解。邊界是負數時，解裡面也會有負數。'),
  ['先看圓圈是空心還是實心。', '再看線往哪一邊畫。數線上越右邊的數越大。'],
  [E('circle', '圓圈看錯', 1, '方向對了。空心圓和實心圓的意思要再想一次。', 0),
    E('direction', '方向看反', 2, '相等的情形對了。方向反了：往右畫是比較大，往左畫是比較小。', 1),
    E('both', '圓圈和方向都錯', 3, '圓圈和方向都要再想一次。先看圓圈是空心還是實心。', 0)], figure) }
})
T('s2.d3.a', 2, 3, false, rng => {
  // ax + b op dx + e with a < d. Right lines: 甲 moves terms, 乙 combines (−g)x op R, 丙 divides and reverses the sign.
  // kind 0-2: that line is the first wrong one and later lines follow it. kind 3: no mistake.
  const kind = rng.int(0, 3), op = rng.pick(OPS), a = rng.int(1, 2), g = rng.int(2, 3), d = a + g, k = (a + d) * rng.pick([-1, 1]), R0 = -g * k, b = g * rng.int(1, 2), e = R0 + b
  const l1 = kind === 0 ? `${t1(a)} − ${d}x ${op} ${V(e)} + ${b}` : `${t1(a)} − ${d}x ${op} ${V(e)} − ${b}`
  const l2 = kind === 0 ? `−${g}x ${op} ${V(e + b)}` : kind === 1 ? `${a + d}x ${op} ${V(R0)}` : `−${g}x ${op} ${V(R0)}`
  const l3 = kind === 0 ? `x ${FLIP[op]} ${V((e + b) / -g)}` : kind === 1 ? `x ${op} ${V(R0 / (a + d))}` : kind === 2 ? `x ${op} ${V(k)}` : `x ${FLIP[op]} ${V(k)}`
  const o = ['甲', '乙', '丙', '三行都對']
  const last = ['甲把數移到右邊的時候沒有變號。後面兩行照著甲算，所以最先出錯的是甲。', `乙把 x 的係數算成相加。${a} − ${d} 應該是 −${g}。最先出錯的是乙。`, '甲和乙都對。丙除以負數，卻沒有把不等號的方向反過來。', '移項有變號，係數有算對，除以負數也改了方向。三行都對。'][kind]
  return { params: { kind, op, a, g, k, b }, ...item(`小安解不等式 ${lin(a, b)} ${op} ${lin(d, e)}，寫了三行。甲：${l1}。乙：${l2}。丙：${l3}。如果有一行出錯，它後面的幾行都是照著前一行繼續算的。最先出錯的是哪一行？`, [
    S('檢查移項', `${d}x 移到左邊變成 −${d}x，${sg(b)} 移到右邊變成 − ${b}。右邊是 ${V(e)} − ${b} = ${V(R0)}。`, I(R0), '移項要變號。', `正確移項以後，右邊 ${V(e)} − ${b} 是多少？`),
    S('檢查合併', `${a} − ${d} = −${g}，所以左邊是 −${g}x。`, I(-g), '把兩個 x 項的係數相減。', `左邊 ${t1(a)} − ${d}x 合併以後，x 的係數是多少？`),
    S('檢查最後的除法', `兩邊同時除以 −${g}。除以負數，不等號的方向要改。正確的結果是 x ${FLIP[op]} ${V(k)}。`, C(['要改', '不用改'], 0), '看除以的數是正數還是負數。', `兩邊同時除以 −${g}，不等號的方向要不要改？`),
    S('找出最先出錯的一行', last, C(o, kind))],
  R(2, '除以負數時，不等號的方向為什麼要改？', ['乘、除負數會讓大小順序反過來', '負數比 0 小，所以要換邊', '移項的時候符號變了'], '例如 2 < 3，兩邊同時乘以 −1 變成 −2 和 −3，這時 −2 比較大。乘、除負數會讓大小順序反過來，所以不等號要改方向。'),
  ['自己把這個不等式解一次，一行一行和小安的對照。', '檢查三件事：移項有沒有變號、x 的係數有沒有合併對、除以負數有沒有改方向。'],
  [0, 1, 2, 3].filter(j => j !== kind).map(j => E('line_' + j, j === 3 ? '沒有找到錯' : '選到沒有錯的一行', j, ['甲的移項是對的：移到另一邊的每一項都變號了。', '乙是照著前一行合併的，這一行自己沒有算錯。', '丙是照著前一行算的，除法和不等號的方向都沒有錯。', '有一行出錯了。檢查移項有沒有變號、係數有沒有合併對、除以負數有沒有改方向。'][j], j === 3 ? 0 : j)) ) }
})
// Pay-first plan against pay-each-time plan: f + px < qx. The answer is the first whole number above f ÷ (q − p).
const CLUB = [
  rng => { const f = rng.pick([300, 400, 500, 600]), q = rng.pick([90, 100, 120]), p = rng.pick([50, 60, 70])
    return { f, p, q, unit: '次', A: '辦卡', B: '不辦卡', set: '設去 x 次', p0: `游泳池的收費有兩種。不辦卡：每次 ${q} 元。辦會員卡：先付 ${f} 元，之後每次 ${p} 元。至少要去幾次，辦卡的總花費才會比不辦卡少？` } },
  rng => { const f = rng.pick([600, 800, 1000]), p = rng.pick([150, 160, 180]), q = p + rng.pick([30, 40, 50])
    return { f, p, q, unit: '件', A: '甲店', B: '乙店', set: '設訂 x 件', p0: `班上要訂班服。甲店：先收製版費 ${f} 元，每件 ${p} 元。乙店：不收製版費，每件 ${q} 元。至少要訂幾件，甲店的總價才會比乙店便宜？` } },
  rng => { const f = rng.pick([200, 250, 300]), p = rng.pick([40, 50]), q = rng.pick([70, 80, 90])
    return { f, p, q, unit: '小時', A: '會員', B: '一般收費', set: '設玩 x 小時', p0: `桌遊店的收費有兩種。一般收費：每小時 ${q} 元。會員：先付入會費 ${f} 元，之後每小時 ${p} 元。玩的時間是整數小時。至少要玩幾小時，會員的總花費才會比一般收費少？` } }]
T('s2.d3.b', 2, 3, true, rng => {
  const i = rng.int(0, CLUB.length - 1), t = CLUB[i](rng), { f, p, q } = t, D = q - p, n0 = Math.floor(f / D), even = f % D === 0
  return { params: { i, f, p, q }, ...item(t.p0 + '寫整數，不用寫單位。', [
    S('列出不等式', `${t.set}。${t.A}：${f} + ${p}x 元。${t.B}：${q}x 元。${t.A}要比較少：${f} + ${p}x < ${q}x。`, C([`${f} + ${p}x < ${q}x`, `${f} + ${p}x > ${q}x`, `${f + p}x < ${q}x`], 0), undefined, `「${t.A}的總花費比較少」是哪一個不等式？`),
    S('把 x 移到同一邊', `把 ${p}x 移到右邊：${f} < ${q}x − ${p}x，也就是 ${f} < ${D}x。`, I(D), '把含 x 的項移到同一邊，移項要變號，再合併。', '移項、合併以後，x 的係數是多少？'),
    S('找出邊界', even ? `${D} × ${n0} = ${f}，剛好相等。所以 x 要比 ${n0} 大。` : `${D} × ${n0} = ${D * n0}，${D} × ${n0 + 1} = ${D * (n0 + 1)}。${f} 在這兩個數中間，所以 x 的邊界在 ${n0} 和 ${n0 + 1} 中間。`, I(n0), '用乘法試：找出乘起來最接近、又沒有超過的整數。', `${D} 乘以哪一個整數，最接近 ${f} 而且不超過 ${f}？`),
    S('取整數', even ? `x = ${n0} 時，兩種收費一樣多，不是比較少。所以至少是 ${n0 + 1}。` : `x = ${n0} 時，${D}x 還沒有超過 ${f}。所以至少是 ${n0 + 1}。`, I(n0 + 1, t.unit))],
  R(3, '如果某個數量讓兩種收費一樣多，它算不算答案？', ['不算，題目要的是比較少', '算，一樣多也沒有吃虧', '算，不等式包含相等的情形'], '題目問的是「比較少」，列出來的不等式用的是 <，不包含相等。兩種收費一樣多的數量不算。'),
  ['兩種收費都用 x 寫出來，再照「比較少」列不等式。', '把含 x 的項移到同一邊。解出範圍以後，取符合的最小整數。'],
  [E('boundary', '取到還不夠的數量', n0, even ? '這個數量時，兩種收費剛好一樣多。題目要的是比較少。' : '這個數量時，先付的錢還沒有省回來。代回兩種收費比比看。', 3),
    E('per_price', '除以每次的價錢', Math.ceil(f / q), '要除的是每一次省下來的錢，不是每一次的價錢。', 1),
    E('extra', '多取了', n0 + 2, '這個數量可以，可是還有更少的數量也可以。', 3)]) }
})

B('s2.b1', 2, 1, false, item('解不等式 x − 4 ≤ 6。答案寫成「x ≤ □」，□ 是多少？寫整數。', [
  S('決定兩邊要做什麼', '兩邊同時加 4，左邊就只剩 x。', C(['同時加 4', '同時減 4', '同時乘以 4'], 0), undefined, '要讓左邊只剩 x，兩邊要同時做什麼？'),
  S('算出右邊', '6 + 4 = 10。加同一個數，方向不變：x ≤ 10。', I(10))],
R(1, '兩邊同時加 4 以後，不等號為什麼不用改？', ['加同一個數，大小順序不變', '加的數比右邊的數小', '做減法的時候才要改方向'], '兩邊同時加同一個數，就像兩個點在數線上一起往右移，誰在右邊不會變。'),
['左邊是 x 減一個數。想辦法把那個數消掉。', '兩邊做同樣的運算。'],
[E('reversed', '運算做反', 2, '運算做反了。左邊是減，兩邊要同時加。', 0), E('given', '寫成原來的數', 6, '這是原來右邊的數。兩邊還要做同樣的運算。', 1)]))
const h2 = ['計算右邊：−2x > 6', '寫出結果：x < −3', '移項：−2x > 11 − 5', '兩邊同時除以 −2，不等號改方向']
B('s2.b2', 2, 2, false, item('解不等式 5 − 2x > 11。把四個步驟排成正確的順序。', [
  S('先做移項', '把 5 移到右邊要變號：−2x > 11 − 5，也就是 −2x > 6。', I(6), undefined, '移項以後，右邊 11 − 5 是多少？'),
  S('排出順序', '移項，計算右邊，兩邊同時除以 −2 並改方向，最後寫出 x < −3。', O(h2, [2, 0, 3, 1]))],
R(1, '最後為什麼從 > 變成 <？', ['兩邊同時除以負數', '5 移到了右邊', '右邊的 6 是正數'], '移項不會改變方向。最後兩邊同時除以 −2，除以負數才要把方向反過來。'),
['先把不含 x 的數移到右邊，再算出右邊。', '除以 x 的係數是倒數第二步，結果寫在最後。'],
[E('result_early', '結果放太前面', [2, 0, 1, 3], '結果要放在最後。要先除以 x 的係數，才會得到結果。', 1),
  E('calc_first', '先計算才移項', [0, 2, 3, 1], '要先移項，右邊才會出現那個要計算的式子。', 0)]))
B('s2.b3', 2, 2, true, item('電梯的載重上限是 600 公斤，剛好 600 公斤也可以。電梯裡已經有 5 個人，一共 340 公斤。每箱貨物 40 公斤，最多還可以放幾箱？寫整數，不用寫單位。', [
  S('列出不等式', '設放 x 箱。340 + 40x 不能超過 600：340 + 40x ≤ 600。', C(['340 + 40x ≤ 600', '340 + 40x ≥ 600', '380x ≤ 600'], 0), undefined, '哪一個不等式符合題意？'),
  S('移項', '40x ≤ 600 − 340，也就是 40x ≤ 260。', I(260), undefined, '移項以後，40x 的右邊是多少？'),
  S('依情境取整數', '40 × 6 = 240，40 × 7 = 280。260 在中間。放 7 箱會超過，所以最多 6 箱。', I(6, '箱'))],
R(2, 'x 的邊界在 6 和 7 中間，為什麼取 6？', ['取 7 會超過載重上限', '6 比較接近算出來的數', '有小數就要捨去'], '放 7 箱時，340 + 280 = 620，超過 600 公斤。放 6 箱時是 580 公斤，沒有超過。'),
['先設 x，列出「總重量不超過上限」的不等式。', '解出範圍以後，箱數要是整數，而且不能超過上限。'],
[E('over', '多取一箱', 7, '這個箱數會超過載重上限。把它代回不等式檢查。', 2),
  E('no_people', '沒有算已經在裡面的人', 15, '電梯裡已經有人了。他們的重量也要算進去。', 0),
  E('not_divided', '沒有除以係數', 260, '這是移項以後右邊的數。還要除以每箱的重量。', 1)]))
const h4 = ['−2', '0', '4', '−3', '−5', '−4']
B('s2.b4', 2, 3, false, item('下面哪些數是 −2x + 1 < 7 的解？選出全部。', [
  S('移項', '−2x < 7 − 1，也就是 −2x < 6。', I(6), undefined, '移項以後，右邊是多少？'),
  S('兩邊同時除以 −2', '6 ÷ (−2) = −3。除以負數，方向要改：x > −3。', C(['x > −3', 'x < −3', 'x > 3'], 0), undefined, '兩邊同時除以 −2，結果是哪一個？'),
  S('選出全部', '比 −3 大的有 −2、0、4。−3 不算在內，−5 和 −4 比 −3 小。', M(h4, [0, 1, 2]))],
R(1, '怎麼確認方向有沒有改對？', ['挑一個數代回原來的不等式', '看答案是不是負數', '把不等號再改回來一次'], '例如挑 0：−2 × 0 + 1 = 1，比 7 小，成立。所以 0 要在解的範圍裡，x > −3 才對。'),
['先移項，再兩邊同時除以 x 的係數。', '除以負數的時候，不等號的方向要反過來。'],
[E('no_flip', '沒有改方向', [3, 4, 5], '兩邊同時除以負數的時候，不等號的方向要反過來。另外，邊界的數本身不算。', 1),
  E('boundary', '選到邊界', [0, 1, 3], '邊界的數代進去，兩邊剛好相等，不算解。還有一個解沒有選到。', 2),
  E('partial', '選到一個不是解的', [0, 2, 5], '有一個選到的數比邊界小，不是解。還有一個解沒有選到。', 2)]))

X(1, rng => {
  const H = rng.pick([110, 115, 120, 125, 130, 135, 140, 145]), u = rng.int(3, 15), v = rng.int(3, 9), w = v + rng.int(2, 6), more = rng.int(0, 1), g = rng.pick([4, 5, 6])
  const kids = more ? [H - v, H + u, H, H + u + w - v] : [H + u, H - w, H - v, H], n = more ? 3 : 2, list = kids.join('、')
  const o1 = [`x ≥ ${H}`, `x > ${H}`, `x ≤ ${H}`, `x < ${H}`]
  const rule = item(`第 1 步。遊樂園的雲霄飛車規定：身高至少 ${H} 公分才能搭。設身高是 x 公分。能搭的人，x 符合哪一個不等式？`, [
    S('想剛好相等的情形', `「至少 ${H}」是最少要有 ${H}，剛好 ${H} 公分也可以搭。`, C(['可以搭', '不可以搭'], 0), '看「至少」這個用語有沒有包含那個數本身。', `身高剛好 ${H} 公分的人，可不可以搭？`),
    S('寫成不等式', `身高要比 ${H} 大，或剛好等於 ${H}：x ≥ ${H}。`, C(o1, 0))],
  R(1, '「至少」為什麼用 ≥，不用 >？', ['相等的時候也符合', '≥ 表示的數比 > 表示的大', '身高是比較大的那個數'], '「至少」是最少要有這麼多，剛好這麼多也可以。包含相等的情形，要用 ≥。'),
  ['先找出表示大小的用語。', '想兩件事：x 在那個數的哪一邊？剛好相等算不算？'],
  [E('equal_case', '少了相等', 1, '方向對了。剛好等於規定的身高，也可以搭。', 0), E('both', '方向相反', 2, '這個式子表示身高比規定矮，或一樣高。題目說的是最少要這麼高。', 1), E('direction', '方向相反', 3, '這個式子表示身高比規定矮。題目說的是最少要這麼高。', 1)])
  const count = item(`第 2 步。能搭雲霄飛車的條件是 x ≥ ${H}（x 是身高，單位是公分）。四個朋友的身高是 ${list} 公分。有幾個人能搭？寫整數，不用寫單位。`, [
    S('先看剛好在邊界的人', `≥ 包含相等，所以身高 ${H} 公分的人能搭。`, C(['能搭', '不能搭'], 0), '≥ 是大於或等於。', `身高剛好 ${H} 公分的朋友，能不能搭？`),
    S('數一數', `${kids.filter(h => h >= H).join('、')} 公分的人符合，一共 ${n} 人。`, I(n, '人'))],
  R(0, `身高 ${H} 公分的人為什麼能搭？`, [`${H} 等於 ${H}，≥ 包含相等`, `${H} 是這四個身高裡最常見的`, '只要差距在一公分以內就可以'], `x ≥ ${H} 的意思是 x 大於或等於 ${H}。x = ${H} 時兩邊相等，不等式成立。`),
  ['把每個人的身高和規定的身高比大小。', '剛好和規定一樣高的人，要看符號有沒有包含相等。'],
  [E('no_boundary', '漏掉邊界的人', n - 1, '剛好和規定一樣高的人也能搭。', 0), E('one_more', '多算一個', n + 1, '有一個人比規定矮了幾公分，不能算進去。', 1)])
  const gap = item(`第 3 步。雲霄飛車規定身高至少 ${H} 公分。第 2 步的四個朋友裡，小宇的身高是 ${H - v} 公分，還不能搭。設他再長高 y 公分就能搭，${H - v} + y ≥ ${H}。y 最小是多少？寫整數，不用寫單位。`, [
    S('移項', `y ≥ ${H} − ${H - v}，也就是 y ≥ ${v}。`, C([`y ≥ ${H} − ${H - v}`, `y ≥ ${H} + ${H - v}`, `y ≤ ${H} − ${H - v}`], 0), '移項要變號。加、減一個數，不等號的方向不變。', `把 ${H - v} 移到右邊，是哪一個？`),
    S('找最小的 y', `y ≥ ${v}，包含相等，所以 y 最小是 ${v}。`, I(v, '公分'))],
  R(1, '為什麼不用多長高一公分？', ['剛好到規定就符合', '長高的公分數要是偶數', '身高只量到整數'], `規定是「至少」，身高剛好 ${H} 公分就可以搭。所以 y 剛好等於這個差距就夠了。`),
  ['把小宇現在的身高移到右邊。', '解出來的範圍包含相等，最小的就是邊界的數。'],
  [E('one_more', '多加一公分', v + 1, '剛好到規定的身高就可以搭，不用多長高一公分。', 1), E('sum', '用加的', 2 * H - v, '移項要變號。要用規定的身高減現在的身高。', 0), E('height', '寫成現在的身高', H - v, '這是小宇現在的身高。題目問的是還要長高多少。', 1)])
  const o4 = [`${g}x ≥ ${v}`, `${g}x > ${v}`, `${g}x ≤ ${v}`, `x + ${g} ≥ ${v}`]
  const years = item(`第 4 步。小宇至少要再長高 ${v} 公分才能搭雲霄飛車。假設他每年長高 ${g} 公分。設 x 年後他能搭。哪一個不等式符合？`, [
    S('先用 x 表示長高的公分數', `每年 ${g} 公分，x 年是 ${g}x 公分。`, C([`${g}x 公分`, `x + ${g} 公分`, `${g} 公分`], 0), '每年長高的公分數乘以年數。', 'x 年一共長高幾公分？'),
    S('寫成不等式', `長高的 ${g}x 公分，至少要 ${v} 公分：${g}x ≥ ${v}。`, C(o4, 0))],
  R(1, '這個不等式的右邊，為什麼是第 3 步的結果？', ['它是最少還要長高的量', '它是小宇現在的身高', '它是雲霄飛車規定的身高'], '第 3 步算出小宇最少還要長高多少。x 年長高的公分數要到達這個數，他才能搭。'),
  ['先把 x 年長高的公分數寫出來。', '長高的公分數要到達還差的公分數，剛好到達也可以。'],
  [E('equal_case', '少了相等', 1, '剛好長到規定的身高也可以搭。這個式子少了相等的情形。', 1), E('direction', '方向相反', 2, '這個式子表示長高的公分數不能比還差的多。題目要的是最少長高這麼多。', 1), E('plus', '用加的', 3, '每年長高的公分數要乘以年數，不是加上年數。', 0)])
  return { params: { H, u, v, w, more, g }, context: `小宇和三個朋友到遊樂園玩。雲霄飛車有身高的規定。他們想知道誰現在能搭，還不能搭的人要再等多久。`, items: [[1, rule], [1, count], [1, gap], [1, years]] }
})
X(2, rng => {
  const p = rng.pick([180, 200, 220, 250, 280]), d = rng.pick([150, 160, 240, 300]), M = rng.pick([1500, 1800, 2000, 2400]), q = Math.floor((M - d) / p), v = q + 1, Lv = p * v + d, Lq = p * q + d, even = Lq === M
  const cost = item(`第 1 步。班上要辦同樂會。披薩一個 ${p} 元，買 x 個。飲料一共 ${d} 元。總花費是多少元？`, [
    S('先算披薩的錢', `一個 ${p} 元，x 個是 ${p}x 元。`, C([`${p}x 元`, `x + ${p} 元`, `${d}x 元`], 0), '每個的價錢乘以個數。', 'x 個披薩一共幾元？'),
    S('再加上飲料的錢', `披薩 ${p}x 元，飲料 ${d} 元，合起來是 ${p}x + ${d} 元。`, C([`${p}x + ${d} 元`, `${p + d}x 元`, `x + ${p + d} 元`, `${d}x + ${p} 元`], 0))],
  R(1, `飲料的 ${d} 元為什麼不用乘以 x？`, ['飲料的錢和披薩的個數沒有關係', '飲料比披薩便宜', `${d} 寫在式子的後面`], `題目說飲料一共 ${d} 元，買幾個披薩都一樣。只有披薩的錢會跟著 x 改變。`),
  ['披薩的錢會跟著個數改變。', '飲料的錢是固定的，直接加上去。'],
  [E('all_times', '飲料也乘以個數', 1, '飲料的錢是固定的，不會跟著披薩的個數改變。', 1), E('plus', '披薩用加的', 2, '披薩每個的價錢要乘以個數，不是加上個數。', 0), E('swapped', '兩個數放反', 3, '乘以 x 的應該是一個披薩的價錢。這個式子把兩個數放反了。', 0)])
  const limit = item(`第 2 步。同樂會的總花費是 ${p}x + ${d} 元（x 是披薩的個數）。班費有 ${M} 元，總花費不能超過班費。哪一個不等式符合？`, [
    S('想剛好相等的情形', `剛好把 ${M} 元用完，沒有超過班費，可以。`, C(['可以', '不可以'], 0), '「不能超過」是不能比它多。', `總花費剛好是 ${M} 元，可不可以？`),
    S('寫成不等式', `總花費要小於或等於 ${M}：${p}x + ${d} ≤ ${M}。`, C([`${p}x + ${d} ≤ ${M}`, `${p}x + ${d} < ${M}`, `${p}x + ${d} ≥ ${M}`, `${p}x ≤ ${M} + ${d}`], 0))],
  R(0, '剛好把班費用完，為什麼可以？', ['用完不算超過', '班費本來就該用完', '這樣不等式比較好解'], '「不能超過」只排除比班費多的情形。剛好一樣多沒有超過，所以要包含相等，用 ≤。'),
  ['「不能超過」是哪一邊比較大？', '想一想剛好相等算不算，再選符號。'],
  [E('equal_case', '少了相等', 1, '剛好把班費用完也可以。這個式子少了相等的情形。', 0), E('direction', '方向相反', 2, '這個式子表示總花費比班費多，或一樣多。', 1), E('drinks', '飲料的錢放錯邊', 3, '飲料的錢是花掉的，要和披薩的錢加在一起，不是加到班費上。', 1)])
  const test = item(`第 3 步。不等式是 ${p}x + ${d} ≤ ${M}（x 是披薩的個數，右邊是班費）。x = ${v} 時，左邊的總花費是多少元？寫整數，不用寫單位。`, [
    S('先算披薩的錢', `${p} × ${v} = ${p * v}。`, I(p * v), '每個的價錢乘以個數。', `${v} 個披薩是幾元？`),
    S('再加上飲料的錢', `${p * v} + ${d} = ${Lv}。${Lv} 比 ${M} 大，所以 x = ${v} 時不等式不成立。`, I(Lv, '元'))],
  R(1, `算出來比 ${M} 大，表示什麼？`, [`買 ${v} 個披薩，班費不夠`, `買 ${v} 個披薩，班費有剩`, '不等式列錯了，要重列'], `左邊是總花費，右邊是班費。總花費比班費多，就是錢不夠，x = ${v} 不是解。`),
  ['把 x 的值代進左邊。', '先算乘法，再加上固定的那一筆錢。'],
  [E('no_drinks', '沒有加飲料', p * v, '這只是披薩的錢。還要加上飲料的錢。', 1), E('all_times', '飲料也乘以個數', (p + d) * v, '飲料的錢是固定的，不用乘以披薩的個數。', 0)])
  const nums = [v - 1, v, v + 1, v - 3]
  const most = item(`第 4 步。不等式是 ${p}x + ${d} ≤ ${M}（x 是披薩的個數）。第 3 步算出 x = ${v} 時，左邊是 ${Lv}，不成立。下面四個 x 的值裡，讓不等式成立而且最大的是哪一個？`, [
    S(`算 x = ${v - 1} 時的左邊`, `${p} × ${v - 1} + ${d} = ${Lq}。`, I(Lq), '先算乘法，再加上飲料的錢。', `x = ${v - 1} 時，左邊 ${p}x + ${d} 是多少？`),
    S('選出成立而且最大的', (even ? `${Lq} 剛好等於 ${M}，≤ 包含相等，成立。` : `${Lq} 比 ${M} 小，成立。`) + `x = ${v} 已經不成立，更大的也不成立。所以最多買 ${v - 1} 個。`, C(nums.map(String), 0))],
  R(1, 'x 越大，左邊的總花費會怎樣？', ['會越來越多', '會越來越少', '先變多再變少'], '每多買一個披薩，總花費就多一個披薩的錢。所以 x 越大，左邊越大，越容易超過班費。'),
  ['第 3 步試過的個數已經不成立。比它大的也不成立。', '在成立的值裡面，選最大的。'],
  [E('fails', '選到不成立的', 1, '第 3 步算過，這個個數的總花費超過班費。', 0), E('fails_more', '選到更大的', 2, '個數越多，總花費越多。這個個數也會超過班費。', 0), E('not_most', '不是最大的', 3, '這個個數成立，可是還有更大的個數也成立。', 1)])
  return { params: { p, d, M }, context: `班上要用班費辦同樂會，買披薩和飲料。飲料的錢已經確定，總務股長想知道班費最多夠買幾個披薩。`, items: [[1, cost], [1, limit], [1, test], [1, most]] }
})
X(3, rng => {
  const a = rng.pick([250, 300, 400, 500]), b = rng.pick([100, 150, 200]), k = rng.int(4, 12), G = a + b * k, b2 = b + 30, R0 = b * k, q = Math.floor(R0 / b2), even = R0 % b2 === 0, n2 = even ? q : q + 1
  const list = item(`第 1 步。小安想買一副 ${G} 元的耳機。他現在有 ${a} 元，之後每週存 ${b} 元。設再存 x 週，他的錢至少有 ${G} 元。哪一個不等式符合？`, [
    S('先用 x 表示再存的錢', `每週 ${b} 元，x 週是 ${b}x 元。`, C([`${b}x 元`, `${a}x 元`, `x + ${b} 元`], 0), '每週存的錢乘以週數。', 'x 週一共再存幾元？'),
    S('寫成不等式', `原來的 ${a} 元加上 ${b}x 元，至少要 ${G} 元：${a} + ${b}x ≥ ${G}。`, C([`${a} + ${b}x ≥ ${G}`, `${a} + ${b}x > ${G}`, `${a} + ${b}x ≤ ${G}`, `${a + b}x ≥ ${G}`], 0))],
  R(1, `原來的 ${a} 元為什麼不用乘以 x？`, ['它只有一筆，不會每週增加', '它比每週存的錢多', '乘以 x 的數只能有一個'], `${a} 元是現在就有的錢，只算一次。每週都會增加的，只有新存的那一筆。`),
  ['先把 x 週存的錢寫出來，再加上原來的錢。', '「至少」包含剛好相等。'],
  [E('equal_case', '少了相等', 1, '錢剛好和耳機一樣多，也買得起。這個式子少了相等的情形。', 1), E('direction', '方向相反', 2, '這個式子表示錢不能比耳機的價錢多。題目要的是錢夠買。', 1), E('all_times', '原來的錢也乘以週數', 3, '原來就有的錢只算一次，不會每週增加。', 0)])
  const solve = item(`第 2 步。不等式是 ${a} + ${b}x ≥ ${G}（x 是再存的週數）。解出來寫成「x ≥ □」，□ 是多少？寫整數。`, [
    S('移項', `${b}x ≥ ${G} − ${a}，也就是 ${b}x ≥ ${R0}。`, I(R0), '把原來的錢移到右邊，移項要變號。', `移項以後，${b}x 的右邊是多少？`),
    S('兩邊同時除以係數', `${R0} ÷ ${b} = ${k}。除以正數，方向不變：x ≥ ${k}。`, I(k))],
  R(1, `除以 ${b} 以後，不等號為什麼沒有改方向？`, ['除以的數是正數', '右邊的數比較大', '這一題用的是 ≥'], '兩邊同時除以正數，大小順序不變。除以負數的時候才要改方向。'),
  ['先把不含 x 的數移到右邊。', '再把兩邊同時除以 x 的係數。'],
  [E('no_sign_change', '移項沒有變號', (G + a) / b, '移項的時候要變號。原來的錢要從耳機的價錢裡減掉。', 0), E('not_divided', '沒有除以係數', R0, '這是移項以後右邊的數。還要除以 x 的係數。', 1), E('no_move', '沒有移項就除', G / b, '要先把原來的錢移到右邊，再除以係數。', 0)].filter(e2 => Number.isInteger(e2.match)))
  const w = rng.int(0, 1), FIX = ['圓圈要改成實心圓', '射線要改成向右', '圓圈和射線都要改', '兩個地方都不用改'], good = w ? 1 : 0
  // The figure shows one mistake: w = 0 an open circle with the ray to the right, w = 1 a filled circle with the ray to the left.
  const draw = item(`第 3 步。第 2 步解出來是 x ≥ ${k}（x 是再存的週數）。小安把 x ≥ ${k} 畫在數線上，畫成圖上的樣子。圖上哪裡要改？`, [
    S('檢查圓圈', w ? `≥ 包含 ${k}，要畫實心圓。圖上是實心圓，圓圈畫對了。` : `≥ 包含 ${k}，要畫實心圓。圖上是空心圓，圓圈畫錯了。`, C(['圓圈畫對了', '圓圈畫錯了'], w ? 0 : 1), '想一想：邊界的那個數本身是不是解？再看圖上的圓圈有沒有塗滿。', '圖上的圓圈畫對了嗎？'),
    S('檢查射線，決定要改哪裡', w ? `x 比 ${k} 大，射線要往右畫。圖上往左畫，射線畫錯了。所以${FIX[1]}。` : `x 比 ${k} 大，射線要往右畫。圖上往右畫，射線畫對了。所以只有${FIX[0]}。`, C(FIX, good))],
  R(0, `為什麼在 ${k} 要畫實心圓？`, [`剛好存 ${k} 週，錢就夠了`, '週數要是整數', `${k} 是正數`], `x = ${k} 時，錢剛好和耳機的價錢一樣多，買得起。${k} 也是解，所以畫實心圓。`),
  ['圓圈和射線分開檢查。先看符號有沒有包含相等，決定圓圈。', '再看 x 比邊界大還是小。數線上越右邊的數越大。'],
  [E('other_part', '改到畫對的地方', w ? 0 : 1, '這個地方圖上已經畫對了。圓圈和射線分開檢查，找出和 x ≥ 邊界不合的那一個。', 0), E('both', '兩個地方都改', 2, '圖上只有一個地方畫錯。圓圈和射線分開檢查。', 1), E('none', '沒有發現畫錯', 3, '圖上有一個地方和這個不等式不合。圓圈和射線分開檢查。', 0)],
  { type: 'number_line', data: [{ at: k, open: !w, ray: w ? 'left' : 'right' }], alt: `一條數線。${k} 的位置是${w ? '實心圓' : '空心圓'}，從這裡向${w ? '左' : '右'}畫一條射線。` })
  const faster = item(`第 4 步。耳機 ${G} 元，小安現在有 ${a} 元。如果每週改存 ${b2} 元，設再存 x 週，不等式是 ${a} + ${b2}x ≥ ${G}。至少要再存幾週？寫整數，不用寫單位。`, [
    S('移項', `${b2}x ≥ ${G} − ${a}，也就是 ${b2}x ≥ ${R0}。`, I(R0), '把原來的錢移到右邊，移項要變號。', `移項以後，${b2}x 的右邊是多少？`),
    S('找出邊界', even ? `${b2} × ${q} = ${R0}，剛好相等。` : `${b2} × ${q} = ${b2 * q}，${b2} × ${q + 1} = ${b2 * (q + 1)}。${R0} 在這兩個數中間。`, I(q), '用乘法試：找出乘起來最接近、又沒有超過的整數。', `${b2} 乘以哪一個整數，最接近 ${R0} 而且不超過 ${R0}？`),
    S('依情境取整數', even ? `x = ${q} 時錢剛好夠，≥ 包含相等，所以至少 ${q} 週。` : `x = ${q} 時錢還不夠，所以至少 ${q + 1} 週。` + (n2 < k ? `比每週存 ${b} 元的時候少 ${k - n2} 週。` : `和每週存 ${b} 元的時候一樣是 ${k} 週。`), I(n2, '週'))],
  R(2, '週數為什麼要往大的那一邊取整數？', ['少一週，錢就不夠', '週數越多越好', '有小數就要進位'], '題目要的是錢至少和耳機一樣多。週數比邊界小，存的錢就不夠，所以只能往大的那一邊取。'),
  ['先移項，算出每週存的錢乘以週數，至少要多少。', '週數要是整數。想一想少一週夠不夠。'],
  [even ? E('extra', '多取一週', q + 1, '少一週的時候，錢已經剛好夠了。', 2) : E('short', '少取一週', q, '這個週數存的錢還不夠。把它代回不等式檢查。', 2),
    E('old_rate', '用原來的週數', k, '這是每週存比較少的時候要的週數。每週存的錢變多了，要重算。', 1),
    E('not_divided', '沒有除以係數', R0, '這是移項以後右邊的數。還要除以每週存的錢。', 0)])
  return { params: { a, b, k }, context: `小安想存錢買一副耳機。他想知道照現在的存法要存幾週，還有每週多存一點可以快多少。`, items: [[1, list], [2, solve], [2, draw], [2, faster]] }
})
export const unit = U
