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
init('mathl7', 7, '比例式、正比與反比', '用「內項乘積等於外項乘積」解比例式，把生活情境列成比例式，再判斷兩個量是正比還是反比並算出未知的量。', ['比例式的運算與應用', '正比與反比'], ['N-7-9'], [
  { up: '比例式裡會出現括號，或要從生活情境自己列比例式。', down: '先做四個數裡只有一個是 x 的比例式。' },
  { up: '固定的比值是分數，或要自己判斷情境是正比還是反比。', down: '先做代兩個值、看 y 怎麼變的題目。' }])

K('比例式：兩個比相等', ['兩個比的比值相等時，可以用等號連起來，例如 2：3 = 4：6。這種等式叫做比例式。', '寫在兩邊最外側的 2 和 6 叫做外項。', '寫在中間的 3 和 4 叫做內項。'],
  ['比例式 3：5 = 6：10 的內項是哪兩個數？', '內項是寫在中間的兩個數，也就是 5 和 6。',
    '5 和 6', ['3 和 10', '3 和 10 寫在最外側，是外項。'], ['3 和 5', '3 和 5 是等號左邊的比，不是內項。']])
K('內項乘積等於外項乘積', ['比例式裡，兩個內項相乘，會等於兩個外項相乘。', '例如 2：3 = 4：6，內項 3 × 4 = 12，外項 2 × 6 = 12。', '比例式裡有一個數不知道時，可以用這個性質列出方程式。'],
  ['4：x = 6：9。照「內項乘積等於外項乘積」，可以寫成哪一個？', '內項是 x 和 6，外項是 4 和 9。所以 6x = 4 × 9 = 36。',
    '6x = 36', ['4x = 54', '4 和 x 是同一個比的兩項，不是兩個內項，也不是兩個外項。'], ['9x = 24', '9 是外項，x 是內項。外項要和外項相乘。']],
  { steps: ['x：6 = 10：4：外項是 x 和 4，內項是 6 和 10。', '外項乘積等於內項乘積：4x = 6 × 10 = 60。', '兩邊同時除以 4：x = 15。'] })
K('分數的比：用除法求比值', ['兩個分數的比，先用前項除以後項，算出比值。', '除以一個分數，就是乘以它的倒數。', '比值是 3/2，就寫成 3：2。這樣就化成最簡整數比。'],
  ['把 2/3：1/2 化成最簡整數比，是哪一個？', '2/3 ÷ 1/2 = 2/3 × 2 = 4/3。比值是 4/3，所以是 4：3。',
    '4：3', ['2：1', '這是只比兩個分子。分母不同時，要用前項除以後項。'], ['3：4', '這是後項除以前項。比值要用前項除以後項。']],
  { steps: ['1/2：1/3：前項除以後項，1/2 ÷ 1/3。', '除以 1/3 就是乘以 3：1/2 × 3 = 3/2。', '比值是 3/2，所以 1/2：1/3 = 3：2。'] })
K('正比：y ÷ x 固定', ['x 變成 2 倍、3 倍時，y 也跟著變成 2 倍、3 倍，就說 y 和 x 成正比。', '這時候 y ÷ x 的值固定不變，可以寫成 y = kx，k 是固定的數。', '只有「一起變大」還不夠，要變成相同的倍數才是正比。'],
  ['下面哪一個情況，y 和 x 成正比？', '買 2 枝付 30 元，買 4 枝付 60 元。枝數變成 2 倍，錢也變成 2 倍，y ÷ x 固定是 15。',
    '一枝筆 15 元，買 x 枝要付 y 元', ['妹妹 x 歲，大她 3 歲的姊姊 y 歲', '妹妹 1 歲時姊姊 4 歲，妹妹 2 歲時姊姊 5 歲。年齡沒有變成 2 倍。'], ['20 公尺的繩子用掉 x 公尺剩 y 公尺', '用掉越多，剩下越少。y 沒有跟著 x 變成相同的倍數。']],
  { steps: ['一枝筆 15 元：買 2 枝付 30 元，買 6 枝付 90 元。', '枝數從 2 變成 6，是 3 倍。錢從 30 變成 90，也是 3 倍。', '30 ÷ 2 = 15，90 ÷ 6 = 15。y ÷ x 固定，所以成正比。'] })
K('反比：x × y 固定', ['x 變成 2 倍、3 倍時，y 變成原來的 1/2、1/3，就說 y 和 x 成反比。', '這時候 x × y 的值固定不變，可以寫成 xy = k，k 是固定的數。', '路程固定時，速率和時間成反比：走得越快，花的時間越少。'],
  ['4 個人做完一件工作要 6 天。每個人的速度一樣。8 個人一起做，要幾天？', '人數和天數成反比，乘積固定是 4 × 6 = 24。24 ÷ 8 = 3，所以要 3 天。',
    '3 天', ['12 天', '這是把人數和天數當成正比。人變多，天數應該變少。'], ['2 天', '人數多了 4 個人，不是天數少 4 天。要看乘積：4 × 6 = 24。']])

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)
const pos = (v, ...a) => Number.isInteger(v) && v > 0 ? E(a[0], a[1], v, a[2], a[3]) : null
const INT = '寫整數，不用寫單位。'
const REL = ['成正比', '成反比', '都不是']

// ---------- skill 1: proportions ----------
// One unknown among the four terms of a proportion p*m : q*m = p*n : q*n.
const PQ = [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6], [3, 2], [4, 3], [5, 2], [5, 3]]
T('s1.d1', 1, 1, false, rng => {
  const [p, q] = rng.pick(PQ), m = rng.int(2, 5), n = rng.pick(range(2, 7).filter(v => v !== m)), w = rng.int(0, 3)
  const t = [p * m, q * m, p * n, q * n], x = t[w], s = t.map((v, i) => i === w ? 'x' : v), outer = w === 0 || w === 3
  // known pair: the two terms on the side (inner or outer) that does not hold x; k: the term multiplied by x
  const [u, v] = outer ? [t[1], t[2]] : [t[0], t[3]], k = t[3 - w], prod = u * v
  const mate = t[w ^ 1], same = t[(w + 2) % 4], far = t[3 - w]
  return { params: { p, q, m, n, w }, ...item(`${s[0]}：${s[1]} = ${s[2]}：${s[3]}。x 是多少？寫整數。`, [
    S('算沒有 x 的那一組乘積', `${outer ? '內項' : '外項'}是 ${u} 和 ${v}：${u} × ${v} = ${prod}。`, I(prod), '外項是最外側的兩個數，內項是中間的兩個數。找出不含 x 的那一組。', `${outer ? '兩個內項' : '兩個外項'}相乘是多少？`),
    S('另一組乘積和它相等，再除以 x 的係數', `${outer ? '外項' : '內項'}是 x 和 ${k}：${k}x = ${prod}，所以 x = ${prod} ÷ ${k} = ${x}。`, I(x), `x 和 ${k} 相乘，要等於上一步的乘積。`)],
  R(1, `為什麼可以寫成 ${k}x = ${prod}？`, ['比例式的內項乘積等於外項乘積', 'x 旁邊的數要先和 x 相乘', '等號兩邊各有兩個數，所以相乘'], '比例式的兩個比相等，所以兩個內項相乘，會等於兩個外項相乘。'),
  ['先分清楚哪兩個是外項，哪兩個是內項。', '兩個內項相乘，等於兩個外項相乘。'],
  [E('not_divided', '沒有除以係數', prod, '這是兩項的乘積。還要除以和 x 相乘的那個數。', 1),
    pos(same + mate - far, 'additive', '用加減的方式想', '比例式是倍數的關係，不是相差一樣多。用內項乘積等於外項乘積來算。', 0),
    pos(same * far / mate, 'wrong_pair', '乘錯對象', '相乘的兩個數，要同樣是內項，或同樣是外項。', 0)]) }
})
// Ratio of two fractions -> simplest whole-number ratio, by dividing the fractions.
const FRS = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [5, 6], [1, 6], [3, 2], [4, 3]]
T('s1.d2.a', 1, 2, false, rng => {
  const i = rng.int(0, FRS.length - 1), j = rng.pick(range(0, FRS.length - 1).filter(v => v !== i)), [a, b] = FRS[i], [c, d] = FRS[j], back = rng.int(0, 1)
  const g = gcd(a * d, b * c), n = a * d / g, m = b * c / g, ans = back ? m : n, which = back ? '後項' : '前項'
  const tops = [a / gcd(a, c), c / gcd(a, c)], bottoms = [b / gcd(b, d), d / gcd(b, d)]
  return { params: { a, b, c, d, back }, ...item(`把 ${a}/${b}：${c}/${d} 化成最簡整數比。最簡整數比的${which}是多少？寫整數。`, [
    S('用前項除以後項，算出比值', `${a}/${b} ÷ ${c}/${d} = ${a}/${b} × ${d}/${c} = ${fr(n, m)}。`, { ...F(fr(n, m)), mixed: true }, '除以一個分數，就是乘以它的倒數。', `${a}/${b} ÷ ${c}/${d} 是多少？寫成最簡分數或整數。`),
    S('把比值寫回比', `比值是 ${fr(n, m)}，寫成比是 ${n}：${m}。${which}是 ${ans}。`, I(ans), '比值的分子是前項，分母是後項。比值是整數時，把它看成分母是一的分數。')],
  R(0, '兩個分數的比，為什麼用除法來算？', ['比值就是前項除以後項', '分數不能直接寫成比', '除法算出來的數比較小'], '比值的意思是前項除以後項。算出比值以後，分子當前項、分母當後項，就是最簡整數比。'),
  ['兩個分數的比，先算比值：前項除以後項。', '除以分數時，改成乘以它的倒數，再約分。'],
  [E('swapped', '前項、後項寫反', back ? n : m, `這是${back ? '前項' : '後項'}。題目問的是${which}。`, 1),
    E('tops_only', '只比分子', tops[back], '這是只比兩個分子的結果。分母不同時，要用前項除以後項。', 0),
    E('bottoms_only', '只比分母', bottoms[back], '這是只比兩個分母的結果。要用前項除以後項，除以分數時乘以倒數。', 0)]) }
})
// Life stories -> set up a proportion and solve it. Every story has its own table of sizes.
const PHOTO = [[10, 15, 20], [10, 15, 30], [9, 12, 18], [9, 12, 27], [12, 18, 18], [12, 18, 30], [8, 10, 12], [8, 10, 20], [8, 10, 16], [12, 18, 24]]
const TEA = [[3, 2], [5, 3], [4, 3], [5, 2]]
const R_SET = ['為什麼兩個比可以用等號連起來？', ['兩組數量的比值相同', '兩個量的單位不同，要用等號連起來', '兩組數量相差的數一樣多'], '同一個比例尺、同一個配方、同一個單價，比值都固定。所以兩組數量的比相等，可以寫成比例式。']
const STORY1 = [
  rng => { const N = rng.pick([20000, 25000, 50000]), d = rng.int(2, 9), X = N * d, m = X / 100
    return { params: { N, d }, ...item(`登山地圖的比例尺是 1：${N}，表示地圖上 1 公分代表實際 ${N} 公分。地圖上，登山口到山屋的距離是 ${d} 公分。實際距離是幾公尺？${INT}`, [
      S('列比例式', `設實際距離是 x 公分。地圖上的長度：實際的長度 = 1：${N} = ${d}：x。`, C([`1：${N} = ${d}：x`, `1：${N} = x：${d}`, `1：${d} = x：${N}`], 0), undefined, '設實際距離是 x 公分。哪一個比例式正確？'),
      S('外項乘積等於內項乘積', `1 × x = ${N} × ${d}，所以 x = ${X}。實際距離是 ${X} 公分。`, I(X), '外項是 1 和 x，內項是比例尺的後項和地圖上的長度。', '實際距離是幾公分？'),
      S('換成公尺', `100 公分是 1 公尺：${X} ÷ 100 = ${m}。`, I(m, '公尺'), '100 公分是 1 公尺。')],
    R(0, ...R_SET), ['比例尺的前項是地圖上的長度，後項是實際的長度。', '算出來的實際距離是公分。題目問的是公尺。'],
    [E('in_cm', '沒有換單位', X, '這是幾公分。題目問的是幾公尺，100 公分是 1 公尺。', 2), pos(X / 1000, 'wrong_unit', '單位換錯', '100 公分是 1 公尺。要除以 100。', 2), pos(N / d / 100, 'divided', '用除的', '地圖上 1 公分代表實際很多公分。實際距離要用乘的。', 1)]) } },
  rng => { const [a, b] = rng.pick(TEA), k = rng.pick([30, 40, 50, 60, 70, 80]), Rr = a * k, ans = b * k
    return { params: { a, b, k }, ...item(`奶茶的配方：紅茶和鮮奶的容量比是 ${a}：${b}。小安倒了 ${Rr} 毫升紅茶。照配方，要加幾毫升鮮奶？${INT}`, [
      S('列比例式', `設鮮奶 x 毫升。紅茶：鮮奶 = ${a}：${b} = ${Rr}：x。`, C([`${a}：${b} = ${Rr}：x`, `${a}：${b} = x：${Rr}`, `${a} + ${b} = ${Rr} + x`], 0), undefined, '設鮮奶 x 毫升。哪一個比例式正確？'),
      S('外項乘積等於內項乘積', `${a} × x = ${b} × ${Rr}，也就是 ${a}x = ${b * Rr}。`, I(b * Rr), `內項是 ${b} 和 ${Rr}。`, `${a}x 等於多少？`),
      S('兩邊同時除以 x 的係數', `${b * Rr} ÷ ${a} = ${ans}。`, I(ans, '毫升'), `兩邊同時除以 ${a}。`)],
    R(0, ...R_SET), ['配方的比是「紅茶：鮮奶」。實際倒的量也要照這個順序寫。', '列出比例式以後，用內項乘積等於外項乘積。'],
    [pos(a * Rr / b, 'swapped', '前後項放反', '紅茶對應配方的前項，鮮奶對應後項。這個答案把兩項放反了。', 0), E('additive', '用加減的方式想', Rr - (a - b), '配方是倍數的關係，不是相差一樣多。', 0), E('product', '沒有除以係數', b * Rr, '這是內項的乘積。還要除以 x 的係數。', 2)]) } },
  rng => { const L1 = rng.pick([3, 4, 5, 6]), u = rng.pick([12, 15, 18, 24, 25]), L2 = rng.pick(range(2, 9).filter(v => v !== L1)), P1 = u * L1, ans = u * L2
    return { params: { L1, u, L2 }, ...item(`手作材料店賣同一種緞帶，${L1} 公尺賣 ${P1} 元，價錢和長度的比固定。買 ${L2} 公尺要幾元？${INT}`, [
      S('列比例式', `設要 x 元。長度：價錢 = ${L1}：${P1} = ${L2}：x。`, C([`${L1}：${P1} = ${L2}：x`, `${L1}：${P1} = x：${L2}`, `${L1} + ${P1} = ${L2} + x`], 0), undefined, '設要 x 元。哪一個比例式正確？'),
      S('外項乘積等於內項乘積', `${L1} × x = ${P1} × ${L2}，也就是 ${L1}x = ${P1 * L2}。`, I(P1 * L2), `內項是 ${P1} 和 ${L2}。`, `${L1}x 等於多少？`),
      S('兩邊同時除以 x 的係數', `${P1 * L2} ÷ ${L1} = ${ans}。`, I(ans, '元'), `兩邊同時除以 ${L1}。`)],
    R(0, ...R_SET), ['左邊的比是「長度：價錢」，右邊也要照這個順序寫。', '列出比例式以後，用內項乘積等於外項乘積。'],
    [pos(L1 * P1 / L2, 'swapped', '前後項放反', '長度要對長度，價錢要對價錢。這個答案把兩項放反了。', 0), E('additive', '用加減的方式想', P1 + (L2 - L1), '長度多 1 公尺，價錢不是只多 1 元。價錢和長度是倍數的關係。', 0), E('product', '沒有除以係數', P1 * L2, '這是內項的乘積。還要除以 x 的係數。', 2)]) } },
  rng => { const [w, h, W] = rng.pick(PHOTO), ans = h * W / w
    return { params: { w, h, W }, ...item(`一張相片寬 ${w} 公分、高 ${h} 公分。把它放大，寬和高的比不變。放大後的寬是 ${W} 公分，高是幾公分？${INT}`, [
      S('列比例式', `設放大後的高是 x 公分。寬：高 = ${w}：${h} = ${W}：x。`, C([`${w}：${h} = ${W}：x`, `${w}：${h} = x：${W}`, `${w} + ${h} = ${W} + x`], 0), undefined, '設放大後的高是 x 公分。哪一個比例式正確？'),
      S('外項乘積等於內項乘積', `${w} × x = ${h} × ${W}，也就是 ${w}x = ${h * W}。`, I(h * W), `內項是 ${h} 和 ${W}。`, `${w}x 等於多少？`),
      S('兩邊同時除以 x 的係數', `${h * W} ÷ ${w} = ${ans}。`, I(ans, '公分'), `兩邊同時除以 ${w}。`)],
    R(0, ...R_SET), ['左邊的比是「寬：高」，右邊也要照這個順序寫。', '列出比例式以後，用內項乘積等於外項乘積。'],
    [pos(w * W / h, 'swapped', '前後項放反', '寬要對寬，高要對高。這個答案把兩項放反了。', 0), E('additive', '用加減的方式想', h + (W - w), '寬和高各加一樣多，相片的形狀會改變。放大是倍數的關係。', 0), E('product', '沒有除以係數', h * W, '這是內項的乘積。還要除以 x 的係數。', 2)]) } }]
T('s1.d2.b', 1, 2, true, rng => STORY1[rng.int(0, 3)](rng))
// ax = by <-> x : y = b : a, in both directions.
const COP = range(2, 9).flatMap(a => range(2, 9).filter(b => b !== a && gcd(a, b) === 1).map(b => [a, b]))
T('s1.d2.c', 1, 2, false, rng => {
  const [a, b] = rng.pick(COP), kind = rng.int(0, 1)
  if (kind === 0) return { params: { a, b, kind }, ...item(`${a}x = ${b}y，而且 x、y 都不是 0。x：y 是哪一個？`, [
    S('找一組讓等式成立的數', `x = ${b} 時，左邊是 ${a} × ${b} = ${a * b}。右邊 ${b}y 也要是 ${a * b}，所以 y = ${a}。`, I(a), `先算左邊，再想 ${b} 乘以多少會相等。`, `x = ${b} 時，y 是多少？`),
    S('寫成比', `x = ${b}、y = ${a}，所以 x：y = ${b}：${a}。`, C([`${b}：${a}`, `${a}：${b}`, `1：${a}`, `1：${b}`], 0))],
  R(1, `怎麼檢查 x：y = ${b}：${a} 是對的？`, [`取 x = ${b}、y = ${a}，等式成立`, `取 x = ${a}、y = ${b}，等式成立`, '把 x、y 的值互相對調，等式還是成立'], `x = ${b}、y = ${a} 時，${a} × ${b} = ${b} × ${a}，等式成立。也可以把 ${a}x = ${b}y 看成內項乘積等於外項乘積：x 和 ${a} 同為外項，所以 x：y = ${b}：${a}。`),
  ['找一組讓等式成立的 x 和 y，再寫成比。', 'x 和它的係數是同一組（同為外項或同為內項）。'],
  [E('by_coef', '照係數直接寫', 1, 'x 的係數不是 x 的值。代一組數進去檢查：這個比不會讓等式成立。', 1), E('one_x', '只用到 x 的係數', 2, '這個比只用到其中一個係數。兩個係數都會影響 x 和 y 的比。代一組數進去檢查。', 0), E('one_y', '只用到 y 的係數', 3, '這個比只用到其中一個係數。兩個係數都會影響 x 和 y 的比。代一組數進去檢查。', 0)]) }
  return { params: { a, b, kind }, ...item(`x：y = ${a}：${b}。照「內項乘積等於外項乘積」，可以寫成哪一個等式？`, [
    S('找出外項', `寫在最外側的是 x 和 ${b}，它們是外項。中間的 y 和 ${a} 是內項。`, C([`x 和 ${b}`, `x 和 y`, `x 和 ${a}`], 0), undefined, '這個比例式的外項是哪兩個？'),
    S('寫成乘積相等', `外項相乘是 ${b}x，內項相乘是 ${a}y：${b}x = ${a}y。`, C([`${b}x = ${a}y`, `${a}x = ${b}y`, `xy = ${a * b}`, `x + ${b} = y + ${a}`], 0))],
  R(1, `x 為什麼是乘以 ${b}，不是乘以 ${a}？`, [`x 和 ${b} 同為外項`, `${b} 和 x 分別在等號的兩邊`, `${a} 已經和 x 寫在同一邊了`], `外項要和外項相乘。x 和 ${b} 是兩個外項，所以相乘得到 ${b}x。${a} 和 y 是內項，相乘得到 ${a}y。`),
  ['先分清楚哪兩個是外項，哪兩個是內項。', '外項和外項相乘，內項和內項相乘，兩個乘積相等。'],
  [E('same_side', '和對應的數相乘', 1, 'x 和它對應的數是前項配前項，不是外項配外項。外項是最外側的兩個。', 0), E('own_ratio', '同一個比的兩項相乘', 2, 'x 和 y 是同一個比的兩項，一個是外項，一個是內項，不能相乘當成一組。', 0), E('added', '用加的', 3, '這個性質說的是乘積相等，不是相加。', 1)]) }
})
// Proportions with a bracket: (x ± p) : q = r : s, or x : (x + p) = a : b.
T('s1.d3.a', 1, 3, false, rng => {
  const kind = rng.int(0, 2)
  if (kind < 2) {
    const [u, v] = rng.pick(PQ), k1 = rng.int(2, 5), k2 = rng.pick(range(2, 6).filter(z => z !== k1)), A = u * k1, q = v * k1, r = u * k2, s = v * k2
    const p = kind === 0 ? rng.int(1, A - 1) : rng.int(1, 9), x = kind === 0 ? A - p : A + p, op = kind === 0 ? '+' : '−', br = `(x ${op} ${p})`
    return { params: { kind, u, v, k1, k2, p }, ...item(`${br}：${q} = ${r}：${s}。x 是多少？寫整數。`, [
      S('算內項的乘積', `內項是 ${q} 和 ${r}：${q} × ${r} = ${q * r}。外項是 ${br} 和 ${s}，所以 ${s}${br} = ${q * r}。`, I(q * r), '內項是中間的兩個數。', '兩個內項相乘是多少？'),
      S('兩邊同時除以括號前面的數', `${q * r} ÷ ${s} = ${A}，所以 x ${op} ${p} = ${A}。`, I(A), `括號裡的 x ${op} ${p} 先當成一個數。`, `x ${op} ${p} 等於多少？`),
      S('移項', kind === 0 ? `x = ${A} − ${p} = ${x}。` : `x = ${A} + ${p} = ${x}。`, I(x), '移項要變號。')],
    R(0, `外項為什麼要寫成 ${s}${br}，要加括號？`, [`x ${op} ${p} 整個是一項`, `括號裡的要先算，所以 x 要先${kind === 0 ? '加' : '減'} ${p}`, `加了括號，${p} 就不用乘以 ${s}`], `比例式的前項是整個 x ${op} ${p}。它和 ${s} 相乘時，x 和 ${p} 都要乘到，所以要加括號。`),
    ['括號裡的式子是一項。先把它當成一個數。', '用內項乘積等於外項乘積，先求出括號的值，再移項。'],
    [E('bracket_value', '沒有移項', A, '這是括號裡整個式子的值。還要移項才是 x。', 2),
      pos(kind === 0 ? A + p : A - p, 'sign', '移項沒有變號', '把數移到等號另一邊時要變號。', 2),
      pos((kind === 0 ? q * r - p : q * r + p) / s, 'no_bracket', '沒有加括號', '括號裡的每一項都要乘以括號外面的數，不是只有 x 乘。', 0)]) }
  }
  const [a, b] = rng.pick([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [3, 7], [2, 7]]), k = rng.int(2, 6), x = a * k, p = (b - a) * k
  return { params: { kind, a, b, k }, ...item(`x：(x + ${p}) = ${a}：${b}。x 是多少？寫整數。`, [
    S('寫成乘積相等，展開括號', `外項是 x 和 ${b}，內項是 (x + ${p}) 和 ${a}：${b}x = ${a}(x + ${p})，也就是 ${b}x = ${a === 1 ? '' : a}x + ${a * p}。`, I(a * p), `${a} 要乘以括號裡的每一項。`, `展開 ${a}(x + ${p})，不含 x 的那一項是多少？`),
    S('把含 x 的項移到同一邊', `${b}x − ${a === 1 ? '' : a}x = ${a * p}，也就是 ${b - a === 1 ? '' : b - a}x = ${a * p}。`, I(b - a), '移項以後，把 x 的係數相減。', '合併以後，x 的係數是多少？'),
    S('兩邊同時除以 x 的係數', `${a * p} ÷ ${b - a} = ${x}。驗算：${x}：${x + p} = ${a}：${b}。`, I(x), '兩邊同時除以 x 的係數。')],
  R(1, '為什麼要把含 x 的項移到同一邊？', ['合併成一項，才能求出 x', '等號右邊不可以有未知數', '這樣 x 的係數會變大'], '等號兩邊都有 x 時，先移到同一邊合併，變成「幾個 x 等於多少」，再除以係數。'),
  ['用內項乘積等於外項乘積，寫成沒有比號的等式。', '括號要展開。等號兩邊都有 x 時，移到同一邊合併。'],
  [E('back_term', '寫成後項', x + p, '這是後項的值，也就是 x 再加上後面那個數。題目問的是 x。', 2),
    pos(p / (b - a), 'no_bracket', '展開時漏乘', `展開括號時，${a} 要乘以括號裡的每一項。`, 0),
    pos(a * p / b, 'not_moved', '沒有移項', '等號右邊還有含 x 的項，要先移到左邊合併。', 1)]) }
})
// Stories where part of a quantity is still unknown: the proportion holds (known + x).
const JUICE = [[1, 3], [2, 5], [1, 4], [2, 3], [3, 7]]
const CLUB = [[3, 2], [4, 3], [5, 4], [3, 4], [2, 3]]
const MONEY = [[3, 2], [4, 3], [5, 3], [5, 4]]
const STORY2 = [
  rng => { const [a, b] = rng.pick(JUICE), k = rng.pick([20, 30, 40, 50, 60]), W = b * k, need = a * k, x = rng.pick(range(1, need / 10 - 1).map(v => v * 10)), J = need - x
    return { params: { a, b, k, x }, ...item(`柳橙汁飲料的配方：原汁和水的容量比是 ${a}：${b}。水壺裡已經有 ${J} 毫升原汁和 ${W} 毫升水，原汁不夠。水不再加，要再加幾毫升原汁才符合配方？${INT}`, [
      S('列比例式', `設再加 x 毫升原汁。原汁變成 (${J} + x) 毫升，水還是 ${W} 毫升：(${J} + x)：${W} = ${a}：${b}。`, C([`(${J} + x)：${W} = ${a}：${b}`, `${J}：(${W} + x) = ${a}：${b}`, `x：${W} = ${a}：${b}`], 0), undefined, '設再加 x 毫升原汁。哪一個比例式正確？'),
      S('用內項乘積等於外項乘積，求原汁一共要多少', `${b}(${J} + x) = ${W} × ${a} = ${W * a}，所以 ${J} + x = ${W * a} ÷ ${b} = ${need}。`, I(need), `先算 ${W} × ${a}，再除以 ${b}。`, `${J} + x 等於多少？`),
      S('扣掉已經有的原汁', `x = ${need} − ${J} = ${x}。`, I(x, '毫升'), '水壺裡已經有一些原汁了。')],
    R(0, `比例式的前項為什麼是 ${J} + x，不是 x？`, ['配方說的是壺裡全部的原汁', '原汁的量要比水多', 'x 不可以單獨寫在比例式裡'], `配方的比，是指壺裡全部的原汁和全部的水。全部的原汁是原有的 ${J} 毫升加上再加的 x 毫升。`),
    ['加完以後，壺裡的原汁是原有的加上再加的。', '先求出原汁一共要多少，再扣掉已經有的。'],
    [E('total', '沒有扣掉已有的', need, '這是原汁一共需要的量。水壺裡已經有一些原汁，要扣掉。', 2), pos(need + J, 'added', '加上已有的', '已經有的原汁要扣掉，不是加上去。', 2), pos(W * b / a - J, 'swapped', '配方的兩項放反', '配方是「原汁：水」。原汁對應前項，水對應後項。', 0)]) } },
  rng => { const [a, b] = rng.pick(CLUB), k = rng.int(3, 6), x = rng.int(1, 4), m = a * k, f = b * k - x
    return { params: { a, b, k, x }, ...item(`桌遊社現在有男生 ${m} 人、女生 ${f} 人。再加入幾個女生以後，男生和女生的人數比會變成 ${a}：${b}？${INT}`, [
      S('列比例式', `設再加入 x 個女生。男生還是 ${m} 人，女生變成 (${f} + x) 人：${m}：(${f} + x) = ${a}：${b}。`, C([`${m}：(${f} + x) = ${a}：${b}`, `(${m} + x)：${f} = ${a}：${b}`, `${m}：x = ${a}：${b}`], 0), undefined, '設再加入 x 個女生。哪一個比例式正確？'),
      S('用內項乘積等於外項乘積，求女生一共幾人', `${a}(${f} + x) = ${m} × ${b} = ${m * b}，所以 ${f} + x = ${m * b} ÷ ${a} = ${b * k}。`, I(b * k), `先算 ${m} × ${b}，再除以 ${a}。`, `${f} + x 等於多少？`),
      S('扣掉原有的女生', `x = ${b * k} − ${f} = ${x}。`, I(x, '人'), '社團裡原來就有一些女生。')],
    R(0, `比例式的後項為什麼是 ${f} + x，不是 x？`, ['題目說的比，是全部女生的人數', '後項要寫比較大的數', '新加入的人數還不知道，不能單獨寫'], `人數比說的是社團裡全部的男生和全部的女生。全部的女生是原有的 ${f} 人加上新加入的 x 人。`),
    ['加入以後，女生的人數是原有的加上新加入的。', '先求出女生一共要幾人，再扣掉原有的。'],
    [E('total', '沒有扣掉原有的', b * k, '這是女生一共要有的人數。社團裡原來就有一些女生，要扣掉。', 2), pos(a * k * a / b - f, 'swapped', '人數比的兩項放反', '人數比是「男生：女生」。男生對應前項，女生對應後項。', 0), pos(b * k + f, 'added', '加上原有的', '原有的女生要扣掉，不是加上去。', 2)]) } },
  rng => { const [a, b] = rng.pick(MONEY), k = rng.pick([100, 150, 200, 250]), x = rng.pick([50, 100]), P = a * k - x, Q = b * k - x
    return { params: { a, b, k, x }, ...item(`哥哥有 ${P} 元，弟弟有 ${Q} 元。奶奶給兩個人一樣多的零用錢以後，哥哥和弟弟的錢的比變成 ${a}：${b}。奶奶給每個人幾元？${INT}`, [
      S('列比例式', `設每個人拿到 x 元。哥哥變成 (${P} + x) 元，弟弟變成 (${Q} + x) 元：(${P} + x)：(${Q} + x) = ${a}：${b}。`, C([`(${P} + x)：(${Q} + x) = ${a}：${b}`, `(${P} + x)：${Q} = ${a}：${b}`, `${P}x：${Q}x = ${a}：${b}`], 0), undefined, '設每個人拿到 x 元。哪一個比例式正確？'),
      S('寫成乘積相等，展開括號', `${b}(${P} + x) = ${a}(${Q} + x)，也就是 ${b * P} + ${b}x = ${a * Q} + ${a}x。`, I(b * P), `${b} 要乘以括號裡的每一項。`, `展開 ${b}(${P} + x)，不含 x 的那一項是多少？`),
      S('移項、合併，再除以係數', `${b * P} − ${a * Q} = ${a}x − ${b}x，也就是 ${(a - b) * x} = ${a - b === 1 ? '' : a - b}x，所以 x = ${x}。驗算：${P + x}：${Q + x} = ${a}：${b}。`, I(x, '元'), '把含 x 的項移到同一邊，數字移到另一邊。')],
    R(0, '為什麼兩個人的錢都要加 x？', ['兩個人都拿到零用錢', '比例式的兩項都要有未知數', '哥哥和弟弟的錢本來一樣多'], '奶奶給兩個人一樣多的錢，所以哥哥和弟弟的錢都增加 x 元。比例式要用拿到零用錢以後的錢來寫。'),
    ['兩個人都拿到 x 元。先寫出兩個人後來各有多少錢。', '兩個括號都要展開，再把含 x 的項移到同一邊。'],
    [E('gap', '寫成原來相差的錢', P - Q, '這是兩個人原來相差的錢。題目問的是奶奶給每個人多少。', 0), E('after', '寫成哥哥後來的錢', a * k, '這是哥哥後來一共有的錢。還要扣掉他原來的錢。', 2), pos(b * P - a * Q, 'not_divided', '沒有除以係數', '這是好幾個 x 的值。還要除以 x 的係數。', 2)]) } }]
T('s1.d3.b', 1, 3, true, rng => STORY2[rng.int(0, 2)](rng))

const p1 = ['4：6 = 10：15', '4：6 = 6：8', '4：6 = 8：10', '4：6 = 14：16']
B('s1.b1', 1, 1, false, item('下面哪一個是成立的比例式？', [
  S('先檢查 4：6 = 6：8', '內項 6 × 6 = 36，外項 4 × 8 = 32。兩個乘積不相等，所以不成立。', I(36), undefined, '4：6 = 6：8 的兩個內項相乘是多少？'),
  S('再檢查 4：6 = 10：15', '內項 6 × 10 = 60，外項 4 × 15 = 60。兩個乘積相等，所以成立。', I(60), undefined, '4：6 = 10：15 的兩個外項相乘是多少？'),
  S('選出內項乘積等於外項乘積的', '只有 4：6 = 10：15 的兩個乘積相等。', C(p1, 0))],
R(2, '4：6 = 6：8 為什麼不成立？', ['兩個乘積是 36 和 32', '兩個比不可以有相同的數', '後面的比沒有約成最簡整數比'], '兩個比相等時，內項乘積會等於外項乘積。36 和 32 不相等，所以這兩個比不相等。'),
['把每一個式子的內項相乘、外項相乘。', '兩個乘積相等，比例式才成立。'],
[E('plus_two', '兩項各加一樣多', 1, '兩項各加一樣多，比值會改變。算算看內項乘積和外項乘積。', 0),
  E('plus_four', '兩項各加一樣多', 2, '兩項各加一樣多，比值會改變。內項乘積是四十八，外項乘積是四十。', 0),
  E('plus_ten', '兩項各加一樣多', 3, '兩項各加一樣多，比值會改變。內項乘積是八十四，外項乘積是六十四。', 0)]))
const p2 = ['4：10', '10：25', '2：5', '6：10', '9：15', '15：6']
B('s1.b2', 1, 2, false, item('哪些比可以和 6：15 寫成比例式？選出全部。', [
  S('先檢查 6：10', '6：15 = 6：10 的內項乘積是 15 × 6 = 90，外項乘積是 6 × 10 = 60，不相等，所以不能寫成比例式。', I(90), undefined, '6：15 = 6：10 的兩個內項相乘是多少？'),
  S('每一個都用內項乘積和外項乘積檢查，選出全部', '4：10 是 60 和 60；10：25 是 150 和 150；2：5 是 30 和 30，這三個可以。9：15 是 135 和 90；15：6 是 225 和 36，都不相等。', M(p2, [0, 1, 2]))],
R(1, '要和 6：15 寫成比例式，需要什麼條件？', ['比值和 6：15 相同', '裡面有 6 或 15 其中一個數', '前項比後項小'], '比例式是兩個相等的比。6：15 的比值是 2/5，所以要找比值也是 2/5 的比。'),
['把 6：15 和每一個比寫成等式，算內項乘積和外項乘積。', '也可以先把 6：15 化成最簡比，再一個一個比對。'],
[E('same_number', '只看有沒有相同的數', [0, 1, 3], '有一個選到的比，只是和題目有相同的數，比值並不相同。另外，還有一個可以的比沒有選到。', 0),
  E('reversed', '前後項反了', [0, 2, 5], '有一個選到的比，前項和後項的位置反了，比值不相同。另外，還有一個可以的比沒有選到。', 1),
  E('other_ratio', '選到比值不同的', [1, 2, 4], '有一個選到的比，比值是五分之三，和題目的比不相同。另外，還有一個可以的比沒有選到。', 1)]))
const p3 = ['設實際距離是 x 公分，列出 1：5000 = 6：x', '內項乘積等於外項乘積：x = 5000 × 6', '算出 x = 30000，實際距離是 30000 公分', '換單位：30000 公分是 300 公尺']
B('s1.b3', 1, 2, true, item('公園地圖的比例尺是 1：5000。地圖上大門到湖邊是 6 公分，要算實際是幾公尺。把四個步驟排成正確的順序。', [
  S('想第一步要做什麼', '要先設未知數、列出比例式，才能開始算。', C(['設未知數，列出比例式', '把 5000 除以 6', '把公分換成公尺'], 0), undefined, '第一步要做什麼？'),
  S('排出順序', '列比例式 → 寫成乘積相等 → 算出 x → 換單位。', O(p3, [0, 1, 2, 3]))],
R(1, '為什麼最後才換成公尺？', ['比例尺的兩項單位相同', '先換成公尺，數字會變成小數', '地圖上的長度不能用公尺表示'], '比例尺 1：5000 的意思是地圖上 1 公分代表實際 5000 公分。列比例式時兩邊都用公分，算完再換成公尺。'),
['先列式，再計算。', '比例式要先寫成乘積相等，才能算出 x。最後才處理單位。'],
[E('unit_early', '太早換單位', [0, 1, 3, 2], '還沒有算出 x 是多少，不能先換單位。', 1),
  E('solve_first', '還沒寫成乘積就算出 x', [0, 2, 1, 3], '要先寫成乘積相等，才算得出 x。', 1),
  E('no_setup', '沒有先列式', [1, 0, 2, 3], '要先設未知數、列出比例式，才有式子可以算。', 0)]))
const p4 = ['只有 x 乘以 6，2 沒有乘', '內項的乘積算錯了', '應該是 3(x + 2) = 24', '等號右邊應該是 4 + 6']
B('s1.b4', 1, 3, false, item('小安解 (x + 2)：3 = 4：6。他的第一行寫成 6x + 2 = 12。他錯在哪裡？', [
  S('算內項的乘積', '內項是 3 和 4：3 × 4 = 12。等號右邊的 12 沒有錯。', I(12), undefined, '兩個內項相乘是多少？'),
  S('看外項的乘積怎麼寫', '外項是 (x + 2) 和 6。相乘要寫成 6(x + 2)，展開是 6x + 12。', I(12), undefined, '6(x + 2) 展開以後，不含 x 的那一項是多少？'),
  S('找出錯的地方', '小安寫成 6x + 2，只有 x 乘以 6，2 沒有乘到。正確的是 6x + 12 = 12，所以 x = 0。', C(p4, 0))],
R(2, '6 為什麼要乘以 x + 2 的每一項？', ['前項是整個 x + 2', '6 是這個比例式裡最大的數', '2 寫在 x 的後面'], '比例式的前項是整個 x + 2。它和 6 相乘時，要加括號：6(x + 2)，展開時 x 和 2 都要乘以 6。'),
['先分清楚外項和內項。', '外項裡有 x + 2，相乘時要加括號。'],
[E('inner', '以為內項算錯', 1, '內項是三和四，相乘的結果沒有錯。再看等號左邊。', 0),
  E('wrong_pair', '外項找錯', 2, '三是內項。和 x + 2 相乘的要是另一個外項。', 1),
  E('added', '把內項相加', 3, '這個性質說的是乘積相等，不是相加。', 0)]))

// ---------- skill 2: direct and inverse proportion ----------
// Stories for "what kind of relation": kind 0 direct, 1 inverse, 2 fixed difference, 3 fixed sum. f gives y from x.
const SPEED = { 120: [30], 180: [30, 45], 240: [30, 40], 300: [30, 50], 360: [30, 45], 400: [40, 50] }
const REL_STORY = [
  rng => { const u = rng.pick([12, 15, 18, 20, 25]), v = rng.int(2, 6); return { kind: 0, v, p: `一枝原子筆 ${u} 元。買 x 枝要付 y 元。`, f: x => u * x, how: x => `${u} × ${x} = ${u * x}` } },
  rng => { const L = rng.pick([120, 180, 240, 300, 360, 400]), v = rng.pick(SPEED[L]); return { kind: 1, v, p: `從家裡到外婆家的路程是 ${L} 公里。車子每小時走 x 公里，要花 y 小時。`, f: x => L / x, how: x => `${L} ÷ ${x} = ${L / x}` } },
  rng => { const d = rng.int(26, 32), v = rng.int(5, 10); return { kind: 2, v, p: `爸爸比小安大 ${d} 歲。小安 x 歲時，爸爸 y 歲。`, f: x => x + d, how: x => `${x} + ${d} = ${x + d}` } },
  rng => { const N = rng.pick([120, 160, 200, 240]), v = rng.pick([20, 30, 40, 50].filter(z => N !== 3 * z)); return { kind: 3, v, p: `一本書有 ${N} 頁。已經讀了 x 頁，還剩 y 頁。`, f: x => N - x, how: x => `${N} − ${x} = ${N - x}` } },
  rng => { const v = rng.int(2, 9); return { kind: 0, v, p: '正方形的邊長是 x 公分，周長是 y 公分。', f: x => 4 * x, how: x => `4 × ${x} = ${4 * x}` } },
  rng => { const A = rng.pick([24, 36, 48, 60, 72]), v = rng.pick([2, 3, 6]); return { kind: 1, v, p: `長方形的面積固定是 ${A} 平方公分。一邊是 x 公分，另一邊是 y 公分。`, f: x => A / x, how: x => `${A} ÷ ${x} = ${A / x}` } },
  rng => { const N = rng.pick([24, 36, 48, 60]), v = rng.pick([2, 3]); return { kind: 1, v, p: `圖書室要搬 ${N} 箱書。每趟搬 x 箱，要搬 y 趟。`, f: x => N / x, how: x => `${N} ÷ ${x} = ${N / x}` } },
  rng => { const w = rng.pick([210, 220, 230]), v = rng.int(2, 4); return { kind: 0, v, p: `打工每小時的薪水是 ${w} 元。做 x 小時，可以領 y 元。`, f: x => w * x, how: x => `${w} × ${x} = ${w * x}` } }]
// Per kind: closing sentence, reason and the message for each wrong option.
const REL_INFO = [
  { ans: 0, end: (a, b) => `x 變成 2 倍時，y 從 ${a} 變成 ${b}，也是 2 倍。y ÷ x 固定，所以成正比。`,
    reason: ['怎麼確定 y 和 x 成正比？', ['y ÷ x 的值固定', 'x 變大時 y 也變大', 'x 和 y 的單位不一樣'], 'x 變成幾倍，y 也變成幾倍，y ÷ x 的值就固定。只有一起變大還不夠。'],
    msg: { 1: '反比是 x 變大時 y 變小，而且 x × y 固定。這裡 x 變大時 y 也變大。', 2: '這裡 x 變成兩倍時，y 也剛好變成兩倍。算算看 y ÷ x。' } },
  { ans: 1, end: (a, b) => `x 變成 2 倍時，y 從 ${a} 變成 ${b}，是原來的 1/2。x × y 固定，所以成反比。`,
    reason: ['怎麼確定 y 和 x 成反比？', ['x × y 的值固定', 'x 變大時 y 變小', 'x 和 y 相加的值固定'], 'x 變成 2 倍時，y 變成原來的 1/2，x × y 的值就固定。只有一個變大、一個變小還不夠。'],
    msg: { 0: '正比是 x 變大時 y 也變大。這裡 x 變大時 y 變小。', 2: '這裡 x 變成兩倍時，y 剛好變成原來的一半。算算看 x × y。' } },
  { ans: 2, end: (a, b) => `x 變成 2 倍時，y 從 ${a} 變成 ${b}，不是 2 倍，也不是 1/2。固定的是 y − x，所以正比、反比都不是。`,
    reason: ['x 變大時 y 也變大，為什麼不是正比？', ['y 沒有變成相同的倍數', 'y 的數字比 x 大', 'x 和 y 的單位相同'], '正比要 x 變成幾倍，y 也變成幾倍。這裡固定的是相差的數，y ÷ x 的值會改變。'],
    msg: { 0: '正比要 x 變成兩倍時，y 也變成兩倍。這裡 y 沒有變成兩倍。', 1: '反比是 x 變大時 y 變小。這裡 x 變大時 y 也變大。' } },
  { ans: 2, end: (a, b) => `x 變成 2 倍時，y 從 ${a} 變成 ${b}，不是原來的 1/2。固定的是 x + y，所以正比、反比都不是。`,
    reason: ['x 變大時 y 變小，為什麼不是反比？', ['x × y 的值沒有固定', 'y 的數字比 x 大', 'x 和 y 的單位相同'], '反比要 x × y 的值固定。這裡固定的是 x + y，x 變成 2 倍時，y 不會剛好變成原來的 1/2。'],
    msg: { 0: '正比是 x 變大時 y 也變大。這裡 x 變大時 y 變小。', 1: '反比要 x × y 固定。這裡 x 變成兩倍時，y 沒有變成原來的一半。' } }]
T('s2.d1', 2, 1, false, rng => {
  const i = rng.int(0, 7), t = REL_STORY[i](rng), info = REL_INFO[t.kind], y1 = t.f(t.v), y2 = t.f(2 * t.v)
  return { params: { i, p: t.p, v: t.v }, ...item(`${t.p}y 和 x 是什麼關係？`, [
    S(`算 x = ${t.v} 時的 y`, `${t.how(t.v)}。`, I(y1), '把 x 的值代進情境裡算。', `x = ${t.v} 時，y 是多少？`),
    S(`算 x = ${2 * t.v} 時的 y`, `${t.how(2 * t.v)}。`, I(y2), '把 x 的值代進情境裡算。', `x = ${2 * t.v} 時，y 是多少？`),
    S('看 x 變成 2 倍時，y 怎麼變', info.end(y1, y2), C(REL, info.ans))],
  R(2, ...info.reason),
  ['代兩個 x 的值進去，第二個是第一個的 2 倍。', '看 y 是變成 2 倍、變成 1/2，還是兩種情況都不符合。'],
  [0, 1, 2].filter(j => j !== info.ans).map(j => E('rel_' + j, '關係判斷錯', j, info.msg[j], 2))) }
})
// Direct proportion with a fixed ratio n/m: find y for a new x.
const KS = [[3, 2], [5, 2], [4, 3], [2, 3], [3, 4], [5, 3], [3, 1], [4, 1]]
T('s2.d2.a', 2, 2, false, rng => {
  const [n, m] = rng.pick(KS), i = rng.int(2, 6), j = rng.pick(range(2, 7).filter(v => v !== i)), a = m * i, b = n * i, c = m * j, ans = n * j, k = fr(n, m)
  return { params: { n, m, i, j }, ...item(`y 和 x 成正比。x = ${a} 時，y = ${b}。x = ${c} 時，y 是多少？寫整數。`, [
    S('求 y ÷ x 的值', `${b} ÷ ${a} = ${k}。成正比時，y ÷ x 的值固定是 ${k}。`, { ...F(k), mixed: true }, '用已經知道的那一組 x、y 來算。', 'y ÷ x 的值固定是多少？寫成最簡分數或整數。'),
    S('用新的 x 乘以這個值', `y = ${k} × ${c} = ${ans}。`, I(ans), 'y ÷ x 固定，所以 y 等於這個固定的值乘以 x。')],
  R(0, '為什麼先算 y ÷ x？', ['成正比時，這個值固定不變', 'y 的數字比 x 大，要用除的', '除法算出來的數最好算'], '成正比的意思是 y ÷ x 固定。先用已知的一組算出這個值，換了 x 以後，它還是一樣。'),
  ['成正比時，y ÷ x 的值固定。', '先用已知的一組求出固定的值，再乘以新的 x。'],
  [E('old_y', '寫成原來的 y', b, '這是原來那一組的 y。x 換了，y 也會跟著變。', 1),
    pos(a * b / c, 'inverse', '當成反比', '這是當成反比算的結果。成正比時，固定的是 y ÷ x。', 0),
    pos(b + c - a, 'additive', '用加減的方式想', '正比是倍數的關係。x 多多少，y 不是跟著多一樣多。', 0)]) }
})
// Inverse proportion in life: each story has its own table [first, second, new first].
const INV = [
  { rows: [[60, 3, 90], [40, 3, 60], [60, 4, 80], [45, 4, 60], [50, 6, 60], [80, 3, 60], [90, 2, 60], [60, 5, 75], [40, 6, 60], [30, 4, 40]], unit: '小時',
    p: (a, b, c) => `從甲地到乙地，去程每小時走 ${a} 公里，花了 ${b} 小時。回程走同一條路，每小時走 ${c} 公里，要花幾小時？`, fix: '路程', names: ['速率', '時間'] },
  { rows: [[4, 6, 8], [6, 4, 8], [3, 8, 6], [4, 9, 6], [6, 10, 5], [5, 6, 3], [8, 3, 6], [2, 12, 3], [6, 6, 9], [4, 10, 8]], unit: '天',
    p: (a, b, c) => `${a} 個工人粉刷一棟房子要 ${b} 天。每個工人的速度一樣。${c} 個工人一起粉刷同一棟房子，要幾天？`, fix: '全部的工作量', names: ['人數', '天數'] },
  { rows: [[40, 3, 20], [36, 2, 12], [48, 5, 16], [30, 4, 20], [45, 2, 15], [60, 2, 24], [36, 4, 24], [50, 6, 20], [42, 3, 14], [32, 3, 24]], unit: '圈',
    p: (a, b, c) => `兩個齒輪咬在一起轉。大齒輪有 ${a} 齒，小齒輪有 ${c} 齒。兩個齒輪轉過的齒數相同。大齒輪轉 ${b} 圈時，小齒輪轉幾圈？`, fix: '轉過的齒數', names: ['齒數', '圈數'] },
  { rows: [[12, 10, 15], [20, 6, 24], [15, 8, 12], [10, 12, 8], [18, 10, 20], [24, 5, 20], [16, 9, 12], [12, 15, 20], [25, 8, 20], [30, 6, 20]], unit: '箱',
    p: (a, b, c) => `果園有一批橘子。每箱裝 ${a} 顆，剛好裝滿 ${b} 箱。改成每箱裝 ${c} 顆，剛好可以裝滿幾箱？`, fix: '橘子的總數', names: ['每箱的顆數', '箱數'] }]
T('s2.d2.b', 2, 2, true, rng => {
  const i = rng.int(0, 3), t = INV[i], [a, b, c] = rng.pick(t.rows), P = a * b, ans = P / c
  return { params: { i, a, b, c }, ...item(`${t.p(a, b, c)}${INT}`, [
    S('算固定的乘積', `${t.fix}固定，${t.names[0]}和${t.names[1]}成反比。乘積是 ${a} × ${b} = ${P}。`, I(P), `${t.names[0]}乘以${t.names[1]}，就是${t.fix}。`, `${t.names[0]}和${t.names[1]}的乘積固定是多少？`),
    S('除以新的數', `${P} ÷ ${c} = ${ans}。`, I(ans, t.unit), `乘積不變。新的${t.names[0]}乘以多少，會等於這個乘積？`)],
  R(0, `為什麼${t.names[0]}和${t.names[1]}相乘的值固定？`, [`乘積就是${t.fix}，沒有改變`, `${t.names[0]}和${t.names[1]}相加的值沒有改變`, `${t.names[0]}變大時，${t.names[1]}也跟著變大`], `${t.names[0]} × ${t.names[1]} = ${t.fix}。${t.fix}固定，所以兩個量成反比：一個變成 2 倍，另一個就變成原來的 1/2。`),
  [`先想：${t.names[0]}變大時，${t.names[1]}會變大還是變小？`, `${t.names[0]}和${t.names[1]}的乘積固定。先算出這個乘積。`],
  [E('product', '沒有除', P, `這是${t.fix}。還要除以新的${t.names[0]}。`, 1),
    pos(b * c / a, 'direct', '當成正比', `這是當成正比算的結果。${t.names[0]}變大時，${t.names[1]}應該變小。`, 0),
    pos(b - (c - a), 'additive', '用加減的方式想', '反比是倍數的關係，不是一個多多少、另一個就少多少。看乘積。', 0)]) }
})
// A table of three pairs -> which formula fits every pair.
const XS = [[1, 2, 3], [2, 3, 5], [2, 4, 6], [3, 4, 5], [1, 3, 4], [1, 2, 4], [2, 3, 6], [1, 2, 5]]
// Fixed products for the inverse tables, per x triple (index as XS): every y is a whole number and no two pairs share a sum.
const PRODUCTS = [[12, 18, 24, 36], [30, 60], [12, 36, 48, 60], [60, 120], [24, 36, 48, 60], [12, 16, 20, 24], [24, 30, 36, 48], [20, 30, 40, 50]]
const ORD = ['一', '二', '三']
T('s2.d2.c', 2, 2, false, rng => {
  const direct = rng.int(0, 2) > 0
  let xs, ys, opts, why, msg, par
  if (direct) {
    const k = rng.int(2, 6); xs = rng.pick(XS); ys = xs.map(x => k * x); par = { k, xs }
    opts = [`y = ${k}x`, `xy = ${xs[0] * ys[0]}`, `y = x + ${ys[0] - xs[0]}`, `x = ${k}y`]
    why = `三組的 x × y 不相同，所以不是反比。改看 y ÷ x：${ys[0]} ÷ ${xs[0]}、${ys[1]} ÷ ${xs[1]}、${ys[2]} ÷ ${xs[2]} 都是 ${k}，所以 y = ${k}x。`
    msg = ['這個式子只符合第一組。其他兩組的 x × y 不是這個數。', '這個式子只符合第一組。把第二組代進去，等號不成立。', '這個式子把 x 和 y 的位置寫反了。y 才是比較大的那一個。']
  } else {
    const xi = rng.int(0, XS.length - 1), P = rng.pick(PRODUCTS[xi]); xs = XS[xi]; ys = xs.map(x => P / x); par = { xi, P }
    // Wrong formulas that fit exactly one pair: y = cx from a pair with a whole ratio, the sum of the second pair, the difference of the first pair.
    const ratio = [1, 0, 2].filter(g => ys[g] % xs[g] === 0 && ys[g] / xs[g] >= 2).map(g => [`y = ${ys[g] / xs[g]}x`, g])
    const picks = [ratio[0], [`x + y = ${xs[1] + ys[1]}`, 1], ratio[1] || [`y = x + ${ys[0] - xs[0]}`, 0]].filter(Boolean)
    if (picks.length < 3) picks.push([`x + y = ${xs[2] + ys[2]}`, 2])
    opts = [`xy = ${P}`, ...picks.map(v => v[0])]
    why = `三組的 x × y 都是 ${P}，所以 xy = ${P}。`
    msg = picks.map(([, g]) => `這個式子只符合第${ORD[g]}組。把第${ORD[g === 0 ? 1 : 0]}組代進去，等號不成立。`)
  }
  const pairs = xs.map((x, i) => `x = ${x} 時 y = ${ys[i]}`).join('；')
  return { params: { direct, ...par }, ...item(`x 和 y 有三組對應的值：${pairs}。哪一個關係式，三組都符合？`, [
    S('算第一組的 x × y', `${xs[0]} × ${ys[0]} = ${xs[0] * ys[0]}。`, I(xs[0] * ys[0]), undefined, `第一組的 x × y 是多少？`),
    S('算第二組的 x × y', `${xs[1]} × ${ys[1]} = ${xs[1] * ys[1]}。`, I(xs[1] * ys[1]), undefined, `第二組的 x × y 是多少？`),
    S('看乘積有沒有固定，選出關係式', why, C(opts, 0))],
  R(2, '怎麼確定一個關係式是對的？', ['每一組代進去，等號都成立', '第一組代進去，等號成立', '式子裡的數字在表裡出現過'], '關係式要對每一組 x、y 都成立。只符合其中一組的式子，不是這個關係的關係式。'),
  ['先看每一組的 x × y 有沒有固定。', '乘積不固定時，改看每一組的 y ÷ x。'],
  [1, 2, 3].map(j => E('wrong_' + j, '只符合一部分', j, msg[j - 1], 2)),
  { type: 'table', data: [['x', ...xs.map(String)], ['y', ...ys.map(String)]], alt: `表格。第一列是 x 的三個值：${xs.join('、')}。第二列是對應的 y：${ys.join('、')}。` }) }
})
// Find x from y, with a fractional constant (direct) or a fixed product (inverse).
const INV3 = [[4, 6, 8], [3, 8, 12], [6, 10, 15], [5, 12, 20], [8, 9, 6], [4, 15, 10], [6, 6, 9], [2, 18, 12], [9, 8, 6], [10, 6, 4]]
T('s2.d3.a', 2, 3, false, rng => {
  if (rng.int(0, 1)) {
    const [n, m] = rng.pick(KS.slice(0, 6)), i = rng.int(2, 6), j = rng.pick(range(2, 7).filter(v => v !== i)), a = m * i, b = n * i, Y = n * j, x = m * j, k = fr(n, m)
    return { params: { direct: 1, n, m, i, j }, ...item(`y 和 x 成正比。x = ${a} 時，y = ${b}。y = ${Y} 時，x 是多少？寫整數。`, [
      S('求 y ÷ x 的值', `${b} ÷ ${a} = ${k}。成正比時，y ÷ x 的值固定是 ${k}。`, F(k), '用已經知道的那一組 x、y 來算。', 'y ÷ x 的值固定是多少？寫成最簡分數。'),
      S('用新的 y 除以這個值', `y ÷ x = ${k}，所以 x = ${Y} ÷ ${k} = ${Y} × ${m}/${n} = ${x}。`, I(x), '除以一個分數，就是乘以它的倒數。')],
    R(1, `求 x 時，為什麼是用 ${Y} 除以 ${k}？`, [`y 是 x 的 ${k} 倍，求 x 用除的`, `${Y} 比原來的 y 大，所以要用除的`, 'y ÷ x 固定，所以每一步都用除的'], `y ÷ x = ${k}，也就是 y = ${k} × x。知道 y 要求 x，就用 y 除以 ${k}。`),
    ['先用已知的一組，求出 y ÷ x 固定的值。', '這一次知道的是 y。y 是 x 乘以固定的值，反過來求 x。'],
    [E('old_x', '寫成原來的 x', a, '這是原來那一組的 x。y 換了，x 也會跟著變。', 1),
      pos(Y * n / m, 'times', '用乘的', '這是把新的 y 乘以固定的值。知道 y 求 x，要用除的。', 1),
      pos(a * b / Y, 'inverse', '當成反比', '這是當成反比算的結果。成正比時，固定的是 y ÷ x。', 0)]) }
  }
  const [a, b, Y] = rng.pick(INV3), P = a * b, x = P / Y
  return { params: { direct: 0, a, b, Y }, ...item(`y 和 x 成反比。x = ${a} 時，y = ${b}。y = ${Y} 時，x 是多少？寫整數。`, [
    S('求 x × y 的值', `${a} × ${b} = ${P}。成反比時，x × y 的值固定是 ${P}。`, I(P), '用已經知道的那一組 x、y 來算。', 'x × y 的值固定是多少？'),
    S('用這個值除以新的 y', `x × ${Y} = ${P}，所以 x = ${P} ÷ ${Y} = ${x}。`, I(x), 'x 乘以新的 y，要等於固定的乘積。')],
  R(1, `求 x 時，為什麼是用 ${P} 除以 ${Y}？`, ['x 乘以 y 等於固定的乘積', '成反比時，要用大的數除以小的數', 'y 變大時，x 也會跟著變大'], `成反比時 x × y = ${P}。知道 y 是 ${Y}，x 就是 ${P} 除以 ${Y}。`),
  ['先用已知的一組，求出 x × y 固定的值。', 'x 乘以新的 y，要等於這個固定的值。'],
  [E('product', '沒有除', P, '這是固定的乘積。還要除以新的 y。', 1),
    pos(a * Y / b, 'direct', '當成正比', '這是當成正比算的結果。成反比時，固定的是 x × y。', 0),
    E('old_x', '寫成原來的 x', a, '這是原來那一組的 x。y 換了，x 也會跟著變。', 1)]) }
})
// Pick the right calculation: the story decides whether the relation is direct or inverse.
const PLAN = [
  { direct: true, rows: [[20, 30, 50], [10, 25, 30], [40, 60, 100], [30, 45, 80], [50, 75, 20]], p: (a, b, c) => `影印店印 ${a} 張要 ${b} 元，每一張的價錢一樣。印 ${c} 張要幾元？`, why: '每一張的價錢一樣，張數變成 2 倍，錢也變成 2 倍。張數和錢成正比。' },
  { direct: true, rows: [[5, 60, 8], [4, 56, 10], [6, 90, 10], [8, 96, 5], [10, 130, 4]], p: (a, b, c) => `一輛汽車用 ${a} 公升汽油可以走 ${b} 公里，每公升能走的距離一樣。${c} 公升汽油可以走幾公里？`, why: '每公升能走的距離一樣，汽油變成 2 倍，距離也變成 2 倍。汽油量和距離成正比。' },
  { direct: false, rows: [[4, 6, 8], [6, 4, 3], [3, 10, 5], [8, 3, 6], [5, 12, 6]], p: (a, b, c) => `${a} 個人整理圖書館的書要 ${b} 小時，每個人的速度一樣。${c} 個人一起整理同樣多的書，要幾小時？`, why: '書的數量固定，人數變成 2 倍，時間變成原來的 1/2。人數和時間成反比。' },
  { direct: false, rows: [[20, 30, 15], [15, 40, 20], [30, 20, 40], [25, 24, 20], [40, 15, 24]], p: (a, b, c) => `水塔裝滿了水。每分鐘流出 ${a} 公升時，${b} 分鐘流完。每分鐘流出 ${c} 公升時，幾分鐘流完？`, why: '水塔裡的水量固定，每分鐘流出的水變成 2 倍，時間變成原來的 1/2。流量和時間成反比。' },
  { direct: false, rows: [[60, 20, 80], [75, 16, 60], [50, 24, 60], [80, 15, 60], [90, 10, 60]], p: (a, b, c) => `從學校走到車站，每分鐘走 ${a} 公尺要 ${b} 分鐘。每分鐘走 ${c} 公尺，要幾分鐘？`, why: '路程固定，速率變成 2 倍，時間變成原來的 1/2。速率和時間成反比。' }]
T('s2.d3.b', 2, 3, true, rng => {
  const i = rng.int(0, 4), t = PLAN[i], [a, b, c] = rng.pick(t.rows), up = `${b} × ${c} ÷ ${a}`, down = `${a} × ${b} ÷ ${c}`
  const opts = [t.direct ? up : down, t.direct ? down : up, `${a} × ${c} ÷ ${b}`, `${b} + ${c} − ${a}`]
  return { params: { i, a, b, c }, ...item(`${t.p(a, b, c)}哪一個算式可以算出答案？`, [
    S('判斷兩個量的關係', t.why, C(REL, t.direct ? 0 : 1), undefined, '題目裡會變的兩個量，是什麼關係？'),
    S('選出算式', t.direct ? `成正比，比值固定是 ${b} ÷ ${a}。再乘以 ${c}：${up}。` : `成反比，乘積固定是 ${a} × ${b}。再除以 ${c}：${down}。`, C(opts, 0))],
  R(0, t.direct ? '怎麼知道這兩個量成正比？' : '怎麼知道這兩個量成反比？', t.direct ? ['一個變 2 倍，另一個也變 2 倍', '一個量多 1 時，另一個量也剛好多 1', '兩個量相乘的結果固定'] : ['一個變 2 倍，另一個變成 1/2', '一個量多 1 時，另一個量就剛好少 1', '兩個量相除的結果固定'], t.why),
  ['先想：其中一個量變成 2 倍時，另一個量會怎麼變？', '成正比時比值固定，成反比時乘積固定。'],
  [E('other_relation', '正比、反比用反了', 1, t.direct ? '這個算式是當成反比。這一題一個量變大時，另一個量也變大。' : '這個算式是當成正比。這一題一個量變大時，另一個量要變小。', 0),
    E('mixed', '相乘的兩個數不對', 2, t.direct ? '成正比時，要先用同一組的兩個數求出比值。這個算式把不同組的數相乘了。' : '成反比時，要把同一組的兩個數相乘。這個算式把不同組的數相乘了。', 1),
    E('additive', '用加減的方式想', 3, '正比和反比都是倍數的關係，不是多多少就跟著加多少。', 1)]) }
})

const q1 = ['路程固定時，速率和花的時間', '單價固定時，買的數量和付的總價', '一個人的年齡和他的身高', '正方形的邊長和它的周長']
B('s2.b1', 2, 1, false, item('下面哪一個情況，兩個量成反比？', [
  S('用數字試路程固定的情況', '路程 60 公里。每小時走 20 公里要 3 小時，每小時走 30 公里要 60 ÷ 30 = 2 小時。', I(2), undefined, '路程 60 公里，每小時走 30 公里，要幾小時？'),
  S('看乘積有沒有固定', '20 × 3 = 60，30 × 2 = 60。速率乘以時間固定是路程，所以成反比。', C(q1, 0))],
R(1, '速率和時間的乘積，為什麼固定？', ['速率乘以時間就是路程', '速率和時間都會改變', '時間的數字比較小'], '速率 × 時間 = 路程。路程固定，所以乘積固定，速率和時間成反比。'),
['反比是兩個量的乘積固定。', '每一個情況都用數字試試看：一個量變成 2 倍時，另一個量怎麼變？'],
[E('direct', '選到成正比的', 1, '數量變成兩倍時，總價也變成兩倍。這是正比。', 1),
  E('no_rule', '選到沒有固定關係的', 2, '年齡和身高沒有固定的乘積，也沒有固定的比值。', 1),
  E('direct2', '選到成正比的', 3, '邊長變成兩倍時，周長也變成兩倍。這是正比。', 1)]))
const q2 = ['y = 5x', '橘子一公斤 40 元，買 x 公斤付 y 元', '每小時走 4 公里，走 x 小時走了 y 公里', 'y = x + 5', 'xy = 20', '哥哥 x 歲時，弟弟 y 歲']
B('s2.b2', 2, 2, false, item('下面哪些情況，y 和 x 成正比？選出全部。', [
  S('先檢查 y = x + 5', 'x = 1 時 y = 6，x = 2 時 y = 7。x 變成 2 倍，y 沒有變成 2 倍，所以不成正比。', I(7), undefined, 'y = x + 5，x = 2 時 y 是多少？'),
  S('每一個都看 y ÷ x 有沒有固定，選出全部', 'y = 5x、買橘子、走路這三個，y ÷ x 分別固定是 5、40、4。xy = 20 是反比。年齡是相差固定。', M(q2, [0, 1, 2]))],
R(1, 'y = x + 5 裡，x 變大時 y 也變大。它為什麼不成正比？', ['y ÷ x 的值會改變', '式子裡有加號', 'y 的數字比 x 大'], 'x = 1 時 y ÷ x 是 6，x = 2 時是 7/2。比值不固定，所以不成正比。只有一起變大還不夠。'),
['成正比時，y ÷ x 的值固定。', '每一個都代兩個 x 的值，看 y 有沒有變成相同的倍數。'],
[E('plus', '選到相差固定的', [0, 1, 3], '有一個選到的，固定的是相差的數，不是比值。另外，還有一個成正比的沒有選到。', 0),
  E('inverse', '選到成反比的', [0, 2, 4], '有一個選到的，固定的是乘積，那是反比。另外，還有一個成正比的沒有選到。', 1),
  E('age', '選到相差固定的', [1, 2, 5], '兄弟的年齡是相差固定，不是比值固定。另外，還有一個成正比的沒有選到。', 1)]))
B('s2.b3', 2, 2, true, item(`小安要打一篇文章。每分鐘打 40 個字，要 30 分鐘才能打完。他想在 24 分鐘打完，每分鐘要打幾個字？${INT}`, [
  S('算文章一共有幾個字', '40 × 30 = 1200。文章的字數固定是 1200 個字。', I(1200), '每分鐘打的字數乘以時間，就是全部的字數。', '這篇文章一共有幾個字？'),
  S('除以新的時間', '1200 ÷ 24 = 50。', I(50, '個字'), '字數固定。新的時間乘以多少，會等於全部的字數？')],
R(0, '每分鐘打的字數和時間，是什麼關係？', ['成反比，乘積是文章的字數', '成正比，打越快時間越多', '相差固定，一個多幾、另一個就少幾'], '每分鐘的字數 × 時間 = 文章的字數。文章的字數固定，所以兩個量成反比。'),
['時間變少，每分鐘要打的字數會變多還是變少？', '文章的字數固定。先算出一共有幾個字。'],
[E('direct', '當成正比', 32, '這是當成正比算的結果。時間變少，每分鐘要打的字應該變多。', 0),
  E('additive', '用加減的方式想', 46, '時間少 6 分鐘，不是每分鐘多打 6 個字。看乘積。', 0),
  E('total', '沒有除', 1200, '這是文章全部的字數。還要除以新的時間。', 1)]))
const q4 = ['y = x + 3：x = 1 時 y = 4，x = 2 時 y = 5', 'y = 3x：x = 1 時 y = 3，x = 2 時 y = 6', 'xy = 120：x = 10 時 y = 12，x = 20 時 y = 6', 'y = 2x：x = 2 時 y = 4，x = 4 時 y = 8']
B('s2.b4', 2, 3, false, item('小安說：「只要 x 變大時 y 也變大，y 和 x 就成正比。」下面哪一個例子可以說明這句話不對？', [
  S('想清楚要找什麼樣的例子', '要找「x 變大時 y 也變大，可是不成正比」的例子。', C(['x 變大、y 也變大，可是不成正比', 'x 變大、y 也變大，而且成正比', 'x 變大時 y 變小'], 0), undefined, '什麼樣的例子可以說明這句話不對？'),
  S('檢查 y = x + 3', 'x 從 1 變成 2，是 2 倍。y 從 4 變成 5，不是 2 倍。y 有變大，可是不成正比。', C(q4, 0))],
R(1, 'y = 3x 的例子，為什麼不能說明小安說錯？', ['它符合小安說的話', '它的 y 變大得太快', '它的 x 只試了兩個值'], '要說明一句話不對，要找符合前半句、卻不符合後半句的例子。y = 3x 兩邊都符合，不能當反例。'),
['小安的話有兩個部分：「x 變大時 y 也變大」和「成正比」。', '要找前半句成立、後半句不成立的例子。'],
[E('supports', '選到符合這句話的例子', 1, '這個例子的 y 變大，而且真的成正比。它符合小安的話，不能說明這句話不對。', 0),
  E('off_topic', '選到 y 變小的例子', 2, '這個例子裡 x 變大時 y 變小，和小安說的情況無關。', 0),
  E('supports2', '選到符合這句話的例子', 3, '這個例子的 y 變大，而且真的成正比。它符合小安的話，不能說明這句話不對。', 0)]))

// ---------- mix sets ----------
// Jam: one recipe ratio, four linked questions.
X(1, rng => {
  const [a, b] = rng.pick([[5, 2], [5, 3], [4, 3], [3, 2]]), k = rng.pick([80, 100, 120, 160]), k2 = rng.pick([40, 50, 60]), S0 = a * k, G = b * k, T0 = b * k2, used = a * k2, left = S0 - used, more = b * (k - k2)
  const setup = item(`第 1 步。草莓果醬的配方：草莓和砂糖的重量比是 ${a}：${b}。阿姨買了 ${S0} 公克草莓，設要用砂糖 x 公克。哪一個比例式符合配方？`, [
    S('確認比的順序', `配方的比是「草莓：砂糖」。${S0} 公克是草莓，對應前項。`, C(['前項', '後項', '內項和外項都可以'], 0), undefined, `${S0} 公克的草莓，要寫在比的前項還是後項？`),
    S('寫成比例式', `草莓：砂糖 = ${a}：${b} = ${S0}：x。`, C([`${a}：${b} = ${S0}：x`, `${a}：${b} = x：${S0}`, `${a}：x = ${b}：${S0}`, `${a} + ${b} = ${S0} + x`], 0))],
  R(1, '比例式兩邊的比，順序為什麼要一樣？', ['同樣的材料要對應同樣的位置', '比較大的數要寫在比的前面', '未知數 x 要寫在式子的最後面'], '左邊是「草莓：砂糖」，右邊也要是「草莓：砂糖」。順序不同，就變成另一個配方了。'),
  ['配方的比，前項是草莓，後項是砂糖。', '等號右邊也照「草莓：砂糖」的順序寫。'],
  [E('swapped', '右邊的順序放反', 1, '右邊寫成「砂糖：草莓」了。兩邊的順序要一樣。', 0), E('cross', '對應的位置放錯', 2, '這個式子把草莓的重量對到砂糖的位置。草莓要對應前項。', 0), E('added', '用加的', 3, '配方是倍數的關係，不是相加。', 1)])
  const sugar = item(`第 2 步。草莓和砂糖的重量比是 ${a}：${b}，草莓有 ${S0} 公克。設砂糖 x 公克，比例式是 ${a}：${b} = ${S0}：x。要用砂糖幾公克？${INT}`, [
    S('算內項的乘積', `內項是 ${b} 和 ${S0}：${b} × ${S0} = ${b * S0}。所以 ${a}x = ${b * S0}。`, I(b * S0), '內項是中間的兩個數。', '兩個內項相乘是多少？'),
    S('兩邊同時除以 x 的係數', `${b * S0} ÷ ${a} = ${G}。`, I(G, '公克'), `兩邊同時除以 ${a}。`)],
  R(0, `為什麼 ${a}x 會等於 ${b * S0}？`, ['外項乘積等於內項乘積', `${a} 和 x 都寫在等號的左邊`, `砂糖的重量比草莓少`], `外項是 ${a} 和 x，內項是 ${b} 和 ${S0}。比例式的外項乘積等於內項乘積。`),
  ['外項是最外側的兩個數，內項是中間的兩個數。', '寫成乘積相等以後，除以 x 的係數。'],
  [pos(a * S0 / b, 'swapped', '乘錯對象', '這是把草莓的重量乘以配方的前項。相乘的要同樣是內項。', 0), E('product', '沒有除以係數', b * S0, '這是內項的乘積。還要除以 x 的係數。', 1), E('additive', '用加減的方式想', S0 - (a - b), '配方是倍數的關係，不是相差一樣多。', 0)])
  const less = item(`第 3 步。配方是草莓：砂糖 = ${a}：${b}，${S0} 公克草莓要配 ${G} 公克砂糖。可是家裡的砂糖只有 ${T0} 公克。把砂糖用完，照配方可以配幾公克草莓？${INT}`, [
    S('列比例式，算外項的乘積', `設草莓 y 公克：${a}：${b} = y：${T0}。外項是 ${a} 和 ${T0}：${a} × ${T0} = ${a * T0}。所以 ${b}y = ${a * T0}。`, I(a * T0), `這一次知道的是砂糖。砂糖對應後項。`, '設草莓 y 公克。兩個外項相乘是多少？'),
    S('兩邊同時除以 y 的係數', `${a * T0} ÷ ${b} = ${used}。`, I(used, '公克'), `兩邊同時除以 ${b}。`)],
  R(0, `這一次 ${T0} 為什麼寫在後項？`, ['它是砂糖的重量', '它比草莓的重量小', '已知的數要寫在最後面'], '配方的順序是「草莓：砂糖」。這一次知道的是砂糖，所以寫在後項，未知的草莓寫在前項。'),
  ['這一次知道的是砂糖，要求的是草莓。', '照「草莓：砂糖」的順序列比例式，再用乘積相等。'],
  [pos(b * T0 / a, 'swapped', '前後項放反', '砂糖對應配方的後項。這個答案把兩項放反了。', 0), E('all', '寫成全部的草莓', S0, '這是買來的全部草莓。砂糖不夠，配不了這麼多。', 0), E('product', '沒有除以係數', a * T0, '這是外項的乘積。還要除以 y 的係數。', 1)])
  const rest = item(`第 4 步。配方是草莓：砂糖 = ${a}：${b}。阿姨買了 ${S0} 公克草莓，家裡的 ${T0} 公克砂糖配了其中 ${used} 公克草莓。剩下的草莓也要做成果醬，還要再買幾公克砂糖？${INT}`, [
    S('算剩下的草莓', `${S0} − ${used} = ${left}。`, I(left), '全部的草莓扣掉已經配好的。', '還有幾公克草莓沒有配砂糖？'),
    S('列比例式，算內項的乘積', `設再買 z 公克砂糖：${a}：${b} = ${left}：z。內項 ${b} × ${left} = ${b * left}，所以 ${a}z = ${b * left}。`, I(b * left), '剩下的草莓對應前項。', '設再買 z 公克砂糖。兩個內項相乘是多少？'),
    S('兩邊同時除以 z 的係數', `${b * left} ÷ ${a} = ${more}。驗算：${T0} + ${more} = ${G}，和全部草莓需要的砂糖一樣多。`, I(more, '公克'), `兩邊同時除以 ${a}。`)],
  R(2, '還有什麼方法可以檢查答案？', ['兩次的砂糖相加是全部需要的量', '再買的砂糖要比家裡原有的砂糖多', '再買的砂糖和剩下的草莓要一樣重'], `全部 ${S0} 公克草莓需要 ${G} 公克砂糖。家裡有的加上再買的，合起來要剛好是 ${G} 公克。`),
  ['先算還有多少草莓沒有配到砂糖。', '剩下的草莓照同一個配方，列比例式求砂糖。'],
  [E('left', '寫成剩下的草莓', left, '這是剩下的草莓。題目問的是要再買多少砂糖。', 0), E('whole', '寫成全部需要的砂糖', G, '這是全部草莓需要的砂糖。家裡已經有一些，要扣掉。', 0), E('product', '沒有除以係數', b * left, '這是內項的乘積。還要除以 z 的係數。', 2)])
  return { params: { a, b, k, k2 }, context: `阿姨要做草莓果醬。配方規定草莓和砂糖的重量比是 ${a}：${b}。她買了 ${S0} 公克草莓，要算砂糖夠不夠。`, items: [[1, setup], [1, sugar], [1, less], [1, rest]] }
})
// Hiking map: scale, then a walking-pace proportion.
const MAPS = [[20000, 3], [20000, 6], [20000, 9], [20000, 12], [25000, 3], [25000, 6], [25000, 9], [25000, 12], [50000, 3], [50000, 6]]
X(2, rng => {
  const [N, d] = rng.pick(MAPS), per = N / 100, D = per * d, t1 = D / 75, d2 = rng.pick(N === 50000 ? [3, 6] : [3, 6, 9]), Rr = per * d2, t2 = Rr / 75
  const real = item(`第 1 步。健行地圖的比例尺是 1：${N}，表示地圖上 1 公分代表實際 ${N} 公分。地圖上，停車場到湖邊是 ${d} 公分。實際距離是幾公尺？${INT}`, [
    S('列比例式，求實際是幾公分', `設實際 x 公分：1：${N} = ${d}：x。外項乘積等於內項乘積：x = ${N} × ${d} = ${N * d}。`, I(N * d), '外項是 1 和 x。內項是比例尺的後項和地圖上的長度。', '實際距離是幾公分？'),
    S('換成公尺', `100 公分是 1 公尺：${N * d} ÷ 100 = ${D}。`, I(D, '公尺'), '100 公分是 1 公尺。')],
  R(0, `比例尺 1：${N} 的後項，代表什麼？`, ['地圖上 1 公分的實際長度，單位是公分', '地圖上 1 公分的實際長度，單位是公尺', '整張地圖畫出來的範圍大小'], `比例尺的前項和後項用同一種單位。1：${N} 表示地圖上 1 公分，實際是 ${N} 公分。`),
  ['比例尺的前項是地圖上的長度，後項是實際的長度。', '算出來的是公分。題目問的是公尺。'],
  [E('in_cm', '沒有換單位', N * d, '這是幾公分。題目問的是幾公尺。', 1), pos(N * d / 1000, 'wrong_unit', '單位換錯', '100 公分是 1 公尺。要除以 100。', 1), E('one_cm', '只算 1 公分', per, '這是地圖上 1 公分代表的實際距離。還要乘以地圖上的長度。', 0)])
  const walk = item(`第 2 步。停車場到湖邊的實際距離是 ${D} 公尺。小安每 4 分鐘走 300 公尺，速率固定。設走到湖邊要 x 分鐘，比例式是 300：4 = ${D}：x。要走幾分鐘？${INT}`, [
    S('算內項的乘積', `內項是 4 和 ${D}：4 × ${D} = ${4 * D}。所以 300x = ${4 * D}。`, I(4 * D), '內項是中間的兩個數。', '兩個內項相乘是多少？'),
    S('兩邊同時除以 x 的係數', `${4 * D} ÷ 300 = ${t1}。`, I(t1, '分鐘'), '兩邊同時除以 300。')],
  R(0, '300：4 和實際的距離、時間，為什麼可以寫成比例式？', ['速率固定，距離和時間的比值不變', '300 和 4 都是題目給的數', '距離的數字比時間的數字大'], '速率固定時，走的距離和花的時間成正比，「距離：時間」的比值固定，所以兩組的比相等。'),
  ['外項是 300 和 x，內項是 4 和實際距離。', '寫成乘積相等以後，除以 x 的係數。'],
  [E('product', '沒有除以係數', 4 * D, '這是內項的乘積。還要除以 x 的係數。', 1), pos(D / 300, 'no_four', '沒有乘以 4', '每 300 公尺要走 4 分鐘，不是 1 分鐘。', 0), pos(D / 4, 'by_four', '除以 4', '4 是時間，要和實際距離相乘，再除以 300。', 0)])
  const back = item(`第 3 步。同一張地圖的比例尺是 1：${N}。湖邊有一條環湖步道，實際一圈是 ${Rr} 公尺。在地圖上，步道一圈是幾公分？${INT}`, [
    S('把實際長度換成公分', `1 公尺是 100 公分：${Rr} × 100 = ${Rr * 100}。`, I(Rr * 100), '比例尺兩邊要用同一種單位。', '步道一圈實際是幾公分？'),
    S('列比例式，求地圖上的長度', `設地圖上 y 公分：1：${N} = y：${Rr * 100}。${N}y = ${Rr * 100}，所以 y = ${d2}。`, I(d2, '公分'), '這一次知道的是實際長度，寫在後項。')],
  R(0, '為什麼要先把公尺換成公分？', ['比例尺的兩項用同一種單位', '公分的數字比較大，比較好算', '地圖只能用公分來量'], `1：${N} 的意思是地圖上 1 公分對實際 ${N} 公分。實際長度要先換成公分，才能和比例尺一起列式。`),
  ['先把實際的長度換成公分。', '實際長度對應比例尺的後項。'],
  [pos(Rr / N, 'no_convert', '沒有換單位', '實際長度是公尺，要先換成公分再列式。', 0), E('real_cm', '寫成實際的公分數', Rr * 100, '這是實際長度換成公分的結果。題目問的是地圖上的長度。', 1), E('per_cm', '寫成 1 公分代表的距離', per, '這是地圖上 1 公分代表的實際公尺數。題目問的是步道在地圖上是幾公分。', 1)])
  const all = item(`第 4 步。小安每 4 分鐘走 300 公尺，速率固定。他從停車場走到湖邊花了 ${t1} 分鐘，接著走環湖步道一圈 ${Rr} 公尺。從停車場出發到走完步道，一共要幾分鐘？${INT}`, [
    S('列比例式，算內項的乘積', `設走步道 z 分鐘：300：4 = ${Rr}：z。內項 4 × ${Rr} = ${4 * Rr}，所以 300z = ${4 * Rr}。`, I(4 * Rr), '內項是 4 和步道的長度。', '設走步道 z 分鐘。兩個內項相乘是多少？'),
    S('求走步道的時間', `${4 * Rr} ÷ 300 = ${t2}。`, I(t2), '兩邊同時除以 300。', '走步道一圈要幾分鐘？'),
    S('加上走到湖邊的時間', `${t1} + ${t2} = ${t1 + t2}。`, I(t1 + t2, '分鐘'), '題目問的是從停車場出發算起。')],
  R(2, '最後為什麼要用加的？', ['兩段路是接著走的', '兩段路的速率相同', '步道比去湖邊的路短'], '題目問的是從停車場出發到走完步道。這段時間包含走到湖邊，以及走步道一圈。'),
  ['先用比例式算走步道一圈的時間。', '題目問的是一共的時間，要包含走到湖邊的那一段。'],
  [E('loop_only', '只算步道', t2, '這是走步道一圈的時間。題目問的是從停車場出發算起。', 2), E('product', '沒有除以係數', 4 * Rr, '這是內項的乘積。還要除以 300。', 1), pos(t1 - t2, 'minus', '用減的', '兩段路是接著走的，時間要相加。', 2)])
  return { params: { N, d, d2 }, context: `小安一家去湖邊健行。他們帶了一張比例尺 1：${N} 的地圖，想知道實際要走多遠、要走多久。`, items: [[1, real], [1, walk], [1, back], [1, all]] }
})
// Filling a paddling pool: direct, inverse, then a proportion on depth.
X(3, rng => {
  const V = rng.pick([600, 720, 900, 1200]), r = rng.pick([12, 15, 20]), a = rng.pick([3, 4, 5]), t = V / r, t3 = V / 30, h = rng.pick([40, 45, 50]), part = V * h / 60
  const kind = item(`第 1 步。爸爸要把 ${V} 公升的充氣泳池裝滿。水龍頭每分鐘流出 ${r} 公升的水，流量固定。開了 x 分鐘，一共流出 y 公升。泳池還沒有滿的時候，y 和 x 是什麼關係？`, [
    S(`算 x = ${a} 時的 y`, `${r} × ${a} = ${r * a}。`, I(r * a), '每分鐘的水量乘以時間。', `開 ${a} 分鐘，流出幾公升？`),
    S(`算 x = ${2 * a} 時的 y`, `${r} × ${2 * a} = ${r * 2 * a}。`, I(r * 2 * a), '每分鐘的水量乘以時間。', `開 ${2 * a} 分鐘，流出幾公升？`),
    S('看 x 變成 2 倍時，y 怎麼變', `時間變成 2 倍，水量從 ${r * a} 變成 ${r * 2 * a}，也是 2 倍。y ÷ x 固定是 ${r}，所以成正比。`, C(REL, 0))],
  R(2, 'y ÷ x 固定的值，在這裡代表什麼？', ['每分鐘流出的水量', '水龍頭開的時間', '泳池可以裝的水量'], `y ÷ x 是水量除以時間，也就是每分鐘流出 ${r} 公升。流量固定，所以水量和時間成正比。`),
  ['代兩個時間進去，第二個是第一個的 2 倍。', '看水量有沒有也變成 2 倍。'],
  [E('inverse', '當成反比', 1, '反比是一個變大時另一個變小。這裡時間越久，水越多。', 2), E('neither', '以為沒有固定關係', 2, '時間變成兩倍時，水量也剛好變成兩倍。算算看 y ÷ x。', 2)])
  const fill = item(`第 2 步。水龍頭 ${a} 分鐘流出 ${r * a} 公升，流出的水量和時間成正比。充氣泳池裝滿是 ${V} 公升。從空的開始，要幾分鐘才能裝滿？${INT}`, [
    S('求每分鐘的水量', `${r * a} ÷ ${a} = ${r}。每分鐘流出 ${r} 公升。`, I(r), '水量除以時間。', '每分鐘流出幾公升？'),
    S('用全部的水量除以每分鐘的水量', `${V} ÷ ${r} = ${t}。`, I(t, '分鐘'), '時間乘以每分鐘的水量，要等於全部的水量。')],
  R(1, `求時間時，為什麼用 ${V} 除以 ${r}？`, ['水量是時間的固定倍數', '泳池的水量比每分鐘的水量大', '大的數除以小的數才除得盡'], `水量 = ${r} × 時間。知道水量要求時間，就用水量除以 ${r}。`),
  ['先求每分鐘流出多少水。', '全部的水量，是每分鐘水量的幾倍？'],
  [pos(V / (r * a), 'by_batch', `除以 ${a} 分鐘的水量`, `這是除以 ${a} 分鐘流出的水量。要除以每分鐘的水量。`, 0), pos(V / a, 'by_time', '除以時間', `${a} 是時間，不是每分鐘的水量。`, 0), E('rate', '寫成每分鐘的水量', r, '這是每分鐘流出的水量。題目問的是裝滿要幾分鐘。', 1)])
  const hose = item(`第 3 步。充氣泳池裝滿是 ${V} 公升。每分鐘注入 ${r} 公升時，要 ${t} 分鐘裝滿。換成每分鐘注入 30 公升的水管，從空的開始，要幾分鐘裝滿？${INT}`, [
    S('算固定的乘積', `每分鐘的水量乘以時間，就是泳池的容量：${r} × ${t} = ${V}。`, I(V), '容量固定，每分鐘的水量和時間成反比。', '每分鐘的水量和時間的乘積，固定是多少？'),
    S('除以新的每分鐘水量', `${V} ÷ 30 = ${t3}。`, I(t3, '分鐘'), '新的每分鐘水量乘以時間，要等於同一個乘積。')],
  R(0, '每分鐘的水量和裝滿的時間，為什麼成反比？', ['兩個相乘是容量，容量固定', '水管換了，時間也跟著換', '每分鐘的水量比時間的數字小'], '每分鐘的水量 × 時間 = 泳池的容量。容量固定，所以每分鐘的水量變成 2 倍，時間就變成原來的 1/2。'),
  ['水流得比較快，裝滿的時間會變多還是變少？', '每分鐘的水量乘以時間，固定是泳池的容量。'],
  [pos(t * 30 / r, 'direct', '當成正比', '這是當成正比算的結果。水流得比較快，時間應該變少。', 0), E('capacity', '寫成容量', V, '這是泳池的容量。還要除以新的每分鐘水量。', 1), pos(t - (30 - r), 'additive', '用加減的方式想', '每分鐘多幾公升，不是時間就少幾分鐘。看乘積。', 0)])
  const depth = item(`第 4 步。充氣泳池的側面是直的，裝滿 ${V} 公升時水深 60 公分，水量和水深的比固定。爸爸只想裝到水深 ${h} 公分。設要裝 x 公升，比例式是 60：${V} = ${h}：x。要裝幾公升？${INT}`, [
    S('算內項的乘積', `內項是 ${V} 和 ${h}：${V} × ${h} = ${V * h}。所以 60x = ${V * h}。`, I(V * h), '內項是中間的兩個數。', '兩個內項相乘是多少？'),
    S('兩邊同時除以 x 的係數', `${V * h} ÷ 60 = ${part}。`, I(part, '公升'), '兩邊同時除以 60。')],
  R(0, '比例式的兩邊，各是什麼和什麼的比？', ['水深和水量', '水量和時間', '兩個不同的水深'], `左邊是裝滿時的「水深：水量」，右邊是只裝到 ${h} 公分時的「水深：水量」。兩邊的順序一樣。`),
  ['外項是 60 和 x，內項是容量和想要的水深。', '寫成乘積相等以後，除以 x 的係數。'],
  [E('full', '寫成裝滿的水量', V, '這是裝滿的水量。只裝到一部分，水量會比較少。', 0), E('less_depth', '用加減的方式想', V - (60 - h), '水深少幾公分，不是水量就少幾公升。水量和水深是倍數的關係。', 0), E('product', '沒有除以係數', V * h, '這是內項的乘積。還要除以 x 的係數。', 1)])
  return { params: { V, r, a, h }, context: `夏天到了，爸爸在院子裡放了一個充氣泳池，裝滿是 ${V} 公升。全家想知道用水龍頭注水要多久，以及只裝一部分要多少水。`, items: [[2, kind], [2, fill], [2, hose], [1, depth]] }
})
export const unit = U
