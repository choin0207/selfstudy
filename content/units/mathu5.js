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
init('mathu5', 5, '折線圖', '讀懂折線圖，並把紀錄一步一步畫成正確的折線圖。', ['讀折線圖，判斷什麼時候用', '製作折線圖'], ['D-5-1'], [
  { up: '要比較好幾段的變化，或估計沒有記錄的時間。', down: '先做只讀一個點的題目。' },
  { up: '要自己決定縱軸的一格，或從變化的紀錄算出每個點的高度。', down: '先做只畫一個點的題目。' }])

const sample = { type: 'line_chart', data: [[1, 10], [2, 20], [3, 15], [4, 30], [5, 25]], xlabel: '月份', ylabel: '賣出的書（本）', alt: '折線圖。橫軸是月份，從 1 月到 5 月。縱軸是賣出的書，單位是本。五個點用線連起來，有高有低。' }
K('折線圖：看數量怎麼變', ['折線圖用點表示每個時間的數量，再用線把點連起來。', '橫軸通常是時間，縱軸是數量。', '看線的高低起伏，就能看出數量怎麼隨著時間改變。'],
  ['下面哪一件事，從折線圖最容易看出來？', '折線圖把每個時間的數量連起來，最容易看出數量隨時間的變化。',
    '數量隨著時間怎麼變化', ['每一類佔全部的幾分之幾', '折線圖沒有畫出「全部」，看不出佔多少。'], ['兩個班級今天誰的人數多', '這是比較不同的對象，沒有時間的先後。'], ['這份資料是誰記錄的', '圖上只畫數量，不會畫出記錄的人。']],
  { figure: sample })
K('讀點的做法', ['先看縱軸一格代表多少。', '在橫軸找到要看的時間，往上找到點，再往左對到縱軸，讀出數量。', '兩個點的數量相減，就是這段時間的變化。'],
  ['同一張圖裡，2 月的點對到 20，3 月的點對到 15。2 月到 3 月怎麼變？', '20 − 15 = 5。3 月比 2 月少，所以是減少 5 本。',
    '減少 5 本', ['增加 5 本', '3 月的 15 比 2 月的 20 少，是減少。'], ['減少 15 本', '15 是 3 月的數量，不是減少的數量。'], ['增加 35 本', '變化是兩個數量相減，不是相加。']],
  { figure: sample, steps: ['圖中縱軸一格代表 5 本。', '4 月的點對到 30，所以 4 月賣出 30 本。', '3 月是 15 本。3 月到 4 月增加 30 − 15 = 15 本。'] })
K('線的方向和斜度', ['線由左往右往上：數量增加。往下：數量減少。水平：沒有改變。', '同一張圖裡，線越陡，表示這段時間變化越大。', '比較斜度時，橫軸每一格的時間要一樣長。'],
  ['同一張圖裡，甲段和乙段都往右上，甲段比乙段陡。這表示什麼？', '兩段的時間一樣長。線越陡，數量改變得越多。',
    '甲段增加得比較多', ['甲段的數量一定比較高', '陡不陡看的是變化，不是高度。很低的地方也可以很陡。'], ['乙段的數量在減少', '乙段也是往右上，數量在增加，只是增加得少。'], ['甲段經過的時間比較長', '橫軸每一格的時間一樣長，兩段的時間相同。']])
K('怎麼畫折線圖', ['把紀錄表畫成折線圖，照下面的順序做。', '縱軸一格代表多少，要讓最大的數畫得進去，點也盡量落在格線上。', '橫軸每一格代表的時間要一樣長。'],
  ['紀錄裡最大的數是 60。縱軸從 0 開始，只能畫 6 格。一格代表多少，最大的數才會剛好畫在最上面？', '60 ÷ 6 = 10。一格代表 10，第 6 格剛好是 60。',
    '10', ['5', '6 格只能畫到 30，60 畫不進去。'], ['1', '6 格只能畫到 6，60 畫不進去。'], ['100', '畫得進去，但 60 還不到第 1 格，所有的點都擠在最下面。']],
  { steps: ['寫標題。畫橫軸和縱軸，寫上名稱和單位。', '決定縱軸一格代表多少，標上數字。在橫軸標上時間。', '照紀錄畫點，再照時間順序用直線連起來。'] })
K('常見的錯，什麼時候用', ['常見的錯：縱軸的格子有大有小；時間隔得不一樣久，卻畫得一樣寬；沒有照時間順序連線。', '同一件事隨著時間變化，用折線圖。', '比較不同種類的數量，用長條圖。'],
  ['哪一份資料最適合畫成折線圖？', '小樹的高度是同一件事隨著時間變化，有先後順序，適合用折線圖。',
    '一棵小樹每個月的高度', ['五種水果今天各賣出幾公斤', '這是比較不同的種類，沒有時間的先後，用長條圖。'], ['班上每個人的生日月份', '這是每個人各自的資料，不是同一件事隨時間變化。'], ['四個城市今年的人口', '這是比較不同的城市，沒有時間的先後，用長條圖。']])

// Put a space between a Chinese character and a number that follows it, in every text of a generated item.
const spaced = v => typeof v === 'string' ? v.replace(/([\u4e00-\u9fff])(\d)/g, '$1 $2') : Array.isArray(v) ? v.map(spaced) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, spaced(x)])) : v
const TT = (id, skill, d, transfer, gen) => T(id, skill, d, transfer, rng => spaced(gen(rng)))
const XX = (k, gen) => X(k, rng => spaced(gen(rng)))
// Six-point profiles in units 1..6: one highest point, one lowest, one largest rise, one largest fall,
// one largest change, at most one flat segment and at least one odd value.
const PROFILES = (() => {
  const out = []
  for (let n = 0; n < 46656; n++) {
    const p = [], d = []
    for (let i = 0, m = n; i < 6; i++, m = Math.floor(m / 6)) p.push(m % 6 + 1)
    for (let i = 0; i < 5; i++) d.push(p[i + 1] - p[i])
    const hi = Math.max(...p), lo = Math.min(...p), up = Math.max(...d), down = Math.min(...d), big = Math.max(...d.map(Math.abs)), once = (a, v) => a.filter(x => x === v).length === 1
    if (hi >= 4 && once(p, hi) && once(p, lo) && up > 0 && down < 0 && once(d, up) && once(d, down) && once(d.map(Math.abs), big) && d.filter(x => x === 0).length <= 1 && p.some(v => v % 2)) out.push(p)
  }
  return out
})()
// Contexts: what is recorded, axis names with units, unit sizes, first x values, how an x value is written.
const CTX = [
  { what: '一家冰店每個月賣出的冰', xl: '月份', yl: '賣出的冰（碗）', unit: '碗', us: [50, 100], x0s: [1, 4, 6, 7], xt: x => `${x} 月`, xq: '月份的數字' },
  { what: '圖書館每個整點時館內的人數', xl: '時刻（時）', yl: '人數（人）', unit: '人', us: [5, 10], x0s: [8, 9, 10, 12], xt: x => `${x} 時`, xq: '時刻的數字' },
  { what: '小安每天跳繩的次數', xl: '第幾天', yl: '跳繩（下）', unit: '下', us: [10, 50], x0s: [1], xt: x => `第 ${x} 天`, xq: '第幾天的數字' },
  { what: '班上每週回收的寶特瓶', xl: '第幾週', yl: '寶特瓶（個）', unit: '個', us: [5, 10], x0s: [1], xt: x => `第 ${x} 週`, xq: '第幾週的數字' }]
function pickData(rng) {
  const c = rng.int(0, 3), ctx = CTX[c], u = rng.pick(ctx.us), x0 = rng.pick(ctx.x0s), p = rng.pick(PROFILES)
  const xs = p.map((_, i) => x0 + i), v = p.map(k => k * u), d = v.slice(1).map((y, i) => y - v[i])
  return { c, ctx, u, x0, p, xs, v, d, params: { c, u, x0, p } }
}
const chart = (ctx, xs, v) => ({ type: 'line_chart', data: xs.map((x, i) => [x, v[i]]), xlabel: ctx.xl, ylabel: ctx.yl, alt: `折線圖。橫軸是${ctx.xl}，縱軸是${ctx.yl}。` })
const record = (ctx, xs, v) => xs.map((x, i) => `${ctx.xt(x)} ${v[i]} ${ctx.unit}`).join('、')
const at = (a, v) => a.indexOf(v)

TT('s1.d1', 1, 1, false, rng => {
  const D = pickData(rng), { ctx, u, xs, v } = D, i = rng.int(0, 5)
  return { params: { ...D.params, i }, ...item(`這張折線圖是${ctx.what}。${ctx.xt(xs[i])}的數量是多少？寫整數，不用寫單位。`, [
    S('看縱軸一格代表多少', `縱軸上相鄰的兩個數字相差 ${u}，一格代表 ${u} ${ctx.unit}。`, I(u), '看縱軸上相鄰的兩個數字，算它們相差多少。', '縱軸一格代表多少？'),
    S('找到點，往左對到縱軸', `${ctx.xt(xs[i])}的點對到 ${v[i]}。`, I(v[i], ctx.unit), '在橫軸找到這個時間，往上找到點，再往左看縱軸的數字。')],
  R(1, '讀一個點的數量，要看哪一個軸？', ['縱軸，它表示數量', '橫軸，它表示時間', '兩個軸的數字相加'], '橫軸告訴我們是哪一個時間，縱軸告訴我們數量是多少。點的高度要對到縱軸去讀。'),
  ['先在橫軸找到題目問的時間。', '從那裡往上找到點，再往左對到縱軸。'],
  [i < 5 && E('next_point', '讀成後一個點', v[i + 1], '這是旁邊另一個時間的點。再對一次橫軸的位置。', 1),
    i > 0 && E('previous_point', '讀成前一個點', v[i - 1], '這是旁邊另一個時間的點。再對一次橫軸的位置。', 1),
    E('one_grid_up', '多看了一格', v[i] + u, '點的高度再往左對一次，看它對到哪一條格線。', 1),
    E('x_value', '寫成橫軸的數字', xs[i], '這是橫軸的數字。數量要看縱軸。', 1)], chart(ctx, xs, v)) }
})
TT('s1.d2.a', 1, 2, false, rng => {
  const D = pickData(rng), { ctx, xs, v } = D, i = rng.int(0, 3), j = rng.pick([i + 1, i + 2].filter(k => v[k] !== v[i]))
  const diff = Math.abs(v[j] - v[i]), more = v[j] > v[i]
  return { params: { ...D.params, i, j }, ...item(`這張折線圖是${ctx.what}。${ctx.xt(xs[i])}和${ctx.xt(xs[j])}的數量相差多少？寫整數，不用寫單位。`, [
    S(`讀出${ctx.xt(xs[i])}的數量`, `${ctx.xt(xs[i])}的點對到 ${v[i]}。`, I(v[i]), '在橫軸找到這個時間，往上找到點，再往左看縱軸。', `${ctx.xt(xs[i])}的數量是多少？`),
    S(`讀出${ctx.xt(xs[j])}的數量`, `${ctx.xt(xs[j])}的點對到 ${v[j]}。`, I(v[j]), '在橫軸找到這個時間，往上找到點，再往左看縱軸。', `${ctx.xt(xs[j])}的數量是多少？`),
    S('大的減小的', `${Math.max(v[i], v[j])} − ${Math.min(v[i], v[j])} = ${diff}。${ctx.xt(xs[j])}比${ctx.xt(xs[i])}${more ? '多' : '少'} ${diff} ${ctx.unit}。`, I(diff, ctx.unit), '用比較大的數量減去比較小的數量。')],
  R(2, '「相差多少」為什麼用減法？', ['要知道一個比另一個多出多少', '兩個時間要合起來算', '後面的時間要除以前面的時間'], '相差是兩個數量之間的距離，也就是多的比少的多出多少，所以用減法。'),
  ['先分別讀出兩個時間的數量。', '再用大的減去小的。'],
  [E('sum', '兩個數量相加', v[i] + v[j], '相差是多出多少，不是合起來多少。', 2),
    E('second', '只寫了一個數量', v[j], '這是其中一個時間的數量。還要和另一個相減。', 2),
    E('first', '只寫了一個數量', v[i], '這是其中一個時間的數量。還要和另一個相減。', 2),
    E('x_gap', '算成時間相差多少', xs[j] - xs[i], '這是橫軸上相差的時間。題目問的是數量。', 0)], chart(ctx, xs, v)) }
})
TT('s1.d2.b', 1, 2, true, rng => {
  const D = pickData(rng), { ctx, xs, v, d } = D, up = Math.max(...d), r = at(d, up), f = at(d, Math.min(...d))
  return { params: D.params, ...item(`這張折線圖是${ctx.what}。相鄰的兩個點之間算一段。哪一段增加最多？寫出這一段開始的${ctx.xq}。`, [
    S('找出往右上而且最陡的一段，算它增加多少', `${ctx.xt(xs[r])}是 ${v[r]}，${ctx.xt(xs[r + 1])}是 ${v[r + 1]}。${v[r + 1]} − ${v[r]} = ${up}。`, I(up), '往右上的線才是增加。挑最陡的一段，用後面的數量減去前面的數量。', '增加最多的那一段，增加了多少？'),
    S('寫出這一段開始的位置', `這一段從${ctx.xt(xs[r])}開始，到${ctx.xt(xs[r + 1])}結束。`, I(xs[r]), '一段線的左邊那個點，是開始的時間。')],
  R(0, '怎麼從圖上快速看出哪一段增加最多？', ['找往右上而且最陡的那一段', '找位置最高的那一個點', '找最長的那一段線，不管方向'], '每一段的時間一樣長，所以線越陡，數量改變越多。增加要找往右上的線。往右下最陡的是減少最多。'),
  ['增加的線是由左往右往上的。', '每一段的時間一樣長。往右上最陡的那一段，增加最多。', '題目問的是這一段開始的時間，也就是左邊那個點。'],
  [E('end', '寫成結束的時間', xs[r + 1], '這是這一段結束的時間。題目問開始的時間。', 1),
    E('largest_fall', '找成減少最多的一段', xs[f], '這一段的線是往右下的，是減少。增加要找往右上的線。', 0),
    E('highest', '寫成最高點的時間', xs[at(v, Math.max(...v))], '最高的點不一定在增加最多的那一段。看線的斜度。', 0),
    E('amount', '寫成增加的數量', up, '這是增加的數量。題目問這一段從哪裡開始。', 1)], chart(ctx, xs, v)) }
})
// Readings taken every second step, so the value halfway between two readings can be estimated: [what, axis names, unit, x values, how x is written, ascending only].
const EST = [
  { what: '一個雨水桶裡的水量，每 2 小時記錄一次', xl: '時刻（時）', yl: '水量（公升）', unit: '公升', xs: [8, 10, 12, 14, 16], xt: x => `${x} 時`, why: '水量是慢慢改變的' },
  { what: '一棵豆苗的高度，每 2 天量一次', xl: '第幾天', yl: '高度（毫米）', unit: '毫米', xs: [2, 4, 6, 8, 10], xt: x => `第 ${x} 天`, why: '豆苗是慢慢長高的', asc: true },
  { what: '一座停車場裡的車輛數，每 2 小時數一次', xl: '時刻（時）', yl: '車輛（輛）', unit: '輛', xs: [8, 10, 12, 14, 16], xt: x => `${x} 時`, why: '車子是一輛一輛進出的，車輛數慢慢改變' }]
// Five-point profiles in units 1..6 whose neighbours always differ.
const FIVES = (() => {
  const out = []
  for (let n = 0; n < 7776; n++) {
    const p = []
    for (let i = 0, m = n; i < 5; i++, m = Math.floor(m / 6)) p.push(m % 6 + 1)
    if (Math.max(...p) >= 4 && p.every((x, i) => !i || x !== p[i - 1])) out.push(p)
  }
  return out
})()
const RISING = FIVES.filter(p => p.every((x, i) => !i || x > p[i - 1]))
function pickEst(rng) {
  const c = rng.int(0, 2), ctx = EST[c], p = rng.pick(ctx.asc ? RISING : FIVES), v = p.map(k => k * 10), i = rng.int(0, 3)
  return { c, ctx, p, v, i, t: ctx.xs[i] + 1, a: v[i], b: v[i + 1], mid: (v[i] + v[i + 1]) / 2, params: { c, p, i } }
}
TT('s1.d3.a', 1, 3, false, rng => {
  const D = pickEst(rng), { ctx, v, i, t, a, b, mid } = D
  return { params: D.params, ...item(`這張折線圖是${ctx.what}。${ctx.xt(t)}沒有記錄。照折線來估計，${ctx.xt(t)}大約是多少${ctx.unit}？寫整數，不用寫單位。`, [
    S('讀出前一次記錄的數量', `${ctx.xt(ctx.xs[i])}的點對到 ${a}。`, I(a), '找出題目的時間前面最近的那一個點。', `${ctx.xt(ctx.xs[i])}的數量是多少？`),
    S('讀出後一次記錄的數量', `${ctx.xt(ctx.xs[i + 1])}的點對到 ${b}。`, I(b), '找出題目的時間後面最近的那一個點。', `${ctx.xt(ctx.xs[i + 1])}的數量是多少？`),
    S('找這段線正中間的高度', `${ctx.xt(t)}在兩次記錄的正中間。${a} 和 ${b} 的正中間是 ${mid}。`, I(mid, ctx.unit), '題目的時間剛好在兩個點的正中間。線上那個位置的高度，也在兩個數量的正中間。')],
  R(2, '沒有記錄的時間，為什麼可以照折線來估計？', ['數量是慢慢改變的', '折線上的每一個位置都是實際量到的', '相鄰兩次記錄的數量一定相同'], `${ctx.why}，不會突然跳動。所以兩次記錄中間的時間，數量大約就在連起來的線上。這只是估計，不是實際量到的數。`),
  ['題目的時間在哪兩次記錄的中間？', '讀出這兩次記錄的數量。', '線上正中間的位置，高度也在兩個數量的正中間。'],
  [E('before', '寫成前一次的數量', a, '這是前一次記錄的數量。題目的時間已經過了一半。', 2),
    E('after', '寫成後一次的數量', b, '這是後一次記錄的數量。題目的時間還沒有到。', 2),
    E('sum', '兩個數量相加', a + b, '正中間的高度會在兩個數量之間，不會比兩個都大。', 2),
    E('gap', '寫成兩個數量的差', Math.abs(a - b), '這是兩次記錄相差多少。題目問的是那個時間的數量。', 2)], chart(ctx, ctx.xs, v)) }
})
// Data that change over time (line chart) and data that compare separate things (bar chart).
const OVER_TIME = ['一棵小樹每個月量一次的高度', '同一個城市今天每小時的氣溫', '小安的存錢筒每個月底的金額', '同一家店每星期賣出的麵包數', '同一個水庫每天早上的水位', '小美這學期每次小考的分數', '同一條河在颱風天每小時的水位', '一個嬰兒每個月量一次的體重']
const SEPARATE = ['班上同學最喜歡的各種水果人數', '五個城市今天的最高氣溫', '全班每一個人的鞋子尺寸', '六種動物的平均壽命', '四家店今天各賣出的麵包數', '班上每一位同學今天的身高', '六個社團各有多少人', '五種飲料各一杯的價錢']
TT('s1.d3.b', 1, 3, true, rng => {
  const t = rng.int(0, 7), w = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 3), o = [OVER_TIME[t], ...w.map(i => SEPARATE[i])]
  return { params: { t, w }, ...item('下面四份資料，哪一份最適合畫成折線圖？', [
    S('想一想：折線圖的橫軸通常放什麼', '折線圖的橫軸通常是時間，由左到右是先後順序。', C(['時間的先後', '不同的種類', '數量的多少'], 0), '折線圖是用來看數量怎麼隨著什麼改變？', '折線圖的橫軸通常放什麼？'),
    S('選出資料', `「${o[0]}」是同一件事隨著時間變化，有先後順序。其他三份是比較不同的對象。`, C(o, 0))],
  R(1, '比較不同的對象時，為什麼不適合把點連成線？', ['對象之間沒有先後順序', '不同對象的數量差太多，線會畫不下', '連線以後就看不出誰的數量最多'], '折線表示「從這個時間到下一個時間」的變化。不同的對象之間沒有先後順序，連起來的線不代表任何變化。'),
  ['折線圖用來看同一件事隨著時間怎麼變化。', '找出「同一個對象、不同時間」的那一份資料。'],
  [1, 2, 3].map(i => E('separate_' + i, '選到比較不同對象的資料', i, '這份資料比的是不同的對象，沒有時間的先後。比較合適的是長條圖。', 1))) }
})

TT('s2.d1', 2, 1, false, rng => {
  const c = rng.int(0, 3), ctx = CTX[c], g = rng.pick([2, 5, 10, 20, 50, 100]), n = rng.int(2, 6), x = rng.pick(ctx.x0s) + rng.int(0, 4), v = g * n
  return { params: { c, g, n, x }, ...item(`要把「${ctx.xt(x)}：${v} ${ctx.unit}」畫成折線圖上的一個點。縱軸從 0 開始，一格代表 ${g} ${ctx.unit}。這個點要畫在從 0 往上數第幾格的高度？寫整數。`, [
    S('看一格代表多少', `題目說一格代表 ${g} ${ctx.unit}。`, I(g), '這個數寫在題目裡：縱軸一格代表多少。', '縱軸一格代表多少？'),
    S('看數量裡有幾格', `${v} ÷ ${g} = ${n}，所以畫在第 ${n} 格的高度。`, I(n), '用數量除以一格代表的數量。')],
  R(1, '為什麼用除法？', ['看數量裡面有幾個一格的量', '數量比較大，要除才畫得進去', '格數一定比數量小，所以用除的'], `每往上一格就多 ${g} ${ctx.unit}。${v} ${ctx.unit}裡有幾個 ${g}，點就在第幾格的高度。`),
  ['每往上一格，數量就多一格代表的量。', '看數量裡有幾個一格的量。'],
  [E('amount', '寫成數量', v, '這是數量。題目問的是第幾格。', 1),
    E('one_more', '多數了一格', n + 1, '從零往上數。第一條格線是第一格。', 1),
    E('x_value', '寫成橫軸的數字', x, '這是橫軸的位置。高度要看數量。', 1),
    E('grid', '寫成一格代表的量', g, '這是一格代表的量。還要看數量裡有幾格。', 1)]) }
})
TT('s2.d2.a', 2, 2, false, rng => {
  const D = pickData(rng), { ctx, u, xs, v, p } = D, w = rng.int(0, 5), bad = p[w] + rng.pick([-2, -1, 1, 2].filter(k => p[w] + k >= 1 && p[w] + k <= 6)), drawn = v.map((y, i) => i === w ? bad * u : y)
  return { params: { ...D.params, w, bad }, ...item(`${ctx.what}，紀錄如下：${record(ctx, xs, v)}。小安照紀錄畫了這張折線圖，但是有一個點畫錯了。畫錯的是哪一個點？寫出它的${ctx.xq}。`, [
    S('一個一個對照，數出畫對的點', `${xs.filter((_, i) => i !== w).map(ctx.xt).join('、')}的點都和紀錄相同，一共 5 個。`, I(5), '每一個點都讀出高度，再和紀錄比。高度和紀錄相同的才算畫對。', '有幾個點的高度和紀錄相同？'),
    S('寫出畫錯的點', `${ctx.xt(xs[w])}的紀錄是 ${v[w]}，圖上畫在 ${bad * u}。`, I(xs[w]), '高度和紀錄不同的那一個點，它在橫軸的哪裡？')],
  R(0, '檢查折線圖時，為什麼要每一個點都對照？', ['只看形狀，看不出小的錯', '點畫錯的時候，線一定會斷掉', '最高的點最容易畫錯，其他的不用看'], '畫錯一個點，線還是連得起來，形狀看起來也可能很合理。要讀出每一個點的高度，和紀錄比過才知道。'),
  ['照順序，把每一個點的高度讀出來。', '每讀一個，就和紀錄裡同一個時間的數量比一比。'],
  [w < 5 && E('next_point', '寫成後一個點', xs[w + 1], '這個點的高度和紀錄相同。再對一次旁邊的點。', 1),
    w > 0 && E('previous_point', '寫成前一個點', xs[w - 1], '這個點的高度和紀錄相同。再對一次旁邊的點。', 1),
    E('drawn_value', '寫成圖上的數量', bad * u, '這是圖上那個點的高度。題目問的是它在橫軸的哪裡。', 1),
    E('true_value', '寫成紀錄的數量', v[w], '這是紀錄的數量。題目問的是那個點在橫軸的哪裡。', 1)], chart(ctx, xs, drawn)) }
})
// Choosing the size of one grid step: candidates are one fifth (or half), the unit itself, double and ten times.
function gridItem(prompt, ctx, u, v, reason) {
  const top = Math.max(...v), small = u === 5 ? 1 : u / 5, o = [u, small, 2 * u, 10 * u].map(g => `${g} ${ctx.unit}`)
  return item(prompt, [
    S('找出紀錄裡最大的數', `最大的數是 ${top}。`, I(top), '把紀錄裡的數一個一個比，找出最大的。', '紀錄裡最大的數是多少？'),
    S('選一格代表多少', `一格 ${u} 時，${top} 畫在第 ${top / u} 格，畫得進去，每個點也都在格線上。一格 ${small} 時，${top} 要畫到第 ${top / small} 格，超過 6 格。`, C(o, 0))],
  reason, ['先看最大的數。六格要能畫到它。', '再看每個數是不是一格的倍數。是倍數，點才會剛好在格線上。', '都符合的裡面，選一格比較小的，折線才會畫得高。'],
  [E('too_small', '一格太小', 1, '這樣最大的數要畫到六格以上，畫不進去。', 0),
    E('off_grid', '一格太大', 2, '這樣有的點不在格線上，折線也比較矮。', 1),
    E('far_too_big', '一格大太多', 3, '這樣全部的點都擠在最下面，看不出變化。', 1)])
}
TT('s2.d2.b', 2, 2, true, rng => {
  const D = pickData(rng), { ctx, u, xs, v } = D
  return { params: D.params, ...gridItem(`${ctx.what}，紀錄如下：${record(ctx, xs, v)}。要把它畫成折線圖。方格紙的縱軸從 0 開始，最多只能畫 6 格。縱軸一格代表多少最合適？要符合三件事：全部的點都畫得進去；每個點都剛好在格線上；折線盡量畫得高。`, ctx, u, v,
    R(1, '一格代表的量選得太大，會怎麼樣？', ['點都擠在下面', '最大的數會畫不進去', '折線會變得比較陡，超出方格紙'], '一格代表的量越大，同樣的數量畫出來越矮。所有的點都擠在下面，高低的差別就看不清楚。')) }
})
TT('s2.d3.a', 2, 3, false, rng => {
  const D = pickData(rng), { ctx, xs, v, d } = D, ups = d.filter(x => x > 0).length, downs = d.filter(x => x < 0).length, flat = 5 - ups - downs, ask = rng.int(0, 1), ans = ask ? downs : ups, dir = ask ? '往右下' : '往右上'
  return { params: { ...D.params, ask }, ...item(`${ctx.what}，紀錄如下：${record(ctx, xs, v)}。照這份紀錄畫折線圖，相鄰的兩個點連成一段。由左到右看，${dir}的線一共有幾段？寫整數。`, [
    S('數一數一共有幾段', '6 個點，相鄰的兩個點連一段，一共 5 段。', I(5), '段數比點數少一。', '6 個點一共連成幾段？'),
    S(`一段一段比：後面的數比前面的${ask ? '小' : '大'}，就是${dir}`, `${xs.slice(0, 5).map((x, i) => `${v[i]}→${v[i + 1]} ${d[i] > 0 ? '往上' : d[i] < 0 ? '往下' : '水平'}`).join('，')}。${dir}的有 ${ans} 段。`, I(ans), `相鄰的兩個數比大小。後面的數比較${ask ? '小' : '大'}，線就是${dir}。`)],
  R(1, '不用畫圖，為什麼也知道線的方向？', ['線的方向只看相鄰兩個數誰大誰小', '線的方向只看每個數是奇數還是偶數', '線的方向要看全部的數加起來是多少'], '後面的數比前面的大，點比較高，線就往右上。後面的數比較小，線就往右下。兩個數一樣，線是水平的。'),
  ['相鄰的兩個數連成一段。先數有幾段。', '每一段都比一比：後面的數比前面的大，還是小？'],
  [E('opposite', '數成另一個方向', ask ? ups : downs, `這是${ask ? '往右上' : '往右下'}的段數。往右上是後面的數比較大，往右下是後面的數比較小。`, 1),
    flat > 0 && E('with_flat', '把水平的也算進去', ans + flat, '有一段的兩個數一樣大，線是水平的，不算往上也不算往下。', 1),
    E('all', '寫成全部的段數', 5, '這是全部的段數。題目只問其中一個方向。', 1),
    E('points', '寫成點數', 6, '這是點的個數。題目問的是線的段數。', 0)]) }
})
// A record that only gives the first value and the changes; the last point has to be worked out.
TT('s2.d3.b', 2, 3, true, rng => {
  const c = rng.int(0, 3), ctx = CTX[c], u = rng.pick(ctx.us), x0 = rng.pick(ctx.x0s), p = rng.pick(FIVES).slice(0, 4), xs = p.map((_, i) => x0 + i), v = p.map(k => k * u), d = v.slice(1).map((y, i) => y - v[i])
  const say = x => x > 0 ? `增加 ${x}` : `減少 ${-x}`
  return { params: { c, u, x0, p }, ...item(`${ctx.what}，只記了第一次的數量和後來的變化：${ctx.xt(xs[0])}是 ${v[0]} ${ctx.unit}；${ctx.xt(xs[1])}比前一次${say(d[0])}；${ctx.xt(xs[2])}比前一次${say(d[1])}；${ctx.xt(xs[3])}比前一次${say(d[2])}。要畫成折線圖，${ctx.xt(xs[3])}的點要畫在縱軸多少的高度？寫整數，不用寫單位。`, [
    S(`算${ctx.xt(xs[1])}的數量`, `${v[0]} ${d[0] > 0 ? '+' : '−'} ${Math.abs(d[0])} = ${v[1]}。`, I(v[1]), '用第一次的數量，照題目說的增加或減少。', `${ctx.xt(xs[1])}的數量是多少？`),
    S(`算${ctx.xt(xs[2])}的數量`, `${v[1]} ${d[1] > 0 ? '+' : '−'} ${Math.abs(d[1])} = ${v[2]}。`, I(v[2]), '用上一步算出的數量，照題目說的增加或減少。', `${ctx.xt(xs[2])}的數量是多少？`),
    S(`算${ctx.xt(xs[3])}的數量`, `${v[2]} ${d[2] > 0 ? '+' : '−'} ${Math.abs(d[2])} = ${v[3]}。`, I(v[3], ctx.unit), '用上一步算出的數量，照題目說的增加或減少。')],
  R(1, '為什麼要一個一個往後算？', ['變化都是和前一次比', '題目的數字要照大小順序用', '折線圖只能畫出最後一個點'], '題目說的增加或減少，都是和前一次比。要先知道前一次是多少，才能算出這一次。'),
  ['每一次的變化，都是和前一次比。', '從第一次開始，一個一個往後算。', '增加用加的，減少用減的。'],
  [E('previous', '少算最後一次', v[2], '這是前一次的數量。還有最後一次的變化要算。', 2),
    E('last_change', '寫成最後的變化量', Math.abs(d[2]), '這是最後一次的變化量。題目問的是那個點的高度。', 2),
    E('from_first', '最後一次直接和第一次比', v[0] + d[2], '這是第一次的數量加上最後一次的變化。最後一次的變化要和它的前一次比。', 2),
    E('all_added', '全部用加的', v[0] + Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]), '這是把三次變化都用加的。減少的時候要用減的。', 0)]) }
})

// Fixed items: other question forms for the same two skills.
const b1 = ['這段時間數量減少了', '這段時間數量增加了', '這段時間數量沒有變', '這段時間沒有記錄']
B('s1.b1', 1, 1, false, item('折線圖裡，有一段線由左往右是往下的。這代表什麼？', [
  S('想一想：這一段右邊的點比左邊的點高還是低', '線往下，右邊的點比較低。', C(['比較低', '比較高', '一樣高'], 0), '線由左往右往下走。走到右邊時，位置變高還是變低？', '這一段右邊的點，比左邊的點高還是低？'),
  S('說出它代表什麼', '右邊是後來的時間。點比較低，表示後來的數量比較少。', C(b1, 0))],
R(1, '為什麼右邊的點代表「後來」？', ['橫軸由左到右是時間的先後', '右邊的點都是後來才補畫上去的', '縱軸由下到上是時間的先後'], '折線圖的橫軸是時間，由左到右越來越晚。所以一段線右邊的點，是比較晚的時間。'),
['橫軸由左到右，時間越來越晚。', '點越低，數量越少。'],
[E('increase', '方向看反了', 1, '線往下，後來的點比較低。點比較低，數量是變多還是變少？', 1),
  E('same', '以為沒有改變', 2, '沒有改變的線是水平的。這一段是往下的。', 0),
  E('no_record', '以為沒有記錄', 3, '線的兩端都有點，兩個時間都有記錄。', 1)]))
const fixed = { type: 'line_chart', data: [[1, 20], [2, 30], [3, 30], [4, 10], [5, 25]], xlabel: '月份', ylabel: '借出的書（本）', alt: '折線圖。橫軸是月份，從 1 月到 5 月。縱軸是借出的書，單位是本。' }
const b2 = ['2 月到 3 月沒有改變', '3 月到 4 月減少最多', '借出最多的月份是 30 本', '1 月到 2 月減少了', '5 月借出的書最多', '4 月到 5 月增加 25 本']
B('s1.b2', 1, 2, false, item('這張折線圖是班級圖書角每個月借出的書。哪些說法是對的？選出全部。', [
  S('讀出 4 月的數量', '4 月的點對到 10。', I(10), '在橫軸找到 4 月，往上找到點，再往左看縱軸。', '4 月借出幾本？'),
  S('讀出 5 月的數量', '5 月的點對到 25。', I(25), '在橫軸找到 5 月，往上找到點，再往左看縱軸。', '5 月借出幾本？'),
  S('一句一句檢查', '2 月和 3 月都是 30，沒有改變。3 月到 4 月減少 20，是減少最多的一段。最多是 30 本。', M(b2, [0, 1, 2]), '每一句都回到圖上讀數量，再判斷。')],
R(2, '「4 月到 5 月增加 25 本」為什麼不對？', ['25 是 5 月的數量', '4 月到 5 月的線是往下的', '5 月的數量其實是 30 本'], '4 月是 10 本，5 月是 25 本。增加的是 25 − 10 = 15 本。25 本是 5 月的數量，不是增加的數量。'),
['每一句都回到圖上，讀出相關的數量。', '「增加多少」是兩個數量相減，不是後面那個點的數量。'],
[E('amount_as_change', '把數量當成增加的量', [0, 1, 5], '有一句把後面那個月的數量，當成增加的數量。', 2),
  E('last_is_most', '以為最後一個月最多', [0, 2, 4], '最後一個點不是最高的點。比一比每個點的高度。', 2),
  E('direction', '線的方向看反了', [1, 2, 3], '有一段線是往右上的，數量是增加。', 2)], fixed))
const b3 = ['長條圖，比的是不同種類的數量', '折線圖，五種水果的數量有多有少', '折線圖，資料裡有五個數量可以連', '長條圖，賣出的公斤數都是整數']
B('s1.b3', 1, 3, true, item('要畫出「五種水果今天各賣出幾公斤」。用哪一種圖比較合適？理由是什麼？', [
  S('想一想：這份資料有沒有時間的先後', '五種水果都是今天的數量，沒有先後順序。', C(['沒有', '有'], 0), '五個數量是同一天的，還是不同時間的？', '這五個數量有沒有時間的先後？'),
  S('選出圖和理由', '沒有時間的先後，比的是不同的種類，用長條圖。', C(b3, 0))],
R(1, '如果把五種水果的數量連成折線，會有什麼問題？', ['讓人誤會水果之間有先後', '線會讓數量看起來比實際的少', '五個點太少，連起來的線不夠長'], '折線表示從前一個時間到後一個時間的變化。水果之間沒有先後，連起來的線會讓人誤會成有變化的過程。'),
['先看這份資料有沒有時間的先後。', '沒有先後、比較不同種類時，用哪一種圖？'],
[E('uneven', '以為數量有多有少就用折線圖', 1, '數量有多有少，長條圖也看得出來。要看資料有沒有時間的先後。', 0),
  E('five_points', '以為有好幾個數量就能連線', 2, '能不能連線，要看這些數量有沒有先後順序。', 0),
  E('whole_numbers', '理由不對', 3, '用哪一種圖，和數量是不是整數沒有關係。', 1)]))
const b4 = ['把點依照時間順序，用直線連起來', '決定縱軸一格代表多少，標上數字', '在每個時間的正上方，照數量畫點', '寫標題，畫兩個軸並寫名稱和單位']
B('s2.b1', 2, 2, false, item('把畫折線圖的四個步驟，排成正確的順序。', [
  S('決定第一步', '要先有標題和兩個軸，才知道這張圖在畫什麼。', C(['寫標題、畫兩個軸', '畫點', '連線'], 0), '還沒有軸的時候，點要畫在哪裡？', '第一步要做什麼？'),
  S('決定最後一步', '所有的點都畫好以後，才能連線。', C(['連線', '畫點', '標縱軸的數字'], 0), '哪一步要用到前面每一步畫好的東西？', '最後一步要做什麼？'),
  S('排出全部順序', '畫軸和寫名稱，標縱軸的數字，畫點，連線。', O(b4, [3, 1, 2, 0]))],
R(2, '為什麼要先標縱軸的數字，才能畫點？', ['才知道每個點要畫多高', '縱軸的數字要比點的個數多', '點畫好以後，縱軸就不能寫字'], '點的高度要對到縱軸的數字。縱軸還沒有決定一格代表多少，就不知道每個數量該畫多高。'),
['還沒有軸和刻度，點就不知道畫在哪裡。', '連線是最後一步。'],
[E('points_before_scale', '還沒標數字就畫點', [3, 2, 1, 0], '點的高度要對到縱軸的數字。要先標好數字。', 2),
  E('scale_first', '先標數字才畫軸', [1, 3, 2, 0], '要先畫出軸，才有地方標數字。', 0),
  E('line_before_points', '還沒畫完點就連線', [3, 1, 0, 2], '要先把點都畫好，才能連線。', 1)]))
const b5 = ['3 月到 6 月隔了三個月，卻畫得和隔一個月一樣寬', '月份應該由大到小排列，6 月要寫在最左邊才對', '折線圖的橫軸只能寫第幾天，不可以寫月份', '只有四個點，點的個數太少，不可以畫成折線圖']
B('s2.b2', 2, 3, false, item('小美只有 1 月、2 月、3 月、6 月的紀錄。她畫折線圖時，把這四個月份等距離寫在橫軸上，每兩個相鄰的月份之間都一樣寬。這樣畫，哪裡會讓人看錯？', [
  S('算 3 月到 6 月隔了幾個月', '6 − 3 = 3，隔了 3 個月。', I(3), '用後面的月份減去前面的月份。', '3 月到 6 月隔了幾個月？'),
  S('指出問題', '隔 3 個月的那一段，畫得和隔 1 個月的一樣寬，線會顯得太陡。', C(b5, 0))],
R(1, '橫軸的間隔畫錯，會影響什麼？', ['線的斜度，變化看起來變快', '每個點的高度，讓數量讀起來不一樣', '點的個數，讓紀錄看起來變多'], '點的高度沒有錯，數量還是讀得對。但是時間隔得久的那一段被畫窄了，線變陡，看起來好像變化很快。'),
['比一比：每兩個相鄰的月份，各隔了幾個月？', '隔得比較久的那一段，在橫軸上應該比較寬。'],
[E('order', '以為月份要倒著排', 1, '橫軸由左到右是由早到晚，她的順序沒有錯。', 1),
  E('no_months', '以為不能寫月份', 2, '橫軸可以寫月份。問題在月份之間的間隔。', 1),
  E('too_few', '以為點太少', 3, '四個點可以畫折線圖。問題在月份之間的間隔。', 1)]))
const b6 = ['縱軸每一格代表的數量都相同', '點畫在對應時間的正上方', '照時間先後，把相鄰的點連起來', '把最高的點和最低的點直接連起來', '縱軸的數字由上往下越來越大', '先連數量最接近的兩個點']
B('s2.b3', 2, 2, true, item('畫折線圖時，哪些做法是對的？選出全部。', [
  S('想一想：連線要照什麼順序', '照時間的先後，由左到右一個接一個連。', C(['時間的先後', '數量的大小', '點的高低'], 0), '折線要表示數量怎麼隨著什麼改變？', '連線要照什麼順序？'),
  S('選出對的做法', '縱軸每格一樣大，點對準時間，照時間先後連線。', M(b6, [0, 1, 2]))],
R(1, '縱軸為什麼每一格代表的數量都要相同？', ['同樣的高度才代表同樣的量', '這樣縱軸上要寫的數字才會比較少', '這樣最大的數才畫得進去'], '如果有的格子大、有的格子小，同樣高的一段線就代表不同的數量差，線的陡和緩就不能互相比較。'),
['折線要表示數量隨著時間的變化。', '縱軸的數字由下往上越來越大，每一格代表的量都一樣。'],
[E('by_size', '照數量的大小連線', [0, 1, 5], '連線要照時間的先後，不是照數量接不接近。', 0),
  E('extremes', '直接連最高和最低', [0, 1, 3], '連線要一個接一個，照時間的先後。', 0),
  E('upside_down', '縱軸的方向弄反', [1, 2, 4], '縱軸的數字是由下往上越來越大。', 1)]))

// Mix 1: reading one chart four ways.
XX(1, rng => {
  const D = pickData(rng), { ctx, xs, v, d } = D, hi = Math.max(...v), lo = Math.min(...v), up = Math.max(...d), r = at(d, up), fig = chart(ctx, xs, v)
  const extreme = (lead, word, val, other, reason) => item(`${lead}數量最${word}的是哪一次？寫出那一次的數量。寫整數，不用寫單位。`, [
    S(`找出最${word === '多' ? '高' : '低'}的點`, `最${word === '多' ? '高' : '低'}的點在${ctx.xt(xs[at(v, val)])}。`, I(xs[at(v, val)]), `看哪一個點的位置最${word === '多' ? '高' : '低'}，再看它在橫軸的哪裡。`, `最${word === '多' ? '高' : '低'}的點在橫軸的哪裡？寫出${ctx.xq}。`),
    S('往左對到縱軸', `這個點對到 ${val}。`, I(val, ctx.unit), '從這個點往左看縱軸的數字。')],
  reason, [`數量最${word}，就是位置最${word === '多' ? '高' : '低'}的點。`, '找到那個點以後，往左對到縱軸。'],
  [E('other_end', '找成另一頭', other, `這是最${word === '多' ? '低' : '高'}的點。題目問數量最${word}的。`, 0), E('x_value', '寫成橫軸的數字', xs[at(v, val)], '這是橫軸的數字。題目問的是數量。', 1), E('last', '寫成最後一次的數量', v[5], '最後一次不一定是最' + word + '的。比一比每個點的高度。', 0)], fig)
  const q2 = item(`第 3 步。看${ctx.what}的折線圖。數量最多的一次和最少的一次，相差多少？寫整數，不用寫單位。`, [
    S('決定算法', '相差多少，用大的減小的。', C(['減法', '加法', '除法'], 0), '相差是一個比另一個多出多少。', '要用什麼算？'),
    S('算出來', `${hi} − ${lo} = ${hi - lo}。`, I(hi - lo, ctx.unit), '用最多的數量減去最少的數量。')],
  R(1, '這個差在圖上看起來是什麼？', ['最高的點和最低的點的高度差', '最高的點和最低的點在橫軸上的距離', '整條折線的長度'], '數量看的是縱軸。最多和最少相差多少，就是最高的點和最低的點在縱軸方向差了多少。'),
  ['用前兩步的結果。', '最多的數量減去最少的數量。'],
  [E('sum', '兩個數量相加', hi + lo, '相差是多出多少，不是合起來多少。', 0), E('high', '寫成最多的數量', hi, '這是最多的數量。還要減去最少的。', 1), E('ends', '用第一次和最後一次去算', Math.abs(v[5] - v[0]), '這是第一次和最後一次的差。題目問的是最多和最少。', 1)], fig)
  const q3 = item(`第 4 步。相鄰的兩個點之間算一段。增加最多的那一段，增加了多少？寫整數，不用寫單位。`, [
    S('找出往右上而且最陡的一段', `最陡的上升是從${ctx.xt(xs[r])}到${ctx.xt(xs[r + 1])}。`, I(xs[r]), '往右上的線才是增加。挑最陡的一段，看它左邊那個點在橫軸的哪裡。', `增加最多的一段從哪裡開始？寫出${ctx.xq}。`),
    S('後面的數量減前面的數量', `${v[r + 1]} − ${v[r]} = ${up}。`, I(up, ctx.unit), '這一段右邊的數量減去左邊的數量。')],
  R(0, '這個增加量，會不會比第 3 步的差還要大？', ['不會，它最多和那個差一樣', '會，因為最陡的線比較長', '會，因為增加的量要再加上減少的量'], '任何兩個點的數量，都在最少和最多之間。所以一段的變化，不會超過最多和最少的差。'),
  ['增加的線是由左往右往上的。', '挑最陡的一段，用右邊的數量減去左邊的數量。'],
  [E('largest_fall', '找成減少最多的一段', -Math.min(...d), '這是減少最多的那一段減少的量。增加要找往右上的線。', 0), E('range', '寫成最多和最少的差', hi - lo, '這是第 3 步的答案。這一題只看相鄰的兩個點。', 0), E('top', '寫成那一段右邊的數量', v[r + 1], '這是那一段結束時的數量。增加的量要用減的。', 1)], fig)
  return { params: D.params, context: `下面每一題的折線圖都是同一張：${ctx.what}。`, items: [
    [1, extreme(`第 1 步。看${ctx.what}的折線圖。`, '多', hi, lo, R(0, '為什麼找「最高的點」？', ['點越高，數量越大', '點越高，表示時間越晚', '最高的點一定在圖的正中間'], '縱軸由下往上數量越來越大。點的位置越高，代表的數量越多。'))],
    [1, extreme(`第 2 步。看${ctx.what}的折線圖。`, '少', lo, hi, R(1, '讀數量時，為什麼是「往左」對到縱軸？', ['數量標在縱軸上', '左邊的數字比右邊的數字準', '時間標在縱軸上，要對過去讀'], '縱軸上標著數量。從點水平往左對到縱軸，就能讀出這個點的數量。'))],
    [1, q2], [1, q3]] }
})
// Mix 2: a quantity recorded every second step, read and then estimated in between.
XX(2, rng => {
  const D = pickEst(rng), { ctx, v, i, t, a, b, mid } = D, fig = chart(ctx, ctx.xs, v), ta = ctx.xt(ctx.xs[i]), tb = ctx.xt(ctx.xs[i + 1])
  const read = (lead, when, val, wrong, reason) => item(`${lead}${when}記錄到的數量是多少？寫整數，不用寫單位。`, [
    S('看縱軸一格代表多少', `縱軸上相鄰的兩個數字相差 10，一格代表 10 ${ctx.unit}。`, I(10), '看縱軸上相鄰的兩個數字，算它們相差多少。', '縱軸一格代表多少？'),
    S('找到點，往左對到縱軸', `${when}的點對到 ${val}。`, I(val, ctx.unit), '在橫軸找到這個時間，往上找到點，再往左看縱軸。')],
  reason, ['先在橫軸找到題目問的時間。', '從那裡往上找到點，再往左對到縱軸。'],
  [E('neighbour', '讀成旁邊的點', wrong, '這是旁邊另一個時間的點。再對一次橫軸的位置。', 1), E('one_grid', '多看了一格', val + 10, '點的高度再往左對一次，看它對到哪一條格線。', 1)], fig)
  const q2 = item(`第 3 步。${ctx.xt(t)}沒有記錄，它在${ta}和${tb}的正中間。照折線來估計，${ctx.xt(t)}大約是多少${ctx.unit}？寫整數，不用寫單位。`, [
    S('算兩次記錄的數量合起來是多少', `${a} + ${b} = ${a + b}。`, I(a + b), '把前兩步讀到的兩個數量相加。', '兩次記錄的數量合起來是多少？'),
    S('平分成兩份，就是正中間', `${a + b} ÷ 2 = ${mid}。`, I(mid, ctx.unit), '兩個數量的正中間，是它們合起來的一半。')],
  R(1, '這個估計的數，一定和實際的數相同嗎？', ['不一定，它只是照折線估計的', '一定，折線上的每一個位置都量過', '一定，數量的變化永遠是固定的'], `${ctx.why}，所以用折線估計很合理。但是那個時間沒有實際去量，真正的數可能高一點或低一點。`),
  ['題目的時間在兩次記錄的正中間。', '線上正中間的位置，高度也在兩個數量的正中間。'],
  [E('before', '寫成前一次的數量', a, '這是前一次記錄的數量。題目的時間已經過了一半。', 1), E('after', '寫成後一次的數量', b, '這是後一次記錄的數量。題目的時間還沒有到。', 1), E('sum', '只把兩個數量相加', a + b, '正中間的高度會在兩個數量之間，不會比兩個都大。', 1)], fig)
  const q3 = item(`第 4 步。從${ta}到${tb}，數量改變了多少${ctx.unit}？寫整數，不用寫單位。算完可以想一想：這和第 3 步估計的數有什麼關係。`, [
    S('決定算法', '改變了多少，用大的減小的。', C(['減法', '加法', '乘法'], 0), '改變的量是兩次記錄相差多少。', '要用什麼算？'),
    S('算出來', `${Math.max(a, b)} − ${Math.min(a, b)} = ${Math.abs(a - b)}。`, I(Math.abs(a - b), ctx.unit), '兩次記錄的數量，大的減去小的。')],
  R(1, '第 3 步估計的數，和這裡的改變量有什麼關係？', ['從前一次走了改變量的一半', '估計的數剛好就是這一段的改變量', '估計的數是改變量的兩倍'], `從${ta}到${tb}一共改變 ${Math.abs(a - b)}。正中間的時間走了一半，所以從 ${a} ${b > a ? '加' : '減'} ${Math.abs(a - b) / 2}，得到 ${mid}。`),
  ['改變的量是兩次記錄相差多少。', '大的數量減去小的數量。'],
  [E('sum', '兩個數量相加', a + b, '改變了多少是相差，不是合起來。', 0), E('estimate', '寫成估計的數', mid, '這是第 3 步估計的數量。題目問的是改變了多少。', 1), E('half', '只算了一半', Math.abs(a - b) / 2, '這是到正中間為止的改變量。題目問的是整段。', 1)], fig)
  return { params: D.params, context: `下面每一題的折線圖都是同一張：${ctx.what}。`, items: [
    [1, read('第 1 步。', ta, a, b, R(0, '為什麼要先看縱軸一格代表多少？', ['才知道每條格線是多少', '一格的量就是這一題的答案', '一格的量決定圖上有幾個點'], '點的高度要對到縱軸的格線去讀。先知道一格代表多少，才知道每一條格線是多少。'))],
    [1, read('第 2 步。', tb, b, a, R(1, `${tb}的點比${ta}的點${b > a ? '高' : '低'}，表示什麼？`, [b > a ? '數量變多了' : '數量變少了', b > a ? '數量變少了' : '數量變多了', '時間倒退了'], `點的高度代表數量。${tb}的點比較${b > a ? '高' : '低'}，表示數量比較${b > a ? '多' : '少'}。`))],
    [1, q2], [1, q3]] }
})
// Mix 3: from a record to a finished chart: grid size, a point, checking the drawing, then reading it.
XX(3, rng => {
  const D = pickData(rng), { ctx, u, xs, v, p } = D, top = Math.max(...v), w = rng.pick([0, 1, 2, 3, 4].filter(i => p[i + 1] !== p[i])), bad = p[w] + rng.pick([-3, -2, -1, 1, 2, 3].filter(k => p[w] + k >= 1 && p[w] + k <= 6 && p[w] + k !== p[w + 1] && p[w] + k !== 2 * p[w + 1] - p[w])), drawn = v.map((y, i) => i === w ? bad * u : y), k = rng.int(0, 5), gap = Math.abs(v[w + 1] - v[w]), from = w
  const q1 = item(`第 2 步。縱軸一格代表 ${u} ${ctx.unit}。「${ctx.xt(xs[k])}：${v[k]} ${ctx.unit}」這個點，要畫在從 0 往上數第幾格的高度？寫整數。`, [
    S('看一格代表多少', `一格代表 ${u} ${ctx.unit}。`, I(u), '這個數寫在題目裡。', '縱軸一格代表多少？'),
    S('看數量裡有幾格', `${v[k]} ÷ ${u} = ${v[k] / u}。`, I(v[k] / u), '用數量除以一格代表的數量。')],
  R(1, '畫這個點時，橫的方向要對準哪裡？', [`橫軸上的${ctx.xt(xs[k])}`, '橫軸的最左邊', `橫軸上的第 ${v[k] / u} 格`], `點要畫在它的時間的正上方。這個點是${ctx.xt(xs[k])}的紀錄，所以對準橫軸上的${ctx.xt(xs[k])}。`),
  ['每往上一格，數量就多一格代表的量。', '看數量裡有幾個一格的量。'],
  [E('amount', '寫成數量', v[k], '這是數量。題目問的是第幾格。', 1), E('one_more', '多數了一格', v[k] / u + 1, '從零往上數。第一條格線是第一格。', 1), E('grid', '寫成一格代表的量', u, '這是一格代表的量。還要看數量裡有幾格。', 1)])
  const q2 = item(`第 3 步。小安畫好了這張折線圖，但是有一個點畫錯了。對照情境裡的紀錄，畫錯的是哪一個點？寫出它的${ctx.xq}。`, [
    S('一個一個對照，數出畫對的點', `${xs.filter((_, i) => i !== w).map(ctx.xt).join('、')}的點都和紀錄相同，一共 5 個。`, I(5), '每一個點都讀出高度，再和紀錄比。', '有幾個點的高度和紀錄相同？'),
    S('寫出畫錯的點', `${ctx.xt(xs[w])}的紀錄是 ${v[w]}，圖上畫在 ${bad * u}。`, I(xs[w]), '高度和紀錄不同的那一個點，它在橫軸的哪裡？')],
  R(1, '找到畫錯的點以後，要怎麼改？', ['移好那個點，重畫兩邊的線', '只把那個點擦掉，線不用動', '把整條折線往上或往下平移'], '只有一個點的高度錯了。把它移到正確的高度，連到它的兩段線也要跟著重畫，其他的點不用動。'),
  ['照順序，把每一個點的高度讀出來。', '每讀一個，就和紀錄裡同一個時間的數量比一比。'],
  [E('next_point', '寫成後一個點', xs[w + 1], '這個點的高度和紀錄相同。再對一次旁邊的點。', 1), w > 0 && E('previous_point', '寫成前一個點', xs[w - 1], '這個點的高度和紀錄相同。再對一次旁邊的點。', 1), E('drawn_value', '寫成圖上的數量', bad * u, '這是圖上那個點的高度。題目問它在橫軸的哪裡。', 1)], chart(ctx, xs, drawn))
  const q3 = item(`第 4 步。把畫錯的點改正以後，折線圖就和紀錄相同了。從${ctx.xt(xs[from])}到${ctx.xt(xs[from + 1])}，數量改變了多少？寫整數，不用寫單位。`, [
    S(`讀出${ctx.xt(xs[from])}的數量`, `${ctx.xt(xs[from])}是 ${v[from]}。`, I(v[from]), '看紀錄，或看改正以後的圖。', `${ctx.xt(xs[from])}的數量是多少？`),
    S('和下一次相減', `${ctx.xt(xs[from + 1])}是 ${v[from + 1]}。${Math.max(v[from], v[from + 1])} − ${Math.min(v[from], v[from + 1])} = ${gap}。`, I(gap, ctx.unit), '兩次的數量，大的減去小的。')],
  R(1, '如果沒有改正那個點，這一題的答案會受影響嗎？', ['會，這一段連著畫錯的點', '不會，畫錯的點不影響任何一段', '不會，因為全部只有一個點畫錯'], `這一段線連著${ctx.xt(xs[w])}的點。那個點的高度錯了，從圖上讀出來的改變量也會跟著錯。`),
  ['用紀錄裡的數量來算。', '兩次的數量，大的減去小的。'],
  [E('wrong_point', '用畫錯的高度去算', Math.abs(bad * u - v[w + 1]), '這是用畫錯的高度算的。要用改正以後的數量。', 0), E('sum', '兩個數量相加', v[from] + v[from + 1], '改變了多少是相差，不是合起來。', 1), E('one_value', '只寫了一個數量', v[from + 1], '這是其中一次的數量。還要和另一次相減。', 1)])
  return { params: { ...D.params, w, bad, k }, context: `${ctx.what}，紀錄如下：${record(ctx, xs, v)}。小安要把這份紀錄畫成折線圖。`, items: [
    [2, gridItem(`第 1 步。紀錄裡的數量依序是 ${v.join('、')}。方格紙的縱軸從 0 開始，最多只能畫 6 格。縱軸一格代表多少最合適？要符合三件事：全部的點都畫得進去；每個點都剛好在格線上；折線盡量畫得高。`, ctx, u, v,
      R(0, '為什麼要先找最大的數？', ['它畫得進去，其他的也可以', '最大的數一定要畫在正中間', '最大的數就是一格代表的量'], `最大的數是 ${top}。只要 ${top} 沒有超過最上面一格，比它小的數也都畫得進去。`))],
    [2, q1], [2, q2], [1, q3]] }
})
export const unit = U
