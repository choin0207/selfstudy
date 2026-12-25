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
init('mathi7', 7, '直角坐標與位置', '認識直角坐標平面、坐標和象限，再用坐標、方位和距離說出一個地點的位置。', ['讀寫坐標，判斷象限', '用坐標、方位和距離標出位置'], ['G-7-1'], [
  { up: '不看圖，從坐標的正負判斷象限，或在座位表這類新情境裡使用數對。', down: '先做看圖讀出一個點的坐標的題目。' },
  { up: '要換算地圖上的距離，或算兩個地點之間要走多遠。', down: '先做從原點出發、走兩段路的題目。' }])

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)
const nz = (lo, hi) => range(lo, hi).filter(v => v)
const abs = Math.abs
// Signed value in running text, signed operand in a subtraction, and a point "(x, y)".
const V = v => v < 0 ? `−${-v}` : String(v)
const N = v => v < 0 ? `(−${-v})` : String(v)
const PT = (x, y) => `(${V(x)}, ${V(y)})`
const NEG = '寫整數。答案是負數時，前面寫 -。'
const EN = (...a) => ({ ...E(...a), neg: true })
const quad = (x, y) => x > 0 ? (y > 0 ? 1 : 4) : (y > 0 ? 2 : 3)
const QS = ['第一象限', '第二象限', '第三象限', '第四象限']
const SIGNS = [[1, 1], [-1, 1], [-1, -1], [1, -1]]
const pn = v => v > 0 ? '正' : '負'
// Coordinate plane from −r to r on both axes; the range is fixed so it does not hint at where a point is.
const fig = (pts, alt, r = 5) => ({ type: 'plane', data: { x: [-r, r], y: [-r, r], points: pts }, alt })

K('直角坐標平面：兩條互相垂直的數線', ['畫一條橫的數線，叫做 x 軸，也叫橫軸。再畫一條直的數線，叫做 y 軸，也叫縱軸。', '兩條數線互相垂直，交點叫做原點，記成 O。', 'x 軸向右是正向，y 軸向上是正向。'],
  ['在 y 軸上，原點下方的數是什麼數？', 'y 軸向上是正向，所以原點上方是正數，原點下方是負數。',
    '負數', ['正數', 'y 軸向上才是正向。原點下方的數比 0 小。'], ['不分正負', '只有原點是 0。原點下方的數比 0 小，是負數。']],
  { figure: fig([[3, 0, 'A'], [0, 2, 'B']], '坐標平面。橫的是 x 軸，直的是 y 軸，交點是原點 O。A 點在 x 軸上，B 點在 y 軸上。', 4) })
K('坐標：先寫 x，再寫 y', ['平面上的每一個點，都用一組數 (x, y) 表示，叫做這個點的坐標。', '前面的數是 x 坐標，看左右；後面的數是 y 坐標，看上下。', '(2, 3) 和 (3, 2) 是不同的點，順序不能對調。'],
  ['從原點向右走 4 單位，再向下走 1 單位。到達的點是哪一個？', '向右 4 單位，x 坐標是 4。向下 1 單位，y 坐標是 −1。x 坐標寫在前面。',
    '(4, −1)', ['(−1, 4)', '向右 4 單位是 x 坐標，要寫在前面。這個選項把順序對調了。'], ['(4, 1)', '向下走，y 坐標是負數。']],
  { steps: ['找 (−3, 2)：x 坐標是 −3，從原點向左走 3 單位。', 'y 坐標是 2，再向上走 2 單位。', '到達的點就是 (−3, 2)。'] })
K('四個象限和坐標軸上的點', ['兩條軸把平面分成四塊，叫做象限。右上是第一象限，照逆時針方向是第二、第三、第四象限。', 'x 軸上的點，y 坐標是 0；y 軸上的點，x 坐標是 0。坐標軸上的點不屬於任何象限。'],
  ['點 (−2, −5) 在哪一個象限？', 'x 坐標是負數，點在 y 軸左邊。y 坐標是負數，點在 x 軸下方。左下是第三象限。',
    '第三象限', ['第二象限', '第二象限在左上，y 坐標是正數。這個點的 y 坐標是負數。'], ['第四象限', '第四象限在右下，x 坐標是正數。這個點的 x 坐標是負數。']],
  { figure: fig([[2, 2, '一'], [-2, 2, '二'], [-2, -2, '三'], [2, -2, '四']], '坐標平面上有四個點，分別在右上、左上、左下、右下。點旁邊寫的一、二、三、四，是那一塊的象限編號。', 3) })
K('生活例子：用方位和距離說位置', ['地圖常把一個地點當原點，東方當 x 軸正向，北方當 y 軸正向。', '「在車站西方 400 公尺、北方 200 公尺」是用方位和距離說位置。', '知道 1 單位代表多遠，就能換成坐標。'],
  ['以學校為原點，東方是 x 軸正向，北方是 y 軸正向，1 單位代表 1 公里。公園在學校正南方 3 公里。公園的坐標是哪一個？', '正南方表示東西方向沒有移動，x 坐標是 0。南方是 y 軸的負向，y 坐標是 −3。',
    '(0, −3)', ['(−3, 0)', '南北方向要看 y 坐標。正南方的點，x 坐標是 0。'], ['(0, 3)', '南方是 y 軸的負向，y 坐標要寫負數。']],
  { steps: ['1 單位代表 100 公尺。郵局在車站西方 400 公尺：400 ÷ 100 = 4，西方是負向，x 坐標是 −4。', '郵局在車站北方 200 公尺：200 ÷ 100 = 2，北方是正向，y 坐標是 2。', '郵局的坐標是 (−4, 2)。'] })
K('最常見的錯，什麼時候用', ['最常見的錯有兩種：把 x、y 的順序寫反，或漏掉負號。寫完再對一次左右和上下。', '點到 x 軸的距離，看 y 坐標的絕對值；到 y 軸的距離，看 x 坐標的絕對值。', '地圖、座位表、遊戲地圖都用這種方法記位置。'],
  ['點 (−6, 2) 到 y 軸的距離是幾單位？', '到 y 軸的距離是左右方向的距離，看 x 坐標。−6 的絕對值是 6。',
    '6 單位', ['2 單位', '2 單位是這個點到 x 軸的距離。到 y 軸的距離要看 x 坐標。'], ['−6 單位', '距離不會是負數。要取 x 坐標的絕對值。']])

// ---------- skill 1: read and write coordinates, quadrants ----------
T('s1.d1', 1, 1, false, rng => {
  const a = rng.pick(nz(-5, 5)), b = rng.pick(nz(-5, 5).filter(v => abs(v) !== abs(a)))
  const o = [PT(a, b), PT(b, a), PT(-a, b), PT(a, -b)]
  return { params: { a, b }, ...item('圖上有一個點 P。P 點的坐標是哪一個？', [
    S('對到 x 軸，讀 x 坐標', `P 點在原點的${a > 0 ? '右' : '左'}邊。從 P 點沿著直的格線走到 x 軸，對到的數是 ${V(a)}。`, I(a), 'x 軸是橫的那一條。原點左邊的數是負數。', `P 點的 x 坐標是多少？${NEG}`),
    S('對到 y 軸，讀 y 坐標', `P 點在原點的${b > 0 ? '上' : '下'}方。從 P 點沿著橫的格線走到 y 軸，對到的數是 ${V(b)}。`, I(b), 'y 軸是直的那一條。原點下方的數是負數。', `P 點的 y 坐標是多少？${NEG}`),
    S('照順序寫成坐標', `x 坐標寫在前面，y 坐標寫在後面：${o[0]}。`, C(o, 0))],
  R(2, '寫坐標時，兩個數的順序是什麼？', ['x 坐標在前，y 坐標在後', 'y 坐標在前，x 坐標在後', '比較大的數在前，比較小的在後'], '坐標固定寫成 (x, y)：先寫左右方向的 x 坐標，再寫上下方向的 y 坐標。順序對調就變成另一個點。'),
  ['先看 P 點在原點的左邊還是右邊，讀出 x 坐標。', '再看 P 點在原點的上方還是下方，讀出 y 坐標。x 坐標寫前面。'],
  [E('swapped', 'x、y 的順序寫反', 1, '這個選項把兩個數的順序對調了。左右方向的數要寫在前面。', 2),
    E('x_sign', 'x 坐標的正負寫反', 2, '再看一次 P 點在原點的左邊還是右邊。左邊是負數。', 0),
    E('y_sign', 'y 坐標的正負寫反', 3, '再看一次 P 點在原點的上方還是下方。下方是負數。', 1)],
  fig([[a, b, 'P']], '坐標平面上有一個點 P。兩條軸上都標了數字，每一格是 1 單位。')) }
})
T('s1.d2.a', 1, 2, false, rng => {
  const a = rng.pick(nz(-9, 9)), b = rng.pick(nz(-9, 9)), q = quad(a, b)
  const why = j => SIGNS[j][0] !== Math.sign(a) && SIGNS[j][1] !== Math.sign(b) ? ['both', '兩個坐標的正負都看反', `${QS[j]}的點，x 坐標是${pn(SIGNS[j][0])}數，y 坐標是${pn(SIGNS[j][1])}數。這個點的兩個坐標，正負都和它不同。`, 0]
    : SIGNS[j][0] !== Math.sign(a) ? ['x_side', '左右看反', `${QS[j]}的點，x 坐標是${pn(SIGNS[j][0])}數。這個點的 x 坐標不是。`, 0]
      : ['y_side', '上下看反', `${QS[j]}的點，y 坐標是${pn(SIGNS[j][1])}數。這個點的 y 坐標不是。`, 1]
  return { params: { a, b }, ...item(`不畫圖，直接判斷：點 ${PT(a, b)} 在哪一個象限？`, [
    S('看 x 坐標的正負', `x 坐標是 ${V(a)}，是${pn(a)}數，所以點在 y 軸的${a > 0 ? '右' : '左'}邊。`, C(['y 軸的右邊', 'y 軸的左邊', 'y 軸上'], a > 0 ? 0 : 1), 'x 坐標是正數時，點在原點右邊那一側。', '這個點在 y 軸的哪一邊？'),
    S('看 y 坐標的正負', `y 坐標是 ${V(b)}，是${pn(b)}數，所以點在 x 軸的${b > 0 ? '上' : '下'}方。`, C(['x 軸的上方', 'x 軸的下方', 'x 軸上'], b > 0 ? 0 : 1), 'y 坐標是正數時，點在原點上方那一側。', '這個點在 x 軸的上方還是下方？'),
    S('對照象限的編號', `${a > 0 ? '右' : '左'}${b > 0 ? '上' : '下'}那一塊是${QS[q - 1]}。`, C(QS, q - 1))],
  R(2, '象限的編號是照什麼順序排的？', ['從右上開始，逆時針排', '從左上開始，順時針排', '從右上開始，順時針排'], '右上是第一象限，接著逆時針：左上是第二象限，左下是第三象限，右下是第四象限。'),
  ['先看 x 坐標是正數還是負數，決定左右。', '再看 y 坐標是正數還是負數，決定上下。最後對照象限的編號。'],
  [0, 1, 2, 3].filter(j => j !== q - 1).map(j => { const w = why(j); return E(w[0], w[1], j, w[2], w[3]) })) }
})
// Ordered pairs outside the coordinate plane. Each place has its own ranges; a move changes one number of the pair.
const SEATS = [
  { intro: '教室的座位用數對表示：大家面向黑板坐，第一個數是從左邊數過來第幾行，第二個數是從前面數過來第幾排。', r: [[1, 6], [1, 6]], kmax: 2, per: '個位子',
    mv: [['正後方', 1, 1, '往後走，排數會變大，行數不變。排數是第二個數。'], ['正前方', 1, -1, '往前走，排數會變小，行數不變。排數是第二個數。'], ['右邊', 0, 1, '面向黑板往右，行數會變大，排數不變。行數是第一個數。'], ['左邊', 0, -1, '面向黑板往左，行數會變小，排數不變。行數是第一個數。']] },
  { intro: '電影院的座位用數對表示：第一個數是第幾排，第二個數是那一排的第幾號。排數越大越後面。', r: [[1, 12], [1, 20]], kmax: 4, per: '個位子',
    mv: [['正後方', 0, 1, '往後，排數會變大，號碼不變。排數是第一個數。'], ['正前方', 0, -1, '往前，排數會變小，號碼不變。排數是第一個數。'], ['同一排、號碼比較大的方向', 1, 1, '同一排，排數不變，號碼變大。號碼是第二個數。'], ['同一排、號碼比較小的方向', 1, -1, '同一排，排數不變，號碼變小。號碼是第二個數。']] },
  { intro: '體育館的置物櫃用數對表示：第一個數是從左邊數過來第幾直行，第二個數是從下面數上來第幾層。', r: [[1, 10], [1, 5]], kmax: 2, per: '格',
    mv: [['正上方', 1, 1, '往上，層數會變大，直行不變。層數是第二個數。'], ['正下方', 1, -1, '往下，層數會變小，直行不變。層數是第二個數。'], ['右邊', 0, 1, '往右，直行的數會變大，層數不變。直行是第一個數。'], ['左邊', 0, -1, '往左，直行的數會變小，層數不變。直行是第一個數。']] }]
T('s1.d2.b', 1, 2, true, rng => {
  const ci = rng.int(0, 2), c = SEATS[ci], mi = rng.int(0, 3), [dir, idx, s, why] = c.mv[mi], k = rng.int(1, c.kmax), d = s * k
  const [ulo, uhi] = c.r[idx], [wlo, whi] = c.r[1 - idx]
  // u is the number that moves, w the other one; every option must stay a real seat and stay different.
  const cand = range(ulo, uhi).flatMap(u => range(wlo, whi).filter(w => u !== w && w !== u + d && u + d >= ulo && u + d <= uhi && u - d >= ulo && u - d <= uhi && w + d >= wlo && w + d <= whi).map(w => [u, w]))
  const [u, w] = rng.pick(cand), pair = (x, y) => idx === 0 ? `(${x}, ${y})` : `(${y}, ${x})`
  const o = [pair(u + d, w), pair(u, w + d), pair(u - d, w), idx === 0 ? `(${w}, ${u + d})` : `(${u + d}, ${w})`]
  const thing = ci === 2 ? '置物櫃' : '座位'
  return { params: { ci, mi, k, u, w }, ...item(`${c.intro}小安的${thing}是 ${pair(u, w)}。小美的${thing}在小安的${dir}第 ${k} ${c.per}。小美的${thing}要怎麼寫？`, [
    S('決定要改哪一個數', why, C(['第一個數', '第二個數', '兩個數都要改'], idx), '先看這個方向會改變哪一種數，再看那一種數寫在數對的前面還是後面。', '要改數對裡的哪一個數？'),
    S('算出新的數', `${u} ${s > 0 ? '+' : '−'} ${k} = ${u + d}。`, I(u + d), '數變大用加的，數變小用減的。', '改完以後，這個數是多少？'),
    S('另一個數照抄，寫成數對', `另一個數不變，還是 ${w}。小美的${thing}是 ${o[0]}。`, C(o, 0))],
  R(0, '數對裡兩個數的先後順序，是怎麼決定的？', ['照事先約定的規則', '大的數放在前面', '先想到的數放在前面'], '數對的兩個數各有意思，哪一個寫前面是事先約定好的。順序換了，表示的位置就不同。'),
  ['先讀規則：第一個數和第二個數各代表什麼。', '只有一個數會改變。算出新的數，另一個數照抄。'],
  [E('other_number', '改到另一個數', 1, '這個選項改的是另一個數。再讀一次規則，看這個方向會改變哪一個數。', 0),
    E('direction', '加減的方向相反', 2, '這個選項把數改往相反的方向。再對一次這個方向是變大還是變小。', 1),
    E('swapped', '兩個數的順序寫反', 3, '數算對了，可是兩個數的順序對調了。照規則的順序寫。', 2)]) }
})
T('s1.d2.c', 1, 2, false, rng => {
  const a = rng.pick(nz(-3, 3)), b = rng.pick(nz(-3, 3).filter(v => abs(v) !== abs(a)))
  const P = [[a, b], [b, a], [-a, b], [a, -b]], order = rng.shuffle([0, 1, 2, 3]), names = ['甲', '乙', '丙', '丁'], ans = order.indexOf(0)
  const msg = [null, ['swapped', 'x、y 的順序看反', '這個點是把兩個數的順序對調以後的位置。x 坐標管左右，y 坐標管上下。', 2], ['x_side', '左右走反', '這個點的上下位置對了，可是左右的方向相反。', 0], ['y_side', '上下走反', '這個點的左右位置對了，可是上下的方向相反。', 1]]
  const hw = ['向右', '向左'], vw = ['向上', '向下']
  return { params: { a, b, order }, ...item(`圖上有甲、乙、丙、丁四個點。哪一個點的坐標是 ${PT(a, b)}？`, [
    S('先照 x 坐標走', `x 坐標是 ${V(a)}，從原點${a > 0 ? '向右' : '向左'}走 ${abs(a)} 單位。`, C([...hw, ...vw].map(t => `${t}走 ${abs(a)} 單位`), a > 0 ? 0 : 1), 'x 坐標管左右。正數向右，負數向左。', '照 x 坐標，從原點要怎麼走？'),
    S('再照 y 坐標走', `y 坐標是 ${V(b)}，再${b > 0 ? '向上' : '向下'}走 ${abs(b)} 單位。`, C([...vw, ...hw].map(t => `${t}走 ${abs(b)} 單位`), b > 0 ? 0 : 1), 'y 坐標管上下。正數向上，負數向下。', '照 y 坐標，接著要怎麼走？'),
    S('看到達哪一個點', `走到的地方是${names[ans]}點。`, C(names, ans))],
  R(0, '為什麼從原點開始走？', ['坐標是從原點量起的', '原點是圖上最左下角的那個點', '原點的坐標比其他的點還要大'], '原點的坐標是 (0, 0)。x 坐標和 y 坐標，是這個點離原點左右、上下各幾單位。'),
  ['從原點出發。先照 x 坐標左右走。', '再照 y 坐標上下走。看停在哪一個點上。'],
  order.map((t, i) => t === 0 ? null : E(msg[t][0], msg[t][1], i, msg[t][2], msg[t][3])),
  fig(order.map((t, i) => [...P[t], names[i]]), '坐標平面上有四個標了代號的點，四個點在不同的位置。兩條軸上都標了數字，每一格是 1 單位。', 4)) }
})
// Q is P with its coordinates negated or swapped. [text, new x sign, new y sign] from the signs (sa, sb) of a and b.
const MOVES = [['(−a, b)', (sa, sb) => [-sa, sb], 'neg'], ['(a, −b)', (sa, sb) => [sa, -sb], 'neg'], ['(−a, −b)', (sa, sb) => [-sa, -sb], 'neg'],
  ['(b, a)', (sa, sb) => [sb, sa], 'swap'], ['(−b, a)', (sa, sb) => [-sb, sa], 'both'], ['(b, −a)', (sa, sb) => [sb, -sa], 'both']]
const SG = ['x 坐標正、y 坐標正', 'x 坐標負、y 坐標正', 'x 坐標負、y 坐標負', 'x 坐標正、y 坐標負']
T('s1.d3.a', 1, 3, false, rng => {
  const q = rng.int(1, 4), mi = rng.int(0, 5), [raw, f, kind] = MOVES[mi], [sa, sb] = SIGNS[q - 1], [sx, sy] = f(sa, sb), q2 = quad(sx, sy)
  // The same six moves with other letters and point names, so the wording is not always P(a, b) and Q.
  const [a, b] = rng.pick([['a', 'b'], ['m', 'n'], ['s', 't'], ['h', 'k']]), [P, Q] = rng.pick([['P', 'Q'], ['A', 'B'], ['M', 'N']])
  const txt = raw.replace(/[ab]/g, ch => ch === 'a' ? a : b), [fx, fy] = txt.slice(1, -1).split(', ')
  const reason = kind === 'swap' ? R(1, `${a}、${b} 對調以後，${Q} 點和 ${P} 點有什麼不同？`, ['x 坐標和 y 坐標互換', '兩個坐標的正負號都相反', '兩個點到原點的遠近不同'], `${Q} 點的 x 坐標是 ${P} 點的 y 坐標，${Q} 點的 y 坐標是 ${P} 點的 x 坐標。正負也跟著互換位置。`)
    : R(1, `${a} 是負數的時候，−${a} 是什麼數？`, ['正數', '負數', '零'], `−${a} 是 ${a} 的相反數。${a} 是負數時，它的相反數是正數。前面有負號的式子，不一定是負數。`)
  return { params: { q, mi, a, P }, ...item(`點 ${P}(${a}, ${b}) 在${QS[q - 1]}。點 ${Q}${txt} 在哪一個象限？`, [
    S(`寫出 ${a}、${b} 的正負`, `${QS[q - 1]}的點，x 坐標是${pn(sa)}數，y 坐標是${pn(sb)}數。所以 ${a} 是${pn(sa)}數，${b} 是${pn(sb)}數。`, C([`${a} 正、${b} 正`, `${a} 負、${b} 正`, `${a} 負、${b} 負`, `${a} 正、${b} 負`], q - 1), '先想這個象限在原點的左邊還是右邊、上方還是下方。', `${a} 和 ${b} 各是正數還是負數？`),
    S(`判斷 ${Q} 點兩個坐標的正負`, `${Q} 點的 x 坐標是 ${fx}，是${pn(sx)}數。${Q} 點的 y 坐標是 ${fy}，是${pn(sy)}數。`, C(SG, q2 - 1), `把 ${a}、${b} 的正負代進 ${Q} 點的兩個坐標。負數的相反數是正數。`, `${Q} 點的 x 坐標和 y 坐標，各是正數還是負數？`),
    S('對照象限的編號', `x 坐標是${pn(sx)}數、y 坐標是${pn(sy)}數的點，在${QS[q2 - 1]}。`, C(QS, q2 - 1))],
  reason,
  [`先由 ${P} 點的象限，寫出 ${a}、${b} 各是正數還是負數。`, `再看 ${Q} 點的兩個坐標各是正數還是負數，對照象限。`],
  [0, 1, 2, 3].filter(j => j !== q2 - 1).map(j => j === q - 1
    ? E('same_as_p', '寫成原來那一點的象限', j, `這是 ${P} 點所在的象限。${Q} 點的坐標和 ${P} 點不同，要重新看兩個坐標的正負。`, 1)
    : E('sign_' + j, '新的點坐標的正負判斷錯', j, `${QS[j]}的點是「${SG[j]}」。把 ${a}、${b} 的正負代進 ${Q} 點的坐標，再對一次。`, 1))) }
})
// A point on an axis, told as a direction on a map. Each place has its own things and its own range of units.
const AXIS_MAPS = [
  { map: '公園的地圖', org: '噴水池', things: ['涼亭', '溜滑梯', '飲水機'], k: [1, 6] },
  { map: '市區的地圖', org: '火車站', things: ['圖書館', '郵局', '游泳池'], k: [2, 9] },
  { map: '遊戲的地圖', org: '村莊', things: ['寶箱', '鐵匠鋪', '傳送門'], k: [3, 12] }]
const DIRS = ['正東方', '正西方', '正北方', '正南方']
T('s1.d3.b', 1, 3, true, rng => {
  const m = rng.pick(AXIS_MAPS), thing = rng.pick(m.things), di = rng.int(0, 3), k = rng.int(...m.k), onX = di < 2, v = di % 2 ? -k : k
  const pt = onX ? PT(v, 0) : PT(0, v), ax = onX ? 'x' : 'y', zero = onX ? 'y' : 'x'
  const label = j => j === (di ^ 1) ? ['sign', '正負的方向看反', `${ax} 坐標是${pn(v)}數。再對一次 ${ax} 軸的正向是哪一個方位。`, 1]
    : j >> 1 === (di >> 1 ^ 1) && (j & 1) === (di & 1) ? ['axis', '兩條軸看反', `這個方位是 ${zero} 軸的方向。${thing}的 ${zero} 坐標是 0，在這個方向上沒有移動。`, 0]
      : ['both', '軸和正負都看反', `${thing}的 ${zero} 坐標是 0，它在 ${ax} 軸上。再看 ${ax} 坐標的正負。`, 0]
  return { params: { map: m.map, thing, di, k }, ...item(`${m.map}以${m.org}為原點，東方是 x 軸的正向，北方是 y 軸的正向。${thing}的坐標是 ${pt}。${thing}在${m.org}的哪一個方向？`, [
    S('找出是 0 的坐標', `${zero} 坐標是 0，所以${thing}在 ${ax} 軸上。`, C(['x 軸上', 'y 軸上', '不在坐標軸上'], onX ? 0 : 1), '坐標是 0，表示在那個方向上沒有離開原點。', `${thing}在哪裡？`),
    S('看另一個坐標的正負', `${ax} 坐標是 ${V(v)}，是${pn(v)}數。${ax} 軸的${pn(v)}向是${DIRS[di].slice(1)}，所以${thing}在${m.org}的${DIRS[di]}。`, C(DIRS, di))],
  R(0, onX ? 'y 坐標是 0 的點，位置有什麼特別？' : 'x 坐標是 0 的點，位置有什麼特別？', onX ? ['在 x 軸上', '在 y 軸上', '在原點上'] : ['在 y 軸上', '在 x 軸上', '在原點上'], onX ? 'y 坐標是 0，表示上下方向沒有離開 x 軸，所以點在 x 軸上。' : 'x 坐標是 0，表示左右方向沒有離開 y 軸，所以點在 y 軸上。'),
  ['先看哪一個坐標是 0，判斷它在哪一條軸上。', '再看另一個坐標是正數還是負數，對照那一條軸的正向。'],
  [0, 1, 2, 3].filter(j => j !== di).map(j => { const w = label(j); return E(w[0], w[1], j, w[2], w[3]) })) }
})

B('s1.b1', 1, 1, false, item('圖上有一個點 A。A 點的 y 坐標是多少？寫整數。', [
  S('分清楚兩條軸', '橫的是 x 軸，也叫橫軸。直的是 y 軸，也叫縱軸。y 坐標要對到直的那一條軸。', C(['直的那一條，也叫縱軸', '橫的那一條，也叫橫軸', '兩條軸的交點'], 0), undefined, 'y 軸是哪一條？'),
  S('從 A 點對到 y 軸', 'A 點在原點的上方。沿著橫的格線走到 y 軸，對到的數是 2。', I(2))],
R(1, 'A 點在原點的左邊，為什麼 y 坐標不是負數？', ['y 坐標只看上下，A 點在上方', 'y 坐標比 x 坐標大的時候是正數', '左邊的點，兩個坐標的正負相反'], '左右的位置由 x 坐標記錄，上下的位置由 y 坐標記錄。A 點在原點的上方，所以 y 坐標是正數。'),
['y 坐標是對到 y 軸的數。y 軸是直的那一條。', '看 A 點在原點的上方還是下方。'],
[EN('x_coord', '寫成 x 坐標', -3, '這是 A 點的 x 坐標。題目問的是 y 坐標，要對到直的那一條軸。', 0),
  EN('negative', '多寫負號', -2, 'A 點在原點的上方。上方的 y 坐標是正數。', 1),
  E('x_abs', '寫成到 y 軸的格數', 3, '這是 A 點離 y 軸幾格。y 坐標要對到 y 軸上的數。', 0)],
fig([[-3, 2, 'A']], '坐標平面上有一個點 A。A 點在原點的左上方。兩條軸上都標了數字，每一格是 1 單位。', 4)))
const g2 = ['(3, −2)', '(1, −5)', '(6, −1)', '(−3, 2)', '(−4, −1)', '(2, 0)']
B('s1.b2', 1, 2, false, item('下面哪些點在第四象限？選出全部。', [
  S('想第四象限的位置', '第四象限在右下：x 坐標是正數，y 坐標是負數。', C(['x 坐標正、y 坐標負', 'x 坐標負、y 坐標正', 'x 坐標負、y 坐標負'], 0), undefined, '第四象限的點，兩個坐標各是正數還是負數？'),
  S('每一個點都檢查，選出全部', '(3, −2)、(1, −5)、(6, −1) 都是 x 坐標正、y 坐標負。(−3, 2) 在第二象限，(−4, −1) 在第三象限，(2, 0) 在 x 軸上。', M(g2, [0, 1, 2]))],
R(1, '(2, 0) 為什麼不算第四象限的點？', ['它在 x 軸上', '它的 x 坐標太小', '它在第一象限'], 'y 坐標是 0 的點在 x 軸上。坐標軸是象限和象限的分界，軸上的點不屬於任何一個象限。'),
['第四象限在右下方。', '右邊表示 x 坐標是正數，下方表示 y 坐標是負數。兩個條件都要符合。'],
[E('swapped', '把正負的位置對調', [0, 1, 3], '有一個選到的點，x 坐標是負數、y 坐標是正數，它在左上方。另外，還有一個點沒有選到。', 0),
  E('both_negative', '選到兩個坐標都是負數的點', [0, 1, 4], '有一個選到的點，兩個坐標都是負數，它在左下方。另外，還有一個點沒有選到。', 0),
  E('on_axis', '選到坐標軸上的點', [0, 1, 5], '有一個選到的點，y 坐標是 0，它在 x 軸上，不屬於任何象限。另外，還有一個點沒有選到。', 1)]))
B('s1.b3', 1, 2, true, item('停車場的車位用數對表示：第一個數是第幾區，第二個數是那一區的第幾號。媽媽的車停在 (3, 12)。爸爸的車停在同一區，號碼比媽媽的小 4 號。爸爸車位的第二個數是多少？寫整數。', [
  S('決定哪一個數不變', '同一區，所以第一個數不變，還是 3。改變的是號碼，也就是第二個數。', C(['第一個數', '第二個數', '兩個數都不變'], 0), undefined, '哪一個數不變？'),
  S('算出新的號碼', '12 − 4 = 8。爸爸的車位是 (3, 8)。', I(8))],
R(0, '(3, 12) 和 (12, 3) 這兩個車位有什麼關係？', ['在不同區的兩個車位', '同一個車位的兩種寫法', '同一區裡相鄰的兩個車位'], '第一個數是區，第二個數是號碼。(3, 12) 是第 3 區 12 號，(12, 3) 是第 12 區 3 號，是不同的車位。'),
['先讀規則：第一個數是區，第二個數是號碼。', '同一區表示第一個數不變。號碼變小要用減的。'],
[E('added', '號碼加上去', 16, '號碼比較小，要用減的。', 1),
  E('first', '寫成第一個數', 3, '這是第幾區。題目問的是第二個數，也就是號碼。', 0),
  E('unchanged', '寫成媽媽的號碼', 12, '這是媽媽的號碼。爸爸的號碼比它小。', 1)]))
const g4 = ['(2, −2)', '(−4, 3)', '(0, 6)', '(−1, −5)']
B('s1.b4', 1, 3, false, item('把四個點照 x 坐標由小到大排列。', [
  S('找出每個點的 x 坐標', '坐標的第一個數是 x 坐標。四個點的 x 坐標分別是 2、−4、0、−1。', I(-4), undefined, `(−4, 3) 的 x 坐標是多少？${NEG}`),
  S('比大小', '−4 < −1 < 0 < 2。負數比 0 小，−4 在數線上比 −1 更左邊。', I(-1), undefined, `−4 和 −1，哪一個比較大？${NEG}`),
  S('照順序排', '(−4, 3)、(−1, −5)、(0, 6)、(2, −2)。', O(g4, [1, 3, 2, 0]))],
R(1, '−4 和 −1，為什麼 −4 比較小？', ['−4 在數線上比較左邊', '4 比 1 大', '−4 離 0 比較近'], '數線上越左邊的數越小。−4 在 −1 的左邊，所以 −4 比較小。'),
['只看每個點的第一個數。', '把四個 x 坐標放到數線上，從左到右排。'],
[E('by_y', '照 y 坐標排', [3, 0, 1, 2], '這是照第二個數排的。x 坐標是第一個數。', 0),
  E('descending', '由大到小排', [0, 2, 3, 1], '這是由大到小。題目要由小到大。', 2),
  E('by_abs', '沒有看負號', [2, 3, 0, 1], '負數比 0 小。−4 和 −1 都要排在 0 的前面。', 1)]))

// ---------- skill 2: locate with coordinates, directions and distances ----------
T('s2.d1', 2, 1, false, rng => {
  const a = rng.int(1, 6), b = rng.pick(range(1, 6).filter(v => v !== a)), hi = rng.int(0, 1), vi = rng.int(0, 1), first = rng.int(0, 1)
  const X = hi ? -a : a, Y = vi ? -b : b, h = `向${hi ? '左' : '右'}走 ${a} 單位`, v = `向${vi ? '下' : '上'}走 ${b} 單位`
  const o = [PT(X, Y), PT(Y, X), PT(-X, Y), PT(X, -Y)]
  return { params: { a, b, hi, vi, first }, ...item(`從原點出發，先${first ? v : h}，再${first ? h : v}，到達 P 點。P 點的坐標是哪一個？`, [
    S('左右走的那一段，決定 x 坐標', `${h}，x 坐標是 ${V(X)}。`, I(X), '向右是正數，向左是負數。', `P 點的 x 坐標是多少？${NEG}`),
    S('上下走的那一段，決定 y 坐標', `${v}，y 坐標是 ${V(Y)}。`, I(Y), '向上是正數，向下是負數。', `P 點的 y 坐標是多少？${NEG}`),
    S('照順序寫成坐標', `x 坐標寫前面，y 坐標寫後面：${o[0]}。`, C(o, 0))],
  R(2, '先上下走、再左右走，坐標的寫法有什麼改變？', ['寫法不變，還是先寫 x 坐標', '先走的那一段要寫在前面', '兩個數的正負號要對調'], '坐標固定寫成 (x, y)。不管先走哪一段，左右的結果寫前面，上下的結果寫後面。'),
  ['左右走的那一段決定 x 坐標，上下走的那一段決定 y 坐標。', '向左、向下是負數。x 坐標寫前面。'],
  [E('swapped', 'x、y 的順序寫反', 1, '這個選項把兩個數的順序對調了。左右方向的數要寫在前面。', 2),
    E('x_sign', 'x 坐標的正負寫反', 2, '再對一次左右的方向。向右是正數，向左是負數。', 0),
    E('y_sign', 'y 坐標的正負寫反', 3, '再對一次上下的方向。向上是正數，向下是負數。', 1)]) }
})
T('s2.d2.a', 2, 2, false, rng => {
  const a = rng.int(-6, 6), b = rng.int(-6, 6), dx = rng.pick(nz(-5, 5)), dy = rng.pick(nz(-5, 5).filter(v => abs(v) !== abs(dx)))
  const o = [PT(a + dx, b + dy), PT(a + dx, b - dy), PT(a - dx, b + dy), PT(a + dy, b + dx)]
  return { params: { a, b, dx, dy }, ...item(`點 A 的坐標是 ${PT(a, b)}。A 點先向${dx > 0 ? '右' : '左'}移動 ${abs(dx)} 單位，再向${dy > 0 ? '上' : '下'}移動 ${abs(dy)} 單位，到達 B 點。B 點的坐標是哪一個？`, [
    S('左右移動，只改 x 坐標', `向${dx > 0 ? '右' : '左'}移動，x 坐標${dx > 0 ? '加' : '減'} ${abs(dx)}：${V(a)} ${dx > 0 ? '+' : '−'} ${abs(dx)} = ${V(a + dx)}。`, I(a + dx), '向右移動，x 坐標變大。向左移動，x 坐標變小。', `B 點的 x 坐標是多少？${NEG}`),
    S('上下移動，只改 y 坐標', `向${dy > 0 ? '上' : '下'}移動，y 坐標${dy > 0 ? '加' : '減'} ${abs(dy)}：${V(b)} ${dy > 0 ? '+' : '−'} ${abs(dy)} = ${V(b + dy)}。`, I(b + dy), '向上移動，y 坐標變大。向下移動，y 坐標變小。', `B 點的 y 坐標是多少？${NEG}`),
    S('寫成坐標', `B 點的坐標是 ${o[0]}。`, C(o, 0))],
  R(0, '左右移動的時候，y 坐標會怎樣？', ['不變，上下的位置沒有動', '跟著 x 坐標一起變大或變小', '變成原來的相反數'], 'y 坐標記錄上下的位置。只有左右移動時，點的高低沒有改變，所以 y 坐標不變。'),
  ['左右移動只改 x 坐標，上下移動只改 y 坐標。', '向右、向上用加的。向左、向下用減的。'],
  [E('y_direction', '上下的方向算反', 1, '這個選項的 y 坐標算反了。向上是加，向下是減。', 1),
    E('x_direction', '左右的方向算反', 2, '這個選項的 x 坐標算反了。向右是加，向左是減。', 0),
    E('wrong_axis', '移動量加到另一個坐標', 3, '左右的移動量要算在 x 坐標，上下的移動量要算在 y 坐標。這個選項加反了。', 0)]) }
})
// Direction and distance on a map -> coordinates. [thing, east-west units lo, hi, north-south units lo, hi] per place.
const MAPS = [
  { map: '市區的地圖', org: '車站', s: 100, u: '公尺', go: '走', things: [['圖書館', 2, 9, 1, 6], ['郵局', 1, 5, 1, 4], ['游泳池', 3, 12, 2, 8]] },
  { map: '校園的地圖', org: '校門', s: 10, u: '公尺', go: '走', things: [['操場', 3, 12, 2, 9], ['福利社', 2, 8, 1, 6], ['圖書室', 2, 10, 2, 7]] },
  { map: '露營區的地圖', org: '管理站', s: 50, u: '公尺', go: '走', things: [['營火場', 1, 6, 1, 5], ['洗手台', 1, 4, 1, 3]] },
  { map: '海上的地圖', org: '港口', s: 2, u: '公里', go: '開', things: [['燈塔', 2, 10, 1, 8], ['小島', 4, 15, 3, 12]] }]
T('s2.d2.b', 2, 2, true, rng => {
  const m = rng.pick(MAPS), [thing, plo, phi, qlo, qhi] = rng.pick(m.things), p = rng.int(plo, phi), q = rng.pick(range(qlo, qhi).filter(v => v !== p))
  const west = rng.int(0, 1), south = rng.int(0, 1), X = west ? -p : p, Y = south ? -q : q
  const signWrong = west || south ? PT(p, q) : PT(-X, Y), o = [PT(X, Y), PT(Y, X), signWrong, PT(X * m.s, Y * m.s)]
  return { params: { map: m.map, thing, p, q, west, south }, ...item(`${m.map}以${m.org}為原點，東方是 x 軸的正向，北方是 y 軸的正向，1 單位代表 ${m.s} ${m.u}。從${m.org}出發，先往${west ? '西' : '東'}${m.go} ${p * m.s} ${m.u}，再往${south ? '南' : '北'}${m.go} ${q * m.s} ${m.u}，就到${thing}。${thing}的坐標是哪一個？`, [
    S('把東西向的距離換成單位數', `${p * m.s} ÷ ${m.s} = ${p}，是 ${p} 單位。`, I(p), `1 單位代表 ${m.s} ${m.u}。用除法算出是幾單位。`, `東西向的 ${p * m.s} ${m.u}，是地圖上的幾單位？`),
    S('把南北向的距離換成單位數', `${q * m.s} ÷ ${m.s} = ${q}，是 ${q} 單位。`, I(q), `1 單位代表 ${m.s} ${m.u}。用除法算出是幾單位。`, `南北向的 ${q * m.s} ${m.u}，是地圖上的幾單位？`),
    S('決定正負，寫成坐標', `往${west ? '西是負向' : '東是正向'}，x 坐標是 ${V(X)}。往${south ? '南是負向' : '北是正向'}，y 坐標是 ${V(Y)}。坐標是 ${o[0]}。`, C(o, 0))],
  R(0, '為什麼要先除以 1 單位代表的距離？', ['坐標寫的是單位數', '實際的距離比地圖上的距離短', '除完以後坐標才會是正數'], '坐標是「離原點幾單位」。實際的距離要先換成地圖上的單位數，才能寫成坐標。'),
  ['先把兩段實際的距離，各自換成地圖上的單位數。', '東西向是 x 坐標，南北向是 y 坐標。西方和南方是負向。'],
  [E('swapped', 'x、y 的順序寫反', 1, '東西向的數是 x 坐標，要寫在前面。這個選項把順序對調了。', 2),
    E('sign', '正負寫錯', 2, '東方和北方是正向，西方和南方是負向。再對一次兩個坐標的正負。', 2),
    E('no_scale', '沒有換成單位數', 3, '這個選項直接用實際的距離當坐標。要先換成地圖上的單位數。', 0)]) }
})
T('s2.d2.c', 2, 2, false, rng => {
  const a = rng.pick(nz(-9, 9)), b = rng.pick(nz(-9, 9).filter(v => abs(v) !== abs(a))), toX = rng.int(0, 1), use = toX ? b : a, other = toX ? a : b
  const ax = toX ? 'x' : 'y', co = toX ? 'y' : 'x', way = toX ? '上下' : '左右'
  return { params: { a, b, toX }, ...item(`點 P 的坐標是 ${PT(a, b)}。P 點到 ${ax} 軸的距離是幾單位？寫整數。`, [
    S('決定要看哪一個坐標', `到 ${ax} 軸的距離，是${way}方向的距離，要看 ${co} 坐標。`, C(['x 坐標', 'y 坐標', '兩個坐標相加'], toX ? 1 : 0), `想一想：P 點要往${way}哪個方向走，才會走到 ${ax} 軸。`, `到 ${ax} 軸的距離，要看哪一個坐標？`),
    S('取絕對值', `${co} 坐標是 ${V(use)}。${V(use)} 的絕對值是 ${abs(use)}，所以距離是 ${abs(use)} 單位。`, I(abs(use)), '距離不分方向，取絕對值。')],
  R(0, `到 ${ax} 軸的距離，為什麼看 ${co} 坐標？`, [`${co} 坐標記錄點離 ${ax} 軸有多遠`, `${ax} 軸上的點，${ax} 坐標是 0`, '距離要挑兩個坐標裡比較小的'], `${co} 坐標是從 ${ax} 軸量起的：${co} 坐標是 0 的點就在 ${ax} 軸上，${co} 坐標的絕對值越大，離 ${ax} 軸越遠。`),
  [`到 ${ax} 軸的距離，是沿著${way}方向量的。`, '找出對應的坐標，取它的絕對值。'],
  [E('other_coord', '看成另一個坐標', abs(other), `這是 P 點到 ${co} 軸的距離。題目問的是到 ${ax} 軸的距離。`, 0),
    use < 0 ? EN('negative', '距離寫成負數', use, '距離不會是負數。取坐標的絕對值。', 1) : null,
    E('sum', '兩個坐標都用上', abs(a) + abs(b), '到一條軸的距離只看一個坐標，不用把兩個坐標合起來。', 0)]) }
})
T('s2.d3.a', 2, 3, false, rng => {
  const hor = rng.int(0, 1), c = rng.int(-6, 6), p = rng.pick(nz(-9, 8)), q = rng.pick(nz(p + 1, 9)), d = q - p, opp = p < 0 && q > 0
  const flip = rng.int(0, 1), [m1, m2] = flip ? [q, p] : [p, q], A = hor ? PT(m1, c) : PT(c, m1), Bp = hor ? PT(m2, c) : PT(c, m2), same = hor ? 'y' : 'x', diff = hor ? 'x' : 'y'
  return { params: { hor, c, p, q, flip }, ...item(`坐標平面上有 A${A}、B${Bp} 兩點。線段 AB 的長度是幾單位？寫整數。`, [
    S('找出相同的坐標', `兩點的 ${same} 坐標都是 ${V(c)}，所以線段 AB 是${hor ? '水平' : '鉛垂'}的，長度只看 ${diff} 坐標。`, C(['x 坐標相同', 'y 坐標相同', '兩個坐標都不同'], hor ? 1 : 0), '比較兩個點的第一個數，再比較第二個數。', 'A、B 兩點的哪一個坐標相同？'),
    S('不同的坐標，大的減小的', `${V(q)} − ${N(p)} = ${d}。線段 AB 的長度是 ${d} 單位。`, I(d), '數線上兩點的距離，是大的數減小的數。減去負數等於加上它的相反數。')],
  R(1, opp ? '兩個坐標一正一負時，距離為什麼比兩個數的絕對值都大？' : '兩個坐標的正負相同時，距離為什麼要用減的？', opp ? ['兩點在 0 的兩側', '負數的絕對值比正數的絕對值大', '線段 AB 沒有經過任何坐標軸'] : ['兩點在 0 的同一側，有一段重疊', '同號的兩個數相加會變小', '線段 AB 剛好經過原點'], opp ? '一個點在 0 的一側，另一個點在另一側。從一點到另一點要先走到 0，再繼續走，所以是兩段合起來。' : '兩個點都在 0 的同一側。它們到 0 的距離有一段是重疊的，相減才是兩點之間的距離。'),
  ['先看兩個點哪一個坐標相同。相同表示在同一條水平線或鉛垂線上。', '另一個坐標，用大的減小的。'],
  [opp ? E('abs_diff', '兩個絕對值相減', abs(abs(p) - abs(q)), '兩個坐標一正一負，兩點在 0 的兩側。距離是兩段合起來，不是相減。', 1) : E('abs_sum', '兩個絕對值相加', abs(p) + abs(q), '兩個坐標的正負相同，兩點在 0 的同一側。距離要用大的減小的。', 1),
    E('one_end', '只看一個點', abs(m2), '這是 B 點到坐標軸的距離。題目問的是 A、B 兩點之間的距離。', 1),
    c ? E('shared', '用到相同的那個坐標', abs(c), '這是兩點相同的那個坐標。長度要看不同的那個坐標。', 0) : null]) }
})
// Walking along a street grid between two places. Each map has its own places, scale and range of coordinates.
const TRIPS = [
  { intro: '市區的街道只有東西向和南北向。地圖以車站為原點', A: '小安的家', B: '書店', s: 100, u: '公尺', r: 5 },
  { intro: '校園的走道只有東西向和南北向。地圖以校門為原點', A: '教室', B: '福利社', s: 10, u: '公尺', r: 7 },
  { intro: '遊戲裡的角色只能沿著東西向和南北向的格線移動。地圖以村莊為原點', A: '角色', B: '寶箱', s: 5, u: '公尺', r: 9 }]
T('s2.d3.b', 2, 3, true, rng => {
  const t = rng.pick(TRIPS), a = rng.pick(nz(-t.r, t.r)), c = rng.pick(nz(-t.r, t.r).filter(v => v !== a)), b = rng.pick(nz(-t.r, t.r)), d = rng.pick(nz(-t.r, t.r).filter(v => v !== b))
  const dx = abs(c - a), dy = abs(d - b), all = dx + dy, naive = abs(abs(c) - abs(a)) + abs(abs(d) - abs(b))
  return { params: { A: t.A, a, b, c, d }, ...item(`${t.intro}，東方是 x 軸的正向，北方是 y 軸的正向，1 單位代表 ${t.s} ${t.u}。${t.A}在 ${PT(a, b)}，${t.B}在 ${PT(c, d)}。從${t.A}沿著東西向和南北向走到${t.B}，不走回頭路，一共要走幾${t.u}？寫整數。`, [
    S('算東西向相差幾單位', `x 坐標是 ${V(a)} 和 ${V(c)}。大的減小的：${V(Math.max(a, c))} − ${N(Math.min(a, c))} = ${dx}。`, I(dx), '用比較大的 x 坐標，減比較小的 x 坐標。', '兩個地點的 x 坐標相差多少？'),
    S('算南北向相差幾單位', `y 坐標是 ${V(b)} 和 ${V(d)}。大的減小的：${V(Math.max(b, d))} − ${N(Math.min(b, d))} = ${dy}。`, I(dy), '用比較大的 y 坐標，減比較小的 y 坐標。', '兩個地點的 y 坐標相差多少？'),
    S('兩個方向合起來', `${dx} + ${dy} = ${all}，一共 ${all} 單位。`, I(all), '東西向和南北向都要走。', '一共要走地圖上的幾單位？'),
    S('換成實際的距離', `${all} × ${t.s} = ${all * t.s}。`, I(all * t.s, t.u), `1 單位代表 ${t.s} ${t.u}。`)],
  R(2, '為什麼要把東西向和南北向的單位數相加？', ['兩個方向的路都要走完', '相加以後的數比較大', '兩個方向的單位數一樣多'], '路只有東西向和南北向。要到另一個地點，東西向相差的要走完，南北向相差的也要走完，所以相加。'),
  ['先算兩個地點的 x 坐標相差多少，再算 y 坐標相差多少。', '兩個相差的單位數加起來，最後換成實際的距離。'],
  // Two wrong ways can give the same number; that number then gets one message that fits both.
  (() => {
    const list = [['no_scale', '沒有換成實際的距離', all, '這是地圖上的單位數。還要換成實際的距離。', 3],
      ['one_way', '只算東西向', dx * t.s, '這只是東西向要走的距離。南北向也要走。', 2],
      ...(naive !== all ? [['naive', '一正一負時相減', naive * t.s, '兩個坐標一正一負時，相差的單位數是兩段合起來。例如 2 和 −3 相差 5。', 0]] : []),
      ['one_way_ns', '只算南北向', dy * t.s, '這只是南北向要走的距離。東西向也要走。', 2]]
    const seen = new Set()
    return list.filter(e => !seen.has(e[2]) && seen.add(e[2])).map(e => list.filter(o => o[2] === e[2]).length > 1
      ? E('short', '路程算少了', e[2], '這個數比實際要走的路程小。檢查三件事：東西向和南北向是不是都算了；坐標一正一負時，相差的單位數是兩段合起來，例如 2 和 −3 相差 5；最後有沒有換成實際的距離。', 2)
      : E(...e))
  })()) }
})

B('s2.b1', 2, 1, false, item('P 點在原點的正下方，離原點 5 單位。P 點的坐標是哪一個？', [
  S('左右有沒有移動', '正下方表示左右沒有移動，所以 x 坐標是 0。', I(0), undefined, 'P 點的 x 坐標是多少？'),
  S('上下移動了多少', '向下 5 單位，y 坐標是 −5。', I(-5), undefined, `P 點的 y 坐標是多少？${NEG}`),
  S('寫成坐標', 'x 坐標寫前面，y 坐標寫後面：(0, −5)。', C(['(0, −5)', '(−5, 0)', '(0, 5)', '(5, −5)'], 0))],
R(0, '「正下方」告訴我們什麼？', ['P 點和原點的 x 坐標相同', 'P 點和原點的 y 坐標相同', 'P 點在第三象限或第四象限'], '正下方表示只有上下移動，左右沒有移動。原點的 x 坐標是 0，所以 P 點的 x 坐標也是 0，P 點在 y 軸上。'),
['正下方：左右沒有移動。', '向下移動，y 坐標是負數。'],
[E('swapped', 'x、y 的順序寫反', 1, '上下的移動要寫在 y 坐標，也就是後面那個數。', 2),
  E('sign', '沒有寫負號', 2, '向下移動，y 坐標是負數。', 1),
  E('x_moved', 'x 坐標也改了', 3, '正下方表示左右沒有移動，x 坐標還是和原點一樣。', 0)]))
const h2 = ['(−5, 1)', '(2, 6)', '(−1, −4)', '(3, −2)']
B('s2.b2', 2, 2, false, item('把四個點照「到 y 軸的距離」由近到遠排列。', [
  S('決定要看哪一個坐標', '到 y 軸的距離是左右方向的距離，看 x 坐標的絕對值。', C(['x 坐標的絕對值', 'y 坐標的絕對值', 'x 坐標，負數比較近'], 0), undefined, '到 y 軸的距離，看什麼？'),
  S('算出每個點的距離', '四個點到 y 軸的距離分別是 5、2、1、3 單位。', I(5), undefined, '(−5, 1) 到 y 軸的距離是幾單位？'),
  S('由近到遠排', '(−1, −4)、(2, 6)、(3, −2)、(−5, 1)。', O(h2, [2, 1, 3, 0]))],
R(1, '(−5, 1) 的 x 坐標最小，為什麼它離 y 軸最遠？', ['距離看絕對值', '負數的點比正數的點遠', '它的 y 坐標是最小的'], '距離不分左右，看的是絕對值。−5 的絕對值是 5，是四個點裡最大的。'),
['到 y 軸的距離，是沿著左右方向量的。', '取每個點 x 坐標的絕對值，再比大小。'],
[E('by_x', '照 x 坐標的大小排', [0, 2, 1, 3], '這是照 x 坐標由小到大排的。距離要看絕對值，負號不代表比較近。', 1),
  E('by_y', '看成 y 坐標', [0, 3, 2, 1], '這是照 y 坐標的絕對值排的。到 y 軸的距離要看 x 坐標。', 0),
  E('far_first', '由遠到近排', [0, 3, 1, 2], '這是由遠到近。題目要由近到遠。', 2)]))
B('s2.b3', 2, 2, true, item('海上的地圖以港口為原點，東方是 x 軸的正向，北方是 y 軸的正向，1 單位代表 2 公里。漁船從港口出發，先往東開 6 公里，再往南開 2 公里。漁船現在的坐標是哪一個？', [
  S('把東西向的距離換成單位數', '6 ÷ 2 = 3，是 3 單位。', I(3), undefined, '往東 6 公里，是地圖上的幾單位？'),
  S('把南北向的距離換成單位數', '2 ÷ 2 = 1，是 1 單位。', I(1), undefined, '往南 2 公里，是地圖上的幾單位？'),
  S('決定正負，寫成坐標', '東方是正向，x 坐標是 3。南方是負向，y 坐標是 −1。坐標是 (3, −1)。', C(['(3, −1)', '(−1, 3)', '(6, −2)', '(3, 1)'], 0))],
R(2, '往南開，為什麼 y 坐標是負數？', ['南方和 y 軸的正向相反', '往南開的距離比往東開的距離短', '船在海上，位置比港口低一些'], '題目約定北方是 y 軸的正向。南方和北方相反，是負向，所以往南開的 y 坐標是負數。'),
['先把兩段距離各自除以 2，換成單位數。', '東西向是 x 坐標，南北向是 y 坐標。南方是負向。'],
[E('swapped', 'x、y 的順序寫反', 1, '往東開的那一段是 x 坐標，要寫在前面。', 2),
  E('no_scale', '沒有換成單位數', 2, '這是實際的公里數。1 單位代表 2 公里，要先換成單位數。', 0),
  E('sign', '沒有寫負號', 3, '南方是 y 軸的負向。', 2)]))
B('s2.b4', 2, 3, false, item('長方形 ABCD 的每一邊都和坐標軸平行。其中三個頂點是 A(−2, 1)、B(4, 1)、C(4, 5)。這個長方形的周長是幾單位？寫整數。', [
  S('算 AB 的長度', 'A、B 的 y 坐標相同，看 x 坐標：4 − (−2) = 6。', I(6), undefined, '線段 AB 的長度是幾單位？'),
  S('算 BC 的長度', 'B、C 的 x 坐標相同，看 y 坐標：5 − 1 = 4。', I(4), undefined, '線段 BC 的長度是幾單位？'),
  S('算周長', '長方形的周長是長加寬的 2 倍：(6 + 4) × 2 = 20。', I(20))],
R(0, '算 AB 的長度時，為什麼是 4 − (−2)，不是 4 − 2？', ['A 點的 x 坐標是 −2，在 0 的左邊', '減法遇到負數要多減一次', '長方形的邊長要比坐標大'], 'A 點的 x 坐標是 −2，B 點的 x 坐標是 4。兩點在 0 的兩側，距離是 4 − (−2) = 4 + 2 = 6。'),
['先用 A、B 算一邊的長度，再用 B、C 算另一邊的長度。', '同一條水平線上的兩點，距離是 x 坐標大的減小的。'],
[E('half', '只加一次長和寬', 10, '這只是一條長加一條寬。長方形有兩條長、兩條寬。', 2),
  E('area', '算成面積', 24, '這是長乘以寬，是面積。周長是四條邊加起來。', 2),
  E('sign_lost', 'AB 的長度漏掉負號', 12, 'A 點的 x 坐標是負數。A、B 兩點在 0 的兩側，AB 的長度要重新算。', 0)]))

// ---------- mix sets ----------
X(1, rng => {
  const a = rng.pick(nz(-3, 3)), b = rng.pick(nz(-3, 3).filter(v => abs(v) !== abs(a))), q = quad(a, b), q3 = quad(b, a)
  const o1 = [PT(a, b), PT(b, a), PT(-a, b), PT(a, -b)]
  const read = item('第 1 步。科學展覽會場的地圖用直角坐標表示，原點 O 是服務台，每一格是 1 單位。圖上的甲點是機器人攤位。機器人攤位的坐標是哪一個？', [
    S('讀 x 坐標', `甲點在服務台的${a > 0 ? '右' : '左'}邊，對到 x 軸的 ${V(a)}。`, I(a), 'x 軸是橫的那一條。原點左邊是負數。', `甲點的 x 坐標是多少？${NEG}`),
    S('讀 y 坐標，寫成坐標', `甲點在服務台的${b > 0 ? '上' : '下'}方，對到 y 軸的 ${V(b)}。坐標是 ${o1[0]}。`, C(o1, 0))],
  R(1, '服務台的坐標是什麼？', ['(0, 0)', '(1, 1)', '(0, 1)'], '服務台是原點。原點在 x 軸上也在 y 軸上，兩個坐標都是 0。'),
  ['先讀左右方向的 x 坐標，再讀上下方向的 y 坐標。', 'x 坐標寫前面。左邊和下方是負數。'],
  [E('swapped', 'x、y 的順序寫反', 1, '這個選項把兩個數的順序對調了。', 1), E('x_sign', 'x 坐標的正負寫反', 2, '再看一次甲點在服務台的左邊還是右邊。', 0), E('y_sign', 'y 坐標的正負寫反', 3, '再看一次甲點在服務台的上方還是下方。', 1)],
  fig([[a, b, '甲']], '會場地圖。原點 O 是服務台，另外有一個點甲。兩條軸上都標了數字，每一格是 1 單位。', 4))
  const qwhy = (j, x, y, who) => SIGNS[j][0] !== Math.sign(x) && SIGNS[j][1] !== Math.sign(y) ? `${QS[j]}的點，兩個坐標的正負都和${who}不同。` : SIGNS[j][0] !== Math.sign(x) ? `${QS[j]}的點，x 坐標是${pn(SIGNS[j][0])}數。${who}的 x 坐標不是。` : `${QS[j]}的點，y 坐標是${pn(SIGNS[j][1])}數。${who}的 y 坐標不是。`
  const where = item(`第 2 步。機器人攤位的坐標是 ${PT(a, b)}。它在哪一個象限？`, [
    S('看兩個坐標的正負', `x 坐標是${pn(a)}數，y 坐標是${pn(b)}數。`, C(SG, q - 1), '正數寫成正，負數寫成負。', '兩個坐標各是正數還是負數？'),
    S('對照象限', `${a > 0 ? '右' : '左'}${b > 0 ? '上' : '下'}那一塊是${QS[q - 1]}。`, C(QS, q - 1))],
  R(1, '第一象限在平面的哪一塊？', ['右上', '左上', '右下'], '第一象限的點，x 坐標和 y 坐標都是正數，在原點的右上方。其他象限照逆時針方向排。'),
  ['x 坐標的正負決定左右，y 坐標的正負決定上下。', '象限的編號從右上開始，照逆時針方向數。'],
  [0, 1, 2, 3].filter(j => j !== q - 1).map(j => E('quad_' + j, '象限判斷錯', j, qwhy(j, a, b, '機器人攤位'), 0)))
  const swap = item(`第 3 步。機器人攤位在 ${PT(a, b)}。把這個坐標的 x 坐標和 y 坐標對調，就是火箭攤位的坐標。火箭攤位在哪一個象限？`, [
    S('寫出火箭攤位的坐標', `對調以後是 ${PT(b, a)}。`, C([PT(b, a), PT(-a, -b), PT(-b, -a)], 0), '對調是把兩個數換位置，不改正負號。', '火箭攤位的坐標是哪一個？'),
    S('看正負，對照象限', `x 坐標是${pn(b)}數，y 坐標是${pn(a)}數，在${QS[q3 - 1]}。`, C(QS, q3 - 1))],
  R(0, '坐標對調以後，為什麼可能換到另一個象限？', ['兩個數的正負跟著換了位置', '對調以後兩個數都變號', '對調以後離原點比較遠'], '對調以後，原來的 x 坐標變成 y 坐標。兩個數一正一負時，正負的位置換了，象限也跟著換。'),
  ['先把兩個數換位置，寫出新的坐標。', '再看新的 x 坐標和 y 坐標各是正數還是負數。'],
  [0, 1, 2, 3].filter(j => j !== q3 - 1).map(j => E('quad_' + j, '象限判斷錯', j, qwhy(j, b, a, '火箭攤位'), 1)))
  const sa = Math.sign(a), sb = Math.sign(b), o4 = [PT(sa * (abs(a) + 1), sb * (abs(b) + 2)), PT(-sa * (abs(a) + 1), sb * (abs(b) + 2)), PT(sa * (abs(a) + 1), -sb * (abs(b) + 2)), PT(sa * (abs(a) + 1), 0)]
  const rest = item(`第 4 步。機器人攤位在 ${PT(a, b)}，它所在的象限已經在第 2 步找到。主辦單位要在同一個象限裡加一個休息區。下面哪一個坐標可以當休息區？`, [
    S('寫出這個象限的條件', `和 ${PT(a, b)} 同一個象限的點，x 坐標是${pn(a)}數，y 坐標是${pn(b)}數。`, C(SG, q - 1), '同一個象限的點，兩個坐標的正負都相同。', '休息區的兩個坐標，各要是正數還是負數？'),
    S('選出符合的坐標', `${o4[0]} 的 x 坐標是${pn(a)}數，y 坐標是${pn(b)}數，符合條件。`, C(o4, 0))],
  R(1, 'y 坐標是 0 的那個選項，為什麼不行？', ['它在 x 軸上', '它和服務台的距離太近', '它的 x 坐標太大'], 'y 坐標是 0 的點在 x 軸上。坐標軸上的點不屬於任何象限。'),
  ['同一個象限的點，x 坐標的正負相同，y 坐標的正負也相同。', '有一個坐標是 0 的點在坐標軸上，不在象限裡。'],
  [E('x_sign', 'x 坐標的正負不同', 1, '這個點的 x 坐標，正負和機器人攤位不同。它在另一個象限。', 0), E('y_sign', 'y 坐標的正負不同', 2, '這個點的 y 坐標，正負和機器人攤位不同。它在另一個象限。', 0), E('on_axis', '選到坐標軸上的點', 3, '這個點的 y 坐標是 0，它在 x 軸上，不屬於任何象限。', 1)])
  return { params: { a, b }, context: '學校辦科學展覽。會場的地圖用直角坐標表示，原點是服務台。同學要用坐標和象限，說出每一個攤位的位置。', items: [[1, read], [1, where], [1, swap], [1, rest]] }
})
X(2, rng => {
  const a = rng.pick(nz(-3, 3)), b = rng.pick(nz(-3, 3).filter(v => abs(v) !== abs(a))), q2 = quad(-a, b)
  const ycoord = item(`第 1 步。天文社把今晚看到的星星畫在坐標平面上，原點 O 是北極星，每一格是 1 單位。圖上的 A 點是一顆亮星。A 星的 y 坐標是多少？${NEG}`, [
    S('分清楚兩條軸', 'y 坐標要對到 y 軸。y 軸是直的那一條，也叫縱軸。', C(['直的那一條', '橫的那一條', '兩條都要看'], 0), undefined, 'y 坐標要對到哪一條軸？'),
    S('從 A 點對到 y 軸', `A 點在原點的${b > 0 ? '上' : '下'}方，對到 y 軸的 ${V(b)}。`, I(b), 'y 軸上，原點下方的數是負數。')],
  R(0, 'y 軸的另一個名字是什麼？', ['縱軸', '橫軸', '數對'], 'x 軸是橫的，也叫橫軸。y 軸是直的，也叫縱軸。'),
  ['y 坐標要對到直的那一條軸。', '看 A 點在原點的上方還是下方。'],
  [EN('x_coord', '寫成 x 坐標', a, '這是 A 星的 x 坐標。y 坐標要對到直的那一條軸。', 0), EN('sign', '正負寫反', -b, '再看一次 A 點在原點的上方還是下方。', 1)],
  fig([[a, b, 'A']], '星圖。原點 O 是北極星，另外有一個點 A。兩條軸上都標了數字，每一格是 1 單位。', 4))
  const o2 = [PT(-a, b), PT(a, -b), PT(-a, -b), PT(b, a)]
  const mirror = item(`第 2 步。A 星的坐標是 ${PT(a, b)}。B 星和 A 星的 y 坐標相同，B 星的 x 坐標是 A 星 x 坐標的相反數。B 星的坐標是哪一個？`, [
    S('算 B 星的 x 坐標', `${V(a)} 的相反數是 ${V(-a)}。`, I(-a), '相反數是把正負號換過來，數字不變。', `B 星的 x 坐標是多少？${NEG}`),
    S('y 坐標照抄，寫成坐標', `y 坐標和 A 星相同，是 ${V(b)}。B 星的坐標是 ${o2[0]}。`, C(o2, 0))],
  R(1, 'A 星和 B 星的位置有什麼關係？', ['一樣高，在 y 軸的兩側', '一樣高，在 y 軸的同一側', '在 x 軸的兩側，離 y 軸一樣遠'], 'y 坐標相同表示一樣高。x 坐標互為相反數，表示一個在 y 軸左邊、一個在右邊，而且離 y 軸一樣遠。'),
  ['只有 x 坐標要改。相反數是把正負號換過來。', 'y 坐標照抄。x 坐標寫前面。'],
  [E('wrong_coord', '改到 y 坐標', 1, '題目說 y 坐標相同。要改的是 x 坐標。', 0), E('both', '兩個坐標都改了', 2, '只有 x 坐標要換成相反數，y 坐標不變。', 1), E('swapped', '兩個數對調', 3, '相反數是換正負號，不是把兩個數對調。', 0)])
  const bq = item(`第 3 步。B 星的坐標是 ${PT(-a, b)}。B 星在哪一個象限？`, [
    S('看兩個坐標的正負', `x 坐標是${pn(-a)}數，y 坐標是${pn(b)}數。`, C(SG, q2 - 1), '正數寫成正，負數寫成負。', '兩個坐標各是正數還是負數？'),
    S('對照象限', `${-a > 0 ? '右' : '左'}${b > 0 ? '上' : '下'}那一塊是${QS[q2 - 1]}。`, C(QS, q2 - 1))],
  R(1, '第二象限的下一個是第三象限。它在第二象限的哪一邊？', ['下方', '右邊', '上方'], '象限照逆時針方向排：右上、左上、左下、右下。第二象限在左上，第三象限在它的下方。'),
  ['x 坐標的正負決定左右，y 坐標的正負決定上下。', '象限的編號從右上開始，照逆時針方向數。'],
  [0, 1, 2, 3].filter(j => j !== q2 - 1).map(j => E('quad_' + j, '象限判斷錯', j, SIGNS[j][0] !== Math.sign(-a) && SIGNS[j][1] !== Math.sign(b) ? `${QS[j]}的點，兩個坐標的正負都和 B 星不同。` : SIGNS[j][0] !== Math.sign(-a) ? `${QS[j]}的點，x 坐標是${pn(SIGNS[j][0])}數。B 星的 x 坐標不是。` : `${QS[j]}的點，y 坐標是${pn(SIGNS[j][1])}數。B 星的 y 坐標不是。`, 0)))
  const o4 = [PT(0, b), PT(b, 0), PT(0, a), PT(a, 0)]
  const mid = item(`第 4 步。A 星在 ${PT(a, b)}，B 星在 ${PT(-a, b)}。C 星在 y 軸上，而且和 A、B 兩顆星的 y 坐標相同。C 星的坐標是哪一個？`, [
    S('y 軸上的點有什麼條件', 'y 軸上的點，x 坐標是 0。', C(['x 坐標是 0', 'y 坐標是 0', '兩個坐標相同'], 0), '想一想：y 軸上的點，左右有沒有離開原點。', 'C 星在 y 軸上，表示哪一個坐標是 0？'),
    S('寫成坐標', `x 坐標是 0，y 坐標和 A、B 相同，是 ${V(b)}。C 星的坐標是 ${o4[0]}。`, C(o4, 0))],
  R(0, 'C 星在 A 星和 B 星的什麼位置？', ['正中間', 'A 星的正上方', '比較靠近 A 星'], 'A、B 兩顆星一樣高，離 y 軸一樣遠。C 星在 y 軸上、也一樣高，所以剛好在兩顆星的正中間。'),
  ['y 軸上的點，x 坐標是 0。', 'y 坐標和 A、B 兩顆星相同。x 坐標寫前面。'],
  [E('on_x_axis', '寫成 x 軸上的點', 1, '這個點的 y 坐標是 0，它在 x 軸上。C 星在 y 軸上。', 0), E('used_x', 'y 坐標用成 A 星的 x 坐標', 2, 'C 星的 y 坐標要和 A 星的 y 坐標相同。這個選項用到 A 星的 x 坐標。', 1), E('both_wrong', '軸和坐標都用錯', 3, '這個點在 x 軸上。C 星在 y 軸上，x 坐標是 0。', 0)])
  return { params: { a, b }, context: '天文社觀星時，把星星的位置畫在坐標平面上，原點是北極星。社員要用坐標記下三顆星的位置，下次才找得到。', items: [[1, ycoord], [1, mirror], [1, bq], [1, mid]] }
})
X(3, rng => {
  // Second station (c, d) first, so both of its coordinates are non-zero and differ in size; the first station follows.
  const c = rng.pick(nz(-4, 4)), d = rng.pick(nz(-4, 4).filter(v => abs(v) !== abs(c)))
  const dx = rng.pick(nz(-4, 4).filter(v => c - v !== 0 && abs(c - v) <= 5)), dy = rng.pick(nz(-4, 4).filter(v => d - v !== 0 && abs(d - v) <= 5)), a = c - dx, b = d - dy
  const NAMES = ['東北方', '西北方', '西南方', '東南方'], q = quad(a, b), ew = dx > 0 ? '東' : '西', ns = dy > 0 ? '北' : '南'
  const side = item(`第 1 步。森林公園的地圖以管理站為原點，東方是 x 軸的正向，北方是 y 軸的正向。定向活動的第一站在 ${PT(a, b)}。第一站在管理站的哪一個方向？`, [
    S('看兩個坐標的正負', `x 坐標是${pn(a)}數，在管理站的${a > 0 ? '東' : '西'}邊。y 坐標是${pn(b)}數，在管理站的${b > 0 ? '北' : '南'}邊。`, C(SG, q - 1), '正數寫成正，負數寫成負。', '第一站的兩個坐標各是正數還是負數？'),
    S('合成一個方位', `${a > 0 ? '東' : '西'}邊加上${b > 0 ? '北' : '南'}邊，是${NAMES[q - 1]}。`, C(NAMES, q - 1))],
  R(1, '地圖上的西南方，是坐標平面的哪一個象限？', ['第三象限', '第二象限', '第四象限'], '西方是 x 軸的負向，南方是 y 軸的負向。兩個坐標都是負數的點在第三象限。'),
  ['x 坐標的正負決定東邊或西邊。', 'y 坐標的正負決定北邊或南邊。兩個合起來就是方位。'],
  [0, 1, 2, 3].filter(j => j !== q - 1).map(j => E('dir_' + j, '方位判斷錯', j, SIGNS[j][0] !== Math.sign(a) && SIGNS[j][1] !== Math.sign(b) ? '這個方位的東西向和南北向，都和第一站相反。' : SIGNS[j][0] !== Math.sign(a) ? '東西向看反了。x 坐標是正數在東邊，是負數在西邊。' : '南北向看反了。y 坐標是正數在北邊，是負數在南邊。', 0)))
  const o2 = [PT(c, d), PT(a - dx, b - dy), PT(a - dx, b + dy), PT(a + dx, b - dy)]
  const walk = item(`第 2 步。地圖上 1 單位代表 100 公尺，東方是 x 軸的正向，北方是 y 軸的正向。第一站在 ${PT(a, b)}。從第一站先往${ew}走 ${abs(dx) * 100} 公尺，再往${ns}走 ${abs(dy) * 100} 公尺，就到第二站。第二站的坐標是哪一個？`, [
    S('把兩段距離換成單位數', `${abs(dx) * 100} ÷ 100 = ${abs(dx)}，${abs(dy) * 100} ÷ 100 = ${abs(dy)}。往${ew} ${abs(dx)} 單位，往${ns} ${abs(dy)} 單位。`, I(abs(dx)), '1 單位代表 100 公尺。用除法。', `往${ew}走的那一段，是地圖上的幾單位？`),
    S('算 x 坐標', `往${ew}，x 坐標${dx > 0 ? '加' : '減'} ${abs(dx)}：${V(a)} ${dx > 0 ? '+' : '−'} ${abs(dx)} = ${V(c)}。`, I(c), '往東 x 坐標變大，往西 x 坐標變小。', `第二站的 x 坐標是多少？${NEG}`),
    S('算 y 坐標，寫成坐標', `往${ns}，y 坐標${dy > 0 ? '加' : '減'} ${abs(dy)}：${V(b)} ${dy > 0 ? '+' : '−'} ${abs(dy)} = ${V(d)}。第二站的坐標是 ${o2[0]}。`, C(o2, 0))],
  R(1, '往西走的時候，x 坐標為什麼變小？', ['西方是 x 軸的負向', '往西走的路比較短', '西方的 y 坐標是負數'], '東方是 x 軸的正向，往東走 x 坐標變大。西方和東方相反，往西走 x 坐標變小。'),
  ['先把公尺換成地圖上的單位數。', '往東、往北用加的。往西、往南用減的。'],
  [E('both_reversed', '兩個方向都算反', 1, '兩個坐標的加減都反了。往東、往北是加，往西、往南是減。', 1), E('x_reversed', '東西向算反', 2, '東西向的加減反了。往東是加，往西是減。', 1), E('y_reversed', '南北向算反', 3, '南北向的加減反了。往北是加，往南是減。', 2)])
  const creek = item(`第 3 步。第二站的坐標是 ${PT(c, d)}，地圖上 1 單位代表 100 公尺。公園裡有一條筆直的小溪，位置剛好在 x 軸上。第二站到小溪的距離是幾公尺？寫整數。`, [
    S('決定要看哪一個坐標', '到 x 軸的距離是南北方向的距離，要看 y 坐標。', C(['x 坐標', 'y 坐標', '兩個坐標相加'], 1), '小溪在 x 軸上。想一想要往哪個方向走才會走到 x 軸。', '到 x 軸的距離，要看哪一個坐標？'),
    S('取絕對值', `y 坐標是 ${V(d)}，絕對值是 ${abs(d)}，距離是 ${abs(d)} 單位。`, I(abs(d)), '距離不分方向，取絕對值。', '第二站到小溪是地圖上的幾單位？'),
    S('換成實際的距離', `${abs(d)} × 100 = ${abs(d) * 100}。`, I(abs(d) * 100, '公尺'), '1 單位代表 100 公尺。')],
  R(0, '小溪在 x 軸上，為什麼不看 x 坐標？', ['x 坐標是沿著小溪方向的位置', 'x 坐標比 y 坐標小', 'x 坐標要留到算下一步的時候才用'], 'x 坐標記錄東西方向的位置，是沿著小溪的方向。離小溪多遠是南北方向的事，要看 y 坐標。'),
  ['到 x 軸的距離，是沿著南北方向量的。', '取 y 坐標的絕對值，再換成公尺。'],
  [E('other_coord', '看成 x 坐標', abs(c) * 100, '這是第二站到 y 軸的距離。小溪在 x 軸上。', 0), E('no_scale', '沒有換成公尺', abs(d), '這是地圖上的單位數。還要換成公尺。', 2), E('sum', '兩個坐標都用上', (abs(c) + abs(d)) * 100, '到小溪的距離只看一個坐標。', 0)])
  const back = item(`第 4 步。第二站的坐標是 ${PT(c, d)}，地圖上 1 單位代表 100 公尺。活動結束後，要從第二站沿著東西向和南北向的步道走回管理站（原點），不走回頭路。一共要走幾公尺？寫整數。`, [
    S('算東西向要走幾單位', `x 坐標是 ${V(c)}，離 y 軸 ${abs(c)} 單位。`, I(abs(c)), '回到原點，東西向要走的單位數是 x 坐標的絕對值。', '東西向要走地圖上的幾單位？'),
    S('算南北向要走幾單位', `y 坐標是 ${V(d)}，離 x 軸 ${abs(d)} 單位。`, I(abs(d)), '回到原點，南北向要走的單位數是 y 坐標的絕對值。', '南北向要走地圖上的幾單位？'),
    S('合起來，換成公尺', `${abs(c)} + ${abs(d)} = ${abs(c) + abs(d)} 單位。${abs(c) + abs(d)} × 100 = ${(abs(c) + abs(d)) * 100}。`, I((abs(c) + abs(d)) * 100, '公尺'), '兩個方向都要走。1 單位代表 100 公尺。')],
  R(2, '先走東西向和先走南北向，哪一種走法的總路程比較短？', ['兩種走法一樣長', '先走長的那一段比較近', '先走東西向的那一段比較近'], '不管先走哪一段，東西向和南北向要走的單位數都一樣，所以總路程相同。'),
  ['回到原點，東西向和南北向各要走坐標的絕對值那麼多單位。', '兩段加起來，再換成公尺。'],
  [E('no_scale', '沒有換成公尺', abs(c) + abs(d), '這是地圖上的單位數。還要換成公尺。', 2), ...(abs(c + d) === abs(c) ? [E('short', '路程算少了', abs(c) * 100, '這個距離比實際要走的短。東西向和南北向都要走，而且走的路不分方向：要用兩個坐標的絕對值相加。', 2)]
      : [E('signed_sum', '直接把坐標相加', abs(c + d) * 100, '走的路不分方向。要用兩個坐標的絕對值相加。', 2), E('one_way', '只算東西向', abs(c) * 100, '這只是東西向要走的距離。南北向也要走。', 2)])])
  return { params: { a, b, dx, dy }, context: '童軍團在森林公園辦定向活動。地圖以管理站為原點，東方是 x 軸的正向，北方是 y 軸的正向，1 單位代表 100 公尺。隊員要靠坐標、方位和距離找到每一站。', items: [[1, side], [2, walk], [2, creek], [2, back]] }
})
export const unit = U
