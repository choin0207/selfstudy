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
init('mathq7', 7, '直方圖、列聯表與選圖', '讀直方圖和列聯表，算出次數和百分率，再判斷資料適合用哪一種統計圖。', ['直方圖與次數分配表', '列聯表與選擇統計圖'], ['D-7-1'], [
  { up: '要從原始資料自己分組，或由百分率反推次數。', down: '先做直接讀直方圖、把幾組的次數加起來的題目。' },
  { up: '要自己判斷百分率的全體是哪一群，或找出圖表哪裡錯。', down: '先做讀列聯表、算合計的題目。' }])

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)
const sum = a => a.reduce((x, y) => x + y, 0)
// Histogram contexts. lo: lower bound of the first class, w: class width, k: number of classes, Ns: realistic totals,
// pN: totals that give whole percents, cu: counter word, raw: lead-in of a raw data list.
const HC = {
  height: { lo: 140, w: 5, k: 6, u: '公分', cu: '人', xl: '身高（公分）', Ns: [24, 26, 27, 28, 30], pN: [20, 25],
    intro: '七年三班量了全班同學的身高，畫成直方圖。', raw: '保健室量了一組同學的身高，單位是公分' },
  rope: { lo: 60, w: 20, k: 6, u: '下', cu: '人', xl: '一分鐘跳繩次數（下）', Ns: [24, 26, 27, 28, 30], pN: [20, 25],
    intro: '體育課記錄了全班同學一分鐘跳繩的次數，畫成直方圖。', raw: '體育課記錄了一組同學一分鐘跳繩的次數，單位是下' },
  situp: { lo: 15, w: 5, k: 6, u: '下', cu: '人', xl: '一分鐘仰臥起坐次數（下）', Ns: [24, 26, 27, 28, 30], pN: [20, 25],
    intro: '體適能測驗記錄了全班同學一分鐘仰臥起坐的次數，畫成直方圖。', raw: '體適能測驗記錄了一組同學一分鐘仰臥起坐的次數，單位是下' },
  commute: { lo: 10, w: 10, k: 5, u: '分鐘', cu: '人', xl: '通勤時間（分鐘）', pN: [20, 25],
    intro: '老師調查全班同學從家裡到學校要花的時間，畫成直方圖。', rank: r => `把全班同學照通勤時間由長到短排，第 ${r} 位同學落在哪一組？` },
  orange: { lo: 100, w: 20, k: 6, u: '公克', cu: '顆', xl: '重量（公克）', pN: [50],
    intro: '果園從今天採收的橘子裡抽出一箱，一顆一顆秤重，畫成直方圖。', rank: r => `把這一箱橘子由重到輕排，第 ${r} 顆落在哪一組？` },
  reading: { lo: 2, w: 2, k: 6, u: '小時', cu: '人', xl: '每週閱讀時間（小時）', pN: [20, 25],
    intro: '圖書股長調查全班同學每週的閱讀時間，畫成直方圖。', rank: r => `把全班同學照閱讀時間由長到短排，第 ${r} 位同學落在哪一組？` } }
const BASIC = ['height', 'rope', 'situp'], OTHER = ['commute', 'orange', 'reading']
const lab = (c, i) => `${c.lo + i * c.w}～${c.lo + (i + 1) * c.w}`
const labs = c => range(0, c.k - 1).map(i => lab(c, i))
// The class rule, shown with the second class of the context as the example.
const rule = c => `每一組包含最小的數，不包含最大的數，例如「${lab(c, 1)}」是 ${c.lo + c.w} ${c.u}以上、未滿 ${c.lo + 2 * c.w} ${c.u}。`
const yl = c => c.cu === '人' ? '人數（人）' : '顆數（顆）'
// Histograms: bars touch, class limits are written under the bar edges. Bar heights are not written on the figure, so the alt lists every class.
// Numbers in an alt are written in Chinese numerals (0 to 999), so that the alt never repeats an answer digit for digit.
const ZH = '零一二三四五六七八九'
const zh = n => n < 10 ? ZH[n] : n < 100 ? (n < 20 ? '' : ZH[Math.floor(n / 10)]) + '十' + (n % 10 ? ZH[n % 10] : '') : ZH[Math.floor(n / 100)] + '百' + (n % 100 === 0 ? '' : n % 100 < 10 ? '零' + ZH[n % 100] : (n % 100 < 20 ? '一' : '') + zh(n % 100))
const histFig = (edges, counts, xlabel, ylabel, lead = '直方圖。') => ({ type: 'histogram', alt: `${lead}橫軸是${xlabel.replace(/（.*/, '')}，從${zh(edges[0])}開始，每一組的寬度是${zh(edges[1] - edges[0])}，一共${zh(counts.length)}組。縱軸是${ylabel.replace(/（.*/, '')}。由左到右，各組長條的高度是${counts.map(zh).join('、')}。`, data: { edges, counts, xlabel, ylabel } })
const hist = (c, n) => histFig(range(0, n.length).map(i => c.lo + i * c.w), n, c.xl, yl(c))
const pctHist = (c, p) => histFig(range(0, p.length).map(i => c.lo + i * c.w), p, c.xl, '百分率（%）')
// Bell-like counts of k classes that add up to N; every class has at least one.
function bell(rng, k, N) {
  const peak = rng.int(1, k - 2), n = Array(k).fill(1)
  const slots = range(0, k - 1).flatMap(i => Array(Math.max(1, 4 - 2 * Math.abs(i - peak))).fill(i))
  // at most 15 in a class, so every bar top meets a grid line
  for (let t = N - k; t > 0; t--) n[rng.pick(slots.filter(i => n[i] < 15))]++
  return n
}

K('次數分配表和直方圖', ['身高、時間這類連續的數量，先分組，再數每一組有幾筆。每組的筆數叫次數。', '把次數畫成長條就是直方圖。橫軸是組別，縱軸是次數。', '「150～155」表示 150 以上、未滿 155。剛好 155 算下一組。'],
  ['分組是 40～50、50～60、60～70。剛好 60 的資料算在哪一組？', '每一組包含最小的數，不包含最大的數。60 是「60～70」最小的數，所以算在這一組。',
    '60～70', ['50～60', '60 是這一組最大的數。每一組不包含最大的數。'], ['兩組都算', '每一筆資料只能算在一組，不然總數會多出來。'], ['兩組都不算', '每一筆資料都要算進某一組。60 是「60～70」最小的數。']],
  { steps: ['資料：148、150、153、155。', '148 未滿 150，在「145～150」。150 和 153 在「150～155」。', '155 不算在「150～155」，算在「155～160」。'],
    figure: histFig([140, 145, 150, 155, 160, 165, 170], [2, 4, 8, 6, 3, 2], '身高（公分）', '人數（人）', '直方圖的例子。') })
K('直方圖和長條圖哪裡不同', ['長條圖的橫軸是類別，例如水果的名稱，順序可以調換。', '直方圖的橫軸是連續的數量，各組由小到大排，順序不能換。', '直方圖的長條相連，因為相鄰兩組的數量是接著的。長條圖的長條分開。'],
  ['哪一份資料要畫成直方圖，而不是長條圖？', '跑步的秒數是連續的數量，要先分組再數次數。其他三份資料都是類別。',
    '全班同學跑 100 公尺的秒數', ['全班同學的血型各有幾人', '血型是類別，沒有大小順序，用長條圖。'], ['四個社團各有幾人', '社團是類別，用長條圖。'], ['全班同學最喜歡的季節', '季節在這裡是四個類別，數每一類有幾人，用長條圖。']])
K('把次數換成百分率', ['百分率 = 這一組的次數 ÷ 全部的次數 × 100%。', '全體不一樣多的兩群要比較時，比百分率才公平。', '所有組的百分率加起來是 100%。知道百分率和全體，也能反過來算次數。'],
  ['全班 20 人，某一組有 6 人。這一組佔全班的百分之幾？', '6 ÷ 20 = 0.3，0.3 × 100% = 30%。',
    '30%', ['6%', '6 是人數。全班不是 100 人，要先除以 20。'], ['26%', '6 和 20 相加沒有意義。百分率是用除的。'], ['120%', '6 × 20 = 120 是相乘。一組的人不會超過全班，百分率不會超過 100%。']],
  { steps: ['全班 25 人，「150～155」這一組有 8 人。', '8 ÷ 25 = 0.32。', '0.32 × 100% = 32%。這一組佔全班的 32%。'] })
K('列聯表：兩種分類一起看', ['列聯表同時用兩種分類整理資料，例如年級和上學方式。', '每一格是兩個條件都符合的人數。最右邊和最下面是合計。', '算百分率前先看清楚全體是誰：是全部的人，還是其中一列。'],
  ['七年級 40 人，其中 10 人搭公車。全部學生有 100 人。「七年級裡，搭公車的佔百分之幾」要怎麼算？', '問的是佔七年級的多少，全體是七年級的 40 人。10 ÷ 40 = 25%。',
    '10 ÷ 40', ['10 ÷ 100', '這是佔全部學生的百分率。題目的全體是七年級。'], ['40 ÷ 100', '這是七年級佔全部學生的百分率，沒有用到搭公車的人數。'], ['40 ÷ 10', '全體要放在後面當除數。這樣算會超過 100%。']],
  { figure: { type: 'table', data: [['', '走路', '搭公車', '合計'], ['七年級', '30', '10', '40'], ['八年級', '24', '36', '60'], ['合計', '54', '46', '100']], alt: '列聯表的例子。橫列是七年級和八年級，直行是走路和搭公車，最右邊和最下面是合計。' } })
K('選哪一種圖', ['比幾個類別的多少，用長條圖。看一個量隨時間的變化，用折線圖。', '看每一部分佔全體的多少，用圓形圖。看連續數量分組後的分布，用直方圖。', '選錯圖，別人就看不出你想說的事。'],
  ['想看一個月裡每天中午的氣溫怎麼變化。用哪一種圖最合適？', '同一個量（氣溫）照時間先後記錄，要看的是變化，用折線圖。',
    '折線圖', ['圓形圖', '圓形圖看的是每一部分佔全體的多少。每天的氣溫加起來不是一個有意義的全體。'], ['直方圖', '直方圖看得出氣溫集中在哪一段，但看不出哪一天高、哪一天低。'], ['列聯表', '列聯表要有兩種分類。這裡只有每天的氣溫。']],
  { steps: ['先問：這份資料要回答什麼問題？', '比多少、看變化、看佔全體多少、看分布，四種目的對應四種圖。', '同時有兩種分類要整理時，先列成列聯表。'] })

// ---- skill 1: histograms and frequency tables ----
T('s1.d1', 1, 1, false, rng => {
  const key = rng.pick(BASIC), c = HC[key], N = rng.pick(c.Ns), n = bell(rng, c.k, N), kind = rng.int(0, 2), j = rng.int(2, c.k - 2), x = c.lo + j * c.w
  const up = sum(n.slice(j)), down = N - up, L = labs(c), fig = hist(c, n), head = c.intro + rule(c)
  if (kind === 0) return { params: { key, n, kind, j }, ...item(`${head}${x} ${c.u}以上的有幾人？`, [
    S('找出要加的組', `最小的數不小於 ${x} 的組是${L.slice(j).map(t => `「${t}」`).join('')}，一共 ${c.k - j} 組。`, I(c.k - j), '從最小的數剛好是這個數的那一組開始，往右數到最後一組。', '要加起來的有幾組？'),
    S('把這幾組的次數加起來', `${n.slice(j).join(' + ')} = ${up}。`, I(up, '人'))],
  R(0, `剛好 ${x} ${c.u}的人，算不算在「${x} ${c.u}以上」裡？`, ['算，「以上」包含剛好等於這個數的情形', '不算，「以上」是指比這個數更大', '不算，邊界上的資料兩邊都不放'], `「以上」包含剛好等於的情形。剛好 ${x} ${c.u}的人在「${L[j]}」這一組，要算進去。`),
  ['先找出最小的數剛好是題目那個數的組。', '這一組和它右邊的每一組都要加。'],
  [E('one_group', '只讀了一組', n[j], '這只是其中一組。右邊的每一組也都符合，要加進去。', 0),
    E('one_more', '多加了一組', sum(n.slice(j - 1)), '多加了左邊的一組。那一組的資料都比題目的數小。', 0),
    E('other_side', '算成另一邊', down, '這是比題目的數小的那幾組。題目問的是「以上」。', 0)], fig) }
  if (kind === 1) return { params: { key, n, kind, j }, ...item(`${head}未滿 ${x} ${c.u}的有幾人？`, [
    S('找出要加的組', `最大的數不超過 ${x} 的組是${L.slice(0, j).map(t => `「${t}」`).join('')}，一共 ${j} 組。`, I(j), '從最左邊的一組開始，數到最大的數剛好是這個數的那一組。', '要加起來的有幾組？'),
    S('把這幾組的次數加起來', `${n.slice(0, j).join(' + ')} = ${down}。`, I(down, '人'))],
  R(1, `為什麼不能把「${L[j]}」這一組也加進去？`, ['這一組的資料都不小於 ' + x, '直方圖只能加相鄰的兩組', '這一組的次數已經算在前一組裡面了'], `「${L[j]}」是 ${x} ${c.u}以上的資料，不符合「未滿 ${x} ${c.u}」。`),
  ['先找出最大的數剛好是題目那個數的組。', '這一組和它左邊的每一組都要加。'],
  [E('one_group', '只讀了一組', n[j - 1], '這只是其中一組。左邊的每一組也都符合，要加進去。', 0),
    E('one_more', '多加了一組', sum(n.slice(0, j + 1)), '多加了右邊的一組。那一組的資料都不小於題目的數。', 0),
    E('other_side', '算成另一邊', up, '這是不小於題目的數的那幾組。題目問的是「未滿」。', 0)], fig) }
  const half = sum(n.slice(0, 3))
  return { params: { key, n, kind }, ...item(`${head}全班一共有幾人？`, [
    S('先加左邊三組', `${n.slice(0, 3).join(' + ')} = ${half}。`, I(half), '把最左邊三個長條的高度加起來。', '左邊三組合起來有幾人？'),
    S('再加上右邊三組', `${half} + ${n.slice(3).join(' + ')} = ${N}。`, I(N, '人'))],
  R(1, '全班人數為什麼是全部長條的次數相加？', ['每個人剛好落在其中一組', '最高的長條不夠代表全班，所以要補上其他組', '橫軸的數相加就是人數'], '每一位同學的資料只會落在一組，不重複也不遺漏。所以各組次數相加就是全班人數。'),
  ['每一個長條的高度，是那一組的人數。', '每一組都要加，一組都不能漏。'],
  [E('tallest', '只寫最高的長條', Math.max(...n), '這是人數最多的那一組。全班還包含其他組。', 1),
    E('groups', '寫成組數', c.k, '這是組數。題目問的是人數。', 0),
    E('half', '只加了一半', half, '這是左邊三組的人數。右邊三組也要加。', 1),
    E('miss_last', '漏掉最後一組', N - n[c.k - 1], '最右邊的一組也要加進去。', 1)], fig) }
})
T('s1.d2.a', 1, 2, false, rng => {
  const key = rng.pick(BASIC), c = HC[key], j = rng.int(1, c.k - 2), a = c.lo + j * c.w, b = a + c.w, na = rng.int(1, 2), nb = rng.int(1, 2), m = rng.int(2, 3), size = rng.int(12, 14)
  const inside = rng.shuffle(range(a + 1, b - 1)).slice(0, m).sort((x, y) => x - y)
  const pool = range(c.lo + 1, c.lo + c.k * c.w - 1).filter(v => v < a || v > b)
  const vals = rng.shuffle([...Array(na).fill(a), ...Array(nb).fill(b), ...inside, ...Array.from({ length: size - na - nb - m }, () => rng.pick(pool))]), ans = na + m
  return { params: { key, vals, j }, ...item(`${c.raw}：${vals.join('、')}。分組時，${rule(c)}「${a}～${b}」這一組有幾筆資料？寫整數。`, [
    S('先看剛好在邊界上的資料', `剛好 ${a} 的有 ${na} 筆，算在這一組。剛好 ${b} 的有 ${nb} 筆，算在下一組。`, I(na), '找出和這一組最小的數一樣的資料，數一數。', `剛好是 ${a} 的資料有幾筆？`),
    S('再數中間的資料，合起來', `比 ${a} 大、比 ${b} 小的有 ${inside.join('、')}，共 ${m} 筆。${na} + ${m} = ${ans}。`, I(ans, '筆'))],
  R(0, `剛好 ${b} 的資料為什麼不算在「${a}～${b}」？`, ['約定每一組包含最小的數，不包含最大的數', '邊界上的資料，兩組都要各算一次', '邊界上的資料算在筆數比較少的那一組'], `約定是包含最小的數、不包含最大的數。${b} 是這一組最大的數，所以算在下一組。這樣每筆資料只會算一次。`),
  ['一筆一筆對照這一組的範圍。', '和這一組最小的數相同的資料要算，和最大的數相同的資料不算。'],
  [E('with_upper', '把上限也算進去', ans + nb, '和這一組最大的數相同的資料，要算在下一組。', 0),
    E('no_lower', '沒有算下限', m, '和這一組最小的數相同的資料，也算在這一組。', 0),
    E('swapped', '邊界放反了', m + nb, '邊界放反了：和最小的數相同的要算，和最大的數相同的不算。', 0)]) }
})
T('s1.d2.b', 1, 2, true, rng => {
  const key = rng.pick(OTHER), c = HC[key], N = rng.pick(c.pN), n = bell(rng, c.k, N), kind = rng.int(0, 1), j = kind ? rng.int(2, c.k - 2) : rng.int(0, c.k - 1), x = c.lo + j * c.w
  const cnt = kind ? sum(n.slice(j)) : n[j], pc = v => v * 100 / N, p = pc(cnt), top = Math.max(...n)
  const ask = kind ? `${x} ${c.u}以上的佔全部的百分之幾？` : `「${lab(c, j)}」這一組佔全部的百分之幾？`
  const first = S('算出全部的次數', `${n.join(' + ')} = ${N}。`, I(N), '把每一個長條的高度都加起來。', `全部一共有幾${c.cu}？`)
  const mid = kind ? [S('算出符合的次數', `${n.slice(j).join(' + ')} = ${cnt}。`, I(cnt), '從最小的數剛好是題目那個數的組開始，往右全部加起來。', `${x} ${c.u}以上的有幾${c.cu}？`)] : []
  return { params: { key, n, kind, j }, ...item(`${c.intro}${rule(c)}${ask}寫整數，不用寫 %。`, [first, ...mid,
    S('換成百分率', `${cnt} ÷ ${N} × 100% = ${p}%。`, I(p, '%'))],
  R(0, '算百分率之前，為什麼要先算全部的次數？', ['百分率是和全體比', '全部的次數就是這一組的百分率', '次數最多的那一組才是全體'], `百分率 = 這一部分的次數 ÷ 全部的次數 × 100%。圖上沒有寫全部是多少，要自己加。`),
  ['圖上沒有寫全部是多少，先把每一組加起來。', '用符合的次數除以全部的次數。', '除出來的結果再乘以一百，就是百分率。'],
  [E('count', '寫成次數', cnt, '這是次數。還要除以全部的次數，再乘以一百。', mid.length + 1),
    kind ? E('one_group', '只算了一組', pc(n[j]), '這只是其中一組的百分率。右邊的每一組也要算進去。', 1) : null,
    E('rest', '算成其他的部分', 100 - p, '這是其他部分合起來的百分率。', mid.length + 1),
    Number.isInteger(cnt * 100 / top) ? E('by_tallest', '除以最高的長條', cnt * 100 / top, '全體是所有長條加起來，不是最高的那一個長條。', 0) : null], hist(c, n)) }
})
T('s1.d2.c', 1, 2, false, rng => {
  const key = rng.pick(BASIC), c = HC[key], N = rng.pick(c.pN), n = bell(rng, c.k, N), kind = rng.int(0, 1), j = rng.int(0, c.k - 1), p = n.map(v => v * 100 / N), L = labs(c)
  const who = { height: '七年三班', rope: '這一班', situp: '這一班' }[key], thing = { height: '身高', rope: '一分鐘跳繩的次數', situp: '一分鐘仰臥起坐的次數' }[key]
  const last = S('用全體和百分率算人數', `${N} × ${p[j]} ÷ 100 = ${n[j]}。`, I(n[j], '人'))
  const reason = R(kind, `${p[j]}% 的意思是什麼？`, ['每 100 人裡有 ' + p[j] + ' 人的比例', `這一組剛好就是 ${p[j]} 人`, `這一組的人數是全班的 ${p[j]} 倍`], `${p[j]}% 是比例：全體當作 100 份，這一組佔 ${p[j]} 份。全班是 ${N} 人，所以要用 ${N} × ${p[j]} ÷ 100。`)
  if (kind === 0) return { params: { key, n, kind, j }, ...item(`${who}有 ${N} 人。老師把全班${thing}畫成直方圖，縱軸是每一組佔全班的百分率。${rule(c)}「${L[j]}」這一組有幾人？`, [
    S('讀出這一組的百分率', `「${L[j]}」的長條高度是 ${p[j]}，是 ${p[j]}%。`, I(p[j], '%'), '找到這一組的長條，看長條的頂端對齊縱軸上的哪一個數。', `「${L[j]}」這一組佔全班的百分之幾？`), last], reason,
  ['縱軸是百分率，不是人數。', '全班的人數乘以這一組的百分率，再除以一百。'],
  [E('percent', '寫成百分率', p[j], '這是百分率。題目問的是人數，要用全班的人數去算。', 0),
    E('rest', '算成其他組', N - n[j], '這是其他組合起來的人數。', 1)], pctHist(c, p)) }
  const others = p.filter((_, i) => i !== j)
  return { params: { key, n, kind, j }, ...item(`${who}有 ${N} 人。老師把全班${thing}分組，算出每一組佔全班的百分率，有一格還沒填。${rule(c)}還沒填的這一組有幾人？`, [
    S('算出還沒填的百分率', `全部是 100%。100 − (${others.join(' + ')}) = ${p[j]}，是 ${p[j]}%。`, I(p[j], '%'), '所有組的百分率加起來是百分之百。用它減掉已經知道的。', `「${L[j]}」這一組佔全班的百分之幾？`), last], reason,
  ['所有組的百分率加起來是百分之百。', '先算出缺的百分率，再用全班的人數去算。'],
  [E('percent', '寫成百分率', p[j], '這是百分率。題目問的是人數，要用全班的人數去算。', 0),
    E('others', '寫成其他組的百分率', 100 - p[j], '這是其他組的百分率合計。要用百分之百去減它。', 0),
    E('rest', '算成其他組', N - n[j], '這是其他組合起來的人數。', 1)],
  { type: 'table', data: [[`${thing}（${c.u}）`, '百分率'], ...L.map((t, i) => [t, i === j ? '?' : p[i] + '%'])], alt: '表格。左欄是組別，右欄是每一組佔全班的百分率，其中一格寫問號。' }) }
})
T('s1.d3.a', 1, 3, false, rng => {
  const key = rng.pick(BASIC), c0 = HC[key], c = { ...c0, lo: c0.lo + rng.int(0, 2) * c0.w, k: 4 }, j = rng.int(0, 2), v = c.lo + (j + 1) * c.w, size = rng.int(11, 13), L = labs(c)
  const pool = range(c.lo + 1, c.lo + 4 * c.w - 1).filter(x => (x - c.lo) % c.w)
  const need = [j, j + 1].map(g => c.lo + g * c.w + rng.int(1, c.w - 1))
  const vals = rng.shuffle([v, ...need, ...Array.from({ length: size - 3 }, () => rng.pick(pool))])
  const real = L.map((_, g) => vals.filter(x => x >= c.lo + g * c.w && x < c.lo + (g + 1) * c.w).length), shown = real.map((t, g) => t + (g === j) - (g === j + 1))
  return { params: { key, vals, j }, ...item(`${c0.raw}：${vals.join('、')}。小安把它整理成下面的次數分配表。${rule(c)}表上有一組多算了一筆。是哪一組？`, [
    S('找出剛好在邊界上的資料', `${v} 剛好是「${L[j]}」最大的數，也是「${L[j + 1]}」最小的數。其他資料都不在邊界上。`, I(v), '找一筆資料，它和某一組最大的數一樣。', '哪一筆資料剛好等於某一組最大的數？'),
    S('決定這筆資料屬於哪一組', `每一組不包含最大的數，所以 ${v} 算在「${L[j + 1]}」。`, C(L, j + 1), '每一組包含最小的數，不包含最大的數。', `${v} 應該算在哪一組？`),
    S('對照表上的筆數', `「${L[j]}」實際有 ${real[j]} 筆，表上寫 ${shown[j]} 筆，多算了一筆。`, C(L, j))],
  R(1, `小安把 ${v} 算在「${L[j]}」。這樣做哪裡不對？`, ['每一組不包含最大的數', '邊界上的資料不用算', '一筆資料要同時算在相鄰的兩組才對'], `${v} 是「${L[j]}」最大的數。照約定，它要算在下一組「${L[j + 1]}」。`),
  ['表上的合計和資料的筆數一樣，所以是有一筆資料放錯組。', '最容易放錯的，是剛好等於組的邊界的資料。', '找到那筆資料，看它被算在哪一組、應該算在哪一組。'],
  L.map((_, g) => g === j ? null : g === j + 1 ? E('short', '選成少算的一組', g, '這一組是少算了一筆，不是多算。', 1) : E('fine', '選到沒有錯的一組', g, '這一組的筆數和資料相符。再找剛好在邊界上的那筆資料。', 0)).filter(Boolean),
  { type: 'table', data: [['組別', '筆數'], ...L.map((t, g) => [t, String(shown[g])]), ['合計', String(size)]], alt: '次數分配表。左欄是四個組別，右欄是小安數的筆數，最後一列是合計。' }) }
})
T('s1.d3.b', 1, 3, true, rng => {
  const key = rng.pick(OTHER), c = HC[key], N = key === 'orange' ? rng.pick([30, 36, 40, 48]) : rng.int(22, 30), n = bell(rng, c.k, N), g = rng.int(1, c.k - 2), a = c.lo + g * c.w
  const above = sum(n.slice(g + 1)), r = above + rng.int(1, n[g])
  let low = 0, acc = n[0]
  while (acc < r) acc += n[++low]
  return { params: { key, n, r }, ...item(`${c.intro}${rule(c)}${c.rank(r)}寫出那一組最小的數。`, [
    S('從最大的一組往下累加', `${a + c.w} ${c.u}以上的有 ${n.slice(g + 1).join(' + ')} = ${above} ${c.cu}，還不到第 ${r}。`, I(above), '從最右邊的長條開始，一組一組往左加，加到這個數為止。', `${a + c.w} ${c.u}以上的一共有幾${c.cu}？`),
    S('再加下一組，看有沒有數到', `加上「${lab(c, g)}」的 ${n[g]} ${c.cu}，累計 ${above + n[g]} ${c.cu}，已經數到第 ${r}。這一組最小的數是 ${a}。`, I(a))],
  R(0, '由大到小排，為什麼要從最右邊的長條開始加？', ['最右邊的一組數值最大', '橫軸右邊的數比較小', '排名要先看人數最多的那一組，它通常在右邊'], '橫軸由小到大排，最右邊的一組數值最大。由大到小排名時，排在最前面的就是最右邊那一組。'),
  ['排名從數值最大的一邊開始數。', '一組一組累加次數，看加到哪一組時會數到題目說的那一個。'],
  [E('upper', '停在上一組', a + c.w, '這個數是這一組最大的數，也是上一組最小的數。累加到上一組還數不到，要再往左一組。', 0),
    E('from_small', '從最小的一邊開始數', c.lo + low * c.w, '這是從數值最小的一邊開始數的結果。題目是由大到小排。', 0),
    E('one_lower', '多往左一組', a - c.w, '累加到右邊一組時就已經數到了，不用再往左。', 1)], hist(c, n)) }
})
B('s1.b1', 1, 1, false, item('下面哪一份資料適合畫成直方圖？', [
  S('先看身高是哪一種資料', '身高是量出來的數量，可以是 150 公分、150.5 公分，數值是連續的。', C(['可以量出大小的連續數量', '分成幾個類別的名稱', '只有「是」和「不是」兩種答案'], 0), '想一想：這種資料能不能比大小、能不能有小數。', '身高是哪一種資料？'),
  S('選出適合直方圖的資料', '連續的數量要先分組、再數次數，畫成直方圖。顏色、血型、住的地區都是類別，用長條圖。', C(['全班同學的身高', '全班同學最喜歡的顏色', '全班同學的血型', '全班同學住在哪一個里'], 0))],
R(1, '顏色的資料為什麼不畫直方圖？', ['顏色是類別，沒有大小順序可以分組', '顏色的種類太多，直方圖畫不下', '直方圖只能用在人數很多的資料'], '直方圖的橫軸是由小到大連續排列的組。顏色沒有大小，只能一類一類分開數，用長條圖。'),
['直方圖的橫軸是由小到大排的數量。', '看哪一份資料是量出來的數量，不是類別的名稱。'],
[E('category', '選到類別資料', 1, '顏色是類別，沒有大小順序，用長條圖。', 0), E('category', '選到類別資料', 2, '血型是類別，沒有大小順序，用長條圖。', 0), E('category', '選到類別資料', 3, '住的地區是類別，沒有大小順序，用長條圖。', 0)]))
B('s1.b2', 1, 2, false, item('要把一組身高的原始資料畫成直方圖。把四個步驟排成正確的順序。', [
  S('決定第一步', '要先知道資料從多少到多少，才知道要分哪些組。', C(['找出最大和最小的資料', '畫出每一組的長條', '數出每一組的次數'], 0), '還不知道資料的範圍時，沒辦法分組，也沒辦法數。', '第一步要做哪一件事？'),
  S('排出全部的順序', '找出範圍，分好組，數每一組的次數，最後才畫圖。', O(['找出最大和最小的資料', '決定組距，把範圍分成幾組', '數出每一組的次數', '畫出橫軸、縱軸和長條'], [0, 1, 2, 3]))],
R(1, '為什麼要先分好組，才數次數？', ['沒有組，就沒辦法數每一組有幾筆', '先分組的話資料的筆數會變少，比較好數', '組數要和資料的筆數一樣多才能畫圖'], '次數的意思是落在某一組裡的資料有幾筆。組還沒決定，就不知道每筆資料要算在哪裡。'),
['想一想：哪一步要用到前一步的結果？', '長條的高度是次數，所以畫圖在數次數之後。'],
[E('group_first', '還沒看範圍就分組', [1, 0, 2, 3], '還不知道資料從多少到多少，沒辦法決定要分哪些組。', 0),
  E('count_first', '還沒分組就數次數', [0, 2, 1, 3], '次數是每一組有幾筆。要先分好組才能數。', 1),
  E('draw_early', '還沒數次數就畫長條', [0, 1, 3, 2], '長條的高度就是次數。要先數出次數才能畫。', 1)]))
B('s1.b3', 1, 2, true, item('文具店做了四張圖。哪一張圖的長條，可以任意調換左右順序，意思也不會變？', [
  S('先看橫軸是類別還是數量', '「各種筆的名稱」是類別。價錢、重量、長度都是由小到大排的數量。', C(['四種筆各賣出幾枝', '顧客一次消費的金額分組後各有幾人', '包裹的重量分組後各有幾件'], 0), '類別沒有大小順序。數量分組以後，組和組之間有大小順序。', '哪一張圖的橫軸是類別？'),
  S('選出可以調換順序的圖', '長條圖的橫軸是類別，換順序不影響意思。直方圖的橫軸是連續的數量，一定要由小到大排。', C(['四種筆各賣出幾枝的長條圖', '顧客消費金額的直方圖', '包裹重量的直方圖', '鉛筆長度的直方圖'], 0))],
R(1, '直方圖的長條為什麼不能調換順序？', ['橫軸是由小到大連續的數量', '調換以後每一組的次數會跟著改變', '直方圖的長條要由高到矮排才看得懂'], '直方圖的橫軸像一條數線，各組一段接一段。調換順序以後，就看不出資料集中在哪一段。'),
['長條圖的橫軸是類別，直方圖的橫軸是數量。', '找出橫軸是類別名稱的那一張。'],
[E('hist', '選到直方圖', 1, '金額是由小到大的數量，組的順序不能換。', 0), E('hist', '選到直方圖', 2, '重量是由小到大的數量，組的順序不能換。', 0), E('hist', '選到直方圖', 3, '長度是由小到大的數量，組的順序不能換。', 0)]))
const ropeFixed = histFig([60, 80, 100, 120, 140, 160, 180], [2, 5, 8, 6, 3, 1], '一分鐘跳繩次數（下）', '人數（人）')
B('s1.b4', 1, 3, false, item('這是某一班一分鐘跳繩次數的直方圖。每一組包含最小的數，不包含最大的數。下面哪些說法是對的？選出全部。', [
  S('算出全班人數', '2 + 5 + 8 + 6 + 3 + 1 = 25。', I(25), '把每一個長條的高度加起來。', '全班一共有幾人？'),
  S('算出未滿 100 下的百分率', '未滿 100 下的有 2 + 5 = 7 人。7 ÷ 25 × 100% = 28%。', I(28, '%'), '先加左邊兩組的人數，再除以全班的人數，乘以一百。', '未滿 100 下的人佔全班的百分之幾？'),
  S('一句一句檢查', '人數最多的是「100～120」。140 下以上有 3 + 1 = 4 人。「120～140」有 6 人，「80～100」有 5 人，多 1 人。直方圖看不出最少的人剛好跳幾下。未滿 100 下的佔 28%，不是 7%。', M(['人數最多的一組是「100～120」', '跳 140 下以上的有 4 人', '「120～140」這一組比「80～100」這一組多 1 人', '跳得最少的同學剛好跳 60 下', '未滿 100 下的人佔全班的 7%'], [0, 1, 2]))],
R(2, '從直方圖為什麼看不出「跳得最少的同學剛好跳幾下」？', ['圖上只有每一組的人數', '最左邊的長條太矮，圖上讀不清楚', '跳得最少的同學沒有被畫進直方圖'], '分組以後，只知道「60～80」這一組有 2 人。這 2 人可能跳 60 下，也可能跳 79 下，圖上看不出來。'),
['每一句都回到圖上找數字來核對。', '百分率要用人數除以全班的人數。', '想一想：分組以後，還看得到每個人原本的數值嗎？'],
[E('exact', '以為看得出每個人的數值', [0, 2, 3], '直方圖只知道每一組有幾人，看不出某一位同學剛好跳幾下。另外，還有一句對的沒有選到。', 2),
  E('exact', '以為看得出每個人的數值', [0, 1, 3], '直方圖只知道每一組有幾人，看不出某一位同學剛好跳幾下。另外，還有一句對的沒有選到。', 2),
  E('count_as_percent', '把人數當成百分率', [0, 2, 4], '七是人數，不是百分率。要除以全班的人數。另外，還有一句對的沒有選到。', 1),
  E('count_as_percent', '把人數當成百分率', [0, 1, 4], '七是人數，不是百分率。要除以全班的人數。另外，還有一句對的沒有選到。', 1)], ropeFixed))

// ---- skill 2: two-way tables and choosing a chart ----
// Two-way table contexts. cell(r, c), row(r), col(c): how to name a cell, a whole row, a whole column; lim: range of one cell.
const TC = {
  commute: { rows: ['七年級', '八年級'], cols: ['走路', '搭公車', '家長接送'], cu: '人', lim: [12, 40], intro: '學校調查七、八年級學生的上學方式，整理成列聯表。',
    cell: (r, c) => `${c}上學的${r}學生`, row: r => `${r}學生`, col: c => `${c}上學的學生`, all: '接受調查的學生' },
  sport: { rows: ['男生', '女生'], cols: ['籃球', '羽球', '游泳'], cu: '人', lim: [10, 36], intro: '體育老師調查七年級學生最喜歡的運動，照男生、女生整理成列聯表。',
    cell: (r, c) => `最喜歡${c}的${r}`, row: r => r, col: c => `最喜歡${c}的學生`, all: '接受調查的學生' },
  book: { rows: ['國小學生', '國中學生'], cols: ['漫畫', '小說', '科學書'], cu: '人', lim: [15, 48], intro: '圖書館統計上星期來借書的學生，每人借一本，照身分和書的種類整理成列聯表。',
    cell: (r, c) => `借${c}的${r}`, row: r => r, col: c => `借${c}的學生`, all: '來借書的學生' } }
const TKEYS = Object.keys(TC)
const tdata = (rng, c) => c.rows.map(() => c.cols.map(() => rng.int(...c.lim)))
// Table figure. opts.totals adds the sums; opts.hide = [[row, col], ...] cells written as a question mark (col 3 = row total).
function tableFig(c, m, { totals = false, hide = [] } = {}) {
  const gone = (r, k) => hide.some(h => h[0] === r && h[1] === k), RT = m.map(sum), n = c.cols.length
  const rows = c.rows.map((name, r) => [name, ...m[r].map((v, k) => gone(r, k) ? '?' : String(v)), ...(totals ? [gone(r, n) ? '?' : String(RT[r])] : [])])
  if (totals) rows.push(['合計', ...c.cols.map((_, k) => String(m[0][k] + m[1][k])), String(sum(RT))])
  return { type: 'table', data: [['', ...c.cols, ...(totals ? ['合計'] : [])], ...rows],
    alt: `列聯表。橫列是${c.rows.join('、')}，直行是${c.cols.join('、')}。${totals ? '最右邊和最下面是合計。' : '表上沒有寫合計。'}${hide.length ? '有格子寫問號。' : ''}` }
}
T('s2.d1', 2, 1, false, rng => {
  const key = rng.pick(TKEYS), c = TC[key], m = tdata(rng, c), kind = rng.int(0, 2), r = rng.int(0, 1), k = rng.int(0, 2), RT = m.map(sum), col = m[0][k] + m[1][k], N = sum(RT), fig = tableFig(c, m)
  if (kind === 0) return { params: { key, m, kind, r }, ...item(`${c.intro}${c.row(c.rows[r])}一共有幾人？`, [
    S('找出要加的格子', `「${c.rows[r]}」這一列有 ${m[r].join('、')} 三格。`, I(3), '找到這一列，橫著數有幾個數。', '要加起來的格子有幾格？'),
    S('把這一列加起來', `${m[r].join(' + ')} = ${RT[r]}。`, I(RT[r], '人'))],
  R(0, `算${c.row(c.rows[r])}的人數，為什麼是橫著加？`, ['同一列的格子都是' + c.rows[r], '橫的格子比較多', '直的那幾格已經算在合計裡了'], `同一橫列的三格，都是${c.rows[r]}，只是${c.cols.join('、')}不同。把它們加起來就是全部的${c.row(c.rows[r])}。`),
  ['先找到題目說的那一列。', '這一列的每一格都要加。'],
  [E('one_cell', '只讀了一格', m[r][0], '這只是其中一格。這一列的每一格都要加。', 0),
    E('two_cells', '少加一格', m[r][0] + m[r][1], '這一列有三格，少加了一格。', 0),
    E('other_row', '加到另一列', RT[1 - r], '這是另一列的合計。再看一次題目問的是哪一列。', 0),
    E('all', '全部都加了', N, '這是表上全部的人。題目只問其中一列。', 0)], fig) }
  if (kind === 1) return { params: { key, m, kind, k }, ...item(`${c.intro}${c.col(c.cols[k])}一共有幾人？`, [
    S('找出要加的格子', `「${c.cols[k]}」這一行有 ${m[0][k]}、${m[1][k]} 兩格。`, I(2), '找到這一行，直著數有幾個數。', '要加起來的格子有幾格？'),
    S('把這一行加起來', `${m[0][k]} + ${m[1][k]} = ${col}。`, I(col, '人'))],
  R(1, `「${c.cols[k]}」這一行的兩格，哪裡不一樣？`, [`一格是${c.rows[0]}，一格是${c.rows[1]}`, '一格是人數，另一格是百分率', '上面那格是合計，下面那格才是人數'], `同一直行的兩格，都是${c.cols[k]}，分別是${c.rows[0]}和${c.rows[1]}的人數。加起來就是全部的${c.col(c.cols[k])}。`),
  ['先找到題目說的那一行。', '這一行上下兩格都要加。'],
  [E('one_cell', '只讀了一格', m[0][k], '這只是上面那一格。下面那一格也要加。', 0),
    E('one_cell_b', '只讀了一格', m[1][k], '這只是下面那一格。上面那一格也要加。', 0),
    E('row', '加成橫列', RT[0], '這是一整個橫列的合計。題目問的是直行。', 0),
    E('all', '全部都加了', N, '這是表上全部的人。題目只問其中一行。', 0)], fig) }
  return { params: { key, m, kind }, ...item(`${c.intro}${c.all}一共有幾人？`, [
    S('算第一列的合計', `${m[0].join(' + ')} = ${RT[0]}。`, I(RT[0]), '把第一列的三格加起來。', `${c.row(c.rows[0])}一共有幾人？`),
    S('算第二列的合計', `${m[1].join(' + ')} = ${RT[1]}。`, I(RT[1]), '把第二列的三格加起來。', `${c.row(c.rows[1])}一共有幾人？`),
    S('兩列相加', `${RT[0]} + ${RT[1]} = ${N}。`, I(N, '人'))],
  R(2, '先把三個直行各自加起來，再相加，結果會一樣嗎？', ['會，兩種加法都是把六格各加一次', '不會，直行的合計比較少', '不會，直著加會重複算到格子'], '橫著加或直著加，都是把六格各加一次，總和相同。兩種方法可以互相驗算。'),
  ['表上的六格都要加。', '可以先算每一列的合計，再把兩個合計相加。'],
  [E('one_row', '只加了一列', RT[0], '這只是第一列的合計。第二列也要加。', 2),
    E('one_row_b', '只加了一列', RT[1], '這只是第二列的合計。第一列也要加。', 2),
    E('miss_col', '漏掉一行', N - (m[0][2] + m[1][2]), '最右邊那一行的兩格也要加。', 0)], fig) }
})
T('s2.d2.a', 2, 2, false, rng => {
  const key = rng.pick(TKEYS), c = TC[key], m = tdata(rng, c), kind = rng.int(0, 1), r = rng.int(0, 1), k = rng.int(0, 2), RT = m.map(sum), N = sum(RT), ans = m[r][k], o = m[r].filter((_, i) => i !== k), known = o[0] + o[1]
  const q = `${c.intro}表上有格子寫問號。${c.cell(c.rows[r], c.cols[k])}有幾人？`
  const add = S('把這一列已經知道的兩格加起來', `${o[0]} + ${o[1]} = ${known}。`, I(known), '找到有問號的那一列，把寫了數字的兩格加起來，不含合計。', `「${c.rows[r]}」這一列已經知道的兩格，合起來是多少？`)
  const reason = R(kind ? 2 : 1, '為什麼用這一列的合計去減？', ['合計是這一列三格的和', '合計是表上最大的數，拿來減才夠', '每一列的合計都和直行的合計相同'], '合計 = 三格相加。已經知道兩格，用合計減掉它們，剩下的就是第三格。')
  if (kind === 0) return { params: { key, m, kind, r, k }, ...item(q, [add,
    S('用這一列的合計去減', `${RT[r]} − ${known} = ${ans}。`, I(ans, '人'))], reason,
  ['問號在哪一列？那一列的合計是多少？', '合計減掉同一列已經知道的兩格。'],
  [E('one_only', '只減了一格', RT[r] - o[0], '這一列還有另一格也要減掉。', 0), E('one_only_b', '只減了一格', RT[r] - o[1], '這一列還有另一格也要減掉。', 0),
    E('sum_known', '寫成已知兩格的和', known, '這是已經知道的兩格相加。還要用合計去減它。', 1),
    E('from_all', '用全部的合計去減', N - known, '右下角是全部的合計，包含另一列。要用這一列自己的合計。', 1)], tableFig(c, m, { totals: true, hide: [[r, k]] })) }
  return { params: { key, m, kind, r, k }, ...item(q, [
    S('先算這一列的合計', `全部的合計 ${N} − 「${c.rows[1 - r]}」的合計 ${RT[1 - r]} = ${RT[r]}。`, I(RT[r]), '全部的合計是兩列的合計相加。用它減掉另一列的合計。', `「${c.rows[r]}」這一列的合計是多少？`), add,
    S('用這一列的合計去減', `${RT[r]} − ${known} = ${ans}。`, I(ans, '人'))], reason,
  ['這一列的合計也是問號。先用全部的合計和另一列的合計把它算出來。', '也可以改看直行：用那一行的合計減掉另一格。'],
  [E('from_all', '用全部的合計去減', N - known, '右下角是全部的合計，包含另一列。先算出這一列自己的合計。', 0),
    E('row_total', '寫成這一列的合計', RT[r], '這是這一列的合計。還要減掉已經知道的兩格。', 2),
    E('sum_known', '寫成已知兩格的和', known, '這是已經知道的兩格相加。還要用這一列的合計去減它。', 2)], tableFig(c, m, { totals: true, hide: [[r, k], [r, 3]] })) }
})
// Yes/no two-way tables for percent questions. T0: realistic size of one group; other: range of a cell outside the asked group.
const YN = {
  glasses: { rows: ['七年一班', '八年一班'], cols: ['戴眼鏡', '沒戴眼鏡'], cu: '人', T0: [20, 25], T1: [20, 25], other: [6, 14], intro: '保健室統計兩個班戴眼鏡的情形，整理成列聯表。', rowAll: r => `${r}的同學`, colAll: c => `${c}的同學` },
  joined: { rows: ['甲班', '乙班'], cols: ['參加社團', '沒參加社團'], cu: '人', T0: [20, 25], T1: [20, 25], other: [5, 12], intro: '老師調查兩個班的同學有沒有參加課後社團，整理成列聯表。', rowAll: r => `${r}的同學`, colAll: c => `${c}的同學` },
  seed: { rows: ['甲種種子', '乙種種子'], cols: ['發芽', '沒發芽'], cu: '顆', T0: [20, 25, 40, 50], T1: [20, 25, 40, 50], other: [10, 30], intro: '自然課種了兩種種子，一星期後記錄有沒有發芽，整理成列聯表。', rowAll: r => r, colAll: c => `${c}的種子` } }
const YKEYS = Object.keys(YN)
// Percents p (not 50) with p% of T a whole number.
const pcts = (T, lo = 20, hi = 80) => range(lo, hi).filter(p => p !== 50 && p * T % 100 === 0)
const ynFig = (c, m) => ({ type: 'table', data: [['', ...c.cols, '合計'], ...c.rows.map((n, r) => [n, String(m[r][0]), String(m[r][1]), String(m[r][0] + m[r][1])]), ['合計', String(m[0][0] + m[1][0]), String(m[0][1] + m[1][1]), String(sum(m.flat()))]],
  alt: `列聯表。橫列是${c.rows.join('、')}，直行是${c.cols.join('、')}，最右邊和最下面是合計。` })
T('s2.d2.b', 2, 2, true, rng => {
  const key = rng.pick(YKEYS), c = YN[key], kind = rng.int(0, 1), r = rng.int(0, 1), k = rng.int(0, 1), T = rng.pick(kind ? c.T1 : c.T0), p = rng.pick(pcts(T, 30, 70)), a = T * p / 100, m = [[0, 0], [0, 0]]
  m[r][k] = a
  if (kind === 0) { m[r][1 - k] = T - a; m[1 - r][0] = rng.int(...c.other); m[1 - r][1] = rng.int(...c.other) } else { m[1 - r][k] = T - a; m[0][1 - k] = rng.int(...c.other); m[1][1 - k] = rng.int(...c.other) }
  const N = sum(m.flat()), rowT = m[r][0] + m[r][1], colT = m[0][k] + m[1][k], base = kind ? c.colAll(c.cols[k]) : c.rowAll(c.rows[r]), part = kind ? c.rows[r] + (c.cu === '人' ? '的' : '') : c.cols[k] + '的'
  const whole = a * 100 / N, cross = a * 100 / (kind ? rowT : colT)
  return { params: { key, m, kind, r, k }, ...item(`${c.intro}${base}裡，${part}佔百分之幾？寫整數，不用寫 %。`, [
    S('找出全體', `題目問的是佔「${base}」的多少，所以全體是${base}，一共 ${T} ${c.cu}。`, I(T), '「佔誰的百分之幾」，那個「誰」就是全體。在表上找它的合計。', `這一題的全體是多少${c.cu}？`),
    S('算出百分率', `${a} ÷ ${T} × 100% = ${p}%。`, I(p, '%'))],
  R(0, '這一題的全體，為什麼不是右下角全部的合計？', [`題目只在${base}裡面比`, '右下角的數太大', '全部的合計只用來驗算'], `「${base}裡」表示只看這一群，所以全體是這一群的合計 ${T} ${c.cu}。如果問的是佔全部的多少，才用右下角的合計。`),
  ['先找「佔誰的百分之幾」裡的那個誰。', '全體是表上某一列或某一行的合計，不是右下角。', '用那一格的數除以全體，再乘以一百。'],
  [E('count', '寫成那一格的數', a, '這是那一格的數量。還要除以全體，再乘以一百。', 1),
    Number.isInteger(whole) ? E('whole', '除以全部的合計', whole, '這是佔表上全部的百分率。題目的全體只有其中一群。', 0) : null,
    Number.isInteger(cross) ? E('cross', '全體找錯方向', cross, kind ? '這是把橫列的合計當成全體。題目的全體是直行的合計。' : '這是把直行的合計當成全體。題目的全體是橫列的合計。', 0) : null,
    E('rest', '算成另一格', 100 - p, '這是同一群裡另一格的百分率。', 1)], ynFig(c, m)) }
})
// Situations for choosing a chart: [text, chart index]. Each text states the purpose, so only one chart fits.
const CHARTS = ['長條圖', '折線圖', '圓形圖', '直方圖']
const PURPOSE = ['幾個類別各有多少，要互相比較', '同一個量隨著時間怎麼變化', '每一部分佔全體的多少', '一種連續的數量分組以後的分布']
const SITS = [
  ['福利社想比較五種飲料這個月各賣出幾瓶，找出哪一種賣得最多。', 0], ['導師想比較六個班各回收了幾公斤的紙。', 0], ['圖書館想比較四類書上星期各借出幾本。', 0],
  ['體育老師想比較五個社團各有多少人報名。', 0], ['動物園想比較園裡六種動物各有幾隻。', 0], ['店長想比較四家分店昨天各賣出幾個便當。', 0],
  ['小安每天早上七點量一次氣溫，連續量了兩個星期，想看氣溫怎麼變化。', 1], ['小美每個月量一次身高，量了一年，想看身高增加的情形。', 1], ['農夫每星期記錄一次菜苗的高度，想看菜苗長高的快慢。', 1],
  ['遊戲公司每天記錄同一款遊戲的上線人數，想看這個月人數的起伏。', 1], ['水庫管理員每小時記錄一次水位，想看颱風這一天水位的變化。', 1], ['太空站每十分鐘記錄一次艙內的溫度，想看溫度的變化。', 1],
  ['小明想呈現這個月的零用錢裡，各種花費各佔全部的百分之幾。', 2], ['學校想呈現全校學生的上學方式，每一種各佔全校的百分之幾。', 2], ['營養師想呈現一份午餐的熱量裡，三大營養素各佔多少比例。', 2],
  ['班長想呈現班費的用途，每一項各佔全部班費的多少比例。', 2], ['科學老師想呈現空氣的成分，各種氣體各佔空氣的百分之幾。', 2], ['里長想呈現社區的垃圾裡，可回收、廚餘、一般垃圾各佔全部的多少比例。', 2],
  ['護理師量了三百位七年級學生的身高，想看身高集中在哪一段。', 3], ['老師想看全年級數學段考成績的分布，每十分一組，各組有幾人。', 3], ['果農秤了兩百顆橘子的重量，想看每二十公克一組，各組有幾顆。', 3],
  ['教練記錄全隊每個人跑一百公尺的秒數，想看秒數集中在哪個範圍。', 3], ['客運公司記錄一百位乘客的等車時間，每五分鐘一組，想看等多久的人最多。', 3], ['遊戲設計師記錄五百位玩家通過第一關花的時間，想看時間的分布。', 3]]
const WHY = [
  ['比較幾個類別的數量，為什麼用長條圖？', ['長條的高低可以直接比多少', '長條圖比較好畫', '長條圖會自動算出每一項的百分率'], '長條圖每一個類別一根長條，高度就是數量。哪一項多、哪一項少，看長條高低就知道。'],
  ['看一個量的變化，為什麼用折線圖？', ['線的升降能顯示變多還是變少', '折線圖的點比較小，可以畫比較多筆資料', '因為只有折線圖的橫軸可以寫上數字'], '折線圖照時間先後把點連起來。線往上是增加，往下是減少，越陡表示變化越快。'],
  ['看各部分佔全體的多少，為什麼用圓形圖？', ['整個圓代表全體，每一塊的大小就是所佔的比例', '圓形圖畫起來比較省空間', '因為項目超過三個就只能用圓形圖'], '圓形圖用一整個圓代表 100%。每一部分佔的比例越高，那一塊就越大。'],
  ['這份資料為什麼用直方圖，不用長條圖？', ['資料是連續的數量，要分組看分布', '資料的筆數比較多', '因為直方圖的長條可以畫得比較高'], '身高、重量、時間這類連續的數量，先由小到大分組，再數每一組有幾筆。直方圖能看出資料集中在哪一段。']]
T('s2.d2.c', 2, 2, false, rng => {
  const i = rng.int(0, SITS.length - 1), [text, t] = SITS[i], [wp, wo, we] = WHY[t]
  return { params: { i }, ...item(text + '用哪一種圖最合適？', [
    S('先想這份資料要看什麼', `這份資料要看的是：${PURPOSE[t]}。`, C(PURPOSE, t), '回到題目，找「想比較」「想看變化」「佔多少」「集中在哪裡」這類的字。', '這份資料要看的是什麼？'),
    S('選出對應的圖', `${PURPOSE[t]}，用${CHARTS[t]}。`, C(CHARTS, t))], R(1, wp, wo, we),
  ['先找出這份資料想回答的問題。', '比多少、看變化、看佔全體多少、看分布，各用不同的圖。'],
  [E('bar', '選成比多少的圖', 0, '這種圖用來比較幾個類別各有多少。再看一次這份資料想知道的是什麼。', 0),
    E('line', '選成看變化的圖', 1, '這種圖用來看同一個量隨時間的變化。再看一次這份資料想知道的是什麼。', 0),
    E('pie', '選成看比例的圖', 2, '這種圖用來看每一部分佔全體的多少。再看一次這份資料想知道的是什麼。', 0),
    E('hist', '選成看分布的圖', 3, '這種圖用來看連續的數量分組以後的分布。再看一次這份資料想知道的是什麼。', 0)]) }
})
// Surveys that end in a pie chart: names of four parts, realistic totals with whole percents, counter word.
const PIES = {
  club: { names: ['桌遊社', '籃球社', '美術社', '合唱團'], Ns: [20, 25], cu: '人', head: '人數', intro: N => `七年三班有 ${N} 人，每人參加一個社團。` },
  staple: { names: ['飯', '麵', '水餃', '三明治'], Ns: [20, 25], cu: '人', head: '人數', intro: N => `班長調查全班 ${N} 人戶外教學的午餐想吃什麼，每人選一種。` },
  pet: { names: ['狗', '貓', '魚', '沒有養'], Ns: [50], cu: '戶', head: '戶數', intro: N => `里長向社區的 ${N} 戶家庭調查養寵物的情形，每戶選一項。` } }
// Four positive counts that add up to N.
function parts(rng, N) {
  const cuts = rng.shuffle(range(2, N - 2)).slice(0, 3).sort((x, y) => x - y)
  return [cuts[0], cuts[1] - cuts[0], cuts[2] - cuts[1], N - cuts[2]]
}
T('s2.d3.a', 2, 3, false, rng => {
  const key = rng.pick(Object.keys(PIES)), c = PIES[key], N = rng.pick(c.Ns), n = parts(rng, N), kind = rng.int(0, 1), p = n.map(v => v * 100 / N), j = rng.pick([0, 1, 2, 3].filter(i => p[i] <= 80)), bad = kind ? p[j] + 10 : n[j]
  const shown = p.map((v, i) => i === j ? bad : v), gap = Math.abs(sum(shown) - 100)
  return { params: { key, n, kind, j }, ...item(`${c.intro(N)}小安把每一項的${c.head}換成百分率，準備畫圓形圖。表上有一項的百分率算錯了。算錯的那一項，正確的百分率是多少？寫整數，不用寫 %。`, [
    S('先把表上的百分率加起來檢查', `${shown.join(' + ')} = ${sum(shown)}，不是 100，所以有地方算錯。`, I(sum(shown)), '把最右邊一欄的四個數加起來。', '小安寫的四個百分率，加起來是多少？'),
    S('找出算錯的項目', `正確的百分率依序是 ${p.map(v => v + '%').join('、')}。「${c.names[j]}」寫的是 ${bad}%，不對。`, C(c.names, j), `每一項都用${c.head}除以全部，再乘以一百，和表上寫的對照。`, '哪一個項目的百分率算錯了？'),
    S('算出正確的百分率', `${n[j]} ÷ ${N} × 100% = ${p[j]}%。`, I(p[j], '%'))],
  R(0, '畫圓形圖以前，為什麼要檢查百分率的合計？', ['四項合起來就是全體', '合計越大，畫出來的圓形圖越清楚', '合計是多少，圓就要分成多少塊'], '圓形圖的整個圓是 100%。四項不重複也不遺漏，百分率合計就應該是 100%。合計不對，表示有地方算錯。'),
  ['四個百分率合起來應該是百分之百。先檢查合計。', '一項一項重算：數量除以全部，再乘以一百。'],
  [E('his', '寫成小安的答案', bad, kind ? '這是小安寫的百分率，它是錯的。用數量除以全部重算。' : '這是數量。小安把數量直接寫成百分率了，還要除以全部。', 2),
    E('count', '寫成數量', n[j], '這是數量，不是百分率。還要除以全部，再乘以一百。', 2),
    E('gap', '寫成合計差多少', gap, '這是表上的合計和百分之百相差的數，不是這一項的百分率。', 0)],
  { type: 'table', data: [['項目', c.head, '小安算的百分率'], ...c.names.map((t, i) => [t, String(n[i]), shown[i] + '%'])], alt: `表格。左欄是四個項目，中間是${c.head}，右欄是小安算的百分率。` }) }
})
// Two groups of different size compared by rate: [yes, no] columns; T: sizes with whole percents.
const RATES = {
  sprout: { rows: ['甲種種子', '乙種種子'], cols: ['發芽', '沒發芽'], cu: '顆', T: [20, 25, 40, 50], yes: '發芽', intro: '農場試種兩種種子，兩星期後記錄有沒有發芽。' },
  bus: { rows: ['紅線公車', '藍線公車'], cols: ['準時', '誤點'], cu: '班', T: [20, 25, 40, 50], yes: '準時', intro: '客運公司記錄兩條路線昨天每一班車有沒有準時到站。' },
  shots: { rows: ['小安', '小美'], cols: ['投進', '沒進'], cu: '球', T: [20, 25, 40, 50], yes: '投進', intro: '小安和小美這個星期練習罰球，記錄每一球有沒有投進。' } }
T('s2.d3.b', 2, 3, true, rng => {
  const key = rng.pick(Object.keys(RATES)), c = RATES[key], T1 = rng.pick(c.T), T2 = rng.pick(c.T.filter(v => v !== T1)), grid = T => range(6, 18).map(v => v * 5).filter(p => p * T % 100 === 0)
  const p1 = rng.pick(grid(T1)), p2 = rng.pick(grid(T2).filter(p => p !== p1)), a = [T1 * p1 / 100, T2 * p2 / 100], T = [T1, T2], d = Math.abs(p1 - p2), m = [[a[0], T1 - a[0]], [a[1], T2 - a[1]]]
  const mixed = Math.abs(a[0] - a[1]) * 100 / (T1 + T2)
  const one = i => S(`算出${c.rows[i]}${c.yes}的百分率`, `${a[i]} ÷ ${T[i]} × 100% = ${[p1, p2][i]}%。`, I([p1, p2][i], '%'), '全體是這一列的合計，不是另一列，也不是右下角。', `${c.rows[i]}${c.yes}的佔自己全部的百分之幾？`)
  return { params: { key, T1, T2, p1, p2 }, ...item(`${c.intro}${c.rows[0]}${c.yes}的百分率，和${c.rows[1]}${c.yes}的百分率，兩個數字相差多少？寫整數。`, [one(0), one(1),
    S('兩個百分率相減', `${Math.max(p1, p2)} − ${Math.min(p1, p2)} = ${d}。`, I(d))],
  R(2, `為什麼不直接比${c.yes}的${c.cu}數？`, ['兩邊的全體不一樣多', '表上讀不到數量', '相減以後數字太小，看不出差別'], `${c.rows[0]}一共 ${T1} ${c.cu}，${c.rows[1]}一共 ${T2} ${c.cu}。全體不一樣多時，要換成百分率才能公平比較。`),
  ['兩列各自算：用那一格除以那一列的合計，再乘以一百。', '兩個百分率算出來以後，大的減小的。'],
  [E('counts', '直接比數量', Math.abs(a[0] - a[1]), `這是${c.yes}的${c.cu}數相差多少。兩邊的全體不一樣多，要先換成百分率。`, 0),
    E('totals', '比成全體的差', Math.abs(T1 - T2), '這是兩邊全體相差多少。題目問的是兩個百分率相差多少。', 0),
    E('bigger', '寫成較高的百分率', Math.max(p1, p2), '這是比較高的那個百分率。題目問的是兩個百分率相差多少。', 2),
    E('smaller', '寫成較低的百分率', Math.min(p1, p2), '這是比較低的那個百分率。題目問的是兩個百分率相差多少。', 2),
    Number.isInteger(mixed) ? E('mixed', '用全部的合計當全體', mixed, '兩列要各自用自己的合計當全體，不能用右下角全部的合計。', 0) : null], ynFig(c, m)) }
})
const walkFixed = { type: 'table', data: [['', '走路', '搭公車', '合計'], ['七年級', '18', '22', '40'], ['八年級', '13', '12', '25'], ['合計', '31', '34', '65']], alt: '列聯表。橫列是七年級和八年級，直行是走路和搭公車，最右邊和最下面是合計。' }
B('s2.b1', 2, 1, false, item('這是某個社區七、八年級學生上學方式的列聯表。「八年級」那一列和「搭公車」那一行交叉的格子寫 12。這個 12 代表什麼？', [
  S('看這一格在哪一列', '這一格在「八年級」那一列，所以說的是八年級學生。', C(['八年級學生', '七年級學生', '全部的學生'], 0), '從這一格往左看，看最左邊寫什麼。', '這一格說的是哪一群學生？'),
  S('再看這一格在哪一行', '這一格在「搭公車」那一行。兩個條件都要符合：八年級，而且搭公車。', C(['八年級搭公車的有 12 人', '八年級一共有 12 人', '搭公車的一共有 12 人', '八年級不搭公車的有 12 人'], 0))],
R(1, '列聯表裡面的一格，要符合幾個條件？', ['兩個：它的列和它的行', '一個：它在哪一列', '三個：列、行，還有合計'], '每一格同時屬於一個橫列和一個直行。這一格是「八年級」而且「搭公車」的人數。'),
['從這一格往左看，再往上看。', '這一格要同時符合列和行的條件。'],
[E('row_total', '當成整列的合計', 1, '八年級的總人數寫在這一列最右邊的合計。', 1), E('col_total', '當成整行的合計', 2, '搭公車的總人數寫在這一行最下面的合計。', 1), E('other_cell', '看成旁邊那一格', 3, '八年級不搭公車的，是同一列的另一格。', 1)], walkFixed))
B('s2.b2', 2, 2, false, item('下面哪些資料適合畫成折線圖？選出全部。', [
  S('想一想折線圖看的是什麼', '折線圖照時間先後把點連起來，看同一個量的變化。', C(['同一個量隨時間的變化', '幾個類別各有多少', '每一部分佔全體的多少'], 0), '折線圖的線往上或往下，代表什麼？', '折線圖用來看什麼？'),
  S('選出要看變化的資料', '月平均氣溫和植物的高度，都是同一個量照時間記錄。顏色是類別，彩色筆的比例是佔全體多少，身高分組是分布。', M(['一個城市十二個月的月平均氣溫', '一株植物每個星期的高度', '全班同學最喜歡的顏色各有幾人', '一盒彩色筆裡每種顏色各佔幾分之幾', '全班同學的身高分組後每組的人數'], [0, 1]))],
R(1, '「最喜歡的顏色各有幾人」為什麼不用折線圖？', ['顏色沒有先後順序，連線沒有意義', '顏色的種類太少，畫不出一條線', '折線圖的縱軸不能寫人數'], '折線圖的線代表從前一個時間到後一個時間的變化。紅色和藍色之間沒有「變化」，連起來沒有意義。'),
['折線圖的橫軸通常是時間。', '找出「同一個量，照時間先後記錄」的資料。'],
[E('category', '選到類別資料', [0, 2], '顏色是類別，沒有先後順序，用長條圖。另外，還有一份看變化的資料沒有選到。', 1),
  E('category', '選到類別資料', [1, 2], '顏色是類別，沒有先後順序，用長條圖。另外，還有一份看變化的資料沒有選到。', 1),
  E('share', '選到佔全體多少的資料', [0, 3], '每種顏色佔全體的幾分之幾，用圓形圖。另外，還有一份看變化的資料沒有選到。', 1),
  E('spread', '選到分布的資料', [0, 4], '身高分組以後每組的人數，是連續數量的分布，用直方圖。另外，還有一份看變化的資料沒有選到。', 1),
  E('spread', '選到分布的資料', [1, 4], '身高分組以後每組的人數，是連續數量的分布，用直方圖。另外，還有一份看變化的資料沒有選到。', 1)]))
B('s2.b3', 2, 2, true, item('小明調查同學養的寵物：狗 9 人、貓 7 人、魚 4 人、鳥 2 人。他畫了折線圖，把狗、貓、魚、鳥四個點用線連起來。這張圖最主要的問題是什麼？', [
  S('先看這份資料是哪一種', '狗、貓、魚、鳥是四個類別。資料是每一類有幾人。', C(['幾個類別各有多少', '同一個量隨時間的變化', '連續的數量分組後的分布'], 0), '橫軸上的狗、貓、魚、鳥，是時間、數量，還是類別？', '這份資料是哪一種？'),
  S('找出圖的問題', '折線的升降代表變化。寵物的種類沒有先後順序，從「狗」連到「貓」的線沒有意義。應該用長條圖。', C(['寵物的種類沒有先後順序，連線沒有意義', '折線圖最多只能畫三個點', '人數不能當折線圖的縱軸', '要先換成百分率才能畫圖'], 0))],
R(1, '這份資料改用哪一種圖比較合適？', ['長條圖，比較四類各有多少', '直方圖，把四個類別當作四組', '折線圖，但點要由高到低重排'], '四個類別各有幾人，要比多少，用長條圖。直方圖的橫軸要是連續的數量，寵物種類不是。'),
['折線圖的線，是用來表示什麼的？', '想一想：從一種寵物到另一種寵物，有沒有「變化」可以看？'],
[E('points', '以為點數有限制', 1, '折線圖可以畫很多個點，例如一年十二個月的氣溫。', 1), E('axis', '以為縱軸不能是人數', 2, '折線圖的縱軸可以是人數，例如每天的到館人數。', 1), E('percent', '以為要先換百分率', 3, '畫圖不必先換成百分率。問題在線，不在數字。', 1)]))
const glassFixed = { type: 'table', data: [['', '戴眼鏡', '沒戴眼鏡', '合計'], ['七年級', '12', '28', '40'], ['八年級', '15', '10', '25'], ['合計', '27', '38', '65']], alt: '列聯表。橫列是七年級和八年級，直行是戴眼鏡和沒戴眼鏡，最右邊和最下面是合計。' }
B('s2.b4', 2, 3, false, item('這是某個社團七、八年級學生戴眼鏡情形的列聯表。下面哪些說法是對的？選出全部。', [
  S('算七年級戴眼鏡的百分率', '12 ÷ 40 × 100% = 30%。', I(30, '%'), '全體是七年級的合計。', '七年級裡，戴眼鏡的佔七年級的百分之幾？'),
  S('算八年級戴眼鏡的百分率', '15 ÷ 25 × 100% = 60%。', I(60, '%'), '全體是八年級的合計。', '八年級裡，戴眼鏡的佔八年級的百分之幾？'),
  S('一句一句檢查', '人數：八年級 15 人比七年級 12 人多。百分率：七年級 30% 比八年級 60% 低。戴眼鏡的一共 27 人。沒戴眼鏡 38 人，超過 65 人的一半。八年級是 25 人，不是 40 人。', M(['八年級戴眼鏡的人數比七年級多', '七年級戴眼鏡的百分率比八年級高', '兩個年級戴眼鏡的一共 27 人', '全部學生裡，沒戴眼鏡的超過一半', '八年級一共有 40 人'], [0, 2, 3]))],
R(2, '七年級戴眼鏡的人數比較少。為什麼還要算百分率才能比「哪個年級比較常戴眼鏡」？', ['兩個年級的人數不一樣多', '百分率比人數好算', '表上沒有寫七年級戴眼鏡的人數'], '七年級 40 人，八年級 25 人，全體不一樣多。要比哪個年級戴眼鏡的情形比較普遍，就要各自除以自己的全體。'),
['每一句都回到表上找數字來核對。', '比人數直接看格子；比百分率要各自除以那一列的合計。'],
[E('rate', '百分率比反了', [0, 1, 2], '七年級戴眼鏡的百分率比較低。兩個年級要各自除以自己的合計。另外，還有一句對的沒有選到。', 0),
  E('rate', '百分率比反了', [1, 2, 3], '七年級戴眼鏡的百分率比較低。兩個年級要各自除以自己的合計。另外，還有一句對的沒有選到。', 0),
  E('row', '看錯列', [0, 2, 4], '八年級的人數寫在八年級那一列的合計。另外，還有一句對的沒有選到。', 2),
  E('row', '看錯列', [0, 3, 4], '八年級的人數寫在八年級那一列的合計。另外，還有一句對的沒有選到。', 2)], glassFixed))

// ---- mix sets ----
// Set 1: a class rope-skipping test, from an unfinished tally to the pass rate.
X(1, rng => {
  const key = rng.pick(['rope', 'situp']), c = HC[key], N = rng.pick([20, 25]), n = bell(rng, c.k, N), L = labs(c), j = rng.int(1, c.k - 2), goal = N * 4 / 5
  const test = key === 'rope' ? '一分鐘跳繩' : '一分鐘仰臥起坐'
  // pass line: the lowest class boundary that leaves fewer than 80% above it
  const g = range(1, c.k - 1).find(i => sum(n.slice(i)) < goal), x = c.lo + g * c.w, pass = sum(n.slice(g)), others = n.filter((_, i) => i !== j), pj = n[j] * 100 / N
  const first = item(`第 1 步。全班 ${N} 人做${test}測驗。老師照次數分組，已經數好五組的人數，寫在表上。「${L[j]}」這一組還沒數。這一組有幾人？`, [
    S('把已經數好的五組加起來', `${others.join(' + ')} = ${N - n[j]}。`, I(N - n[j]), '把表上寫了數字的五格加起來。', '已經數好的五組，合起來有幾人？'),
    S('用全班人數去減', `${N} − ${N - n[j]} = ${n[j]}。`, I(n[j], '人'))],
  R(1, '為什麼用全班人數減掉其他五組，就是這一組的人數？', ['每個人都剛好算在六組裡的其中一組', '這一組的人數比其他組少', '全班人數是六組人數的平均'], '每一位同學的成績只會落在一組。六組人數相加等於全班人數，所以全班減掉五組，就是剩下那一組。'),
  ['六組的人數加起來，等於全班的人數。', '先把已經知道的五組加起來。'],
  [E('sum_known', '寫成五組的和', N - n[j], '這是已經數好的五組的人數。還要用全班的人數去減。', 0), E('whole', '寫成全班人數', N, '這是全班的人數。題目問的是還沒數的那一組。', 1)],
  { type: 'table', data: [[c.xl, '人數'], ...L.map((t, i) => [t, i === j ? '?' : String(n[i])])], alt: '次數分配表。左欄是六個組別，右欄是人數，其中一格寫問號。' })
  const second = item(`第 2 步。全班 ${N} 人，「${L[j]}」這一組有 ${n[j]} 人。這一組佔全班的百分之幾？寫整數，不用寫 %。`, [
    S('用這一組的人數除以全班人數', `${n[j]} ÷ ${N} = ${pj / 100}。`, D(String(pj / 100)), '這一組的人數當被除數，全班的人數當除數。', `${n[j]} ÷ ${N} 是多少？寫小數。`),
    S('換成百分率', `${pj / 100} × 100% = ${pj}%。`, I(pj, '%'))],
  R(0, '算百分率時，除數為什麼是全班人數？', ['全班是這一題的全體', '全班人數比這一組的人數大', '除數要用題目裡最大的數'], '百分率 = 部分 ÷ 全體 × 100%。題目問的是佔「全班」的多少，全體就是全班的人數。'),
  ['百分率是部分除以全體，再乘以一百。', '這一題的全體是全班的人數。'],
  [E('count', '寫成人數', n[j], '這是人數。還要除以全班的人數，再乘以一百。', 0), E('rest', '算成其他組', 100 - pj, '這是其他五組合起來的百分率。', 1)])
  const third = item(`第 3 步。老師把全班 ${N} 人的成績畫成直方圖。${rule(c)}${x} ${c.u}以上算通過。通過的有幾人？`, [
    S('找出要加的組', `最小的數不小於 ${x} 的組有 ${c.k - g} 組：${L.slice(g).map(t => `「${t}」`).join('')}。`, I(c.k - g), '從最小的數剛好是通過標準的那一組開始，往右數到最後一組。', '要加起來的有幾組？'),
    S('把這幾組的人數加起來', `${n.slice(g).join(' + ')} = ${pass}。`, I(pass, '人'))],
  R(0, `剛好做 ${x} ${c.u}的同學有沒有通過？`, ['有，「以上」包含剛好等於', '沒有，要超過才算', '看不出來，因為直方圖沒有畫出這個數'], `「${x} ${c.u}以上」包含剛好 ${x} ${c.u}。這位同學在「${L[g]}」這一組，算通過。`),
  ['通過的同學在哪幾組？從通過標準那一組往右找。', '把這幾組長條的高度加起來。'],
  [E('one_group', '只讀了一組', n[g], '這只是其中一組。右邊的每一組也都通過。', 0), E('one_more', '多加了一組', sum(n.slice(g - 1)), '多加了左邊的一組。那一組的同學沒有達到通過標準。', 0), E('fail', '算成沒通過的', N - pass, '這是沒有通過的人數。', 0)], hist(c, n))
  const fourth = item(`第 4 步。全班 ${N} 人，通過的有 ${pass} 人。老師的目標是通過的人至少佔全班的 80%。還要再多幾人通過，才會達到目標？`, [
    S('算出目標是幾人', `${N} × 80 ÷ 100 = ${goal}。至少要 ${goal} 人通過。`, I(goal), '全班人數乘以八十，再除以一百。', `全班 ${N} 人的 80% 是幾人？`),
    S('和現在通過的人數比', `${goal} − ${pass} = ${goal - pass}。`, I(goal - pass, '人'))],
  R(0, '80% 為什麼要先換成人數？', ['要和通過的人數比，兩邊要是同一種量', '百分率一定比人數大，不能相減', '換成人數以後，目標會變得比較低'], '目標是百分率，現在知道的是人數。把 80% 換成人數，兩個人數才能相減，算出還差幾人。'),
  ['先算全班的百分之八十是幾人。', '目標人數減掉現在通過的人數。'],
  [E('goal', '寫成目標人數', goal, '這是目標的人數。題目問還要再多幾人。', 1), E('fail', '寫成沒通過的人數', N - pass, '這是現在沒通過的人數。不必全部通過，達到百分之八十就可以。', 0),
    E('percent_gap', '用百分率去減人數', 80 - pass, '八十是百分率，不是人數。要先把它換成人數。', 0)])
  return { params: { key, n, j }, context: `全班 ${N} 人做${test}測驗。老師要整理成績，看有多少人通過。`, items: [[1, first], [1, second], [1, third], [1, fourth]] }
})
// Set 2: grading one day's oranges from a percent histogram.
X(2, rng => {
  const c = HC.orange, N = rng.pick([200, 300, 400, 500]), p = bell(rng, c.k, 20).map(v => v * 5), L = labs(c), j = rng.int(1, c.k - 2), g = rng.int(3, 4), x = c.lo + g * c.w, P = sum(p.slice(g)), cnt = N * P / 100, box = rng.pick([12, 15, 16]), full = Math.floor(cnt / box), left = cnt - full * box
  const others = p.filter((_, i) => i !== j), cj = N * p[j] / 100
  const first = item(`第 1 步。果園今天採收一批橘子，照重量分成六組，算出每一組佔全部的百分率。「${L[j]}」這一組的百分率還沒填。這一組佔全部的百分之幾？寫整數，不用寫 %。`, [
    S('把已經知道的百分率加起來', `${others.join(' + ')} = ${100 - p[j]}。`, I(100 - p[j]), '把表上寫了百分率的五格加起來。', '已經知道的五組，百分率合起來是多少？'),
    S('用 100% 去減', `100 − ${100 - p[j]} = ${p[j]}，是 ${p[j]}%。`, I(p[j], '%'))],
  R(1, '六組的百分率合起來，為什麼是 100%？', ['六組合起來就是全部的橘子', '每組都不到 100%', '因為這批橘子的顆數剛好是 100 的倍數'], '每一顆橘子都算在其中一組，不重複也不遺漏。六組合起來就是全體，全體是 100%。'),
  ['六組的百分率合起來是百分之百。', '先把已經知道的五組加起來。'],
  [E('sum_known', '寫成五組的和', 100 - p[j], '這是已經知道的五組的百分率。還要用百分之百去減。', 0), E('whole', '寫成全部', 100, '全部是百分之百。這一組只是其中一部分。', 1)],
  { type: 'table', data: [['重量（公克）', '百分率'], ...L.map((t, i) => [t, i === j ? '?' : p[i] + '%'])], alt: '表格。左欄是六個重量組別，右欄是每一組佔全部的百分率，其中一格寫問號。' })
  const second = item(`第 2 步。這批橘子一共 ${N} 顆，「${L[j]}」這一組佔 ${p[j]}%。這一組有幾顆？`, [
    S('算出 1% 是幾顆', `${N} ÷ 100 = ${N / 100}。`, I(N / 100), '全部的顆數平分成一百份，看一份是多少。', '這批橘子的 1% 是幾顆？'),
    S('乘以百分率的數字', `${N / 100} × ${p[j]} = ${cj}。`, I(cj, '顆'))],
  R(0, '為什麼先算 1% 是幾顆？', ['知道一份是多少，再乘以份數', '1% 就是這一組的顆數', '顆數太大，要先變小才能算'], `${p[j]}% 是 ${p[j]} 個 1%。先算 1% 是 ${N / 100} 顆，再乘以 ${p[j]}。`),
  ['百分之一是全部的一百分之一。', '這一組佔百分之幾，就是幾個百分之一。'],
  [E('percent', '寫成百分率', p[j], '這是百分率。這批橘子不是一百顆，要換成顆數。', 0), E('one_percent', '寫成百分之一的顆數', N / 100, '這是百分之一的顆數。還要乘以這一組的百分率。', 1), E('rest', '算成其他組', N - cj, '這是其他五組合起來的顆數。', 1)])
  const third = item(`第 3 步。這是這批橘子的直方圖，縱軸是每一組佔全部的百分率。${rule(c)}重量 ${x} 公克以上的可以裝禮盒。可以裝禮盒的橘子佔全部的百分之幾？寫整數，不用寫 %。`, [
    S('找出要加的組', `最小的數不小於 ${x} 的組有 ${c.k - g} 組：${L.slice(g).map(t => `「${t}」`).join('')}。`, I(c.k - g), '從最小的數剛好是禮盒標準的那一組開始，往右數到最後一組。', '要加起來的有幾組？'),
    S('把這幾組的百分率加起來', `${p.slice(g).join(' + ')} = ${P}，是 ${P}%。`, I(P, '%'))],
  R(1, '幾組的百分率為什麼可以直接相加？', ['它們的全體相同，都是這一批橘子', '相加以後不會超過 100%', '相鄰的組才可以相加'], '這幾組的百分率都是和同一個全體（這批橘子）比的，所以可以直接相加。'),
  ['可以裝禮盒的橘子在哪幾組？', '把這幾組長條的百分率加起來。'],
  [E('one_group', '只讀了一組', p[g], '這只是其中一組。右邊的每一組也都可以裝禮盒。', 0), E('one_more', '多加了一組', sum(p.slice(g - 1)), '多加了左邊的一組。那一組的橘子比禮盒標準輕。', 0), E('rest', '算成不能裝的', 100 - P, '這是不能裝禮盒的橘子佔的百分率。', 0)], pctHist(c, p))
  const fourth = item(`第 4 步。這批橘子一共 ${N} 顆，可以裝禮盒的佔 ${P}%。每一盒要裝滿 ${box} 顆。最多可以裝滿幾盒？`, [
    S('算出可以裝禮盒的顆數', `${N} ÷ 100 × ${P} = ${cnt}。`, I(cnt), '先算全部的百分之一是幾顆，再乘以百分率的數字。', '可以裝禮盒的橘子有幾顆？'),
    S('除以每盒的顆數，只算裝滿的', left ? `${box} × ${full} = ${box * full}，還剩 ${left} 顆，不夠再裝滿一盒。可以裝滿 ${full} 盒。` : `${cnt} ÷ ${box} = ${full}，剛好裝完。可以裝滿 ${full} 盒。`, I(full, '盒'))],
  R(1, '除不盡的時候，剩下的橘子為什麼不能再算一盒？', ['每一盒都要裝滿才算', '剩下的橘子重量不到禮盒的標準', '盒數要四捨五入，剩下的比較少就捨去'], `題目說每一盒要裝滿 ${box} 顆。剩下的橘子不到 ${box} 顆，裝不滿，所以不算一盒。`),
  ['先把百分率換成顆數。', '顆數除以每盒的顆數。只算裝滿的盒數。'],
  [left ? E('round_up', '多算一盒', full + 1, '剩下的橘子不夠裝滿一盒，不能算。', 1) : null, E('count', '寫成顆數', cnt, '這是可以裝禮盒的顆數。還要除以每盒的顆數。', 1),
    E('all', '用全部的橘子去裝', Math.floor(N / box), '這是用全部的橘子去算。只有達到標準的才能裝禮盒。', 0)])
  return { params: { N, p, j, g, box }, context: `果園今天採收了 ${N} 顆橘子。老闆照重量分組，要算出有多少橘子可以裝禮盒。`, items: [[1, first], [1, second], [1, third], [1, fourth]] }
})
// Set 3: club sign-up. Grade-7 total and one club share give whole percents; the club's members then get a histogram.
const SIGN = [[50, 10], [50, 20], [50, 25], [40, 10], [40, 20], [25, 10]]
const GOALS = [['想讓大家一眼看出，七年級的報名裡三個社團各佔多少比例', 2], ['想比較三個社團的七年級報名人數，看哪一個最多', 0], ['想看桌遊社這六個星期每週的出席人數怎麼變化', 1]]
X(3, rng => {
  const c = { rows: ['七年級', '八年級'], cols: ['桌遊社', '籃球社', '美術社'] }, [R0, a] = rng.pick(SIGN), b = rng.int(6, R0 - a - 6), m = [[a, b, R0 - a - b], [rng.int(8, 20), rng.int(8, 20), rng.int(8, 20)]]
  const k = rng.int(1, 2), RT = m.map(sum), pa = a * 100 / R0, [goal, t] = rng.pick(GOALS), hrs = bell(rng, 4, a), hl = ['1～2', '2～3', '3～4', '4～5'], gi = rng.int(1, 2), hx = gi + 1, hc = sum(hrs.slice(gi)), hp = hc * 100 / a
  const o = m[0].filter((_, i) => i !== k), known = o[0] + o[1], wrongs = [0, 1, 2, 3].filter(i => i !== t)
  const first = item(`第 1 步。學校辦社團報名，每人報一個社團，結果整理成列聯表。七年級報名${c.cols[k]}的那一格寫問號。這一格是幾人？`, [
    S('把七年級已經知道的兩格加起來', `${o[0]} + ${o[1]} = ${known}。`, I(known), '找到「七年級」那一列，把寫了數字的兩格加起來，不含合計。', '「七年級」這一列已經知道的兩格，合起來是多少？'),
    S('用七年級的合計去減', `${RT[0]} − ${known} = ${m[0][k]}。`, I(m[0][k], '人'))],
  R(1, '這一題為什麼不用右下角的合計去減？', ['右下角還包含八年級的人', '右下角的數是用來算百分率的', '右下角的數比七年級的合計小'], `右下角是兩個年級全部的報名人數。問號在七年級那一列，要用七年級自己的合計 ${RT[0]} 去減。`),
  ['問號在哪一列？用那一列的合計。', '合計減掉同一列已經知道的兩格。'],
  [E('one_only', '只減了一格', RT[0] - o[0], '這一列還有另一格也要減掉。', 0), E('one_only_b', '只減了一格', RT[0] - o[1], '這一列還有另一格也要減掉。', 0), E('sum_known', '寫成已知兩格的和', known, '這是已經知道的兩格相加。還要用合計去減它。', 1),
    E('from_all', '用全部的合計去減', sum(RT) - known, '右下角是全部的合計，包含八年級。要用七年級自己的合計。', 1)], tableFig(c, m, { totals: true, hide: [[0, k]] }))
  const second = item(`第 2 步。七年級一共 ${R0} 人報名，其中報名桌遊社的有 ${a} 人。兩個年級合起來一共 ${sum(RT)} 人報名。七年級裡，報名桌遊社的佔七年級的百分之幾？寫整數，不用寫 %。`, [
    S('找出全體', `題目問的是佔「七年級」的多少，全體是七年級的 ${R0} 人，不是 ${sum(RT)} 人。`, I(R0), '「佔誰的百分之幾」，那個「誰」就是全體。', '這一題的全體是幾人？'),
    S('算出百分率', `${a} ÷ ${R0} × 100% = ${pa}%。`, I(pa, '%'))],
  R(0, `為什麼不除以 ${sum(RT)}？`, ['題目只在七年級裡面比', '這個數除不盡', '兩個年級的合計只能用在八年級'], `「七年級裡」表示只看七年級，全體是 ${R0} 人。除以 ${sum(RT)} 算出來的是佔全部報名學生的百分率。`),
  ['先找「佔誰的百分之幾」裡的那個誰。', '用桌遊社的人數除以全體，再乘以一百。'],
  [E('count', '寫成人數', a, '這是人數。還要除以全體，再乘以一百。', 1), E('rest', '算成其他社團', 100 - pa, '這是七年級報名其他社團的百分率。', 1),
    Number.isInteger(a * 100 / sum(RT)) ? E('whole', '除以全部的合計', a * 100 / sum(RT), '這是佔全部報名學生的百分率。題目的全體只有七年級。', 0) : null])
  const third = item(`第 3 步。七年級報名的 ${R0} 人裡，桌遊社佔 ${pa}%。學務處要做一張海報，${goal}。用哪一種圖最合適？`, [
    S('先想海報要讓人看到什麼', `海報要呈現的是：${PURPOSE[t]}。`, C(PURPOSE, t), '回到題目，找學務處「想」做什麼。', '這張海報要呈現的是什麼？'),
    S('選出對應的圖', `${PURPOSE[t]}，用${CHARTS[t]}。`, C(CHARTS, t))],
  R(1, WHY[t][0], WHY[t][1], WHY[t][2]),
  ['先找出這張海報想回答的問題。', '比多少、看變化、看佔全體多少、看分布，各用不同的圖。'],
  wrongs.map(i => E('chart' + i, '選到別種目的的圖', i, ['這種圖用來比較幾個類別各有多少。', '這種圖用來看同一個量隨時間的變化。', '這種圖用來看每一部分佔全體的多少。', '這種圖用來看連續的數量分組以後的分布。'][i] + '再看一次海報想呈現的是什麼。', 0)))
  const fourth = item(`第 4 步。桌遊社的七年級社員有 ${a} 人。社長調查他們每週玩桌遊的時間，畫成直方圖。每一組包含最小的數，不包含最大的數，例如「2～3」是 2 小時以上、未滿 3 小時。每週玩 ${hx} 小時以上的社員，佔這 ${a} 人的百分之幾？寫整數，不用寫 %。`, [
    S('算出符合的人數', `${hrs.slice(gi).join(' + ')} = ${hc}。`, I(hc), '從最小的數剛好是題目那個數的組開始，往右全部加起來。', `每週玩 ${hx} 小時以上的社員有幾人？`),
    S('換成百分率', `${hc} ÷ ${a} × 100% = ${hp}%。`, I(hp, '%'))],
  R(1, '這一題的全體是誰？', ['桌遊社的七年級社員', '七年級報名的學生', '最高的那一組'], `題目問的是佔「這 ${a} 人」的多少，全體就是桌遊社的七年級社員 ${a} 人。`),
  ['先把符合的幾組人數加起來。', '全體是桌遊社的七年級社員。用符合的人數除以全體，再乘以一百。'],
  [E('count', '寫成人數', hc, '這是人數。還要除以全體，再乘以一百。', 1), E('one_group', '只算了一組', hrs[gi] * 100 / a, '這只是其中一組的百分率。右邊的組也符合。', 0), E('rest', '算成另一邊', 100 - hp, '這是時間比較短的社員佔的百分率。', 0),
    Number.isInteger(hc * 100 / R0) ? E('grade', '除以七年級全部的人', hc * 100 / R0, '全體是桌遊社的七年級社員，不是七年級全部報名的學生。', 1) : null],
  histFig([1, 2, 3, 4, 5], hrs, '每週玩桌遊的時間（小時）', '人數（人）'))
  return { params: { m, k, t, hrs, gi }, context: '學校辦社團報名，七、八年級每人報一個社團。學務處要整理報名結果。', items: [[2, first], [2, second], [2, third], [1, fourth]] }
})
export const unit = U
