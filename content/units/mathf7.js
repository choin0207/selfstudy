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
init('mathf7', 7, '指數與指數律', '用指數記錄同一個數連乘，計算含次方的式子，並用指數律處理同底數的乘除、次方的次方和積的次方。', ['指數的意義與計算', '指數律'], ['N-7-6', 'N-7-7'], [
  { up: '式子裡同時有次方、乘除和加減，或要從生活情境列出次方。', down: '先做把一個次方寫成連乘再算出來的題目。' },
  { up: '要連續用兩條指數律，或要先把底數換成相同的數。', down: '先做同底數相乘、把指數相加的題目。' }])

K('指數的記法', ['同一個數連乘，可以用指數來記。', '2 × 2 × 2 × 2 × 2 記成 2⁵，讀作「2 的 5 次方」。', '下面的 2 叫做底數，右上角的 5 叫做指數，表示 2 連乘了 5 次。', '一個數的 1 次方就是它自己，例如 7¹ = 7。'],
  ['3⁴ 是多少？', '3⁴ 是 4 個 3 相乘：3 × 3 × 3 × 3 = 81。',
    '81', ['12', '這是 3 × 4。指數表示連乘的次數，不是乘以指數。'], ['64', '這是 4³ = 4 × 4 × 4。底數是 3，要連乘的是 3。'], ['7', '這是 3 + 4。指數表示底數連乘的次數。']],
  { steps: ['2⁵：底數是 2，指數是 5。', '寫成連乘：2 × 2 × 2 × 2 × 2。', '2、4、8、16、32，所以 2⁵ = 32。'] })
K('負數和分數的次方', ['底數是負數或分數時，要用括號包起來。', '(−2)³ = (−2) × (−2) × (−2) = −8。負數乘奇數次是負的，乘偶數次是正的。', '沒有括號的 −2⁴ 是「2⁴ 的相反數」，等於 −16。', '(2/3)² = 2/3 × 2/3 = 4/9。'],
  ['(−3)² 和 −3² 各是多少？', '(−3)² = (−3) × (−3) = 9。−3² 是先算 3² = 9，再加上負號，等於 −9。',
    '9 和 −9', ['9 和 9', '−3² 沒有括號，指數只管 3。先算 3²，再加負號。'], ['−9 和 −9', '(−3)² 是兩個 −3 相乘，同號相乘得正。'], ['−6 和 −6', '指數表示連乘的次數，不是乘以指數。']])
K('零次方和比大小', ['底數不是 0 時，它的 0 次方是 1，例如 5⁰ = 1。', '原因：2³、2²、2¹ 是 8、4、2，每次除以 2，再除一次就是 2⁰ = 1。', '底數相同時：底數比 1 大，指數越大數越大。', '底數在 0 和 1 之間，指數越大數反而越小。'],
  ['(1/2)² 和 (1/2)³，哪一個比較大？', '(1/2)² = 1/4，(1/2)³ = 1/8。1/4 比 1/8 大。每多乘一次 1/2，數就變成原來的一半。',
    '(1/2)²', ['(1/2)³', '底數 1/2 比 1 小。多乘一次，數會變小。'], ['一樣大', '指數不同，連乘的次數不同，結果不一樣。'], ['不能比', '兩個數都可以算出來：1/4 和 1/8。']],
  { steps: ['比較 3⁵ 和 3⁷：底數都是 3，比 1 大。', '3⁷ 比 3⁵ 多乘了兩次 3。', '乘以比 1 大的數會變大，所以 3⁷ 比較大。'] })
K('同底數相乘和相除', ['底數相同的次方相乘，指數相加：2³ × 2⁴ = 2⁷。', '因為 3 個 2 再乘以 4 個 2，一共是 7 個 2 相乘。', '底數相同的次方相除，指數相減：2⁷ ÷ 2⁴ = 2³。', '因為 7 個 2 裡約掉 4 個 2，剩下 3 個 2。'],
  ['5² × 5³ 等於 5 的幾次方？', '2 個 5 再乘以 3 個 5，一共 5 個 5 相乘，所以是 5⁵。指數相加：2 + 3 = 5。',
    '5 次方', ['6 次方', '同底數相乘是指數相加，不是指數相乘。'], ['1 次方', '這是指數相減。相乘時連乘的個數會變多，指數要相加。'], ['25 次方', '底數不用乘進指數裡。只要把指數相加。']],
  { steps: ['3⁵ ÷ 3² 寫成分數：上面 5 個 3 相乘，下面 2 個 3 相乘。', '上下約掉 2 個 3。', '剩下 3 個 3 相乘，所以 3⁵ ÷ 3² = 3³ = 27。'] })
K('次方的次方和積的次方', ['次方的次方，指數相乘：(2³)² = 2³ × 2³ = 2⁶。', '因為有 2 組，每組 3 個 2，一共 3 × 2 = 6 個 2。', '積的次方，每個因數都要乘方：(2 × 5)³ = 2³ × 5³。', '因為三組「2 × 5」裡，各有一個 2 和一個 5。', '反過來用可以湊整：2³ × 5³ = 10³ = 1000。'],
  ['(3²)⁴ 等於 3 的幾次方？', '(3²)⁴ 是 4 組 3² 相乘，每組 2 個 3，一共 2 × 4 = 8 個 3，所以是 3⁸。',
    '8 次方', ['6 次方', '次方的次方是指數相乘，不是相加。'], ['16 次方', '這是把 2 自己乘了四次。指數是 2 × 4。'], ['2 次方', '這是指數相減。次方的次方，指數要相乘。']])

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const sup = n => [...String(n)].map(d => SUP[d]).join('')
// Power as text; exponent 1 is shown as the bare base when plain is set.
const pw = (b, n, plain = false) => plain && n === 1 ? String(b) : `${b}${sup(n)}`
const num = v => v < 0 ? `−${-v}` : String(v)
const par = v => v < 0 ? `(−${-v})` : String(v)
const IN = (v, unit) => ({ type: 'int', value: v, allow_negative: true, ...(unit && { unit }) })
const EN = (...a) => ({ ...E(...a), neg: true })
const SUFI = '寫整數。答案是負數時，前面寫 -。'
// Error rows whose value is missing, not a whole number, or too large to be a believable slip are dropped.
// Two slips can land on the same number. A message that only states what the number is ("這是…") stays true whichever slip
// produced it, so it wins; otherwise the row gets one neutral message, so that no message names the wrong cause.
const NEUTRAL = '這個結果不對。次方是同一個數連乘：再檢查底數是多少、一共連乘了幾次。'
const rows = list => {
  const ok = list.filter(e => e && Number.isInteger(e.match) && Math.abs(e.match) <= 1e6)
  return ok.filter((e, i) => ok.findIndex(x => x.match === e.match) === i).map(e => {
    const same = ok.filter(x => x.match === e.match)
    return same.length === 1 ? e : same.find(x => x.message.startsWith('這是')) ?? { ...e, message: NEUTRAL }
  })
}
// [base, exponent] pairs with a value a learner can work out by hand.
const grid = spec => spec.flatMap(([b, lo, hi]) => range(lo, hi).map(n => [b, n]))

const PLAIN = grid([[2, 3, 10], [3, 2, 5], [4, 2, 4], [5, 2, 4], [6, 2, 3], [7, 2, 3], [8, 2, 3], [9, 2, 3], [10, 2, 5]])
T('s1.d1', 1, 1, false, rng => {
  const [a, n] = rng.pick(PLAIN), v = a ** n
  return { params: { a, n }, ...item(`${pw(a, n)} 是多少？`, [
    S('看指數，知道要連乘幾次', `${pw(a, n)} 的指數是 ${n}，表示 ${n} 個 ${a} 相乘：${Array(n).fill(a).join(' × ')}。`, I(n), '右上角的小數字是指數，它表示底數連乘的次數。', `${pw(a, n)} 是幾個 ${a} 相乘？`),
    S('一個一個乘出來', `${range(1, n).map(k => a ** k).join('、')}，所以 ${pw(a, n)} = ${v}。`, I(v))],
  R(1, `${pw(a, n)} 為什麼不是 ${a} × ${n}？`, ['指數是連乘的次數，不是乘數', `因為 ${a} × ${n} 的意思是 ${a} 個 ${n} 相乘`, '因為指數要先和自己相乘'], `${a} × ${n} 是 ${n} 個 ${a} 相加。${pw(a, n)} 是 ${n} 個 ${a} 相乘。指數表示底數連乘了幾次。`),
  ['下面的數是底數，右上角的小數字是指數。', '指數是幾，底數就連乘幾次。', '從第一個開始，一個一個乘。'],
  rows([E('times', '底數乘以指數', a * n, '這是底數乘以指數。指數表示底數連乘的次數。', 0),
    E('swapped', '底數和指數對調', n ** a, '底數和指數對調了。要連乘的是下面的數。', 0),
    E('one_less', '少乘一次', a ** (n - 1), '少乘了一次。再數一次要連乘幾個。', 1),
    E('one_more', '多乘一次', a ** (n + 1), '多乘了一次。再數一次要連乘幾個。', 1)])) }
})
const SIGNED = grid([[2, 2, 6], [3, 2, 4], [4, 2, 3], [5, 2, 3], [10, 2, 3]]).flatMap(p => [[...p, true], [...p, false]])
T('s1.d2.a', 1, 2, false, rng => {
  const [a, n, bracket] = rng.pick(SIGNED), v = a ** n, res = bracket && n % 2 === 0 ? v : -v, text = bracket ? `(−${a})${sup(n)}` : `−${pw(a, n)}`
  return { params: { a, n, bracket }, ...item(`${text} 是多少？${SUFI}`, [
    S(`先算 ${pw(a, n)}`, `${pw(a, n)} = ${v}。`, I(v), '先不看負號，把底數連乘。', `先不看負號。${pw(a, n)} 是多少？`),
    S('決定正負號', bracket ? `括號裡是 −${a}，一共 ${n} 個 −${a} 相乘。負數有${n % 2 ? '奇' : '偶'}數個，積是${n % 2 ? '負' : '正'}的。答案是 ${num(res)}。` : `沒有括號，指數只管 ${a}。先算出 ${v}，再加上前面的負號。答案是 ${num(res)}。`, IN(res))],
  bracket ? R(1, `${n} 個負數相乘，積的正負號怎麼決定？`, [n % 2 ? '負數有奇數個，積是負的' : '負數有偶數個，積是正的', '只要有負數，積就是負的', '看底數和指數哪個大'], '兩個負數相乘得正。負數兩個兩個配對，偶數個剛好配完，積是正的；奇數個會剩下一個，積是負的。')
    : R(1, '前面的負號為什麼沒有跟著一起乘？', ['沒有括號，指數只管緊鄰的數', '因為負號不可以放在次方裡面一起算', '因為指數是偶數時負號才會跟著一起乘'], `指數只管它左下方緊鄰的那個數。沒有括號時，底數是 ${a}，不是 −${a}。要讓負號一起乘，必須寫成 (−${a})${sup(n)}。`),
  ['先看有沒有括號：底數是負數，還是正數？', '先不看負號，算出連乘的結果。', '有括號：數一數有幾個負數相乘。沒有括號：最後才加負號。'],
  [EN('wrong_sign', '正負號錯', -res, bracket ? '正負號反了。數一數有幾個負數相乘：偶數個得正，奇數個得負。' : '沒有括號，指數只管正的那個數。算完以後再加負號。', 1),
    EN('times', '底數乘以指數', -a * n, '這是底數乘以指數。指數表示底數連乘的次數。', 0),
    EN('times_positive', '底數乘以指數', a * n, '這是底數乘以指數。指數表示底數連乘的次數。', 0)]) }
})
// Doubling and tripling stories; each has its own start values and number of rounds.
const GROW = [
  { b: 2, starts: [2, 3], n: [3, 5], unit: '層', text: (s, n) => `把 ${s} 張一樣大的薄紙疊在一起，然後整疊對摺 ${n} 次。每對摺一次，層數變成 2 倍。最後一共有幾層？`, ask: n => `對摺 ${n} 次以後，層數是原來的幾倍？` },
  { b: 2, starts: [3, 5, 7], n: [3, 7], unit: '個', text: (s, n) => `培養皿裡有 ${s} 個細菌。每過 1 小時，細菌的數量變成 2 倍。${n} 小時以後，培養皿裡有幾個細菌？`, ask: n => `${n} 小時以後，數量是原來的幾倍？` },
  { b: 3, starts: [2, 4, 5], n: [2, 4], unit: '人', text: (s, n) => `學校用接力的方式傳話。老師先告訴 ${s} 位同學，這是第 0 輪。之後每一輪，上一輪聽到的每位同學各告訴 3 位還沒聽過的人。第 ${n} 輪有幾個人聽到？`, ask: n => `第 ${n} 輪聽到的人數，是第 0 輪的幾倍？` }]
T('s1.d2.b', 1, 2, true, rng => {
  const i = rng.int(0, 2), c = GROW[i], s = rng.pick(c.starts), n = rng.int(...c.n), p = c.b ** n
  return { params: { i, s, n }, ...item(c.text(s, n), [
    S(`寫成 ${c.b} 的次方，算出倍數`, `每次變成 ${c.b} 倍，一共 ${n} 次，是 ${pw(c.b, n)} = ${p} 倍。`, I(p), '每一次都乘以同一個數。乘了幾次，指數就是幾。', c.ask(n)),
    S('原來的數量乘以倍數', `${s} × ${p} = ${s * p}。`, I(s * p, c.unit))],
  R(0, `倍數為什麼是 ${pw(c.b, n)}，不是 ${c.b} × ${n}？`, [`每一次都是「再乘以 ${c.b}」，是連乘`, '因為次數比較多的時候，規定都要改用次方', '因為題目裡的數都比較小'], `每一次的數量都是上一次的 ${c.b} 倍，所以是 ${c.b} 連乘 ${n} 次，寫成 ${pw(c.b, n)}。${c.b} × ${n} 是每次「加上」同樣多，情況不同。`),
  ['每一次都變成同樣的倍數，是連乘。', '連乘幾次，就寫成幾次方。', '最後乘以一開始的數量。'],
  rows([E('times', '用乘法代替次方', s * c.b * n, '每一次是變成幾倍，要連乘，不是乘以次數。', 0),
    E('power_only', '只算了倍數', p, '這是倍數。還要乘以一開始的數量。', 1),
    c.b ** (n - 1) !== c.b * n && E('one_less', '少乘一次', s * c.b ** (n - 1), '少乘了一次。再數一次一共變了幾次。', 0),
    E('one_more', '多乘一次', s * c.b ** (n + 1), '多乘了一次。一開始的數量還沒有變過。', 0)])) }
})
// Same-base comparison. big = base above 1.
const BASES = [['2', true], ['3', true], ['10', true], ['(3/2)', true], ['1.5', true], ['(1/2)', false], ['(1/3)', false], ['(2/3)', false], ['0.1', false], ['0.5', false]]
T('s1.d2.c', 1, 2, false, rng => {
  const [b, big] = rng.pick(BASES), ex = rng.shuffle([0, ...rng.shuffle(range(1, 7)).slice(0, 2)]), text = ex.map(n => pw(b, n)), by = ex.map((_, i) => i).sort((x, y) => big ? ex[x] - ex[y] : ex[y] - ex[x])
  return { params: { b, ex }, ...item(`把 ${text.join('、')} 三個數，由小到大排列。`, [
    S('先算 0 次方', `底數不是 0，所以 ${pw(b, 0)} = 1。`, I(1), '底數不是零時，零次方是一。', `${pw(b, 0)} 是多少？`),
    S('看底數比 1 大還是小，再排順序', big ? `底數比 1 大，每多乘一次就變大，指數越大數越大。順序是 ${by.map(i => text[i]).join('、')}。` : `底數比 1 小，每多乘一次就變小，指數越大數越小。順序是 ${by.map(i => text[i]).join('、')}。`, O(text, by))],
  big ? R(1, '底數比 1 大時，為什麼指數越大，數越大？', ['每多乘一次比 1 大的數，結果就變大', '因為指數比較大的數，寫出來的位數一定也比較多', '因為指數本身就是那個數的大小'], '指數多 1，就是多乘一次底數。乘以比 1 大的數，結果會變大，所以指數越大數越大。')
    : R(1, '底數比 1 小時，為什麼指數越大，數反而越小？', ['每多乘一次比 1 小的正數，結果就變小', '因為指數大的時候，規定要改成用除法來計算', '因為小數和分數的次方都是負數'], '指數多 1，就是多乘一次底數。乘以比 1 小的正數，結果會變小，所以指數越大數越小。這些數還是正數。'),
  ['三個數的底數相同，只要比指數。', '先看底數比一大，還是比一小。', '比一大：指數越大數越大。比一小的正數：指數越大數越小。'],
  [E('reversed', '順序反了', [...by].reverse(), big ? '這是由大到小。底數比一大時，指數小的數比較小，要排前面。' : '底數比一小，每多乘一次就變小。指數最大的數最小，要排最前面。', 1)]) }
})
// Mixed operations with powers. Each row: text, the four possible step rows, the result and typical slips.
const MIXED = [
  ...[2, 3].flatMap(a => [2, 3].flatMap(n => range(2, 5).flatMap(b => range(2, 6).map(c => {
    const p = (-a) ** n, q = b * b, r = q * c
    return { text: `(−${a})${sup(n)} + ${pw(b, 2)} × ${c}`, res: p + r, slips: [[(p + q) * c, '運算順序錯', '次方算完以後，乘法要比加法先算。'], [-p + r, '次方的正負號錯', `${n} 個負數相乘，${n % 2 ? '奇數個得負' : '偶數個得正'}。`], [p + b * 2 * c, '次方當成乘法', '次方是連乘，不是底數乘以指數。']],
      steps: [[`算 (−${a})${sup(n)}`, `${n} 個 −${a} 相乘，是 ${num(p)}。`, IN(p), '先算次方。數一數有幾個負數相乘。', `(−${a})${sup(n)} 是多少？負數的前面寫 -。`], [`算 ${pw(b, 2)}，再乘以 ${c}`, `${pw(b, 2)} = ${q}，${q} × ${c} = ${r}。`, I(r), '次方算完以後，先做乘法。', `${pw(b, 2)} × ${c} 是多少？`], ['最後做加法', `${par(p)} + ${r} = ${num(p + r)}。`, IN(p + r)]] }
  })))),
  ...range(3, 6).flatMap(n => [2, 4, 8].flatMap(d => range(3, 20).map(p => {
    const v = 2 ** n, q = -v / d
    return { text: `${p} − ${pw(2, n)} ÷ (−${d})`, res: p - q, slips: [[p + q, '商的正負號錯', '正數除以負數，商是負的。減一個負數，等於加一個正數。'], [(p - v) / -d, '運算順序錯', '次方算完以後，除法要比減法先算。']],
      steps: [[`算 ${pw(2, n)}`, `${pw(2, n)} = ${v}。`, I(v), '先算次方。', `${pw(2, n)} 是多少？`], ['再算除法', `${v} ÷ (−${d}) = ${num(q)}。異號相除，商是負的。`, IN(q), '次方算完以後，先做除法。先決定正負號。', `${v} ÷ (−${d}) 是多少？負數的前面寫 -。`], ['最後做減法', `${p} − ${par(q)} = ${p} + ${-q} = ${p - q}。`, IN(p - q)]] }
  }))).filter(x => Number.isInteger(x.res)),
  ...grid([[2, 2, 4], [3, 2, 3], [4, 2, 2]]).flatMap(([a, n]) => range(2, 7).flatMap(b => [3, 5, 7, 9].map(c => {
    const p = -(a ** n), q = b * b
    return { text: `−${pw(a, n)} + (−${b})${sup(2)} × ${pw(c, 0)}`, res: p + q, slips: [[p, '0 次方當成 0', '底數不是零時，零次方是一，不是零。'], [-p + q, '第一項的正負號錯', '第一項沒有括號，指數只管正的那個數，算完再加負號。'], [p - q, '第二項的正負號錯', '兩個負數相乘，積是正的。']],
      steps: [[`算 −${pw(a, n)}`, `沒有括號，先算 ${pw(a, n)} = ${-p}，再加負號，是 ${num(p)}。`, IN(p), '沒有括號，指數只管正的那個數。算完再加負號。', `−${pw(a, n)} 是多少？負數的前面寫 -。`], [`算 (−${b})${sup(2)}`, `兩個 −${b} 相乘，是 ${q}。`, I(q), '兩個負數相乘，積是正的。', `(−${b})${sup(2)} 是多少？`], [`算 ${pw(c, 0)}`, `底數不是 0，所以 ${pw(c, 0)} = 1。`, I(1), '底數不是零時，零次方是一。', `${pw(c, 0)} 是多少？`], ['先乘再加', `${q} × 1 = ${q}，${par(p)} + ${q} = ${num(p + q)}。`, IN(p + q)]] }
  })))].filter(x => x.res !== 0)
T('s1.d3.a', 1, 3, false, rng => {
  const kind = rng.int(0, 2), pool = MIXED.filter(x => kind === 1 ? /^\d/.test(x.text) : x.text[0] === '(−'[kind / 2]), x = rng.pick(pool)
  return { params: { text: x.text }, ...item(`${x.text} 是多少？${SUFI}`,
    x.steps.map(([name, text, blank, hint, ask]) => S(name, text, blank, hint, ask)),
  R(0, '這個式子裡，為什麼先算次方？', ['次方是連乘的縮寫，要先算出它的值', '因為次方剛好寫在這個式子的最前面，要由左到右算', '因為次方裡的數字比較小，小的數要先算'], '運算順序：先算括號和次方，再算乘除，最後算加減。次方是「同一個數連乘」的縮寫，要先把它算成一個數。'),
  ['運算順序：先算次方，再算乘除，最後算加減。', '每個次方都要看清楚：負號有沒有在括號裡。', '每算一步，都先決定正負號。'],
  rows(x.slips.map(([v, label, message], k) => EN('slip_' + k, label, v, message, x.steps.length - 1)))) }
})
// Longer growth stories with their own ranges.
const LONGER = [
  ...range(4, 10).map(n => ({ text: `一張紙的厚度是 0.1 公釐。假設可以把它一直對摺下去，對摺 ${n} 次以後，這疊紙厚幾公釐？`, answer: D(2 ** n / 10, '公釐'),
    steps: [['算出層數', `每對摺一次，層數變成 2 倍。對摺 ${n} 次是 ${pw(2, n)} = ${2 ** n} 層。`, I(2 ** n), '每對摺一次，層數變成兩倍，是連乘。', `對摺 ${n} 次以後，一共有幾層？`], ['層數乘以一張的厚度', `0.1 × ${2 ** n} = ${2 ** n / 10}。`, D(2 ** n / 10, '公釐')]],
    slips: [[2 * n / 10, '用乘法代替次方', '每對摺一次是變成兩倍，要連乘，不是乘以次數。'], [2 ** n, '只算了層數', '這是層數。還要乘以一張紙的厚度。'], [2 ** (n - 1) / 10, '少摺一次', '少算了一次對摺。'], [2 ** (n + 1) / 10, '多摺一次', '多算了一次對摺。']] })),
  ...[2, 3, 5, 10].flatMap(s => [1, 2, 3].map(h => ({ text: `實驗室裡有 ${s} 個細胞。每過 20 分鐘，每個細胞都分裂成 2 個。${h} 小時以後，一共有幾個細胞？`, answer: I(s * 2 ** (3 * h), '個'),
    steps: [['算出分裂了幾次', `1 小時有 3 個 20 分鐘，${h} 小時一共分裂 ${3 * h} 次。`, I(3 * h), '一小時是六十分鐘，可以分成幾個二十分鐘？', `${h} 小時裡，細胞分裂了幾次？`], ['算出變成幾倍', `每分裂一次變成 2 倍，${3 * h} 次是 ${pw(2, 3 * h)} = ${2 ** (3 * h)} 倍。`, I(2 ** (3 * h)), '每一次都變成兩倍，是連乘。', '細胞的數量變成原來的幾倍？'], ['原來的數量乘以倍數', `${s} × ${2 ** (3 * h)} = ${s * 2 ** (3 * h)}。`, I(s * 2 ** (3 * h), '個')]],
    slips: [[s * 2 ** h, '用小時當次數', '每二十分鐘就分裂一次，不是每小時一次。'], [s * 2 * 3 * h, '用乘法代替次方', '每一次是變成兩倍，要連乘，不是乘以次數。'], [2 ** (3 * h), '只算了倍數', '這是倍數。還要乘以一開始的數量。']] }))),
  ...range(3, 6).flatMap(n => range(1, n - 1).map(m => ({ text: `社區用接力的方式通知活動。第 1 輪通知了 3 戶，之後每一輪，上一輪被通知的每一戶各通知 3 戶新的人家。第 ${n} 輪通知的戶數，比第 ${m} 輪多幾戶？`, answer: I(3 ** n - 3 ** m, '戶'),
    steps: [[`算第 ${n} 輪`, `每一輪是上一輪的 3 倍。第 ${n} 輪是 ${pw(3, n)} = ${3 ** n} 戶。`, I(3 ** n), '第一輪是三戶，每一輪都是上一輪的三倍。', `第 ${n} 輪通知了幾戶？`], [`算第 ${m} 輪`, `第 ${m} 輪是 ${pw(3, m, true)} = ${3 ** m} 戶。`, I(3 ** m), '第一輪是三戶，每一輪都是上一輪的三倍。', `第 ${m} 輪通知了幾戶？`], ['相減', `${3 ** n} − ${3 ** m} = ${3 ** n - 3 ** m}。`, I(3 ** n - 3 ** m, '戶')]],
    slips: [[3 ** (n - m), '指數相減', '兩個次方相減，不能只把指數相減。要先各自算出值。'], [3 * n - 3 * m, '用乘法代替次方', '每一輪是上一輪的三倍，要連乘，不是乘以輪數。'], [3 ** n, '只算了一輪', '這是其中一輪的戶數。題目問的是兩輪相差多少。']] })))]
T('s1.d3.b', 1, 3, true, rng => {
  const x = rng.pick(LONGER)
  return { params: { text: x.text }, ...item(x.text, x.steps.map(([name, text, blank, hint, ask]) => S(name, text, blank, hint, ask)),
  R(x.steps.length - 2, '這種「每次變成幾倍」的變化，為什麼用次方來算？', ['同一個倍數連乘了很多次', '因為數字很大的時候都要用次方', '因為題目裡有出現「次」這個字'], '每一次的數量都是上一次的固定倍數，所以是同一個數連乘。同一個數連乘幾次，就寫成幾次方。'),
  ['每一次都變成同樣的倍數，是連乘。', '先弄清楚一共變了幾次。', '連乘幾次，就寫成幾次方，再算出來。'],
  x.slips.filter(([v]) => v > 0).map(([v, label, message], k) => E('slip_' + k, label, v, message, x.steps.length - 1))) }
})

const p1 = ['5 個 2 相乘', '2 個 5 相乘', '2 乘以 5', '2 加 5']
B('s1.b1', 1, 1, false, item('2⁵ 表示什麼意思？', [
  S('把 2⁵ 算出來', '2 × 2 × 2 × 2 × 2 = 32。', I(32), undefined, '2⁵ 是多少？'),
  S('選出正確的意思', '2⁵ 的底數是 2，指數是 5，表示 5 個 2 相乘。2 個 5 相乘是 5² = 25，不一樣。', C(p1, 0))],
R(1, '「2 個 5 相乘」為什麼不對？', ['那是 5²，底數和指數對調了', '因為 5 比 2 大，大的數要當底數', '因為相乘的時候順序不可以隨便交換'], '2 個 5 相乘寫成 5²，等於 25。2⁵ 的底數是 2，要連乘的是 2，一共乘 5 次，等於 32。'),
['下面的數是底數，是要連乘的數。', '右上角的數是指數，是連乘的次數。'],
[E('swapped', '底數和指數對調', 1, '底數和指數對調了。要連乘的是下面的數。', 1),
  E('times', '當成乘法', 2, '指數表示底數連乘的次數，不是乘以指數。', 0),
  E('plus', '當成加法', 3, '指數表示底數連乘的次數，不是相加。', 0)]))
const p2 = ['5⁰', '(−3)⁰', '0⁵', '1⁷', '(−1)³', '(1/2)⁰']
B('s1.b2', 1, 2, false, item('下面哪些數等於 1？選出全部。', [
  S('算 (−1)³', '(−1) × (−1) × (−1) = −1。三個負數相乘，積是負的。', IN(-1), undefined, '(−1)³ 是多少？負數的前面寫 -。'),
  S('每一個都算出來，選出等於 1 的', '底數不是 0 時，0 次方是 1，所以 5⁰、(−3)⁰、(1/2)⁰ 都是 1。1⁷ 是 7 個 1 相乘，也是 1。0⁵ 是 5 個 0 相乘，等於 0。(−1)³ 是 −1。', M(p2, [0, 1, 3, 5]))],
R(1, '(−3)⁰ 的底數是負數，為什麼也是 1？', ['不是 0 的數，0 次方都是 1', '因為負數不管幾次方，結果都要變成正數', '因為 0 不管乘以什麼數，結果都是 1'], '0 次方是 1 的規則，對所有不是 0 的底數都成立，負數和分數也一樣。'),
['指數是零、底數不是零：結果是一。', '其他的照定義連乘，注意正負號。'],
[E('zero_base', '以為 0 的次方是 1', [0, 1, 2, 5], '零連乘幾次都是零，不是一。另外，還有一個等於一的沒有選到。', 1),
  E('negative_one', '(−1)³ 的正負號錯', [0, 1, 4, 5], '三個負數相乘，積是負的。另外，還有一個等於一的沒有選到。', 0),
  E('negative_base_missed', '負數底數的沒選', [0, 2, 3, 5], '有一個選到的其實是零。另外，底數是負數時，零次方也是一。', 1)]))
const p3 = ['沒有括號，指數只管 3，要先算 3² 再加負號', '3² 應該是 6，不是 9', '負數不能有次方', '她沒有錯']
B('s1.b3', 1, 2, true, item('小美的作業寫著：−3² = (−3) × (−3) = 9。她的算法哪裡有問題？', [
  S('自己算 −3²', '沒有括號，先算 3² = 9，再加上負號，是 −9。', IN(-9), undefined, '−3² 是多少？負數的前面寫 -。'),
  S('選出問題在哪裡', '她把 −3² 當成 (−3)² 來算。沒有括號時，指數只管緊鄰的 3，負號不在次方裡面。', C(p3, 0))],
R(1, '要表示「兩個 −3 相乘」，應該怎麼寫？', ['(−3)²', '−3²', '−(3²)'], '底數是負數時，要用括號把負號一起包起來，寫成 (−3)²。−3² 和 −(3²) 都是先算 3² 再加負號。'),
['先看式子裡有沒有括號。', '沒有括號時，指數只管它緊鄰的那個數。'],
[E('square', '以為平方算錯', 1, '三乘以三是九，這裡她沒有算錯。問題出在負號。', 1),
  E('not_allowed', '以為負數不能有次方', 2, '負數可以有次方，但是要用括號把負號包起來。', 1),
  E('fine', '以為沒有錯', 3, '這個式子沒有括號。負號有沒有在次方裡面？', 0)]))
B('s1.b4', 1, 3, false, item(`(−1/2)³ × (−2)⁴ 是多少？${SUFI}`, [
  S('算 (−1/2)³', '三個 −1/2 相乘：負數有奇數個，積是負的。1/2 × 1/2 × 1/2 = 1/8，所以是 −1/8。', { type: 'fraction', value: '-1/8', form: 'any', mixed: true }, undefined, '(−1/2)³ 是多少？負數按「正負號」或在前面寫 -。可以寫分數或小數。'),
  S('算 (−2)⁴', '四個 −2 相乘：負數有偶數個，積是正的。2 × 2 × 2 × 2 = 16。', I(16), undefined, '(−2)⁴ 是多少？'),
  S('兩個結果相乘', '(−1/8) × 16 = −2。', IN(-2))],
R(2, '最後的積為什麼是負的？', ['負數乘以正數，異號得負', '因為兩個底數都是負數，所以積是負的', '因為兩個指數的和是奇數，所以是負的'], '(−1/2)³ 是負數，(−2)⁴ 是正數。異號相乘，積是負的。'),
['兩個次方分開算，每個都先決定正負號。', '負數乘奇數次是負的，乘偶數次是正的。', '最後把兩個結果相乘。'],
[EN('wrong_sign', '正負號錯', 2, '第一個次方是負的，第二個是正的。異號相乘得負。', 2),
  EN('half_as_two', '把 1/2 當成 2', -128, '第一個次方的底數是 −1/2。1/2 連乘三次是 1/8，不是 8。', 0),
  EN('times', '次方當成乘法', 12, '次方是連乘，不是底數乘以指數。', 0)]))

// Same-base products: [base, m, n] with m + n small enough to work out by hand.
const PRODUCTS = [[2, 10], [3, 7], [5, 5], [10, 7]].flatMap(([a, top]) => range(1, 6).flatMap(m => range(1, 6).filter(n => m + n <= top && m + n > 2).map(n => [a, m, n])))
T('s2.d1', 2, 1, false, rng => {
  const [a, m, n] = rng.pick(PRODUCTS), expr = `${pw(a, m, true)} × ${pw(a, n, true)}`, v = a ** (m + n)
  return { params: { a, m, n }, ...item(`${expr} 是多少？先寫成 ${a} 的次方，再算出來。`, [
    S('同底數相乘，指數相加', `${m === 1 || n === 1 ? `${a} 就是 ${pw(a, 1)}。` : ''}${m} 個 ${a} 再乘以 ${n} 個 ${a}，一共 ${m + n} 個 ${a} 相乘，是 ${pw(a, m + n)}。`, I(m + n), '數一數一共有幾個相同的數相乘。沒有寫指數的數，指數是一。', `${expr} 等於 ${a} 的幾次方？`),
    S('算出值', `${pw(a, m + n)} = ${v}。`, I(v))],
  R(0, '同底數相乘，指數為什麼是相加？', ['連乘的個數合在一起', '因為乘法和加法的結果相同', '因為指數比較小，所以用加的'], `前面有 ${m} 個 ${a} 相乘，後面有 ${n} 個 ${a} 相乘。乘在一起，一共是 ${m + n} 個 ${a} 相乘，所以指數相加。`),
  ['兩個數的底數相同。', '數一數一共有幾個底數相乘：把兩個指數相加。', '寫成一個次方以後，再算出值。'],
  rows([m > 1 && n > 1 && m * n !== m + n && E('exponents_multiplied', '指數相乘', a ** (m * n), '同底數相乘是指數相加，不是指數相乘。', 0),
    E('exponent_only', '只寫了指數', m + n, '這是指數。還要把次方的值算出來。', 1),
    E('added', '兩個次方相加', a ** m + a ** n, '題目是相乘，不是把兩個次方的值相加。', 1),
    (m === 1 || n === 1) && E('one_less', '少乘一次', a ** (m + n - 1), '少乘了一次。沒有寫指數的數，指數是一，不是零。', 0)])) }
})
const QUOTIENTS = [[2, 12], [3, 8], [5, 6], [10, 8]].flatMap(([a, top]) => range(2, top).flatMap(m => range(1, m).filter(n => a ** (m - n) <= 100000).map(n => [a, m, n])))
T('s2.d2.a', 2, 2, false, rng => {
  const [a, m, n] = rng.pick(QUOTIENTS), expr = `${pw(a, m)} ÷ ${pw(a, n, true)}`, d = m - n, v = a ** d
  return { params: { a, m, n }, ...item(`${expr} 是多少？先寫成 ${a} 的次方，再算出來。`, [
    S('同底數相除，指數相減', `${m} 個 ${a} 相乘，約掉 ${n} 個 ${a}，剩下 ${d} 個，是 ${pw(a, d)}。`, I(d), '被除數的指數減除數的指數。沒有寫指數的數，指數是一。', `${expr} 等於 ${a} 的幾次方？`),
    S('算出值', d === 0 ? `底數不是 0，所以 ${pw(a, 0)} = 1。一個數除以自己也是 1。` : `${pw(a, d)} = ${v}。`, I(v))],
  d === 0 ? R(1, `${pw(a, 0)} 為什麼是 1，不是 0？`, ['一個不是 0 的數除以自己是 1', '因為 0 次方表示沒有乘，所以什麼都沒有', '因為指數是 0 的時候，底數會變成 1'], `${pw(a, m)} ÷ ${pw(a, m)} 是一個數除以自己，等於 1。用指數律算是 ${pw(a, 0)}，所以 ${pw(a, 0)} = 1。`)
    : R(0, '同底數相除，指數為什麼是相減？', ['除法會把相同的因數約掉', '因為除法就是減法', '因為被除數的指數比較大，所以要用減的'], `把除法寫成分數，上面有 ${m} 個 ${a}，下面有 ${n} 個 ${a}。上下約掉 ${n} 個，上面剩下 ${d} 個，所以指數相減。`),
  ['兩個數的底數相同。', '相除是約掉相同的因數：把兩個指數相減。', '寫成一個次方以後，再算出值。指數是零時，值是一。'],
  rows([m % n === 0 && m / n !== d && E('exponents_divided', '指數相除', a ** (m / n), '同底數相除是指數相減，不是指數相除。', 0),
    E('exponents_added', '指數相加', a ** (m + n), '相除是約掉相同的因數，指數要相減，不是相加。', 0),
    d > 1 && E('exponent_only', '只寫了指數', d, '這是指數。還要把次方的值算出來。', 1),
    d === 0 && EN('zero', '0 次方當成 0', 0, '底數不是零時，零次方是一。一個數除以自己也是一。', 1),
    d === 1 && E('one', '1 次方當成 1', 1, '一次方是底數自己，不是一。', 1)])) }
})
const TOWERS = [[2, 12], [3, 8], [5, 6], [10, 8]].flatMap(([a, top]) => range(2, 6).flatMap(m => range(2, 6).filter(n => m * n <= top).map(n => [a, m, n])))
T('s2.d2.b', 2, 2, false, rng => {
  const [a, m, n] = rng.pick(TOWERS), expr = `(${pw(a, m)})${sup(n)}`, v = a ** (m * n)
  return { params: { a, m, n }, ...item(`${expr} 是多少？先寫成 ${a} 的次方，再算出來。`, [
    S('次方的次方，指數相乘', `${expr} 是 ${n} 組 ${pw(a, m)} 相乘，每組有 ${m} 個 ${a}，一共 ${m} × ${n} = ${m * n} 個 ${a}，是 ${pw(a, m * n)}。`, I(m * n), '外面的指數是有幾組，裡面的指數是每組有幾個。', `${expr} 等於 ${a} 的幾次方？`),
    S('算出值', `${pw(a, m * n)} = ${v}。`, I(v))],
  R(0, '次方的次方，指數為什麼是相乘？', [`有 ${n} 組，每組 ${m} 個，總數要用乘的`, '因為括號外面的數都要用乘的', '因為相加的結果太小了'], `${expr} 表示 ${pw(a, m)} 連乘 ${n} 次。每一個 ${pw(a, m)} 裡有 ${m} 個 ${a}，${n} 組一共有 ${m} × ${n} 個 ${a}。`),
  ['外面的指數表示：括號裡的數連乘幾次。', '每一組有幾個底數？一共有幾組？', '總共的個數是兩個指數相乘。'],
  rows([m * n !== m + n && E('exponents_added', '指數相加', a ** (m + n), '次方的次方是指數相乘。指數相加是同底數相乘的規則。', 0),
    E('inner_times', '裡面的值乘以外面的指數', a ** m * n, '外面的指數是連乘的次數，不是乘以它。', 0),
    E('exponent_only', '只寫了指數', m * n, '這是指數。還要把次方的值算出來。', 1),
    m ** n !== m * n && E('exponent_power', '指數自己乘方', a ** (m ** n), '指數是兩個相乘，不是裡面的指數自己連乘。', 0)])) }
})
// Counting stories for the product rule; each has its own base and sizes.
const COMBOS = [
  ...range(2, 5).flatMap(m => range(2, 5).map(n => ({ b: 2, m, n, unit: '種', text: `舞台上有一排 ${m} 盞燈，每盞燈可以開或關，一共可以排出 ${pw(2, m)} 種燈光。後來在旁邊又加裝一排 ${n} 盞燈，可以排出 ${pw(2, n)} 種。兩排燈一起用，每一種配每一種，一共可以排出 ${pw(2, m)} × ${pw(2, n)} 種燈光。這是幾種？` }))),
  ...[[2, 1], [2, 2], [3, 1], [3, 2], [4, 1]].map(([m, n]) => ({ b: 10, m, n, unit: '組', text: `一個行李箱的密碼鎖有 ${m} 個數字轉盤，每個轉盤可以轉到 0 到 9，一共有 ${pw(10, m)} 組密碼。如果再加裝 ${n} 個同樣的轉盤，新加的部分有 ${pw(10, n, true)} 組，合起來一共有 ${pw(10, m)} × ${pw(10, n, true)} 組密碼。這是幾組？` })),
  ...range(1, 3).flatMap(m => range(1, 3).filter(n => m + n > 2).map(n => ({ b: 3, m, n, unit: '種', text: `一串裝飾燈的每個燈泡可以亮紅、黃、綠三種顏色。前段有 ${m} 個燈泡，可以亮出 ${pw(3, m, true)} 種樣子；後段有 ${n} 個燈泡，可以亮出 ${pw(3, n, true)} 種樣子。前段的每一種配後段的每一種，整串一共可以亮出 ${pw(3, m, true)} × ${pw(3, n, true)} 種樣子。這是幾種？` })))]
T('s2.d2.c', 2, 2, true, rng => {
  const { b, m, n, unit, text } = rng.pick(COMBOS), v = b ** (m + n)
  return { params: { b, m, n }, ...item(text, [
    S('同底數相乘，指數相加', `${m === 1 || n === 1 ? `${b} 就是 ${pw(b, 1)}。` : ''}${pw(b, m, true)} × ${pw(b, n, true)} = ${pw(b, m + n)}。`, I(m + n), '兩個次方的底數相同。相乘時，指數相加。沒有寫指數的數，指數是一。', `${pw(b, m, true)} × ${pw(b, n, true)} 等於 ${b} 的幾次方？`),
    S('算出值', `${pw(b, m + n)} = ${v}。`, I(v, unit))],
  R(0, `合起來的結果，為什麼剛好是 ${m + n} 個 ${b} 相乘？`, [`合起來一共有 ${m + n} 個，每個都有 ${b} 種`, '因為兩個部分的數量要相加', '因為指數大的那一部分比較重要'], `合起來一共有 ${m} + ${n} = ${m + n} 個，每一個都有 ${b} 種選擇，所以是 ${m + n} 個 ${b} 相乘。這和指數相加的結果一樣。`),
  ['兩個次方的底數相同。', '相乘時，把兩個指數相加。', '寫成一個次方以後，再算出值。'],
  rows([E('added', '兩個部分相加', b ** m + b ** n, '每一種要配每一種，是相乘，不是把兩個數量相加。', 1),
    m * n !== m + n && E('exponents_multiplied', '指數相乘', b ** (m * n), '同底數相乘是指數相加，不是指數相乘。', 0),
    E('exponent_only', '只寫了指數', m + n, '這是指數。還要把次方的值算出來。', 1),
    E('times', '底數乘以指數', b * (m + n), '次方是連乘，不是底數乘以指數。', 1)])) }
})
// Power of a product, used in both directions.
const PAIRS = [[2, 5, 6], [4, 25, 3], [5, 20, 3], [2, 50, 3], [4, 5, 4], [5, 6, 4], [2, 15, 4], [5, 8, 3], [2, 3, 5], [3, 10, 4]].flatMap(([a, b, top]) => range(2, top).map(n => ({ a, b, n, kind: 0 })))
const TENS = range(2, 9).flatMap(a => [2, 3].map(n => ({ a, b: 10, n, kind: 1 })))
T('s2.d3.a', 2, 3, false, rng => {
  const { a, b, n, kind } = rng.pick(rng.int(0, 2) ? PAIRS : TENS), ab = a * b, v = ab ** n
  if (kind === 0) return { params: { a, b, n, kind }, ...item(`${pw(a, n)} × ${pw(b, n)} 是多少？兩個次方的指數相同，先把底數乘起來再算。`, [
    S('指數相同，先把底數相乘', `${pw(a, n)} × ${pw(b, n)} = (${a} × ${b})${sup(n)} = ${pw(ab, n)}。`, I(ab), '兩個次方的指數相同時，可以先把底數相乘。', `${a} × ${b} 是多少？`),
    S('算出值', `${pw(ab, n)} = ${v}。`, I(v))],
  R(0, '指數相同時，為什麼可以先把底數相乘？', [`可以重新配成 ${n} 組「${a} × ${b}」`, '因為指數相同的數都可以直接合併', '因為底數相乘以後，指數就可以去掉'], `${pw(a, n)} × ${pw(b, n)} 裡有 ${n} 個 ${a} 和 ${n} 個 ${b}。乘法可以交換順序，一個 ${a} 配一個 ${b}，剛好配成 ${n} 組 ${a} × ${b}。`),
  ['兩個次方的指數相同。', '先把兩個底數相乘，指數不變。', '乘出來的底數如果是整十、整百，就很好算。'],
  rows([E('exponents_added', '指數也相加', ab ** (2 * n), '底數相乘以後，指數不變，不用相加。', 1),
    E('no_power', '忘了乘方', ab, '這是底數相乘的結果。還要照原來的指數乘方。', 1),
    E('times', '底數乘以指數', ab * n, '次方是連乘，不是底數乘以指數。', 1),
    E('one_less', '少乘一次', ab ** (n - 1), '少乘了一次。再數一次指數是多少。', 1)])) }
  const p = a ** n, q = 10 ** n
  return { params: { a, b, n, kind }, ...item(`${pw(ab, n)} 是多少？把 ${ab} 寫成 ${a} × 10，用「積的次方」來算。`, [
    S(`算 ${pw(a, n)}`, `${pw(ab, n)} = (${a} × 10)${sup(n)} = ${pw(a, n)} × ${pw(10, n)}。${pw(a, n)} = ${p}。`, I(p), '積的次方，每一個因數都要乘方。先算第一個。', `${pw(a, n)} 是多少？`),
    S(`算 ${pw(10, n)}`, `${pw(10, n)} = ${q}。`, I(q), '十的幾次方，一的後面就有幾個零。', `${pw(10, n)} 是多少？`),
    S('兩個結果相乘', `${p} × ${q} = ${v}。`, I(v))],
  R(1, `積的次方，為什麼 10 也要${n === 2 ? '平方' : '立方'}？`, ['每一組裡都有一個 10', '因為 10 的次方比較好算', '因為兩個因數的指數要加起來'], `(${a} × 10)${sup(n)} 是 ${n} 組「${a} × 10」相乘。每一組裡有一個 ${a}，也有一個 10，所以兩個數都要乘 ${n} 次。`),
  ['把底數拆成兩個數相乘。', '積的次方：每一個因數都要乘方。', '兩個次方分別算出來，再相乘。'],
  rows([E('ten_not_raised', '10 沒有乘方', p * 10, '十也要乘方。每一組裡都有一個十。', 1),
    E('first_not_raised', '第一個因數沒有乘方', a * q, '第一個因數也要乘方。每一組裡都有它。', 0),
    E('times', '底數乘以指數', ab * n, '次方是連乘，不是底數乘以指數。', 2),
    n === 3 && E('one_zero_less', '少一個零', v / 10, '少了一個零。再算一次十的次方。', 1)])) }
})
// Two-law stories: storage sizes (product then quotient) and repeated doubling (power of a power).
const LAWS = [
  ...range(4, 9).flatMap(f => range(3, 7).map(g => ({ text: `1 GB 等於 2¹⁰ MB。一支隨身碟的容量是 ${pw(2, g)} GB，一部影片的大小是 ${pw(2, f)} MB。這支隨身碟最多可以放幾部這樣的影片？`, unit: '部',
    steps: [['把隨身碟的容量換成 MB', `${pw(2, g)} × 2¹⁰ = ${pw(2, g + 10)}。同底數相乘，指數相加。`, I(g + 10), '一 GB 是二的十次方 MB。同底數相乘，指數相加。', `隨身碟的容量是 2 的幾次方 MB？`], ['容量除以一部影片的大小', `${pw(2, g + 10)} ÷ ${pw(2, f)} = ${pw(2, g + 10 - f)}。同底數相除，指數相減。`, I(g + 10 - f), '同底數相除，指數相減。', '可以放的影片數是 2 的幾次方？'], ['算出值', `${pw(2, g + 10 - f)} = ${2 ** (g + 10 - f)}。`, I(2 ** (g + 10 - f), '部')]],
    slips: [[2 ** (g + 10 + f), '相除卻把指數相加', '相除是指數相減，不是相加。'], [g + 10 - f, '只寫了指數', '這是指數。還要把次方的值算出來。'], [g >= f && 2 ** (g - f), '沒有換單位', '隨身碟的單位是 GB，影片的單位是 MB。要先換成相同的單位。']] }))),
  ...[[20, 3, [2, 3, 4]], [30, 2, [2, 3, 4, 5, 6]]].flatMap(([min, k, hours]) => hours.map(h => ({ text: `實驗室裡的一種細菌每 ${min} 分鐘數量變成 2 倍，所以 1 小時會變成 ${pw(2, k)} 倍。照這樣下去，${h} 小時以後的數量是原來的 (${pw(2, k)})${sup(h)} 倍。這是幾倍？`, unit: '倍',
    steps: [['次方的次方，指數相乘', `(${pw(2, k)})${sup(h)} 是 ${h} 組 ${pw(2, k)} 相乘，一共 ${k} × ${h} = ${k * h} 個 2，是 ${pw(2, k * h)}。`, I(k * h), '外面的指數是有幾組，裡面的指數是每組有幾個。', `(${pw(2, k)})${sup(h)} 等於 2 的幾次方？`], ['算出值', `${pw(2, k * h)} = ${2 ** (k * h)}。`, I(2 ** (k * h), '倍')]],
    slips: [[k + h !== k * h && 2 ** (k + h), '指數相加', '次方的次方是指數相乘，不是相加。'], [2 ** k * h, '用乘法代替次方', '每一小時都是「再乘以」同樣的倍數，要連乘。'], [k * h, '只寫了指數', '這是指數。還要把次方的值算出來。']] })))]
T('s2.d3.b', 2, 3, true, rng => {
  const x = rng.pick(LAWS)
  return { params: { text: x.text }, ...item(x.text, x.steps.map(([name, text, blank, hint, ask]) => S(name, text, blank, hint, ask)),
  x.steps.length === 3 ? R(1, '算可以放幾部，為什麼把指數相減？', ['同底數相除，約掉相同的因數', '因為影片比隨身碟小', '因為 MB 比 GB 小，要用減的'], '兩個數都寫成 2 的次方以後，相除就是約掉相同個數的 2，所以指數相減。')
    : R(0, '這裡的兩個指數，為什麼是相乘？', ['每小時一組，幾小時就有幾組', '因為時間越久，要乘的數越大', '因為括號外面的指數都要用加的'], '每一小時都變成同樣的倍數，幾小時就是這個倍數連乘幾次。每一組裡 2 的個數相同，總個數是兩個指數相乘。'),
  ['先把每個量都寫成同一個底數的次方。', '同底數相乘：指數相加。相除：指數相減。次方的次方：指數相乘。', '最後才把次方的值算出來。'],
  rows(x.slips.filter(([v]) => v).map(([v, label, message], k) => E('slip_' + k, label, v, message, x.steps.length - 1)))) }
})

const r1 = ['3⁶', '3⁸', '9⁶', '9⁸']
B('s2.b1', 2, 1, false, item('3² × 3⁴ 等於下面哪一個？', [
  S('數一數一共有幾個 3 相乘', '3² 是 2 個 3 相乘，3⁴ 是 4 個 3 相乘。乘在一起是 6 個 3 相乘。', I(6), undefined, '3² × 3⁴ 裡，一共有幾個 3 相乘？'),
  S('選出正確的寫法', '6 個 3 相乘寫成 3⁶。底數還是 3，指數相加。', C(r1, 0))],
R(1, '底數為什麼還是 3，不會變成 9？', ['相乘的每一個數都還是 3', '因為 9 太大了', '因為只有指數是偶數時，底數才會變'], '3² × 3⁴ 寫開來是 3 × 3 × 3 × 3 × 3 × 3，裡面的每個因數都是 3，所以底數不變，只是個數變多。'),
['把兩個次方都寫成連乘。', '數一數一共有幾個相同的數相乘。'],
[E('exponents_multiplied', '指數相乘', 1, '同底數相乘是指數相加，不是指數相乘。', 0),
  E('bases_multiplied', '底數也相乘', 2, '底數不用相乘。連乘的每一個數都還是原來的底數。', 1),
  E('both', '底數和指數都相乘', 3, '底數不變，指數相加。', 1)]))
const r2 = ['2³ × 2⁴ = 2⁷', '(2³)⁴ = 2⁷', '5⁶ ÷ 5² = 5⁴', '(2 × 3)² = 2² × 3²', '2³ + 2⁴ = 2⁷', '7⁵ ÷ 7⁵ = 0']
B('s2.b2', 2, 2, false, item('下面哪些等式是對的？選出全部。', [
  S('算出 2³ + 2⁴', '2³ = 8，2⁴ = 16，8 + 16 = 24。2⁷ = 128，所以 2³ + 2⁴ 不等於 2⁷。', I(24), undefined, '2³ + 2⁴ 是多少？'),
  S('每個等式都檢查', '同底數相乘，指數相加：2³ × 2⁴ = 2⁷，對。同底數相除，指數相減：5⁶ ÷ 5² = 5⁴，對。積的次方：(2 × 3)² = 2² × 3²，對。(2³)⁴ 是指數相乘，應該是 2¹²。7⁵ ÷ 7⁵ 是一個數除以自己，等於 1。', M(r2, [0, 2, 3]))],
R(1, '指數律可以用在 2³ + 2⁴ 上嗎？', ['不行，指數律不管加法', '可以，加法也是把指數相加', '可以，只要底數相同就行'], '指數律來自「連乘的個數」怎麼合併，只適用於相乘、相除和乘方。兩個次方相加時，要先各自算出值。'),
['每個等式的兩邊都可以算出來比較。', '相乘：指數相加。相除：指數相減。次方的次方：指數相乘。'],
[E('tower_added', '次方的次方用相加', [0, 1, 2], '次方的次方是指數相乘，不是相加。另外，還有一個對的沒有選到。', 1),
  E('sum_rule', '加法也用指數律', [0, 2, 4], '兩個次方相加，不能把指數相加。另外，還有一個對的沒有選到。', 0),
  E('zero_quotient', '以為相除得 0', [0, 3, 5], '一個數除以自己是一，不是零。另外，還有一個對的沒有選到。', 1)]))
const r3 = ['次方的次方，指數要相乘', '底數 3 應該變成 9', '括號裡要先算成 6', '他沒有錯']
B('s2.b3', 2, 2, true, item('小明的作業寫著：(3²)³ = 3⁵，因為 2 + 3 = 5。他的算法哪裡有問題？', [
  S('把 (3²)³ 寫成連乘來數', '(3²)³ = 3² × 3² × 3²，是 3 組，每組 2 個 3，一共 6 個 3 相乘。', I(6), undefined, '(3²)³ 裡，一共有幾個 3 相乘？'),
  S('選出問題在哪裡', '6 個 3 相乘是 3⁶，指數是 2 × 3，不是 2 + 3。指數相加是「同底數相乘」的規則。', C(r3, 0))],
R(1, '指數相加的規則，用在哪一種式子？', ['3² × 3³，同底數相乘', '(3²)³，次方的次方', '3² + 3³，兩個次方相加'], '3² × 3³ 是 2 個 3 再乘以 3 個 3，一共 5 個 3，指數相加。(3²)³ 是 3 組 3²，指數相乘。兩個次方相加時沒有指數律可以用。'),
['把式子寫成連乘，數一數有幾個相同的數。', '有幾組？每組有幾個？'],
[E('base', '以為底數要變', 1, '連乘的每一個數都還是原來的底數，底數不會變。', 1),
  E('inner', '以為括號裡算錯', 2, '括號裡的平方是連乘兩次，不是乘以二。問題出在兩個指數怎麼合併。', 1),
  E('fine', '以為沒有錯', 3, '把式子寫成連乘，數一數一共有幾個相同的數相乘。', 0)]))
B('s2.b4', 2, 3, false, item('2⁵ × 4² ÷ 8 是多少？先把每個數都寫成 2 的次方。', [
  S('把 4² 寫成 2 的次方', '4 = 2²，所以 4² = (2²)² = 2⁴。', I(4), undefined, '4² 等於 2 的幾次方？'),
  S('把 8 寫成 2 的次方', '8 = 2 × 2 × 2 = 2³。', I(3), undefined, '8 等於 2 的幾次方？'),
  S('相乘指數相加，相除指數相減', '2⁵ × 2⁴ ÷ 2³ 的指數是 5 + 4 − 3 = 6。', I(6), undefined, '2⁵ × 2⁴ ÷ 2³ 等於 2 的幾次方？'),
  S('算出值', '2⁶ = 64。', I(64))],
R(0, '為什麼要先把 4 和 8 都換成 2 的次方？', ['底數相同，才能用指數律', '因為 2 是所有質數裡最小的一個', '因為這樣每個數字都會變得比較小'], '指數律只能用在底數相同的次方上。4 = 2²、8 = 2³，換好以後三個數的底數都是 2，才可以把指數相加、相減。'),
['把每個數都寫成同一個底數的次方。', '次方的次方：指數相乘。', '相乘：指數相加。相除：指數相減。'],
[E('four_squared', '4² 當成 2²', 16, '四的平方是二的四次方，不是二的平方。', 0),
  E('eight_missed', '沒有除以 8', 512, '最後還要除以八，指數要減掉。', 2),
  E('exponent_only', '只寫了指數', 6, '這是指數。還要把次方的值算出來。', 3)]))

// Hand-pulled noodles: every pull doubles the number of strands.
// Two strands to start with; a bowl takes 32 or 64 strands and one batch gives at most 8 bowls.
const PULLS = range(4, 6).flatMap(n => [32, 64].filter(bowl => 2 ** (n + 3) / bowl <= 8).map(bowl => [2, n, bowl]))
X(1, rng => {
  const [s, n, bowl] = rng.pick(PULLS), target = rng.pick([1000, 1500, 2000, 2500, 3000, 4000, 5000, 6000, 8000]), first = s * 2 ** n, more = first * 4, bowls = more / bowl
  let k = 6; while (s * 2 ** k <= target) k++
  const lead = `${s} 條麵團併在一起拉`
  const q1 = item(`第 1 步。拉麵師傅把麵團對摺再拉長，一條就變成 2 條。每拉一次，麵條的數量都變成 2 倍。${lead}，拉 ${n} 次以後有幾條麵？`, [
    S('算出變成幾倍', `每拉一次變成 2 倍，拉 ${n} 次是 ${pw(2, n)} = ${2 ** n} 倍。`, I(2 ** n), '每拉一次變成兩倍。拉幾次，就是幾個二相乘。', `拉 ${n} 次以後，條數是原來的幾倍？`),
    S('原來的條數乘以倍數', `${s} × ${2 ** n} = ${first}。`, I(first, '條'))],
  R(0, `倍數為什麼寫成 ${pw(2, n)}？`, [`${n} 個 2 相乘`, `因為 2 和 ${n} 相乘的結果比較小`, '因為麵條一次只增加 2 條'], `每拉一次，條數乘以 2。拉 ${n} 次就是乘了 ${n} 次 2，同一個數連乘 ${n} 次，寫成 ${pw(2, n)}。`),
  ['每拉一次，條數變成兩倍。', '拉幾次，就是幾個二相乘。', '最後乘以一開始的條數。'],
  rows([E('times', '用乘法代替次方', s * 2 * n, '每拉一次是變成兩倍，要連乘，不是乘以次數。', 0), E('one_less', '少拉一次', first / 2, '這是少拉一次的條數。還要再變成兩倍。', 0), E('one_more', '多拉一次', first * 2, '多拉了一次。再數一次拉了幾次。', 0), E('power_only', '只算了倍數', 2 ** n, '這是倍數。還要乘以一開始的條數。', 1)]))
  const q2 = item(`第 2 步。拉 ${n} 次以後有 ${first} 條麵。師傅又多拉了 2 次。現在有幾條麵？`, [
    S('多拉 2 次，條數變成幾倍', '每拉一次變成 2 倍，拉 2 次是 2 × 2 = 4 倍。', I(4), '每拉一次變成兩倍。兩次是兩個二相乘。', '多拉 2 次，條數變成原來的幾倍？'),
    S('原來的條數乘以倍數', `${first} × 4 = ${more}。`, I(more, '條'))],
  R(0, '多拉 2 次，為什麼是 4 倍，不是多 4 條？', ['每一次都是整批變成 2 倍', '因為 2 加 2 是 4，所以是 4 倍', '因為麵條變細了，所以數量要用乘的'], '每拉一次，全部的麵條都變成 2 倍。拉兩次是「乘以 2 再乘以 2」，也就是 4 倍。'),
  ['每拉一次，條數變成兩倍。', '用上一步的條數，再乘以新增的倍數。'],
  rows([E('doubled_once', '只變成 2 倍', first * 2, '多拉了兩次，要乘以兩次二。', 0), E('added', '用加的', first + 4, '每拉一次是變成兩倍，不是多幾條。', 0), E('added_two', '加了兩條', first + 2, '每拉一次是變成兩倍，不是多兩條。', 0)]))
  const q3 = item(`第 3 步。現在有 ${more} 條麵。一碗麵要用 ${bowl} 條。這些麵可以煮成幾碗？`, [
    S(`把 ${bowl} 寫成 2 的次方`, `${bowl} = ${pw(2, Math.log2(bowl))}，是 ${Math.log2(bowl)} 個 2 相乘。`, I(Math.log2(bowl)), '一直除以二，看可以除幾次。', `${bowl} 是 2 的幾次方？`),
    S('條數除以一碗的條數', `${more} ÷ ${bowl} = ${bowls}。也可以把 ${more} 連續除以 2，一共除 ${Math.log2(bowl)} 次。`, I(bowls, '碗'))],
  R(1, '算碗數為什麼用除法？', ['把麵條平分成每碗一樣多', '因為碗數一定比麵條的條數少', '因為前面兩步都用乘法'], `每一碗用掉 ${bowl} 條。全部的條數裡有幾個 ${bowl}，就可以煮幾碗，所以用除法。`),
  ['每一碗用掉一樣多的麵條。', '全部的條數除以一碗的條數。'],
  rows([E('multiplied', '用乘的', more * bowl, '要算可以分成幾碗，用除法，不是乘法。', 1), E('old_count', '用了前一步的條數', first / bowl, '要用多拉兩次以後的條數。', 1), E('subtracted', '用減的', more - bowl, '每一碗都要用掉一樣多的麵條，要用除法。', 1)]))
  const q4 = item(`第 4 步。師傅要表演拉細麵：${lead}，要讓麵條超過 ${target} 條，至少要拉幾次？`, [
    S(`找出第一個超過 ${target} 的條數`, `拉 6 次是 ${s} × ${pw(2, 6)} = ${s * 64} 條。之後每拉一次乘以 2：${range(6, k).map(e => s * 2 ** e).join('、')}。第一個超過 ${target} 的是 ${s * 2 ** k}。`, I(s * 2 ** k), '先算拉六次的條數，再一次一次乘以二，直到超過目標。', `照這樣拉下去，第一個超過 ${target} 的條數是多少？`),
    S('看這是拉了幾次', `${s * 2 ** k} = ${s} × ${pw(2, k)}，所以至少要拉 ${k} 次。`, I(k, '次'))],
  R(1, `拉 ${k - 1} 次為什麼不夠？`, [`${s * 2 ** (k - 1)} 條還沒有超過 ${target} 條`, '因為拉的次數一定要是偶數', '因為每次只增加兩條，速度太慢'], `拉 ${k - 1} 次只有 ${s * 2 ** (k - 1)} 條，還沒有超過 ${target}。再拉一次變成 ${s * 2 ** k} 條，才超過。`),
  ['拉幾次，倍數就是二的幾次方。', '從拉六次的條數開始，一次一次乘以二。', '第一個超過目標的那一次，就是答案。'],
  rows([E('one_less', '少拉一次', k - 1, '少拉一次的條數還沒有超過目標。', 0), E('one_more', '多拉一次', k + 1, '少拉一次就已經超過目標了。題目問的是至少幾次。', 0), E('value', '寫了條數', s * 2 ** k, '這是條數。題目問的是要拉幾次。', 1)]))
  return { params: { s, n, bowl, target }, context: '拉麵師傅把麵團對摺再拉長，一條就變成 2 條。每拉一次，麵條的數量都變成 2 倍。', items: [[1, q1], [1, q2], [1, q3], [1, q4]] }
})
// Relay notice: each round is b times the round before; round 1 has b people.
// The next round stays within what a school can hold (at most 2500 people).
const RELAYS = grid([[2, 3, 8], [3, 2, 6], [4, 2, 4], [5, 2, 3], [6, 2, 3], [7, 2, 3], [8, 2, 2], [9, 2, 2]])
X(2, rng => {
  const [b, n] = rng.pick(RELAYS), now = b ** n, before = b ** (n - 1), next = now * b
  const q1 = item(`第 1 步。學校用接力的方式通知消息。第 1 輪通知了 ${b} 個人；之後每一輪，上一輪被通知的每個人各通知 ${b} 個還不知道的人。第 ${n} 輪通知了幾個人？`, [
    S(`先算第 ${n - 1} 輪`, `每一輪是上一輪的 ${b} 倍。第 ${n - 1} 輪是 ${pw(b, n - 1)} = ${before} 人。`, I(before), '第一輪的人數是底數。每一輪都是上一輪再乘以同一個數。', `第 ${n - 1} 輪通知了幾個人？`),
    S(`再乘以 ${b}`, `${before} × ${b} = ${now}。也就是 ${pw(b, n)} = ${now} 人。`, I(now, '人'))],
  R(1, `第 ${n} 輪的人數，為什麼是 ${pw(b, n)}？`, [`每一輪都乘以 ${b}，一共是 ${n} 個 ${b} 相乘`, `因為 ${b} 和 ${n} 都出現在題目裡`, '因為輪數越多，人數越少'], `第 1 輪是 ${b} 人，第 2 輪是 ${b} × ${b} 人。每多一輪就多乘一個 ${b}，到第 ${n} 輪是 ${n} 個 ${b} 相乘。`),
  ['每一輪的人數，是上一輪乘以同一個數。', '第幾輪，就是幾個這個數相乘。'],
  rows([E('times', '用乘法代替次方', b * n, '每一輪是上一輪的好幾倍，要連乘，不是乘以輪數。', 0), E('one_less', '少一輪', before, '這是前一輪的人數。還要再乘一次。', 1), E('one_more', '多一輪', next, '多乘了一次。第一輪的人數就是底數本身。', 1)]))
  const q2 = item(`第 2 步。第 ${n} 輪通知了 ${now} 人。第 ${n - 1} 輪和第 ${n} 輪合起來，一共通知了幾個人？`, [
    S(`算第 ${n - 1} 輪的人數`, `第 ${n} 輪是第 ${n - 1} 輪的 ${b} 倍，所以第 ${n - 1} 輪是 ${now} ÷ ${b} = ${before} 人。`, I(before), '後一輪是前一輪乘以同一個數，所以前一輪要用除的。', `第 ${n - 1} 輪通知了幾個人？`),
    S('兩輪相加', `${before} + ${now} = ${before + now}。`, I(before + now, '人'))],
  R(1, `${pw(b, n - 1)} + ${pw(b, n)} 可以寫成 ${pw(b, 2 * n - 1)} 嗎？`, ['不行，相加時不能把指數相加', '可以，同底數就可以把指數相加', '可以，只要兩個指數相差 1'], '指數相加是「同底數相乘」的規則。兩個次方相加時，要先各自算出值，再相加。'),
  ['前一輪的人數，是後一輪除以同一個數。', '兩輪的人數各自算出來，再相加。'],
  rows([E('exponents_added', '把指數相加', b ** (2 * n - 1), '兩個次方相加，不能把指數相加。要先各自算出值。', 1), E('one_round', '只算一輪', now, '這是其中一輪的人數。另一輪也要加進去。', 1), E('doubled', '當成兩輪一樣多', 2 * now, '兩輪的人數不一樣。前一輪比較少。', 0)]))
  const q3 = item(`第 3 步。第 ${n} 輪通知了 ${now} 人。照同樣的方式，第 ${n + 1} 輪會通知幾個人？`, [
    S('寫成同底數相乘，指數相加', `${pw(b, n)} × ${b} = ${pw(b, n)} × ${pw(b, 1)} = ${pw(b, n + 1)}。`, I(n + 1), '沒有寫指數的數，指數是一。同底數相乘，指數相加。', `${pw(b, n)} × ${b} 等於 ${b} 的幾次方？`),
    S('算出值', `${now} × ${b} = ${next}。`, I(next, '人'))],
  R(0, `${b} 沒有寫指數，它的指數是多少？`, ['1，因為它就是一個自己', '0，因為沒有寫', `${b}，因為指數和底數一樣`], `一個數的 1 次方就是它自己，所以 ${b} = ${pw(b, 1)}。0 次方是 1，不是 ${b}。`),
  ['下一輪是這一輪再乘以同一個數。', '用上一步之前算出的人數去乘。'],
  rows([E('added', '用加的', now + b, '每個人都各通知好幾個人，要用乘的。', 1), E('same', '沒有再乘', now, '這是這一輪的人數。下一輪還要再乘一次。', 1), E('squared', '乘了兩次', next * b, '只多了一輪，只要多乘一次。', 1)]))
  const q4 = item(`第 4 步。第 ${n + 1} 輪通知了 ${next} 人，第 ${n - 1} 輪通知了 ${before} 人。第 ${n + 1} 輪的人數是第 ${n - 1} 輪的幾倍？`, [
    S('看相差幾輪', `從第 ${n - 1} 輪到第 ${n + 1} 輪，多了 2 輪，也就是多乘了 2 次 ${b}。`, I(2), '每多一輪，就多乘一次同一個數。', `從第 ${n - 1} 輪到第 ${n + 1} 輪，多乘了幾次 ${b}？`),
    S('算出倍數', `${b} × ${b} = ${b * b}。驗算：${next} ÷ ${before} = ${b * b}。`, I(b * b, '倍'))],
  R(1, '倍數為什麼和輪數的大小沒有關係，只和相差幾輪有關？', ['相除時相同的因數都約掉了', '因為每一輪通知的人數其實都一樣多', '因為輪數越大，算出來的倍數就越小'], `${pw(b, n + 1)} ÷ ${pw(b, n - 1, true)} 會約掉 ${n - 1} 個 ${b}，只剩 2 個 ${b}。不管是哪兩輪，只要相差 2 輪，倍數都是 ${b} × ${b}。`),
  ['兩輪相差幾輪，就多乘了幾次。', '也可以直接用兩輪的人數相除。'],
  rows([E('one_step', '只乘一次', b, '相差兩輪，要乘兩次。', 0), E('doubled', '乘以 2', 2 * b, '多乘兩次是自己乘自己，不是乘以二。', 1), E('difference', '用減的', next - before, '問幾倍要用除法，不是減法。', 1)]))
  return { params: { b, n }, context: `學校用接力的方式通知消息。第 1 輪通知了 ${b} 個人；之後每一輪，上一輪被通知的每個人各通知 ${b} 個還不知道的人。`, items: [[1, q1], [1, q2], [1, q3], [1, q4]] }
})
// Photo backup: sizes are powers of 2 so that the exponent laws do the work.
const BACKUPS = range(1, 4).flatMap(s => range(5, 11).flatMap(a => range(3, 8).map(g => [s, a, g]))).filter(([s, a, g]) => g + 10 - a - s >= 1)
X(3, rng => {
  const [s, a, g] = rng.pick(BACKUPS), who = rng.pick(['小安', '小美', '小明']), photos = 2 ** a, e = a + s, left = g + 10 - e
  const q1 = item(`第 1 步。${who}的手機裡有 ${pw(2, a)} 張照片。${pw(2, a)} 是多少張？`, [
    S(`先算 ${pw(2, a - 1)}`, `${range(1, a - 1).map(k => 2 ** k).join('、')}，所以 ${pw(2, a - 1)} = ${photos / 2}。`, I(photos / 2), '從二開始，一次一次乘以二。', `${pw(2, a - 1)} 是多少？`),
    S('再乘以 2', `${photos / 2} × 2 = ${photos}。`, I(photos, '張'))],
  R(1, `${pw(2, a)} 為什麼是 ${pw(2, a - 1)} 的 2 倍？`, ['指數多 1，多乘一個 2', '因為指數多 1 就是多加 2', '因為都是偶數'], `${pw(2, a)} 是 ${a} 個 2 相乘，比 ${pw(2, a - 1)} 多乘了一個 2，所以是它的 2 倍。`),
  ['指數是幾，就是幾個二相乘。', '從二開始，一次一次乘以二。'],
  rows([E('times', '底數乘以指數', 2 * a, '次方是連乘，不是底數乘以指數。', 0), E('one_less', '少乘一次', photos / 2, '少乘了一次。還要再乘以二。', 1), E('one_more', '多乘一次', photos * 2, '多乘了一次。再數一次指數是多少。', 1)]))
  const q2 = item(`第 2 步。每張照片的大小是 ${pw(2, s, true)} MB，一共有 ${pw(2, a)} 張。全部的照片合起來是幾 MB？先寫成 2 的次方，再算出來。`, [
    S('同底數相乘，指數相加', `每張的大小乘以張數：${pw(2, s, true)} × ${pw(2, a)}。${s === 1 ? '2 就是 2¹。' : ''}${s} + ${a} = ${e}，所以是 ${pw(2, e)} MB。`, I(e), '兩個數的底數相同。相乘時指數相加。沒有寫指數的數，指數是一。', `${pw(2, s, true)} × ${pw(2, a)} 等於 2 的幾次方？`),
    S('算出值', `${pw(2, a)} = ${photos}，再乘 ${s} 次 2：${pw(2, e)} = ${2 ** e}。`, I(2 ** e, 'MB'))],
  R(0, '這裡的指數為什麼是相加？', ['同底數相乘，連乘的個數合在一起', '因為照片的張數比較多', '因為 MB 是比較大的單位'], `${pw(2, s, true)} × ${pw(2, a)} 是 ${s} 個 2 再乘以 ${a} 個 2，一共 ${e} 個 2 相乘，所以指數相加。`),
  ['全部的大小 = 每張的大小 × 張數。', '兩個數的底數相同，相乘時指數相加。'],
  rows([s > 1 && E('exponents_multiplied', '指數相乘', 2 ** (a * s), '同底數相乘是指數相加，不是指數相乘。', 0), E('count_only', '只寫了張數', photos, '這是照片的張數。每張照片的大小也要乘進去。', 1), E('exponent_only', '只寫了指數', e, '這是指數。還要把次方的值算出來。', 1), E('added', '用加的', 2 ** s + photos, '每一張都有這麼大，要用乘的，不是相加。', 0)]))
  const q3 = item(`第 3 步。全部的照片是 ${pw(2, e)} MB。1 GB 等於 2¹⁰ MB。${who}買了一支 ${pw(2, g)} GB 的隨身碟。它的容量是 2 的幾次方 MB？`, [
    S('先算 2¹⁰', '2¹⁰ = 1024，所以 1 GB 是 1024 MB。', I(1024), '二的十次方，是十個二相乘。', '2¹⁰ 是多少？'),
    S('同底數相乘，指數相加', `${pw(2, g)} 個 GB，每個 GB 是 2¹⁰ MB：${pw(2, g)} × 2¹⁰ = ${pw(2, g + 10)}。容量是 ${pw(2, g + 10)} MB。`, I(g + 10))],
  R(1, '把 GB 換成 MB，為什麼用乘的？', ['每 1 GB 裡有 2¹⁰ 個 MB', '因為 GB 是比 MB 還要小的單位，所以要乘回來', '因為不管哪一種單位換算，都規定要用除的'], 'GB 是比較大的單位，1 GB 裡有 2¹⁰ MB。有幾個 GB，就有幾個 2¹⁰ MB，所以用乘的。'),
  ['大單位換成小單位，用乘的。', '同底數相乘，指數相加。'],
  rows([E('exponents_multiplied', '指數相乘', g * 10, '同底數相乘是指數相加，不是指數相乘。', 1), E('subtracted', '指數相減', 10 - g, '大單位換成小單位要用乘的，指數相加。', 1), E('not_converted', '沒有換單位', g, '這是 GB 的指數。還要乘以每個 GB 的 MB 數。', 1)]))
  const q4 = item(`第 4 步。全部的照片是 ${pw(2, e)} MB，隨身碟的容量是 ${pw(2, g + 10)} MB。這支隨身碟最多可以存幾份這樣的照片備份？`, [
    S('同底數相除，指數相減', `${pw(2, g + 10)} ÷ ${pw(2, e)} = ${pw(2, left, true)}。指數是 ${g + 10} − ${e} = ${left}。`, I(left), '容量除以一份備份的大小。同底數相除，指數相減。', `${pw(2, g + 10)} ÷ ${pw(2, e)} 等於 2 的幾次方？`),
    S('算出值', `${pw(2, left, true)} = ${2 ** left}。可以存 ${2 ** left} 份。`, I(2 ** left, '份'))],
  R(0, '算可以存幾份，為什麼用除法？', ['看容量裡有幾個一份的大小', '因為備份會讓照片變小', '因為前面三步都用乘法'], '每一份備份占一樣多的容量。隨身碟的容量裡有幾個「一份的大小」，就可以存幾份，所以用除法。'),
  ['容量 ÷ 一份的大小 = 可以存幾份。', '同底數相除，指數相減。', '最後把次方的值算出來。'],
  rows([E('exponents_added', '指數相加', 2 ** Math.min(g + 10 + e, 30), '相除是指數相減，不是相加。', 0), left > 2 && E('exponent_only', '只寫了指數', left, '這是指數。還要把次方的值算出來。', 1), E('doubled', '多乘一次', 2 ** (left + 1), '多乘了一次。再算一次兩個指數的差。', 0), left > 1 && E('halved', '少乘一次', 2 ** (left - 1), '少乘了一次。再算一次兩個指數的差。', 0)]))
  return { params: { s, a, g, who }, context: `${who}要把手機裡的照片備份到隨身碟。照片的張數和大小都剛好是 2 的次方。`, items: [[1, q1], [2, q2], [2, q3], [2, q4]] }
})
export const unit = U
