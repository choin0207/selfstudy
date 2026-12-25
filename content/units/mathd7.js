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
init('mathd7', 7, '分數、小數的正負數計算與運算規律', '做含分數、小數的正負數四則運算，並用交換律、結合律、分配律和去括號讓計算變簡單。', ['分數、小數的正負數四則運算', '運算規律與去括號'], ['N-7-3', 'N-7-4'], [
  { up: '分數和小數混在一起，或要從生活紀錄自己列式。', down: '先做兩個小數相加的題目。' },
  { up: '要反過來用分配律，或要找出別人去括號時寫錯的地方。', down: '先做選出去括號後式子的題目。' }])

K('用正、負表示相反的量', ['意義相反的兩種量，可以一個記成正、一個記成負。', '例如水位上升 1.5 公尺記成 +1.5，下降 0.8 公尺就記成 −0.8。', '只差正負號的兩個數互為相反數，例如 3/4 和 −3/4。兩個相反數相加是 0。'],
  ['存入 250 元記成 +250。領出 80 元記成什麼？', '領出和存入的意義相反。存入記成正，領出就記成負，數字用領出的 80。',
    '−80', ['+80', '存入記成正。領出是相反的意思，要記成負。'], ['−250', '數字要用領出的金額 80。'], ['170', '題目只問怎麼記領出的錢，不用相減。']])
K('分數、小數的加減', ['規則和整數相同。同號相加：絕對值相加，符號不變。', '異號相加：絕對值大的減小的，用絕對值大的那個數的符號。', '減一個數，等於加它的相反數。', '分數要先通分，才能比絕對值、做加減。'],
  ['(−0.8) + 0.3 是多少？', '異號相加。0.8 − 0.3 = 0.5。絕對值大的是 −0.8，所以答案是 −0.5。',
    '−0.5', ['0.5', '絕對值大的是 −0.8，答案要用負號。'], ['−1.1', '異號相加是絕對值相減，不是相加。'], ['1.1', '異號相加是絕對值相減，而且答案要用 −0.8 的符號。']],
  { steps: ['(−1/2) + 1/3：通分成 (−3/6) + 2/6。', '異號。絕對值相減：3/6 − 2/6 = 1/6。', '絕對值大的是 −3/6，所以答案是 −1/6。'] })
K('乘除和混合運算', ['乘除先決定符號：同號得正，異號得負。再算絕對值。', '除以一個數，等於乘以它的倒數。倒數的符號不變，例如 −2/3 的倒數是 −3/2。', '混合運算的順序：先算括號，再算乘除，最後算加減。'],
  ['(−1.5) × 0.4 是多少？', '異號相乘得負。1.5 × 0.4 = 0.6，所以答案是 −0.6。',
    '−0.6', ['0.6', '一個負數乘以一個正數，異號得負。'], ['−6', '1.5 × 0.4 = 0.6。小數點的位置要算對。'], ['−1.1', '這是把兩個數相加。題目是乘法。']],
  { steps: ['(−3/4) ÷ (−1/2)：兩個數同號，答案是正的。', '除以 1/2 改成乘以 2：3/4 × 2 = 3/2。', '答案是 3/2。'] })
K('交換律、結合律、分配律', ['交換律：加法和乘法可以交換前後順序。', '結合律：三個數相加或相乘，先算哪兩個都可以。', '分配律：a × (b + c) = a × b + a × c。', '先把能湊成整數的數放在一起算，計算會變簡單。減法和除法不能交換。'],
  ['用分配律算 12 × (1/3 − 1/4)，下一步是哪一個？', '12 要分別乘以括號裡的每一個數，中間的減號不變。12 × 1/3 − 12 × 1/4 = 4 − 3 = 1。',
    '12 × 1/3 − 12 × 1/4', ['12 × 1/3 − 1/4', '12 要乘以括號裡的每一個數，1/4 也要乘。'], ['12 × 1/3 + 12 × 1/4', '括號裡是減號，展開以後還是減號。'], ['12 × 1/3 × 12 × 1/4', '括號裡是相減，不能改成相乘。']],
  { steps: ['算 (−2.5) + 7.3 + (−7.5)。', '用交換律和結合律，把兩個負數先加：(−2.5) + (−7.5) = −10。', '再算 (−10) + 7.3 = −2.7。'] })
K('去括號', ['括號前面是負號時，去掉括號，括號裡每個數的符號都要改變：', '−(a + b) = −a − b，−(a − b) = −a + b。', '原因：前面的負號就是乘以 −1。用分配律乘進去，每個數都變成相反數。', '括號前面是加號時，直接去掉括號，符號不變。'],
  ['8 − (3 − 5) 去括號以後是哪一個？', '括號前面是減號。括號裡的 3 變成 −3，−5 變成 +5。8 − 3 + 5 = 10。先算括號也一樣：8 − (−2) = 10。',
    '8 − 3 + 5', ['8 − 3 − 5', '括號前面是減號，括號裡的 −5 要變成 +5。'], ['8 + 3 − 5', '括號裡的 3 前面要變成減號，−5 要變成 +5。'], ['8 + 3 + 5', '括號裡的 3 是正的，去括號以後要變成減 3。']],
  { steps: ['10 − (2.5 + 3.5)：去括號變成 10 − 2.5 − 3.5。', '10 − 2.5 = 7.5，7.5 − 3.5 = 4。', '檢查：先算括號 2.5 + 3.5 = 6，10 − 6 = 4，結果相同。'] })

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)
// Signed number in running text, and as an operand (negative numbers get brackets).
const num = v => v < 0 ? `−${-v}` : String(v)
const par = v => v < 0 ? `(−${-v})` : String(v)
// Rationals are [numerator, denominator] in lowest terms with a positive denominator.
const Q = (n, d = 1) => { const g = gcd(n, d) || 1, s = d < 0 ? -1 : 1; return [s * n / g, s * d / g] }
const qadd = (a, b) => Q(a[0] * b[1] + b[0] * a[1], a[1] * b[1])
const qneg = a => [-a[0], a[1]]
const qsub = (a, b) => qadd(a, qneg(b))
const qmul = (a, b) => Q(a[0] * b[0], a[1] * b[1])
const qdiv = (a, b) => Q(a[0] * b[1], a[1] * b[0])
const qabs = a => [Math.abs(a[0]), a[1]]
const qV = ([n, d]) => d === 1 ? num(n) : (n < 0 ? '−' : '') + Math.abs(n) + '/' + d
const qN = q => q[0] < 0 ? `(${qV(q)})` : qV(q)
const qS = ([n, d]) => d === 1 ? String(n) : n + '/' + d
// Answer specs that may be negative: fraction cell with a whole-or-decimal box and a sign button, decimal and integer with a sign button.
const FN = q => ({ type: 'fraction', value: qS(q), form: 'any', mixed: true })
const DN = (v, unit) => ({ type: 'decimal', value: v, allow_negative: true, ...(unit && { unit }) })
const IN = (v, unit) => ({ type: 'int', value: v, allow_negative: true, ...(unit && { unit }) })
// Error row that may be zero or negative.
const EN = (...a) => ({ ...E(...a), neg: true })
const SUFD = '寫小數或整數。答案是負數時，前面寫 -。'
const SUFI = '寫整數。答案是負數時，前面寫 -。'
const SUFF = '可以寫分數、小數或整數。答案是負數時，按「正負號」或在前面寫 -。'
const NAMES = ['小安', '小美', '小明']
const sgn = v => v < 0 ? -1 : 1

T('s1.d1', 1, 1, false, rng => {
  const kind = rng.int(0, 2), a = rng.int(1, 99), b = rng.pick(range(1, 99).filter(v => v !== a))
  const x = [-a, a, -a][kind], y = [b, -b, -b][kind], same = kind === 2, s = x + y, mag = Math.abs(s), big = a > b ? x : y, other = (same ? Math.abs(a - b) : a + b) * sgn(s)
  return { params: { x, y }, ...item(`${par(x / 10)} + ${par(y / 10)} 是多少？${SUFD}`, [
    S(same ? '兩個數同號：把絕對值相加' : '兩個數異號：用絕對值大的減小的', same ? `${a / 10} + ${b / 10} = ${mag / 10}。` : `${Math.max(a, b) / 10} − ${Math.min(a, b) / 10} = ${mag / 10}。`, D(mag / 10), '先不看正負號，只算絕對值。同號相加，異號相減。', `先不看正負號，絕對值${same ? '相加' : '大的減小的'}是多少？`),
    S('加上符號，寫出答案', same ? `兩個數都是負數，符號不變。答案是 ${num(s / 10)}。` : `絕對值大的是 ${num(big / 10)}，用它的符號。答案是 ${num(s / 10)}。`, DN(s / 10), '同號：符號不變。異號：用絕對值大的那個數的符號。')],
  same ? R(0, '兩個負數相加，為什麼把絕對值相加？', ['兩個數往同一個方向，距離會累加', '因為負號遇到負號會互相抵銷', '因為小數相加都要先去掉負號'], '在數線上，兩個負數都是往左走。走了兩段，離 0 的距離是兩段相加，方向還是左邊，所以答案是負的。')
    : R(1, '異號相加時，為什麼用絕對值大的那個數的符號？', ['絕對值大的那邊，抵銷後有剩', '寫在前面的數比較重要，符號跟著它', '有負數的加法，答案都用負號'], '正數和負數會互相抵銷。絕對值大的那一邊抵銷後還有剩，所以答案的符號跟著它。'),
  ['先看兩個數是同號還是異號。', '同號：絕對值相加。異號：絕對值大的減小的。', '最後決定符號。'],
  [EN('wrong_sign', '符號錯', -s / 10, '同號相加符號不變。異號相加用絕對值大的那個數的符號。', 1),
    EN('wrong_operation', '絕對值算錯', other / 10, same ? '同號相加要把絕對值相加，不是相減。' : '異號相加要用絕對值大的減小的，不是相加。', 0),
    EN('wrong_both', '絕對值和符號都錯', -other / 10, same ? '兩個負數相加，絕對值相加，答案是負的。' : '異號相加是絕對值相減，再用絕對值大的那個數的符號。', 0)]) }
})
// Unlike denominators [b, d] and the numerators that keep each fraction in lowest terms and below 1.
const DENS = [[2, 3], [2, 5], [3, 4], [3, 5], [4, 6], [2, 7], [4, 5], [3, 6], [2, 4], [6, 9], [5, 6], [3, 8]]
const coprime = b => range(1, b - 1).filter(a => gcd(a, b) === 1)
// Every sum or difference of two signed fractions (at least one negative) whose result is not 0.
const ADDS = DENS.flatMap(([b, d]) => coprime(b).flatMap(a => coprime(d).flatMap(c => [[-1, 1], [1, -1], [-1, -1]].flatMap(signs => [false, true].map(minus => ({ b, d, a, c, signs, minus }))))))
  .filter(({ b, d, a, c, signs, minus }) => signs[0] * a * d + (minus ? -1 : 1) * signs[1] * c * b !== 0)
T('s1.d2.a', 1, 2, false, rng => {
  const { b, d, a, c, signs, minus } = rng.pick(ADDS)
  const L = lcm(b, d), x = Q(signs[0] * a, b), y = Q(signs[1] * c, d), y2 = minus ? qneg(y) : y, n1 = x[0] * L / b, n2 = y2[0] * L / d
  const s = n1 + n2, res = Q(s, L), expr = `${qN(x)} ${minus ? '−' : '+'} ${qN(y)}`
  const flip = minus ? [S('把減法改成加法', `減 ${qV(y)} 等於加它的相反數 ${qV(y2)}。式子變成 ${qN(x)} + ${qN(y2)}。`, FN(y2), '減一個數，等於加它的相反數。', `減 ${qV(y)} 改成加法，要加的數是多少？`)] : []
  return { params: { b, d, a, c, signs, minus }, ...item(`${expr} 是多少？${SUFF}`, [
    ...flip,
    S('找出公分母', `${b} 和 ${d} 的最小公倍數是 ${L}，用 ${L} 當公分母。`, I(L), '找兩個分母的最小公倍數。', `${b} 和 ${d} 的最小公倍數是多少？`),
    S('通分以後，把兩個分子相加', `${qN(x)} = ${par(n1)}/${L}，${qN(y2)} = ${par(n2)}/${L}。分子相加：${par(n1)} + ${par(n2)} = ${num(s)}。`, IN(s), '分母變成幾倍，分子也乘以幾倍，正負號不變。再照正負數的加法相加。', '通分以後，兩個分子帶著正負號相加是多少？'),
    S('寫出答案，能約分就約分', `${num(s)}/${L}${qV(res) === `${num(s)}/${L}` ? '' : ' = ' + qV(res)}。答案是 ${qV(res)}。`, FN(res), '分子是上一步的和，分母是公分母。')],
  minus ? R(0, '為什麼可以把減法改成「加相反數」？', ['減去一個數和加上它的相反數，結果相同', '減號和負號長得一樣，寫在一起可以互相消掉', '負的分數不能當被減數'], '例如 5 − 3 = 2，而 5 + (−3) 也是 2。減一個數，就是加上它的相反數。分數和小數也是一樣。')
    : R(flip.length + 1, '為什麼要先通分，才把分子相加？', ['分母相同，分子才是同樣大小的份數', '通分以後每個分數都會變大，比較容易相加', '因為負數不能直接放在分子'], '分母不同時，一份的大小不一樣，不能直接把份數相加。通分以後每一份一樣大，分子才能相加。'),
  ['有減法就先改成加相反數。', '找公分母，把兩個分數通分。', '分子帶著正負號相加，分母不變。'],
  [EN('wrong_sign', '符號錯', qS(qneg(res)), '答案的符號反了。看通分以後哪一個分子的絕對值大。', flip.length + 1),
    EN('not_flipped', '沒有改成相反數', minus ? qS(qadd(x, y)) : null, '減一個數要改成加它的相反數。這個結果是直接相加。', 0),
    EN('tops_and_bottoms', '分子加分子、分母加分母', qS(Q(x[0] + y2[0], b + d)), '分母不同不能直接相加。要先通分，再把分子相加，分母不變。', flip.length)].filter(e => e.match != null)) }
})
// Multiplication and division items: fractions (kinds 0, 1) and decimals (kinds 2, 3).
const FRACS = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6], [3, 8], [5, 8], [4, 9]]
// Decimal divisions with a one-decimal or whole quotient: [dividend in tenths, divisor in tenths].
const DECDIV = [2, 3, 4, 5, 6, 8, 12, 15, 25].flatMap(y => range(2, 9).map(q => [y * q, y])).filter(([x]) => x <= 99)
T('s1.d2.b', 1, 2, false, rng => {
  const kind = rng.int(0, 3), [sx, sy] = rng.pick([[-1, 1], [1, -1], [-1, -1]]), same = sx === sy, why = same ? '兩個數同號，答案是正的。' : '兩個數異號，答案是負的。'
  const signHint = '同號得正，異號得負。'
  if (kind < 2) {
    const f = rng.pick(FRACS), g2 = rng.pick(FRACS.filter(v => v !== f)), x = Q(sx * f[0], f[1]), y = Q(sy * g2[0], g2[1]), div = kind === 1
    const res = div ? qdiv(x, y) : qmul(x, y), mag = qabs(res), rec = Q(g2[1], g2[0])
    const steps = div ? [
      S('把除法改成乘以倒數', `${qV(qabs(y))} 的倒數是 ${qV(rec)}。先不看符號，式子變成 ${qV(qabs(x))} × ${qV(rec)}。`, FN(rec), '把分子和分母對調，就是倒數。', `先不看正負號。${qV(qabs(y))} 的倒數是多少？`),
      S('算絕對值', `${qV(qabs(x))} × ${qV(rec)} = ${qV(mag)}。`, FN(mag), '分子乘分子，分母乘分母，能約分就約分。', `${qV(qabs(x))} × ${qV(rec)} 是多少？`),
      S('決定符號，寫出答案', `${why}答案是 ${qV(res)}。`, FN(res), signHint)] : [
      S('算絕對值', `${qV(qabs(x))} × ${qV(qabs(y))} = ${qV(mag)}。`, FN(mag), '分子乘分子，分母乘分母，能約分就約分。', `先不看正負號。${qV(qabs(x))} × ${qV(qabs(y))} 是多少？`),
      S('決定符號，寫出答案', `${why}答案是 ${qV(res)}。`, FN(res), signHint)]
    return { params: { kind, sx, sy, f, g: g2 }, ...item(`${qN(x)} ${div ? '÷' : '×'} ${qN(y)} 是多少？${SUFF}`, steps,
      div ? R(0, '除以一個分數，為什麼可以改成乘以它的倒數？', ['除以一個數，和乘以它的倒數結果相同', '因為分數不能當除數', '倒數比較小'], '例如 6 ÷ 2 = 3，而 6 × 1/2 也是 3。除以一個數，就是乘以它的倒數。負數的除法也是這樣，符號另外決定。')
        : R(1, '乘法的符號怎麼決定？', ['同號得正，異號得負', '用絕對值大的那個數的符號', '只要有負數，積就是負的'], '乘除的符號只看兩個數是同號還是異號。「用絕對值大的數的符號」是加法的規則，不能用在乘法。'),
      ['先決定答案的符號：兩個數同號還是異號？', div ? '除法改成乘以倒數，再算絕對值。' : '再算絕對值：分子乘分子，分母乘分母。'],
      [EN('wrong_sign', '符號錯', qS(qneg(res)), '乘除的符號：同號得正，異號得負。', steps.length - 1),
        EN('not_reciprocal', div ? '沒有用倒數' : '當成除法', qS(div ? qmul(x, y) : qdiv(x, y)), div ? '除以一個分數要乘以它的倒數。這個結果是直接相乘。' : '題目是乘法，不用把第二個數換成倒數。', 0),
        EN('added', '當成加法', qS(qadd(x, y)), '這是兩個數相加的結果。題目不是加法。', 0)]) }
  }
  const div = kind === 3, [xt, yt] = div ? rng.pick(DECDIV) : [rng.pick([2, 3, 4, 5, 6, 7, 8, 12, 15, 25]), rng.pick([2, 3, 4, 6, 7, 8, 9, 11, 12])]
  // Products are kept in hundredths, quotients in tenths, so every value is an exact short decimal.
  const magText = div ? xt / yt : xt * yt / 100, res = (same ? 1 : -1) * magText, x = sx * xt / 10, y = sy * yt / 10
  const shifted = (same ? 1 : -1) * (div ? xt / yt / 10 : xt * yt / 10)
  return { params: { kind, sx, sy, xt, yt }, ...item(`${par(x)} ${div ? '÷' : '×'} ${par(y)} 是多少？${SUFD}`, [
    S('算絕對值', div ? `被除數和除數都乘以 10：${xt / 10} ÷ ${yt / 10} = ${xt} ÷ ${yt} = ${magText}。` : `${xt} × ${yt} = ${xt * yt}。兩個數一共有 2 位小數，所以 ${xt / 10} × ${yt / 10} = ${magText}。`, D(magText), div ? '被除數和除數同時乘以十，變成整數再除。' : '先當成整數相乘，再數兩個數一共有幾位小數。', `先不看正負號。${xt / 10} ${div ? '÷' : '×'} ${yt / 10} 是多少？`),
    S('決定符號，寫出答案', `${why}答案是 ${num(res)}。`, DN(res), signHint)],
  div ? R(0, '被除數和除數都乘以 10，商為什麼不變？', ['兩個數同時變成 10 倍，比的關係沒有變', '因為小數不能當除數', '因為乘以 10 以後數字變大，商也跟著變大'], '被除數和除數同時乘以相同的數（不是 0），商不變。例如 6 ÷ 2 和 60 ÷ 20 都是 3。')
    : same ? R(1, '一個負數乘以一個負數，積為什麼是正的？', ['乘以負數會變成相反數，負數的相反數是正數', '因為兩個負號合起來變成加號', '因為負數比 0 小，兩個相乘會變回比 0 大'], '乘以一個負數，結果是「乘以它的絕對值」的相反數。負數乘以正數是負的，再取相反數，就變成正的。')
      : R(0, '先當成整數相乘以後，為什麼要除以 100？', ['兩個數各是整數的十分之一，合起來是百分之一', '只要是小數的乘法，最後都要除以 100', '整數相乘的結果太大，要縮小才合理'], `${xt / 10} 是 ${xt} 的十分之一，${yt / 10} 是 ${yt} 的十分之一。十分之一乘以十分之一是百分之一，所以 ${xt} × ${yt} 的結果要除以 100。`),
  ['先決定答案的符號：兩個數同號還是異號？', div ? '把被除數和除數同時乘以十，變成整數再除。' : '先當成整數相乘，再點上小數點。'],
  [EN('wrong_sign', '符號錯', -res, '乘除的符號：同號得正，異號得負。', 1),
    EN('point', '小數點位置錯', shifted, div ? '小數點的位置不對。被除數和除數要同時乘以十。' : '小數點的位置不對。再數一次兩個數一共有幾位小數。', 0),
    EN('point_sign', '小數點和符號都錯', -shifted, '小數點的位置和符號都要再檢查。', 0)]) }
})
// Running-change stories. Each has its own ranges, all in tenths: start value, rise, fall.
const DRIFT = [
  { start: [-80, 30], up: [30, 95], down: [40, 120], unit: '℃', text: (s, u, d) => `山上的觀測站，清晨的氣溫是 ${num(s)} ℃。中午比清晨上升 ${u} ℃，晚上又比中午下降 ${d} ℃。晚上的氣溫是幾 ℃？`, names: ['中午的氣溫', '晚上的氣溫'] },
  { start: [-300, -100], up: [25, 80], down: [30, 120], unit: '', text: (s, u, d) => `海平面的高度記成 0，海面下記成負數，單位是公尺。潛水員現在的位置是 ${num(s)}。他先上升 ${u} 公尺，再下降 ${d} 公尺。他最後的位置要記成多少？`, names: ['上升以後的位置', '最後的位置'] },
  { start: [-30, -16], up: [2, 15], down: [3, 20], unit: '', text: (s, u, d) => `水庫的水位用「比滿水位高多少」來記，比滿水位低就記成負數，單位是公尺。星期一記成 ${num(s)}。星期二下雨，水位上升 ${u} 公尺。星期三放水，水位下降 ${d} 公尺。星期三要記成多少？`, names: ['星期二的紀錄', '星期三的紀錄'] }]
T('s1.d2.c', 1, 2, true, rng => {
  const i = rng.int(0, 2), c = DRIFT[i], s = rng.int(...c.start), u = rng.int(...c.up), d = rng.int(...c.down), m = s + u, f = m - d
  return { params: { i, s, u, d }, ...item(`${c.text(s / 10, u / 10, d / 10)}${SUFD}`, [
    S(`上升用加：算出${c.names[0]}`, `${par(s / 10)} + ${u / 10} = ${num(m / 10)}。`, DN(m / 10), '上升是往正的方向，用加法。異號相加，絕對值大的減小的。', `${c.names[0]}是多少？負數的前面寫 -。`),
    S(`下降用減：算出${c.names[1]}`, `${par(m / 10)} − ${d / 10} = ${par(m / 10)} + ${par(-d / 10)} = ${num(f / 10)}。`, DN(f / 10, c.unit), '下降是往負的方向，用減法。減一個數等於加它的相反數。')],
  R(1, '「下降」為什麼可以想成加一個負數？', ['下降是往負的方向變化', '因為下降以後的數都是負數', '因為題目裡最後一個數要用減的'], '上升記成正的變化，下降是相反的方向，記成負的變化。減去下降的量，就等於加上一個負數。'),
  ['上升用加，下降用減。照時間順序一步一步算。', '每一步都先看同號還是異號，再決定符號。'],
  [EN('fall_added', '下降用了加法', (m + d) / 10, '下降要用減的，不是加。', 1),
    EN('rise_subtracted', '上升用了減法', (s - u - d) / 10, '上升要用加的，不是減。', 0),
    EN('first_only', '只算了第一次變化', m / 10, '這是第一次變化以後的結果。後面還有一次下降。', 1),
    EN('wrong_sign', '符號錯', -f / 10, '答案的符號反了。最後一步看哪一個數的絕對值大。', 1)]) }
})
// Mixed operations with one decimal, one fraction and one integer. Decimals and fractions have denominators 2, 4 or 5.
const DECQ = [[5, 10], [15, 10], [25, 10], [2, 10], [4, 10], [6, 10], [8, 10], [12, 10], [25, 100], [75, 100], [125, 100]]
const FRQ = [[1, 2], [3, 2], [1, 4], [3, 4], [5, 4], [2, 5], [3, 5], [4, 5]]
const MIXED = range(0, 3).flatMap(kind => [-1, 1].flatMap(sx => DECQ.flatMap(dx => [-1, 1].flatMap(sy => FRQ.flatMap(fy => (kind < 2 ? [-6, -4, -3, -2, 2, 3, 4, 6] : [-4, -2, 2, 4]).map(z => ({ kind, sx, dx, sy, fy, z })))))))
  .filter(({ kind, sx, dx, sy, fy, z }) => {
    const x = Q(sx * dx[0], dx[1]), y = Q(sy * fy[0], fy[1]), zq = Q(z), mid = kind === 0 ? qmul(y, zq) : kind === 1 ? qadd(x, y) : kind === 2 ? qdiv(y, zq) : qsub(x, y)
    const res = kind === 0 ? qadd(x, mid) : kind === 1 ? qmul(mid, zq) : kind === 2 ? qsub(x, mid) : qdiv(mid, zq)
    const slip = kind === 0 ? qmul(qadd(x, y), zq) : kind === 1 ? qadd(x, qmul(y, zq)) : kind === 2 ? qdiv(qsub(x, y), zq) : qsub(x, qdiv(y, zq))
    return (sx < 0 || sy < 0 || z < 0) && mid[0] !== 0 && res[0] !== 0 && res[1] <= 20 && (slip[0] !== res[0] || slip[1] !== res[1])
  })
T('s1.d3.a', 1, 3, false, rng => {
  const { kind, sx, dx, sy, fy, z } = rng.pick(MIXED), x = Q(sx * dx[0], dx[1]), y = Q(sy * fy[0], fy[1]), zq = Q(z), xd = sx * dx[0] / dx[1]
  const mid = kind === 0 ? qmul(y, zq) : kind === 1 ? qadd(x, y) : kind === 2 ? qdiv(y, zq) : qsub(x, y)
  const res = kind === 0 ? qadd(x, mid) : kind === 1 ? qmul(mid, zq) : kind === 2 ? qsub(x, mid) : qdiv(mid, zq)
  const slip = kind === 0 ? qmul(qadd(x, y), zq) : kind === 1 ? qadd(x, qmul(y, zq)) : kind === 2 ? qdiv(qsub(x, y), zq) : qsub(x, qdiv(y, zq))
  const expr = [`${par(xd)} + ${qN(y)} × ${par(z)}`, `[${par(xd)} + ${qN(y)}] × ${par(z)}`, `${par(xd)} − ${qN(y)} ÷ ${par(z)}`, `[${par(xd)} − ${qN(y)}] ÷ ${par(z)}`][kind]
  const midStep = [
    S('先算乘法', `${qN(y)} × ${par(z)} = ${qV(mid)}。`, FN(mid), '乘法比加法先算。先決定符號，再算絕對值。', `${qN(y)} × ${par(z)} 是多少？`),
    S('先算括號裡的加法', `${qN(x)} + ${qN(y)} = ${qV(mid)}。`, FN(mid), '括號要先算。通分以後，分子帶著正負號相加。', `括號裡的 ${qN(x)} + ${qN(y)} 是多少？`),
    S('先算除法', `${qN(y)} ÷ ${par(z)} = ${qN(y)} × ${qN(Q(1, z))} = ${qV(mid)}。`, FN(mid), '除法比減法先算。除以一個數，等於乘以它的倒數。', `${qN(y)} ÷ ${par(z)} 是多少？`),
    S('先算括號裡的減法', `${qN(x)} − ${qN(y)} = ${qN(x)} + ${qN(qneg(y))} = ${qV(mid)}。`, FN(mid), '括號要先算。減一個數，等於加它的相反數。', `括號裡的 ${qN(x)} − ${qN(y)} 是多少？`)][kind]
  const lastStep = [
    S('再算加法', `${qN(x)} + ${qN(mid)} = ${qV(res)}。`, FN(res), '通分以後，分子帶著正負號相加。'),
    S('再算乘法', `${qN(mid)} × ${par(z)} = ${qV(res)}。`, FN(res), '先決定符號，再算絕對值。'),
    S('再算減法', `${qN(x)} − ${qN(mid)} = ${qN(x)} + ${qN(qneg(mid))} = ${qV(res)}。`, FN(res), '減一個數，等於加它的相反數。'),
    S('再算除法', `${qN(mid)} ÷ ${par(z)} = ${qN(mid)} × ${qN(Q(1, z))} = ${qV(res)}。`, FN(res), '除以一個數，等於乘以它的倒數。')][kind]
  return { params: { kind, sx, dx, sy, fy, z }, ...item(`${expr} 是多少？${SUFF}`, [
    S('把小數換成分數', `${num(xd)} = ${qV(x)}。`, FN(x), '看小數有幾位，寫成分母是十或一百的分數，再約分。', `${num(xd)} 換成分數是多少？`),
    midStep, lastStep],
  kind % 2 ? R(1, '為什麼先算中括號裡面？', ['括號裡的運算要最先算', '因為由左到右，括號剛好在左邊', '因為加減要比乘除先算'], '運算順序：先算括號，再算乘除，最後算加減。有括號時，括號裡不管是加減還是乘除，都要先算。')
    : R(1, `為什麼不先算前面的${kind ? '減法' : '加法'}？`, ['沒有括號時，乘除要比加減先算', '因為後面的數比較小，先算比較快', '因為分數要比小數先算'], '運算順序：先算括號，再算乘除，最後算加減。這一題沒有括號，所以先算乘除。'),
  ['先把小數換成分數，全部用分數算。', '看運算順序：先括號，再乘除，最後加減。', '每算一步，都先決定符號。'],
  [EN('wrong_order', '運算順序錯', qS(slip), kind % 2 ? '括號裡的運算要先算。' : '沒有括號時，乘除要比加減先算。', 1),
    EN('wrong_sign', '符號錯', qS(qneg(res)), '答案的符號反了。每一步都要先決定符號。', 2)]) }
})
// Average of a short record: two negative and two positive entries, in tenths; the last entry is nudged so the mean is exact.
const RECORDS = [
  { neg: [5, 60], pos: [5, 40], unit: '℃', scale: 10, text: v => `氣象站記錄了連續四天清晨的氣溫：${v.join(' ℃、')} ℃。這四天清晨的平均氣溫是幾 ℃？` },
  { neg: [20, 150], pos: [20, 150], unit: '', scale: 1, text: v => `小安記下四個星期的零用錢變化，存入記成正數，花掉記成負數，單位是元：${v.join('、')}。平均每個星期的變化是多少？` },
  { neg: [3, 25], pos: [3, 25], unit: '', scale: 10, text: v => `水庫連續四天的水位變化，上升記成正數，下降記成負數，單位是公分：${v.join('、')}。平均每天的變化是多少？` }]
T('s1.d3.b', 1, 3, true, rng => {
  const i = rng.int(0, 2), c = RECORDS[i], a = rng.int(...c.neg), b = rng.int(...c.neg), p = rng.int(...c.pos), d0 = rng.int(...c.pos)
  // Shifts the last entry by at most 7 so that the total is a non-zero multiple of 4.
  const fix = t => ((4 - ((p + t - a - b) % 4 + 4) % 4) % 4), d1 = d0 + fix(d0), d = p + d1 - a - b === 0 ? d1 + 4 : d1
  const order = rng.pick([[0, 2, 1, 3], [2, 0, 3, 1], [0, 1, 2, 3], [2, 3, 0, 1], [3, 0, 2, 1]]), raw = [-a, -b, p, d], list = order.map(k => raw[k]), k = c.scale
  const ps = p + d, ns = -a - b, total = ps + ns, mean = total / 4
  return { params: { i, list }, ...item(`${c.text(list.map(v => num(v / k)))}${SUFD}`, [
    S('把正數加起來', `${p / k} + ${d / k} = ${ps / k}。`, D(ps / k), '只挑正數相加。', '全部正數的和是多少？'),
    S('把負數加起來', `${par(-a / k)} + ${par(-b / k)} = ${num(ns / k)}。`, DN(ns / k), '只挑負數相加。同號相加，絕對值相加，符號不變。', '全部負數的和是多少？負數的前面寫 -。'),
    S('兩個和相加，得到總和', `${ps / k} + ${par(ns / k)} = ${num(total / k)}。`, DN(total / k), '異號相加：絕對值大的減小的，用絕對值大的那個數的符號。', '四個數的總和是多少？負數的前面寫 -。'),
    S('總和除以 4', `${par(total / k)} ÷ 4 = ${num(mean / k)}。`, DN(mean / k, c.unit), '平均是總和除以個數。先決定符號，再算絕對值。')],
  R(0, '為什麼可以把正數和負數分開加？', ['加法可以交換順序，先加誰都可以', '因為正數比負數大，所以規定要先算正數', '因為負數要全部加完以後，才能變成正數'], '加法有交換律和結合律。改變相加的順序，總和不變。同號的先加在一起，只要做一次異號相加。'),
  ['平均 = 總和 ÷ 個數。', '先算總和：正數一堆、負數一堆，各自相加。', '兩堆的和再相加，最後除以個數。'],
  [EN('not_divided', '沒有除以個數', total / k, '這是總和。平均還要除以個數。', 3),
    EN('all_positive', '全部當成正數', (ps - ns) / 4 / k, '負數不能當成正數來加。', 2),
    EN('wrong_sign', '符號錯', -mean / k, '答案的符號反了。看總和是正的還是負的。', 3)]) }
})

const m1 = ['2.5', '−2.5', '−2/5', '2/5']
B('s1.b1', 1, 1, false, item('−2.5 的相反數是哪一個？', [
  S('想：相反數相加是多少', '一個數和它的相反數相加是 0。', I(0), undefined, '一個數和它的相反數相加，和是多少？'),
  S('選出和 −2.5 相加是 0 的數', '(−2.5) + 2.5 = 0，所以 −2.5 的相反數是 2.5。', C(m1, 0))],
R(1, '2/5 為什麼不是 −2.5 的相反數？', ['相反數只改正負號，數字不變', '因為 2/5 是分數', '因為 2/5 比 2.5 小'], '相反數是只差正負號的數。−2.5 的相反數是 2.5。把分子、分母對調得到的是倒數，不是相反數。'),
['相反數只有正負號不同。', '在數線上，相反數和原來的數到零的距離一樣，方向相反。'],
[E('itself', '選到自己', 1, '這是原來的數。相反數的正負號要相反。', 1),
  E('negative_reciprocal', '選到倒數', 2, '這是它的倒數。相反數的數字不變，只改正負號。', 1),
  E('reciprocal', '倒數再變號', 3, '這個數和原來的數相加不是零。相反數的數字不變，只改正負號。', 1)]))
const m2 = ['(−0.5) + 0.3', '2/3 − 3/4', '(−3/4) ÷ 3', '(−1/2) × (−4)', '(−1.2) ÷ (−0.3)', '0.5 − (−0.5)']
B('s1.b2', 1, 2, false, item('下面哪些算式的結果是負數？不用算出完整的答案，判斷符號就可以。選出全部。', [
  S('比較 2/3 和 3/4', '通分：2/3 = 8/12，3/4 = 9/12。8 比 9 小，所以 2/3 − 3/4 是負數。', I(8), undefined, '2/3 通分成分母 12，分子是多少？'),
  S('每個算式都判斷符號，選出負數', '(−0.5) + 0.3：絕對值大的是負數。(−3/4) ÷ 3：異號得負。這兩個和 2/3 − 3/4 是負數。兩個負數相乘、相除都得正。0.5 − (−0.5) = 0.5 + 0.5，是正數。', M(m2, [0, 1, 2]))],
R(1, '(−1/2) × (−4) 有兩個負號，結果為什麼不是負數？', ['乘法同號得正', '因為 4 的絕對值比較大', '因為負號有兩個，要寫兩次'], '乘除的符號只看同號還是異號。兩個負數同號，相乘得正。'),
['加減：看絕對值大的是正數還是負數。', '乘除：同號得正，異號得負。'],
[E('two_negatives_product', '以為負負相乘得負', [0, 1, 3], '兩個負數相乘，同號得正。另外，還有一個負的結果沒有選到。', 1),
  E('two_negatives_quotient', '以為負負相除得負', [0, 2, 4], '兩個負數相除，同號得正。另外，還有一個負的結果沒有選到。', 1),
  E('minus_negative', '以為減負數會變負', [0, 2, 5], '減一個負數等於加一個正數，結果是正的。另外，還有一個負的結果沒有選到。', 1)]))
const m3 = ['第二步：兩個數同號，要得正', '第一步：倒數寫錯了', '第三步：絕對值算錯了', '沒有錯']
B('s1.b3', 1, 2, true, item('小明算 (−3/4) ÷ (−1/2)。第一步：改成乘以倒數，絕對值是 3/4 × 2。第二步：兩個數都是負的，所以答案是負的。第三步：3/4 × 2 = 3/2，答案是 −3/2。哪一步開始錯？', [
  S('自己算一次絕對值', '1/2 的倒數是 2。3/4 × 2 = 6/4 = 3/2。', F('3/2'), undefined, '3/4 × 2 是多少？'),
  S('檢查符號，找出錯的那一步', '被除數和除數都是負數，同號相除得正。正確答案是 3/2。他在第二步把符號決定錯了。', C(m3, 0))],
R(1, '他可能把哪一個規則用錯了？', ['把同號相加的規則用到除法', '把倒數的規則當成相反數的規則', '把除法的規則當成減法的規則'], '兩個負數「相加」，答案是負的。但乘除的規則是同號得正。他把加法的規則用到除法上了。'),
['三步分開檢查：倒數、符號、絕對值。', '乘除的符號：同號得正，異號得負。'],
[E('reciprocal', '以為倒數寫錯', 1, '二分之一的倒數是二，他沒有寫錯。再檢查符號。', 1),
  E('magnitude', '以為絕對值算錯', 2, '絕對值他算對了。再檢查符號。', 0),
  E('fine', '以為沒有錯', 3, '兩個數都是負的。同號相除，答案的符號是什麼？', 1)]))
B('s1.b4', 1, 3, false, item(`[1.5 − (−1/2)] ÷ (−0.25) 是多少？${SUFI}`, [
  S('先算中括號：減負數改成加正數', '1.5 − (−1/2) = 1.5 + 0.5 = 2。', I(2), undefined, '中括號裡的 1.5 − (−1/2) 是多少？'),
  S('把除數換成分數', '0.25 = 1/4，所以 −0.25 = −1/4。', F('1/4'), undefined, '0.25 換成分數是多少？'),
  S('除以 −1/4，等於乘以 −4', '2 ÷ (−1/4) = 2 × (−4) = −8。', IN(-8))],
R(2, '除以 −1/4，為什麼等於乘以 −4？', ['−1/4 的倒數是 −4', '因為 −1/4 的相反數是 −4', '因為 1/4 的 4 倍是 1'], '除以一個數，等於乘以它的倒數。−1/4 的倒數是 −4，符號不變。'),
['先算中括號裡面。減一個負數，等於加一個正數。', '把小數換成分數，除法改成乘以倒數。'],
[EN('wrong_sign', '符號錯', 8, '正數除以負數，異號得負。', 2),
  EN('bracket', '括號裡當成相減', -4, '中括號裡是減一個負數，要改成加。', 0),
  EN('multiplied', '沒有用倒數', '-1/2', '除以一個分數，要乘以它的倒數，不是直接相乘。', 2)]))

// Remove brackets: the four sign patterns as options; b and c differ so the four values differ.
T('s2.d1', 2, 1, false, rng => {
  const kind = rng.int(0, 2), a = rng.int(50, 200), b = rng.int(5, 95), c = rng.pick(range(5, 95).filter(v => v !== b)), A = a / 10, Bv = b / 10, Cv = c / 10
  const expr = [`${A} − (${Bv} + ${Cv})`, `${A} − (${Bv} − ${Cv})`, `${A} + (${Bv} − ${Cv})`][kind], value = [a - b - c, a - b + c, a + b - c][kind] / 10
  const o = [`${A} − ${Bv} − ${Cv}`, `${A} − ${Bv} + ${Cv}`, `${A} + ${Bv} − ${Cv}`, `${A} + ${Bv} + ${Cv}`], inner = [b + c, b - c, b - c][kind] / 10
  const why = ['括號前面是減號，括號裡的兩個數都要變號：加變成減。', '括號前面是減號，括號裡的兩個數都要變號：減變成加。', '括號前面是加號，直接去掉括號，符號不變。'][kind]
  const wrong = [0, 1, 2, 3].filter(k => k !== kind).map(k => E('pattern_' + k, '符號沒有改對', k,
    kind === 2 ? '括號前面是加號，去掉括號時符號都不用改。' : k === 2 || k === 3 ? '括號前面是減號，括號裡第一個數前面要變成減號。' : '括號前面是減號，括號裡第二個數的符號也要改。', 1))
  return { params: { kind, a, b, c }, ...item(`${expr} 去掉括號以後，是哪一個式子？`, [
    S('先照原來的式子算一次', `括號裡是 ${num(inner)}。${A} ${kind === 2 ? '+' : '−'} ${par(inner)} = ${num(value)}。`, DN(value), '先算括號裡，再和前面的數相加或相減。', '先算括號，原來的式子等於多少？負數的前面寫 -。'),
    S('選出去括號以後結果不變的式子', `${why}${o[kind]} = ${num(value)}，和原來一樣。`, C(o, kind))],
  kind === 2 ? R(1, '括號前面是加號，為什麼符號都不用改？', ['加上一組數，就是把裡面的數照樣加進來', '因為加號的後面不能再放減號', '因為括號裡的第一個數是正的'], '加上 (b − c)，就是加上 b、再減去 c。括號前面是加號時，去掉括號不會改變任何一個數的符號。')
    : R(1, '括號前面是減號，為什麼裡面每個數都要變號？', ['減掉一整組，每個數都要反過來算', '因為減號在同一個式子裡最多只能出現一次', '括號裡的數去掉括號以後全部都變成負數'], '前面的減號就是乘以 −1。用分配律乘進括號，每個數都變成相反數：加的變成減，減的變成加。'),
  ['先看括號前面是加號還是減號。', '前面是減號：括號裡每個數的符號都改。前面是加號：都不改。', '不確定時，先算括號得到答案，再和選項的結果比。'],
  wrong) }
})
// Three addends where the first and the third make a whole number (in tenths).
T('s2.d2.a', 2, 2, false, rng => {
  const neg = rng.int(0, 1) === 1, whole = rng.int(1, 2) * 10, p0 = rng.pick(range(11, whole * 10 - 11).filter(v => v % 10)), r0 = whole * 10 - p0
  const p = neg ? -p0 : p0, r = neg ? -r0 : r0, pair = p + r
  const q0 = rng.pick(range(12, 98).filter(v => v % 10 && (v + p0) % 10 && (v + r0) % 10 && v !== whole * 10 && (v - p0) % 10 && (v - r0) % 10)), q = neg ? q0 : -q0, total = pair + q
  return { params: { p, q, r }, ...item(`${par(p / 10)} + ${par(q / 10)} + ${par(r / 10)} 是多少？用交換律和結合律，先算可以湊成整數的兩個數。${SUFD}`, [
    S('找出相加是整數的兩個數，先算它們的和', `${par(p / 10)} + ${par(r / 10)} = ${num(pair / 10)}。`, IN(pair / 10), '看小數部分：哪兩個數的小數部分合起來剛好是一？它們要同號。', '可以湊成整數的那兩個數，相加是多少？負數的前面寫 -。'),
    S('再加上剩下的數', `${par(pair / 10)} + ${par(q / 10)} = ${num(total / 10)}。`, DN(total / 10), '異號相加：絕對值大的減小的，用絕對值大的那個數的符號。')],
  R(0, '為什麼可以跳過中間的數，先加第一個和第三個？', ['加法可以交換順序，也可以改變先加哪兩個', '因為中間的數和另外兩個數不同號，要最後才算', '因為三個數相加時，規定從兩邊往中間算'], '加法有交換律和結合律：交換相加的順序、改變先加哪兩個，總和都不變。所以可以挑好算的先加。'),
  ['三個數都是相加，可以換順序。', '找小數部分合起來剛好是一的兩個數，它們同號。', '先算這兩個數，再加剩下的那個。'],
  [EN('pair_only', '只加了兩個數', pair / 10, '這是先湊出來的整數。還要加上剩下的那個數。', 1),
    EN('all_magnitudes', '全部當成正數', (p0 + q0 + r0) / 10, '三個數裡有正有負，不能把絕對值全部加起來。', 1),
    EN('wrong_sign', '符號錯', -total / 10, '答案的符號反了。最後一步看哪一個數的絕對值大。', 1)]) }
})
// Distributive law: n × (a/b ± c/d) with n a multiple of both denominators; cases with result 0 are left out.
const SPREAD = [[2, 3], [3, 4], [2, 5], [4, 6], [3, 5], [2, 4], [5, 6], [3, 8]].flatMap(([b, d]) => coprime(b).flatMap(a => coprime(d).flatMap(c => [1, 2].flatMap(k => [-1, 1].flatMap(s => [-1, 1].map(op => ({ b, d, a, c, n: s * k * lcm(b, d), op })))))))
  .filter(({ b, d, a, c, n, op }) => n * a / b + op * n * c / d !== 0 && Math.abs(n) <= 40 && (n < 0 || op < 0))
T('s2.d2.b', 2, 2, false, rng => {
  const { b, d, a, c, n, op } = rng.pick(SPREAD), p1 = n * a / b, p2 = n * c / d, res = p1 + op * p2, sign = op < 0 ? '−' : '+'
  return { params: { b, d, a, c, n, op }, ...item(`用分配律算 ${par(n)} × (${a}/${b} ${sign} ${c}/${d})。${SUFI}`, [
    S(`${par(n)} 乘以第一個分數`, `${par(n)} × ${a}/${b} = ${num(p1)}。`, IN(p1), '先約分：用整數除以分母，再乘以分子。符號另外決定。', `${par(n)} × ${a}/${b} 是多少？負數的前面寫 -。`),
    S(`${par(n)} 乘以第二個分數`, `${par(n)} × ${c}/${d} = ${num(p2)}。`, IN(p2), '先約分：用整數除以分母，再乘以分子。符號另外決定。', `${par(n)} × ${c}/${d} 是多少？負數的前面寫 -。`),
    S(op < 0 ? '兩個積相減' : '兩個積相加', `${par(p1)} ${sign} ${par(p2)} = ${num(res)}。`, IN(res), op < 0 ? '括號裡是減號，所以兩個積相減。減一個數等於加它的相反數。' : '括號裡是加號，所以兩個積相加。')],
  R(1, '括號外面的數，為什麼兩個分數都要乘？', ['括號裡的每一項都是被乘的一部分', '因為兩個分數的分母不一樣，要分開乘才能約分', '因為這樣可以把括號外面的負號消掉'], '分配律：a × (b + c) = a × b + a × c。括號裡的兩個數合起來才是被乘的數，所以每一個都要乘到。'),
  ['括號外面的數，分別乘以括號裡的兩個分數。', '每個乘法都先約分，再決定符號。', '最後照括號裡原來的加號或減號，把兩個積合起來。'],
  [EN('second_not_multiplied', '第二個分數沒有乘', qS(Q(p1 * d + op * c, d)), '括號外面的數也要乘以第二個分數。', 1),
    EN('operator_changed', '加減號用錯', p1 - op * p2, '括號裡原來是加還是減，展開以後要照原來的。', 2),
    EN('wrong_sign', '符號錯', -res, '答案的符號反了。每個積都要先決定符號。', 2)]) }
})
// Money and game stories for "minus a bracket"; each object has its own price or point range.
const SPENT = [
  rng => { const M = rng.pick([500, 1000]), A = 10 * rng.int(18, 38), B = 5 * rng.int(5, 19); return { M, A, B, plus: true, unit: '元', story: who => `${who}帶了 ${M} 元去書店，買了一本 ${A} 元的書和一枝 ${B} 元的自動鉛筆。${who}還剩下多少元？`, inner: '兩樣東西一共花的錢' } },
  rng => { const M = rng.pick([2000, 3000]), A = 10 * rng.int(69, 189), B = 50 * rng.int(1, 6); return { M, A, B, plus: false, unit: '元', story: who => `${who}有 ${M} 元。一件外套的定價是 ${A} 元，${who}用了一張可以少付 ${B} 元的折價券買下它。${who}還剩下多少元？`, inner: '實際付的錢' } },
  rng => { const M = 10 * rng.int(10, 30), A = rng.int(40, 95), B = rng.int(10, 35); return { M, A, B, plus: false, unit: '點', story: () => `遊戲角色有 ${M} 點生命值。怪物打出 ${A} 點傷害，盾牌擋掉其中的 ${B} 點。角色還剩下多少點生命值？`, inner: '真正受到的傷害' } }]
T('s2.d2.c', 2, 2, true, rng => {
  const i = rng.int(0, 2), who = rng.pick(NAMES), { M, A, B, plus, unit, story, inner } = SPENT[i](rng), res = plus ? M - A - B : M - A + B
  const o = [`${M} − ${A} − ${B}`, `${M} − ${A} + ${B}`, `${M} + ${A} − ${B}`, `${M} + ${A} + ${B}`], right = plus ? 0 : 1, expr = `${M} − (${A} ${plus ? '+' : '−'} ${B})`
  return { params: { i, who: i === 2 ? '' : who, M, A, B }, ...item(`${story(who)}括號裡先寫${inner}，列成 ${expr}，再去括號計算。寫整數，不用寫單位。`, [
    S('去掉括號', `括號前面是減號，括號裡的兩個數都要變號。${expr} = ${o[right]}。`, C(o, right), '括號前面是減號時，括號裡每個數的符號都要改。', `${expr} 去括號以後是哪一個式子？`),
    S('由左到右算出答案', `${M} − ${A} = ${M - A}，${M - A} ${plus ? '−' : '+'} ${B} = ${res}。`, I(res, unit))],
  plus ? R(0, '去括號以後，為什麼兩樣東西的價錢都用減的？', ['兩樣東西的錢都是從原來的錢裡花掉的', '因為第二樣東西比第一樣便宜', '因為括號裡是加號，去括號以後還是加號'], '減掉兩樣東西合起來的錢，就是先減掉第一樣、再減掉第二樣。−(a + b) = −a − b。')
    : R(0, `去括號以後，${B} 的前面為什麼變成加號？`, ['少扣掉的部分，要加回來', '因為它比前面的數小', '因為括號裡的數都要變成正的'], `如果直接減 ${A}，就多減了 ${B}。所以要把 ${B} 加回來。−(a − b) = −a + b。`),
  ['括號裡是要減掉的量。括號前面是減號。', '去括號時，括號裡每個數的符號都要改變。', '去括號以後，由左到右算。'],
  [E('second_sign', '第二個數沒有變號', plus ? M - A + B : M - A - B, '括號前面是減號，括號裡第二個數的符號也要改。', 0),
    E('first_only', '只減了第一個數', M - A, '這只減了第一個數。括號裡還有第二個數要處理。', 1),
    E('bracket_only', '只算了括號', plus ? A + B : A - B, '這是括號裡的結果。還要用原來的量去減。', 1)]) }
})
// Reverse distributive law. Decimal common factors (tenths) with addends that sum to a round number, or a fraction with addends that sum to a multiple of its denominator.
const COMMON = [25, 12, 36, 45, 75, 15, 24, 35]
T('s2.d3.a', 2, 3, false, rng => {
  const frac = rng.int(0, 2) === 0, neg = rng.int(0, 1) === 1
  if (frac) {
    const [n, d] = rng.pick([[3, 4], [5, 6], [7, 8], [2, 3], [4, 5], [5, 8]]), k = rng.int(1, 3), b = rng.int(2, 9), a = b + k * d, f = Q(neg ? -n : n, d), res = f[0] * k
    return { params: { frac, n: f[0], d, a, b }, ...item(`${qN(f)} × ${a} − ${qN(f)} × ${b} 是多少？兩個乘法有相同的數，先用分配律合起來再算。${SUFI}`, [
      S('把相同的數提出來，先算括號裡', `${qN(f)} × ${a} − ${qN(f)} × ${b} = ${qN(f)} × (${a} − ${b})。括號裡是 ${a - b}。`, I(a - b), '相同的那個分數寫在括號外面。括號裡是另外兩個數相減。', '把相同的數提出來以後，括號裡相減是多少？'),
      S('乘以相同的那個數', `${qN(f)} × ${a - b} = ${num(res)}。`, IN(res), '先約分：用括號的結果除以分母，再乘以分子。最後決定符號。')],
    R(0, '為什麼可以把兩個乘法合成一個？', ['兩項都乘了同一個數，可以反過來用分配律', '因為兩個乘法中間是減號，減號兩邊可以抵銷', '因為分數的乘法可以先加減再乘'], '分配律 a × b − a × c = a × (b − c) 可以從右邊算到左邊，也可以從左邊算到右邊。兩項都有相同的數時，合起來通常比較好算。'),
    ['兩個乘法裡，哪一個數是相同的？', '把相同的數寫在括號外面，括號裡是另外兩個數相減。', '先算括號，再乘。'],
    [EN('first_product', '只算了第一個乘法', qS(qmul(f, Q(a))), '這是第一個乘法的積。還要減掉第二個乘法的積。', 1),
      EN('bracket_only', '只算了括號', a - b, '這是括號裡的結果。還要乘以相同的那個數。', 1),
      EN('wrong_sign', '符號錯', -res, '答案的符號反了。相同的那個數是正的還是負的？', 1)]) }
  }
  const c0 = rng.pick(COMMON), c = neg ? -c0 : c0, sum = rng.pick([10, 20]), a = rng.int(sum + 2, sum + 9), b = sum - a, res = c * sum / 10
  return { params: { frac, c, a, b }, ...item(`${par(c / 10)} × ${a} + ${par(c / 10)} × ${par(b)} 是多少？兩個乘法有相同的數，先用分配律合起來再算。${SUFI}`, [
    S('把相同的數提出來，先算括號裡', `${par(c / 10)} × ${a} + ${par(c / 10)} × ${par(b)} = ${par(c / 10)} × [${a} + ${par(b)}]。括號裡是 ${sum}。`, I(sum), '相同的那個小數寫在括號外面。括號裡是另外兩個數相加。', '把相同的數提出來以後，括號裡相加是多少？'),
    S('乘以相同的那個數', `${par(c / 10)} × ${sum} = ${num(res)}。`, IN(res), '用括號裡的和去乘那個小數。最後決定符號。')],
  R(1, '合起來以後，為什麼變得好算？', ['括號裡湊成整十，只要乘一次', '因為小數乘法不可以分開算兩次', '因為負數和正數相加以後都會變成 10'], `括號裡的兩個數相加剛好是 ${sum}。一個小數乘以 ${sum} 很好算，不用做兩次小數乘法。`),
  ['兩個乘法裡，哪一個數是相同的？', '把相同的數寫在括號外面，括號裡是另外兩個數相加。', '先算括號，再乘。'],
  [EN('first_product', '只算了第一個乘法', c * a / 10, '這是第一個乘法的積。還要加上第二個乘法的積。', 1),
    EN('bracket_only', '只算了括號', sum, '這是括號裡的結果。還要乘以相同的那個數。', 1),
    EN('wrong_sign', '符號錯', -res, '答案的符號反了。相同的那個數是正的還是負的？', 1)]) }
})
// Find-and-fix homework: a bracket removed wrongly (kinds 0, 1) or a factor not distributed (kind 2). Values in tenths.
T('s2.d3.b', 2, 3, true, rng => {
  const kind = rng.int(0, 2), who = rng.pick(NAMES), a = rng.int(60, 200), b = rng.int(15, 55), c = rng.pick(range(5, 45).filter(v => v !== b && v % 10)), n = rng.int(2, 6), t = v => v / 10
  const orig = [`${t(a)} − (${t(b)} − ${t(c)})`, `${t(a)} − (${t(b)} + ${t(c)})`, `${n} × (${t(b)} + ${t(c)})`][kind]
  const bad = [`${t(a)} − ${t(b)} − ${t(c)}`, `${t(a)} − ${t(b)} + ${t(c)}`, `${n} × ${t(b)} + ${t(c)}`][kind]
  const badValue = [a - b - c, a - b + c, n * b + c][kind], good = [a - b + c, a - b - c, n * b + n * c][kind], term = [c, -c, n * c][kind]
  const goodExpr = [`${t(a)} − ${t(b)} + ${t(c)}`, `${t(a)} − ${t(b)} − ${t(c)}`, `${n} × ${t(b)} + ${n} × ${t(c)}`][kind]
  const why = ['括號前面是減號，括號裡的 −' + t(c) + ' 要變成 +' + t(c) + '。', '括號前面是減號，括號裡的 +' + t(c) + ' 要變成 −' + t(c) + '。', `${n} 也要乘以括號裡的第二個數：${n} × ${t(c)} = ${t(n * c)}。`][kind]
  return { params: { kind, who, a: kind === 2 ? 0 : a, b, c, n: kind === 2 ? n : 0 }, ...item(`${who}的作業寫著：${orig} = ${bad} = ${num(t(badValue))}。這裡有一個地方寫錯了。正確的答案是多少？${SUFD}`, [
    S('找出寫錯的那一項，寫出正確的值', `${why}`, DN(t(term)), kind === 2 ? '括號外面的數，要乘以括號裡的每一個數。' : '括號前面是減號時，括號裡每個數的符號都要改。', kind === 2 ? '最後一項應該是多少？' : '最後一項：加就寫正數，減就寫負數。應該是多少？'),
    S('用正確的式子重算', `${goodExpr} = ${num(t(good))}。`, DN(t(good)), '照改正以後的式子，由左到右算。')],
  kind === 2 ? R(0, `${who}把哪一個規律用錯了？`, ['分配律：括號裡的每個數都要乘', '交換律：乘法的前後順序可以交換', '結合律：可以改變先算哪兩個'], '分配律是 a × (b + c) = a × b + a × c。括號裡的兩個數都要乘以外面的數，不能只乘第一個。')
    : R(0, '去括號時，哪些數的符號要改？', ['括號裡的每一個數', '只有括號裡的第一個數', '只有括號裡的最後一個數'], '括號前面是減號，就是整組都要減掉。括號裡的每一個數都變成相反的符號，不是只改其中一個。'),
  ['把他寫的第二個式子和原來的式子一項一項對照。', kind === 2 ? '括號外面的數乘了幾個數？應該乘幾個？' : '括號前面是減號。括號裡每個數的符號有沒有都改？', '改正以後重新算一次。'],
  [EN('as_written', '照他的寫法算', t(badValue), '這是他原來的答案。他的第二個式子有一項寫錯了。', 0),
    EN('term_only', '只寫了改正的那一項', t(term), '這是改正以後的那一項。還要把整個式子重算。', 1),
    kind === 2 ? EN('first_product', '只算了第一個乘法', t(n * b), '這只算了第一個乘法。括號裡的第二個數也要乘，再加進去。', 1) : EN('first_two', '只算了前兩個數', t(a - b), '這只算了前兩個數。最後一項也要算進去。', 1)]) }
})

const n1 = ['(−2.5) + 4 = 4 + (−2.5)', '(3 + 4) + 5 = 3 + (4 + 5)', '2 × (3 + 4) = 2 × 3 + 2 × 4', '5 − 3 = 3 − 5']
B('s2.b1', 2, 1, false, item('下面哪一個式子是加法交換律的例子？', [
  S('算出 5 − 3 和 3 − 5', '5 − 3 = 2，3 − 5 = −2。兩個結果不同，所以減法不能交換。', IN(-2), undefined, '3 − 5 是多少？負數的前面寫 -。'),
  S('選出只交換相加順序的式子', '(−2.5) + 4 和 4 + (−2.5) 只是把兩個數的前後順序對調，結果都是 1.5。這是加法交換律。', C(n1, 0))],
R(1, '(3 + 4) + 5 = 3 + (4 + 5) 為什麼不是交換律？', ['數的順序沒變，只改了先加誰', '因為兩邊實際算出來的結果並不相等', '因為只要有括號的式子，用的都是分配律'], '這個式子裡 3、4、5 的順序沒有變，改變的是括號的位置，也就是先算哪兩個。這是結合律。'),
['交換律：兩個數的前後順序對調。', '結合律：順序不變，改變先算哪兩個。分配律：括號外的數乘進括號。'],
[E('associative', '選到結合律', 1, '這個式子的數沒有換順序，只改了括號的位置，是結合律。', 1),
  E('distributive', '選到分配律', 2, '這個式子把括號外的數乘進括號，是分配律。', 1),
  E('subtraction', '以為減法可以交換', 3, '這個式子的兩邊不相等。減法不能交換。', 0)]))
const n2 = ['−(4 + 2.5) = −4 − 2.5', '−(4 − 2.5) = −4 + 2.5', '8 − (3 − 1) = 8 − 3 − 1', '3 × (2 + 1/3) = 3 × 2 + 1/3', '6 ÷ 2 = 2 ÷ 6']
B('s2.b2', 2, 2, false, item('下面哪些等式是對的？選出全部。', [
  S('算出 8 − (3 − 1)', '先算括號：3 − 1 = 2。8 − 2 = 6。', I(6), undefined, '8 − (3 − 1) 是多少？'),
  S('算出 8 − 3 − 1，再檢查其他等式', '8 − 3 − 1 = 4，和 6 不相等，所以第三個等式不對。前兩個等式去括號時每個數都變號，是對的。3 × (2 + 1/3) = 7，但 3 × 2 + 1/3 不是 7。6 ÷ 2 = 3，2 ÷ 6 = 1/3，也不相等。', M(n2, [0, 1]))],
R(1, '怎麼檢查一個等式對不對？', ['兩邊分別算出來，看結果是否相等', '看兩邊用到的數字是不是一樣', '看兩邊的加號和減號個數是否相同'], '等號兩邊的值要相同。兩邊各自照運算順序算一次，結果一樣，等式才是對的。'),
['等號兩邊各算一次，比比看。', '括號前面是負號時，括號裡每個數的符號都要改。'],
[E('second_sign', '去括號只改一個符號', [0, 2], '有一個等式去括號時，最後一個數的符號沒有改。另外，還有一個對的沒有選到。', 1),
  E('not_distributed', '分配律只乘一個數', [0, 3], '有一個等式的括號外面的數，只乘了括號裡的第一個數。另外，還有一個對的沒有選到。', 1),
  E('division_swapped', '以為除法可以交換', [1, 4], '除法不能交換前後順序。另外，還有一個對的沒有選到。', 1)]))
const n3 = ['把 4 提出來：4 × (79.5 + 20.5)', '先算括號：79.5 + 20.5 = 100', '算出 4 × 100 = 400', '列式：4 × 79.5 + 4 × 20.5']
B('s2.b3', 2, 2, true, item('一家 4 個人出國旅行，參加當地的一日遊。每個人的門票是 79.5 美元，餐費是 20.5 美元。用分配律算一共要幾美元。把四個步驟排成正確的順序。', [
  S('算出一個人要幾美元', '79.5 + 20.5 = 100。', I(100), undefined, '一個人的門票和餐費一共幾美元？'),
  S('排出全部順序', '先照題意列式：4 × 79.5 + 4 × 20.5。兩個乘法都有 4，把 4 提出來。先算括號得到 100，最後 4 × 100 = 400。', O(n3, [3, 0, 1, 2]))],
R(1, '為什麼要把 4 提出來？', ['括號裡剛好湊成 100', '因為 4 是偶數，要先提出來', '因為門票和餐費不能分開計算'], '79.5 + 20.5 剛好是 100。把 4 提出來以後，只要算 4 × 100，不用做兩次小數乘法。'),
['先有算式，才能改寫。', '把相同的數提出來以後，先算括號，最後才乘。'],
[E('bracket_before_factor', '還沒提出來就算括號', [3, 1, 0, 2], '要先把相同的數提出來，才會出現括號。', 1),
  E('formula_late', '沒有先列式', [0, 3, 1, 2], '要先照題意列出算式，才能把相同的數提出來。', 1)]))
B('s2.b4', 2, 3, false, item(`用分配律算 (−24) × (1/2 − 2/3 + 3/4)。${SUFI}`, [
  S('(−24) 乘以 1/2', '(−24) × 1/2 = −12。', IN(-12), undefined, '(−24) × 1/2 是多少？負數的前面寫 -。'),
  S('(−24) 乘以 2/3', '(−24) × 2/3 = −16。', IN(-16), undefined, '(−24) × 2/3 是多少？負數的前面寫 -。'),
  S('(−24) 乘以 3/4', '(−24) × 3/4 = −18。', IN(-18), undefined, '(−24) × 3/4 是多少？負數的前面寫 -。'),
  S('照括號裡的符號合起來', '(−12) − (−16) + (−18) = −12 + 16 − 18 = −14。', IN(-14))],
R(3, '第二個積前面是減號。減 (−16) 要怎麼算？', ['改成加它的相反數 16', '還是減 16，前面的符號不用改', '改成加 (−16)，數字和符號都不變'], '減一個數，等於加它的相反數。−16 的相反數是 16，所以 −(−16) 變成 +16。'),
['括號外面的數，要乘以括號裡的每一個分數。', '三個積算好以後，照括號裡原來的加減號合起來。', '減一個負數，等於加一個正數。'],
[EN('minus_kept', '減負數沒有變加', -46, '減一個負數，要改成加一個正數。', 3),
  EN('wrong_sign', '符號錯', 14, '答案的符號反了。括號外面的數是負的，每個積都是負的。', 3),
  EN('last_subtracted', '最後一個積用了減法', 22, '括號裡第三個分數前面是加號，展開以後也要用加的。', 3)]))

X(1, rng => {
  const t0 = -rng.int(15, 80), up = rng.int(85, 140), noon = t0 + up, night = -rng.int(5, 45), down = noon - night, h = rng.pick([500, 1000, 1500, 2000]), drop = 6 * h / 100, top = night - drop, t = v => v / 10
  const low = Math.min(t0, night), gap = noon - low
  const first = item(`第 1 步。山腳的露營區，清晨的氣溫是 ${num(t(t0))} ℃。中午比清晨上升 ${t(up)} ℃。中午的氣溫是幾 ℃？${SUFD}`, [
    S('看兩個數是同號還是異號', `清晨是負數，上升的量是正數，是異號。絕對值：${t(up)} − ${t(-t0)} = ${t(noon)}。`, D(t(noon)), '先不看正負號，用絕對值大的減小的。', '先不看正負號，絕對值大的減小的是多少？'),
    S('決定符號，寫出中午的氣溫', `絕對值大的是 ${t(up)}，是正數。中午是 ${t(noon)} ℃。`, DN(t(noon), '℃'))],
  R(1, '答案為什麼是正的？', ['上升的量比較多，抵銷以後還有剩', '因為中午的氣溫不管在哪裡都在零度以上', '因為上升用加法'], `清晨比 0 ℃ 低 ${t(-t0)} ℃。上升 ${t(up)} ℃ 時，先用掉 ${t(-t0)} ℃ 回到 0 ℃，剩下的量就是零上的度數。`),
  ['上升用加法。', '異號相加：絕對值大的減小的，用絕對值大的那個數的符號。'],
  [EN('magnitudes_added', '絕對值相加', t(up - t0), '異號相加要用絕對值大的減小的，不是相加。', 0), EN('wrong_sign', '符號錯', -t(noon), '絕對值大的是上升的量，答案是正的。', 1)])
  const second = item(`第 2 步。中午是 ${t(noon)} ℃。晚上比中午下降 ${t(down)} ℃。晚上的氣溫是幾 ℃？${SUFD}`, [
    S('把下降寫成加一個負數', `下降 ${t(down)} ℃，就是加上 ${num(t(-down))}。式子是 ${t(noon)} + ${par(t(-down))}。`, DN(t(-down)), '下降是往負的方向。減一個數，等於加它的相反數。', '下降的量寫成要加的數，是多少？負數的前面寫 -。'),
    S('算出晚上的氣溫', `${t(noon)} + ${par(t(-down))} = ${num(t(night))}。晚上是 ${num(t(night))} ℃。`, DN(t(night), '℃'))],
  R(0, '下降為什麼用減法？', ['下降以後的氣溫比原來低', '因為晚上的氣溫一定都是負數', '因為題目裡後面出現的數要用減的'], '下降表示變低。原來的氣溫減去下降的量，就是後來的氣溫。'),
  ['下降用減法，也可以想成加一個負數。', '先看同號還是異號，再決定符號。'],
  [EN('added', '下降用了加法', t(noon + down), '下降要用減的，不是加。', 0), EN('wrong_sign', '符號錯', -t(night), '答案的符號反了。看哪一個數的絕對值大。', 1)])
  const third = item(`第 3 步。這一天清晨是 ${num(t(t0))} ℃，中午是 ${t(noon)} ℃，晚上是 ${num(t(night))} ℃。最高氣溫比最低氣溫高幾 ℃？${SUFD}`, [
    S('找出最低的氣溫', `${num(t(t0))} 和 ${num(t(night))} 裡，比較小的是 ${num(t(low))}。最低是 ${num(t(low))} ℃。`, DN(t(low)), '負數裡，絕對值大的比較小。', '三個氣溫裡，最低的是多少？負數的前面寫 -。'),
    S('最高減最低', `${t(noon)} − ${par(t(low))} = ${t(noon)} + ${t(-low)} = ${t(gap)}。`, D(t(gap), '℃'))],
  R(1, '減一個負數，為什麼變成加？', ['減一個數等於加它的相反數', '因為溫差不能用減法算', '因為兩個負號會抵銷'], `${num(t(low))} 的相反數是 ${t(-low)}。減 ${num(t(low))} 等於加 ${t(-low)}。從零下 ${t(-low)} ℃ 到零上 ${t(noon)} ℃，要先升 ${t(-low)} ℃ 到 0 ℃，再升 ${t(noon)} ℃。`),
  ['溫差 = 最高 − 最低。', '最低的是負數。減一個負數，等於加它的相反數。'],
  [EN('magnitudes_subtracted', '絕對值相減', Math.abs(t(noon + low)), '最低氣溫是負數。減一個負數要變成加。', 1), EN('other_low', '用了另一個負數', t(noon - Math.max(t0, night)), '這不是最低的氣溫。兩個負數裡，絕對值大的才比較低。', 0)])
  const fourth = item(`第 4 步。晚上露營區是 ${num(t(night))} ℃。山頂比露營區高 ${h} 公尺。每升高 100 公尺，氣溫大約下降 0.6 ℃。晚上山頂的氣溫大約是幾 ℃？${SUFD}`, [
    S('算出山頂比露營區低幾 ℃', `${h} ÷ 100 = ${h / 100}，0.6 × ${h / 100} = ${t(drop)}。山頂低 ${t(drop)} ℃。`, D(t(drop)), '先算升高了幾個一百公尺，再乘以每一百公尺下降的度數。', '山頂的氣溫比露營區低幾 ℃？'),
    S('露營區的氣溫減掉這個量', `${par(t(night))} − ${t(drop)} = ${par(t(night))} + ${par(t(-drop))} = ${num(t(top))}。`, DN(t(top), '℃'))],
  R(1, `${night < 0 ? '兩個負數相加' : '最後一步'}，符號怎麼決定？`, night < 0 ? ['同號相加，符號不變', '負負得正，答案是正的', '用寫在前面那個數的符號'] : ['用絕對值大的那個數的符號', '有減法，答案就是負的', '用寫在前面那個數的符號'], night < 0 ? '露營區已經在零下，山頂又更低。兩個負數相加，絕對值相加，答案還是負的。「負負得正」是乘除的規則。' : '這是異號相加。絕對值大的減小的，再用絕對值大的那個數的符號。'),
  ['先算一共下降幾 ℃：升高幾個一百公尺，就下降幾次。', '下降用減法，也就是加一個負數。'],
  [EN('rose', '下降用了加法', t(night + drop), '越高的地方氣溫越低，要用減的。', 1), EN('drop_only', '只寫下降的量', t(drop), '這是山頂比露營區低的度數。還要從露營區的氣溫減掉。', 1), EN('one_step', '只降了一次', t(night - 6), '每升高一百公尺就要降一次，不是只降一次。', 0)])
  return { params: { t0, up, down, h }, context: `一家人去山腳的露營區。清晨的氣溫是 ${num(t(t0))} ℃。`, items: [[1, first], [1, second], [1, third], [1, fourth]] }
})
// Running log against a daily goal: three differences in eighths; negative means below the goal.
const EIGHTHS = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11]
const LOGS = [8, 10, 12].flatMap(den => EIGHTHS.flatMap(e1 => EIGHTHS.flatMap(e2 => [-9, -7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 9].map(e3 => [den, e1, -e2, e3]))))
  .filter(([den, e1, e2, e3]) => e1 % den && e2 % den && (e1 + e2) % den !== 0 && (e1 + e2 + e3) % 3 === 0 && (e1 + e2 + e3) % den !== 0)
X(2, rng => {
  const goal = rng.pick([2, 3, 4]), [den, e1, e2, e3] = rng.pick(LOGS), who = rng.pick(NAMES)
  const d1 = Q(e1, den), d2 = Q(e2, den), d3 = Q(e3, den), two = qadd(d1, d2), three = qadd(two, d3), mean = qdiv(three, Q(3)), all = qadd(Q(3 * goal), three)
  const first = item(`第 1 步。${who}每天的目標是跑 ${goal} 公里，並記下每天和目標的差，多跑記成正數，少跑記成負數，單位是公里。星期一是 ${qV(d1)}，星期二是 ${qV(d2)}。這兩天合起來，和目標差多少？${SUFF}`, [
    S(`兩個分數都用 ${den} 當分母，分子帶著正負號相加`, `${qN(d1)} = ${par(e1)}/${den}，${qN(d2)} = ${par(e2)}/${den}。分子相加：${par(e1)} + ${par(e2)} = ${num(e1 + e2)}。`, IN(e1 + e2), '先把兩個分數的分母變成一樣，再照正負數的加法把分子相加。', `兩個分數都用 ${den} 當分母。兩個分子帶著正負號相加是多少？`),
    S('寫出答案，能約分就約分', `${num(e1 + e2)}/${den}${two[1] === den ? '' : ' = ' + qV(two)}。答案是 ${qV(two)}。`, FN(two))],
  // Monday is always above the goal and Tuesday below it; the two-day sum can have either sign.
  e1 + e2 < 0 ? R(1, '答案是負數，代表什麼意思？', ['兩天合起來比目標少跑', '兩天都沒有達到目標', '第二天比第一天跑得多'], '多跑記成正，少跑記成負。兩天的差相加是負數，表示合起來比兩天的目標少。其中一天可以是多跑的。')
    : R(1, '答案是正數，代表什麼意思？', ['兩天合起來比目標多跑', '兩天都超過了目標', '第二天比第一天跑得多'], '多跑記成正，少跑記成負。兩天的差相加是正數，表示合起來比兩天的目標多。其中一天可以是少跑的。'),
  ['兩天的差相加。', '先通分，分子帶著正負號相加。'],
  [EN('wrong_sign', '符號錯', qS(qneg(two)), '答案的符號反了。看哪一個分數的絕對值大。', 1), EN('magnitudes_added', '絕對值相加', qS(qadd(qabs(d1), qabs(d2))), '一正一負相加，要用絕對值大的減小的。', 1), EN('magnitudes_added_negative', '絕對值相加再加負號', qS(qneg(qadd(qabs(d1), qabs(d2)))), '一正一負相加，要用絕對值大的減小的。', 1)])
  const second = item(`第 2 步。前兩天合起來是 ${qV(two)}。星期三和目標的差是 ${qV(d3)}。三天合起來，和目標差多少？${SUFF}`, [
    S(`兩個分數都用 ${den} 當分母，分子帶著正負號相加`, `${qN(two)} = ${par(e1 + e2)}/${den}，${qN(d3)} = ${par(e3)}/${den}。分子相加：${par(e1 + e2)} + ${par(e3)} = ${num(e1 + e2 + e3)}。`, IN(e1 + e2 + e3), '先把兩個分數的分母變成一樣，再照正負數的加法把分子相加。', `兩個分數都用 ${den} 當分母。兩個分子帶著正負號相加是多少？`),
    S('寫出答案，能約分就約分', `${num(e1 + e2 + e3)}/${den}${three[1] === den ? '' : ' = ' + qV(three)}。答案是 ${qV(three)}。`, FN(three))],
  R(1, '為什麼可以直接用第 1 步的結果？', ['加法先加哪兩個都可以', '因為第三天的差比較小', '因為三個分數的分母都一樣'], '三個數相加，先算前兩個，再加第三個，這是照順序算。結合律告訴我們，換成先加後兩個，結果也相同。'),
  ['用上一步的結果，再加上第三天的差。', '先通分，分子帶著正負號相加。'],
  [EN('wrong_sign', '符號錯', qS(qneg(three)), '答案的符號反了。看哪一個分數的絕對值大。', 1), EN('third_flipped', '第三天的符號用反', qS(qsub(two, d3)), '第三天的差要照它原來的正負號加進去。', 1)])
  const third = item(`第 3 步。三天合起來，和目標的差是 ${qV(three)}，單位是公里。平均每天和目標差多少？${SUFF}`, [
    S('除以 3 改成乘以 1/3，先算絕對值', `${qV(qabs(three))} × 1/3 = ${qV(qabs(mean))}。`, FN(qabs(mean)), '除以三，就是乘以三分之一。分母乘以三，再約分。', `先不看正負號。${qV(qabs(three))} ÷ 3 是多少？`),
    S('決定符號，寫出答案', `${three[0] < 0 ? '負數除以正數，異號得負' : '正數除以正數，同號得正'}。答案是 ${qV(mean)}。`, FN(mean))],
  R(1, '除以 3 以後，符號為什麼不變？', ['3 是正數，除以正數不改變符號', '因為平均的絕對值一定和總和一樣大', '因為 3 是奇數，奇數不會改變符號'], '除法的符號：同號得正，異號得負。除數 3 是正的，所以商的符號和被除數相同。'),
  ['平均 = 總和 ÷ 天數。', '除以一個整數，等於乘以它的倒數。'],
  [EN('wrong_sign', '符號錯', qS(qneg(mean)), '除以正數，符號和原來相同。', 1), EN('multiplied', '乘以三', qS(qmul(three, Q(3))), '平均要除以天數，不是乘。', 0), EN('not_divided', '沒有除', qS(three), '這是三天合起來的差。還要除以天數。', 0)])
  const fourth = item(`第 4 步。目標是每天 ${goal} 公里。三天合起來，和目標的差是 ${qV(three)}，單位是公里。${who}這三天實際一共跑了多少公里？${SUFF}`, [
    S('算出三天的目標', `${goal} × 3 = ${3 * goal}。`, I(3 * goal), '每天的目標乘以天數。', '三天的目標一共是幾公里？'),
    S('目標加上三天的差', `${3 * goal} + ${qN(three)} = ${qV(all)}。`, FN(all))],
  R(1, '為什麼是「加上」三天的差？', ['差是「實際 − 目標」，所以實際 = 目標 + 差', '因為距離都是正數，只能用加的', '因為差是負數時要變成正數再加'], '多跑記成正，少跑記成負，所以差 = 實際 − 目標。反過來，實際 = 目標 + 差。差是負數時，加上去就會變少。'),
  ['先算三天的目標。', '實際 = 目標 + 差。差是負數時，照正負數的加法算。'],
  [EN('flipped', '差的符號用反', qS(qsub(Q(3 * goal), three)), '差要照它原來的正負號加進去。', 1), EN('one_day', '只用一天的目標', qS(qadd(Q(goal), three)), '目標要用三天合起來的。', 0), EN('goal_only', '只寫了目標', 3 * goal, '這是三天的目標。還要加上和目標的差。', 1)])
  return { params: { goal, den, e1, e2, e3, who }, context: `${who}每天的目標是跑 ${goal} 公里，並記下每天和目標的差：多跑記成正數，少跑記成負數。`, items: [[1, first], [1, second], [1, third], [1, fourth]] }
})
// Quiz game: +2.5 for a right answer, −1.5 for a wrong one; two rounds with the same number of wrong answers.
const GAMES = range(2, 9).flatMap(a => range(4, 12).flatMap(b => range(3, 12).map(c => [a, b, c]))).filter(([a, b, c]) => (a + c) % 2 === 0 && c !== a && 5 * a !== 3 * b && 5 * (a + c) !== 6 * b)
X(3, rng => {
  const [a, b, c] = rng.pick(GAMES), r1 = 25 * a - 15 * b, right = 25 * (a + c), wrongAll = 30 * b, total = right - wrongAll, t = v => v / 10
  const first = item(`第 1 步。搶答遊戲的規則：答對一題得 2.5 分，答錯一題得 −1.5 分。第一回合答對 ${a} 題、答錯 ${b} 題。第一回合的得分是多少？${SUFD}`, [
    S('算出答對的得分', `2.5 × ${a} = ${t(25 * a)}。`, D(t(25 * a)), '答對一題的分數乘以答對的題數。', '答對的題目一共得幾分？'),
    S('算出答錯的得分', `(−1.5) × ${b} = ${num(t(-15 * b))}。`, DN(t(-15 * b)), '負數乘以正數，異號得負。', '答錯的題目一共得幾分？負數的前面寫 -。'),
    S('兩個得分相加', `${t(25 * a)} + ${par(t(-15 * b))} = ${num(t(r1))}。`, DN(t(r1), '分'))],
  R(1, '答錯的得分為什麼是負數？', ['負數乘以正數，異號得負', '因為答錯的題數比較多', '因為乘法要用絕對值大的數的符號'], `答錯一題是 −1.5 分。${b} 題就是 ${b} 個 −1.5 相加，所以是負的。`),
  ['答對和答錯分開算，再相加。', '答錯的得分是負數乘以正數。'],
  [EN('wrong_added', '答錯當成加分', t(25 * a + 15 * b), '答錯一題是負的分數，不能當成加分。', 1), EN('right_only', '只算答對的', t(25 * a), '這是答對的得分。還要加上答錯的得分。', 2), EN('wrong_sign', '符號錯', -t(r1), '答案的符號反了。看哪一個得分的絕對值大。', 2)])
  const second = item(`第 2 步。第二回合答對 ${c} 題，答錯的題數和第一回合一樣。兩個回合答對的題目，一共得幾分？用分配律：2.5 × ${a} + 2.5 × ${c} = 2.5 × (${a} + ${c})。${SUFD}`, [
    S('先算括號裡', `${a} + ${c} = ${a + c}。兩個回合一共答對 ${a + c} 題。`, I(a + c), '把兩個回合答對的題數加起來。', '兩個回合一共答對幾題？'),
    S('乘以 2.5', `2.5 × ${a + c} = ${t(right)}。`, D(t(right), '分'))],
  R(0, '為什麼可以把兩個回合的題數先加起來？', ['每一題的分數相同，可以反過來用分配律', '因為兩個回合答錯的題數一樣', '因為加法要比乘法先算'], `兩個回合答對一題都是 2.5 分。2.5 × ${a} + 2.5 × ${c} 有相同的 2.5，可以合成 2.5 × (${a} + ${c})。`),
  ['兩個乘法都有相同的數。', '把相同的數提出來，括號裡是兩個題數相加。'],
  [EN('one_round', '只算一個回合', t(25 * a), '這是第一回合答對的得分。第二回合也要算。', 0), EN('count_only', '只寫題數', a + c, '這是答對的題數。還要乘以每一題的分數。', 1)])
  const third = item(`第 3 步。兩個回合答對的題目一共得 ${t(right)} 分。每個回合答錯 ${b} 題，每個回合要扣 ${t(15 * b)} 分。兩個回合的總分是 ${t(right)} − (${t(15 * b)} + ${t(15 * b)})。去括號以後計算，總分是多少？${SUFD}`, [
    S('去括號，先減第一個', `${t(right)} − (${t(15 * b)} + ${t(15 * b)}) = ${t(right)} − ${t(15 * b)} − ${t(15 * b)}。先算 ${t(right)} − ${t(15 * b)} = ${num(t(right - 15 * b))}。`, DN(t(right - 15 * b)), '括號前面是減號，括號裡的兩個數都變成減。先減第一個。', `去括號以後，${t(right)} − ${t(15 * b)} 是多少？負數的前面寫 -。`),
    S('再減第二個', `${par(t(right - 15 * b))} − ${t(15 * b)} = ${num(t(total))}。`, DN(t(total), '分'))],
  R(0, '去括號以後，第二個數的前面為什麼也是減號？', ['兩個回合扣的分數都要減掉', '因為第二個數比較大', '因為括號裡是加號'], '括號前面是減號，表示括號裡的整組都要減掉。−(a + b) = −a − b，兩個數都變成減。'),
  ['括號前面是減號，括號裡的每個數都要變號。', '由左到右，一次減一個。'],
  [EN('second_added', '第二個數用了加法', t(right), '括號前面是減號，括號裡第二個數也要變成減。', 0), EN('one_round', '只扣了一個回合', t(right - 15 * b), '這只扣了一個回合答錯的分數。還有另一個回合。', 1), EN('wrong_sign', '符號錯', -t(total), '答案的符號反了。看哪一個數的絕對值大。', 1)])
  const fourth = item(`第 4 步。兩個回合的總分是 ${num(t(total))} 分。平均每個回合得幾分？${SUFD}`, [
    S('先算絕對值', `${t(Math.abs(total))} ÷ 2 = ${t(Math.abs(total)) / 2}。`, D(t(Math.abs(total)) / 2), '先不看正負號，把總分的絕對值除以回合數。', `先不看正負號。${t(Math.abs(total))} ÷ 2 是多少？`),
    S('決定符號，寫出答案', `${total < 0 ? '負數除以正數，異號得負' : '正數除以正數，同號得正'}。平均是 ${num(t(total) / 2)} 分。`, DN(t(total) / 2, '分'))],
  R(1, '平均的符號為什麼和總分一樣？', ['除以正數，符號不變', '因為平均一定都比總分小一半', '因為兩個回合的得分一樣'], '除數 2 是正數。同號得正、異號得負，所以商的符號和被除數相同。'),
  ['平均 = 總分 ÷ 回合數。', '先算絕對值，再決定符號。'],
  [EN('wrong_sign', '符號錯', -t(total) / 2, '除以正數，符號和總分相同。', 1), EN('not_divided', '沒有除', t(total), '這是總分。平均還要除以回合數。', 0), EN('doubled', '乘以二', t(total) * 2, '平均要除以回合數，不是乘。', 0)])
  return { params: { a, b, c }, context: '搶答遊戲的規則：答對一題得 2.5 分，答錯一題得 −1.5 分。一共比兩個回合。', items: [[1, first], [2, second], [2, third], [1, fourth]] }
})
export const unit = U
