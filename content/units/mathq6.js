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
init('mathq6', 6, '可能性：很有可能還是很不可能', '看紀錄裡每種結果出現的次數，判斷下一次很有可能、很不可能，或哪一個比較可能。', ['用紀錄判斷很有可能、很不可能', '比較哪一個比較可能'], ['D-6-2'], [
  { up: '要先把幾種結果合起來看，或反過來找出能支持說法的紀錄。', down: '先做只要找出次數最多的結果的題目。' },
  { up: '要先把兩份紀錄合起來，或先換成百分率再比。', down: '先做兩個結果的次數相差很多的題目。' }])

// Percent in words, so the text under a chart never repeats a number that a question asks for.
const zhn = p => { const d = '零一二三四五六七八九', t = Math.floor(p / 10), u = p % 10; return (t > 1 ? d[t] : '') + (t ? '十' : '') + (u ? d[u] : '') }
// Bar chart of a record: names and counts.
const zhc = n => n < 100 ? zhn(n) : '零一二三四五六七八九'[Math.floor(n / 100)] + '百' + (n % 100 === 0 ? '' : n % 100 < 10 ? '零' + zhn(n % 100) : (n % 100 < 20 ? '一' : '') + zhn(n % 100))
const bars = (names, counts, xlabel, ylabel) => ({ type: 'bar_chart', data: names.map((x, i) => [x, counts[i]]), xlabel, ylabel, alt: `長條圖。橫軸是${xlabel}，縱軸是${ylabel.split('（')[0]}。${names.map((x, i) => x + zhc(counts[i]) + ylabel.split('（')[1].replace('）', '')).join('，')}。` })

K('用紀錄來想下一次', ['下一次的結果，沒有人能事先知道。', '但是可以看過去的紀錄：每一種結果各出現了幾次。', '出現次數很多的結果，下一次比較可能發生。出現次數很少的，比較不可能發生。'],
  ['上面是小安抽卡 50 次的紀錄。哪一種卡出現的次數最多？', '普通卡出現 44 次，比其他三種多很多。',
    '普通卡', ['稀有卡', '稀有卡只出現 4 次。看每一根長條上面的數字。'], ['傳說卡', '傳說卡只出現 1 次，是最少的。'], ['四種一樣多', '四根長條不一樣高，上面的數字也不同。']],
  { figure: bars(['普通卡', '稀有卡', '史詩卡', '傳說卡'], [44, 4, 1, 1], '抽到的卡', '次數（次）') })
K('很有可能、很不可能', ['紀錄裡絕大多數都是同一種結果時，說它「很有可能」發生。', '只出現很少次的結果，說它「很不可能」發生。', '抽卡 50 次，有 44 次是普通卡，只有 1 次是傳說卡。'],
  ['照這份紀錄，哪一個說法合理？', '50 次裡有 44 次是普通卡，佔絕大多數，所以下一次很有可能抽到普通卡。',
    '下一次很有可能抽到普通卡', ['下一次很有可能抽到傳說卡', '傳說卡 50 次裡只出現 1 次，是很不可能。'], ['下一次很不可能抽到普通卡', '普通卡出現 44 次，是最多的。'], ['四種卡的可能性差不多', '四種卡出現的次數差很多。']],
  { steps: ['看全部：一共 50 次。', '普通卡 44 次，佔絕大多數：下一次很有可能抽到普通卡。', '傳說卡只有 1 次：下一次很不可能抽到傳說卡。'] })
K('不是「一定」，也不是「不可能」', ['「很有可能」不等於「一定」。紀錄裡也有別的結果，下一次還是可能出現。', '「很不可能」不等於「不可能」。傳說卡出現過 1 次，表示它會發生，只是很少。', '最常見的錯，就是把話說得太滿。'],
  ['傳說卡在 50 次裡出現過 1 次。哪一個說法合理？', '出現過，就不是不可能。次數很少，所以是很不可能。',
    '下一次很不可能抽到傳說卡', ['下一次不可能抽到傳說卡', '它出現過 1 次，所以不能說不可能。'], ['下一次一定抽到傳說卡', '它只出現 1 次，是最少的。'], ['抽了 50 次，第 51 次該輪到傳說卡', '每一次抽卡都要看整份紀錄，不是看輪到誰。']])
K('差很多，才說「比較可能」', ['兩個結果的次數相差很多時，才說「甲比乙可能」。', '午餐水果：香蕉 26 天、橘子 24 天，只差 2 天。再多記幾天，可能就反過來。', '這時候只能說兩個差不多，不能說哪一個比較可能。'],
  ['紀錄：晴天 40 天、雨天 10 天。哪一個說法合理？', '40 天和 10 天相差很多，可以說晴天比雨天可能。',
    '晴天比雨天可能', ['雨天比晴天可能', '雨天只有 10 天，比晴天少很多。'], ['兩個差不多，不能比', '40 天是 10 天的 4 倍，相差很多。'], ['明天一定是晴天', '紀錄裡也有雨天，不能說一定。']],
  { steps: ['香蕉 26 天、橘子 24 天：只差 2 天，說「差不多」。', '香蕉 26 天、芭樂 4 天：相差很多。', '可以說「香蕉比芭樂可能」。'] })
K('總次數不同時，先換成百分率', ['兩份紀錄的總次數不一樣多時，不能只比次數。', '甲機夾 20 次，夾到 15 次。乙機夾 200 次，夾到 30 次。', '乙機夾到的次數比較多，但是它試的次數也多很多。要各自換成百分率再比。'],
  ['照上面的紀錄，哪一台比較可能夾到？', '甲機：15 ÷ 20 是 75%。乙機：30 ÷ 200 是 15%。相差很多，甲機比較可能夾到。',
    '甲機，夾到的佔 75%', ['乙機，夾到 30 次比較多', '乙機試了 200 次才夾到 30 次。總次數不同，要比百分率。'], ['兩台差不多', '75% 和 15% 相差很多。'], ['甲機，一定夾得到', '甲機也有 5 次沒夾到，不能說一定。']],
  { steps: ['甲機：15 ÷ 20 = 0.75，是 75%。', '乙機：30 ÷ 200 = 0.15，是 15%。', '75% 比 15% 高很多：甲機比乙機可能夾到。'] })

// Records with four outcomes: [lead(N), say(word, outcome), outcome names, x label, y label, unit].
const REC = [
  [N => `小安在遊戲裡抽卡，記下 ${N} 次抽到的屬性。`, (w, x) => `下一次${w}抽到「${x}」`, ['火屬性', '水屬性', '草屬性', '雷屬性'], '抽到的屬性', '次數（次）', '次'],
  [N => `小美記下 ${N} 次晚餐的主食。`, (w, x) => `下一次晚餐的主食${w}是「${x}」`, ['白飯', '麵條', '水餃', '粥'], '主食', '次數（次）', '次'],
  [N => `學校記下 ${N} 天午餐附的水果。`, (w, x) => `下一次午餐的水果${w}是「${x}」`, ['香蕉', '橘子', '芭樂', '葡萄'], '水果', '天數（天）', '天'],
  [N => `園遊會的轉盤轉了 ${N} 次，記下轉到的顏色。`, (w, x) => `下一次${w}轉到「${x}」`, ['紅色', '黃色', '藍色', '綠色'], '轉到的顏色', '次數（次）', '次']]
// One outcome far ahead of the rest (per 50 records); the last one is rare.
const DOM = [[42, 5, 2, 1], [44, 3, 2, 1], [43, 4, 2, 1], [45, 2, 2, 1], [41, 6, 2, 1], [44, 4, 1, 1]]
// Draws a record: shuffled positions, counts scaled to N.
const record = (rng, pool = DOM) => {
  const [lead, say, names, xl, yl, unit] = rng.pick(REC), k = rng.pick([1, 2, 4]), base = rng.pick(pool), order = rng.shuffle([0, 1, 2, 3]), counts = []
  order.forEach((slot, rank) => { counts[slot] = base[rank] * k })
  return { lead, say, names, unit, N: 50 * k, counts, order, head: yl.split('（')[0], fig: bars(names, counts, xl, yl) }
}
T('s1.d1', 1, 1, false, rng => {
  const { lead, say, names, unit, N, counts, order, fig } = record(rng), top = order[0], max = counts[top]
  return { params: { names, counts }, ...item(`${lead(N)}照這份紀錄，哪一個說法合理？`, [
    S('找出次數最多的結果', `「${names[top]}」出現 ${max} ${unit}，是最多的。`, I(max, unit), '比一比每一根長條上面的數字。', `出現最多的結果，有幾${unit}？`),
    S('和全部比一比', `一共 ${N} ${unit}，其他結果合起來只有 ${N - max} ${unit}。`, I(N - max, unit), '用全部減掉最多的那個結果。', `其他結果合起來有幾${unit}？`),
    S('選出合理的說法', `絕大多數都是「${names[top]}」，所以它很有可能發生。`, C(names.map(x => say('很有可能', x)), top))],
  R(2, '為什麼說它很有可能發生？', ['紀錄裡絕大多數都是它', '它在紀錄裡出現過', '它的名稱排在前面'], '一個結果在紀錄裡佔了絕大多數，下一次就很有可能還是它。只是出現過，還不能說很有可能。'),
  ['看每一根長條上面的數字，哪一個最大？', '這個結果和其他結果比，是多一點點，還是多很多？'],
  names.map((x, i) => i !== top && E('few_' + i, '選到次數少的結果', i, counts[i] <= N / 25 ? '這個結果只出現了很少次，是很不可能發生的。' : '這個結果出現的次數，比最多的那一個少很多。', 0)).filter(Boolean),
  fig) }
})
// Messages for the wrong kinds of statement.
const SAID = { must: '紀錄裡也出現過別的結果，所以不能說「一定」。', never: '這個結果在紀錄裡出現過，所以不能說「不可能」。', rare_likely: '這個結果只出現很少次，不是很有可能。', top_unlikely: '這個結果出現的次數最多，不是很不可能。', same: '這兩個結果的次數差很多，可能性不會差不多。' }
T('s1.d2.a', 1, 2, false, rng => {
  const { lead, say, names, unit, N, counts, order, fig } = record(rng), top = names[order[0]], rare = names[order[3]], likely = rng.int(0, 1)
  const yes = likely ? say('很有可能', top) : say('很不可能', rare)
  const wrong = { must: say('一定', top), never: say('不可能', rare), rare_likely: say('很有可能', rare), top_unlikely: say('很不可能', top), same: `「${top}」和「${rare}」的可能性差不多` }
  const kinds = [likely ? 'must' : 'never', ...rng.shuffle(likely ? ['rare_likely', 'top_unlikely', 'same'] : ['rare_likely', 'top_unlikely', 'same', 'must']).slice(0, 2)], o = [yes, ...kinds.map(k => wrong[k])], n = likely ? counts[order[0]] : counts[order[3]]
  return { params: { names, counts, likely, kinds }, ...item(`${lead(N)}照這份紀錄，哪一個說法合理？`, [
    S(likely ? '找出次數最多的結果' : '找出次數最少的結果', `一共 ${N} ${unit}。「${likely ? top : rare}」出現 ${n} ${unit}，是最${likely ? '多' : '少'}的。`, I(n, unit), '比一比每一根長條上面的數字。', `出現最${likely ? '多' : '少'}的結果，有幾${unit}？`),
    S('選出合理的說法', likely ? `「${top}」佔了絕大多數，是很有可能。但是還有別的結果，不能說一定。` : `「${rare}」只出現很少次，是很不可能。但是它出現過，不能說不可能。`, C(o, 0))],
  likely ? R(1, '為什麼不說「一定」？', ['紀錄裡也出現過別的結果', '紀錄的次數還不到一千次', '「一定」這個詞只能用在考試'], '紀錄裡還有別的結果，雖然很少，下一次還是可能出現。所以只能說很有可能。')
    : R(1, '為什麼不說「不可能」？', ['這個結果在紀錄裡出現過', '這個結果的名稱排在比較後面', '不可能的事不會畫在圖上'], '這個結果出現過，表示它會發生，只是很少。所以說很不可能，不說不可能。'),
  ['先看哪一個結果佔了絕大多數，哪一個只出現很少次。', '注意說法裡的詞：「一定」、「不可能」都是把話說得太滿。'],
  kinds.map((k, i) => E(k, '選到不合理的說法', i + 1, SAID[k], 1)),
  fig) }
})
// Records shown as tables, three outcomes: [lead(N), say(word, outcome), names, header, unit].
const LOGS = [
  [N => `社區圖書館統計上個月借出的 ${N} 本書，結果在表格裡。`, (w, x) => `下一本借出的書${w}是「${x}」`, ['故事書', '漫畫', '科學書'], '本數', '本'],
  [N => `自動販賣機上星期賣出 ${N} 瓶飲料，結果在表格裡。`, (w, x) => `下一瓶賣出的飲料${w}是「${x}」`, ['茶', '果汁', '汽水'], '瓶數', '瓶'],
  [N => `太空站的機械手臂分類了 ${N} 顆礦石，結果在表格裡。`, (w, x) => `下一顆礦石${w}是「${x}」`, ['鐵礦', '冰塊', '岩石'], '顆數', '顆'],
  [N => `快遞公司統計了 ${N} 件包裹的大小，結果在表格裡。`, (w, x) => `下一件包裹${w}是「${x}」`, ['小箱', '中箱', '大箱'], '件數', '件']]
// Per 100 records: a common outcome, a fairly common one, a rare one.
const RARE = [[70, 28, 2], [64, 35, 1], [75, 22, 3], [60, 38, 2], [68, 31, 1], [72, 25, 3]]
const grid = (names, counts, head) => ({ type: 'table', data: [['結果', head], ...names.map((x, i) => [x, String(counts[i])])], alt: `表格。左欄是結果，右欄是${head}，一共${'零一二三四五六'[names.length]}列。` })
T('s1.d2.b', 1, 2, true, rng => {
  const [lead, , names, head, unit] = rng.pick(LOGS), k = rng.pick([1, 2, 5]), base = rng.pick(RARE), order = rng.shuffle([0, 1, 2]), counts = []
  order.forEach((slot, rank) => { counts[slot] = base[rank] * k })
  const N = 100 * k, r = order[2], o = [...names, '三種結果都不算很不可能']
  return { params: { names, counts }, ...item(`${lead(N)}照這份紀錄，哪一種結果很不可能發生？`, [
    S('找出次數最少的結果', `「${names[r]}」只有 ${counts[r]} ${unit}，是最少的。`, I(counts[r], unit), '比一比表格右欄的三個數。', `出現最少的結果，有幾${unit}？`),
    S('和全部比一比，再選', `一共 ${N} ${unit}，「${names[r]}」只有 ${counts[r]} ${unit}，非常少，所以很不可能發生。`, C(o, r))],
  R(1, '另外兩種結果為什麼不算很不可能？', ['它們出現的次數都不少', '它們寫在表格上面', '它們的次數都是雙數'], '另外兩種結果都出現了很多次。只有次數非常少的結果，才說很不可能。'),
  ['比一比三種結果的次數，哪一個最少？', '它和全部的數量比，是少一點，還是非常少？'],
  [E('most', '選到次數最多的結果', order[0], '這個結果出現的次數最多，是比較可能發生的。', 0),
    E('middle', '選到次數不少的結果', order[1], '這個結果出現的次數不少，不算很不可能。再找次數更少的。', 0),
    E('none', '以為都不算', 3, '有一種結果只出現了非常少次。再看一次表格。', 1)],
  grid(names, counts, head)) }
})
// Pie records: [lead, outcome names]. Percent sets: common, fairly common, two rare ones.
const PIES = [['圓形圖是遊戲裡 1000 次開寶箱的結果。', ['金幣', '藥水', '裝備', '地圖']], ['圓形圖是學校 200 天午餐主食的紀錄。', ['白飯', '麵條', '炒飯', '水餃']], ['圓形圖是園遊會轉盤 500 次轉到的顏色。', ['紅色', '黃色', '藍色', '綠色']], ['圓形圖是遊戲裡 400 場對戰選用的角色。', ['戰士', '法師', '弓箭手', '補師']]]
const PPCT = [[75, 22, 2, 1], [70, 26, 3, 1], [66, 30, 2, 2], [72, 24, 3, 1], [68, 29, 2, 1], [74, 23, 2, 1]]
const pieOf = (names, ps) => ({ type: 'pie', data: { slices: names.map((name, i) => ({ name, percent: ps[i] })) }, alt: '圓形圖。' + names.map((x, i) => `${x}百分之${zhn(ps[i])}`).join('，') + '。' })
T('s1.d2.c', 1, 2, false, rng => {
  const [lead, names] = rng.pick(PIES), base = rng.pick(PPCT), order = rng.shuffle([0, 1, 2, 3]), ps = []
  order.forEach((slot, rank) => { ps[slot] = base[rank] })
  const rare = [order[2], order[3]].sort((a, b) => a - b), top = order[0], mid = order[1], pair = (a, b) => [a, b].sort((x, y) => x - y)
  return { params: { names, ps }, ...item(`${lead}照這份紀錄，哪些結果很不可能發生？選出全部。`, [
    S('找出百分率最高的結果', `「${names[top]}」佔 ${ps[top]}%，是最高的。它是很有可能發生的。`, I(ps[top], '%'), '比一比圖上四個百分率。', '百分率最高的結果，佔百分之幾？'),
    S('把很小的百分率加起來', `「${names[rare[0]]}」和「${names[rare[1]]}」合起來只佔 ${ps[rare[0]]} + ${ps[rare[1]]} = ${ps[rare[0]] + ps[rare[1]]}%。`, I(ps[rare[0]] + ps[rare[1]], '%'), '找出最小的兩個百分率，相加。', '最小的兩個百分率，合起來是百分之幾？'),
    S('選出很不可能的結果', `這兩種結果都只佔很小的一份，很不可能發生。「${names[mid]}」佔 ${ps[mid]}%，不算很不可能。`, M(names, rare))],
  R(2, `「${names[mid]}」為什麼不算很不可能？`, ['它佔的百分率不小', '它的那一份畫在右邊', '它不是百分率最高的'], `「${names[mid]}」佔 ${ps[mid]}%，是不小的一份。像只佔 1%、2% 這樣很小的一份，才說很不可能。`),
  ['圓形圖上，那一份越小，表示這個結果出現得越少。', '找出只佔很小一份的結果。不只一個。'],
  [E('with_mid_a', '把不小的一份也選進來', pair(mid, rare[0]), `「${names[mid]}」佔的百分率不小，不算很不可能。還有一種結果佔得很少。`, 2),
    E('with_mid_b', '把不小的一份也選進來', pair(mid, rare[1]), `「${names[mid]}」佔的百分率不小，不算很不可能。還有一種結果佔得很少。`, 2),
    E('with_top_a', '把最大的一份也選進來', pair(top, rare[0]), `「${names[top]}」佔的百分率最高，是很有可能發生的。`, 0),
    E('with_top_b', '把最大的一份也選進來', pair(top, rare[1]), `「${names[top]}」佔的百分率最高，是很有可能發生的。`, 0)],
  pieOf(names, ps)) }
})
T('s1.d2.d', 1, 2, false, rng => {
  const { lead, say, names, unit, N, counts, order, fig } = record(rng), top = names[order[0]], rare = names[order[3]], must = rng.int(0, 1), others = N - counts[order[0]]
  const o = must ? ['紀錄裡也有別的結果，只能說「很有可能」', '次數最多的就是一定，這個說法沒有錯', '它已經出現太多次，接下來應該很不可能', '每種結果都出現過，所以可能性都一樣']
    : ['它在紀錄裡出現過，只能說「很不可能」', '次數最少的就是不可能，這個說法沒有錯', '它很久沒出現了，接下來應該很有可能', '每種結果都出現過，所以可能性都一樣']
  return { params: { names, counts, must }, ...item(`${lead(N)}小明看了紀錄說：「${(must ? say('一定', top) : say('不可能', rare)).replace('「', '『').replace('」', '』')}。」這個說法要怎麼改才合理？`, [
    must ? S('看有沒有別的結果', `一共 ${N} ${unit}，不是「${top}」的有 ${others} ${unit}。`, I(others, unit), '用全部減掉次數最多的那個結果。', `不是「${top}」的結果，一共出現幾${unit}？`)
      : S('看它有沒有出現過', `「${rare}」出現過 ${counts[order[3]]} ${unit}。`, I(counts[order[3]], unit), '看這個結果的長條上面寫的數字。', `「${rare}」出現過幾${unit}？`),
    S('選出合理的改法', must ? `還有 ${others} ${unit}是別的結果，所以不是一定，是很有可能。` : `它出現過，所以不是不可能，是很不可能。`, C(o, 0))],
  must ? R(0, '為什麼要看別的結果出現幾次？', ['只要出現過，下一次就可能再出現', '別的結果加起來可能會比它還要多', '別的結果的長條比較難讀'], '「一定」表示沒有別的可能。紀錄裡別的結果出現過，下一次就還是可能出現。')
    : R(0, '為什麼要看它有沒有出現過？', ['出現過，就表示它會發生', '出現過的結果一定會再出現', '次數是 0 的結果才畫在圖上'], '「不可能」表示完全不會發生。它在紀錄裡出現過，所以會發生，只是次數很少。'),
  ['「一定」和「不可能」都是把話說滿。看紀錄能不能支持。', '只看紀錄裡的次數多少，不看它是不是「該輪到了」。'],
  [E('too_sure', '以為說滿沒有錯', 1, must ? '紀錄裡也有別的結果，所以不能說得這麼滿。' : '這個結果出現過，所以不能說得這麼滿。', 0),
    E('turn', '以為會輪流出現', 2, '下一次的結果不會因為前面出現很多或很少就輪流。要看整份紀錄裡的次數。', 1),
    E('all_same', '以為出現過就一樣可能', 3, '每種結果出現的次數差很多，可能性不會一樣。', 1)],
  fig) }
})
// Three outcomes where two of them belong together: [lead(N), say(word, phrase), names, merged phrase, x label, y label, unit].
const JOIN = [
  [N => `小美記下 ${N} 天放學時的天氣。`, (w, x) => `明天放學時${w}是${x}`, ['雨天', '晴天', '多雲'], '不下雨的天氣（晴天或多雲）', '放學時的天氣', '天數（天）', '天'],
  [N => `同樂會的抽籤抽了 ${N} 次。`, (w, x) => `下一次${w}抽到${x}`, ['空白籤', '餅乾', '糖果'], '零食（餅乾或糖果）', '抽到的東西', '次數（次）', '次'],
  [N => `自然課種了 ${N} 顆種子，記下發芽的情形。`, (w, x) => `下一顆種子${w}${x}`, ['沒發芽', '三天內發芽', '三天後發芽'], '發芽（不管快或慢）', '發芽的情形', '顆數（顆）', '顆'],
  [N => `快遞公司記下 ${N} 件包裹送到的時間。`, (w, x) => `下一件包裹${w}${x}`, ['當天送到', '隔天送到', '兩天後送到'], '不是當天送到', '送到的時間', '件數（件）', '件']]
const SPLIT = [[6, 21, 23], [5, 24, 21], [8, 20, 22], [4, 24, 22], [7, 23, 20], [6, 20, 24]]
T('s1.d3.a', 1, 3, false, rng => {
  const [lead, say, names, merged, xl, yl, unit] = rng.pick(JOIN), k = rng.pick([1, 2, 4]), [c0, c1, c2] = rng.pick(SPLIT).map(v => v * k), N = 50 * k, sum = c1 + c2, big = c1 > c2 ? 1 : 2
  const phrase = x => say('很有可能', `「${names[x]}」`)
  const o = [say('很有可能', `「${names[1]}」或「${names[2]}」`), phrase(big), phrase(0), `「${names[0]}」、「${names[1]}」、「${names[2]}」的可能性都差不多`]
  return { params: { names, counts: [c0, c1, c2] }, ...item(`${lead(N)}照這份紀錄，哪一個說法合理？`, [
    S('把同一類的結果合起來', `「${names[1]}」和「${names[2]}」合起來：${c1} + ${c2} = ${sum} ${unit}。`, I(sum, unit), '把後面兩種結果的數量相加。', `「${names[1]}」和「${names[2]}」合起來有幾${unit}？`),
    S('和全部比一比，再選', `一共 ${N} ${unit}，合起來就佔了 ${sum} ${unit}，是絕大多數。單獨一種都不到一半。`, C(o, 0))],
  R(0, '為什麼要把兩種結果合起來看？', ['說法問的是兩種結果合起來的事', '兩種結果的長條在圖上畫在一起', '合起來的數字比較好算'], `那個說法不管是哪一種，兩種都算。所以要把兩種結果的數量加起來，再和全部比。`),
  ['沒有哪一種結果單獨佔了絕大多數。', '有一個說法把兩種結果合在一起。把那兩種的數量加起來看看。'],
  [E('single', '只看單獨一種結果', 1, '這一種結果單獨看，還不到全部的一半，不能說很有可能。', 1),
    E('small', '選到次數最少的結果', 2, '這個結果出現的次數最少。', 0),
    E('same', '以為三種差不多', 3, '有一種結果比另外兩種少很多，三種並不是差不多。', 0)],
  bars(names, [c0, c1, c2], xl, yl)) }
})
// Four records side by side: [lead(N), claim(word), good outcome, bad outcome, row labels, first column header].
const FOUR = [
  [N => `四位同學各投了 ${N} 球，結果在表格裡。`, w => `他下一球${w}投進`, '投進', '沒投進', ['小安', '小美', '小明', '小華'], '同學', '球'],
  [N => `夜市有四台夾娃娃機，各記錄了 ${N} 次，結果在表格裡。`, w => `這一台下一次${w}夾到`, '夾到', '沒夾到', ['紅色機台', '藍色機台', '綠色機台', '黃色機台'], '機台', '次'],
  [N => `四條公車路線各記錄了 ${N} 天，結果在表格裡。`, w => `這條路線明天${w}準時`, '準時', '誤點', ['紅線', '藍線', '綠線', '黃線'], '路線', '天'],
  [N => `自然課種了四種種子，每種 ${N} 顆，結果在表格裡。`, w => `這種種子下一顆${w}發芽`, '發芽', '沒發芽', ['向日葵', '綠豆', '玉米', '南瓜'], '種子', '顆']]
// Share of the good outcome per 50: strongly yes, about half (twice), strongly no.
const ROWS = [[46, 27, 23, 4], [45, 26, 24, 3], [47, 24, 27, 3], [44, 23, 26, 2], [46, 26, 23, 2], [45, 27, 24, 4]]
T('s1.d3.b', 1, 3, true, rng => {
  const [lead, claim, good, bad, labels, head, u] = rng.pick(FOUR), k = rng.pick([1, 2]), N = 50 * k, base = rng.pick(ROWS), order = rng.shuffle([0, 1, 2, 3]), g = [], likely = rng.int(0, 1)
  order.forEach((slot, rank) => { g[slot] = base[rank] * k })
  const hit = likely ? order[0] : order[3], other = likely ? order[3] : order[0], word = likely ? '很有可能' : '很不可能'
  const need = [`「${good}」佔了絕大多數`, `「${good}」和「${bad}」差不多`, `「${good}」只有很少`]
  return { params: { labels, g, likely }, ...item(`${lead(N)}哪一份紀錄可以支持這個說法：「${claim(word)}」？`, [
    S('想一想要找什麼樣的紀錄', likely ? `「很有可能${good}」：要找「${good}」佔絕大多數的紀錄。` : `「很不可能${good}」：要找「${good}」只有很少的紀錄。`, C(need, likely ? 0 : 2), '想一想這個說法成立時，紀錄會長什麼樣子。', '要找的紀錄，是哪一種？'),
    S('選出紀錄', `${labels[hit]}：${N} ${u}裡「${good}」${g[hit]} ${u}、「${bad}」${N - g[hit]} ${u}。`, C(labels, hit))],
  R(0, '兩種結果差不多的紀錄，為什麼不能支持這個說法？', ['差不多時，說不出哪一種佔多數', '差不多的紀錄一定是哪裡記錯了', '差不多時，兩種結果都不會發生'], `「${word}」要有很明顯的多或少。兩種結果差不多時，看不出明顯的多或少。`),
  [`這個說法成立時，「${good}」的數量應該很多，還是很少？`, '找出兩種結果的數量相差最多、而且方向對的那一份。'],
  [E('opposite', '方向相反的紀錄', other, likely ? `這一份紀錄裡，「${good}」只有很少。` : `這一份紀錄裡，「${good}」佔了絕大多數。`, 0),
    E('half_a', '兩種結果差不多的紀錄', order[1], `這一份紀錄裡，兩種結果的數量差不多，看不出明顯的多或少。`, 1),
    E('half_b', '兩種結果差不多的紀錄', order[2], `這一份紀錄裡，兩種結果的數量差不多，看不出明顯的多或少。`, 1)],
  { type: 'table', data: [[head, `${good}（${u}）`, `${bad}（${u}）`], ...labels.map((x, i) => [x, String(g[i]), String(N - g[i])])], alt: `表格。四列，每一列是一份紀錄，寫著「${good}」和「${bad}」的數量。` }) }
})

// Counts per 50 for comparing two outcomes: [first, second, rest, rest]. FAR: first is far ahead; NEAR: first two are close.
const FAR = [[36, 6, 5, 3], [35, 7, 5, 3], [38, 5, 4, 3], [34, 8, 5, 3], [37, 6, 4, 3], [33, 8, 6, 3]]
const NEAR = [[21, 19, 6, 4], [20, 19, 7, 4], [22, 20, 5, 3], [19, 18, 8, 5], [21, 20, 6, 3], [23, 21, 4, 2]]
T('s2.d1', 2, 1, false, rng => {
  const { lead, say, names, unit, N, counts, order, fig } = record(rng, FAR), a = order[0], b = order[1]
  const o = [`「${names[a]}」比「${names[b]}」可能`, `「${names[b]}」比「${names[a]}」可能`, `「${names[a]}」和「${names[b]}」一樣可能`, say('一定', names[a])]
  return { params: { names, counts, a, b }, ...item(`${lead(N)}比一比「${names[a]}」和「${names[b]}」。照這份紀錄，哪一個說法合理？`, [
    S(`讀出「${names[a]}」的次數`, `「${names[a]}」出現 ${counts[a]} ${unit}。`, I(counts[a], unit), '看這個結果的長條上面寫的數字。', `「${names[a]}」出現幾${unit}？`),
    S(`讀出「${names[b]}」的次數`, `「${names[b]}」出現 ${counts[b]} ${unit}。`, I(counts[b], unit), '看這個結果的長條上面寫的數字。', `「${names[b]}」出現幾${unit}？`),
    S('比較後選出說法', `${counts[a]} 比 ${counts[b]} 多很多，所以「${names[a]}」比較可能。`, C(o, 0))],
  R(2, '為什麼可以說哪一個比較可能？', ['兩個結果的次數相差很多', '兩個結果都出現過', '兩個結果的長條相鄰'], '兩個結果的次數相差很多時，可以說次數多的那一個比較可能。'),
  ['先讀出兩個結果各出現幾次。', '大的次數是小的好幾倍嗎？還是只多一點點？'],
  [E('reversed', '方向相反', 1, '這個結果出現的次數少很多，不是比較可能。', 2),
    E('same', '以為一樣可能', 2, '兩個結果的次數相差很多，可能性不會一樣。', 2),
    E('must', '說成一定', 3, '紀錄裡也有別的結果，所以不能說一定。', 2)],
  fig) }
})
T('s2.d2.a', 2, 2, false, rng => {
  const far = rng.int(0, 1), { lead, say, names, unit, N, counts, order, fig } = record(rng, far ? FAR : NEAR), a = order[0], b = order[1], d = counts[a] - counts[b]
  const o = [`「${names[a]}」比「${names[b]}」可能`, `「${names[b]}」比「${names[a]}」可能`, '兩個的次數差不多，不能說哪一個比較可能', `「${names[a]}」多一些，所以${say('一定', names[a])}`]
  return { params: { names, counts, a, b, far }, ...item(`${lead(N)}比一比「${names[a]}」和「${names[b]}」。照這份紀錄，哪一個說法合理？`, [
    S('算兩個結果相差多少', `${counts[a]} − ${counts[b]} = ${d} ${unit}。`, I(d, unit), '讀出兩個結果的次數，大的減小的。', `「${names[a]}」比「${names[b]}」多幾${unit}？`),
    S('判斷差得多不多，再選', far ? `${counts[a]} 是 ${counts[b]} 的好幾倍，相差很多，可以說「${names[a]}」比較可能。` : `${counts[a]} 和 ${counts[b]} 只差 ${d} ${unit}，不到好幾倍。再多記錄幾${unit}，可能就反過來。所以說差不多。`, C(o, far ? 0 : 2))],
  far ? R(1, '這裡為什麼可以說「比較可能」？', ['一個的次數是另一個的好幾倍', '兩個結果都出現過很多次', '次數多的那個排在前面'], '次數相差好幾倍，再多記錄一些，也不容易反過來。這時候可以說次數多的比較可能。')
    : R(1, '只多了一點，為什麼不說「比較可能」？', ['再多記錄幾次，可能就反過來', '次數多的那個結果其實不會發生', '兩個結果的名稱很像'], '兩個次數很接近。再多記錄幾次，多的那個可能變成少的。相差很多時，才說哪一個比較可能。'),
  ['先算兩個結果的次數相差多少。', '大的次數是小的好幾倍嗎？還是只多一點點？'],
  [far ? E('close', '以為差不多', 2, '一個的次數是另一個的好幾倍，不是差不多。', 1) : E('small_gap', '差一點就說比較可能', 0, '只多了一點。再多記錄幾次，可能就反過來。相差很多時才這樣說。', 1),
    E('reversed', '方向相反', 1, '這個結果出現的次數沒有比較多。', 0),
    E('must', '說成一定', 3, '紀錄裡也有別的結果，所以不能說一定。', 1)],
  fig) }
})
// Records with four outcomes shown as tables: [lead(N), names, header, unit].
const RANK = [
  [N => `書店記下賣出的 ${N} 本書，結果在表格裡。`, ['小說', '漫畫', '繪本', '雜誌'], '本數', '本'],
  [N => `遊戲裡開了 ${N} 個寶箱，開到的東西在表格裡。`, ['金幣', '藥水', '裝備', '地圖'], '個數', '個'],
  [N => `氣象社記下這個月 ${N} 次觀測的風向，結果在表格裡。`, ['東風', '南風', '西風', '北風'], '次數', '次'],
  [N => `學校記下 ${N} 天午餐的主食，結果在表格裡。`, ['白飯', '麵條', '炒飯', '水餃'], '天數', '天']]
// Per 100 records, each clearly ahead of the next.
const STEPPED = [[62, 25, 10, 3], [61, 26, 10, 3], [70, 20, 8, 2], [58, 28, 10, 4], [64, 24, 9, 3], [60, 27, 10, 3]]
T('s2.d2.b', 2, 2, true, rng => {
  const [lead, names, head, unit] = rng.pick(RANK), k = rng.pick([1, 2]), base = rng.pick(STEPPED), order = rng.shuffle([0, 1, 2, 3]), counts = []
  order.forEach((slot, rank) => { counts[slot] = base[rank] * k })
  const N = 100 * k
  return { params: { names, counts }, ...item(`${lead(N)}照這份紀錄，把四種結果依照可能性由高到低排列。`, [
    S('找出次數最多的', `「${names[order[0]]}」有 ${counts[order[0]]} ${unit}，是最多的。`, I(counts[order[0]], unit), '比一比表格右欄的四個數。', `出現最多的結果，有幾${unit}？`),
    S('由多到少排列', `${order.map(i => counts[i]).join(' > ')}，所以是${order.map(i => `「${names[i]}」`).join('、')}。`, O(names, order))],
  R(1, '為什麼照次數由多到少排？', ['次數越多的結果，越可能發生', '次數越多的結果，越不會再發生', '表格本來就是照這個順序寫的'], '紀錄裡出現次數越多的結果，下一次越可能發生。這四種結果的次數一個比一個少很多，可以排出順序。'),
  ['出現次數越多，可能性越高。', '把四個次數由大到小排。'],
  [E('reversed', '由低到高排', [...order].reverse(), '題目要由高到低。次數最多的排最前面。', 1),
    E('table_order', '照表格的順序', [0, 1, 2, 3], '表格的順序不是照可能性排的。要比次數。', 1),
    E('swap_top', '前兩個排反', [order[1], order[0], order[2], order[3]], '再比一次次數最多的兩個結果。', 0),
    E('swap_low', '後兩個排反', [order[0], order[1], order[3], order[2]], '再比一次次數最少的兩個結果。', 1)],
  grid(names, counts, head)) }
})
// Per 100: one far ahead, two close ones, one rare.
const MIXED = [[60, 19, 17, 4], [63, 18, 16, 3], [64, 17, 16, 3], [66, 16, 15, 3], [61, 19, 17, 3], [62, 18, 17, 3]]
T('s2.d2.c', 2, 2, false, rng => {
  const [lead, , names, xl, yl, unit] = rng.pick(REC), k = rng.pick([1, 2]), base = rng.pick(MIXED), order = rng.shuffle([0, 1, 2, 3]), counts = []
  order.forEach((slot, rank) => { counts[slot] = base[rank] * k })
  const [A, B, Cn, D] = order.map(i => names[i]), N = 100 * k
  const o = [`「${A}」比「${B}」可能`, `「${B}」比「${D}」可能`, `「${B}」比「${Cn}」可能`, `「${D}」比「${A}」可能`, `「${Cn}」和「${D}」的可能性差不多`]
  return { params: { names, counts }, ...item(`${lead(N)}照這份紀錄，哪些說法合理？選出全部。`, [
    S('找出次數很接近的兩個結果', `「${B}」${counts[order[1]]} ${unit}、「${Cn}」${counts[order[2]]} ${unit}，只差 ${counts[order[1]] - counts[order[2]]} ${unit}。`, I(counts[order[1]] - counts[order[2]], unit), '找出次數最接近的兩個結果，相減。', `次數最接近的兩個結果，相差幾${unit}？`),
    S('選出合理的說法', `相差很多的才能比：「${A}」比「${B}」多很多，「${B}」比「${D}」多很多。「${B}」和「${Cn}」太接近，不能說誰比較可能。`, M(o, [0, 1]))],
  R(1, `「${B}」的次數比「${Cn}」多，為什麼不說它比較可能？`, ['兩個只差一點，可能會反過來', '它們兩個都不是次數最多的結果', '排在中間的結果都不能拿來比較'], '兩個結果的次數很接近時，再多記錄幾次就可能反過來。相差很多時，才說哪一個比較可能。'),
  ['每一個說法都比了兩個結果。先看那兩個結果的次數。', '相差很多，而且方向對，這個說法才合理。'],
  [E('close_pair', '把差一點的也算進來', [0, 2], `「${B}」和「${Cn}」的次數很接近，不能說誰比較可能。`, 0),
    E('close_pair2', '把差一點的也算進來', [1, 2], `「${B}」和「${Cn}」的次數很接近，不能說誰比較可能。`, 0),
    E('reversed', '選到方向相反的', [0, 3], `「${D}」的次數最少，不會比次數最多的結果可能。`, 1),
    E('not_close', '選到其實差很多的', [0, 4], `「${Cn}」的次數是「${D}」的好幾倍，不是差不多。`, 1)],
  bars(names, counts, xl, yl)) }
})
// Two outcomes recorded twice: [stem(n1, a1, b1, n2, a2, b2), outcome names, unit, say(word, outcome)].
const TWICE = [
  [(n1, a1, b1, n2, a2, b2) => `小美先記錄 ${n1} 天的公車：準時 ${a1} 天、誤點 ${b1} 天。後來又記錄 ${n2} 天：準時 ${a2} 天、誤點 ${b2} 天。`, ['準時', '誤點'], '天', (w, x) => `明天的公車${w}「${x}」`],
  [(n1, a1, b1, n2, a2, b2) => `小安先投 ${n1} 球：投進 ${a1} 球、沒進 ${b1} 球。後來又投 ${n2} 球：投進 ${a2} 球、沒進 ${b2} 球。`, ['投進', '沒進'], '球', (w, x) => `下一球${w}「${x}」`],
  [(n1, a1, b1, n2, a2, b2) => `遊戲裡先開 ${n1} 個寶箱：有鑽石 ${a1} 個、沒有鑽石 ${b1} 個。後來又開 ${n2} 個：有鑽石 ${a2} 個、沒有鑽石 ${b2} 個。`, ['有鑽石', '沒有鑽石'], '個', (w, x) => `下一個寶箱${w}「${x}」`],
  [(n1, a1, b1, n2, a2, b2) => `自然課先種 ${n1} 顆種子：發芽 ${a1} 顆、沒發芽 ${b1} 顆。後來又種 ${n2} 顆：發芽 ${a2} 顆、沒發芽 ${b2} 顆。`, ['發芽', '沒發芽'], '顆', (w, x) => `下一顆種子${w}「${x}」`]]
// [first record a, b; second record a, b]. FARSUM: totals far apart; NEARSUM: totals close.
const FARSUM = [[11, 9, 69, 11], [10, 10, 68, 12], [9, 11, 66, 14], [12, 8, 66, 14], [11, 9, 64, 16], [10, 10, 70, 10]]
const NEARSUM = [[14, 6, 37, 43], [13, 7, 38, 42], [15, 5, 37, 43], [14, 6, 39, 41], [12, 8, 39, 41], [15, 5, 36, 44]]
T('s2.d3.a', 2, 3, false, rng => {
  const [stem, names, unit, say] = rng.pick(TWICE), far = rng.int(0, 1), flip = rng.int(0, 1), row = rng.pick(far ? FARSUM : NEARSUM)
  const [a1, b1, a2, b2] = flip ? [row[1], row[0], row[3], row[2]] : row, ta = a1 + a2, tb = b1 + b2, hi = ta > tb ? 0 : 1, lo = 1 - hi
  const o = [`「${names[hi]}」比「${names[lo]}」可能`, `「${names[lo]}」比「${names[hi]}」可能`, '兩個的次數差不多，不能說哪一個比較可能', say('一定', names[hi])]
  return { params: { a1, b1, a2, b2, names }, ...item(`${stem(a1 + b1, a1, b1, a2 + b2, a2, b2)}把兩次的紀錄合起來看，哪一個說法合理？`, [
    S(`合計「${names[0]}」`, `${a1} + ${a2} = ${ta} ${unit}。`, I(ta, unit), `把兩次紀錄裡「${names[0]}」的數量相加。`, `兩次合起來，「${names[0]}」一共幾${unit}？`),
    S(`合計「${names[1]}」`, `${b1} + ${b2} = ${tb} ${unit}。`, I(tb, unit), `把兩次紀錄裡「${names[1]}」的數量相加。`, `兩次合起來，「${names[1]}」一共幾${unit}？`),
    S('比較後選出說法', far ? `${Math.max(ta, tb)} 比 ${Math.min(ta, tb)} 多很多，可以說「${names[hi]}」比較可能。` : `${Math.max(ta, tb)} 和 ${Math.min(ta, tb)} 很接近，只能說差不多。`, C(o, far ? 0 : 2))],
  R(0, '為什麼要把兩次的紀錄合起來？', ['紀錄越多，越能看出哪一種多', '第二次的紀錄比較新', '兩次的結果要平分'], '兩次紀錄都是同一件事的結果。合起來以後紀錄比較多，比只看其中一次更能看出哪一種結果多。'),
  ['把兩次紀錄裡同一種結果的數量相加。', '兩種結果各有一個合計。這兩個合計是差一點，還是差很多？'],
  [far ? E('close', '以為差不多', 2, '合起來以後，兩種結果相差很多，不是差不多。', 2) : E('small_gap', '差一點就說比較可能', 0, '合起來以後兩種結果很接近，不能說哪一個比較可能。', 2),
    E('reversed', '方向相反', 1, far ? '合起來以後，這個結果少很多。' : '合起來以後，這個結果沒有比較多。兩種結果很接近。', 0),
    E('must', '說成一定', 3, '兩種結果都出現過，所以不能說一定。', 2)]) }
})
// Two records of different size: [stem(n1, s1, n2, s2), the two sides, what counts as success, unit].
const PAIRS = [
  [(n1, s1, n2, s2) => `甲機台記錄了 ${n1} 次，夾到 ${s1} 次。乙機台記錄了 ${n2} 次，夾到 ${s2} 次。`, ['甲機台', '乙機台'], '夾到', '哪一台比較可能夾到'],
  [(n1, s1, n2, s2) => `小安投了 ${n1} 球，投進 ${s1} 球。小明投了 ${n2} 球，投進 ${s2} 球。`, ['小安', '小明'], '投進', '誰下一球比較可能投進'],
  [(n1, s1, n2, s2) => `紅線公車記錄了 ${n1} 天，準時 ${s1} 天。藍線公車記錄了 ${n2} 天，準時 ${s2} 天。`, ['紅線', '藍線'], '準時', '哪一條路線明天比較可能準時'],
  [(n1, s1, n2, s2) => `甲卡池抽了 ${n1} 次，抽到火屬性卡 ${s1} 次。乙卡池抽了 ${n2} 次，抽到火屬性卡 ${s2} 次。`, ['甲卡池', '乙卡池'], '抽到火屬性卡', '哪一個卡池比較可能抽到火屬性卡']]
// [small record: n, percent] x [large record: n, percent]; the large record has more successes but a much lower percent.
const SMALL = [[20, 75], [20, 80], [20, 90], [25, 80], [50, 84], [50, 80]], LARGE = [[200, 30], [200, 25], [400, 15], [400, 20], [500, 10], [500, 15]]
T('s2.d3.b', 2, 3, true, rng => {
  const [stem, sides, win, ask] = rng.pick(PAIRS), [n1, p1] = rng.pick(SMALL), [n2, p2] = rng.pick(LARGE), s1 = n1 * p1 / 100, s2 = n2 * p2 / 100, flip = rng.int(0, 1)
  const hi = flip ? 1 : 0, lo = 1 - hi, n = flip ? [n2, n1] : [n1, n2], s = flip ? [s2, s1] : [s1, s2], p = flip ? [p2, p1] : [p1, p2]
  const o = [`${sides[hi]}比${sides[lo]}可能`, `${sides[lo]}比${sides[hi]}可能`, '兩邊差不多，不能說哪一邊比較可能', `${sides[hi]}一定會${win}`]
  return { params: { n, s, sides }, ...item(`${stem(n[0], s[0], n[1], s[1])}照這兩份紀錄，${ask}？`, [
    S(`把${sides[0]}換成百分率`, `${s[0]} ÷ ${n[0]} = ${+(p[0] / 100).toFixed(2)}，是 ${p[0]}%。`, I(p[0], '%'), `用「${win}」的次數除以全部的次數，再換成百分率。`, `${sides[0]}「${win}」的佔百分之幾？`),
    S(`把${sides[1]}換成百分率`, `${s[1]} ÷ ${n[1]} = ${+(p[1] / 100).toFixed(2)}，是 ${p[1]}%。`, I(p[1], '%'), `用「${win}」的次數除以全部的次數，再換成百分率。`, `${sides[1]}「${win}」的佔百分之幾？`),
    S('比較後選出說法', `${Math.max(...p)}% 比 ${Math.min(...p)}% 高很多，所以${sides[hi]}比較可能。`, C(o, 0))],
  R(0, '為什麼不直接比兩邊的次數？', ['兩邊記錄的總次數不一樣多', '次數的數字太大', '次數只能在同一天裡比'], `兩份紀錄的總次數不一樣多。記錄得多，「${win}」的次數自然也多。換成百分率，才是和自己的全部比。`),
  ['兩份紀錄的總次數一樣多嗎？', '總次數不同時，各自換成百分率。', '兩個百分率是差一點，還是差很多？'],
  [E('count_only', '只比次數', 1, `這一邊「${win}」的次數比較多，但是它記錄的總次數也多很多。要比百分率。`, 0),
    E('close', '以為差不多', 2, '換成百分率以後，兩邊相差很多，不是差不多。', 2),
    E('must', '說成一定', 3, `這一邊也有沒「${win}」的時候，不能說一定。`, 2)]) }
})

const f1 = ['明天很有可能是晴天', '明天一定是晴天', '明天很有可能是雨天', '晴天和雨天的可能性差不多']
B('s1.b1', 1, 1, false, item('小華記下 30 天的天氣：晴天 27 天、雨天 3 天。照這份紀錄，哪一個說法合理？', [
  S('比一比兩種天氣的天數', '27 − 3 = 24，晴天比雨天多 24 天。', I(24, '天'), '大的天數減小的天數。', '晴天比雨天多幾天？'),
  S('選出合理的說法', '30 天裡絕大多數是晴天，所以很有可能是晴天。但是也有雨天，不能說一定。', C(f1, 0))],
R(1, '為什麼不說「一定是晴天」？', ['紀錄裡也有雨天', '紀錄只有三十天而已', '晴天的天數不是整十的數'], '紀錄裡有 3 天下雨，表示雨天還是會出現。所以只能說很有可能。'),
['哪一種天氣佔了絕大多數？', '「一定」表示沒有別的可能。紀錄裡有沒有別的天氣？'],
[E('must', '說成一定', 1, '紀錄裡也有雨天，所以不能說一定。', 1),
  E('rare_likely', '選到次數少的', 2, '雨天只有很少天，不是很有可能。', 0),
  E('same', '以為差不多', 3, '兩種天氣的天數差很多，可能性不會差不多。', 0)]))
const f2 = ['下一次很有可能摸到紅球', '下一次很不可能摸到金球', '下一次不可能摸到金球', '下一次一定摸到紅球', '下一次很有可能摸到藍球']
B('s1.b2', 1, 2, false, item('袋子裡有很多球。每次摸出一顆，記下顏色再放回去。摸了 100 次：紅球 90 次、藍球 8 次、金球 2 次。照這份紀錄，哪些說法合理？選出全部。', [
  S('找出次數最多和最少的', '紅球 90 次最多，金球 2 次最少。90 − 2 = 88。', I(88, '次'), '找出最大和最小的次數，相減。', '次數最多的比最少的多幾次？'),
  S('選出合理的說法', '紅球佔絕大多數，是很有可能。金球只有很少次，是很不可能。「一定」和「不可能」都說得太滿。', M(f2, [0, 1]))],
R(1, '「不可能摸到金球」為什麼不合理？', ['金球在紀錄裡出現過', '金球出現的次數剛好是雙數', '金球的名稱排在最後面'], '金球出現過 2 次，表示摸得到，只是很少。所以說很不可能，不說不可能。'),
['先看哪一種球佔了絕大多數，哪一種只有很少次。', '「一定」、「不可能」都是把話說滿。紀錄能支持嗎？'],
[E('never', '把很不可能說成不可能', [0, 2], '金球在紀錄裡出現過，所以不能說不可能。', 1),
  E('must', '把很有可能說成一定', [1, 3], '紀錄裡也有藍球和金球，所以不能說一定摸到紅球。', 1),
  E('both_full', '選了兩個說滿的', [2, 3], '「不可能」和「一定」都說得太滿。金球出現過，紅球以外的球也出現過。', 1),
  E('blue', '把次數少的說成很有可能', [0, 4], '藍球只有 8 次，比紅球少很多，不是很有可能。', 1)]))
const f3 = ['下一次很不可能是丙', '下一次不可能是丙', '下一次很有可能是丙', '丙沒有寫次數，所以不能判斷']
B('s1.b3', 1, 3, false, item('機器每次會亮甲、乙、丙其中一種燈。一共記錄 80 次：甲 70 次、乙 6 次，其他都是丙。照這份紀錄，哪一個說法合理？', [
  S('算甲和乙一共幾次', '70 + 6 = 76。', I(76, '次'), '把甲和乙的次數相加。', '甲和乙合起來有幾次？'),
  S('算丙的次數', '80 − 76 = 4。', I(4, '次'), '用全部的次數減掉甲和乙的。', '丙出現幾次？'),
  S('選出合理的說法', '80 次裡丙只有 4 次，非常少，所以很不可能。但是它出現過，不能說不可能。', C(f3, 0))],
R(1, '為什麼算得出丙的次數？', ['三種燈的次數合起來是全部', '丙的次數和乙相同', '沒有寫的次數是零'], '每次只亮一種燈，所以三種燈的次數合起來就是全部的 80 次。'),
['丙的次數沒有寫，但是可以算。', '全部的次數減掉甲和乙的次數。', '丙和全部比，是很多還是很少？'],
[E('never', '說成不可能', 1, '丙在紀錄裡出現過，所以不能說不可能。', 2),
  E('likely', '說成很有可能', 2, '丙出現的次數非常少，不是很有可能。', 1),
  E('unknown', '以為不能判斷', 3, '丙的次數可以算：全部減掉甲和乙。', 0)]))

const g1 = ['漫畫比字典可能被借走', '字典比漫畫可能被借走', '漫畫和字典一樣可能被借走', '下一本被借走的一定是漫畫']
B('s2.b1', 2, 1, false, item('班級書櫃這個月的借書紀錄：漫畫被借 45 次、字典被借 3 次。照這份紀錄，哪一個說法合理？', [
  S('比一比兩個次數', '45 − 3 = 42，漫畫比字典多 42 次。', I(42, '次'), '大的次數減小的次數。', '漫畫被借的次數比字典多幾次？'),
  S('選出合理的說法', '兩個次數相差很多，可以說漫畫比字典可能被借走。', C(g1, 0))],
R(1, '為什麼可以說哪一個比較可能？', ['兩個次數差很多', '兩種書都有人借過', '漫畫的頁數比字典少'], '兩個結果的次數相差很多時，可以說次數多的那一個比較可能。'),
['先比兩種書被借的次數。', '是差一點點，還是差很多？'],
[E('reversed', '方向相反', 1, '字典被借的次數少很多，不是比較可能。', 1),
  E('same', '以為一樣', 2, '兩個次數相差很多，可能性不會一樣。', 0),
  E('must', '說成一定', 3, '字典也被借過，所以不能說一定。', 1)]))
const g2 = ['晴天 40 天、雨天 8 天', '投進 26 球、沒進 24 球', '準時 45 天、誤點 5 天', '正面 51 次、反面 49 次', '中獎 3 次、沒中 47 次']
B('s2.b2', 2, 2, false, item('下面有五份紀錄，每一份都記了兩種結果。哪幾份紀錄，可以說「前面的結果比後面的結果可能」？選出全部。', [
  S('先找出兩個數很接近的紀錄', '26 和 24、51 和 49，這 2 份都只差一點，不能說誰比較可能。', I(2, '份'), '看每一份紀錄的兩個數相差多少。', '兩個數很接近的紀錄有幾份？'),
  S('再看方向，選出來', '40 比 8 多很多，45 比 5 多很多，這兩份可以。3 比 47 少很多，方向相反。', M(g2, [0, 2]))],
R(0, '兩個數很接近的紀錄，為什麼不能說誰比較可能？', ['再多記錄幾次，可能就反過來', '兩個數很接近時，兩種結果都不會發生', '兩個數加起來太大了'], '兩個次數很接近時，再多記錄幾次，多的可能變成少的。相差很多時，才說哪一個比較可能。'),
['每一份紀錄有兩個數。先看它們相差多少。', '相差很多還不夠，還要看是前面的多，還是後面的多。'],
[E('with_close', '把差一點的算進來', [0, 1], '26 和 24 只差一點，不能說誰比較可能。還有一份相差很多的沒選到。', 0),
  E('with_close2', '把差一點的算進來', [1, 2], '26 和 24 只差一點，不能說誰比較可能。還有一份相差很多的沒選到。', 0),
  E('with_coin', '把差一點的算進來', [0, 3], '51 和 49 只差一點，不能說誰比較可能。還有一份相差很多的沒選到。', 0),
  E('with_reversed', '沒看方向', [0, 4], '3 次比 47 次少很多。這一份是後面的結果比較可能。', 1),
  E('with_reversed2', '沒看方向', [2, 4], '3 次比 47 次少很多。這一份是後面的結果比較可能。', 1)]))
const g3 = ['甲機台', '乙機台', '丙機台']
B('s2.b3', 2, 3, true, item('三台夾娃娃機的紀錄：甲機台 50 次，夾到 40 次。乙機台 200 次，夾到 60 次。丙機台 20 次，夾到 1 次。照這些紀錄，把三台機台依照「夾到的可能性」由高到低排列。', [
  S('把甲機台換成百分率', '40 ÷ 50 = 0.8，是 80%。', I(80, '%'), '用夾到的次數除以全部的次數，再換成百分率。', '甲機台夾到的佔百分之幾？'),
  S('把乙機台換成百分率', '60 ÷ 200 = 0.3，是 30%。', I(30, '%'), '用夾到的次數除以全部的次數，再換成百分率。', '乙機台夾到的佔百分之幾？'),
  S('把丙機台換成百分率', '1 ÷ 20 = 0.05，是 5%。', I(5, '%'), '用夾到的次數除以全部的次數，再換成百分率。', '丙機台夾到的佔百分之幾？'),
  S('由高到低排列', '80% > 30% > 5%，三個百分率相差很多，所以是甲、乙、丙。', O(g3, [0, 1, 2]))],
R(0, '為什麼不直接比夾到的次數？', ['三台記錄的總次數不一樣多', '夾到的次數都是整數', '機台的名稱有先後'], '三台記錄的總次數不一樣多。記錄得多，夾到的次數自然也多。換成百分率，才是和自己的全部比。'),
['三台記錄的總次數一樣多嗎？', '總次數不同時，各自換成百分率。', '比三個百分率。'],
[E('by_count', '照夾到的次數排', [1, 0, 2], '乙機台夾到的次數最多，但是它記錄的總次數也最多。要比百分率。', 0),
  E('reversed', '由低到高排', [2, 1, 0], '題目要由高到低。百分率最高的排最前面。', 3),
  E('swap_low', '後兩台排反', [0, 2, 1], '再比一次乙機台和丙機台的百分率。', 3)]))

X(1, rng => {
  const { lead, say, names, unit, N, counts, order, head } = record(rng), top = order[0], h = order[3], known = N - counts[h], extra = counts[top] - (N / 50) * rng.int(0, 3), all = counts[top] + extra
  const fig = { type: 'table', data: [['結果', head], ...names.map((x, i) => [x, i === h ? '?' : String(counts[i])])], alt: `表格。左欄是結果，右欄是${head}，其中一格是問號。` }
  const full = grid(names, counts, head)
  const q0 = item(`第 1 步。${lead(N)}表格裡「${names[h]}」的數量沒有寫。「${names[h]}」出現幾${unit}？寫整數，不用寫單位。`, [
    S('把寫出來的數量加起來', `${names.map((x, i) => i).filter(i => i !== h).map(i => counts[i]).join(' + ')} = ${known}。`, I(known, unit), '把表格裡有寫的三個數相加。', `另外三種結果合起來有幾${unit}？`),
    S('用全部去減', `${N} − ${known} = ${counts[h]}。`, I(counts[h], unit), '題目有寫一共記錄了多少。減掉上一步的和。')],
  R(1, '為什麼用全部去減？', ['四種結果合起來就是全部', '沒寫的那一格一定是最小的數', '表格最後一列要用減的'], '每一次只會有一種結果，所以四種結果的數量合起來就是全部。知道另外三種，剩下的就是它。'),
  ['表格裡有三個數。全部的數量寫在題目裡。', '全部減掉另外三種的和。'],
  [E('known', '寫成另外三種的和', known, '這是另外三種結果合起來的數量。還要用全部去減。', 0), E('total', '寫成全部', N, '這是全部的數量。題目問的是其中一種結果。', 1)], fig)
  const q1 = item(`第 2 步。第 1 步算出「${names[h]}」是 ${counts[h]} ${unit}。照這份紀錄，哪一個結果很有可能發生？`, [
    S('找出數量最多的結果', `「${names[top]}」有 ${counts[top]} ${unit}，是最多的。`, I(counts[top], unit), '比一比四種結果的數量。', `數量最多的結果，有幾${unit}？`),
    S('選出很有可能的結果', `一共 ${N} ${unit}，絕大多數都是「${names[top]}」，所以它很有可能發生。`, C(names, top))],
  R(1, '為什麼說它很有可能發生？', ['紀錄裡絕大多數都是它', '它在紀錄裡至少出現過一次', '它的數量有清楚寫在表格裡'], '一個結果在紀錄裡佔了絕大多數，下一次就很有可能還是它。'),
  ['比一比四種結果的數量。', '最多的那一個，和其他的比是多一點，還是多很多？'],
  names.map((x, i) => i !== top && E('few_' + i, '選到數量少的結果', i, '這個結果的數量，比最多的那一個少很多。', 0)).filter(Boolean), full)
  const o2 = [say('很不可能', names[h]), say('不可能', names[h]), say('很有可能', names[h]), `「${names[h]}」和「${names[top]}」的可能性差不多`]
  const q2 = item(`第 3 步。「${names[h]}」在 ${N} ${unit}裡只有 ${counts[h]} ${unit}。照這份紀錄，哪一個說法合理？`, [
    S('和最多的結果比一比', `${counts[top]} − ${counts[h]} = ${counts[top] - counts[h]}，相差很多。`, I(counts[top] - counts[h], unit), '用第 2 步找到的最多的數量，減掉這個結果的數量。', `「${names[top]}」比「${names[h]}」多幾${unit}？`),
    S('選出合理的說法', `「${names[h]}」只有很少，是很不可能。但是它出現過，不能說不可能。`, C(o2, 0))],
  R(1, '為什麼不說「不可能」？', ['這個結果在紀錄裡出現過', '這個結果寫在表格裡', '這個結果是算出來的'], '這個結果出現過，表示它會發生，只是很少。所以說很不可能，不說不可能。'),
  ['這個結果的數量是很多，還是很少？', '它有沒有出現過？出現過的事，能不能說不可能？'],
  [E('never', '說成不可能', 1, '這個結果在紀錄裡出現過，所以不能說不可能。', 1), E('likely', '說成很有可能', 2, '這個結果只有很少，不是很有可能。', 0), E('same', '以為差不多', 3, '這兩個結果的數量差很多，可能性不會差不多。', 0)], full)
  const o3 = [say('很有可能', names[top]), say('一定', names[top]), say('很不可能', names[top]), `「${names[top]}」已經出現太多，接下來會變少`]
  const q3 = item(`第 4 步。後來又多記錄了 ${N} ${unit}，其中「${names[top]}」有 ${extra} ${unit}。把兩次的紀錄合起來看，哪一個說法合理？`, [
    S(`合計「${names[top]}」的數量`, `${counts[top]} + ${extra} = ${all}。`, I(all, unit), '把兩次紀錄裡這個結果的數量相加。', `兩次合起來，「${names[top]}」一共幾${unit}？`),
    S('算不是它的數量', `兩次一共 ${2 * N} ${unit}。${2 * N} − ${all} = ${2 * N - all}。`, I(2 * N - all, unit), '兩次的全部加起來，再減掉上一步的合計。', `兩次合起來，不是「${names[top]}」的有幾${unit}？`),
    S('選出合理的說法', `${2 * N} ${unit}裡有 ${all} ${unit}是「${names[top]}」，還是絕大多數。但是有別的結果，不能說一定。`, C(o3, 0))],
  R(2, '紀錄變多以後，說法為什麼沒有變？', ['它還是佔了絕大多數', '紀錄變多，說法就不能改', '第二次的紀錄不算數'], '說法要看整份紀錄。合起來以後，這個結果還是佔絕大多數，所以還是很有可能。'),
  ['把兩次紀錄裡同一種結果的數量相加。', '合起來以後，它還佔絕大多數嗎？有沒有別的結果？'],
  [E('must', '說成一定', 1, '紀錄裡也有別的結果，所以不能說一定。', 2), E('unlikely', '說成很不可能', 2, '這個結果佔了絕大多數，不是很不可能。', 0), E('turn', '以為會輪流', 3, '下一次的結果不會因為前面出現很多就變少。要看整份紀錄裡的數量。', 2)])
  return { params: { names, counts, h, extra }, context: `${lead(N)}其中一種結果的數量沒有寫。`, items: [[1, q0], [1, q1], [1, q2], [1, q3]] }
})
const LOGS0 = ['社區圖書館統計上個月借出的書，結果在表格裡。', '自動販賣機上星期賣出的飲料，結果在表格裡。', '太空站的機械手臂分類了一批礦石，結果在表格裡。', '快遞公司統計了上星期包裹的大小，結果在表格裡。']
X(2, rng => {
  const li = rng.int(0, 3), [, , names, head, unit] = LOGS[li], lead0 = LOGS0[li], k = rng.pick([2, 4, 5]), base = rng.pick(RARE), order = rng.shuffle([0, 1, 2]), counts = []
  order.forEach((slot, rank) => { counts[slot] = base[rank] * k })
  const N = 100 * k, r = order[2], rp = base[2], two = N - counts[r], fig = grid(names, counts, head), o2 = [...names, '三種結果都不算很不可能']
  const q0 = item(`第 1 步。${lead0}表格沒有寫合計。一共有幾${unit}？寫整數，不用寫單位。`, [
    S('先加前兩個數', `${counts[0]} + ${counts[1]} = ${counts[0] + counts[1]}。`, I(counts[0] + counts[1], unit), '把表格右欄最上面的兩個數相加。', `前兩種結果合起來有幾${unit}？`),
    S('再加第三個數', `${counts[0] + counts[1]} + ${counts[2]} = ${N}。`, I(N, unit), '上一步的和，再加最後一種結果的數量。')],
  R(1, '為什麼要先算合計？', ['要和全部比，才知道多還是少', '合計一定是表格裡最大的那個數', '表格一定要寫上合計才算是完整'], '一個結果算多還是算少，要和全部的數量比。所以先算出全部。'),
  ['表格右欄有三個數。', '三個數都要加。'],
  [E('two', '只加了兩個', counts[0] + counts[1], '還有第三種結果的數量沒有加。', 1), E('max', '寫成最大的數', counts[order[0]], '這是其中一種結果的數量。合計要把三種都加起來。', 0)], fig)
  const q1 = item(`第 2 步。第 1 步算出一共 ${N} ${unit}。數量最少的那一種結果，佔全部的百分之幾？寫整數，不用寫 %。`, [
    S('找出最少的數量', `「${names[r]}」只有 ${counts[r]} ${unit}，是最少的。`, I(counts[r], unit), '比一比表格右欄的三個數。', `數量最少的結果，有幾${unit}？`),
    S('算佔全部的百分之幾', `${counts[r]} ÷ ${N} = ${rp / 100}，是 ${rp}%。`, I(rp, '%'), '用最少的數量除以前面算出的合計，再換成百分率。')],
  R(1, '為什麼除數是合計？', ['百分率是和全部比', '合計是表格裡最大的數', '除數要用最後算出的數'], '「佔全部的百分之幾」是拿這個結果和全部比，所以除數是全部的數量。'),
  ['先找出最少的那個數。', '用它除以全部的數量，再換成百分率。'],
  [E('count', '寫成數量', counts[r], '這是數量。題目問的是佔全部的百分之幾。', 0), E('rest', '寫成另外兩種的百分率', 100 - rp, '這是另外兩種結果合起來佔的百分率。', 1)].filter(e => e.match !== rp), fig)
  const q2 = item(`第 3 步。照第 2 步算出的百分率，哪一種結果很不可能發生？`, [
    S('看另外兩種結果一共多少', `${N} − ${counts[r]} = ${two}，另外兩種合起來有 ${two} ${unit}。`, I(two, unit), '用第 1 步的合計，減掉最少的那個數量。', `另外兩種結果合起來有幾${unit}？`),
    S('選出很不可能的結果', `${N} ${unit}裡「${names[r]}」只有 ${counts[r]} ${unit}，非常少，所以很不可能發生。`, C(o2, r))],
  R(1, '另外兩種結果為什麼不算很不可能？', ['它們的數量都不少', '它們寫在表格比較上面的地方', '它們的數量都是雙數'], '另外兩種結果都出現了很多次。數量非常少的結果，才說很不可能。'),
  ['哪一種結果只佔很小的百分率？', '另外兩種結果的數量，算多還是算少？'],
  [E('most', '選到數量最多的', order[0], '這個結果的數量最多，是比較可能發生的。', 1), E('middle', '選到數量不少的', order[1], '這個結果的數量不少，不算很不可能。', 1), E('none', '以為都不算', 3, '有一種結果只佔很小的百分率。', 1)], fig)
  const o3 = ['很有可能', '一定', '很不可能'].map(w => `下一${unit}${w}不是「${names[r]}」`).concat(`下一${unit}是不是「${names[r]}」，可能性差不多`)
  const q3 = item(`第 4 步。第 3 步算出：不是「${names[r]}」的有 ${two} ${unit}，是「${names[r]}」的只有 ${counts[r]} ${unit}。哪一個說法合理？`, [
    S('算兩邊相差多少', `${two} − ${counts[r]} = ${two - counts[r]}，相差非常多。`, I(two - counts[r], unit), '大的數量減小的數量。', `「不是${names[r]}」比「是${names[r]}」多幾${unit}？`),
    S('選出合理的說法', `絕大多數都不是「${names[r]}」，所以很有可能不是。但是「${names[r]}」出現過，不能說一定不是。`, C(o3, 0))],
  R(1, '為什麼不說「一定不是」？', ['這個結果在紀錄裡出現過', '這個結果的百分率剛好是整數', '紀錄的數量還不到一萬'], `「${names[r]}」在紀錄裡出現過，下一次還是可能出現。所以只能說很有可能不是。`),
  ['不是它的佔了絕大多數。', '「一定不是」表示它完全不會出現。紀錄裡有沒有出現過？'],
  [E('must', '說成一定', 1, `「${names[r]}」在紀錄裡出現過，所以不能說一定不是。`, 1), E('unlikely', '方向相反', 2, `絕大多數都不是「${names[r]}」。`, 0), E('same', '以為差不多', 3, '兩邊的數量相差非常多，可能性不會差不多。', 0)])
  return { params: { names, counts }, context: `${lead0}表格沒有寫合計。`, items: [[1, q0], [1, q1], [1, q2], [1, q3]] }
})
const SMALL3 = [[20, 90], [20, 85], [25, 88], [50, 90], [50, 86], [40, 90], [40, 85], [25, 92]]
X(3, rng => {
  const pi = rng.int(0, 3), [stem, sides, win, ask] = PAIRS[pi], u = ['次', '球', '天', '次'][pi], [n1, p1] = rng.pick(SMALL3), [n2, p2] = rng.pick(LARGE), flip = rng.int(0, 1)
  const hi = flip ? 1 : 0, lo = 1 - hi, n = flip ? [n2, n1] : [n1, n2], p = flip ? [p2, p1] : [p1, p2], s = [n[0] * p[0] / 100, n[1] * p[1] / 100], dec = v => +(v / 100).toFixed(2)
  const pct = i => item(`第 ${i + 1} 步。${stem(n[0], s[0], n[1], s[1])}${i ? `第 1 步算出${sides[0]}是 ${p[0]}%。` : ''}${sides[i]}「${win}」的佔全部的百分之幾？寫整數，不用寫 %。`, [
    S('次數 ÷ 全部', `${s[i]} ÷ ${n[i]} = ${dec(p[i])}。`, D(dec(p[i])), `用「${win}」的數量當被除數，${sides[i]}全部的數量當除數。`, `${sides[i]}「${win}」的佔全部的比率是多少？寫成小數。`),
    S('換成百分率', `${dec(p[i])} × 100 = ${p[i]}，就是 ${p[i]}%。`, I(p[i], '%'), '比率乘以 100，就是百分率的數字。')],
  i ? R(0, '除數為什麼不用另一邊的數量？', ['每一邊要和自己的全部比', '另一邊的數量太大', '另一邊的數量用過了'], '百分率是和自己的全部比。這一邊的紀錄，要除以這一邊全部的數量。')
    : R(1, '比率為什麼要乘以 100？', ['百分率把全體當成 100 份', '乘以 100 以後數字看起來比較大', '兩邊的數量都不到 100'], '百分率是把全體當成 100 份。比率乘以 100，就知道佔 100 份裡的幾份。'),
  [`用${sides[i]}「${win}」的數量，除以${sides[i]}全部的數量。`, '算出的小數乘以 100。'],
  [E('count', '寫成數量', s[i], '這是數量。題目問的是佔全部的百分之幾。', 0), E('other', '寫成另一邊的', p[1 - i], `這是${sides[1 - i]}的百分率。`, 0)].filter(e => e.match !== p[i]))
  const o2 = [`${sides[hi]}比${sides[lo]}可能`, `${sides[lo]}比${sides[hi]}可能`, '兩邊差不多，不能說哪一邊比較可能', `${sides[lo]}的數量多，所以一定會${win}`]
  const q2 = item(`第 3 步。${sides[0]}「${win}」的佔 ${p[0]}%，${sides[1]}佔 ${p[1]}%。${ask}？`, [
    S('算兩個百分率相差多少', `${Math.max(...p)} − ${Math.min(...p)} = ${Math.abs(p[0] - p[1])}。`, I(Math.abs(p[0] - p[1]), '%'), '大的百分率減小的百分率。', '兩個百分率的數字相差多少？'),
    S('選出合理的說法', `${Math.max(...p)}% 比 ${Math.min(...p)}% 高很多，所以${sides[hi]}比較可能。`, C(o2, 0))],
  R(1, '為什麼比百分率，不比數量？', ['兩邊記錄的總數不一樣多', '百分率的數字比較小', '數量只能算合計'], `兩份紀錄的總數不一樣多。記錄得多，「${win}」的數量自然也多。換成百分率，才是和自己的全部比。`),
  ['比前兩步算出的百分率。', '兩個百分率是差一點，還是差很多？'],
  [E('count_only', '只比數量', 1, `這一邊「${win}」的數量比較多，但是它記錄的總數也多很多。要比百分率。`, 1), E('close', '以為差不多', 2, '兩個百分率相差很多，不是差不多。', 0), E('must', '說成一定', 3, `數量多不代表一定。這一邊「${win}」的百分率比較低。`, 1)])
  const miss = n[hi] - s[hi], o3 = [`${sides[hi]}下一次很有可能${win}`, `${sides[hi]}下一次一定${win}`, `${sides[hi]}下一次很不可能${win}`, `${sides[hi]}下一次會不會${win}，可能性差不多`]
  const q3 = item(`第 4 步。只看${sides[hi]}：一共 ${n[hi]} ${u}，「${win}」的有 ${s[hi]} ${u}，佔 ${p[hi]}%。照這份紀錄，哪一個說法合理？`, [
    S(`算沒有「${win}」的數量`, `${n[hi]} − ${s[hi]} = ${miss}。`, I(miss, u), `用${sides[hi]}全部的數量，減掉「${win}」的數量。`, `${sides[hi]}沒有「${win}」的有幾${u}？`),
    S('選出合理的說法', `「${win}」的佔了絕大多數，是很有可能。但是也有 ${miss} ${u}沒有，不能說一定。`, C(o3, 0))],
  R(1, '為什麼不說「一定」？', ['紀錄裡也有另一種結果', '百分率的數字沒有超過一百', '另一邊的百分率比它低很多'], `紀錄裡也有沒「${win}」的時候，下一次還是可能這樣。所以只能說很有可能。`),
  [`「${win}」的佔了多少？是絕大多數嗎？`, '紀錄裡有沒有另一種結果？'],
  [E('must', '說成一定', 1, `紀錄裡也有沒「${win}」的時候，所以不能說一定。`, 1), E('unlikely', '方向相反', 2, `「${win}」的佔了絕大多數，不是很不可能。`, 0), E('same', '以為差不多', 3, `「${win}」和沒「${win}」的數量差很多。`, 0)])
  return { params: { n, s, sides }, context: stem(n[0], s[0], n[1], s[1]), items: [[2, pct(0)], [2, pct(1)], [2, q2], [1, q3]] }
})
export const unit = U
