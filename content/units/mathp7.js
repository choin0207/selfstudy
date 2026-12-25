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
init('mathp7', 7, '三視圖', '看小正方體堆成的立體，找出前視圖、上視圖、右視圖和左視圖，再由視圖推回立體有幾個方塊。', ['由立體看出視圖', '由視圖推回立體'], ['S-7-2'], [
  { up: '要分清楚左視圖和右視圖的左右，或在幾個立體裡找出符合的一個。', down: '先做只問前視圖有幾個正方形的題目。' },
  { up: '只給前視圖和上視圖，要找出方塊最多和最少的堆法。', down: '先做看俯視表把方塊加起來的題目。' }])

const range = (lo, hi) => Array.from({ length: Math.max(0, hi - lo + 1) }, (_, i) => i + lo)
const sum = a => a.reduce((x, y) => x + y, 0)
const CNUM = '零一二三四五六七八九'
// Chinese numeral for 0..99: used in alt text, hints and messages so they never repeat an answer in digits.
const cn = n => n < 10 ? CNUM[n] : n < 20 ? '十' + (n % 10 ? CNUM[n % 10] : '') : CNUM[Math.floor(n / 10)] + '十' + (n % 10 ? CNUM[n % 10] : '')
const RN = R => R === 2 ? ['後排', '前排'] : ['後排', '中排', '前排']
const CNAME = C => C === 2 ? ['左', '右'] : ['左', '中', '右']
// H[r][c]: pile height; row 0 is the back row, column 0 is the left column.
const front = H => H[0].map((_, c) => Math.max(...H.map(r => r[c])))
const left = H => H.map(r => Math.max(...r)) // back row first
const right = H => left(H).reverse() // front row first
const topN = H => H.flat().filter(v => v).length
const total = H => sum(H.flat())
const tuples = (n, vals) => n ? tuples(n - 1, vals).flatMap(t => vals.map(v => [...t, v])) : [[]]
// Columns never get taller toward the front, so every pile of the drawing can be read from the front right.
const colsOf = R => tuples(R, [0, 1, 2, 3]).filter(t => t[0] > 0 && t.every((v, i) => !i || v <= t[i - 1]))
const pool = (R, C) => tuples(C, colsOf(R)).map(cs => range(0, R - 1).map(r => cs.map(col => col[r])))
  .filter(H => H.every(row => row.some(v => v)) && Math.max(...H.flat()) >= 2 && new Set(H.flat()).size > 1)
const P22 = pool(2, 2), P23 = pool(2, 3), P32 = pool(3, 2), P33 = pool(3, 3), ALL = [...P22, ...P23, ...P32, ...P33]
const NOTE = '每一疊都從桌面往上疊，中間沒有空洞。'
const pileText = (H, f = cn) => H.map((row, r) => `${RN(H.length)[r]}由左到右疊 ${row.map(f).join('、')} 個`).join('；')
const stackAlt = H => pileText(H).replace(/ /g, '')
const stackFig = (H, lead = '小正方體堆成的立體。') => ({ type: 'solid', alt: `${lead}${stackAlt(H)}。`, data: { solids: [{ shape: 'stack', heights: H }] } })
const colCells = hs => x0 => hs.flatMap((h, i) => range(0, h - 1).map(y => [x0 + i, y]))
const topCells = F => x0 => F.flatMap((row, r) => row.flatMap((v, c) => v ? [[x0 + c, F.length - 1 - r]] : []))
// Several views side by side, each in its own thick frame with its name below (figure type views).
// A view is given as grid cells [x, y] (y up, from 0); the top view gets 後 / 前 marks.
const viewsFig = (alt, views) => {
  const drawn = views.map(([name, cells]) => [name, cells(0)]), depth = views.some(([name]) => name === '上視圖')
  // each frame is as wide and as high as its own view
  const table = cs => { const w = Math.max(...cs.map(p => p[0])) + 1, h = Math.max(...cs.map(p => p[1])) + 1; return range(0, h - 1).map(r => range(0, w - 1).map(x => cs.some(p => p[0] === x && p[1] === h - 1 - r) ? 1 : 0)) }
  return { type: 'views', alt: `${alt}${depth ? '上視圖的上面標「後」，下面標「前」。' : ''}`, data: { views: drawn.map(([name, cs]) => ({ name, cells: table(cs) })), ...(depth && { depth: true }) } }
}
const highText = hs => `由左到右各行高${hs.map(cn).join('、')}格`
const topText = F => F.map((row, r) => `${RN(F.length)[r]}有方塊的位置是${row.map((v, c) => v ? CNAME(row.length)[c] : null).filter(Boolean).join('、')}`).join('；')
const tableFig = H => ({ type: 'table', data: [['位置', ...CNAME(H[0].length)], ...H.map((row, r) => [RN(H.length)[r], ...row.map(String)])], alt: '俯視表。每一格的數字，是那個位置疊了幾個小正方體。' })
const TABLE = '表格是從上面往下看的紀錄，叫俯視表：每一格的數字，是那個位置疊了幾個小正方體。'
const EX = [[3, 1, 1], [1, 1, 0]]

K('三視圖：從三個方向看', ['同一個立體，從不同方向看，形狀不一樣。', '從正前面看的圖叫前視圖，從正上面往下看的叫上視圖，從右邊、左邊看的叫右視圖、左視圖。', '前視圖、上視圖，加上右視圖或左視圖，合稱三視圖。'],
  ['一個罐頭是圓柱，直立放在桌上。它的上視圖和前視圖各是什麼形狀？', '從正上面只看得到圓形的蓋子。從正前面看，輪廓的上下左右都是直線，是長方形。',
    '上視圖是圓形，前視圖是長方形', ['上視圖是長方形，前視圖是圓形', '兩個方向寫反了。從上面往下看，看到的是圓形的蓋子。'], ['兩個都是圓形', '從正前面看不到圓形的蓋子，只看到直直的輪廓。'], ['兩個都是長方形', '從正上面往下看，看到的是圓形的蓋子。']],
  { figure: stackFig(EX) })
K('前視圖：每一行看最高的', ['從前面看小正方體堆成的立體，同一行前後幾疊會重疊在一起。', '所以每一行只看得到最高的那一疊。', '前視圖每一行畫幾格，就看那一行最高的一疊有幾層。'],
  ['某一行的後面疊 2 層，前面疊 3 層。前視圖的這一行要畫幾格？', '前後兩疊重疊在一起，只看得到最高的 3 層，所以畫 3 格。',
    '3 格', ['5 格', '前後兩疊重疊在一起，不能相加。'], ['2 格', '前面那一疊比較高，有 3 層。要看最高的一疊。'], ['1 格', '這一行最高有 3 層，每一層畫一格。']],
  { figure: stackFig(EX), steps: ['左邊那一行：後排 3 層、前排 1 層，最高 3 層，畫 3 格。', '中間那一行最高 1 層。右邊那一行後排 1 層、前排沒有，最高 1 層。', '前視圖由左到右是 3 格、1 格、1 格，一共 5 個正方形。'] })
K('右視圖和左視圖：左右別畫反', ['站在立體的右邊看，立體的前排在你的左手邊，後排在右手邊。', '所以右視圖由左到右是前排到後排，每一行畫那一排最高的層數。', '左視圖剛好左右相反：由左到右是後排到前排。'],
  ['一個立體有前後兩排。前排最高 1 層，後排最高 3 層。右視圖由左到右是什麼？', '站在右邊看，前排在左手邊。所以左邊畫前排的 1 格，右邊畫後排的 3 格。',
    '左邊 1 格，右邊 3 格', ['左邊 3 格，右邊 1 格', '這是左視圖。站在右邊看的時候，前排在左手邊。'], ['只有一行，高 4 格', '前排和後排是不同的兩行，不能疊在一起相加。'], ['左邊 3 格，右邊 3 格', '前排最高只有 1 層，那一行只畫 1 格。']],
  { figure: viewsFig('並排兩個視圖。右視圖：左邊一行高一格，右邊一行高三格。左視圖：左邊一行高三格，右邊一行高一格。', [['右視圖', colCells([1, 3])], ['左視圖', colCells([3, 1])]]),
    steps: ['圖中的立體：後排最高 3 層，前排最高 1 層。', '右視圖由左到右是前排、後排：1 格、3 格。', '左視圖由左到右是後排、前排：3 格、1 格。'] })
K('上視圖和俯視表', ['上視圖只畫出哪些位置有方塊，看不出每一疊有幾層。', '在上視圖的每一格寫上層數，就是俯視表。', '俯視表記下了每一疊的位置和層數，可以用它算出前視圖、右視圖和方塊的總數。'],
  ['兩個立體的上視圖一模一樣。它們用的小正方體一樣多嗎？', '上視圖只告訴我們哪些位置有方塊。同一個位置可以疊 1 層，也可以疊 3 層，所以個數可能不同。',
    '不一定，每一疊的層數可以不同', ['一樣多，因為最底層的方塊一樣多', '最底層一樣多，但是上面幾層可以不同。'], ['一樣多，上視圖的格數就是方塊的個數', '上視圖的格數只是最底層的個數。'], ['不一樣多，因為上視圖看不到層數', '看不到層數，只能說不確定。兩個立體也可能剛好一樣多。']],
  { figure: tableFig(EX) })
K('由視圖推回立體：最多和最少', ['只有前視圖和上視圖時，符合的立體可能不只一種。', '最多：上視圖的每一格，都疊到那一行的最高層數。', '最少：每一行只留一疊疊到最高，那一行其他的格子各放 1 個。', '看建築圖時，就是在做這件事。'],
  ['前視圖某一行高 3 格。上視圖的這一行有 2 格。這一行最少有幾個方塊？', '一疊要疊到 3 層，前視圖才會有 3 格。另一格至少要有 1 個，上視圖才看得到。3 + 1 = 4。',
    '4 個', ['6 個', '這是最多的堆法：兩格都疊 3 層。'], ['3 個', '上視圖這一行有 2 格。另一格也至少要有 1 個方塊。'], ['2 個', '只有 2 個方塊時，這一行最高不到 3 層。']],
  { steps: ['前視圖由左到右高 2 格、1 格。上視圖的左行有 2 格，右行有 1 格。', '最多：左行兩格都疊 2 層，右行 1 層，2 + 2 + 1 = 5 個。', '最少：左行一格 2 層、另一格 1 層，右行 1 層，2 + 1 + 1 = 4 個。'] })

// ---------- skill 1: from the solid to its views ----------
T('s1.d1', 1, 1, false, rng => {
  const k = rng.int(0, ALL.length - 1), H = ALL[k], f = front(H), n = sum(f)
  return { params: { k }, ...item(`圖中的立體是用一樣大的小正方體堆成的。${NOTE}從正前面看這個立體，畫出前視圖。前視圖一共有幾個正方形？寫整數。`, [
    S('找出最左邊那一行最高的一疊', `從前面看，同一行前後幾疊重疊在一起，只看得到最高的一疊。最左邊那一行最高 ${f[0]} 層。`, I(f[0]), '同一行裡，前後幾疊互相重疊。找最高的那一疊。', '最左邊那一行，最高的一疊有幾層？'),
    S('把每一行最高的層數加起來', `由左到右，各行最高是 ${f.join('、')} 層。${f.join(' + ')} = ${n}，前視圖有 ${n} 個正方形。`, I(n, '個'))],
  R(0, '從前面看，同一行前後有好幾疊。為什麼只算最高的那一疊？', ['矮的幾疊被最高的那一疊擋住', '後排的方塊離得遠，前視圖不用畫', '前排的方塊看起來比較大'], '從正前面看，同一行的方塊前後對齊。矮的那幾疊，每一格都和最高那一疊的某一格重疊，所以不會多出新的正方形。'),
  ['前視圖是從正前面看到的樣子。', '每一行只看最高的那一疊有幾層。', '把每一行最高的層數加起來。'],
  [E('all_cubes', '把全部的方塊都算進去', total(H), '這是全部小正方體的個數。前後重疊的方塊，在前視圖上只算一格。', 1),
    E('top_view', '算成上視圖', topN(H), '這是從上面往下看的格數。題目問的是從前面看。', 0),
    E('right_view', '算成右視圖', sum(right(H)), '這是從右邊看的格數。前視圖要看每一「行」最高的一疊。', 0),
    E('front_row', '只看最前排', sum(H.at(-1)), '這只是最前面那一排的方塊。後排比較高的方塊，從前面也看得到。', 0)], stackFig(H)) }
})
const D2A = P33.filter(H => H.every(row => row.filter(v => v).length >= 2))
T('s1.d2.a', 1, 2, false, rng => {
  const k = rng.int(0, D2A.length - 1), p = rng.int(0, 2), H = D2A[k], rv = right(H), r = 2 - p, pos = ['最左邊', '中間', '最右邊'][p], row = RN(3)[r]
  return { params: { k, p }, ...item(`圖中的立體是用一樣大的小正方體堆成的，有前排、中排、後排。${NOTE}站在立體的正右邊看，畫出右視圖。右視圖${pos}那一行有幾個正方形？寫整數。`, [
    S('判斷這一行是立體的哪一排', `站在右邊看，前排在左手邊，後排在右手邊。右視圖由左到右是前排、中排、後排。${pos}那一行是${row}。`, C(['前排', '中排', '後排'], p), '想像自己站在立體的右邊，面向立體。立體的前面在你的哪一隻手那邊？', `右視圖${pos}那一行，是立體的哪一排？`),
    S('找出這一排最高的一疊', `${row}由左到右疊 ${H[r].join('、')} 個，最高 ${rv[p]} 層。這一行有 ${rv[p]} 個正方形。`, I(rv[p], '個'))],
  R(0, '站在立體的右邊看。為什麼前排會出現在右視圖的左邊？', ['面向立體時，立體的前面在左手邊', '畫視圖的時候，習慣把前排畫在最左邊', '前排比較矮，矮的要畫在左邊'], '站在右邊、面向立體，你的左手邊就是立體的前面。所以右視圖由左到右是前排到後排。'),
  ['先想像自己站在立體的右邊。', '右視圖由左到右，是立體的前排到後排。', '找到對應的那一排，看那一排最高的一疊。'],
  [E('mirrored', '左右看反了', rv[2 - p], '左右看反了。站在右邊看的時候，前排在左手邊。', 0),
    E('row_sum', '把整排加起來', sum(H[r]), '同一排的幾疊重疊在一起，只算最高的一疊，不能相加。', 1),
    E('front_view', '看成前視圖', front(H)[p], '這是前視圖的那一行。右視圖要看的是「排」，不是「行」。', 0),
    E('nearest', '只看最靠右的一疊', H[r][2], '最靠右的那一疊不是這一排最高的。後面更高的方塊也看得到。', 1)], stackFig(H)) }
})
const SCENES = [
  { place: '百貨公司的櫥窗裡', thing: '禮物盒', who: '店員', job: '要拍三張照片做海報' },
  { place: '園遊會的攤位上', thing: '紙箱', who: '班長', job: '要拍三張照片畫設計圖' },
  { place: '美術教室的展示台上', thing: '木塊', who: '老師', job: '要拍三張照片當寫生的參考' }]
T('s1.d2.b', 1, 2, true, rng => {
  const i = rng.int(0, 2), pl = rng.pick([P23, P32, P33]), k = rng.int(0, pl.length - 1), H = pl[k], sc = SCENES[i], a = sum(front(H)), b = sum(right(H)), c = topN(H)
  return { params: { i, R: H.length, C: H[0].length, k }, ...item(`${sc.place}，${sc.who}把一樣大的正方體${sc.thing}堆成圖中的樣子。${NOTE}${sc.who}${sc.job}：從正前面、正右邊、正上面各拍一張。三張照片裡，一共看得到幾個正方形的面？寫整數。`, [
    S('算出前視圖的正方形', `每一行看最高的一疊：${front(H).join(' + ')} = ${a}。`, I(a), '從前面看，每一行只算最高的那一疊。', '從正前面拍的照片裡，有幾個正方形？'),
    S('算出右視圖的正方形', `每一排看最高的一疊：${right(H).join(' + ')} = ${b}。`, I(b), '從右邊看，每一排只算最高的那一疊。', '從正右邊拍的照片裡，有幾個正方形？'),
    S('算出上視圖的正方形', `有${sc.thing}的位置都算一格，一共 ${c} 格。`, I(c), '從上面看，每一個有東西的位置算一格。', '從正上面拍的照片裡，有幾個正方形？'),
    S('三張照片加起來', `${a} + ${b} + ${c} = ${a + b + c}。`, I(a + b + c, '個'))],
  R(2, `從正上面拍的照片，為什麼每一個位置只算一格？`, ['同一疊只看得到最上面那一個', `因為上面的${sc.thing}比下面的小`, `因為每個位置本來就是放一個${sc.thing}`], `從正上面往下看，同一疊的${sc.thing}上下重疊，只看得到最上面那一個的頂面。所以不管疊幾層，都只算一格。`),
  ['三個方向分開算，最後再相加。', '前面看「行」，右邊看「排」，都只算最高的一疊。', '上面看的是有幾個位置放了東西。'],
  [E('all_cubes', '寫成全部的個數', total(H), `這是${sc.thing}的總數。題目問的是三張照片裡看得到的正方形。`, 3),
    E('no_top', '沒有加上視圖', a + b, '這只有前面和右邊兩張照片。上面那一張也要加進去。', 3),
    E('triple_front', '以為三張一樣', 3 * a, '三個方向看到的正方形不一定一樣多，要分開算。', 1),
    E('front_only', '只算前視圖', a, '這只是從前面拍的那一張。還有右邊和上面兩張。', 3)], stackFig(H, `正方體${sc.thing}堆成的立體。`)) }
})
// Options whose truth changes with the seed: each false option is swapped in for the last true one to build the error rows.
const swapErrors = (truth, notes) => {
  const yes = truth.flatMap((t, i) => t ? [i] : [])
  return truth.flatMap((t, j) => t ? [] : [E('pick' + j, notes[j][0], [...yes.slice(0, -1), j].sort((x, y) => x - y), notes[j][1], notes[j][2])])
}
// Statements that compare counts, so no option spells out a number the earlier steps ask for. v picks the wording of the first three.
const d2cTruth = (H, v) => { const f = sum(front(H)), rv = right(H), nt = topN(H), tot = total(H); return [v & 1 ? f < nt : f > nt, v & 2 ? rv[0] < rv.at(-1) : rv[0] > rv.at(-1), !(v & 4), true, f === tot] }
const D2C = [...P32, ...P33].filter(H => right(H)[0] !== right(H).at(-1) && topN(H) < total(H))
  .flatMap(H => range(0, 7).filter(v => { const n = d2cTruth(H, v).filter(Boolean).length; return n >= 2 && n <= 4 }).map(v => [H, v]))
T('s1.d2.c', 1, 2, false, rng => {
  const k = rng.int(0, D2C.length - 1), [H, v] = D2C[k], f = front(H), rv = right(H), nf = sum(f), nt = topN(H), tot = total(H), last = rv.at(-1)
  const o = [`前視圖的正方形比上視圖${v & 1 ? '少' : '多'}`, `右視圖最左邊那一行比最右邊那一行${v & 2 ? '矮' : '高'}`, v & 4 ? '上視圖的正方形和小正方體的總數一樣多' : '上視圖的正方形比小正方體的總數少',
    '左視圖和右視圖的正方形一樣多', '前視圖的正方形個數等於小正方體的總數']
  const truth = d2cTruth(H, v)
  const cmp = (a, b) => a > b ? '比較多' : a < b ? '比較少' : '一樣多'
  return { params: { k }, ...item(`圖中的立體是用一樣大的小正方體堆成的。${NOTE}下面哪些說法是對的？選出全部。`, [
    S('算出前視圖的正方形', `每一行看最高的一疊：${f.join(' + ')} = ${nf}。`, I(nf), '從前面看，每一行只算最高的那一疊。', '前視圖一共有幾個正方形？'),
    S('找出右視圖最左邊那一行', `右視圖最左邊是前排。前排最高 ${rv[0]} 層，所以那一行有 ${rv[0]} 個正方形。`, I(rv[0]), '站在右邊看，前排在左手邊。看前排最高的一疊。', '右視圖最左邊那一行有幾個正方形？'),
    S('數出上視圖的正方形', `有方塊的位置有 ${nt} 個，上視圖有 ${nt} 個正方形。`, I(nt), '每一個有方塊的位置算一格，不管疊了幾層。', '上視圖一共有幾個正方形？'),
    S('一句一句判斷，選出對的說法', `前視圖 ${nf} 個，上視圖 ${nt} 個，前視圖${cmp(nf, nt)}。右視圖最左邊是前排，高 ${rv[0]} 格；最右邊是後排，高 ${last} 格。這個立體有 ${tot} 個小正方體，比上視圖的 ${nt} 個正方形多${nf === tot ? `，和前視圖的 ${nf} 個一樣多` : `，也比前視圖的 ${nf} 個多`}。左視圖和右視圖只是左右相反，正方形一樣多。`, M(o, truth.flatMap((t, i) => t ? [i] : [])))],
  R(3, '左視圖和右視圖的正方形個數，為什麼一樣多？', ['兩個圖只是左右相反', '因為立體的左半邊和右半邊堆得一樣高', '左邊和右邊看到的，是最靠外面的那一疊'], '從左邊看和從右邊看，每一排最高的層數都相同，只是前排、後排的左右位置對調。所以正方形一樣多。'),
  ['先把前視圖、右視圖、上視圖的正方形個數各自算出來。', '右視圖的最左邊是立體的前排。', '上視圖只看位置，不看層數。'],
  swapErrors(truth, [['前視圖和上視圖比錯', '有一句把前視圖和上視圖的大小關係說錯了：兩個圖的正方形個數要各自算出來再比。另外還有一句對的沒有選到。', 0],
    ['右視圖左右看反', '有一句把右視圖的左右說反了：站在右邊看，最左邊是前排。另外還有一句對的沒有選到。', 1],
    ['上視圖算成總數', '有一句把上視圖的格數說成方塊的總數了：上視圖每個位置只算一格。另外還有一句對的沒有選到。', 2], null,
    ['前視圖當成總數', '前後重疊的方塊，在前視圖上只算一格，所以前視圖的正方形比方塊的總數少。另外還有一句對的沒有選到。', 3]]), stackFig(H)) }
})
const mirror = H => H.map(row => [...row].reverse())
const same = (a, b) => a.join() === b.join()
const D3A = P23.filter(H => !same(front(H), [...front(H)].reverse()))
const LETTERS = ['甲', '乙', '丙', '丁'], SOLID = LETTERS.map(x => '立體' + x)
T('s1.d3.a', 1, 3, false, rng => {
  const k = rng.int(0, D3A.length - 1), A = D3A[k], f = front(A), rev = [...f].reverse()
  // third arrangement of the same three heights (it exists because f is not a palindrome)
  const third = [[f[0], f[2], f[1]], [f[1], f[0], f[2]], [f[1], f[2], f[0]], [f[2], f[0], f[1]]].find(t => !same(t, f) && !same(t, rev))
  const Cs = P23.filter(H => same(front(H), third)), others = P23.filter(H => ![f, rev, third].some(t => same(front(H), t)) && total(H) === total(A))
  const rest = others.length ? others : P23.filter(H => ![f, rev, third].some(t => same(front(H), t)))
  const kinds = rng.shuffle(['A', 'B', 'C', 'D']), shapes = { A, B: mirror(A), C: rng.pick(Cs), D: rng.pick(rest) }, at = kinds.indexOf('A')
  const list = kinds.map(x => shapes[x]), firstOk = list.filter(H => front(H)[0] === f[0]).length
  const note = { B: ['左右相反的立體', '這個立體的前視圖左右相反了。從最左邊那一行開始對照。'], C: ['格數相同但位置不同', '這個立體的前視圖，三行的高度順序不一樣。一行一行對照。'], D: ['高度不符的立體', '這個立體有一行最高的層數和題目說的不一樣。一行一行對照。'] }
  const fig = { type: 'solid', alt: `四個小正方體堆成的立體，都有前後兩排。${list.map((H, i) => `${LETTERS[i]}：${stackAlt(H)}`).join('。')}。`, data: { solids: list.map((H, i) => ({ shape: 'stack', heights: H, name: LETTERS[i] })) } }
  return { params: { k, kinds: kinds.join(''), c: shapes.C.flat().join(''), d: shapes.D.flat().join('') }, ...item(`圖中有甲、乙、丙、丁四個立體，都是用一樣大的小正方體堆成的。${NOTE}其中一個立體的前視圖，由左到右三行的高度是 ${f.join(' 格、')} 格。是哪一個立體？`, [
    S('先對照最左邊那一行', `前視圖最左邊那一行高 ${f[0]} 格，所以立體最左邊那一行，最高的一疊要有 ${f[0]} 層。符合的立體有 ${firstOk} 個：${list.flatMap((H, i) => front(H)[0] === f[0] ? [LETTERS[i]] : []).join('、')}。`, I(firstOk), '每個立體都看最左邊那一行，找出最高的一疊有幾層，再和題目比。', `最左邊那一行最高剛好 ${f[0]} 層的立體有幾個？`),
    S('再對照中間和右邊兩行，選出立體', `${LETTERS[at]}的三行最高是 ${f.join('、')} 層，和前視圖相同。`, C(SOLID, at))],
  R(1, '只對照最左邊那一行就選答案，可以嗎？', ['不行，其他兩行的高度也要相同', '可以，最左邊那一行相同，前視圖就相同', '不行，還要另外比方塊的總數'], '前視圖有三行，三行的高度都相同才是同一個前視圖。最左邊那一行相同的立體可能不只一個。'),
  ['前視圖每一行的高度，是立體那一行最高的層數。', '每個立體都由左到右寫出三行最高的層數。', '三行都和題目相同的才是答案。'],
  kinds.flatMap((x, i) => x === 'A' ? [] : [E(x === 'B' ? 'mirrored' : x === 'C' ? 'reordered' : 'other', note[x][0], i, note[x][1], x === 'D' ? 1 : 0)]), fig) }
})
const D3B = P33.filter(H => { const t = [left(H), right(H), front(H), H.map(r => r[0])].map(x => x.join()); return new Set(t).size === 4 })
const STORES = [
  { place: '賣場的倉庫', thing: '紙箱', who: '管理員' },
  { place: '圖書館的地下室', thing: '書箱', who: '館員' },
  { place: '體育器材室', thing: '軟墊方塊', who: '體育老師' }]
T('s1.d3.b', 1, 3, true, rng => {
  const i = rng.int(0, 2), k = rng.int(0, D3B.length - 1), H = D3B[k], st = STORES[i], lv = left(H), t = a => a.join(' 格、') + ' 格'
  const o = [t(lv), t(right(H)), t(front(H)), t(H.map(r => r[0]))]
  return { params: { i, k }, ...item(`${st.place}裡，一樣大的正方體${st.thing}堆成圖中的樣子，有前排、中排、後排。${NOTE}${st.who}站在這堆${st.thing}的正左邊看。他看到的左視圖，由左到右三行的高度是多少？`, [
    S('判斷左視圖最左邊是哪一排', '站在左邊、面向立體，立體的後排在左手邊，前排在右手邊。左視圖由左到右是後排、中排、前排。', C(['後排', '中排', '前排'], 0), '想像自己站在立體的左邊，面向立體。立體的後面在你的哪一隻手那邊？', '左視圖最左邊那一行，是立體的哪一排？'),
    S('找出後排最高的一疊', `後排由左到右疊 ${H[0].join('、')} 個，最高 ${lv[0]} 層。`, I(lv[0]), '同一排的幾疊重疊在一起，看最高的那一疊。', '後排最高的一疊有幾層？'),
    S('照後排、中排、前排的順序寫出高度', `中排最高 ${lv[1]} 層，前排最高 ${lv[2]} 層。左視圖由左到右是 ${t(lv)}。`, C(o, 0))],
  R(0, '左視圖和右視圖有什麼不同？', ['兩個圖左右相反', '左視圖比右視圖少了被擋住的那幾疊', '左視圖看「行」的高度，右視圖看「排」的高度'], '從左邊和從右邊看，每一排最高的層數相同。但是站的位置相反，所以前排、後排在圖上的左右位置也相反。'),
  ['先決定左視圖由左到右是哪幾排。', '站在左邊看，後排在左手邊。', '每一排都找最高的一疊，照順序寫下來。'],
  [E('right_view', '寫成右視圖', 1, '這是右視圖。站在左邊看的時候，後排在左手邊，左右要對調。', 0),
    E('front_view', '寫成前視圖', 2, '這是前視圖，看的是每一「行」。左視圖要看每一「排」最高的一疊。', 0),
    E('near_column', '只看最靠近的那一疊', 3, `這只是最靠左那一行的${st.thing}。同一排裡更高的${st.thing}，從左邊也看得到。`, 1)], stackFig(H, `正方體${st.thing}堆成的立體。`)) }
})
B('s1.b1', 1, 1, false, item('一個圓柱形的罐頭直立放在桌上。它的上視圖和前視圖各是什麼形狀？', [
  S('想像從正上面往下看', '從正上面只看得到圓形的蓋子，上視圖是圓形。', C(['圓形', '長方形', '三角形'], 0), '從正上面往下看，只看得到罐頭的蓋子。', '從正上面往下看罐頭，看到什麼形狀？'),
  S('再想像從正前面看，選出答案', '從正前面看，罐頭的輪廓上下左右都是直線，是長方形。', C(['上視圖是圓形，前視圖是長方形', '上視圖是長方形，前視圖是圓形', '上視圖和前視圖都是圓形', '上視圖和前視圖都是長方形'], 0))],
R(1, '罐頭的側面是彎的。為什麼前視圖的左右兩邊是直線？', ['視圖只畫從那個方向看到的輪廓', '罐頭轉到正面的時候，側面會變成平的', '彎的線不好畫，所以改用直線代替'], '視圖畫的是從那個方向看過去的輪廓。從正前面看，罐頭最左和最右的邊界是兩條直直的線。'),
['上視圖是從正上面往下看。', '前視圖是從正前面看，只看輪廓。'],
[E('swapped', '兩個方向寫反', 1, '兩個方向寫反了。從上面往下看，看到的是蓋子。', 0),
  E('both_round', '前視圖也當成圓', 2, '從正前面看不到蓋子的圓形，只看到直直的輪廓。', 1),
  E('both_rect', '上視圖也當成長方形', 3, '從正上面往下看，看到的是蓋子的形狀。', 0)]))
const ORDER3 = [[[2, 2], [2, 2]], [[3, 3], [0, 0]], [[2, 1], [2, 1]]]
B('s1.b2', 1, 2, false, item(`圖中有甲、乙、丙三個立體，都是用一樣大的小正方體堆成的。${NOTE}照前視圖的正方形個數，由少到多排列。`, [
  S('算出甲的前視圖', '甲的兩行最高都是 2 層：2 + 2 = 4。', I(4), '每一行只算最高的一疊，再把兩行相加。', '甲的前視圖有幾個正方形？'),
  S('算出乙的前視圖', '乙的兩行最高都是 3 層：3 + 3 = 6。', I(6), '每一行只算最高的一疊，再把兩行相加。', '乙的前視圖有幾個正方形？'),
  S('算出丙的前視圖，再排順序', '丙的兩行最高是 2 層和 1 層：2 + 1 = 3。由少到多是丙（3 個）、甲（4 個）、乙（6 個）。', O(['甲', '乙', '丙'], [2, 0, 1]))],
R(2, '乙和丙用的方塊一樣多，為什麼前視圖的正方形不一樣多？', ['丙前後重疊的方塊比較多', '因為乙的方塊比丙的方塊大', '乙只有一排，畫不出前視圖'], '乙的 6 個方塊都在後排，從前面全部看得到。丙的前排和後排一樣高，前後重疊，從前面只看得到 3 個。'),
['每個立體都先算前視圖：每一行只看最高的一疊。', '方塊的總數和前視圖的正方形個數是兩件事。'],
[E('descending', '排成由多到少', [1, 0, 2], '這是由多到少。題目要由少到多。', 2),
  E('by_total', '用方塊總數來排', [1, 2, 0], '這像是用方塊的總數在排。前後重疊的方塊，在前視圖上只算一格。', 2),
  E('by_total', '用方塊總數來排', [2, 1, 0], '這像是用方塊的總數在排。前後重疊的方塊，在前視圖上只算一格。', 2)],
{ type: 'solid', alt: `三個小正方體堆成的立體。${ORDER3.map((H, i) => `${LETTERS[i]}：${stackAlt(H)}`).join('。')}。`, data: { solids: ORDER3.map((H, i) => ({ shape: 'stack', heights: H, name: LETTERS[i] })) } }))
B('s1.b3', 1, 2, true, item(`小美用一樣大的小正方體堆出圖中的立體，有前後兩排。${NOTE}她畫的右視圖是：左邊那一行 3 格，右邊那一行 1 格。她的圖哪裡有問題？`, [
  S('找出前排最高的一疊', '前排由左到右疊 1、1 個，最高 1 層。後排疊 3、2 個，最高 3 層。', I(1), '只看前排，找最高的一疊。', '前排最高的一疊有幾層？'),
  S('判斷右視圖的左邊是哪一排', '站在右邊看，前排在左手邊。右視圖的左邊那一行是前排，要畫 1 格。', C(['前排', '後排'], 0), '想像自己站在立體的右邊，面向立體。', '右視圖左邊那一行，是立體的哪一排？'),
  S('和小美的圖比對，選出問題', '正確的右視圖是左邊 1 格、右邊 3 格。小美的圖左右相反了。', C(['前排和後排的左右畫反了', '她畫的其實是前視圖', '每一行都少畫了格子', '沒有問題，右視圖就是這樣'], 0))],
R(1, '小美畫出來的圖，其實是哪一個視圖？', ['左視圖', '上視圖', '前視圖'], '左視圖由左到右是後排、前排：3 格、1 格。這和小美畫的一樣，所以她畫成左視圖了。'),
['先分別找出前排和後排最高的一疊。', '再想：站在右邊看，哪一排在左手邊？'],
[E('front_view', '以為是前視圖', 1, '前視圖是左邊三格、右邊二格，和她畫的不一樣。', 2),
  E('missing', '以為少畫格子', 2, '兩行的格數都對，只是位置有問題。想想站在右邊時，哪一排在左手邊。', 1),
  E('no_error', '以為沒有錯', 3, '站在右邊看，前排在左手邊。前排最高只有一層。', 1)], stackFig([[3, 2], [1, 1]])))
B('s1.b4', 1, 3, false, item('關於小正方體堆成的立體，下面哪些說法是對的？選出全部。', [
  S('比較左視圖和右視圖', '兩個視圖每一行的高度相同，只是左右相反，所以正方形一樣多。', C(['個數相同，左右相反', '個數不同', '兩個圖一模一樣'], 0), '從左邊和右邊看，每一排最高的層數有沒有改變？', '同一個立體的左視圖和右視圖，有什麼關係？'),
  S('想一想在一疊上面再加一個方塊', '那個位置本來就有方塊，上視圖已經有那一格，不會多一格。', C(['上視圖不變', '上視圖多一格', '上視圖少一格'], 0), '上視圖只看哪些位置有方塊。', '在原有的一疊上面再加一個方塊，上視圖會怎樣？'),
  S('一句一句判斷，選出對的說法', '右視圖由左到右是前排到後排。前視圖把前後重疊的方塊算成一格，個數通常比方塊的總數少。', M(['同一個立體的左視圖和右視圖，正方形的個數相同', '前視圖每一行的格數，是那一行最高的層數', '前後有兩排的立體，前視圖的正方形個數就是方塊的總數', '在原有的一疊上面再加一個方塊，上視圖會多一格', '右視圖由左到右，依序是後排到前排'], [0, 1]))],
R(1, '在原有的一疊上面再加一個方塊，哪一個視圖可能改變？', ['前視圖和右視圖', '只有上視圖', '三個視圖都不變'], '加高以後，如果這一疊變成那一行或那一排最高的，前視圖或右視圖就會多一格。上視圖只看位置，不會變。'),
['一句一句檢查，可以想一個簡單的立體來試。', '前視圖和右視圖看最高的一疊，上視圖只看位置。'],
[E('total', '前視圖當成總數', [0, 2], '前後兩排都有方塊時，重疊的方塊在前視圖上只算一格。另外還有一句對的沒有選到。', 2),
  E('total', '前視圖當成總數', [1, 2], '前後兩排都有方塊時，重疊的方塊在前視圖上只算一格。另外還有一句對的沒有選到。', 2),
  E('top_grows', '以為上視圖變大', [0, 3], '那個位置本來就有方塊，上視圖不會多一格。另外還有一句對的沒有選到。', 1),
  E('top_grows', '以為上視圖變大', [1, 3], '那個位置本來就有方塊，上視圖不會多一格。另外還有一句對的沒有選到。', 1),
  E('right_order', '右視圖方向說反', [0, 4], '站在右邊看，前排在左手邊。另外還有一句對的沒有選到。', 2),
  E('right_order', '右視圖方向說反', [1, 4], '站在右邊看，前排在左手邊。另外還有一句對的沒有選到。', 2)]))

// ---------- skill 2: from the views back to the solid ----------
T('s2.d1', 2, 1, false, rng => {
  const pl = rng.pick([P23, P32, P33]), k = rng.int(0, pl.length - 1), H = pl[k], n = total(H), back = sum(H[0])
  return { params: { R: H.length, C: H[0].length, k }, ...item(`一個立體是用一樣大的小正方體堆成的。${TABLE}這個立體一共用了幾個小正方體？寫整數。`, [
    S('算出後排的個數', `後排：${H[0].join(' + ')} = ${back}。`, I(back), '把後排那一列的數字加起來。', '後排一共有幾個小正方體？'),
    S('把每一排的個數加起來', `${H.map(row => sum(row)).join(' + ')} = ${n}。`, I(n, '個'))],
  R(1, '俯視表格子裡的數字代表什麼？', ['那個位置疊了幾個方塊', '那個位置離前面有幾格遠', '從前面數過來是第幾行'], '俯視表是在上視圖的每一格寫上層數。數字是幾，那個位置就疊了幾個小正方體。'),
  ['每一格的數字是那個位置的方塊個數。', '把表格裡的數字全部加起來。'],
  [E('positions', '只數了有幾格', topN(H), '這是有方塊的位置數，也就是上視圖的格數。每個位置可能不只一個方塊。', 1),
    E('front_view', '每一行只取最大的', sum(front(H)), '這是前視圖的正方形個數。算總數時，每一格的數字都要加。', 1),
    E('no_front', '漏了前排', n - sum(H.at(-1)), '還有一排沒有加進去。每一排都要算。', 1)], tableFig(H)) }
})
T('s2.d2.a', 2, 2, false, rng => {
  const pl = rng.pick([P23, P32, P33]), k = rng.int(0, pl.length - 1), side = rng.int(0, 1), H = pl[k], f = front(H), rv = right(H)
  const hs = side ? rv : f, n = sum(hs), unit = side ? '排' : '行', first = side ? '前排' : '最左邊那一行', firstRow = side ? H.at(-1) : H.map(r => r[0])
  return { params: { R: H.length, C: H[0].length, k, side }, ...item(`一個立體是用一樣大的小正方體堆成的。${TABLE}這個立體的${side ? '右' : '前'}視圖一共有幾個正方形？寫整數。`, [
    S(`找出${first}最高的一疊`, `${first}的數字是 ${firstRow.join('、')}，最大的是 ${hs[0]}。${side ? '右' : '前'}視圖的這一行畫 ${hs[0]} 格。`, I(hs[0]), `看${first}的幾個數字，找最大的。`, `${first}最高的一疊有幾層？`),
    S(`把每一${unit}最大的數字加起來`, `每一${unit}最大的數字是 ${hs.join('、')}。${hs.join(' + ')} = ${n}。`, I(n, '個'))],
  R(1, side ? '算右視圖時，為什麼一排一排地找最大的數字？' : '算前視圖時，為什麼一行一行地找最大的數字？', side ? ['同一排的方塊，從右邊看會重疊', '因為右邊那一行的方塊最多', '因為俯視表的數字是一排一排寫下來的'] : ['同一行的方塊，從前面看會重疊', '最大的數字代表那一行有幾疊方塊', '因為俯視表是從最左邊那一行開始寫的'], side ? '從右邊看，同一排左右幾疊重疊在一起，只看得到最高的一疊。所以每一排取最大的數字。' : '從前面看，同一行前後幾疊重疊在一起，只看得到最高的一疊。所以每一行取最大的數字。'),
  [side ? '右視圖要看每一排（表格的每一橫列）。' : '前視圖要看每一行（表格的每一直行）。', `每一${unit}只取最大的數字。`, '把取出來的數字加起來。'],
  [E('all_cubes', '全部加起來', total(H), '這是方塊的總數。重疊的幾疊，在視圖上只算最高的一疊。', 1),
    E('other_view', '行和排弄反', sum(side ? f : rv), side ? '這是前視圖。右視圖要看每一排最大的數字。' : '這是右視圖。前視圖要看每一行最大的數字。', 0),
    E('top_view', '數成有幾格', topN(H), '這是上視圖的格數。題目問的視圖要看層數。', 1)], tableFig(H)) }
})
// Footprints (R x 3, every row and column used) with a front view; at least one column has 2 cells and height 2 or more.
const FOOT = [2, 3].flatMap(R => tuples(R * 3, [0, 1]).map(t => range(0, R - 1).map(r => t.slice(3 * r, 3 * r + 3)))
  .filter(F => F.every(row => row.some(v => v)) && [0, 1, 2].every(c => F.some(row => row[c]))))
const VIEWS = FOOT.flatMap(F => tuples(3, [1, 2, 3]).map(f => ({ F, f, cnt: [0, 1, 2].map(c => sum(F.map(row => row[c]))) })))
  .map(v => ({ ...v, nt: sum(v.cnt), max: sum(v.f.map((h, c) => h * v.cnt[c])), min: sum(v.f) + sum(v.cnt) - 3 })).filter(v => v.max - v.min >= 2 && Math.max(...v.f) >= 2)
const pairFig = v => viewsFig(`並排兩個視圖。左邊是前視圖：${highText(v.f)}。右邊是上視圖：${topText(v.F)}。`, [['前視圖', colCells(v.f)], ['上視圖', topCells(v.F)]])
const maxText = v => v.f.map((h, c) => `${CNAME(3)[c]}行 ${v.cnt[c]} 格，各疊 ${h} 層`).join('；')
const JOBS = [
  { lead: '貨運公司的倉庫裡堆著一樣大的正方體紙箱。司機只拿到兩張圖：前視圖和上視圖。', ask: '照這兩張圖，紙箱最多有幾個？', thing: '紙箱' },
  { lead: '積木比賽的題目卡上只印了兩張圖：前視圖和上視圖。參賽的人要用一樣大的小正方體堆出符合的立體。', ask: '符合題目卡的立體，最多用到幾個小正方體？', thing: '小正方體' },
  { lead: '搬家工人把一樣大的正方體收納箱堆在牆邊，再畫下前視圖和上視圖傳給屋主。', ask: '屋主照這兩張圖推算，收納箱最多有幾個？', thing: '收納箱' }]
T('s2.d2.b', 2, 2, true, rng => {
  const i = rng.int(0, 2), k = rng.int(0, VIEWS.length - 1), v = VIEWS[k], j = JOBS[i]
  return { params: { i, k }, ...item(`${j.lead}每一疊都從地面往上疊。${j.ask}寫整數。`, [
    S('數出上視圖最左邊那一行有幾格', `上視圖由左到右三行，分別有 ${v.cnt.join('、')} 格。最左邊那一行有 ${v.cnt[0]} 格。`, I(v.cnt[0]), '上視圖的一格，就是一個有東西的位置。只數最左邊那一行。', '上視圖最左邊那一行有幾格？'),
    S('每一格都疊到那一行的最高層數', `${maxText(v)}。${v.f.map((h, c) => `${v.cnt[c]} × ${h}`).join(' + ')} = ${v.max}。`, I(v.max, '個'))],
  R(1, `要讓${j.thing}最多，為什麼每一格都可以疊到那一行的最高層數？`, ['同一行疊得一樣高，前視圖不會變', '上視圖的格子越多，就能疊越高', '每一格本來是三層高'], '前視圖的每一行只畫最高的一疊。同一行其他幾疊只要不超過這個高度，前視圖就不變。所以最多的堆法是每一格都疊到最高。'),
  ['上視圖告訴你哪些位置有東西，前視圖告訴你每一行最高幾層。', '要最多，就讓每一個位置都疊到那一行的最高層數。', '一行一行算：格數乘以最高層數，再加起來。'],
  [E('least', '算成最少', v.min, '這是最少的堆法。題目問的是最多。', 1),
    E('front_only', '只算前視圖的格數', sum(v.f), '這只是前視圖的格數。每一行可能有不只一疊。', 0),
    E('all_tallest', '每格都疊到全圖最高', v.nt * Math.max(...v.f), '不是每一行都能疊到最高那一行的層數。每一行有自己的上限。', 1),
    E('add_views', '兩張圖的格數相加', sum(v.f) + v.nt, '兩張圖的格數不能直接相加。要一行一行算每一格能疊幾層。', 1)], pairFig(v)) }
})
const D2C2 = [...P23, ...P33]
T('s2.d2.c', 2, 2, false, rng => {
  const side = rng.int(0, 1), pl = side ? P33 : D2C2, k = rng.int(0, pl.length - 1), j = rng.int(0, 2), H = pl[k], hs = side ? right(H) : front(H)
  const drawn = hs.map((h, c) => c !== j ? h : h >= 2 ? h - 1 : h + 1), view = side ? '右視圖' : '前視圖', o = ['最左邊的一行', '中間的一行', '最右邊的一行', '三行都畫對了'], part = side ? ['前排', '中排', '後排'] : ['左邊那一行', '中間那一行', '右邊那一行']
  const col = c => side ? H[2 - c] : H.map(r => r[c])
  const st = c => S(`算出${part[c]}最高的層數`, `${part[c]}的幾疊是 ${col(c).join('、')} 層，最高 ${hs[c]} 層。`, I(hs[c]), `找出${part[c]}裡最高的一疊。`, `立體的${part[c]}，最高的一疊有幾層？`)
  const others = [0, 1, 2].filter(c => c !== j)
  return { params: { side, R: H.length, k, j }, ...item(`小美用一樣大的小正方體堆了一個立體：${pileText(H, String)}。她畫的${view}在圖裡，其中有一行的高度畫錯了。畫錯的是圖上的哪一行？`, [st(0), st(1), st(2),
    S('和小美的圖一行一行比對', `正確的${view}由左到右是 ${hs.join('、')} 格。小美畫的是 ${drawn.join('、')} 格，圖上${o[j]}不一樣。`, C(o, j))],
  R(3, side ? '右視圖中間那一行，要看立體的哪些方塊？' : '前視圖中間那一行，要看立體的哪些方塊？', side ? ['中排的每一疊', '中間那一行的每一疊', '只看中排最靠右的那一疊'] : ['中間那一行的每一疊', '中排的每一疊', '只看中間那一行最前面的一疊'], side ? '右視圖的一行對應立體的一排。中排的幾疊重疊在一起，取最高的。' : '前視圖的一行對應立體的一行。那一行前後幾疊重疊在一起，取最高的。'),
  [side ? '右視圖由左到右是前排、中排、後排。' : '前視圖的每一行，對應立體的每一行。', '先自己算出每一行應該畫幾格。', '再和圖上的格數一行一行比對。'],
  [E('right_column_' + others[0], '選到畫對的一行', others[0], `圖上${o[others[0]]}的高度沒有錯。自己算出每一行的高度，再比對一次。`, others[0]),
    E('right_column_' + others[1], '選到畫對的一行', others[1], `圖上${o[others[1]]}的高度沒有錯。自己算出每一行的高度，再比對一次。`, others[1]),
    E('no_error', '以為都畫對', 3, '有一行的格數，和立體那裡最高的層數不一樣。一行一行比對。', 3)],
  viewsFig(`小美畫的${view}，${highText(drawn)}。`, [[view, colCells(drawn)]])) }
})
const MINV = VIEWS.filter(v => v.min !== sum(v.f) && v.min !== v.nt)
T('s2.d3.a', 2, 3, false, rng => {
  const k = rng.int(0, MINV.length - 1), v = MINV[k]
  return { params: { k }, ...item('一個立體是用一樣大的小正方體堆成的，每一疊都從桌面往上疊。圖中是它的前視圖和上視圖。符合這兩張圖的立體，最少用了幾個小正方體？寫整數。', [
    S('數出上視圖一共有幾格', `上視圖由左到右三行，分別有 ${v.cnt.join('、')} 格，一共 ${v.nt} 格。每一格至少要有 1 個方塊。`, I(v.nt), '上視圖的一格，就是一個有方塊的位置。', '上視圖一共有幾格？'),
    S('每一行只留一疊疊到最高', `每一行挑一疊，疊到前視圖那一行的高度：${v.f.join(' + ')} = ${sum(v.f)}。其他的 ${v.nt - 3} 格各放 1 個。${sum(v.f)} + ${v.nt - 3} = ${v.min}。`, I(v.min, '個'))],
  R(1, '要讓方塊最少，為什麼每一行還是要有一疊疊到最高？', ['不然前視圖那一行會變矮', '因為每一行的方塊要一樣多', '最高的那一疊要擋住後面的方塊'], '前視圖每一行的高度，就是那一行最高的層數。如果沒有任何一疊疊到那個高度，前視圖就和題目不一樣了。'),
  ['上視圖的每一格，至少要有一個方塊。', '前視圖的每一行，至少要有一疊疊到那個高度。', '每一行：一疊疊到最高，其他的格子各放一個。'],
  [E('most', '算成最多', v.max, '這是最多的堆法。題目問的是最少。', 1),
    E('front_only', '只算前視圖的格數', sum(v.f), '這只夠每一行各有一疊。上視圖其他的格子，也至少要各放一個。', 1),
    E('floor_only', '只算上視圖的格數', v.nt, '這只有最底下一層。前視圖比較高的那幾行，還要往上疊。', 1),
    E('add_views', '兩張圖的格數相加', sum(v.f) + v.nt, '疊到最高的那一疊，最底下那一個已經算在上視圖的格數裡，不要重複算。', 1)], pairFig(v)) }
})
const KIDS = [
  { lead: '積木社的題目卡印著一個立體的前視圖和上視圖。', who: '小安', said: '他說自己剛好用了這麼多個小正方體' },
  { lead: '老師在黑板上貼了一個立體的前視圖和上視圖，請大家回家用方糖堆堆看。', who: '小美', said: '她在聯絡簿寫下用掉的方糖顆數' },
  { lead: '桌遊的任務卡上畫著一座方塊塔的前視圖和上視圖。', who: '小明', said: '他說他蓋的塔剛好用了這麼多個方塊' }]
T('s2.d3.b', 2, 3, true, rng => {
  const i = rng.int(0, 2), k = rng.int(0, VIEWS.length - 1), pat = rng.int(0, 2), v = VIEWS[k], kid = KIDS[i], mid = v.min + 1 + rng.int(0, v.max - v.min - 2)
  const nums = pat === 0 ? [v.min - 2, v.min - 1, v.min, v.max, v.max + 1] : pat === 1 ? [v.min - 1, v.min, mid, v.max, v.max + 1] : [v.min, mid, v.max, v.max + 1, v.max + 2]
  const truth = nums.map(n => n >= v.min && n <= v.max), o = nums.map(n => n + (kid.lead.includes('方糖') ? ' 顆' : ' 個'))
  const notes = nums.map(n => n < v.min ? ['比最少還少', '有一個個數太少：上視圖的每一格都要有方塊，前視圖的每一行也要夠高。另外還有一個可能的個數沒有選到。', 0] : ['比最多還多', '有一個個數太多：每一格最高只能疊到前視圖那一行的高度。另外還有一個可能的個數沒有選到。', 1])
  return { params: { i, k, pat, mid }, ...item(`${kid.lead}每一疊都從桌面往上疊。${kid.who}堆出了符合這兩張圖的立體，${kid.said}。下面哪些個數是可能的？選出全部。`, [
    S('算出最少要幾個', `每一行一疊疊到最高，其他格各 1 個：${sum(v.f)} + ${v.nt - 3} = ${v.min}。`, I(v.min), '每一行只留一疊疊到最高，其他的格子各放一個。', '符合兩張圖的立體，最少用幾個？'),
    S('算出最多能用幾個', `每一格都疊到那一行的最高層數：${v.f.map((h, c) => `${v.cnt[c]} × ${h}`).join(' + ')} = ${v.max}。`, I(v.max), '上視圖的每一格，都疊到前視圖那一行的高度。', '符合兩張圖的立體，最多用幾個？'),
    S('選出不比最少還少、不比最多還多的個數', `從最少的堆法開始，每次在還沒疊滿的位置加 1 個，兩張圖都不變。所以 ${v.min} 個到 ${v.max} 個都做得到。`, M(o, truth.flatMap((t, x) => t ? [x] : [])))],
  R(2, '最少和最多之間的每一個個數，為什麼都做得到？', ['可以在沒疊滿的位置一次加 1 個', '因為前視圖和上視圖的格數一樣多', '方塊可以改放到上視圖沒畫的位置'], '從最少的堆法開始，在還沒疊到那一行最高層數的位置加 1 個。那一行最高的層數不變，位置也沒有變多，所以兩張圖都不變。'),
  ['先算出最少和最多。', '最少：每一行一疊疊到最高，其他格各放一個。最多：每一格都疊到最高。', '在這兩個數之間的個數都做得到。'],
  swapErrors(truth, notes), pairFig(v)) }
})
B('s2.b1', 2, 1, false, item('只看一個立體的上視圖，可以確定下面哪一件事？', [
  S('想一想上視圖畫了什麼', '從正上面往下看，同一疊的方塊上下重疊，只看得到最上面那一個。', C(['每個位置最上面的那一個方塊', '每一疊的全部方塊', '每一行最高的那一疊'], 0), '從正上面往下看，同一疊裡看得到哪幾個方塊？', '上視圖畫出了每一疊的哪些方塊？'),
  S('選出可以確定的事', '上視圖的一格代表一個有方塊的位置，所以可以確定哪些位置有方塊。層數和總數都看不出來。', C(['哪些位置有方塊', '每一疊有幾層', '一共有幾個方塊', '整個立體有多高'], 0))],
R(1, '上視圖為什麼看不出每一疊有幾層？', ['同一疊的方塊上下重疊', '因為上視圖畫得比前視圖小', '最上面那一個方塊會比較大'], '從正上面往下看，同一疊的方塊上下重疊，不管疊幾層都只看到一個正方形。'),
['上視圖是從正上面往下看。', '同一疊不管幾層，從上面看都是一個正方形。'],
[E('layers', '以為看得出層數', 1, '從上面看，疊一層和疊三層都是一個正方形。', 0),
  E('count', '以為看得出總數', 2, '上視圖的格數只是最底層的個數，上面幾層看不出來。', 1),
  E('height', '以為看得出高度', 3, '高度要看前視圖、右視圖或左視圖。', 1)]))
B('s2.b2', 2, 2, false, item('一個立體是用一樣大的小正方體堆成的，每一疊都從桌面往上疊。圖中是它的前視圖、右視圖和上視圖。這個立體一共用了幾個小正方體？寫整數。', [
  S('找出兩層高的那一疊在哪裡', '前視圖左邊那一行高 2 格，所以兩層高的一疊在左邊那一行。右視圖右邊那一行高 2 格，右視圖的右邊是後排。所以它在左邊、後排。', C(['左邊、後排', '左邊、前排', '右邊、後排', '右邊、前排'], 0), '前視圖告訴你它在哪一行，右視圖告訴你它在哪一排。右視圖的左邊是前排。', '兩層高的那一疊在哪個位置？'),
  S('找出其他位置的層數', '上視圖有 4 格，其他三個位置都有方塊。前視圖右邊那一行和右視圖左邊那一行都只有 1 格高，所以其他三個位置都是 1 層。', I(1), '其他位置所在的行或排，最高只有幾層？', '其他三個位置各疊了幾層？'),
  S('把四個位置加起來', '2 + 1 + 1 + 1 = 5。', I(5, '個'))],
R(0, '前視圖左邊那一行高 2 格。左邊、前排的那一疊，為什麼不會是 2 層？', ['右視圖的前排只有 1 格高', '因為前排的方塊比後排少', '上視圖的那一格沒有畫出來'], '右視圖左邊那一行是前排，只有 1 格高。所以前排的每一疊最多 1 層。'),
['先用上視圖找出哪些位置有方塊。', '前視圖限制每一行最高幾層，右視圖限制每一排最高幾層。', '每個位置都要同時符合行和排的限制。'],
[E('floor_only', '只算上視圖的格數', 4, '這只是最底下一層。有一疊是兩層高。', 1),
  E('left_both', '左邊那一行都算兩層', 6, '右視圖的前排只有一格高，所以前排沒有兩層高的一疊。', 0),
  E('all_two', '每個位置都算兩層', 8, '只有同時在「兩格高的行」和「兩格高的排」的位置，才可以是兩層。', 1),
  E('front_only', '只算前視圖的格數', 3, '這是前視圖的格數。被擋在後面或前面的方塊也要算。', 2)],
viewsFig('並排三個視圖。前視圖：左邊一行高二格，右邊一行高一格。右視圖：左邊一行高一格，右邊一行高二格。上視圖：前後兩排、左右兩行，四個位置都有格子。', [['前視圖', colCells([2, 1])], ['右視圖', colCells([1, 2])], ['上視圖', topCells([[1, 1], [1, 1]])]])))
B('s2.b3', 2, 2, true, item('小安拿到三張卡片：一個立體的前視圖、右視圖和上視圖。他要用小正方體堆出這個立體。把他的做法排成合理的順序。', [
  S('決定第一件事', '要先知道哪些位置要放方塊，才能談每個位置疊幾層。這要看上視圖。', C(['上視圖', '前視圖', '右視圖'], 0), '哪一張圖可以告訴你哪些位置有方塊？', '要知道哪些位置有方塊，先看哪一張卡片？'),
  S('排出順序', '先看上視圖找位置，再用前視圖和右視圖寫下每一行、每一排的上限，接著決定每個位置的層數，最後回頭檢查三個視圖。', O(['看上視圖，在桌上標出要放方塊的位置', '看前視圖和右視圖，寫下每一行、每一排最高幾層', '決定每個位置疊幾層，不超過它那一行和那一排的上限', '堆好以後從前面、右邊、上面各看一次，和卡片比對'], [0, 1, 2, 3]))],
R(1, '堆好以後，為什麼還要從三個方向再看一次？', ['確認每一行、每一排都有疊到最高', '因為小正方體放久了會自己移動', '因為卡片上的圖比實際的立體小'], '每個位置不超過上限還不夠。每一行、每一排都要有一疊剛好疊到最高，前視圖和右視圖才會和卡片一樣。'),
['先想：哪一張卡片告訴你方塊放在哪些位置？', '知道位置以後，才需要每一行、每一排的高度。'],
[E('check_first', '把比對放到前面', [0, 1, 3, 2], '還沒決定每個位置疊幾層，就沒有東西可以比對。', 1),
  E('heights_first', '先寫高度再找位置', [1, 0, 2, 3], '不知道哪些位置有方塊，高度的上限還用不上。先看上視圖。', 0),
  E('build_first', '先決定層數', [0, 2, 1, 3], '還沒寫下每一行、每一排的上限，就沒辦法決定每個位置疊幾層。', 1)]))
B('s2.b4', 2, 3, false, item('只知道一個立體的前視圖和上視圖。這個立體是用小正方體堆成的，每一疊都從桌面往上疊。下面哪些說法是對的？選出全部。', [
  S('想一想最底下一層', '上視圖的每一格都是一個有方塊的位置，最底下一層的方塊數就是上視圖的格數。', C(['上視圖的格數', '前視圖的格數', '兩張圖的格數相加'], 0), '最底下一層的每個方塊，各佔一個位置。', '最底下一層的方塊個數，等於哪一個數？'),
  S('想一想同一行的幾疊', '前視圖只畫出一行裡最高的一疊。同一行其他幾疊可以矮一點，前視圖不會變。', C(['可以比較矮', '都要一樣高', '都要比較高'], 0), '前視圖的一行，只畫得出那一行最高的一疊。', '同一行裡，不是最高的那幾疊可以怎樣？'),
  S('一句一句判斷，選出對的說法', '其他幾疊可高可低，所以符合的立體可能不只一種。每一疊的層數、前後有幾排，要看別的圖才知道。', M(['最底下一層的方塊數，等於上視圖的格數', '符合這兩張圖的立體，可能不只一種', '前視圖某一行高 3 格，表示那一行的每一疊都是 3 層', '從上視圖可以看出每一疊有幾層', '從前視圖可以看出立體前後有幾排'], [0, 1]))],
R(2, '符合前視圖和上視圖的立體，為什麼可能不只一種？', ['被擋住的幾疊，層數可以不同', '因為上視圖可以旋轉成別的樣子', '前視圖沒有畫出最左邊那一行'], '前視圖每一行只畫出最高的一疊。同一行裡被擋住的幾疊，層數可以是 1 層到最高層數之間的任何一個。'),
['上視圖只告訴你位置，前視圖只告訴你每一行最高幾層。', '同一行裡比較矮的幾疊，在前視圖上看不出來。'],
[E('all_tall', '以為整行一樣高', [0, 2], '一行高三格，只表示那一行最高的一疊是三層，其他幾疊可以比較矮。另外還有一句對的沒有選到。', 1),
  E('all_tall', '以為整行一樣高', [1, 2], '一行高三格，只表示那一行最高的一疊是三層，其他幾疊可以比較矮。另外還有一句對的沒有選到。', 1),
  E('top_layers', '以為上視圖看得出層數', [0, 3], '從上面看，同一疊不管幾層都只是一個正方形。另外還有一句對的沒有選到。', 0),
  E('top_layers', '以為上視圖看得出層數', [1, 3], '從上面看，同一疊不管幾層都只是一個正方形。另外還有一句對的沒有選到。', 0),
  E('rows', '以為前視圖看得出排數', [0, 4], '從前面看，前後幾排重疊在一起，看不出有幾排。另外還有一句對的沒有選到。', 2),
  E('rows', '以為前視圖看得出排數', [1, 4], '從前面看，前後幾排重疊在一起，看不出有幾排。另外還有一句對的沒有選到。', 2)]))

// ---------- mix sets ----------
// Set 1: gift boxes in a shop window; stickers for every square seen from three sides.
const X1 = [...P23, ...P33].filter(H => total(H) <= 16)
X(1, rng => {
  const k = rng.int(0, X1.length - 1), per = rng.pick([4, 5, 6]), H = X1[k], f = front(H), rv = right(H), a = sum(f), b = sum(rv), c = topN(H), all = a + b + c, packs = Math.ceil(all / per)
  const fig = stackFig(H, '正方體禮物盒堆成的立體。'), lead = `一樣大的正方體禮物盒堆成圖中的樣子。${NOTE}`
  const q1 = item(`第 1 步。${lead}從正前面看，看得到幾個正方形的盒面？寫整數。`, [
    S('找出最左邊那一行最高的一疊', `最左邊那一行最高 ${f[0]} 層。`, I(f[0]), '同一行前後幾疊重疊，找最高的一疊。', '最左邊那一行，最高的一疊有幾層？'),
    S('把每一行最高的層數加起來', `${f.join(' + ')} = ${a}。`, I(a, '個'))],
  R(1, '從正前面看到的盒面個數，和哪一個視圖的正方形個數相同？', ['前視圖', '上視圖', '右視圖'], '從正前面看到的樣子就是前視圖。前視圖有幾個正方形，就看得到幾個盒面。'),
  ['每一行只看最高的那一疊。', '把每一行最高的層數加起來。'],
  [E('all_cubes', '算成全部的盒子', total(H), '這是禮物盒的總數。前後重疊的盒子，從前面只看得到一個面。', 1), E('top_view', '算成上面看到的', c, '這是從上面看到的個數。題目問的是從正前面看。', 0), E('front_row', '只看最前排', sum(H.at(-1)), '後排比較高的盒子，從前面也看得到。', 0)], fig)
  const q2 = item(`第 2 步。${lead}從正右邊看，看得到幾個正方形的盒面？寫整數。`, [
    S('找出前排最高的一疊', `前排由左到右疊 ${H.at(-1).join('、')} 個，最高 ${rv[0]} 層。`, I(rv[0]), '同一排左右幾疊重疊，找最高的一疊。', '前排最高的一疊有幾層？'),
    S('把每一排最高的層數加起來', `${rv.join(' + ')} = ${b}。`, I(b, '個'))],
  R(0, '從右邊看的時候，為什麼要一排一排地看？', ['同一排的盒子左右重疊在一起', '因為右邊那一行的盒子最少', '前排的盒子會把後排擋住'], '從正右邊看，同一排的幾疊左右對齊、互相重疊，只看得到最高的一疊。不同排則是分開的。'),
  ['從右邊看，要看每一排最高的那一疊。', '把每一排最高的層數加起來。'],
  [E('front_view', '算成前面看到的', a, '這是從前面看到的個數。從右邊看要一排一排地找最高的一疊。', 0), E('all_cubes', '算成全部的盒子', total(H), '這是禮物盒的總數。左右重疊的盒子，從右邊只看得到一個面。', 1), E('right_column', '只看最右邊那一行', sum(H.map(r => r.at(-1))), '比最右邊那一行高的盒子，從右邊也看得到。', 0)], fig)
  const q3 = item(`第 3 步。${lead}從正上面往下看，看得到幾個正方形的盒面？寫整數。`, [
    S('數出後排有盒子的位置', `後排由左到右疊 ${H[0].join('、')} 個，有盒子的位置有 ${H[0].filter(x => x).length} 個。`, I(H[0].filter(x => x).length), '不管疊幾層，一個位置只算一個。', '後排有幾個位置放了盒子？'),
    S('把每一排有盒子的位置加起來', `${H.map(row => row.filter(x => x).length).join(' + ')} = ${c}。`, I(c, '個'))],
  R(1, '一疊有 3 個盒子。從正上面看得到幾個盒面？', ['1 個，只看得到最上面的', '3 個，每個盒子各一個', '2 個，最下面的被桌子擋住'], '從正上面往下看，同一疊的盒子上下重疊，只看得到最上面那一個盒子的頂面。'),
  ['從上面看，每一個有盒子的位置算一個面。', '一排一排數有盒子的位置。'],
  [E('all_cubes', '算成全部的盒子', total(H), '這是禮物盒的總數。同一疊的盒子，從上面只看得到最上面那一個。', 0), E('front_view', '算成前面看到的', a, '這是從前面看到的個數。從上面看只數位置。', 0), E('back_only', '只數後排', H[0].filter(x => x).length, '這只有後排。其他排的位置也要數。', 1)].filter(e => e.match !== c), fig)
  const q4 = item(`第 4 步。店員要在看得到的盒面上各貼一張星星貼紙：前面看得到 ${a} 個面，右邊看得到 ${b} 個面，上面看得到 ${c} 個面。星星貼紙一包有 ${per} 張。至少要買幾包才夠？寫整數。`, [
    S('算出一共要幾張貼紙', `${a} + ${b} + ${c} = ${all}。`, I(all), '把三個方向看得到的面加起來。', '一共要貼幾張貼紙？'),
    S('算出要買幾包', all % per ? `${all} ÷ ${per} = ${Math.floor(all / per)} 包，還少 ${all % per} 張，要再多買 1 包，一共 ${packs} 包。` : `${all} ÷ ${per} = ${packs}，剛好 ${packs} 包。`, I(packs, '包'))],
  R(1, '貼紙除不盡的時候，包數怎麼決定？', ['多買一包', '把多出來的那幾張省略不貼', '四捨五入到整數'], '少買的話，會有盒面貼不到。所以除不盡的時候要多買一包。剛好整除就不用多買。'),
  ['先算一共要幾張貼紙。', '再看這些貼紙要幾包才夠。不夠一包也要買一整包。'],
  [E('sheets', '寫成貼紙的張數', all, '這是貼紙的張數。題目問的是要買幾包。', 1), all % per ? E('round_down', '不夠的那幾張沒有買', packs - 1, '這樣還有盒面貼不到。不夠一包也要買一整包。', 1) : E('one_more', '剛好整除還多買', packs + 1, '貼紙的張數剛好可以整除，不用多買。', 1)])
  return { params: { k, per }, context: `百貨公司的櫥窗裡，店員把一樣大的正方體禮物盒堆在牆角。${stackAlt(H).replace(/疊/g, '疊了')}。店員要在前面、右邊、上面看得到的每一個盒面上，各貼一張星星貼紙。`, items: [[1, q1], [1, q2], [1, q3], [1, q4]] }
})
// Set 2: warehouse cameras; boxes that a camera cannot see at all.
const X2 = P33.filter(H => total(H) <= 18 && total(H) - sum(front(H)) >= 2 && total(H) - sum(left(H)) >= 1 && sum(front(H)) !== sum(left(H)))
X(2, rng => {
  const k = rng.int(0, X2.length - 1), H = X2[k], f = front(H), lv = left(H), a = sum(f), n = total(H), l = sum(lv)
  const fig = stackFig(H, '正方體紙箱堆成的立體。'), lead = `倉庫裡，一樣大的正方體紙箱堆成圖中的樣子，有前排、中排、後排。${NOTE}`
  const q1 = item(`第 1 步。${lead}甲攝影機裝在正前面。它拍到的畫面裡，有幾個正方形的箱面？寫整數。`, [
    S('找出最左邊那一行最高的一疊', `最左邊那一行最高 ${f[0]} 層。`, I(f[0]), '同一行前後幾疊重疊，找最高的一疊。', '最左邊那一行，最高的一疊有幾層？'),
    S('把每一行最高的層數加起來', `${f.join(' + ')} = ${a}。`, I(a, '個'))],
  R(1, '甲攝影機拍到的畫面，是這堆紙箱的哪一個視圖？', ['前視圖', '左視圖', '上視圖'], '甲攝影機在正前面，拍到的就是前視圖。'),
  ['正前面拍到的是前視圖。', '每一行只看最高的那一疊。'],
  [E('all_cubes', '算成全部的紙箱', n, '這是紙箱的總數。被擋在後面的紙箱，攝影機拍不到。', 1), E('left_view', '算成左邊看到的', l, '這是從左邊看到的個數。甲攝影機在正前面。', 0), E('front_row', '只看最前排', sum(H[2]), '後排比較高的紙箱，從前面也拍得到。', 0)], fig)
  const q2 = item(`第 2 步。${lead}這堆紙箱一共有幾個？寫整數。`, [
    S('算出後排的個數', `後排：${H[0].join(' + ')} = ${sum(H[0])}。`, I(sum(H[0])), '把後排每一疊的個數加起來。', '後排一共有幾個紙箱？'),
    S('把三排加起來', `${H.map(sum).join(' + ')} = ${n}。`, I(n, '個'))],
  R(1, '算紙箱的總數時，被擋住的紙箱要不要算？', ['要，擋住只是看不到', '不用，總數只算看得到的', '要，而且被擋住的要算兩次'], '總數是實際有幾個紙箱。被擋住的紙箱還是在那裡，所以每一疊的每一個都要算。'),
  ['一疊一疊數，每一疊有幾個就算幾個。', '先算每一排，再把三排加起來。'],
  [E('front_view', '只算前面看得到的', a, '這只是前面看得到的個數。被擋住的紙箱也要算。', 1), E('positions', '只數了位置', topN(H), '這是有紙箱的位置數。每個位置可能不只一個紙箱。', 0), E('no_front', '漏了前排', n - sum(H[2]), '還有一排沒有加進去。', 1)], fig)
  const q3 = item(`第 3 步。這堆紙箱一共 ${n} 個。甲攝影機在正前面，拍到 ${a} 個正方形的箱面，每個箱面屬於不同的紙箱。甲攝影機完全拍不到的紙箱有幾個？寫整數。`, [
    S('確定拍到幾個紙箱', `畫面上每一個正方形，是一個紙箱的前面。拍到 ${a} 個箱面，就是拍到 ${a} 個紙箱。`, I(a), '畫面上的一個正方形，就是一個紙箱的一個面。', '甲攝影機拍到幾個紙箱？'),
    S('總數減掉拍到的', `${n} − ${a} = ${n - a}。`, I(n - a, '個'))],
  R(0, '畫面上的每一個正方形，為什麼剛好對應一個紙箱？', ['每個位置只看得到最前面那個', '因為每個紙箱都有六個面', '因為紙箱的個數和畫面的格數一樣多'], '從正前面看，前後重疊的紙箱裡，只看得到最靠近鏡頭的那一個。所以畫面上一個正方形對應一個紙箱。'),
  ['拍到幾個正方形，就是拍到幾個紙箱。', '用總數減掉拍到的個數。'],
  [E('seen', '寫成拍到的個數', a, '這是拍到的個數。題目問的是拍不到的。', 1), E('total', '寫成總數', n, '這是紙箱的總數。要減掉拍到的。', 1), E('add', '用加的', n + a, '拍不到的紙箱是總數的一部分，要用減的。', 1)].filter(e => e.match !== n - a))
  const q4 = item(`第 4 步。${lead}這堆紙箱一共 ${n} 個。乙攝影機裝在正左邊。乙攝影機完全拍不到的紙箱有幾個？寫整數。`, [
    S('找出後排最高的一疊', `後排由左到右疊 ${H[0].join('、')} 個，最高 ${lv[0]} 層。`, I(lv[0]), '同一排左右幾疊重疊，找最高的一疊。', '後排最高的一疊有幾層？'),
    S('算出左視圖的正方形', `每一排最高是 ${lv.join('、')} 層。${lv.join(' + ')} = ${l}。`, I(l), '把每一排最高的層數加起來。', '乙攝影機拍到幾個正方形的箱面？'),
    S('總數減掉拍到的', `${n} − ${l} = ${n - l}。`, I(n - l, '個'))],
  R(1, '乙攝影機在正左邊。算它拍到的箱面時，要怎麼看？', ['每一排取最高的一疊', '每一行取最高的一疊', '只數最左邊那一行的紙箱'], '從左邊看，同一排的幾疊左右重疊，只看得到最高的一疊。所以每一排取最高的層數再相加。'),
  ['先算乙攝影機拍到幾個正方形：每一排看最高的一疊。', '再用總數減掉拍到的。'],
  [E('front_hidden', '用前面的結果', n - a, '這是甲攝影機拍不到的個數。乙攝影機在左邊，要重新算拍到幾個。', 1), E('seen', '寫成拍到的個數', l, '這是乙攝影機拍到的個數。題目問的是拍不到的。', 2), E('left_column', '只算最左邊那一行', n - sum(H.map(r => r[0])), '比最左邊那一行高的紙箱，從左邊也拍得到。每一排要找最高的一疊。', 1)].filter(e => e.match !== n - l), fig)
  return { params: { k }, context: `倉庫裡，一樣大的正方體紙箱堆在一起。${stackAlt(H).replace(/疊/g, '疊了')}。管理員想知道：裝在不同位置的攝影機，各有幾個紙箱完全拍不到。`, items: [[1, q1], [1, q2], [1, q3], [1, q4]] }
})
// Set 3: a building-block task card (front and top view), then the solid the child really built.
const X3 = [...P23, ...P33].map(H => { const F = H.map(row => row.map(x => x ? 1 : 0)), f = front(H), cnt = [0, 1, 2].map(c => sum(F.map(row => row[c]))); return { H, F, f, cnt, nt: sum(cnt), max: sum(f.map((h, c) => h * cnt[c])), min: sum(f) + sum(cnt) - 3 } })
  .filter(v => v.max - v.min >= 2 && total(v.H) > v.min && v.min !== sum(v.f) && v.min !== v.nt)
X(3, rng => {
  const k = rng.int(0, X3.length - 1), v = X3[k], n = total(v.H), ways = v.max - v.min + 1, fig = pairFig(v)
  const lead = '任務卡上印著一個立體的前視圖和上視圖。立體是用一樣大的小正方體堆成的，每一疊都從桌面往上疊。'
  const q1 = item(`第 1 步。${lead}符合任務卡的立體，最少要用幾個小正方體？寫整數。`, [
    S('數出上視圖一共有幾格', `上視圖由左到右三行，分別有 ${v.cnt.join('、')} 格，一共 ${v.nt} 格。`, I(v.nt), '上視圖的一格，就是一個有方塊的位置。', '上視圖一共有幾格？'),
    S('每一行只留一疊疊到最高', `每一行一疊疊到最高：${v.f.join(' + ')} = ${sum(v.f)}。其他 ${v.nt - 3} 格各放 1 個：${sum(v.f)} + ${v.nt - 3} = ${v.min}。`, I(v.min, '個'))],
  R(1, '最少的堆法裡，不是最高的那幾疊各放幾個？', ['1 個，上視圖才看得到那一格', '0 個，這樣方塊才會最少', '和最高的一疊一樣多'], '上視圖有畫出來的位置，至少要有 1 個方塊。放 0 個的話，上視圖就會少一格。'),
  ['上視圖的每一格至少要有一個方塊。', '前視圖的每一行，要有一疊疊到那個高度。'],
  [E('most', '算成最多', v.max, '這是最多的堆法。題目問的是最少。', 1), E('front_only', '只算前視圖的格數', sum(v.f), '上視圖其他的格子，也至少要各放一個。', 1), E('floor_only', '只算上視圖的格數', v.nt, '這只有最底下一層。比較高的那幾行還要往上疊。', 1)], fig)
  const q2 = item(`第 2 步。${lead}符合任務卡的立體，最多可以用幾個小正方體？寫整數。`, [
    S('找出最左邊那一行可以疊幾層', `前視圖最左邊那一行高 ${v.f[0]} 格，所以那一行的每一格最多疊 ${v.f[0]} 層。`, I(v.f[0]), '看前視圖最左邊那一行有幾格高。', '最左邊那一行的每一格，最多可以疊幾層？'),
    S('每一格都疊到那一行的最高層數', `${v.f.map((h, c) => `${v.cnt[c]} × ${h}`).join(' + ')} = ${v.max}。`, I(v.max, '個'))],
  R(0, '同一行的每一格，為什麼不能疊得比前視圖那一行還高？', ['前視圖那一行會跟著變高', '因為小正方體疊太高會倒下來', '因為上視圖的格數會因此變少'], '前視圖每一行的高度，是那一行最高的一疊。只要有一疊超過，前視圖那一行就會多出格子，和任務卡不一樣。'),
  ['每一格最多能疊到前視圖那一行的高度。', '一行一行算：格數乘以最高層數，再加起來。'],
  [E('least', '算成最少', v.min, '這是最少的堆法。題目問的是最多。', 1), E('all_tallest', '每格都疊到全圖最高', v.nt * Math.max(...v.f), '每一行有自己的上限，不是每一行都能疊到最高那一行的層數。', 0), E('add_views', '兩張圖的格數相加', sum(v.f) + v.nt, '兩張圖的格數不能直接相加。要一行一行算。', 1)], fig)
  const q3 = item(`第 3 步。符合任務卡的立體，最少用 ${v.min} 個小正方體，最多用 ${v.max} 個。從最少到最多，每一個個數都堆得出來。可能的個數一共有幾種？寫整數。`, [
    S('算出最多比最少多幾個', `${v.max} − ${v.min} = ${v.max - v.min}。`, I(v.max - v.min), '用最多的個數減掉最少的個數。', '最多比最少多幾個？'),
    S('頭和尾都要算', `從 ${v.min} 到 ${v.max}，一共有 ${v.max - v.min} + 1 = ${ways} 種。`, I(ways, '種'))],
  R(1, '算有幾種個數時，為什麼相減以後還要加 1？', ['最少的那一種也要算進去', '因為還有一個方塊放在桌子外面', '相減的結果只算到最多的前一種'], `相減得到的是「比最少多 1 個、多 2 個……」這幾種。最少的那一種還沒算，所以要加 1。`),
  ['從最少數到最多，每一個整數都是一種。', '頭和尾都要算。'],
  [E('difference', '只相減', v.max - v.min, '相減少算了一種。最少和最多兩頭都要算。', 1), E('two', '只算最少和最多', 2, '中間的個數也堆得出來，都要算。', 0), E('most', '寫成最多的個數', v.max, '這是最多的個數。題目問的是有幾種可能。', 1)].filter(e => e.match !== ways))
  const q4 = item(`第 4 步。小安照任務卡堆出圖中的立體。${NOTE}符合任務卡的立體最少用 ${v.min} 個小正方體。小安的立體比最少的堆法多用了幾個？寫整數。`, [
    S('數出小安用了幾個', `${v.H.map(row => sum(row)).join(' + ')} = ${n}。`, I(n), '一疊一疊數，把每一排的個數加起來。', '小安的立體一共用了幾個小正方體？'),
    S('減掉最少的個數', `${n} − ${v.min} = ${n - v.min}。`, I(n - v.min, '個'))],
  R(0, '數小安的立體時，被擋住看不到的方塊要不要算？', ['要算，被擋住的也是立體的方塊', '不用算，題目問的是看得到的方塊', '要算，但是每兩個算一個'], '題目問的是用了幾個小正方體。被擋住的方塊也是用掉的，所以每一疊的每一個都要算。'),
  ['先數出圖中的立體用了幾個方塊。', '再和最少的個數比。'],
  [E('his_total', '寫成小安用的個數', n, '這是小安用的個數。題目問的是比最少的堆法多幾個。', 1), E('from_most', '和最多的比', v.max - n, '這是和最多的堆法比。題目要和最少的比。', 1)].filter(e => e.match !== n - v.min), stackFig(v.H))
  return { params: { k }, context: `積木社的任務卡上，只印了一個立體的前視圖和上視圖：前視圖${highText(v.f)}；上視圖${topText(v.F)}。小安要用一樣大的小正方體，堆出符合任務卡的立體。`, items: [[2, q1], [2, q2], [2, q3], [1, q4]] }
})
export const unit = U
