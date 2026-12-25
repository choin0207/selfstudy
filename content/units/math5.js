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
init('math5', 5, '異分母分數加減', '把分數換成相同的分母，再加減。', ['通分', '異分母加減'], ['N-5-4'], [
  { up: '兩個分母不是倍數關係，要自己找最小公倍數。', down: '先做一個分母是另一個分母倍數的題目。' },
  { up: '答案要約分，或要自己判斷用加法還是減法。', down: '先做公分母容易找的加法題。' }])

K('分母是每一份的大小', ['分母說一個東西平分成幾份，分子說拿了幾份。', '分母不同，每一份的大小就不同。', '大小不同的份，不能直接數在一起。'],
  ['同一個披薩，切成 4 片的一片，和切成 6 片的一片，哪一片比較大？', '切的片數越少，每一片越大。所以 1/4 比 1/6 大。',
    '切成 4 片的一片', ['切成 6 片的一片', '切成 6 片切得比較細，每一片比較小。'], ['兩片一樣大', '同一個披薩切成不同片數，每片大小就不同。']],
  { figure: { type: 'fraction_bar', data: [[1, 4], [1, 6]], alt: '兩條一樣長的紙條。上面一條平分成 4 格，塗 1 格。下面一條平分成 6 格，塗 1 格。上面塗的那一格比較長。' } })
K('通分：換成一樣大的份', ['把兩個分數換成相同的分母，叫做通分。', '分母和分子同乘一個數，分量不變，只是切得更細。', '公分母用兩個分母的最小公倍數，數字最小最好算。'],
  ['把 2/3 換成分母 12 的分數。哪一個正確？', '12 ÷ 3 = 4。分母乘 4，分子也乘 4，2 × 4 = 8。',
    '8/12', ['2/12', '只改了分母，分子沒有乘 4，分量變小了。'], ['6/12', '分子要乘 4，不是加 4。']],
  { steps: ['1/4：分母 4 × 3 = 12，分子 1 × 3 = 3，變成 3/12。', '1/6：分母 6 × 2 = 12，分子 1 × 2 = 2，變成 2/12。', '現在兩個分數的每一份都是 1/12，可以一起數。'] })
K('生活例子：兩杯果汁倒在一起', ['小安有 1/4 公升柳橙汁和 1/6 公升蘋果汁。', '倒在一起是幾公升？照下面三步做。', '先通分，再加分子，最後看能不能約分。'],
  ['上面的例子，答案的分母為什麼是 12，不是 12 + 12 = 24？', '通分後每一份都是 1/12。3 份加 2 份是 5 份，每一份還是 1/12。',
    '加的是份數，每一份的大小沒有變', ['通分時分母已經變大過了，所以不用再加', '通分是把每一份切細，不是把分母相加。分母代表每一份的大小。'], ['分母相加會太大，所以取其中一個就好', '不是因為太大。分母代表每一份的大小，相加時每一份的大小不變。']],
  { steps: ['找公分母：4 和 6 的最小公倍數是 12。', '通分：1/4 = 3/12，1/6 = 2/12。', '加分子：3/12 + 2/12 = 5/12。分母 12 不變。'] })
K('最常見的錯：分母也相加', ['最常見的錯是分子加分子、分母加分母。', '例如把 1/2 + 1/3 算成 2/5。', '但是 2/5 比 1/2 還小。加了東西不可能變少。', '算完可以用這個方法檢查。'],
  ['小明算 1/2 + 1/4 = 2/6。不用重算，怎麼知道一定錯？', '1/2 再加上一些，一定比 1/2 大。2/6 比 1/2 小，所以錯。',
    '2/6 比 1/2 小，加了以後不會變少', ['2/6 還沒有約分，沒約分的答案都算錯', '約分後是 1/3，還是比 1/2 小。錯的原因不是沒約分。'], ['答案的分子是 2，和題目的分子 1 不一樣', '分子改變是正常的。要看的是分量合不合理。']])
K('什麼時候用，減法怎麼做', ['兩個分數要合起來、算剩下、比相差，而且分母不同，就先通分。', '減法一樣：通分後分子相減，分母不變。', '最後分子分母能同除一個數時，要約分。'],
  ['哪一題要先通分才能算？', '3/4 和 1/3 的分母不同，要先換成相同的分母才能減。',
    '3/4 公升的水喝掉 1/3 公升，剩多少', ['3/8 公升加 2/8 公升是多少', '分母已經相同，直接加分子。'], ['把 6/8 約分', '約分是分子分母同除一個數，不用通分。']],
  { steps: ['3/4 − 1/6：公分母 12。', '通分：9/12 − 2/12。', '分子相減：7/12。7 和 12 不能再約分。'] })

// Coprime numerators for denominator b; half=true keeps only fractions below 1/2.
const cop = (b, half) => Array.from({ length: b - 1 }, (_, i) => i + 1).filter(a => gcd(a, b) === 1 && (!half || 2 * a < b))
const PAIRS = [[4, 6], [6, 8], [6, 9], [4, 10], [8, 12], [9, 12], [10, 15], [6, 10], [8, 10], [6, 15], [9, 15], [12, 18]]
const pair = rng => { const [b, d] = rng.pick(PAIRS); return { b, d, a: rng.pick(cop(b)), c: rng.pick(cop(d)) } }
const WHY_COMMON = R(0, '為什麼要先換成相同的分母？', ['每一份一樣大以後，份數才能直接加減', '分母相同後，兩個分數的分子也會相同', '分母換大以後，兩個分數都會變多'], '分母不同表示每一份大小不同。換成相同的分母後，每一份一樣大，才能直接算分子。')
// Second reason sets for shared builders; each one asks about the step it frames.
const WHY_FACTOR = R(0, '為什麼用「新分母 ÷ 舊分母」？', ['看新分母是舊分母的幾倍，每一份就切成幾小份', '新分母比較大，比較大的數要當被除數', '除出來的數就是通分以後的新分子'], '新分母是舊分母的幾倍，表示每一份被切成幾小份。這個倍數接下來要乘到分子上。')
const WHY_BIGGER = R(0, '為什麼從比較大的分母的倍數開始找？', ['公倍數一定是它的倍數，要試的數比較少', '大的分母比較重要，小的分母可以不管', '比較大的分母乘 2，一定就是公分母'], '公倍數同時是兩個分母的倍數。列比較大的分母的倍數，要試的數比較少。')
const WHY_KEEP = R(3, '通分以後，為什麼分母不用再加或減？', ['分母是每一份的大小，加減的只有份數', '公分母已經是最大的數，不能再變大', '兩個分母相同，加減以後會互相抵銷'], '通分後每一份一樣大。加或減改變的是有幾份，也就是分子。每一份的大小（分母）不變。')
const PAIRS2 = [...PAIRS, [10, 12], [12, 15], [4, 14], [6, 14], [12, 16], [8, 14], [14, 21]]

// New numerator of a/b after changing the denominator to L.
function conv(prompt, a, b, L) {
  const k = L / b
  return item(prompt + '寫整數。', [
    S('算分母放大幾倍', `${L} ÷ ${b} = ${k}。分母放大 ${k} 倍。`, I(k), '用新分母除以舊分母。', `分母從 ${b} 變成 ${L}，是乘以多少？`),
    S('分子乘相同的倍數', `${a} × ${k} = ${a * k}。所以 ${a}/${b} = ${a * k}/${L}。`, I(a * k), '分子要乘上一步算出的倍數。')],
  R(1, '為什麼分子也要乘相同的倍數？', ['每一份切細了，份數要跟著變多，分量才不變', '通分是把分數放大，所以分子和分母都要變大', '分子和分母相差多少要保持一樣，所以一起變'], '分母放大表示每一份切得更細。原本拿的每一份都變成好幾小份，所以分子乘相同的倍數。'),
  ['先算新分母是舊分母的幾倍。', '分母乘幾，分子就乘幾。'],
  [E('top_unchanged', '分子沒有跟著換', a, '分母變了，分子也要乘相同的倍數。', 1),
    E('add_instead', '用加的不是用乘的', a + L - b, '分母是用乘的放大。分子也要用乘的，不是加上差。', 1),
    E('added_factor', '把倍數加到分子', a + k, '分子要乘上倍數，不是加上倍數。', 1),
    E('gave_factor', '只寫了倍數', k, '這是分母放大的倍數。還要把分子乘上這個倍數。', 1)])
}
// Least common denominator of b and d (b < d, d not a multiple of b in PAIRS).
function lcd(prompt, b, d) {
  const L = lcm(b, d), list = Array.from({ length: L / d }, (_, i) => d * (i + 1)).join('、')
  return item(prompt + '寫整數。', [
    S(`算 ${d} 的 2 倍`, `${d} × 2 = ${2 * d}。` + (2 * d % b ? `${2 * d} 不能被 ${b} 整除，再往下找。` : `${2 * d} 能被 ${b} 整除。`), I(2 * d), '把比較大的分母乘二。', `${d} 的 2 倍是多少？`),
    S(`找 ${d} 的倍數裡，第一個能被 ${b} 整除的數`, `${d} 的倍數：${list}。第一個能被 ${b} 整除的是 ${L}。`, I(L), '把比較大的分母乘二、乘三，一個一個試。')],
  R(1, '為什麼要找「兩個分母都能整除」的數？', ['兩個分數才都能換成整數個小份', '這樣通分以後兩個分子會變成一樣', '公分母要比兩個分母相加的結果大'], '公分母要能被兩個分母整除，兩個分數才都能切成同樣大的小份，而且份數是整數。'),
  ['公分母是兩個分母的公倍數。', '列出比較大的分母的倍數，找第一個能被另一個分母整除的數。'],
  [E('product', '直接相乘', b * d, '兩數相乘是公倍數，但不是最小的。往前找更小的公倍數。', 1),
    E('common_factor', '找成公因數', gcd(b, d), '這是兩數的公因數。公分母要找公倍數，會比兩個分母都大或相等。', 1),
    E('added', '兩數相加', b + d, '分母相加不是公倍數。找兩個分母都能整除的數。', 1)])
}
// Which of two people has the larger fraction (after finding a common denominator).
function cmp(prompt, a, b, c, d, n1, n2, same) {
  const L = lcm(b, d), x = a * L / b, y = c * L / d
  return item(prompt, [
    S('找最小的公分母', `${b} 和 ${d} 的最小公倍數是 ${L}。`, I(L), '找兩個分母都能整除的最小的數。', `${b} 和 ${d} 的最小公分母是多少？`),
    S(`換 ${a}/${b} 的分子`, `${a}/${b} = ${x}/${L}。`, I(x), '分母乘幾，分子就乘幾。', `${a}/${b} 換成分母 ${L}，分子是多少？`),
    S(`換 ${c}/${d} 的分子`, `${c}/${d} = ${y}/${L}。`, I(y), '分母乘幾，分子就乘幾。', `${c}/${d} 換成分母 ${L}，分子是多少？`),
    S('比分子', `${x}/${L} 和 ${y}/${L} 的分母相同。分子 ${Math.max(x, y)} 比較大，所以${x > y ? n1 : n2}比較多。`, C([n1, n2, same], x > y ? 0 : 1))],
  R(3, '為什麼通分後只要比分子？', ['每一份一樣大，所以份數多的分數就比較多', '分母相同時，兩個分數就一樣大', '分子代表整個分數的大小，分母不影響'], '分母相同表示每一份一樣大。這時候份數（分子）多的分數就比較大。'),
  ['先把兩個分數換成相同的分母。', '分母相同時，分子大的分數比較大。'],
  [E('compare_raw', '沒有通分就比', x > y ? 1 : 0, '分母不同時，不能只看原來的分子或分母。通分後再比分子。', 3),
    E('thought_equal', '以為一樣多', 2, '通分後兩個分子不同，所以不一樣多。', 3)])
}
// a/b + c/d or a/b - c/d (first fraction must be larger when sub).
function calc(prompt, a, b, c, d, sub, unit, reason = WHY_COMMON) {
  const L = lcm(b, d), x = a * L / b, y = c * L / d, n = sub ? x - y : x + y, ans = fr(n, L), op = sub ? '−' : '+'
  return item(prompt + (unit ? '寫成最簡分數，不用寫單位。' : '寫成最簡分數。'), [
    S('找最小的公分母', `${b} 和 ${d} 的最小公倍數是 ${L}。`, I(L), '找兩個分母都能整除的最小的數。', `${b} 和 ${d} 的最小公分母是多少？`),
    S(`換 ${a}/${b} 的分子`, `${a}/${b} = ${x}/${L}。`, I(x), '分母乘幾，分子就乘幾。', `${a}/${b} 換成分母 ${L}，分子是多少？`),
    S(`換 ${c}/${d} 的分子`, `${c}/${d} = ${y}/${L}。`, I(y), '分母乘幾，分子就乘幾。', `${c}/${d} 換成分母 ${L}，分子是多少？`),
    S(sub ? '分子相減，再約分' : '分子相加，再約分', `${x}/${L} ${op} ${y}/${L} = ${n}/${L}` + (gcd(n, L) > 1 ? `。分子分母同除以 ${gcd(n, L)}，得到 ${ans}。` : '。不能再約分。'), F(ans, unit, 'reduced'), '分母不變，只算分子。算完看分子和分母能不能同除一個數。')],
  reason,
  ['先看兩個分母是不是相同。', '找兩個分母的最小公倍數，把兩個分數都換成這個分母。', sub ? '分母不變，分子相減。最後檢查約分。' : '分母不變，分子相加。最後檢查約分。'],
  [sub ? (b !== d && E('sub_tops_bottoms', '分子分母各自相減', fr(Math.abs(a - c), Math.abs(b - d)), '分母不能相減。先換成相同的分母，再減分子。', 0))
    : E('add_tops_bottoms', '分子分母各自相加', fr(a + c, b + d), '分母不能相加。先換成相同的分母，再加分子。', 0),
  E('tops_not_converted', '分子沒有跟著換', fr(sub ? Math.abs(a - c) : a + c, L), '通分時，分子也要乘相同的倍數，然後才加減。', 1),
  E('one_converted', '只換了一個分數的分子', fr(sub ? Math.abs(x - c) : x + c, L), '兩個分數的分子都要換成新的。', 2),
  !sub && E('denominator_added', '通分後分母又相加', fr(n, 2 * L), '通分後分母不變，只加分子。', 3),
  E('wrong_operation', '加減用反', fr(sub ? x + y : Math.abs(x - y), L), '再讀一次題目。確認是要合起來，還是要算剩下或相差。', 3)])
}
// Ordered pair of fractions with the larger one first.
const bigFirst = p => p.a * p.d > p.c * p.b ? [p.a, p.b, p.c, p.d] : [p.c, p.d, p.a, p.b]

T('s1.d1', 1, 1, false, rng => {
  const b = rng.int(2, 6), a = rng.pick(cop(b)), L = b * rng.int(2, 4)
  return { params: { a, b, L }, ...conv(`把 ${a}/${b} 換成分母是 ${L} 的分數。新的分子是多少？`, a, b, L) }
})
T('s1.d2.a', 1, 2, false, rng => {
  const [b, d] = rng.pick(PAIRS2)
  return { params: { b, d }, ...lcd(`要把 1/${b} 和 1/${d} 通分。最小的公分母是多少？`, b, d) }
})
T('s1.d2.b', 1, 2, true, rng => {
  const p = pair(rng)
  return { params: p, ...cmp(`小安走了 ${p.a}/${p.b} 公里，小美走了 ${p.c}/${p.d} 公里。通分後比較，誰走得比較遠？`, p.a, p.b, p.c, p.d, '小安', '小美', '一樣遠') }
})
T('s1.d3.a', 1, 3, false, rng => {
  const p = pair(rng), L = lcm(p.b, p.d), k = L / p.d
  const it = item(`把 ${p.a}/${p.b} 和 ${p.c}/${p.d} 通分，用最小的公分母。${p.c}/${p.d} 的新分子是多少？寫整數。`, [
    S('找最小的公分母', `${p.b} 和 ${p.d} 的最小公倍數是 ${L}。`, I(L), '列出比較大的分母的倍數，找第一個能被另一個分母整除的數。', `${p.b} 和 ${p.d} 的最小公分母是多少？`),
    S(`算 ${p.d} 放大幾倍`, `${L} ÷ ${p.d} = ${k}。`, I(k), '用公分母除以這個分數自己的分母。', `分母從 ${p.d} 變成 ${L}，是乘以多少？`),
    S('分子乘相同的倍數', `${p.c} × ${k} = ${p.c * k}。所以 ${p.c}/${p.d} = ${p.c * k}/${L}。`, I(p.c * k), '分子要乘上一步算出的倍數。')],
  R(1, '為什麼倍數要用「公分母 ÷ 自己的分母」來算？', ['兩個分母不同，放大到公分母的倍數也不同', '兩個分數要乘相同的倍數，分量才公平', '倍數要用另一個分數的分母來算才對'], '兩個分母不同，要放大到同一個公分母，各自需要的倍數就不同。'),
  ['先找兩個分母的最小公倍數。', '用公分母除以題目問的那個分數的分母，得到倍數。', '分子乘這個倍數。'],
  [E('cross_product', '用了兩分母相乘當公分母', p.c * p.b, '題目要用最小的公分母。兩個分母相乘不是最小的。', 0),
    E('other_factor', '乘到另一個分數的倍數', p.c * L / p.b, '倍數要用公分母除以這個分數自己的分母。', 1),
    E('top_unchanged', '分子沒有跟著換', p.c, '分母變了，分子也要乘相同的倍數。', 2)])
  return { params: p, ...it }
})
T('s1.d3.b', 1, 3, true, rng => {
  const b = rng.int(2, 6), a = rng.pick(cop(b)), k = rng.int(2, 5), L = b * k, x = a * k
  const it = item(`量杯甲把 1 公升分成 ${L} 小格，果汁裝到第 ${x} 格。把同樣多的果汁倒進量杯乙，量杯乙把 1 公升分成 ${b} 大格。果汁會到第幾格？寫整數。`, [
    S('算 1 大格等於幾小格', `${L} ÷ ${b} = ${k}。1 大格等於 ${k} 小格。`, I(k), '用小格的總數除以大格的總數。', '量杯乙的 1 大格，等於量杯甲的幾小格？'),
    S('把小格數換成大格數', `${x} ÷ ${k} = ${a}。所以 ${x}/${L} = ${a}/${b}。`, I(a), '格子變大，格數會變少。用除的。')],
  R(1, '為什麼這裡用除法，不用乘法？', ['格子變大，同樣多的果汁占的格數變少', '大格的總數比較少，所以用小的數去除', '量杯換了以後，果汁的分量也會跟著變少'], '分母從大變小，表示每一格變大。同樣的分量，需要的格數變少，所以分子和分母同除一個數。'),
  ['兩個量杯裝的果汁一樣多，只是格子大小不同。', '先算一大格等於幾小格，再把小格數除以這個數。'],
  [E('multiplied', '乘反了', x * k, '格子變大，格數要變少。這裡要用除的。', 1),
    E('top_unchanged', '格數沒有換', x, '兩個量杯的格子大小不同，格數不會一樣。', 1),
    E('gave_factor', '只寫了倍數', k, '這是一大格等於幾小格。還要把小格數除以它。', 1),
    E('gave_big_total', '寫成大格的總數', b, '這是量杯乙的總格數。題目問果汁到第幾格。', 1)])
  return { params: { a, b, k }, ...it }
})

T('s2.d1', 2, 1, false, rng => {
  const b = rng.int(2, 6), k = rng.int(2, 4), a = rng.pick(cop(b))
  return { params: { a, b, k }, ...calc(`小安早上喝了 ${a}/${b} 公升的水，下午喝了 1/${b * k} 公升。一共喝了幾公升？`, a, b, 1, b * k, false, '公升') }
})
T('s2.d2.a', 2, 2, false, rng => {
  const p = pair(rng)
  return { params: p, ...calc(`做蛋糕用了 ${p.a}/${p.b} 公斤的麵粉，做餅乾用了 ${p.c}/${p.d} 公斤。一共用了幾公斤？答案比 1 大時，寫假分數或帶分數都可以。`, p.a, p.b, p.c, p.d, false, '公斤') }
})
T('s2.d2.c', 2, 2, false, rng => {
  const p = pair(rng), [a, b, c, d] = bigFirst(p)
  return { params: p, ...calc(`一瓶牛奶有 ${a}/${b} 公升。喝掉 ${c}/${d} 公升後，剩下幾公升？`, a, b, c, d, true, '公升', WHY_KEEP) }
})
T('s2.d2.b', 2, 2, true, rng => {
  const p = pair(rng), [a, b, c, d] = bigFirst(p)
  return { params: p, ...calc(`同一本書，小安讀了全書的 ${p.a}/${p.b}，小美讀了全書的 ${p.c}/${p.d}。兩人讀的量相差全書的幾分之幾？`, a, b, c, d, true, '',
    R(3, '為什麼用「比較大的分數減比較小的分數」？', ['相差是多的那邊多出來的部分', '題目先寫的分數要當被減數', '分母大的分數比較大，所以放前面'], '相差是多的那一邊多出來的量。所以通分後，用分子大的減分子小的。')) }
})
T('s2.d3.a', 2, 3, false, rng => {
  const [b, d] = rng.pick(PAIRS), a = rng.pick(cop(b, true)), c = rng.pick(cop(d, true))
  const L = lcm(b, d), x = a * L / b, y = c * L / d, used = fr(x + y, L), left = fr(L - x - y, L)
  const it = item(`一桶油漆，上午用掉 ${a}/${b} 桶，下午用掉 ${c}/${d} 桶。還剩下幾桶？寫成最簡分數，不用寫單位。`, [
    S('找最小的公分母', `${b} 和 ${d} 的最小公倍數是 ${L}。`, I(L), '找兩個分母都能整除的最小的數。', `${b} 和 ${d} 的最小公分母是多少？`),
    S('算兩次一共用掉幾桶', `${x}/${L} + ${y}/${L} = ${x + y}/${L}。`, F(used, '桶'), '通分後分子相加，分母不變。', '兩次一共用掉幾桶？寫成分數。'),
    S('用 1 桶減掉用掉的量', `1 = ${L}/${L}。${L}/${L} − ${x + y}/${L} = ${L - x - y}/${L}` + (gcd(L - x - y, L) > 1 ? `，約分後是 ${left}。` : '。不能再約分。'), F(left, '桶', 'reduced'), '把 1 寫成分子和分母相同的分數，再減。')],
  R(2, '為什麼把 1 寫成分子和分母相同的分數？', ['整桶是全部的份，換成同分母才能減', '1 和分數不同類，要先約分才能一起算', '用掉的量比 1 大，所以要把 1 換掉'], '1 桶是全部。分成幾份就有幾份，所以 1 可以寫成分子和分母相同的分數，再和用掉的量相減。'),
  ['題目問的是剩下的，不是用掉的。', '先通分，算出兩次一共用掉多少。', '把 1 桶寫成相同分母的分數，減掉用掉的量。'],
  [E('gave_used', '寫成用掉的量', used, '這是用掉的量。題目問剩下的，還要用整桶去減。', 2),
    E('one_only', '只減了上午的', fr(b - a, b), '下午用掉的也要減。先把兩次用掉的量加起來。', 1),
    E('add_tops_bottoms', '分子分母各自相加', fr(b + d - a - c, b + d), '分母不能相加。先換成相同的分母，再加分子。', 1)])
  return { params: { a, b, c, d }, ...it }
})
T('s2.d3.b', 2, 3, true, rng => {
  const p = pair(rng), [a, b, c, d] = bigFirst(p)
  return { params: p, ...calc(`水桶裡原本有 ${c}/${d} 公升的水。再倒進一些水後，變成 ${a}/${b} 公升。倒進去的水是幾公升？`, a, b, c, d, true, '公升',
    R(3, '題目說「倒進」，為什麼用減法？', ['後來的量減原本的量，就是多出來的量', '倒進去以後水的分母變小了，所以用減的', '兩個分數的分母不同時，都要用減法算'], '原本的量加上倒進的量等於後來的量。所以倒進的量是後來的量減原本的量。')) }
})

const o1 = ['4/6', '2/6', '3/4', '4/9']
B('s1.b1', 1, 1, false, item('哪一個分數和 2/3 一樣大？', [
  S('2/3 的分母乘 2，新分母是多少', '3 × 2 = 6。', I(6), undefined, '2/3 的分母乘以 2，新的分母是多少？'),
  S('選出分子也乘 2 的分數', '分子 2 × 2 = 4。所以 2/3 和這個分數一樣大。', C(o1, 0))],
R(1, '為什麼分子分母同乘 2，分數大小不變？', ['每一份對半切，份數變兩倍，總量一樣', '分子和分母加上相同的數，大小不會變', '分子分母都變大，但分數只變大一點點'], '每一份都切成兩小份。份變小一半，份數變兩倍，總量沒有變。'),
['一樣大的分數，分子和分母是同乘一個數得到的。', '試試看把分子和分母都乘二。'],
[E('top_unchanged', '只換分母', 1, '這個分數只有分母變了。分子也要乘相同的數。', 1),
  E('add_same', '分子分母加同一個數', 2, '分子分母同「加」一個數，分量會改變。要用乘的。', 1),
  E('different_factor', '分子分母乘的數不同', 3, '分子乘二、分母乘三，倍數不同，分量會改變。', 1)]))
const o2 = ['12', '24', '10', '18', '36']
B('s1.b2', 1, 2, false, item('哪些數可以當 1/4 和 1/6 的公分母？選出全部。', [
  S('找 4 和 6 的最小公倍數', '4 的倍數：4、8、12。6 的倍數：6、12。第一個相同的是 12。', I(12), undefined, '4 和 6 的最小公倍數是多少？'),
  S('選出能同時被 4 和 6 整除的數', '12、24、36 都能被 4 和 6 整除。10 和 18 不能被 4 整除。', M(o2, [0, 1, 4]))],
R(1, '為什麼 18 不能當公分母？', ['18 ÷ 4 有餘數，1/4 換不成整數份', '18 比最小的公倍數 12 還要大，所以不能用', '18 只是 6 的倍數裡面的第 3 個'], '公分母要能被每一個分母整除。18 ÷ 4 有餘數，所以不行。'),
['公分母要能被兩個分母整除。', '一個一個檢查：能不能被四整除，能不能被六整除。'],
[E('six_only', '只檢查了其中一個分母', [0, 1, 3], '有一個數只能被六整除，不能被四整除。兩個分母都要檢查。', 1),
  E('not_by_four', '選到不能被四整除的數', [0, 1, 2], '有一個數不能被四整除。每個數都用除法檢查。', 1)]))
const o3 = ['3/4', '1/2', '5/12', '2/3']
B('s1.b3', 1, 2, true, item('把 3/4、1/2、5/12、2/3 從小排到大。', [
  S('找 4、2、12、3 的最小公倍數', '12 能被 4、2、12、3 整除。公分母是 12。', I(12), undefined, '4、2、12、3 的最小公倍數是多少？'),
  S('通分後照分子從小排到大', '3/4 = 9/12，1/2 = 6/12，2/3 = 8/12。分子 5、6、8、9 從小到大。', O(o3, [2, 1, 3, 0]))],
R(1, '為什麼不能直接照分母大小排？', ['分母只說每一份多大，沒說拿了幾份', '分母大的分數，每一份也比較大', '分母相同的分數才能照分母排'], '分數的大小要同時看每份多大和拿幾份。通分後每份一樣大，才能只比分子。'),
['先把四個分數換成相同的分母。', '分母相同後，分子小的排前面。'],
[E('by_denominator', '照分母大小排', [1, 3, 0, 2], '不能只看分母。通分後比分子。', 1),
  E('reversed', '排成從大到小', [0, 3, 1, 2], '題目要從小排到大。分子小的排前面。', 1)]))
const o4 = ['分母乘了 3，分子沒有乘 3', '分母應該用 8，不是 12', '分子應該加 8', '通分後分數本來就會變小']
B('s1.b4', 1, 3, false, item('小美把 3/4 通分成分母 12，寫成 3/12。她錯在哪裡？', [
  S('分母 4 變成 12，是乘以多少', '4 × 3 = 12。', I(3), undefined, '分母從 4 變成 12，是乘以多少？'),
  S('檢查分子有沒有乘相同的數', '正確是 3 × 3 = 9，也就是 9/12。小美的分子還是 3。', C(o4, 0))],
R(1, '3/12 和 3/4 比起來怎麼樣？', ['3/12 比較小：每份變小，份數沒變多', '一樣大：分子都是 3，拿的份數相同', '3/12 比較大：分母 12 比分母 4 大很多'], '每一份從 1/4 變成 1/12，變小了。份數還是 3，所以分量變小。'),
['先看分母是怎麼從四變成十二的。', '再看分子有沒有做一樣的事。'],
[E('blame_denominator', '以為分母選錯', 1, '十二是四的倍數，可以當新分母。問題不在分母。', 0),
  E('add_instead', '以為要用加的', 2, '分母是乘出來的，分子也要用乘的。', 1),
  E('shrink_ok', '以為通分會變小', 3, '通分只是切得更細，分量不會改變。', 1)]))
const o5 = ['比 1/2 大，比 1 小', '比 1/3 小', '剛好是 1', '比 1 大']
B('s2.b1', 2, 1, false, item('不用計算。1/2 + 1/3 的答案在哪個範圍？', [
  S('1/2 再加上一個分數，會變大還是變小', '加上比 0 大的數，一定變大。', C(['變大', '變小', '不變'], 0), undefined, '1/2 再加上一個分數，結果會變大還是變小？'),
  S('和 1/2 + 1/2 = 1 比較', '1/3 比 1/2 小，所以 1/2 + 1/3 不到 1。答案在 1/2 和 1 之間。', C(o5, 0))],
R(1, '為什麼可以知道答案不到 1？', ['兩個 1/2 才是 1，1/3 比 1/2 小', '分母不同的分數相加，答案都不到 1', '1/2 和 1/3 的分子都是 1，和也不到 1'], '1/2 + 1/2 = 1。把其中一個 1/2 換成比較小的 1/3，和就比 1 小。'),
['兩個量合起來，會比其中任何一個都大。', '想一想：兩個二分之一合起來是多少？'],
[E('got_smaller', '以為相加會變小', 1, '兩個量合起來，會比其中任何一個都大。', 0),
  E('exactly_one', '以為剛好是一', 2, '兩個二分之一才剛好是一。三分之一比二分之一小。', 1),
  E('over_one', '以為超過一', 3, '兩個二分之一才剛好是一。三分之一比二分之一小。', 1)]))
const o6 = ['分子加分子，分母加分母', '通分時分子忘了乘', '把加法做成減法', '約分約錯了']
B('s2.b2', 2, 2, false, item('小明這樣算：1/3 + 1/6 = 2/9。他用了哪一個錯的做法？', [
  S('找最小的公分母', '3 和 6 的最小公倍數是 6。', I(6), undefined, '3 和 6 的最小公分母是多少？'),
  S('看小明的 2 和 9 是怎麼來的', '1 + 1 = 2，3 + 6 = 9。他把分子、分母各自相加。正確是 2/6 + 1/6 = 3/6 = 1/2。', C(o6, 0))],
R(1, '怎麼不重算就看出 2/9 不合理？', ['2/9 比 1/3 小，加了以後不會變少', '9 不是 3 和 6 的公倍數，不能當分母', '答案的分子 2 比題目的分母還小'], '1/3 = 3/9。答案 2/9 比 3/9 小。加了東西卻變少，所以一定錯。'),
['看小明答案裡的分母是怎麼算出來的。', '把題目裡的兩個分母加加看。'],
[E('forgot_top', '以為只是分子忘了乘', 1, '如果只是分子忘了乘，分母會是公分母。看看他的分母是怎麼來的。', 0),
  E('minus', '以為做成減法', 2, '用減法的話，分子會是零。看看他的分子和分母是怎麼來的。', 1),
  E('reduce', '以為約分錯', 3, '他還沒有做到約分。問題出在更前面。', 1)]))
const o7 = ['繩子長 5/6 公尺，用掉 1/4 公尺，剩多少', '小安喝 1/2 公升，小美喝 1/3 公升，小安多喝多少', '上午走 1/2 公里，下午走 1/3 公里，一共走多少', '披薩吃掉 3/8 個，又吃掉 2/8 個，一共吃掉多少']
B('s2.b3', 2, 2, true, item('哪些問題要用「通分後相減」來算？選出全部。', [
  S('數一數有幾題在問「剩下」或「多多少」', '繩子那題問剩多少，喝水那題問多喝多少。共 2 題。', I(2), undefined, '有幾題在問「剩下」或「多多少」？'),
  S('選出這些題目', '問剩下和相差用減法，而且這兩題的分母都不同，要先通分。', M(o7, [0, 1]))],
R(1, '「一共走多少」為什麼不選？', ['「一共」是合起來，要用加法', '走路的距離不能用分數相減', '1/2 和 1/3 分母不同，不能相減'], '「一共」是把兩個量合起來，要用加法，不是減法。'),
['先看每一題最後問的是什麼。', '「剩下」和「多多少」用減法。「一共」用加法。'],
[E('picked_total', '選到一共的題目', [0, 2], '「一共」是合起來，用加法。', 0),
  E('picked_total', '選到一共的題目', [1, 2], '「一共」是合起來，用加法。', 0),
  E('same_denominator', '選到分母相同的加法', [0, 3], '披薩那題是加法，而且分母已經相同。', 1)]))
const o8 = ['約分，或確認不能再約分', '分子相減：9 − 2 = 7', '找公分母 12', '把兩個分數換成 9/12 和 2/12']
B('s2.b4', 2, 3, false, item('要算 3/4 − 1/6。把四個步驟排成正確的順序。', [
  S('決定第一步要先找什麼', '分母不同不能直接減，所以先找公分母。', C(['公分母', '分子的差', '最簡分數'], 0), undefined, '分母不同的分數相減，第一步要先找什麼？'),
  S('排出全部順序', '找公分母，通分，分子相減，最後檢查約分。答案是 7/12。', O(o8, [2, 3, 1, 0]))],
R(0, '為什麼不能一開始就分子相減？', ['每一份大小不同，份數不能直接減', '分子 3 和 1 相差太少，減了不準', '減法要先減分母，再減分子才對'], '3/4 的一份和 1/6 的一份不一樣大。要先通分，讓每一份一樣大，才能減分子。'),
['分母不同時，第一步一定是找公分母。', '約分是最後一步。'],
[E('subtract_first', '先減分子', [1, 2, 3, 0], '分母還不同時，不能先減分子。', 0),
  E('convert_first', '先通分才找公分母', [3, 2, 1, 0], '要先知道公分母是多少，才能通分。', 0)]))

X(1, rng => {
  const p = pair(rng), L = lcm(p.b, p.d)
  return { alt: { 2: WHY_FACTOR }, params: p, context: `小安和小美各有一條一樣長的緞帶。小安用掉 ${p.a}/${p.b} 條，小美用掉 ${p.c}/${p.d} 條。一步一步比出誰用得多。`, items: [
    [1, lcd(`第 1 步。分母 ${p.b} 和 ${p.d} 的最小公分母是多少？`, p.b, p.d)],
    [1, conv(`第 2 步。把小安的 ${p.a}/${p.b} 換成分母 ${L}。新的分子是多少？`, p.a, p.b, L)],
    [1, conv(`第 3 步。把小美的 ${p.c}/${p.d} 換成分母 ${L}。新的分子是多少？`, p.c, p.d, L)],
    [1, cmp(`第 4 步。小安用掉 ${p.a}/${p.b} 條，小美用掉 ${p.c}/${p.d} 條。誰用得比較多？`, p.a, p.b, p.c, p.d, '小安', '小美', '一樣多')]] }
})
X(2, rng => {
  const p = pair(rng), L = lcm(p.b, p.d), x = p.a * L / p.b, v = rng.int(0, 2), y = 2 * x + [0, 1, -1][v]
  const opts = ['一樣大', `${y}/${2 * L} 比較大`, `${x}/${L} 比較大`]
  const last = item(`第 4 步。小美在分成 ${2 * L} 格的色紙上塗了 ${y} 格。${x}/${L} 張和 ${y}/${2 * L} 張，哪一個分量比較大？`, [
    S(`把 ${x}/${L} 換成分母 ${2 * L}，寫出新的分子`, `${x} × 2 = ${2 * x}。所以 ${x}/${L} = ${2 * x}/${2 * L}。`, I(2 * x), '分母乘二，分子也乘二。', `${x}/${L} 換成分母 ${2 * L}，分子是多少？`),
    S('分母相同，比分子', `${2 * x}/${2 * L} 和 ${y}/${2 * L}：` + ['分子相同，分量相同。', `${y} 比 ${2 * x} 大，所以 ${y}/${2 * L} 比較大。`, `${2 * x} 比 ${y} 大，所以 ${x}/${L} 比較大。`][v], C(opts, v))],
  R(0, '比較之前，為什麼要換成相同的格數？', ['每一格一樣大，才能只比格數', '格數多的分數，每一格也比較大', '切細以後，原來的分量會變少'], '格子大小不同時，格數不能直接比。換成相同的格數後，每一格一樣大，塗的格數多就是分量多。'),
  ['先把兩個分數換成相同的分母。', '分母相同時，比分子。'],
  [0, 1, 2].filter(i => i !== v).map(i => E(i ? 'compare_raw' : 'thought_equal', i ? '沒有通分就比' : '以為分量相同', i, i ? '數字大不代表分量多。換成相同的分母，再比分子。' : '換成相同的分母後，兩個分子不同。', 1)))
  return { alt: { 0: WHY_BIGGER, 2: WHY_FACTOR }, params: { ...p, v }, context: `美勞課要把一張色紙的 ${p.a}/${p.b} 塗成紅色，${p.c}/${p.d} 塗成藍色。先在色紙上畫出一樣大的格子。`, items: [
    [1, lcd(`第 1 步。要讓 1/${p.b} 和 1/${p.d} 都是整數格，色紙最少要平分成幾格？`, p.b, p.d)],
    [1, conv(`第 2 步。色紙平分成 ${L} 格。紅色的 ${p.a}/${p.b} 張要塗幾格？`, p.a, p.b, L)],
    [1, conv(`第 3 步。把每一格再對半切，色紙變成 ${2 * L} 格。紅色的 ${p.a}/${p.b} 張現在占幾格？`, p.a, p.b, 2 * L)],
    [1, last]] }
})
X(3, rng => {
  const [b, d] = rng.pick(PAIRS), a = rng.pick(cop(b, true)), c = rng.pick(cop(d, true)), L = lcm(b, d)
  const n = a * L / b + c * L / d, g = gcd(n, L), sn = n / g, sL = L / g
  const rest = item(`第 4 步。把上一步的 ${fr(n, L)} 公升果汁全部倒進 1 公升的空瓶。瓶子還能再裝幾公升？寫成最簡分數，不用寫單位。`, [
    S('把 1 公升寫成分母相同的分數，寫出分子', `1 = ${sL}/${sL}。`, I(sL), '分成幾份，全部就是幾份。', `1 公升寫成分母是 ${sL} 的分數，分子是多少？`),
    S('分子相減', `${sL}/${sL} − ${sn}/${sL} = ${sL - sn}/${sL}` + (gcd(sL - sn, sL) > 1 ? `，約分後是 ${fr(sL - sn, sL)}。` : '。'), F(fr(sL - sn, sL), '公升', 'reduced'), '分母不變，用全部的份數減掉已經裝的份數。')],
  R(0, '為什麼 1 公升可以寫成分子和分母相同的分數？', ['整瓶是全部的份，有幾份就拿幾份', '1 公升和分數的單位不同，要先換', '這樣分子變大，才夠減掉果汁的量'], '把 1 公升平分成幾份，全部拿走就是 1 公升。所以分子和分母相同。'),
  ['瓶子裝滿是 1 公升。', '把 1 寫成和果汁相同分母的分數，再減。'],
  [E('gave_filled', '寫成已經裝的量', fr(sn, sL), '這是已經裝進去的量。題目問還能再裝多少。', 1),
    E('top_minus_one', '只把分子減一', fr(sn - 1, sL), '1 公升不是 1 份。要先把 1 寫成分子和分母相同的分數。', 0),
    E('added', '用成加法', fr(sn + sL, sL), '還能裝多少，是用滿瓶的量減掉已經裝的量。', 1)])
  return { params: { a, b, c, d }, alt: { 0: WHY_BIGGER, 1: WHY_FACTOR, 2: WHY_KEEP }, context: `小安要調綜合果汁：${a}/${b} 公升的柳橙汁，加上 ${c}/${d} 公升的蘋果汁。`, items: [
    [1, lcd(`第 1 步。分母 ${b} 和 ${d} 的最小公分母是多少？`, b, d)],
    [1, conv(`第 2 步。把柳橙汁的 ${a}/${b} 換成分母 ${L}。新的分子是多少？`, a, b, L)],
    [2, calc(`第 3 步。${a}/${b} 公升加上 ${c}/${d} 公升，一共是幾公升？`, a, b, c, d, false, '公升')],
    [2, rest]] }
})
export const unit = U
// these questions accept a whole number, a decimal or a mixed number: show the extra cell
withMixed(unit,['math5.s2.d2.a'])
