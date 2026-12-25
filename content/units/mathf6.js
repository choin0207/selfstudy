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
init('mathf6', 6, '分數和小數的混合計算', '把分數和小數換成同一種數來算，再解決兩三個步驟的生活問題。', ['分數和小數的混合乘除', '兩三步驟的應用問題'], ['N-6-5', 'R-6-1'], [
  { up: '要把乘和除寫在一起約分，或用分配律把兩項合起來算。', down: '先做小數和分數互換的題目。' },
  { up: '要從剩下的量反推原來的量，或把兩段的量合起來算。', down: '先做「用掉幾分之幾，還剩多少」的題目。' }])

K('整數、小數、分數都是數', ['0.5 和 1/2 是同一個數，只是寫法不同。3 也可以寫成 3/1 或 3.0。', '所以它們可以放在一起算，交換律、結合律、分配律也都一樣能用。', '小數化成分數：0.75 = 75/100 = 3/4。分數化成小數：3/5 = 3 ÷ 5 = 0.6。'],
  ['0.4 和哪一個分數相等？', '0.4 = 4/10，約分以後是 2/5。',
    '2/5', ['1/4', '1/4 = 0.25。0.4 是 4 個 0.1，不是 4 等分裡的 1 份。'], ['4/100', '4/100 = 0.04。0.4 的 4 在十分位。'], ['4/1', '4/1 = 4。0.4 比 1 小。']])
K('先換成同一種數', ['分數和小數一起算時，先都換成分數，或都換成小數。', '1/3、1/6、1/7 化成小數會除不盡，遇到它們就都換成分數。', '分母是 2、4、5、8、10 的分數，兩種換法都可以，挑好算的。'],
  ['計算 2/3 + 0.5，怎麼做比較好？', '2/3 化成小數會除不盡。把 0.5 換成 1/2，再通分：4/6 + 3/6 = 7/6。',
    '把 0.5 換成 1/2，再通分相加', ['把 2/3 換成 0.6，再相加', '2 ÷ 3 = 0.666…，除不盡。寫成 0.6 就不準了。'], ['分子、分母、小數各自相加', '2/3 和 0.5 的單位不同，不能把數字直接相加。'], ['把 0.5 換成 5，再相加', '0.5 不是 5。0.5 = 1/2。']],
  { steps: ['0.6 × 5/9：5/9 化成小數會除不盡，所以把 0.6 換成 3/5。', '3/5 × 5/9，先約分：3 和 9 約成 1 和 3，5 和 5 約成 1 和 1。', '得到 1/3。'] })
K('乘和除可以看成一體', ['除以一個數，等於乘以它的倒數。所以連乘連除可以全部改成乘法。', '改成乘法以後，寫成一個分數：乘的數放分子，除的數放分母，一起約分。', '下面的步驟計算 6 × 0.5 ÷ 1.5。'],
  ['6 ÷ 0.25 和哪一個算式的結果相同？', '0.25 = 1/4。除以 1/4 等於乘以 4。6 × 4 = 24。',
    '6 × 4', ['6 × 1/4', '除以 1/4 要改成乘以它的倒數 4，不是乘以 1/4。'], ['6 ÷ 4', '0.25 是 1/4，不是 4。'], ['6 × 25', '0.25 的倒數是 4，不是 25。']],
  { steps: ['0.5 = 1/2，1.5 = 3/2。算式變成 6 × 1/2 ÷ 3/2。', '除以 3/2 改成乘以 2/3：6 × 1/2 × 2/3。', '約分以後得到 2。'] })
K('生活例子：一袋米還剩多少', ['一袋米重 2.4 公斤，用掉了 3/8。還剩幾公斤？', '先算用掉的：2.4 × 3/8。可以先除以 8，再乘以 3。', '再用概數檢查：用掉不到一半，所以剩下的比 1.2 公斤多。'],
  ['一條繩子長 1.5 公尺，用掉 2/5。還剩幾公尺？', '用掉 1.5 × 2/5 = 0.6 公尺。剩下 1.5 − 0.6 = 0.9 公尺。',
    '0.9 公尺', ['0.6 公尺', '0.6 公尺是用掉的長度。題目問的是剩下的。'], ['1.1 公尺', '這是 1.5 − 0.4。2/5 是「全部的 2/5」，不是 0.4 公尺。'], ['3.75 公尺', '這是 1.5 ÷ 2/5。剩下的不會比原來的長。']],
  { steps: ['用掉：2.4 ÷ 8 = 0.3，0.3 × 3 = 0.9 公斤。', '剩下：2.4 − 0.9 = 1.5 公斤。', '檢查：1.5 比 1.2 多，合理。'] })
K('常見的錯，什麼時候用', ['常見的錯：把「用掉 1/4」當成「用掉 1/4 公斤」。前面是全部的 1/4，後面是一個固定的量。', '還有一個錯：除以分數或小數時，忘了改成乘以倒數。', '算完用概數檢查。答案和估的差很多，就回頭找錯。'],
  ['小美算 4.9 × 3/5，得到 29.4。用概數檢查，哪一個說法對？', '4.9 大約是 5。5 × 3/5 = 3。正確答案是 2.94。',
    '4.9 大約是 5，5 的 3/5 是 3，所以 29.4 太大了', ['4.9 大約是 5，5 × 3 = 15，所以 29.4 太大了', '乘以 3/5 不是乘以 3。還要除以 5。'], ['乘法的積都比原來的數大，所以 29.4 合理', '乘以比 1 小的數，積會比原來的數小。'], ['4.9 大約是 5，5 × 6 = 30，所以 29.4 合理', '3/5 是 0.6，不是 6。']])

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)
// Decimals are kept as integers: raw(n, k) writes n / 10^k with k decimal places, dec() drops trailing zeros.
const POW = [1, 10, 100, 1000]
const raw = (n, k) => { const s = String(n).padStart(k + 1, '0'); return k ? s.slice(0, -k) + '.' + s.slice(-k) : s }
const dec = (n, k) => k ? raw(n, k).replace(/0+$/, '').replace(/\.$/, '') : String(n)
// Rationals are [numerator, denominator] in lowest terms. fs() writes a fraction, ds() a decimal (null when it does not end within 3 places).
const rat = (n, d = 1) => { const g = gcd(Math.abs(n), d) || 1; return [n / g, d / g] }
const mul = (a, b) => rat(a[0] * b[0], a[1] * b[1]), div = (a, b) => rat(a[0] * b[1], a[1] * b[0])
const add = (a, b) => rat(a[0] * b[1] + b[0] * a[1], a[1] * b[1]), sub = (a, b) => rat(a[0] * b[1] - b[0] * a[1], a[1] * b[1])
const fs = a => a[1] === 1 ? String(a[0]) : a[0] + '/' + a[1]
const ds = a => { if (a[0] < 0) return null; for (let k = 0; k <= 3; k++) if ((a[0] * POW[k]) % a[1] === 0) return dec(a[0] * POW[k] / a[1], k); return null }
// A blank for a rational answer: whole numbers use an integer blank, the rest a reduced fraction.
const num = (a, unit) => a[1] === 1 ? I(a[0], unit) : F(fs(a), unit, 'reduced')
const usable = rows => rows.filter(e => e.match != null)

// Decimals whose fraction needs reducing: [digits, places].
const TO_FR = [[2, 1], [4, 1], [5, 1], [6, 1], [8, 1], [12, 1], [14, 1], [15, 1], [16, 1], [18, 1], [24, 1], [25, 1], [5, 2], [15, 2], [25, 2], [35, 2], [45, 2], [55, 2], [65, 2], [75, 2], [85, 2], [95, 2],
  [4, 2], [8, 2], [12, 2], [16, 2], [24, 2], [28, 2], [32, 2], [36, 2], [48, 2], [64, 2], [125, 2], [175, 2]]
T('s1.d1', 1, 1, false, rng => {
  const [n, k] = rng.pick(TO_FR), x = dec(n, k), den = POW[k], ans = rat(n, den), small = k === 1 ? '0.1' : '0.01'
  return { params: { x }, ...item(`把 ${x} 寫成最簡分數。`, [
    S(`先寫成分母是 ${den} 的分數`, `${x} 是 ${n} 個 ${small}，所以 ${x} = ${n}/${den}。`, I(n), '看小數有幾位。一位小數的分母是十，兩位小數的分母是一百。', `${x} 是幾個 ${small}？`),
    S('約分', `${n} 和 ${den} 的最大公因數是 ${gcd(n, den)}。${n}/${den} = ${fs(ans)}。`, F(fs(ans), undefined, 'reduced'), '分子和分母同除以最大公因數。')],
  R(0, `為什麼分母是 ${den}？`, [k === 1 ? '小數只有一位，最小的單位是 0.1' : '小數有兩位，最小的單位是 0.01', '分母一定要用很大的數，才能約分', '小數點後面的數字都比分母小'], `${small} 就是 1/${den}。${x} 是 ${n} 個 ${small}，所以是 ${n}/${den}。`),
  ['先看小數有幾位。', '寫成分母是十或一百的分數，再約分。'],
  [E('wrong_place', '分母的位數不對', fs(rat(n, k === 1 ? 100 : 10)), '分母的位數不對。一位小數的分母是十，兩位小數的分母是一百。', 0),
    E('upside_down', '分子分母對調', fs(rat(den, n)), '分子和分母放反了。小數的數字要放在分子。', 0)]) }
})
// Fractions that do not end as decimals, and decimals with simple fractions [digits, places].
const THIRDS = [[1, 3], [2, 3], [1, 6], [5, 6], [2, 7], [3, 7], [5, 7], [2, 9], [4, 9], [5, 9], [7, 9], [5, 12], [7, 12]]
const DECS = [[2, 1], [4, 1], [5, 1], [6, 1], [8, 1], [12, 1], [15, 1], [25, 1], [25, 2], [75, 2], [35, 2], [45, 2]]
const TIMES = THIRDS.flatMap(([a, b]) => DECS.map(([n, k]) => [a, b, n, k])).filter(([a, b, n, k]) => { const f = rat(n, POW[k]); return (gcd(a, f[1]) > 1 || gcd(b, f[0]) > 1) && mul([a, b], f)[1] !== 1 })
T('s1.d2.a', 1, 2, false, rng => {
  const [a, b, n, k] = rng.pick(TIMES), x = dec(n, k), f = rat(n, POW[k]), ans = mul([a, b], f)
  return { params: { a, b, x }, ...item(`${a}/${b} × ${x} 是多少？寫成最簡分數。`, [
    S('把小數換成最簡分數', `${x} = ${n}/${POW[k]} = ${fs(f)}。`, F(fs(f), undefined, 'reduced'), '先寫成分母是十或一百的分數，再約分。', `${x} 換成最簡分數是多少？`),
    S('分數相乘，先約分再乘', `${a}/${b} × ${fs(f)} = ${fs(ans)}。`, F(fs(ans), undefined, 'reduced'), '分子乘分子，分母乘分母。能約分就先約分。')],
  R(0, '為什麼把小數換成分數，不把分數換成小數？', [`${a}/${b} 化成小數會除不盡`, '分數算出來的答案都會比較大', '小數不可以直接拿來和分數相乘'], `${a} ÷ ${b} 除不盡，寫成小數就不準了。小數 ${x} 可以準確地換成 ${fs(f)}。`),
  ['分數和小數一起算，先換成同一種數。', '把小數換成分數，再約分相乘。'],
  [E('as_whole', '把小數當成整數', fs(mul([a, b], [n, 1])), '小數不能直接當成整數來乘。先把它換成分數。', 0),
    E('divided', '用成除法', fs(div([a, b], f)), '這是除以這個小數的結果。題目是乘法，不用把分數倒過來。', 1)]) }
})
// "A part of a decimal amount" stories: [text(Q, f), unit, largest amount in tenths].
const PART = [
  [(Q, f) => `一袋米重 ${Q} 公斤，煮飯用掉了這袋米的 ${f}。用掉幾公斤？`, '公斤', 60],
  [(Q, f) => `一條緞帶長 ${Q} 公尺，包禮物用掉了這條緞帶的 ${f}。用掉幾公尺？`, '公尺', 60],
  [(Q, f) => `一瓶果汁有 ${Q} 公升，小安喝掉了這瓶果汁的 ${f}。喝掉幾公升？`, '公升', 24]]
const PF = [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6], [3, 8], [5, 8], [7, 8]]
T('s1.d2.b', 1, 2, true, rng => {
  const i = rng.int(0, 2), [story, u, top] = PART[i], [a, b] = rng.pick(PF), m = rng.pick(range(2, 9).filter(v => (b * v) % 10 && b * v <= top)), Q = dec(b * m, 1), one = dec(m, 1), ans = dec(a * m, 1)
  return { params: { i, Q, a, b }, ...item(story(Q, `${a}/${b}`) + '寫小數，不用寫單位。', [
    S('決定算式', `「${Q} 的 ${a}/${b}」是 ${Q} 的 ${a}/${b} 倍，用乘法：${Q} × ${a}/${b}。`, C([`${Q} × ${a}/${b}`, `${Q} ÷ ${a}/${b}`, `${Q} + ${a}/${b}`], 0), undefined, '要列哪一個算式？'),
    S(`先除以分母 ${b}，算出 1 份`, `${Q} ÷ ${b} = ${one}。`, D(one), '把全部平分成和分母一樣多份，先算一份。', `${Q} ÷ ${b} 是多少？`),
    S(`再乘以分子 ${a}`, `${one} × ${a} = ${ans}。`, D(ans, u), '一份的量乘以分子。')],
  R(1, '乘以分數，為什麼可以「先除以分母，再乘以分子」？', ['乘和除連在一起時，先算哪一個都可以', '分母比分子大，比較大的數要先算', '小數只能做除法，不能做乘法'], `乘以 ${a}/${b}，就是乘以 ${a} 再除以 ${b}。乘和除連在一起，先除再乘結果一樣，這裡先除比較好算。`),
  ['「全部的幾分之幾」要用乘法。', '乘以一個分數，可以先除以分母，再乘以分子。', '先算一份是多少。'],
  usable([E('left', '算成剩下的', dec((b - a) * m, 1), '這是剩下的量。題目問的是用掉的量。', 2),
    E('one_part', '只算一份', one, '這只是一份。還要乘以分子。', 2),
    E('divided', '用成除法', ds(div(rat(b * m, 10), [a, b])), '這樣算出來比原來的量還多。用掉的不會比全部多。', 0)])) }
})
// A × p/q ÷ decimal, written as one fraction: answers stay small.
const CHAIN = range(2, 12).flatMap(A => [[1, 3], [2, 3], [3, 4], [2, 5], [3, 5], [5, 6], [3, 8], [1, 6]].flatMap(([p, q]) => DECS.map(([n, k]) => [A, p, q, n, k])))
  .filter(([A, p, q, n, k]) => { const ans = div(mul([A, 1], [p, q]), rat(n, POW[k])); return ans[1] <= 9 && ans[0] <= 48 && p * POW[k] !== q * n })
T('s1.d2.c', 1, 2, false, rng => {
  const [A, p, q, n, k] = rng.pick(CHAIN), x = dec(n, k), f = rat(n, POW[k]), fi = [f[1], f[0]], head = mul([A, 1], [p, q]), ans = mul(head, fi)
  return { params: { A, p, q, x }, ...item(`${A} × ${p}/${q} ÷ ${x} 是多少？寫成最簡分數或整數。`, [
    S('把小數換成最簡分數', `${x} = ${fs(f)}。`, F(fs(f), undefined, 'reduced'), '先寫成分母是十或一百的分數，再約分。', `${x} 換成最簡分數是多少？`),
    S('除以一個數，改成乘以它的倒數', `${fs(f)} 的倒數是 ${fs(fi)}。算式變成 ${A} × ${p}/${q} × ${fs(fi)}。`, num(fi), '倒數就是把分子和分母對調。', `${fs(f)} 的倒數是多少？`),
    S('寫成一個分數，一起約分', `${A} × ${p}/${q} × ${fs(fi)} = ${fs(ans)}。`, num(ans), '乘的數放分子，除的數放分母。先約分再乘。')],
  R(1, '為什麼要把除法改成乘法？', ['全部變成乘法，才能寫在一起約分', '倒數都比原來的數還要大，比較好算', '除法一定要等到最後一步才可以開始算'], '除以一個數等於乘以它的倒數。全部改成乘法以後，分子和分母可以一起約分，數字比較小。'),
  ['先把小數換成分數。', '除以一個數，等於乘以它的倒數。', '全部變成乘法以後，一起約分。'],
  [E('no_flip', '沒有改成倒數', fs(mul(head, f)), '除以一個數，要改成乘以它的倒數。這裡沒有把除數倒過來。', 1),
    E('as_whole', '把小數當成整數', fs(div(head, [n, 1])), '小數不能直接當成整數來除。先把它換成分數。', 0)]) }
})
// Two terms with the same fraction: the decimals add up (or differ) to a whole number.
const TAILS = [25, 75, 40, 60, 120, 150, 125, 35, 65, 180, 45, 160]
T('s1.d3.a', 1, 3, false, rng => {
  const [p, q] = rng.pick(THIRDS), minus = rng.int(0, 1), y = rng.pick(TAILS), W = rng.pick(range(2, 6).filter(v => minus || (100 * v > y && 100 * v - y !== y)))
  const x = minus ? y + 100 * W : 100 * W - y, X = dec(x, 2), Y = dec(y, 2), op = minus ? '−' : '+', f = `${p}/${q}`, ans = mul([W, 1], [p, q])
  return { params: { p, q, X, Y, minus }, ...item(`${X} × ${f} ${op} ${Y} × ${f} 是多少？寫成最簡分數或整數。`, [
    S('兩項都乘以同一個分數，先把前面的數合起來', `${X} ${op} ${Y} = ${W}。算式變成 ${W} × ${f}。`, I(W), '兩項有相同的乘數時，可以先把另外兩個數合起來。', `${X} ${op} ${Y} 是多少？`),
    S('再乘以分數', `${W} × ${f} = ${fs(ans)}。`, num(ans), '整數乘以分數：整數乘以分子，分母不變，再約分。')],
  R(0, '為什麼可以先把前面兩個數合起來？', ['分配律對小數和分數也一樣成立', '小數一定要比分數先算', '兩個分數一模一樣，所以可以直接消掉不算'], `${X} 個 ${f} ${minus ? '減掉' : '加上'} ${Y} 個 ${f}，就是 ${W} 個 ${f}。這是分配律，整數、小數、分數都能用。`),
  ['看一看：兩項有沒有相同的乘數？', '有相同的乘數，就先把另外兩個數合起來。', '合起來是整數，再乘以分數。'],
  [E('first_only', '只算第一項', fs(mul(rat(x, 100), [p, q])), '這只是第一項。第二項也要算進去。', 0),
    minus ? E('added', '加減弄反', fs(mul(rat(x + y, 100), [p, q])), '這一題的兩項是相減，不是相加。', 0) : E('subtracted', '加減弄反', fs(mul(rat(Math.abs(x - y), 100), [p, q])), '這一題的兩項是相加，不是相減。', 0),
    minus ? null : E('fraction_twice', '分數也加了兩次', fs(mul([W, 1], [2 * p, q])), '相同的乘數只要乘一次，不能把它也加起來。', 1)]) }
})
// "How many portions" stories: [text(Q, f), unit, largest amount in hundredths].
const PACK = [
  [(Q, f) => `有 ${Q} 公升的果汁，每瓶裝 ${f} 公升，剛好裝完。可以裝幾瓶？`, '瓶', 600],
  [(Q, f) => `一條緞帶長 ${Q} 公尺，每 ${f} 公尺剪成一段，剛好剪完。可以剪成幾段？`, '段', 900],
  [(Q, f) => `有 ${Q} 公斤的麵粉，做一個蛋糕要用 ${f} 公斤，剛好用完。可以做幾個蛋糕？`, '個', 450]]
const PKF = [[3, 4], [2, 5], [3, 5], [4, 5], [3, 8], [5, 8], [1, 4]]
T('s1.d3.b', 1, 3, true, rng => {
  const i = rng.int(0, 2), [story, u, top] = PACK[i], [a, b] = rng.pick(PKF), n = rng.pick(range(2, 15).filter(v => (v * a) % b && (v * a * 100) % b === 0 && v * a * 100 / b <= top))
  const Qf = rat(n * a, b), Q = ds(Qf), f = `${a}/${b}`
  return { params: { i, Q, a, b }, ...item(story(Q, f) + '寫整數，不用寫單位。', [
    S('決定算式', `看 ${Q} 裡面有幾個 ${f}，用除法：${Q} ÷ ${f}。`, C([`${Q} ÷ ${f}`, `${Q} × ${f}`, `${f} ÷ ${Q}`], 0), undefined, '要列哪一個算式？'),
    S('把小數換成最簡分數', `${Q} = ${fs(Qf)}。`, F(fs(Qf), undefined, 'reduced'), '先寫成分母是十或一百的分數，再約分。', `${Q} 換成最簡分數是多少？`),
    S('除以分數，改成乘以倒數', `${fs(Qf)} × ${b}/${a} = ${n}。`, I(n, u), '把除數的分子和分母對調，再相乘。能約分就先約分。')],
  R(0, '為什麼用除法？', ['要看全部裡面有幾個「一份的量」', '分開來算以後，算出來的數字都會變小', '題目裡同時出現一個小數和一個分數'], '每一份一樣多。全部的量除以一份的量，就是份數。'),
  ['每一份一樣多。看全部裡面有幾份。', '分數和小數一起算，先換成同一種數。', '除以分數，等於乘以它的倒數。'],
  [E('times', '用成乘法', fs(mul(Qf, [a, b])), '這是乘以這個分數。看裡面有幾個，要用除法。', 0),
    E('top_only', '只除以分子', fs(div(Qf, [a, 1])), '只除以分子。除以分數要乘以倒數，分母也要用到。', 2)]) }
})

const g1 = ['3/5', '1/6', '6/100', '6/1']
B('s1.b1', 1, 1, false, item('0.6 和哪一個分數相等？', [
  S('寫成分母是 10 的分數', '0.6 是 6 個 0.1，所以 0.6 = 6/10。', I(6), undefined, '0.6 是幾個 0.1？'),
  S('約分，選出相等的分數', '6 和 10 都除以 2，得到 3/5。', C(g1, 0))],
R(1, '6/10 和 3/5 為什麼相等？', ['分子和分母同除以 2，大小不變', '3 + 5 比 6 + 10 小', '分母變小，分數就變大'], '分子和分母同除以一個數，分數的大小不變。這就是約分。'),
['一位小數可以寫成分母是十的分數。', '再約分。'],
[E('digit_bottom', '把數字放到分母', 1, '零點六是六個零點一，數字要放在分子。', 0),
  E('hundred', '分母用成一百', 2, '這個分數是零點零六。一位小數的分母是十。', 0),
  E('whole', '當成整數', 3, '這個數等於六，比一大。零點六比一小。', 0)]))
const g2 = ['0.75 × 0.5', '3/4 × 1/2', '3/4 ÷ 2', '3/4 ÷ 0.5', '3/4 × 5', '0.75 × 2']
B('s1.b2', 1, 2, false, item('下面哪些算式的結果和 3/4 × 0.5 相同？選出全部。', [
  S('算出 3/4 × 0.5', '0.5 = 1/2。3/4 × 1/2 = 3/8。', F('3/8', undefined, 'reduced'), undefined, '3/4 × 0.5 是多少？寫分數。'),
  S('選出只是換了寫法的算式', '0.75 就是 3/4，0.5 就是 1/2。乘以 1/2 也等於除以 2。', M(g2, [0, 1, 2]))],
R(1, '「× 1/2」和「÷ 2」為什麼相同？', ['除以一個數，等於乘以它的倒數', '1/2 和 2 的數字一樣', '乘法和除法的答案都相同'], '2 的倒數是 1/2。除以 2 等於乘以 1/2，所以乘和除可以互相換。'),
['同一個數可以寫成小數，也可以寫成分數。', '除以一個數，等於乘以它的倒數。'],
[E('divide_half', '除以零點五', [0, 1, 3], '有一個算式是除以零點五，那等於乘以二。另外，除以二的算式也可以。', 1),
  E('as_whole', '把小數當整數', [0, 1, 4], '有一個算式把零點五當成五。另外，除以二的算式也可以。', 1),
  E('times_two', '乘以二', [1, 2, 5], '有一個算式是乘以二，不是乘以零點五。另外，兩個數都寫成小數的算式也可以。', 1)]))
const g3 = ['把小數換成分數：2.4 = 12/5，0.5 = 1/2', '把「÷ 1/2」改成「× 2」', '寫成 12/5 × 5/6 × 2，一起約分', '得到 4']
B('s1.b3', 1, 2, true, item('計算 2.4 × 5/6 ÷ 0.5。把四個步驟排成正確的順序。', [
  S('把 2.4 換成最簡分數', '2.4 = 24/10 = 12/5。', F('12/5', undefined, 'reduced'), undefined, '2.4 換成最簡分數是多少？'),
  S('排出全部順序', '先換成同一種數，再把除法改成乘法，然後一起約分，最後得到答案。', O(g3, [0, 1, 2, 3]))],
R(1, '為什麼全部改成乘法以後才約分？', ['都是乘法時，任何分子和分母都可以約', '除法的答案一定比乘法小', '約分只能在最後一步做'], '連乘的時候，所有分子和所有分母可以一起約分。除法要先改成乘以倒數，才能這樣做。'),
['先把小數都換成分數。', '除法改成乘法以後，才能寫在一起約分。'],
[E('flip_first', '還沒換成分數', [1, 0, 2, 3], '要先把小數換成分數，才看得出除數是多少，倒數是多少。', 0),
  E('cancel_early', '還沒改成乘法就約分', [0, 2, 1, 3], '要先把除法改成乘法，才能寫在一起約分。', 1)]))
const g4 = ['0.3 是 3/10，不是 1/3', '1/2 + 1/3 通分算錯了', '分數和小數不能相加', '沒有錯，答案是 5/6']
B('s1.b4', 1, 3, false, item('小明算 1/2 + 0.3。他把 0.3 寫成 1/3，再算 1/2 + 1/3 = 5/6。他錯在哪裡？', [
  S('算出正確答案', '0.3 = 3/10。1/2 + 3/10 = 5/10 + 3/10 = 8/10 = 4/5。', F('4/5', undefined, 'reduced'), undefined, '1/2 + 0.3 是多少？寫最簡分數。'),
  S('找出他的錯', '0.3 是 3 個 0.1，也就是 3/10。1/3 是 0.333…，比 0.3 大一點。', C(g4, 0))],
R(1, '0.3 和 1/3 差在哪裡？', ['0.3 是 3/10，1/3 比它大一點', '0.3 和 1/3 一樣大，只是寫法不同', '0.3 比 1/3 大，因為 3 比 1 大'], '1/3 = 0.333…，除不盡。0.3 = 3/10 = 0.3。兩個數不相等。'),
['先看他把小數換成分數的那一步。', '一位小數要寫成分母是十的分數。'],
[E('blame_sum', '以為通分算錯', 1, '這一步他算對了。問題出在更前面，把小數換成分數的地方。', 0),
  E('cannot_add', '以為不能相加', 2, '分數和小數都是數，換成同一種寫法就可以相加。', 0),
  E('no_error', '以為沒有錯', 3, '他把小數換成分數時換錯了。', 0)]))

// "Some part is used, how much is left" stories: [text(Q, f), unit, largest amount in tenths].
const LEFT = [
  [(Q, f) => `一罐油漆有 ${Q} 公升，漆牆壁用掉了這罐油漆的 ${f}。還剩幾公升？`, '公升', 72],
  [(Q, f) => `小美家到學校的路程是 ${Q} 公里。她已經走了全程的 ${f}。還要走幾公里？`, '公里', 36],
  [(Q, f) => `一塊布長 ${Q} 公尺，做桌巾用掉了這塊布的 ${f}。還剩幾公尺？`, '公尺', 72]]
const PFS = [[1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [3, 8], [5, 8], [1, 3], [2, 3]]
T('s2.d1', 2, 1, false, rng => {
  const i = rng.int(0, 2), [story, u, top] = LEFT[i], [a, b] = rng.pick(PFS), m = rng.pick(range(2, 9).filter(v => (b * v) % 10 && b * v <= top)), Q = dec(b * m, 1), used = dec(a * m, 1), left = dec((b - a) * m, 1), f = `${a}/${b}`
  return { params: { i, Q, a, b }, ...item(story(Q, f) + '寫小數，不用寫單位。', [
    S('先算用掉的量', `${Q} × ${f} = ${used}。`, D(used), '全部的量乘以用掉的那個分數。可以先除以分母，再乘以分子。', `${Q} 的 ${f} 是多少？`),
    S('全部減掉用掉的', `${Q} − ${used} = ${left}。`, D(left, u), '全部的量減掉用掉的量。')],
  R(0, `為什麼不能直接算 ${Q} − ${f}？`, [`${f} 是「全部的 ${f}」，不是一個固定的量`, '小數和分數放在一起的時候不能相減', '每一題都要先算乘法，然後才算減法'], `「用掉 ${f}」是說用掉全部的 ${f}。要先乘出用掉的量是多少，才能從全部裡面減掉。`),
  ['先算用掉的量是多少。', '再從全部的量裡面減掉。'],
  usable([E('used', '寫成用掉的', used, '這是用掉的量。題目問的是剩下的量。', 1),
    E('minus_fraction', '直接減分數', ds(sub(rat(b * m, 10), [a, b])), '題目裡的分數是「全部的幾分之幾」，不是固定的量，不能直接減。', 0)])) }
})
// Estimate first: x rounds to the whole number N = q × k, so N × p/q is easy. OFFSET lists, per denominator, the gaps (in tenths) that keep the exact answer within 2 decimal places.
const ESTF = [[2, 3], [3, 4], [5, 6], [3, 8], [5, 8], [7, 8], [2, 5], [3, 5], [4, 5]]
const OFFSET = { 3: [3], 4: [2, 4], 5: [2, 3], 6: [3], 8: [4] }
T('s2.d2.a', 2, 2, false, rng => {
  const [p, q] = rng.pick(ESTF), k = rng.int(1, 5), sign = rng.pick([-1, 1]), N = q * k, n = 10 * N + sign * rng.pick(OFFSET[q]), x = dec(n, 1), est = k * p, e = n * p * 10 / q, f = `${p}/${q}`
  // e is the exact answer in hundredths; the wrong options are 10 times, one tenth, and "numerator only".
  const o = [dec(e, 2), dec(e, 1), dec(e, 3), dec(n * p, 1)]
  return { params: { x, p, q }, ...item(`${x} × ${f} 的答案是哪一個？先用概數估算，再選。`, [
    S(`把 ${x} 看成 ${N}，估算`, `${x} 大約是 ${N}。${N} × ${f} = ${est}。答案應該在 ${est} 附近。`, I(est), '用接近的整數代替小數。整數先除以分母，再乘以分子。', `${N} × ${f} 是多少？`),
    S('選最接近估算值的答案', `${x} × ${f} = ${o[0]}，最接近 ${est}。`, C(o, 0))],
  R(1, '概數估出來的不是正確答案，為什麼還要估？', ['可以很快看出答案大約多大，抓出差很多的錯', '用概數估出來的數，永遠都會比正確的答案還要大一些', '題目規定一定要先估算，才可以開始計算'], '估算很快。正確答案會在估算值附近。如果算出來的數差了十倍，一定是哪裡錯了。'),
  ['先把小數換成接近的整數。', '用整數估出大約的答案，再看哪一個選項最接近。'],
  [E('ten_times', '大了十倍', 1, '這個數比估算的結果大了大約十倍。小數點的位置錯了。', 1),
    E('tenth', '小了十倍', 2, '這個數比估算的結果小很多。小數點的位置錯了。', 1),
    E('top_only', '只乘分子', 3, '這是只乘以分子的結果。乘以分數還要除以分母。', 1)]) }
})
// Three story shapes for two- and three-step problems. Each returns { params, prompt, steps, reason, hints, errors }.
// Packs of flour: [a, b, weight of a pack in tenths, packs] with a total that is a true decimal and divides evenly.
const PACKS = PF.flatMap(([a, b]) => [5, 6, 8, 12, 15, 25].flatMap(w => range(2, 6).filter(v => (v * w * a) % b === 0 && (v * w) % 10).map(n => [a, b, w, n])))
const TWO_STEP = [
  rng => { // A fraction of the whole is used, then a fixed amount.
    const [a, b] = rng.pick(PFS), m = rng.pick(range(3, 9).filter(v => (b * v) % 10 && (b - a) * v >= 4)), d = rng.pick(range(2, (b - a) * m - 1).filter(v => v <= 15)), Q = dec(b * m, 1), u1 = dec(a * m, 1), D2 = dec(d, 1), both = dec(a * m + d, 1), left = dec((b - a) * m - d, 1), f = `${a}/${b}`
    return { params: { Q, f, D2 }, prompt: `一罐油漆有 ${Q} 公升。第一天用掉這罐油漆的 ${f}，第二天又用掉 ${D2} 公升。還剩幾公升？`, steps: [
      S('算第一天用掉的量', `${Q} × ${f} = ${u1}。`, D(u1), '全部的量乘以第一天用掉的那個分數。', '第一天用掉幾公升？'),
      S('算兩天一共用掉的量', `${u1} + ${D2} = ${both}。`, D(both), '第一天用掉的加上第二天用掉的。', '兩天一共用掉幾公升？'),
      S('全部減掉用掉的', `${Q} − ${both} = ${left}。`, D(left, '公升'), '全部的量減掉兩天用掉的量。')],
    reason: R(0, `第一天的 ${f} 和第二天的 ${D2}，差在哪裡？`, [`${f} 是全部的幾分之幾，${D2} 是固定的公升數`, '兩個都是固定的公升數，只是寫法不一樣而已', '兩個都是全部的幾分之幾，只是寫法不一樣而已'], `「用掉這罐油漆的 ${f}」要乘以全部的量才知道是幾公升。「用掉 ${D2} 公升」已經是公升數，可以直接減。`),
    hints: ['第一天用掉的是「全部的幾分之幾」，要先乘出來。', '第二天用掉的已經是公升數。', '全部減掉兩天用掉的。'],
    errors: usable([E('first_day_only', '只扣第一天', dec((b - a) * m, 1), '這只扣掉第一天用的。第二天用掉的也要扣。', 1),
      E('used', '寫成用掉的', both, '這是兩天一共用掉的量。題目問的是剩下的。', 2),
      E('minus_fraction', '直接減分數', ds(sub(rat(b * m - d, 10), [a, b])), '第一天的分數是「全部的幾分之幾」，不是固定的量，不能直接減。', 0)]) } },
  rng => { // A fixed amount is cut off, then a fraction of the rest is used.
    const [a, b] = rng.pick(PF), m = rng.pick(range(2, 8).filter(v => (b * v) % 10)), d = rng.pick([5, 8, 12, 15, 25]), L = dec(b * m + d, 1), D2 = dec(d, 1), rest = dec(b * m, 1), one = dec(m, 1), ans = dec(a * m, 1), f = `${a}/${b}`
    return { params: { L, f, D2 }, prompt: `一條緞帶長 ${L} 公尺。先剪下 ${D2} 公尺綁禮物，再把剩下緞帶的 ${f} 拿來做蝴蝶結。做蝴蝶結用了幾公尺？`, steps: [
      S('算剪下以後剩下的長度', `${L} − ${D2} = ${rest}。`, D(rest), '整條的長度減掉先剪下的長度。', '剪下以後剩下幾公尺？'),
      S(`剩下的先除以分母 ${b}`, `${rest} ÷ ${b} = ${one}。`, D(one), '把剩下的長度平分成和分母一樣多份，先算一份。', `${rest} ÷ ${b} 是多少？`),
      S(`再乘以分子 ${a}`, `${one} × ${a} = ${ans}。`, D(ans, '公尺'), '一份的長度乘以分子。')],
    reason: R(0, '為什麼要先減，再乘以分數？', ['分數說的是「剩下緞帶」的幾分之幾', '減法一定要比乘法先算才對', '先減可以讓答案變成整數'], `題目說的是「剩下緞帶的 ${f}」。所以要先知道剩下多長，再算它的 ${f}。`),
    hints: ['先看清楚：分數是誰的幾分之幾？', '先算剪下以後剩下多長。', '再算剩下長度的幾分之幾。'],
    errors: usable([E('rest', '寫成剩下的長度', rest, '這是剪下以後剩的長度。還要算它的幾分之幾。', 1),
      E('one_part', '只算一份', one, '這只是一份。還要乘以分子。', 2),
      E('whole_first', '用整條去乘', ds(mul(rat(b * m + d, 10), [a, b])), '題目說的是剩下緞帶的幾分之幾，要先扣掉剪下的。', 0)]) } },
  rng => { // Several equal packs, then a fraction of the total.
    const [a, b, w, n] = rng.pick(PACKS), W = dec(w, 1), all = dec(n * w, 1), ans = dec(n * w * a / b, 1), f = `${a}/${b}`
    return { params: { W, n, f }, prompt: `每包麵粉重 ${W} 公斤，買了 ${n} 包。做麵包用掉了全部麵粉的 ${f}。用掉幾公斤？`, steps: [
      S('算全部麵粉的重量', `${W} × ${n} = ${all}。`, D(all), '一包的重量乘以包數。', '全部的麵粉重幾公斤？'),
      S('算用掉的量', `${all} × ${f} = ${ans}。`, D(ans, '公斤'), '全部的重量乘以用掉的那個分數。可以先除以分母，再乘以分子。')],
    reason: R(1, '為什麼用全部的重量去乘，不是用一包的重量？', ['題目說的是「全部麵粉」的幾分之幾', '全部的重量比較大，算起來才不會錯', '一包的重量是小數，小數不能乘以分數'], `用掉的是「全部麵粉的 ${f}」。全部是 ${all} 公斤，所以用 ${all} 去乘。`),
    hints: ['先算全部的麵粉有多重。', '再算全部的幾分之幾。'],
    errors: usable([E('all', '寫成全部的重量', all, '這是全部麵粉的重量。題目問的是用掉的量。', 1),
      E('one_pack', '只用一包去算', ds(mul(rat(w, 10), [a, b])), '這是一包麵粉的幾分之幾。題目說的是全部麵粉。', 0),
      E('left', '算成剩下的', ds(sub(rat(n * w, 10), mul(rat(n * w, 10), [a, b]))), '這是剩下的量。題目問的是用掉的量。', 1)]) } }]
T('s2.d2.b', 2, 2, true, rng => {
  const i = rng.int(0, 2), v = TWO_STEP[i](rng)
  return { params: { i, ...v.params }, ...item(v.prompt + '寫小數或整數，不用寫單位。', v.steps, v.reason, v.hints, v.errors) }
})
// Unit price from a fraction of a kilogram: [goods, prices for 1 kilogram].
const SHOP = [['花生', [120, 160, 200]], ['紅豆', [80, 100, 120]], ['腰果', [400, 480, 600]]]
T('s2.d2.c', 2, 2, false, rng => {
  const gi = rng.int(0, 2), [g, prices] = SHOP[gi], unit = rng.pick(prices), [a, b] = rng.pick([[1, 2], [3, 4], [1, 4], [2, 5], [3, 5], [1, 5]]), t = rng.pick([5, 15, 25, 35].filter(v => v * a !== 10 * b && v * b !== 10 * a)), P = unit * a / b, w = dec(t, 1), cost = unit * t / 10, f = `${a}/${b}`
  return { params: { gi, unit, f, w }, ...item(`${f} 公斤的${g}賣 ${P} 元。照這樣算，買 ${w} 公斤的${g}要多少元？寫整數，不用寫單位。`, [
    S('先算 1 公斤多少元', `${P} ÷ ${f} = ${P} × ${b}/${a} = ${unit}。`, I(unit), '總價除以公斤數。除以分數，改成乘以倒數。', `1 公斤的${g}賣多少元？`),
    S('再乘以要買的公斤數', `${unit} × ${w} = ${cost}。`, I(cost, '元'), '一公斤的價錢乘以公斤數。')],
  R(0, '為什麼先算 1 公斤的價錢？', ['知道 1 公斤多少元，就能算', '1 公斤的價錢一定是最便宜的價錢', '分數沒有辦法直接和小數放在一起計算'], `${P} ÷ ${f} × ${w}，先除再乘。知道 1 公斤的價錢，再乘以要買的公斤數。`),
  ['先算一公斤賣多少元。', '總價除以公斤數，就是一公斤的價錢。', '再乘以要買的公斤數。'],
  usable([E('direct', '直接乘', ds(rat(P * t, 10)), '這是把那一份的價錢直接乘以公斤數。那一份不是一公斤。', 0),
    E('unit', '寫成一公斤的價錢', unit, '這是一公斤的價錢。要買的不是一公斤。', 1)])) }
})
// Working back from what is left: [text(r, f), unit].
const BACK = [
  [(r, f) => `一瓶水喝掉了 ${f}，還剩 ${r} 公升。這瓶水原來有幾公升？`, '公升'],
  [(r, f) => `一條繩子用掉了 ${f}，還剩 ${r} 公尺。這條繩子原來長幾公尺？`, '公尺']]
const PFB = [[1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 3], [2, 3], [3, 8], [5, 8], [1, 6], [5, 6]]
T('s2.d3.a', 2, 3, false, rng => {
  const i = rng.int(0, 1), [story, u] = BACK[i], [a, b] = rng.pick(PFB), m = rng.pick(range(2, 9).filter(v => (b * v) % 10 && b * v <= (i ? 72 : 24))), Q = dec(b * m, 1), r = dec((b - a) * m, 1), rest = fs(rat(b - a, b)), f = `${a}/${b}`, R0 = rat((b - a) * m, 10)
  return { params: { i, r, f }, ...item(story(r, f) + '寫小數，不用寫單位。', [
    S('算剩下的是全部的幾分之幾', `1 − ${f} = ${rest}。`, F(rest, undefined, 'reduced'), '全部是一。用一減掉用掉的那個分數。', '剩下的是全部的幾分之幾？'),
    S('決定算式', `全部 × ${rest} = ${r}，所以全部 = ${r} ÷ ${rest}。`, C([`${r} ÷ ${rest}`, `${r} × ${rest}`, `${r} ÷ ${f}`], 0), undefined, '要列哪一個算式？'),
    S('算出原來的量', `${r} ÷ ${rest} = ${Q}。`, D(Q, u), '除以分數，改成乘以倒數。')],
  R(1, '為什麼用除法？', ['全部乘以「剩下幾分之幾」，等於剩下的量', '剩下的量比較小，所以要用除法', '題目裡有「還剩」這兩個字'], `全部 × ${rest} = ${r}。知道積和一個乘數，用除法求另一個乘數。`),
  ['先想：剩下的是全部的幾分之幾？', '全部乘以這個分數，就是剩下的量。', '反過來，用剩下的量除以這個分數。'],
  usable([E('left_as_all', '寫成剩下的量', r, '這是剩下的量。題目問的是原來的量，會比剩下的多。', 1),
    E('wrong_fraction', '除以用掉的分數', ds(div(R0, [a, b])), '這是除以「用掉幾分之幾」的分數。剩下的量要配「剩下幾分之幾」的分數。', 1),
    E('times', '乘以剩下的分數', ds(mul(R0, [b - a, b])), '這樣算出來比剩下的還少。原來的量應該比剩下的多。', 1)])) }
})
// Two stretches at the same rate: [text(v, f, t), unit, rates, decimal times in tenths].
const LEGS = [
  [(v, f, t) => `爸爸開車，每小時開 ${v} 公里。先開了 ${f} 小時，休息以後又開了 ${t} 小時。一共開了幾公里？`, '公里', [48, 60, 72, 84, 90], [5, 12, 15, 25]],
  [(v, f, t) => `一台機器每小時可以包 ${v} 盒餅乾。上午開了 ${t} 小時，下午開了 ${f} 小時。一共包了幾盒？`, '盒', [120, 180, 240, 360], [15, 25, 35]]]
T('s2.d3.b', 2, 3, true, rng => {
  const i = rng.int(0, 1), [story, u, rates, times] = LEGS[i], v = rng.pick(rates), [a, b] = rng.pick([[1, 2], [3, 4], [2, 3], [1, 3], [5, 6], [1, 4]].filter(([x, y]) => (v * x) % y === 0)), t = rng.pick(times.filter(x => x * b !== 10 * a)), T1 = dec(t, 1), f = `${a}/${b}`
  const p1 = v * a / b, p2 = dec(v * t, 1), all = dec(10 * p1 + v * t, 1)
  return { params: { i, v, f, T1 }, ...item(story(v, f, T1) + '寫整數或小數，不用寫單位。', [
    S(`算 ${f} 小時的量`, `${v} × ${f} = ${p1}。`, I(p1), '每小時的量乘以分數的小時數。', `${f} 小時是多少${u}？`),
    S(`算 ${T1} 小時的量`, `${v} × ${T1} = ${p2}。`, D(p2), '每小時的量乘以小數的小時數。', `${T1} 小時是多少${u}？`),
    S('兩段加起來', `${p1} + ${p2} = ${all}。`, D(all, u), '兩段的量相加。')],
  R(2, `也可以先把時間加起來，再乘以 ${v}。為什麼答案一樣？`, ['兩段都乘以同一個數，可以用分配律', '兩段的時間剛好一樣長', '加法和乘法誰先算都沒有關係'], `${v} × ${f} + ${v} × ${T1} = ${v} × (${f} + ${T1})。兩項有相同的乘數，可以先把時間合起來。`),
  ['兩段的時間，一個寫成分數，一個寫成小數。', '兩段都乘以每小時的量。', '最後把兩段加起來。'],
  usable([E('fraction_part_only', '只算分數那一段', p1, '這只是其中一段。另一段也要算。', 1),
    E('decimal_part_only', '只算小數那一段', p2, '這只是其中一段。另一段也要算。', 0),
    E('forgot_rate', '有一段沒有乘', ds(add([p1, 1], rat(t, 10))), '有一段的時間沒有乘以每小時的量。', 1)])) }
})

const h1 = ['0.6 × 1/3', '0.6 − 1/3', '0.6 ÷ 1/3', '0.6 + 1/3']
B('s2.b1', 2, 1, false, item('一包糖重 0.6 公斤，做蛋糕用掉了這包糖的 1/3。要算用掉幾公斤，用哪一個算式？', [
  S('算出用掉的量', '0.6 的 1/3，就是把 0.6 平分成 3 份：0.6 ÷ 3 = 0.2。', D('0.2'), undefined, '0.6 的 1/3 是多少？'),
  S('選出算式', '「0.6 的 1/3」是 0.6 的 1/3 倍，用乘法。', C(h1, 0))],
R(1, '「× 1/3」和「÷ 3」為什麼算出來一樣？', ['乘以一個數，等於除以它的倒數', '1/3 和 3 是相等的數', '這一題的數字剛好很小'], '1/3 的倒數是 3。乘以 1/3 等於除以 3。乘和除可以這樣互相換。'),
['「全部的幾分之幾」是幾分之幾倍。', '求幾倍是多少，用乘法。'],
[E('minus', '直接減', 1, '題目裡的分數是「這包糖的幾分之幾」，不是固定的公斤數，不能直接減。', 1),
  E('divided', '用成除法', 2, '這樣算出來比整包糖還重。用掉的不會比全部多。', 0),
  E('plus', '用成加法', 3, '用掉的量不會比整包糖還重。', 0)]))
const h2 = ['2.4 − 2.4 × 3/4', '2.4 × (1 − 3/4)', '2.4 × 1/4', '2.4 − 3/4', '2.4 × 3/4', '2.4 ÷ 3/4']
B('s2.b2', 2, 2, false, item('一條緞帶長 2.4 公尺，用掉了這條緞帶的 3/4。哪些算式可以算出剩下的長度？選出全部。', [
  S('算出剩下的長度', '用掉 2.4 × 3/4 = 1.8 公尺。剩下 2.4 − 1.8 = 0.6 公尺。', D('0.6'), undefined, '剩下幾公尺？'),
  S('選出結果相同的算式', '可以用全部減掉用掉的。也可以先算剩下幾分之幾：1 − 3/4 = 1/4，再乘以全部。', M(h2, [0, 1, 2]))],
R(1, '2.4 − 2.4 × 3/4 和 2.4 × (1 − 3/4) 為什麼相等？', ['兩項都有 2.4，可以用分配律合起來', '2.4 減掉自己會等於 1', '括號可以隨意加上或拿掉'], '2.4 × 1 − 2.4 × 3/4 = 2.4 × (1 − 3/4)。這是分配律，小數和分數也能用。'),
['剩下的 = 全部 − 用掉的。', '剩下的也是「全部的幾分之幾」。先算剩下幾分之幾。'],
[E('minus_fraction', '直接減分數', [0, 1, 3], '有一個算式直接減掉分數。那個分數不是固定的公尺數。另外，直接乘以四分之一的算式也可以。', 1),
  E('used', '算成用掉的', [0, 2, 4], '有一個算式算的是用掉的長度。另外，有括號的算式也可以。', 0),
  E('divided', '用成除法', [1, 2, 5], '有一個算式是除以分數，算出來比整條還長。另外，全部減掉用掉的算式也可以。', 1)]))
const h3 = ['用掉的長度不會比整條繩子長', '答案的小數位數太多了', '5.7 不能被 3 整除', '答案一定要是整數']
B('s2.b3', 2, 2, true, item('一條繩子長 5.7 公尺，用掉了這條繩子的 2/3。小明算出用掉 8.55 公尺。不用精算，怎麼知道他錯了？', [
  S('用概數估算', '5.7 大約是 6。6 × 2/3 = 4。用掉的大約是 4 公尺。', I(4), undefined, '6 × 2/3 是多少？'),
  S('選出理由', '用掉的只是整條的一部分，一定比 5.7 公尺短。8.55 公尺比整條還長。', C(h3, 0))],
R(1, '小明可能是哪裡算錯？', ['他用了除法，算成 5.7 ÷ 2/3', '他把 5.7 看成 57 再乘以 2/3', '他先算減法，再算乘法'], '5.7 ÷ 2/3 = 5.7 × 3/2 = 8.55。他應該用乘法：5.7 × 2/3 = 3.8。'),
['用掉的是整條的一部分。', '一部分和全部比，誰比較大？'],
[E('digits', '看小數位數', 1, '小數位數多不代表算錯。要看答案的大小合不合理。', 1),
  E('divisible', '以為不能整除', 2, '五點七除以三可以除盡。問題出在答案的大小。', 0),
  E('whole', '以為要整數', 3, '長度可以是小數。問題出在答案的大小。', 1)]))
const h4 = ['算吃掉的：4.5 × 2/5 = 1.8 公斤', '算剩下的：4.5 − 1.8 = 2.7 公斤', '算包數：2.7 ÷ 0.9', '得到 3 包']
B('s2.b4', 2, 3, false, item('一袋米重 4.5 公斤，吃掉了這袋米的 2/5。剩下的米每 0.9 公斤裝成一包。可以裝幾包？把四個步驟排成正確的順序。', [
  S('算出吃掉的量', '4.5 ÷ 5 = 0.9，0.9 × 2 = 1.8。', D('1.8'), undefined, '4.5 的 2/5 是多少？'),
  S('排出全部順序', '先算吃掉的，再算剩下的，然後才能把剩下的分裝。', O(h4, [0, 1, 2, 3]))],
R(1, '為什麼不能一開始就用 4.5 ÷ 0.9？', ['要分裝的是剩下的米，不是全部的米', '4.5 不能被 0.9 整除', '除法一定要放在最後才算'], '題目說把「剩下的米」分裝。要先知道剩下幾公斤，才能算可以裝幾包。'),
['先想：要分裝的是哪一些米？', '要先知道吃掉多少，才能算剩下多少。'],
[E('left_first', '還不知道吃掉多少', [1, 0, 2, 3], '要先算出吃掉多少，才能算剩下多少。', 0),
  E('pack_first', '還不知道剩下多少', [0, 2, 1, 3], '要先算出剩下多少，才能分裝。', 1)]))

// Baking: flour used U (tenths of a kilogram) is f1 of a full recipe; butter is f2 of the flour; the dough is cut into pieces of 1/den kilogram.
const BAKE = []
for (const U of [3, 4, 5, 6, 8, 9, 12, 15]) for (const [n1, d1] of [[2, 3], [3, 4], [1, 2], [4, 5], [3, 5], [2, 5]]) for (const [n2, d2] of [[1, 2], [2, 5], [3, 5], [1, 4], [3, 4], [1, 5]]) for (const den of [10, 20, 25]) {
  const full = U * 10 * d1 / n1, butter = U * 10 * n2 / d2, dough = U * 10 + butter, count = dough * den / 100
  if (Number.isInteger(full) && full % 100 && Number.isInteger(butter) && Number.isInteger(count) && count >= 6 && count <= 40) BAKE.push([U, n1, d1, n2, d2, den])
}
X(1, rng => {
  const [U, n1, d1, n2, d2, den] = rng.pick(BAKE), full = dec(U * 10 * d1 / n1, 2), Us = dec(U, 1), f1 = `${n1}/${d1}`, f2 = `${n2}/${d2}`, bh = U * 10 * n2 / d2, Bs = dec(bh, 2), Ts = dec(U * 10 + bh, 2), count = (U * 10 + bh) * den / 100
  const flour = item(`第 1 步。照食譜做一份餅乾，要用 ${full} 公斤的麵粉。小美只做 ${f1} 份。要用幾公斤的麵粉？寫小數，不用寫單位。`, [
    S('決定算式', `做 ${f1} 份，麵粉就是 ${full} 的 ${f1} 倍：${full} × ${f1}。`, C([`${full} × ${f1}`, `${full} ÷ ${f1}`, `${full} + ${f1}`], 0), undefined, '要列哪一個算式？'),
    S('算出要用的麵粉', `${full} × ${f1} = ${Us}。`, D(Us, '公斤'), '乘以分數：乘以分子，再除以分母。先算哪一個都可以。')],
  R(0, '做不到一份，麵粉的量會怎麼樣？', ['比一整份少，因為乘以比 1 小的數', '比一整份多，因為乘法都會讓數字變大', '和一整份一樣多，因為食譜沒有改變'], `${f1} 比 1 小。乘以比 1 小的數，積比原來的數小。`),
  ['做幾分之幾份，就是一整份的幾分之幾倍。', '用一整份的量乘以這個分數。'],
  usable([E('full', '寫成一整份', full, '這是一整份的量。這次做的不到一份。', 0),
    E('divided', '用成除法', ds(div(rat(U * d1, 10 * n1), [n1, d1])), '這樣算出來比一整份還多。做不到一份，麵粉應該比較少。', 0)]))
  const butter = item(`第 2 步。小美用了 ${Us} 公斤的麵粉。奶油的重量是麵粉的 ${f2}。奶油要用幾公斤？寫小數，不用寫單位。`, [
    S('決定算式', `奶油是麵粉的 ${f2} 倍：${Us} × ${f2}。`, C([`${Us} × ${f2}`, `${Us} ÷ ${f2}`, `${Us} + ${f2}`], 0), undefined, '要列哪一個算式？'),
    S('算出奶油的重量', `${Us} × ${f2} = ${Bs}。`, D(Bs, '公斤'), '乘以分數：乘以分子，再除以分母。先算哪一個都可以。')],
  R(1, '奶油比麵粉少。怎麼從算式看出來？', [`乘數 ${f2} 比 1 小`, '被乘數是小數，小數乘了都會變小', '算式裡面從頭到尾都沒有用到加法'], `麵粉的重量乘以 ${f2}。${f2} 比 1 小，所以積比麵粉的重量小。`),
  ['奶油是麵粉的幾分之幾倍。', '用麵粉的重量乘以這個分數。'],
  usable([E('flour', '寫成麵粉的重量', Us, '這是麵粉的重量。題目問的是奶油。', 0),
    E('divided', '用成除法', ds(div(rat(U, 10), [n2, d2])), '這樣算出來奶油比麵粉還重。奶油只有麵粉的幾分之幾。', 0)]))
  const dough = item(`第 3 步。麵粉 ${Us} 公斤和奶油 ${Bs} 公斤揉成麵糰。這裡只算這兩樣材料。麵糰重幾公斤？寫小數，不用寫單位。`, [
    S('決定算式', `兩樣材料合起來，用加法：${Us} + ${Bs}。`, C([`${Us} + ${Bs}`, `${Us} × ${Bs}`, `${Us} − ${Bs}`], 0), undefined, '要列哪一個算式？'),
    S('小數點對齊再相加', `${Us} + ${Bs} = ${Ts}。`, D(Ts, '公斤'), '小數點對齊，相同的位數才能相加。')],
  R(1, '為什麼小數點要對齊？', ['相同位數的數字才能相加', '小數點對齊以後看起來比較整齊', '位數比較多的數要寫在上面'], '十分位加十分位，百分位加百分位。小數點對齊，位數就對齊了。'),
  ['兩樣材料合起來，用加法。', '小數點要對齊。'],
  [E('minus', '用成減法', dec(U * 10 - bh, 2), '這是麵粉比奶油多的重量。合起來要用加法。', 0),
    E('misaligned', '小數點沒有對齊', dec(U + bh, 2), '小數點沒有對齊。十分位要加十分位。', 1)])
  const pieces = item(`第 4 步。麵糰重 ${Ts} 公斤。每塊餅乾用 1/${den} 公斤的麵糰，剛好用完。可以做幾塊餅乾？寫整數，不用寫單位。`, [
    S('決定算式', `看 ${Ts} 裡面有幾個 1/${den}：${Ts} ÷ 1/${den}。`, C([`${Ts} ÷ 1/${den}`, `${Ts} × 1/${den}`, `1/${den} ÷ ${Ts}`], 0), undefined, '要列哪一個算式？'),
    S('除以分數，改成乘以倒數', `${Ts} × ${den} = ${count}。`, I(count, '塊'), '幾分之一的倒數是整數。用麵糰的重量乘以這個整數。')],
  R(1, `塊數 ${count} 比 ${Ts} 大很多。這樣合理嗎？`, ['合理，每塊用的麵糰比 1 公斤少很多', '不合理，除法的商都比被除數小', '合理，因為麵糰的重量是小數'], `每塊只用 1/${den} 公斤。1 公斤就可以做 ${den} 塊，所以塊數比公斤數大很多。`),
  ['看麵糰裡面有幾個「一塊的量」。', '除以幾分之一，等於乘以分母。'],
  usable([E('times', '用成乘法', ds(rat(U * 10 + bh, 100 * den)), '這樣算出來不到一塊。看裡面有幾個，要用除法。', 0),
    E('ten_times', '大了十倍', count * 10, '小數點的位置錯了，大了十倍。', 1)]))
  return { params: { U, f1, f2, den }, context: `小美照食譜做餅乾。一份食譜要用 ${full} 公斤的麵粉，她這次只做 ${f1} 份。`, items: [[1, flour], [1, butter], [1, dough], [1, pieces]] }
})
// Bike ride: speed v, first stretch a/b hour, second stretch t (hundredths of an hour), the whole route L (tenths) with done/whole = j/k.
const RIDE = []
for (const v of [12, 15, 16, 18]) for (const [a, b] of [[1, 2], [3, 4], [2, 5], [3, 5], [1, 4], [4, 5]]) for (const t of [50, 150, 25, 125, 75]) for (const [j, k] of [[1, 2], [2, 3], [3, 4], [3, 5], [4, 5], [5, 6], [2, 5]]) {
  const d1 = v * a * 100 / b, d2 = v * t, done = d1 + d2, L = done * k / j
  if ((v * a) % b && Number.isInteger(d1) && d1 % 10 === 0 && Number.isInteger(L) && L % 10 === 0 && L <= 4500 && d1 !== d2) RIDE.push([v, a, b, t, j, k])
}
X(2, rng => {
  const [v, a, b, t, j, k] = rng.pick(RIDE), f = `${a}/${b}`, d1 = v * a * 100 / b, d2 = v * t, done = d1 + d2, L = done * k / j, D1 = dec(d1, 2), D2 = dec(d2, 2), Ts = dec(t, 2), Ds = dec(done, 2), Ls = dec(L, 2)
  const D1f = rat(d1, 100), sc = done % 100 || L % 100 ? (done % 10 || L % 10 ? 100 : 10) : 1
  const speed = item(`第 1 步。小安騎腳踏車去河濱公園。前 ${f} 小時騎了 ${D1} 公里。照這樣的速度，1 小時騎幾公里？寫整數，不用寫單位。`, [
    S('決定算式', `距離 ÷ 時間 = 1 小時騎的距離：${D1} ÷ ${f}。`, C([`${D1} ÷ ${f}`, `${D1} × ${f}`, `${f} ÷ ${D1}`], 0), undefined, '要列哪一個算式？'),
    S('把小數換成分數，再乘以倒數', `${D1} = ${fs(D1f)}。${fs(D1f)} × ${b}/${a} = ${v}。`, I(v, '公里'), '除以分數，改成乘以倒數。先把小數換成分數，比較好約分。')],
  R(1, `騎不到 1 小時就騎了 ${D1} 公里。1 小時騎的距離會怎麼樣？`, [`比 ${D1} 公里多`, `比 ${D1} 公里少`, `和 ${D1} 公里一樣多`], `${f} 小時比 1 小時短。騎滿 1 小時，距離會比 ${D1} 公里多。除以比 1 小的數，商比被除數大。`),
  ['每小時騎的距離一樣。', '距離除以時間，就是一小時騎的距離。', '除以分數，等於乘以它的倒數。'],
  [E('given', '寫成已經騎的距離', D1, '這是不到一小時騎的距離。騎滿一小時會更多。', 0),
    E('times', '用成乘法', fs(mul(D1f, [a, b])), '這樣算出來比已經騎的還少。騎滿一小時應該更多。', 0)])
  const second = item(`第 2 步。小安 1 小時騎 ${v} 公里。他用同樣的速度又騎了 ${Ts} 小時。這一段騎了幾公里？寫小數或整數，不用寫單位。`, [
    S('決定算式', `1 小時的距離 × 小時數：${v} × ${Ts}。`, C([`${v} × ${Ts}`, `${v} ÷ ${Ts}`, `${v} + ${Ts}`], 0), undefined, '要列哪一個算式？'),
    S('算出這一段的距離', `${v} × ${Ts} = ${D2}。`, D(D2, '公里'), '一小時的距離乘以小時數。')],
  R(0, '為什麼用乘法？', ['每小時騎的一樣遠，幾小時就是幾倍', '時間是小數，只要是小數就都要用乘的', '距離的數字比時間的數字大，大的要乘'], `每過 1 小時就騎 ${v} 公里。騎 ${Ts} 小時，就是 ${v} 的 ${Ts} 倍。`),
  ['每小時騎的距離一樣。', '一小時的距離乘以小時數。'],
  usable([E('speed', '寫成一小時的距離', v, '這是一小時騎的距離。這一段騎的不是一小時。', 0),
    E('divided', '用成除法', ds(div([v, 1], rat(t, 100))), '這是除法的結果。求幾小時騎多遠，要用乘法。', 0)]))
  const total = item(`第 3 步。前一段騎了 ${D1} 公里，後一段騎了 ${D2} 公里。小安一共騎了幾公里？寫小數或整數，不用寫單位。`, [
    S('決定算式', `兩段合起來，用加法：${D1} + ${D2}。`, C([`${D1} + ${D2}`, `${D1} × ${D2}`, `${D1} − ${D2}`], 0), undefined, '要列哪一個算式？'),
    S('小數點對齊再相加', `${D1} + ${D2} = ${Ds}。`, D(Ds, '公里'), '小數點對齊，相同的位數才能相加。')],
  R(1, '兩段的速度一樣。還可以怎麼算？', ['先把兩段的時間加起來，再乘以速度', '先把兩段的時間乘起來，再乘以速度', '用後一段的距離除以前一段的距離'], `${v} × ${f} + ${v} × ${Ts} = ${v} × (${f} + ${Ts})。兩項都有 ${v}，可以用分配律。`),
  ['兩段合起來，用加法。', '小數點要對齊。'],
  [E('second_only', '只寫後一段', D2, '這只是後一段的距離。前一段也要加進來。', 0),
    E('first_only', '只寫前一段', D1, '這只是前一段的距離。後一段也要加進來。', 0)])
  const share = item(`第 4 步。到河濱公園的全程是 ${Ls} 公里，小安已經騎了 ${Ds} 公里。他已經騎了全程的幾分之幾？寫成最簡分數。`, [
    S('決定算式', `已經騎的 ÷ 全程：${Ds} ÷ ${Ls}。`, C([`${Ds} ÷ ${Ls}`, `${Ls} ÷ ${Ds}`, `${Ls} − ${Ds}`], 0), undefined, '要列哪一個算式？'),
    S(sc === 1 ? '寫成分數，再約分' : `兩個數都乘以 ${sc}，寫成分數，再約分`, `${Ds} ÷ ${Ls} = ${done * sc / 100}/${L * sc / 100} = ${j}/${k}。`, F(`${j}/${k}`, undefined, 'reduced'), '被除數當分子，除數當分母。兩個數先變成整數，再約分。')],
  R(1, '兩個小數相除，為什麼可以寫成分數？', ['除法可以寫成分數，被除數是分子', '小數相除算出來的答案都會比 1 小', '小數和分數不能出現在同一個算式裡面'], '整數、小數、分數都是數。a ÷ b 可以寫成 a/b。被除數和除數同乘以一個數，商不變，所以可以先變成整數。'),
  ['「幾分之幾」是用已經騎的除以全程。', '除法可以寫成分數。', '被除數和除數先同乘以一個數變成整數，再約分。'],
  [E('upside_down', '分子分母對調', `${k}/${j}`, '已經騎的距離要放在分子，全程放在分母。', 0),
    E('left', '算成還沒騎的', fs(rat(k - j, k)), '這是還沒騎的部分。題目問的是已經騎的。', 0)])
  return { params: { v, f, Ts, Ls }, context: `小安騎腳踏車去河濱公園，全程是 ${Ls} 公里。他一路上的速度都一樣。`, items: [[1, speed], [1, second], [1, total], [1, share]] }
})
// Fruit shopping: strawberries P1 per kilogram, a/b kilogram; bananas P2 per kilogram, w kilograms (tenths). The total is a multiple of 10.
const FRUIT = []
for (const P1 of [160, 200, 240, 280, 320]) for (const [a, b] of [[3, 4], [1, 2], [1, 4], [3, 5], [2, 5], [4, 5]]) for (const P2 of [30, 36, 40, 45, 48, 50, 60]) for (const w of [15, 25, 5, 35]) {
  const c1 = P1 * a / b, c2 = P2 * w / 10
  if (Number.isInteger(c1) && Number.isInteger(c2) && (c1 + c2) % 10 === 0 && c1 !== c2) FRUIT.push([P1, a, b, P2, w])
}
X(3, rng => {
  const [P1, a, b, P2, w] = rng.pick(FRUIT), f = `${a}/${b}`, W = dec(w, 1), c1 = P1 * a / b, c2 = P2 * w / 10, sum = c1 + c2, pay = sum * 9 / 10
  const berry = item(`第 1 步。草莓每公斤賣 ${P1} 元。媽媽買了 ${f} 公斤。草莓要多少元？寫整數，不用寫單位。`, [
    S('決定算式', `1 公斤的價錢 × 公斤數：${P1} × ${f}。`, C([`${P1} × ${f}`, `${P1} ÷ ${f}`, `${P1} − ${f}`], 0), undefined, '要列哪一個算式？'),
    S('算出草莓的錢', `${P1} × ${f} = ${c1}。`, I(c1, '元'), '整數乘以分數：先除以分母，再乘以分子。')],
  R(1, `買不到 1 公斤，要付的錢和 ${P1} 元比起來怎麼樣？`, [`比 ${P1} 元少`, `比 ${P1} 元多`, `和 ${P1} 元一樣`], `${f} 比 1 小。乘以比 1 小的數，積比原來的數小。`),
  ['每公斤的價錢一樣。', '一公斤的價錢乘以公斤數。'],
  [E('per_kilogram', '寫成一公斤的價錢', P1, '這是一公斤的價錢。媽媽買的不到一公斤。', 0),
    E('divided', '用成除法', fs(div([P1, 1], [a, b])), '這樣算出來比一公斤還貴。買不到一公斤，應該比較便宜。', 0)])
  const banana = item(`第 2 步。香蕉每公斤賣 ${P2} 元。媽媽買了 ${W} 公斤。香蕉要多少元？寫整數，不用寫單位。`, [
    S('決定算式', `1 公斤的價錢 × 公斤數：${P2} × ${W}。`, C([`${P2} × ${W}`, `${P2} ÷ ${W}`, `${P2} + ${W}`], 0), undefined, '要列哪一個算式？'),
    S('算出香蕉的錢', `${P2} × ${W} = ${c2}。`, I(c2, '元'), '整數乘以小數。先當成整數相乘，再點上小數點。')],
  R(0, '草莓的公斤數是分數，香蕉的公斤數是小數。算法有什麼不同？', ['沒有不同，都是 1 公斤的價錢乘以公斤數', '分數的要用除法，小數的要用乘法才對', '分數的要用乘法，小數的要用除法才對'], '分數和小數都是數。不管公斤數怎麼寫，都是「1 公斤的價錢 × 公斤數」。'),
  ['每公斤的價錢一樣。', '一公斤的價錢乘以公斤數。'],
  [E('ten_times', '大了十倍', c2 * 10, '小數點的位置錯了，大了十倍。', 1),
    E('per_kilogram', '寫成一公斤的價錢', P2, '這是一公斤的價錢。媽媽買的不是一公斤。', 0)])
  const paid = item(`第 3 步。草莓 ${c1} 元，香蕉 ${c2} 元。老闆說，今天只要付總價的 9/10。媽媽實際要付多少元？寫整數，不用寫單位。`, [
    S('算兩種水果的總價', `${c1} + ${c2} = ${sum}。`, I(sum), '草莓的錢加上香蕉的錢。', '兩種水果一共多少元？'),
    S('算總價的 9/10', `${sum} × 9/10 = ${pay}。`, I(pay, '元'), '先除以分母，再乘以分子。')],
  R(1, '「付總價的 9/10」，是多付還是少付？', ['少付，因為 9/10 比 1 小', '多付，因為乘法都會讓數字變大', '一樣多，因為 9/10 很接近 1'], '9/10 比 1 小。總價乘以 9/10，會比總價少。少掉的是總價的 1/10。'),
  ['先算兩種水果一共多少元。', '再算總價的十分之九。'],
  [E('sum', '寫成總價', sum, '這是原來的總價。老闆說只要付其中的一部分。', 1),
    E('discount', '寫成少付的錢', sum / 10, '這是少付的錢。題目問的是實際要付的錢。', 1)])
  const change = item(`第 4 步。媽媽實際要付 ${pay} 元。她拿出一張 500 元的鈔票。老闆要找回多少元？寫整數，不用寫單位。`, [
    S('決定算式', `付的錢 − 要付的錢：500 − ${pay}。`, C([`500 − ${pay}`, `500 + ${pay}`, `500 ÷ ${pay}`], 0), undefined, '要列哪一個算式？'),
    S('算出找回的錢', `500 − ${pay} = ${500 - pay}。`, I(500 - pay, '元'), '拿出的錢減掉要付的錢。')],
  R(1, `用概數檢查：${pay} 大約是 ${Math.round(pay / 10) * 10}。找回的錢大約是多少？`, [`大約 ${500 - Math.round(pay / 10) * 10} 元`, `大約 ${500 + Math.round(pay / 10) * 10} 元`, `大約 ${Math.round(pay / 10) * 10 === 250 ? 350 : Math.round(pay / 10) * 10} 元`], `500 − ${Math.round(pay / 10) * 10} = ${500 - Math.round(pay / 10) * 10}。算出來的 ${500 - pay} 元在這個數附近，合理。`),
  ['拿出的錢比要付的錢多。', '多出來的就是找回的錢。'],
  [E('original', '用原來的總價去減', 500 - sum, '這是用原來的總價去算。媽媽實際要付的比較少。', 0),
    E('paid', '寫成要付的錢', pay, '這是要付的錢。題目問的是找回的錢。', 1)])
  return { params: { P1, f, P2, W }, context: `媽媽去水果攤買草莓和香蕉。草莓每公斤 ${P1} 元，香蕉每公斤 ${P2} 元。`, items: [[1, berry], [1, banana], [2, paid], [2, change]] }
})
export const unit = U
// these questions accept a whole number, a decimal or a mixed number: show the extra cell
withMixed(unit,['mathf6.s1.d2.c', 'mathf6.s1.d3.a'])
