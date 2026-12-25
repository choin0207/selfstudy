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
init('mathc7', 7, '質數與標準分解式', '用篩法找出 100 以內的質數，把數寫成標準分解式，再用它判斷因數和倍數。', ['100 以內的質數與篩法', '標準分解式與因數、倍數'], ['N-7-1', 'N-7-2'], [
  { up: '要自己決定檢查的順序，或在遊戲情境裡找出全部的組合。', down: '先做四個數裡挑一個質數的題目。' },
  { up: '題目不給標準分解式，或要反過來找還缺哪些質因數。', down: '先做把連乘的式子改寫成次方的題目。' }])

K('質數、合數和 1', ['因數只有 1 和自己的數叫質數，例如 53。', '除了 1 和自己還有別的因數，叫合數，例如 51 = 3 × 17。', '1 只有一個因數，不是質數，也不是合數。', '這個單元要找出 100 以內全部的質數。'],
  ['57 是質數還是合數？', '5 + 7 = 12，是 3 的倍數。57 = 3 × 19，所以是合數。',
    '合數', ['質數', '個位是 7 的數不都是質數。57 的數字和是 12，可以被 3 整除。'], ['不是質數也不是合數', '只有 1 才是這樣。57 有四個因數。']])
K('篩法：把合數篩掉', ['把 1 到 100 寫成一張表，先劃掉 1。', '圈起 2，劃掉 2 的其他倍數。再圈 3，劃掉 3 的其他倍數。', '對 5 和 7 也這樣做。', '沒被劃掉的數都是質數，一共 25 個。這個方法叫篩法。'],
  ['用篩法時，輪到 7。哪一個數是這時候才第一次被劃掉的？', '14、21、35 分別是 2、3、5 的倍數，早就劃掉了。7 × 7 = 49 是第一個新劃掉的數。',
    '49', ['14', '14 是 2 的倍數，輪到 2 時已經劃掉了。'], ['21', '21 是 3 的倍數，輪到 3 時已經劃掉了。'], ['35', '35 是 5 的倍數，輪到 5 時已經劃掉了。']],
  { steps: ['輪到 5 時，10、15、20 已經被 2 或 3 劃掉了。', '第一個新劃掉的數是 5 × 5 = 25。', '輪到 7 時，第一個新劃掉的數是 7 × 7 = 49。'] })
K('為什麼做到 7 就夠', ['合數可以寫成兩個比 1 大的數相乘。比較小的那個數，自己乘自己不會超過原來的數。', '7 的下一個質數是 11，而 11 × 11 = 121，超過 100。', '所以 100 以內的數，用 2、3、5、7 都除不盡，就是質數。'],
  ['91 用 2、3、5 都除不盡。91 是質數嗎？', '還要試 7。91 ÷ 7 = 13，所以 91 = 7 × 13，是合數。',
    '不是，91 = 7 × 13', ['是，因為 2、3、5 都除不盡', '還有 7 沒有試。91 ÷ 7 = 13，沒有餘數。'], ['是，因為 91 是奇數', '奇數不都是質數，例如 9 = 3 × 3。'], ['不是，91 = 9 × 11', '9 × 11 = 99，不是 91。']],
  { steps: ['檢查 97：個位是 7，不是 2 或 5 的倍數。', '9 + 7 = 16，不是 3 的倍數。97 ÷ 7 = 13 餘 6。', '2、3、5、7 都除不盡，所以 97 是質數。'] })
K('標準分解式', ['相同的數連乘，可以寫成次方：2 × 2 × 2 = 2³，讀作 2 的 3 次方。右上角的 3 叫指數。', '把質因數分解裡相同的質因數寫成次方，再由小到大排，就是標準分解式。', '例如 360 = 2³ × 3² × 5。'],
  ['84 = 2 × 2 × 3 × 7。84 的標準分解式是哪一個？', '2 有兩個，寫成 2²。3 和 7 各一個。由小到大排：2² × 3 × 7。',
    '2² × 3 × 7', ['2 × 3 × 7', '2 有兩個，要寫成 2²。這個式子乘起來是 42。'], ['4 × 3 × 7', '4 不是質數，要寫成 2²。'], ['7 × 3 × 2²', '質因數要由小到大排。']],
  { steps: ['用短除法：360 = 2 × 2 × 2 × 3 × 3 × 5。', '2 有 3 個，寫成 2³。3 有 2 個，寫成 3²。5 只有 1 個，寫 5。', '由小到大排：360 = 2³ × 3² × 5。'] })
K('用標準分解式看因數和倍數', ['72 = 2³ × 3²。72 的因數只用到 2 和 3，而且 2 最多 3 個，3 最多 2 個。', '所以 2² × 3 是 72 的因數，2⁴ 不是。', '最大公因數：共同的質因數取較小的指數。最小公倍數：每個質因數取較大的指數。'],
  ['2² × 5 是不是 2³ × 3 × 5 的因數？', '2 的指數 2 沒有超過 3，5 的指數 1 沒有超過 1。少用質因數 3 沒有關係。所以是因數。',
    '是，2 和 5 的指數都沒有超過', ['不是，因為它沒有質因數 3', '因數不必用到每一個質因數。少了 3 沒有關係。'], ['不是，因為 2 的指數不一樣', '因數的指數只要不超過就可以，不必相同。'], ['是，因為它比較小', '比較小的數不都是因數。要比每個質因數的指數。']],
  { steps: ['12 = 2² × 3，18 = 2 × 3²。', '最大公因數：2 取 1 次，3 取 1 次，是 2 × 3 = 6。', '最小公倍數：2 取 2 次，3 取 2 次，是 2² × 3² = 36。'] })

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => i + lo)
const PR = range(2, 100).filter(n => range(2, n - 1).every(d => n % d))
const isP = n => PR.includes(n)
const spf = n => PR.find(p => n % p === 0)
const dsum = n => [...String(n)].reduce((s, c) => s + +c, 0)
const prod = a => a.reduce((x, y) => x * y, 1)
const mul = a => a.join(' × ')
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
// Power text with a superscript exponent; exponent 1 is not written.
const pw = (b, e) => e === 1 ? String(b) : b + [...String(e)].map(c => SUP[c]).join('')
// Standard form text of [prime, exponent] pairs; pairs with exponent 0 are left out.
const std = pairs => pairs.filter(([, e]) => e > 0).map(([p, e]) => pw(p, e)).join(' × ')
const valueOf = pairs => pairs.reduce((v, [p, e]) => v * p ** e, 1)
const factorize = n => PR.map(p => { let e = 0; while (n % p === 0) { n /= p; e++ } return [p, e] }).filter(([, e]) => e)
const flat = pairs => pairs.flatMap(([p, e]) => Array(e).fill(p))
const expOf = (n, p) => { let e = 0; while (n % p === 0) { n /= p; e++ } return e }
const sf = n => std(factorize(n))
const NAMES = ['小安', '小美', '小明']
// Composites below 100 that hide a factor 7, and composites whose digit sum shows a factor 3.
const T7 = [49, 77, 91], T3 = [27, 33, 39, 51, 57, 63, 69, 81, 87, 93, 99]

T('s1.d1', 1, 1, false, rng => {
  const p = rng.pick(PR.filter(v => v > 20)), t7 = rng.pick(T7), a = rng.pick(T3), b = rng.pick(T3.filter(v => v !== a)), o = [p, t7, a, b].map(String)
  return { params: { p, t7, a, b }, ...item('下面四個數裡，哪一個是質數？', [
    S(`檢查 ${t7}`, `${t7} ÷ 7 = ${t7 / 7}，沒有餘數。${t7} 是合數。`, I(t7 / 7), '用七去除這個數。', `${t7} ÷ 7 是多少？`),
    S('用數字和檢查其他的數，選出質數', `${a} 的數字和是 ${dsum(a)}，${b} 的數字和是 ${dsum(b)}，都是 3 的倍數。只有 ${p} 用 2、3、5、7 都除不盡，是質數。`, C(o, 0))],
  R(1, '100 以內的數，為什麼只試 2、3、5、7 就可以下結論？', ['11 × 11 已經超過 100', '比 7 大的質數都不能再整除其他的數', '100 以內的質數就只有這四個而已'], '100 以內的合數，一定有一個質因數不超過 7。因為下一個質數是 11，而 11 × 11 = 121，超過 100。'),
  ['每個數都用二、三、五、七去試。', '三的倍數看數字和。數字和不是三的倍數時，還要用七去除。'],
  [E('seven', '沒有用七去試', 1, '這個數可以被七整除，是合數。', 0),
    E('digit_sum', '沒有算數字和', 2, '這個數的數字和是三的倍數，是合數。', 1),
    E('digit_sum', '沒有算數字和', 3, '這個數的數字和是三的倍數，是合數。', 1)]) }
})
// Numbers a sieve crosses out for the first time when it reaches p: multiples of p from p × p on with no smaller prime factor.
const fresh = (p, N) => range(p, Math.floor(N / p)).map(k => k * p).filter(v => spf(v) === p)
T('s1.d2.a', 1, 2, false, rng => {
  const p = rng.pick([5, 7]), N = 5 * rng.int(10, 20), L = fresh(p, N), all = Math.floor(N / p) - 1
  const done = p === 5 ? '已經圈了 2 和 3，也劃掉了它們的其他倍數。' : '已經圈了 2、3、5，也劃掉了它們的其他倍數。'
  return { params: { p, N }, ...item(`用篩法找 1 到 ${N} 的質數。${done}現在圈起 ${p}，要劃掉 ${p} 的其他倍數。這一輪才第一次被劃掉的數有幾個？早就劃掉的不算。寫整數。`, [
    S('找出第一個新劃掉的數', `比 ${p} × ${p} 小的 ${p} 的倍數，都有更小的質因數，早就劃掉了。第一個新劃掉的是 ${p} × ${p} = ${p * p}。`, I(p * p), '這個數不能有更小的質因數。想想這個質數自己乘自己。', '這一輪第一個新劃掉的數是多少？'),
    S('列出全部新劃掉的數，數一數', `新劃掉的數是 ${L.join('、')}，一共 ${L.length} 個。`, I(L.length, '個'), '從上一步的數往後找這個質數的倍數，去掉有更小質因數的。')],
  R(0, `${p} × 2 和 ${p} × 3 為什麼不算新劃掉的數？`, ['輪到 2 和 3 時就劃掉了', `因為它們比 ${p} × ${p} 小，不在這張表上`, `因為它們不是 ${p} 的倍數`], `${p} × 2 是 2 的倍數，${p} × 3 是 3 的倍數。輪到 2 和 3 的時候，它們已經被劃掉了。`),
  ['一個數如果有更小的質因數，前面幾輪就劃掉了。', '新劃掉的數，最小的質因數就是現在圈起來的這個質數。', '從這個質數自己乘自己開始，往後一個一個檢查它的倍數。'],
  [E('all_multiples', '全部的倍數都算', all, '這是表上全部的其他倍數。有些有更小的質因數，早就劃掉了。', 1),
    E('with_itself', '把圈起來的數也算進去', L.length + 1, '圈起來的那個質數不劃掉，不要算進去。', 1),
    E('first', '寫成第一個新劃掉的數', p * p, '這是第一個新劃掉的數。題目問的是一共有幾個。', 1)]) }
})
// Number ranges for the "prime numbers get a sticker" stories: at least two primes inside.
const ODD_ENDS = [1, 3, 7, 9]
const SPANS = range(21, 86).flatMap(lo => range(11, 14).map(w => [lo, lo + w])).filter(([lo, hi]) => hi <= 100 && range(lo, hi).filter(isP).length >= 2)
const sieveRange = (lo, hi) => {
  const cand = range(lo, hi).filter(v => ODD_ENDS.includes(v % 10)), m3 = cand.filter(v => v % 3 === 0), m7 = cand.filter(v => v % 7 === 0 && v % 3)
  return { cand, m3, m7, pr: cand.filter(v => v % 3 && v % 7) }
}
const PLACES = [
  (lo, hi) => `學校走廊的置物櫃，號碼從 ${lo} 號到 ${hi} 號。號碼是質數的櫃子要貼上星星貼紙。`,
  (lo, hi) => `圖書館自習室的座位，號碼從 ${lo} 號到 ${hi} 號。號碼是質數的座位要放一盞小檯燈。`,
  (lo, hi) => `社團抽獎的號碼牌，號碼從 ${lo} 號到 ${hi} 號。號碼是質數的人可以多抽一次。`]
const listOr = a => a.length ? a.join('、') : '沒有'
T('s1.d2.b', 1, 2, true, rng => {
  const i = rng.int(0, 2), [lo, hi] = rng.pick(SPANS), { cand, m3, m7, pr } = sieveRange(lo, hi), n = pr.length
  const missed = m3.length === m7.length ? [E('missed', '還有合數沒刪掉', n + m3.length, '還有三的倍數或七的倍數沒有刪掉。再檢查一次。', 1)]
    : [E('missed_three', '沒刪掉三的倍數', n + m3.length, '有號碼的數字和是三的倍數，還沒刪掉。', 1), E('missed_seven', '沒刪掉七的倍數', n + m7.length, '有號碼可以被七整除，還沒刪掉。', 1)]
  return { params: { i, lo, hi }, ...item(PLACES[i](lo, hi) + '這樣的號碼有幾個？寫整數。', [
    S('先留下個位是 1、3、7、9 的號碼', `個位是 0、2、4、6、8 的是 2 的倍數，個位是 5 的是 5 的倍數，先刪掉。留下 ${cand.join('、')}，一共 ${cand.length} 個。`, I(cand.length), '個位是偶數或五的號碼先刪掉，數剩下的。', '個位是 1、3、7、9 的號碼有幾個？'),
    S('刪掉 3 的倍數和 7 的倍數，數剩下的', `3 的倍數：${listOr(m3)}。7 的倍數：${listOr(m7)}。剩下 ${pr.join('、')}，一共 ${n} 個。`, I(n, '個'), '用數字和找三的倍數，再用七去除剩下的數。')],
  R(0, '為什麼可以先刪掉個位是 0、2、4、5、6、8 的號碼？', ['這些兩位數是 2 或 5 的倍數', '因為質數的個位只能是 1 或 7 這兩種', '因為這些號碼的數字和全部都是 3 的倍數'], '個位是偶數的數是 2 的倍數，個位是 0 或 5 的數是 5 的倍數。它們都比 5 大，所以都是合數。'),
  ['先看個位，刪掉二的倍數和五的倍數。', '留下來的號碼，再用數字和檢查三的倍數。', '最後用七去除還沒刪掉的號碼。'],
  [E('ones_only', '只看了個位', cand.length, '這是只刪掉二和五的倍數以後的個數。還要檢查三和七的倍數。', 1), ...missed.filter(e => e.match !== n)]) }
})
T('s1.d2.c', 1, 2, false, rng => {
  const big = PR.filter(v => v > 40), p1 = rng.pick(big), p2 = rng.pick(big.filter(v => v !== p1)), t7 = rng.pick(T7), a = rng.pick(T3), b = rng.pick(T3.filter(v => v !== a))
  const o = [p1, p2, t7, a, b].map(String)
  return { params: { p1, p2, t7, a, b }, ...item('下面哪些數是質數？選出全部。', [
    S(`用 7 去除 ${t7}`, `${t7} ÷ 7 = ${t7 / 7}，沒有餘數。${t7} 是合數。`, I(t7 / 7), '用七去除這個數。', `${t7} ÷ 7 是多少？`),
    S(`算出 ${a} 的數字和`, `${a} 的數字和是 ${dsum(a)}，是 3 的倍數。${a} 是合數。`, I(dsum(a)), '把十位和個位的數字加起來。', `${a} 的十位數字加個位數字是多少？`),
    S('每個數都用 2、3、5、7 檢查，選出質數', `${b} 的數字和是 ${dsum(b)}，也是 3 的倍數。${p1} 和 ${p2} 用 2、3、5、7 都除不盡，是質數。`, M(o, [0, 1]))],
  R(2, '一個兩位數用 2、3、5 都除不盡。可以說它是質數了嗎？', ['不行，還要試 7', '可以，因為 2、3、5 以外沒有別的質數', '可以，因為它是奇數，數字和也不是 3 的倍數'], '49、77、91 用 2、3、5 都除不盡，但它們是 7 的倍數。100 以內的數要試到 7。'),
  ['每個數都要用二、三、五、七去試。', '數字和是三的倍數的數，是合數。', '剩下的數再用七去除。'],
  [E('seven_a', '沒有用七去試', [0, 2], '有一個數可以被七整除。另外，還有一個質數沒有選到。', 0),
    E('seven_b', '沒有用七去試', [1, 2], '有一個數可以被七整除。另外，還有一個質數沒有選到。', 0),
    E('three_a', '沒有算數字和', [0, 3], '有一個數的數字和是三的倍數。另外，還有一個質數沒有選到。', 1),
    E('three_b', '沒有算數字和', [1, 4], '有一個數的數字和是三的倍數。另外，還有一個質數沒有選到。', 2)]) }
})
// Two-digit numbers with one digit left open: fixed tens digit (ones digit open) or fixed ones digit (tens digit open).
const BOXES = [...range(1, 9).map(t => ({ tens: true, d: t, nums: ODD_ENDS.map(v => 10 * t + v) })), ...ODD_ENDS.map(v => ({ tens: false, d: v, nums: range(1, 9).map(t => 10 * t + v) }))]
T('s1.d3.a', 1, 3, false, rng => {
  const k = rng.int(0, BOXES.length - 1), max = rng.int(0, 1) === 1, { tens, d, nums } = BOXES[k], comps = nums.filter(v => !isP(v)), ps = nums.filter(isP)
  const top = ps.at(-1), stem = tens ? `兩位數 ${d}□ 是質數，□ 是個位數字。` : `兩位數 □${d} 是質數，□ 是十位數字，可以填 1 到 9。`
  const first = tens ? S('刪掉個位是偶數或 5 的數', `個位填 0、2、4、6、8 是 2 的倍數，填 5 是 5 的倍數，都是合數。還要檢查 ${nums.join('、')}。`, I(4), '個位是偶數或五的兩位數都是合數，先刪掉。', '刪掉以後，還要檢查的數有幾個？')
    : S('列出要檢查的數', `十位填 1 到 9，要檢查 ${nums.join('、')}。`, I(9), '十位可以填一到九，每填一個數字就是一個要檢查的數。', '一共有幾個數要檢查？')
  const second = S('找出 3 的倍數和 7 的倍數', comps.length ? comps.map(c => `${c} = ${spf(c)} × ${c / spf(c)}`).join('，') + '，是合數。' : '這幾個數用 3 和 7 都除不盡，沒有合數。', I(comps.length), '用數字和找三的倍數，再用七去除其他的數。', '要檢查的數裡，合數有幾個？')
  const last = max ? S('寫出最大的質數', `質數有 ${ps.join('、')}。最大的是 ${top}。`, I(top), '把留下來的質數由小到大排，看最後一個。')
    : S('數一數質數有幾個', `質數有 ${ps.join('、')}，一共 ${ps.length} 個。`, I(ps.length, '個'), '要檢查的個數減掉合數的個數。')
  const errors = max ? [E('composite', '寫成合數', nums.at(-1) > top ? nums.at(-1) : null, '這個數是合數。檢查它能不能被三或七整除。', 1),
    E('smallest', '寫成最小的', ps[0], '這是符合的數裡最小的。題目問的是最大的。', 2),
    E('digit', '只寫填進去的數字', tens ? top % 10 : Math.floor(top / 10), '題目問的是整個兩位數，不是填進去的數字。', 2)]
    : [E('unchecked', '沒有刪掉合數', nums.length, '這是要檢查的個數。裡面還有三或七的倍數。', 1),
      E('composites', '寫成合數的個數', comps.length, '這是合數的個數。題目問的是可以填的數字有幾個。', 2),
      E('with_five', '把個位五也算進去', tens ? ps.length + 1 : null, '多算了一個。再檢查有沒有三、五或七的倍數。', 0)]
  return { params: { k, max }, ...item(stem + (max ? '符合的兩位數裡，最大的是多少？' : '□ 可以填的數字有幾個？寫整數。'), [first, second, last],
    R(1, '兩位數用 2、3、5、7 都除不盡，為什麼就一定是質數？', ['兩位數的合數，一定有不超過 7 的質因數', '因為兩位數的質數都比 7 大', '因為質數只有 2、3、5、7 這四個'], '合數可以寫成兩個比 1 大的數相乘，小的那個自己乘自己不超過原數。11 × 11 = 121 已經是三位數，所以兩位數的合數一定有 2、3、5、7 其中一個質因數。'),
    ['先刪掉一看就知道是合數的：二的倍數和五的倍數。', '剩下的數，用數字和檢查三的倍數。', '最後用七去除。都除不盡的才是質數。'],
    errors.filter(e => e.match != null)) }
})
T('s1.d3.b', 1, 3, true, rng => {
  const n = 2 * rng.int(10, 35), h = n / 2, low = PR.filter(p => p <= h), pairs = low.filter(p => isP(n - p)).map(p => [p, n - p]), k = pairs.length, p0 = pairs[0][0]
  return { params: { n }, ...item(`遊戲裡，一扇門上寫著 ${n}。要用兩把鑰匙才能開門：鑰匙上的號碼都是質數，兩個號碼加起來要剛好是 ${n}。兩把鑰匙的號碼可以相同。同樣的兩個號碼只算一種，不管先拿哪一把。一共有幾種拿法？寫整數。`, [
    S('算出門上的數的一半', `${n} ÷ 2 = ${h}。兩個號碼裡，比較小的那個不會超過 ${h}。`, I(h), '兩個號碼相加等於門上的數，小的那個不會超過一半。', `${n} 的一半是多少？`),
    S('找出可以用的最小號碼', `從最小的質數開始試。${p0} 是質數，${n} − ${p0} = ${n - p0} 也是質數。`, I(p0), '從最小的質數開始，看門上的數減掉它以後是不是質數。', '兩個號碼裡比較小的那個，最小可以是多少？'),
    S('把不超過一半的質數都試一次，數一數', `可以的有 ${pairs.map(([a, b]) => a + ' + ' + b).join('、')}，一共 ${k} 種。`, I(k, '種'), '不超過一半的質數一個一個試，看另一個號碼是不是質數。')],
  R(0, '為什麼只要試不超過一半的質數？', ['再往後只會和前面重複', '因為比一半大的數都是合數', '因為兩把鑰匙的號碼不能一樣'], '兩個號碼相加是固定的。一個比一半大，另一個就比一半小。比一半小的號碼前面都試過了，再試只會重複。'),
  ['兩個號碼都要是質數。', '從小的質數開始，一個一個試：門上的數減掉它，是不是質數？', '試到一半就可以停，再往後只是對調。'],
  [E('ordered', '對調的也算一種', pairs.at(-1)[0] === h ? 2 * k - 1 : 2 * k, '同樣的兩個號碼只算一種，不管先拿哪一把。', 2),
    E('half_primes', '沒有檢查另一個號碼', low.length, '這是不超過一半的質數個數。還要檢查另一個號碼是不是質數。', 2),
    E('with_one', '把一當成質數', isP(n - 1) ? k + 1 : null, '一不是質數，不能當鑰匙的號碼。', 1)].filter(e => e.match != null)) }
})

const m1 = ['97', '91', '93', '99']
B('s1.b1', 1, 1, false, item('100 以內最大的質數是哪一個？', [
  S('檢查 91', '91 ÷ 7 = 13，所以 91 是合數。', I(13), undefined, '91 ÷ 7 是多少？'),
  S('檢查其他的數，選出質數', '93 的數字和是 12，99 的數字和是 18，都是 3 的倍數。97 用 2、3、5、7 都除不盡，是質數。', C(m1, 0))],
R(1, '99 比 97 大，為什麼答案不是 99？', ['99 是 3 的倍數', '99 的十位和個位數字相同', '99 比 97 大，超過範圍了'], '99 = 3 × 33，是合數。題目問的是質數裡最大的。'),
['從大的數開始檢查。', '每個數都用二、三、五、七去試。'],
[E('seven', '沒有用七去試', 1, '這個數可以被七整除，是合數。', 0),
  E('digit_sum', '沒有算數字和', 2, '這個數的數字和是三的倍數，是合數。', 1),
  E('largest', '只選最大的數', 3, '這個數的數字和是三的倍數，是合數。', 1)]))
const m2 = ['圈起 3，劃掉 3 的其他倍數', '劃掉 1', '圈起 5 和 7，各自劃掉它們的其他倍數', '圈起 2，劃掉 2 的其他倍數']
B('s1.b2', 1, 2, false, item('用篩法找 1 到 100 的質數。把四個步驟排成正確的順序。', [
  S('決定第一步', '1 不是質數，也不是合數，先劃掉。', I(1), undefined, '最先劃掉的是哪一個數？'),
  S('排出全部順序', '先劃掉 1。再由小到大，一次圈一個還沒劃掉的數，劃掉它的其他倍數：2、3，然後是 5 和 7。', O(m2, [1, 3, 0, 2]))],
R(1, '圈完 3 以後，為什麼不圈 4？', ['4 是 2 的倍數，已經劃掉了', '4 是偶數，篩法只圈奇數', '4 比 3 大，要先跳過一個數'], '篩法每次圈的是「還沒被劃掉的最小的數」。4 在輪到 2 的時候已經劃掉了，所以下一個圈的是 5。'),
['一不是質數，最先處理。', '每次圈的是還沒被劃掉的數裡最小的。'],
[E('two_first', '沒有先劃掉一', [3, 1, 0, 2], '一不是質數。要先把它劃掉，再從二開始圈。', 0),
  E('big_first', '先圈大的質數', [1, 2, 3, 0], '每次要圈還沒被劃掉的數裡最小的，所以從小的質數開始。', 1)]))
const m3 = ['91', '71', '35', '13']
B('s1.b3', 1, 2, true, item('小美說：「個位是 1、3、7、9 的兩位數都是質數。」哪一個數可以說明她說錯了？', [
  S('檢查 91', '91 ÷ 7 = 13，所以 91 = 7 × 13，是合數。', I(13), undefined, '91 ÷ 7 是多少？'),
  S('選出個位符合、卻不是質數的數', '91 的個位是 1，卻是合數。它說明她的話不對。', C(m3, 0))],
R(1, '35 也是合數，為什麼不能用來說明她錯了？', ['35 的個位是 5，不在她說的範圍裡', '35 是 5 的倍數，5 的倍數不算合數', '35 比 91 小，要找比 91 大的數才可以'], '她說的是個位為 1、3、7、9 的數。要找一個「個位符合，但不是質數」的數。35 的個位是 5，和她的話沒有關係。'),
['要找一個個位符合她說的，卻是合數的數。', '個位符合的選項，用三和七去試。'],
[E('prime', '選到質數', 1, '這個數是質數，剛好符合她說的話。', 1),
  E('other_digit', '個位不符合', 2, '這個數是合數，但是個位不在她說的範圍裡。', 1),
  E('prime', '選到質數', 3, '這個數是質數，剛好符合她說的話。', 1)]))
const m4 = ['2 是最小的質數', '兩個質數相乘，積是合數', '比 2 大的質數都是奇數', '兩個質數相加，和都是偶數', '1 是最小的質數', '個位是 3 的數都是質數']
B('s1.b4', 1, 3, false, item('下面哪些說法是對的？選出全部。', [
  S('用 2 + 3 檢查「兩個質數相加」', '2 + 3 = 5，是奇數。所以「和都是偶數」不對。', I(5), undefined, '2 和 3 都是質數。2 + 3 是多少？'),
  S('用 33 檢查「個位是 3」', '33 ÷ 3 = 11，所以 33 是合數。「個位是 3 的數都是質數」不對。', I(11), undefined, '33 ÷ 3 是多少？'),
  S('一句一句檢查，選出對的', '1 不是質數，所以最小的質數是 2。比 2 大的偶數都有因數 2，所以其他質數都是奇數。兩個質數相乘，積除了 1 和自己，還有這兩個質數當因數，是合數。', M(m4, [0, 1, 2]))],
R(2, '兩個質數相乘，積為什麼是合數？', ['積還有這兩個質數當因數', '兩個質數相乘，積都是偶數', '因為積比原來的兩個數都大'], '例如 3 × 5 = 15，15 的因數有 1、3、5、15。除了 1 和自己，還有別的因數，所以是合數。'),
['要說一句話不對，找一個不符合的例子就可以。', '用最小的幾個質數去試每一句話。'],
[E('sum_even', '以為質數相加都是偶數', [0, 2, 3], '二也是質數。二加上一個奇數的質數，和是奇數。另外，還有一句對的沒有選到。', 0),
  E('one_prime', '把一當成質數', [1, 2, 4], '一只有一個因數，不是質數。另外，還有一句對的沒有選到。', 2),
  E('ends_three', '以為個位是三就是質數', [0, 1, 5], '個位是三的數裡有三的倍數。另外，還有一句對的沒有選到。', 1)]))

// Division steps of a short division of N by the primes P in ascending order; the last quotient is P's last prime.
const quotients = (N, P) => P.slice(0, -1).map((p, i) => N / prod(P.slice(0, i + 1)))
const divSteps = (N, P) => quotients(N, P).map((q, i) => S(`${i ? '再' : '先'}除以 ${P[i]}`, `${i ? quotients(N, P)[i - 1] : N} ÷ ${P[i]} = ${q}。`, I(q), '用除數去除上一個數。除數要是能整除的質數。', `${i ? quotients(N, P)[i - 1] : N} ÷ ${P[i]} 是多少？`))
const PAIRS = [[2, 3], [2, 5], [2, 7], [3, 5], [3, 7], [5, 7]]
T('s2.d1', 2, 1, false, rng => {
  const [p, q] = rng.pick(PAIRS), a = rng.int(2, 4), b = rng.pick([2, 3, 4].filter(v => v !== a)), long = mul([...Array(a).fill(p), ...Array(b).fill(q)])
  const o = [std([[p, a], [q, b]]), std([[p, b], [q, a]]), `${p * a} × ${q * b}`, `${p} × ${q}`]
  // The reason uses a power whose value differs from base × exponent (2² = 2 × 2 would make a wrong option true).
  const [rb, re] = p === 2 && a === 2 ? [q, b] : [p, a]
  return { params: { p, q, a, b }, ...item(`${long} 寫成標準分解式是哪一個？`, [
    S(`數一數 ${p} 有幾個`, `${p} 有 ${a} 個相乘，寫成 ${pw(p, a)}。`, I(a), '一個一個數，不要漏掉。', `式子裡一共有幾個 ${p} 相乘？`),
    S(`數一數 ${q} 有幾個，選出標準分解式`, `${q} 有 ${b} 個相乘，寫成 ${pw(q, b)}。所以是 ${o[0]}。`, C(o, 0))],
  R(p === 2 && a === 2 ? 1 : 0, `${pw(rb, re)} 右上角的 ${re} 表示什麼？`, [`有 ${re} 個 ${rb} 相乘`, `${rb} 和 ${re} 相乘`, `有 ${re} 個 ${rb} 相加`], `右上角的數叫指數，表示底下的數連乘了幾個。${pw(rb, re)} 是 ${re} 個 ${rb} 相乘，不是 ${rb} × ${re}。`),
  ['相同的質因數有幾個，指數就寫幾。', '每個質因數都分開數一次。'],
  [E('swapped', '指數寫反了', 1, '兩個質因數的個數寫反了。各自再數一次。', 1),
    E('times', '把次方當成乘法', 2, '次方是相同的數連乘，不是底數乘以個數。', 0),
    E('dropped', '沒有寫指數', 3, '相同的質因數不只一個，要用指數寫出個數。', 0)]) }
})
// Numbers with 4 or 5 prime factors from 2, 3, 5, 7, at least two different primes, one of them repeated, at most 1000.
const FORMS = range(0, 4).flatMap(a => range(0, 3).flatMap(b => range(0, 2).flatMap(c => range(0, 1).map(d => [[2, a], [3, b], [5, c], [7, d]].filter(([, e]) => e)))))
  .filter(f => { const n = f.reduce((s, [, e]) => s + e, 0); return f.length >= 2 && n >= 4 && n <= 5 && f.some(([, e]) => e >= 2) && valueOf(f) <= 1000 })
T('s2.d2.a', 2, 2, false, rng => {
  const f = rng.pick(FORMS), N = valueOf(f), P = flat(f), k = f.findIndex(([, e]) => e >= 2)
  const less = f.map(([p, e], i) => [p, i === k ? e - 1 : e])
  const mixed = f[0][1] !== f[1][1] ? f.map(([p, e], i) => [p, i === 0 ? f[1][1] : i === 1 ? f[0][1] : e]) : f.map(([p, e], i) => [p, i === f.length - 1 ? e + 1 : e])
  const o = [std(f), std(less), f.map(([p, e], i) => i === k ? String(p ** e) : pw(p, e)).join(' × '), std(mixed)]
  return { params: { N }, ...item(`${N} 的標準分解式是哪一個？`, [
    ...divSteps(N, P),
    S('把相同的質因數寫成次方', `${N} = ${mul(P)} = ${o[0]}。`, C(o, 0))],
  R(P.length - 1, '標準分解式裡，為什麼每個數都要是質數？', ['合數還能再分解，式子就不只一種', '因為合數比質數大，放進式子裡數字會太長', '因為合數不能寫成次方'], '質數不能再分解。全部寫成質數，再由小到大排，每個數就只有一種寫法，方便比較因數和倍數。'),
  ['先用短除法，除到商是質數。', '除數和最後的商都是質因數。相同的有幾個，指數就寫幾。'],
  [E('one_short', '少算一個質因數', 1, '這個式子乘起來比原來的數小。有一個質因數少算了一次。', P.length - 1),
    E('composite', '有一個數不是質數', 2, '式子裡有一個數不是質數，要寫成質數的次方。', P.length - 1),
    E('mixed', '指數寫到別的質因數上', 3, '指數寫到別的質因數上了。每個質因數各有幾個，再數一次。', P.length - 1)]) }
})
T('s2.d2.b', 2, 2, false, rng => {
  const a = rng.int(2, 4), b = rng.int(1, 3), f = [[2, a], [3, b], [5, 1]], N = valueOf(f)
  const i1 = rng.int(1, a), j1 = rng.int(1, b), i2 = rng.int(0, a), jg = rng.int(0, b), ig = rng.int(1, a)
  const o = [std([[2, i1], [3, j1]]), std([[2, i2], [5, 1]]), std([[2, a + 1], [3, jg]]), std([[2, ig], [7, 1]]), std([[3, b + 1], [5, 1]])]
  return { params: { a, b, i1, j1, i2, jg, ig }, ...item(`${N} = ${std(f)}。下面哪些數是 ${N} 的因數？不用乘開，比指數就可以。選出全部。`, [
    S(`看 ${o[2]}：比 2 的指數`, `${o[2]} 裡 2 的指數是 ${a + 1}，比 ${N} 的 ${a} 大。它不是因數。`, I(a + 1), '看這個數的式子裡，二的右上角寫多少。', `${o[2]} 裡，2 的指數是多少？`),
    S('每個選項都比指數，選出因數', `${o[0]} 和 ${o[1]} 的每個指數都沒有超過，是因數。${o[4]} 的 3 太多，${o[3]} 有 ${N} 沒有的質因數 7，都不是因數。`, M(o, [0, 1]))],
  R(1, `${o[1]} 沒有用到質因數 3，為什麼還是 ${N} 的因數？`, ['因數不必用到每一個質因數', '因為它有質因數 5，有 5 的數都是因數', '因為它比較小，小的數都是因數'], `因數只要求：用到的質因數，${N} 都有，而且指數不超過。沒用到的質因數，可以想成取 0 個。`),
  ['因數用到的質因數，原來的數都要有。', '每個質因數的指數，都不能比原來的數大。'],
  [E('too_many_twos_a', '二的指數超過', [0, 2], '有一個數的二太多了。另外，還有一個因數沒有選到。', 0),
    E('too_many_twos_b', '二的指數超過', [1, 2], '有一個數的二太多了。另外，還有一個因數沒有選到。', 0),
    E('other_prime', '有別的質因數', [0, 3], '有一個數的質因數七，原來的數沒有。另外，還有一個因數沒有選到。', 1),
    E('too_many_threes', '三的指數超過', [0, 4], '有一個數的三太多了。另外，還有一個因數沒有選到。', 1)]) }
})
// 2-3-5 smooth numbers in a range, and pairs of them for greatest common factor stories.
const smooth = (lo, hi) => range(lo, hi).filter(v => factorize(v).every(([p]) => p <= 5))
const bigOmega = n => factorize(n).reduce((s, [, e]) => s + e, 0)
const gcfPairs = (lo, hi) => smooth(lo, hi).flatMap((A, i, all) => all.slice(i + 1).map(B => [A, B])).filter(([A, B]) => bigOmega(gcd(A, B)) >= 2 && gcd(A, B) < A)
// Each story has its own size range: ribbons 60-200 cm, wall 120-360 cm, fruit 48-180 pieces.
const SHARE = [
  { pairs: gcfPairs(60, 200), unit: '公分', text: (A, B) => `有兩條緞帶，長 ${A} 公分和 ${B} 公分。要把它們剪成一樣長的小段，每段的長度是整數公分，兩條都不能有剩。每段最長是幾公分？` },
  { pairs: gcfPairs(120, 360).filter(([A, B]) => gcd(A, B) <= 60), unit: '公分', text: (A, B) => `一面長方形的牆，寬 ${B} 公分、高 ${A} 公分。要用一樣大的正方形磁磚貼滿，磁磚不能切。磁磚的邊長是整數公分，最大是幾公分？` },
  { pairs: gcfPairs(48, 180), unit: '袋', text: (A, B) => `有 ${A} 顆橘子和 ${B} 顆蘋果，要全部分裝成袋。每一袋的橘子一樣多，蘋果也一樣多。最多可以裝成幾袋？` }]
const minStep = (A, B, p, first) => {
  const x = expOf(A, p), y = expOf(B, p)
  return S(`比 ${p} 的指數，取較小的`, `${A} 有 ${x} 個 ${p}，${B} 有 ${y} 個 ${p}。取較小的 ${Math.min(x, y)}。`, I(Math.min(x, y)), '兩個數的式子裡，這個質因數各有幾個？取比較少的。沒有就是零個。', `最大公因數裡，${p} 的指數是多少？沒有就寫 0。`)
}
T('s2.d2.c', 2, 2, true, rng => {
  const i = rng.int(0, 2), { pairs, unit, text } = SHARE[i], [A, B] = rng.pick(pairs), g = gcd(A, B), l = lcm(A, B), rad = prod(factorize(g).map(([p]) => p)), two = 2 ** expOf(g, 2)
  return { params: { i, A, B }, ...item(`${text(A, B)}已知 ${A} = ${sf(A)}，${B} = ${sf(B)}。寫整數，不用寫單位。`, [
    minStep(A, B, 2), minStep(A, B, 3), minStep(A, B, 5),
    S('把取到的質因數乘起來', `最大公因數是 ${sf(g)} = ${g}。`, I(g, unit), '照前三步的指數，把二、三、五的次方乘起來。指數是零的不用乘。')],
  R(0, '求最大公因數時，指數為什麼取較小的？', ['公因數要同時整除兩個數', '這樣算起來比較快', '因為題目問的是最大'], '公因數的每個質因數，個數不能超過兩個數裡的任何一個，所以最多只能取較小的指數。全部都取到最多，就是最大公因數。'),
  ['兩個量都要剛好分完，所以要找公因數。', '題目要最大的，所以找最大公因數。', '每個質因數取兩個數裡比較小的指數。'],
  [E('larger_exponents', '指數取了較大的', l, '這是取較大指數的結果，是公倍數。公因數要取較小的指數。', 0),
    E('once_each', '共同的質因數只乘一次', rad, '共同的質因數要照較小的指數乘，不是每個只乘一次。', 3),
    E('twos_only', '只算了一個質因數', two > 1 ? two : null, '只算了二。別的共同質因數也要乘進去。', 3)].filter(e => e.match != null)) }
})
// "At least times what": N = 2^a 3^b, M = 2^c 3^d (5), with a common factor and something missing.
const need = (N, M, p) => Math.max(0, expOf(M, p) - expOf(N, p))
const LACK = range(6, 150).filter(v => factorize(v).every(([p]) => p <= 3)).flatMap(N => smooth(12, 400).filter(M => expOf(M, 5) <= 1 && M !== N).map(M => [N, M]))
  .filter(([N, M]) => gcd(N, M) > 1 && M % N && N % M && (need(N, M, 2) + need(N, M, 3) + need(N, M, 5)) >= 2)
T('s2.d3.a', 2, 3, false, rng => {
  const [N, M] = rng.pick(LACK), n2 = need(N, M, 2), n3 = need(N, M, 3), n5 = need(N, M, 5), kf = [[2, n2], [3, n3], [5, n5]], k = valueOf(kf), rad = prod(kf.filter(([, e]) => e).map(([p]) => p))
  const lackStep = (p, n) => S(`比 ${p} 的指數`, `乙數有 ${expOf(M, p)} 個 ${p}，甲數有 ${expOf(N, p)} 個 ${p}。${n ? `還缺 ${n} 個。` : '不缺。'}`, I(n), '乙數的指數比甲數大多少，就缺多少個。沒有比較大就是不缺。', `甲數還缺幾個 ${p}？不缺就寫 0。`)
  return { params: { N, M }, ...item(`甲數是 ${N} = ${sf(N)}，乙數是 ${M} = ${sf(M)}。甲數最少要乘以哪一個正整數，積才會是乙數的倍數？寫整數。`, [
    lackStep(2, n2), lackStep(3, n3),
    S('把缺的質因數乘起來', `${n5 ? '乙數還有 1 個 5，甲數沒有，也要補。' : ''}要乘以 ${std(kf)}${std(kf) === String(k) ? '' : ' = ' + k}。`, I(k), '缺幾個就乘幾個。乙數有、甲數沒有的質因數也要補上。')],
  R(2, '甲數已經有的質因數，為什麼不用再乘？', ['倍數只要求每個指數都不比乙數小', '因為乘太多次，積就不是倍數了', '因為甲數比乙數小'], '一個數是乙數的倍數，表示乙數的每個質因數它都有，而且個數不比乙數少。已經夠的不用補，只補缺的，乘的數才會最小。'),
  ['把兩個數的標準分解式上下對齊，一個質因數一個質因數比。', '乙數的指數比甲數大的地方，就是甲數缺的。', '把缺的質因數照缺的個數乘起來。'],
  [E('whole', '直接乘以乙數', M, '乘以乙數當然會是倍數，但不是最少的。甲數已經有的質因數不用再乘。', 2),
    E('lcm', '寫成最小公倍數', lcm(N, M), '這是乘完以後的積。題目問的是要乘以多少。', 2),
    E('once_each', '缺的質因數只乘一次', rad, '缺的質因數要照缺的個數乘，不是每個只乘一次。', 2)]) }
})
// Least common multiple stories; each has its own list of periods.
const lcmPairs = (list, cap) => list.flatMap((A, i) => list.slice(i + 1).map(B => [A, B])).filter(([A, B]) => gcd(A, B) > 1 && B % A && lcm(A, B) <= cap)
const MEET = [
  { pairs: lcmPairs([6, 8, 9, 10, 12, 15, 16, 18, 20, 24, 25, 30, 36, 40, 45], 180), unit: '分鐘', text: (A, B) => `公車總站有兩條路線。甲線每 ${A} 分鐘發一班車，乙線每 ${B} 分鐘發一班車。兩條路線剛剛同時發車。最少再過幾分鐘，兩條路線又會同時發車？` },
  { pairs: lcmPairs([4, 6, 8, 9, 10, 12, 15, 16, 18, 20, 24, 25, 27, 30], 240), unit: '秒', text: (A, B) => `舞臺上有兩盞燈。紅燈每 ${A} 秒閃一次，藍燈每 ${B} 秒閃一次。兩盞燈剛剛同時閃了一次。最少再過幾秒，兩盞燈又會同時閃？` },
  { pairs: lcmPairs([60, 64, 72, 75, 80, 81, 90, 96, 100, 108, 120], 900), unit: '秒', text: (A, B) => `小安跑操場一圈要 ${A} 秒，小明跑一圈要 ${B} 秒，兩人的速度都不變。他們同時從起點出發，往同一個方向跑。最少幾秒後，兩人會同時回到起點？` }]
const maxStep = (A, B, p, lead) => {
  const x = expOf(A, p), y = expOf(B, p)
  return S(`比 ${p} 的指數，取較大的`, `${lead}${p} 的指數是 ${x} 和 ${y}，取較大的 ${Math.max(x, y)}。`, I(Math.max(x, y)), '兩個數的式子裡，這個質因數各有幾個？取比較多的。都沒有就是零個。', `最小公倍數裡，${p} 的指數是多少？沒有就寫 0。`)
}
T('s2.d3.b', 2, 3, true, rng => {
  const i = rng.int(0, 2), { pairs, unit, text } = MEET[i], [A, B] = rng.pick(pairs), g = gcd(A, B), l = lcm(A, B)
  return { params: { i, A, B }, ...item(`${text(A, B)}先把兩個數寫成標準分解式再算。寫整數，不用寫單位。`, [
    maxStep(A, B, 2, `${A} = ${sf(A)}，${B} = ${sf(B)}。`), maxStep(A, B, 3, ''), maxStep(A, B, 5, ''),
    S('把取到的質因數乘起來', `最小公倍數是 ${sf(l)} = ${l}。`, I(l, unit), '照前三步的指數，把二、三、五的次方乘起來。指數是零的不用乘。')],
  R(3, '為什麼要找的是兩個數的公倍數？', ['過的時間要同時是兩個週期的整數倍', '因為兩個週期相乘就是答案', '因為時間越久，兩邊就越容易同時發生'], '同一件事每隔固定的時間發生一次，所以它發生的時刻是週期的倍數。兩件事同時發生，那個時刻就是兩個週期的公倍數。最早的一次是最小公倍數。'),
  ['兩件事同時發生的時刻，是兩個週期的公倍數。', '題目要最早的一次，所以找最小公倍數。', '每個質因數取兩個數裡比較大的指數。'],
  [E('smaller_exponents', '指數取了較小的', g, '這是取較小指數的結果，是最大公因數。公倍數要取較大的指數。', 0),
    E('product', '兩個數直接相乘', A * B, '兩個數相乘是公倍數，但不是最小的。共同的質因數重複算了。', 3)]) }
})

const n1 = ['2 × 3² × 5', '2 × 5 × 9', '3² × 2 × 5', '2 × 3 × 3 × 5']
B('s2.b1', 2, 1, false, item('哪一個是 90 的標準分解式？', [
  S('用短除法分解 90', '90 ÷ 2 = 45，45 ÷ 3 = 15，15 ÷ 3 = 5。5 是質數，停下來。', I(5), undefined, '90 用短除法除到最後，商是多少？'),
  S('相同的質因數寫成次方，由小到大排', '90 = 2 × 3 × 3 × 5。3 有兩個，寫成 3²。所以 90 = 2 × 3² × 5。', C(n1, 0))],
R(1, '2 × 3 × 3 × 5 也等於 90，為什麼不是標準分解式？', ['相同的質因數要寫成次方', '因為式子裡的質因數一定要由大到小排列', '因為 5 不可以寫在式子的最後面'], '2 × 3 × 3 × 5 是質因數分解。標準分解式還要把相同的質因數寫成次方，並且由小到大排。'),
['每個數都要是質數。', '相同的質因數寫成次方，再由小到大排。'],
[E('composite', '有一個數不是質數', 1, '式子裡有一個數不是質數，要寫成質數的次方。', 1),
  E('order', '沒有由小到大排', 2, '質因數要由小到大排。', 1),
  E('no_power', '沒有寫成次方', 3, '相同的質因數要合起來寫成次方。', 1)]))
const n2 = ['2⁴ × 3 × 5²', '2³ × 3² × 5² × 7', '2³ × 3 × 5', '2² × 3² × 5²', '2³ × 5³']
B('s2.b2', 2, 2, false, item('甲數 = 2³ × 3 × 5²。下面哪些數是甲數的倍數？不用乘開，比指數就可以。選出全部。', [
  S('看 2³ × 3 × 5：比 5 的指數', '甲數有 2 個 5，這個數只有 1 個 5，比甲數少。它不是甲數的倍數。', I(1), undefined, '2³ × 3 × 5 裡，5 的指數是多少？'),
  S('每個選項都比指數，選出倍數', '倍數的每個指數都不能比甲數小。2⁴ × 3 × 5² 和 2³ × 3² × 5² × 7 符合。2² × 3² × 5² 的 2 不夠，2³ × 5³ 沒有 3。', M(n2, [0, 1]))],
R(1, '2³ × 3² × 5² × 7 多了質因數 7，為什麼還是甲數的倍數？', ['倍數可以多出別的質因數', '因為 7 是質數', '因為有 7 的數都是其他數的倍數'], '倍數 = 甲數 × 某個正整數。多乘的那個數可以帶來新的質因數。只要甲數有的質因數一個都沒少就可以。'),
['倍數要有甲數的每一個質因數。', '每個質因數的指數，都不能比甲數小。多的沒有關係。'],
[E('five_short', '五的指數不夠', [0, 2], '有一個數的五比甲數少。另外，還有一個倍數沒有選到。', 0),
  E('two_short', '二的指數不夠', [0, 3], '有一個數的二比甲數少。另外，還有一個倍數沒有選到。', 1),
  E('no_three', '少了質因數三', [0, 4], '有一個數沒有質因數三。另外，還有一個倍數沒有選到。', 1)]))
const n3 = ['指數取了較大的', '漏了質因數 3', '2² 算錯了', '沒有錯']
B('s2.b3', 2, 2, true, item('小明要把 12 片餅乾和 18 顆糖平分成最多袋。他寫：12 = 2² × 3，18 = 2 × 3²，最大公因數是 2² × 3² = 36，所以分成 36 袋。他錯在哪裡？', [
  S('取較小的指數', '2 的指數是 2 和 1，取 1。3 的指數是 1 和 2，取 1。最大公因數是 2 × 3 = 6。', I(6), undefined, '12 和 18 的最大公因數是多少？'),
  S('找出他的錯', '他每個質因數都取了較大的指數，算出來的 36 是最小公倍數。餅乾只有 12 片，不可能分成 36 袋。', C(n3, 0))],
R(1, '怎麼一眼看出 36 袋不合理？', ['袋數不會比餅乾的片數多', '36 不是質數，不能拿來當袋數', '36 是偶數，袋數一定要是奇數'], '每袋至少要有 1 片餅乾。餅乾只有 12 片，最多只能分成 12 袋。公因數不會比原來的數大。'),
['公因數不會比原來的數大。', '最大公因數取較小的指數，最小公倍數取較大的指數。'],
[E('missing', '以為漏了質因數', 1, '他的式子裡有三。再看他取的指數。', 1),
  E('square', '以為次方算錯', 2, '二的二次方是四，他沒有算錯。再看他取的是哪一個指數。', 1),
  E('fine', '以為沒有錯', 3, '餅乾比他算出來的袋數少，分不出這麼多袋。', 1)]))
B('s2.b4', 2, 3, false, item('72 = 2³ × 3²。72 的因數一共有幾個？寫整數。', [
  S('數一數因數裡的 2 有幾種選法', '因數裡的 2 可以有 0、1、2、3 個，一共 4 種選法。', I(4), undefined, '因數裡的 2 可以取幾個？一共有幾種選法？'),
  S('數一數因數裡的 3 有幾種選法', '因數裡的 3 可以有 0、1、2 個，一共 3 種選法。', I(3), undefined, '因數裡的 3 可以取幾個？一共有幾種選法？'),
  S('兩種選法相乘', '每一種 2 的選法，都可以配每一種 3 的選法。4 × 3 = 12，一共 12 個因數。', I(12, '個'))],
R(0, '2 的選法為什麼是 4 種，不是 3 種？', ['一個 2 都不取也是一種選法', '因為 2 是偶數，要多算一種', '因為 2 的 3 次方是 8，要再減去一半'], '指數是 3，可以取 0、1、2、3 個，一共 4 種。取 0 個也算，例如因數 9 = 3² 就沒有用到 2。'),
['因數裡每個質因數的個數，可以從零個取到指數那麼多個。', '兩個質因數的選法互相搭配，用乘的。'],
[E('no_zero', '沒有算取零個', 6, '一個都不取也是一種選法，例如一和九。每個質因數的選法都要多算這一種。', 0),
  E('add', '把選法相加', 7, '每一種二的選法都能配每一種三的選法，所以要相乘。', 2),
  E('exponents', '把指數相加', 5, '這是兩個指數的和。要先算每個質因數有幾種選法，再相乘。', 0)]))

X(1, rng => {
  const n = rng.pick(range(50, 96).filter(v => !isP(v) && spf(v) > 2 && v % spf(v) === 0)), p = spf(n), rows = n / p, np = PR.find(v => v > n), add = np - n, full = (Math.floor(np / p) + 1) * p, more = full - np
  const least = item(`第 1 步。運動會的進場隊伍有 ${n} 人，要排成每排人數一樣多的隊形。每排人數要比 1 多，而且越少越好。每排排幾人？寫整數，不用寫單位。`, [
    S('用 2、3、5、7 的順序去試', `${n} ${n % 3 === 0 ? '的數字和是 ' + dsum(n) + '，是 3 的倍數' : n % 5 === 0 ? '的個位是 ' + n % 10 + '，是 5 的倍數' : '用 2、3、5 都除不盡，試 7 可以整除'}。最小的質因數是 ${p}。`, I(p), '從最小的質數開始試，第一個能整除的就是。', `${n} 最小的質因數是多少？`),
    S('寫出每排的人數', `每排人數要能整除 ${n}，又要比 1 多、越少越好，所以是最小的質因數 ${p}。`, I(p, '人'))],
  R(1, '每排的人數為什麼是最小的質因數？', ['比 1 大的因數裡，最小的是質數', '因為質因數都比 10 小，比較容易排整齊', '因為人數是奇數'], `每排人數是 ${n} 的因數。比 1 大的因數裡最小的那個，不會再有更小的因數，所以它是質數。`),
  ['每排的人數要能整除全部的人數。', '從二開始，照二、三、五、七的順序試。'],
  [E('rows', '寫成排數', rows, '這是可以排的排數。題目問的是每排的人數。', 1), E('skip', '漏試了前面的質數', PR.find(v => v > p && n % v === 0) ?? null, '這個數可以整除，但是還有更小的質數也可以。', 0)].filter(e => e.match != null))
  const lines = item(`第 2 步。${n} 人照每排 ${p} 人排。一共排成幾排？寫整數，不用寫單位。`, [
    S('先排 10 排，看還剩幾人', `10 排用掉 ${p} × 10 = ${10 * p} 人。${n} − ${10 * p} = ${n - 10 * p}，還剩 ${n - 10 * p} 人。`, I(n - 10 * p), '先算十排用掉幾人，再從全部的人數減掉。', '先排 10 排以後，還剩幾人沒排？'),
    S('剩下的人再排，算出全部的排數', `${n - 10 * p} ÷ ${p} = ${rows - 10}。10 + ${rows - 10} = ${rows}，一共 ${rows} 排。`, I(rows, '排'))],
  R(1, `${n} = ${p} × ${rows}。這說明 ${n} 是哪一種數？`, ['合數', '質數', '不是質數也不是合數'], `${n} 可以寫成兩個比 1 大的數相乘，除了 1 和自己還有別的因數，所以是合數。`),
  ['全部的人數除以每排的人數。', '除完以後乘回去檢查。'],
  [E('per_row', '寫成每排人數', p, '這是每排的人數。題目問的是排數。', 1), E('rest_rows', '沒有加上先排的十排', rows - 10, '這是剩下的人排成的排數。先排好的十排也要加進去。', 1), E('total', '寫成全部人數', n, '這是全部的人數。要除以每排的人數。', 0)])
  const join = item(`第 3 步。後來有新隊員加入，人數比 ${n} 多，而且變成質數，隊形就排不出來了。新隊員最少有幾人？寫整數，不用寫單位。`, [
    S(`找出比 ${n} 大的最小質數`, `從 ${n + 1} 開始，一個一個用 2、3、5、7 檢查。第一個質數是 ${np}。`, I(np), '從下一個數開始往上檢查，用二、三、五、七去試。', `比 ${n} 大的質數裡，最小的是多少？`),
    S('算出新隊員的人數', `${np} − ${n} = ${add}。`, I(add, '人'))],
  R(0, '人數是質數時，為什麼排不出隊形？', ['質數只能排成 1 排，或每排 1 人', '因為質數都是奇數，奇數的人數不能排成兩排以上', '因為質數的人數太少，不夠排成好幾排的隊形'], '質數的因數只有 1 和自己。每排人數一樣多又要排完，只能排成 1 排，或是每排只有 1 人。'),
  ['加入以後的人數是質數，而且比原來多。', '新隊員最少，表示要找最近的質數。'],
  [E('total', '寫成加入後的人數', np, '這是加入以後的人數。題目問的是新隊員有幾人。', 1), E('next', '跳過了一個質數', PR.find(v => v > np) ? PR.find(v => v > np) - n : null, '還有更近的質數。再從下一個數開始檢查。', 0)].filter(e => e.match != null))
  const fill = item(`第 4 步。現在有 ${np} 人。老師想再找幾個人，讓隊形又可以排成每排 ${p} 人。最少要再找幾人？寫整數，不用寫單位。`, [
    S(`找出比 ${np} 大、最近的 ${p} 的倍數`, `${p} × ${full / p} = ${full}，是比 ${np} 大的數裡第一個 ${p} 的倍數。`, I(full), '從現在的人數往上數，找第一個可以被每排人數整除的數。', `比 ${np} 大的數裡，最小的 ${p} 的倍數是多少？`),
    S('算出還要找幾人', `${full} − ${np} = ${more}。`, I(more, '人'))],
  R(0, `為什麼要找 ${p} 的倍數？`, [`每排 ${p} 人要剛好排完`, `因為 ${p} 的倍數都是質數`, '因為人數要變回原來那麼多'], `每排 ${p} 人、剛好排完，全部的人數就要能被 ${p} 整除，也就是 ${p} 的倍數。`),
  ['每排的人數不變，全部人數要是它的倍數。', '找比現在人數大的第一個倍數。'],
  [E('target', '寫成排好以後的人數', full, '這是排好以後的全部人數。題目問的是還要找幾人。', 1), E('remainder', '寫成多出來的人數', np % p, '這是現在多出來排不滿一排的人數。題目問的是還差幾人。', 0)])
  return { params: { n }, context: `運動會的進場隊伍有 ${n} 人。老師要排隊形，每排人數一樣多。`, items: [[1, least], [1, lines], [1, join], [1, fill]] }
})
X(2, rng => {
  const [lo, hi] = rng.pick(SPANS), { cand, m3, m7, pr } = sieveRange(lo, hi), total = hi - lo + 1, gone = total - cand.length, left = cand.length - m3.length
  const first = item(`第 1 步。園遊會的摸彩券，號碼從 ${lo} 號到 ${hi} 號。主辦人要找出號碼是質數的券。他先拿掉 2 的倍數和 5 的倍數，也就是個位是 0、2、4、5、6、8 的號碼。還剩幾張？寫整數，不用寫單位。`, [
    S('算出一共有幾張', `${hi} − ${lo} + 1 = ${total}。`, I(total), '頭和尾都要算，所以相減以後要加一。', `從 ${lo} 號到 ${hi} 號，一共有幾張？`),
    S('數出個位是 1、3、7、9 的號碼', `留下 ${cand.join('、')}，一共 ${cand.length} 張。拿掉了 ${gone} 張。`, I(cand.length, '張'))],
  R(1, '個位是 5 的號碼，為什麼可以直接拿掉？', ['它們是 5 的倍數，又比 5 大', '因為 5 不是質數', '因為個位是 5 的數都是 3 的倍數'], '個位是 5 的數是 5 的倍數。這些號碼都比 5 大，除了 1 和自己還有因數 5，所以是合數。'),
  ['先算一共有幾張，頭尾都要算。', '只留下個位是一、三、七、九的號碼。'],
  [E('removed', '寫成拿掉的張數', gone, '這是拿掉的張數。題目問的是還剩幾張。', 1), E('odd', '只拿掉偶數', range(lo, hi).filter(v => v % 2).length, '個位是五的號碼也要拿掉。', 1)])
  const second = item(`第 2 步。剩下的 ${cand.length} 張是 ${cand.join('、')}。他再拿掉 3 的倍數。這一次以後還剩幾張？寫整數，不用寫單位。`, [
    S('用數字和找出 3 的倍數', m3.length ? `${m3.join('、')} 的數字和是 3 的倍數。要拿掉 ${m3.length} 張。` : '每個號碼的數字和都不是 3 的倍數。要拿掉 0 張。', I(m3.length), '把每個號碼的十位和個位數字加起來，看是不是三的倍數。', '這些號碼裡，3 的倍數有幾張？'),
    S('算出還剩幾張', `${cand.length} − ${m3.length} = ${left}。`, I(left, '張'))],
  R(0, '判斷 3 的倍數，為什麼要看數字和？', ['數字和是 3 的倍數，這個數才是', '因為 3 的倍數個位都是 3、6、9', '因為數字和就是這個數除以 3 的商'], '3 的倍數的判別法：各個位數的數字加起來，和是 3 的倍數，這個數就是 3 的倍數。只看個位不能判斷。'),
  ['每個號碼都算數字和。', '上一步剩下的張數，減掉這次拿掉的。'],
  [E('removed', '寫成拿掉的張數', m3.length, '這是拿掉的張數。題目問的是還剩幾張。', 1), E('unchanged', '沒有拿掉', cand.length, '這是上一步剩下的張數。還要拿掉三的倍數。', 0)].filter(e => e.match !== left))
  const rest = cand.filter(v => v % 3)
  const third = item(`第 3 步。現在剩下 ${left} 張：${rest.join('、')}。裡面還有幾張是 7 的倍數？寫整數，不用寫單位。沒有就寫 0。`, [
    S('列出範圍裡 7 的倍數', `${lo} 到 ${hi} 之間，7 的倍數有 ${range(lo, hi).filter(v => v % 7 === 0).join('、')}。`, I(range(lo, hi).filter(v => v % 7 === 0).length), '從七的倍數裡，找落在這個範圍的。', `${lo} 到 ${hi} 之間，7 的倍數一共有幾個？`),
    S('看哪些還在剩下的號碼裡', m7.length ? `還在的是 ${m7.join('、')}，一共 ${m7.length} 張。` : '這些數都已經拿掉了，所以是 0 張。', I(m7.length, '張'))],
  R(1, '有些 7 的倍數為什麼已經不在了？', ['它們也是 2、3 或 5 的倍數', '因為 7 的倍數都是偶數', '因為 7 比 5 大'], '例如 70 是 2 和 5 的倍數，63 是 3 的倍數。前兩步已經把它們拿掉了。還在的 7 的倍數只可能是 49、77、91。'),
  ['先列出這個範圍裡七的倍數。', '對照現在剩下的號碼，看哪些還在。'],
  [E('all_sevens', '全部七的倍數都算', range(lo, hi).filter(v => v % 7 === 0).length, '這是範圍裡全部七的倍數。有些前兩步已經拿掉了。', 1), E('still_one', '以為還有一張', m7.length ? null : 1, '七的倍數在前兩步都拿掉了。對照剩下的號碼再找一次。', 1), m7.length ? { ...E('none_left', '以為都拿掉了', 0, '還有七的倍數留在剩下的號碼裡。一個一個對照。', 1), neg: true } : null].filter(e => e && e.match != null))
  const fourth = item(`第 4 步。摸彩券從 ${lo} 號到 ${hi} 號，一共 ${total} 張。第 2 步以後剩 ${left} 張，其中 7 的倍數有 ${m7.length} 張。把 7 的倍數也拿掉以後，剩下的號碼都是質數。那麼，號碼是合數的券一共有幾張？寫整數，不用寫單位。`, [
    S('算出質數的張數', `${left} − ${m7.length} = ${pr.length}。質數的號碼是 ${pr.join('、')}。`, I(pr.length), '用第二步剩下的張數，減掉七的倍數的張數。', '號碼是質數的券有幾張？'),
    S('全部的張數減掉質數的張數', `這些號碼都比 1 大，不是質數就是合數。${total} − ${pr.length} = ${total - pr.length}。`, I(total - pr.length, '張'))],
  R(0, '拿掉 2、3、5、7 的倍數以後，為什麼剩下的都是質數？', ['100 以內的合數都有不超過 7 的質因數', '因為剩下的號碼都是奇數', '因為質數只有 2、3、5、7 四個'], '11 × 11 = 121 已經超過 100。所以 100 以內的合數，一定能被 2、3、5、7 其中一個整除。都不能整除的就是質數。'),
  ['先算質數有幾張：用前面兩步的結果相減。', '每一張券的號碼，不是質數就是合數。'],
  [E('primes', '寫成質數的張數', pr.length, '這是質數的張數。題目問的是合數的張數。', 1), E('no_sevens', '沒有算七的倍數', total - left, '這是前兩步拿掉的張數。七的倍數也是合數，要算進去。', 0), E('second_left', '用第二步剩下的張數去減', left - pr.length, '要用全部的張數去減，不是用第二步剩下的張數。', 1)])
  return { params: { lo, hi }, context: `園遊會的摸彩券，號碼從 ${lo} 號到 ${hi} 號。主辦人用篩法找出號碼是質數的券，這些券可以多抽一次。`, items: [[1, first], [1, second], [1, third], [1, fourth]] }
})
// Gift bags: g bags, each with x cards and y candies; x and y share no factor.
const BAGS = [6, 8, 12, 18, 20, 24].flatMap(g => [[2, 3], [3, 4], [3, 5], [4, 5], [2, 5], [5, 6], [3, 7]].map(([x, y]) => [g * x, g * y])).filter(([A, B]) => B <= 180 && bigOmega(A) <= 5 && factorize(A * B).every(([p]) => p <= 7))
X(3, rng => {
  const [A, B] = rng.pick(BAGS), g = gcd(A, B), x = A / g, y = B / g, common = [2, 3, 5, 7].filter(p => A % p === 0 && B % p === 0), fa = factorize(A), P = flat(fa)
  const which = item(`第 1 步。園遊會的攤位有 ${A} 張貼紙和 ${B} 顆糖，要分裝成禮物袋。先用判別法看：2、3、5、7 這四個質數裡，有幾個可以同時整除 ${A} 和 ${B}？寫整數。`, [
    S(`找出能整除 ${A} 的質數`, `能整除 ${A} 的有 ${[2, 3, 5, 7].filter(p => A % p === 0).join('、')}。`, I([2, 3, 5, 7].filter(p => A % p === 0).length), '二和五看個位，三看數字和，七要真的除。', `2、3、5、7 裡，有幾個可以整除 ${A}？`),
    S(`再看這些質數能不能整除 ${B}`, `兩個數都能整除的有 ${common.join('、')}，一共 ${common.length} 個。`, I(common.length, '個'))],
  R(1, '為什麼要找「兩個數都能整除」的質數？', ['袋數要同時整除貼紙和糖的數量', '因為這樣的質數比較小，袋數也會比較少', '因為貼紙和糖的數量要一樣多'], '每袋的貼紙一樣多、糖也一樣多，袋數就要同時整除兩個數量。袋數的質因數，一定是兩個數共同的質因數。'),
  ['二和五的倍數看個位，三的倍數看數字和。', '一個質數要兩個數都能整除才算。'],
  [E('one_side', '只看了一個數', [2, 3, 5, 7].filter(p => A % p === 0).length, `這是能整除貼紙張數的質數個數。還要看它們能不能整除糖的顆數。`, 1), E('either', '只整除一個數的也算', [2, 3, 5, 7].filter(p => A % p === 0 || B % p === 0).length, '只整除其中一個數的質數不能算。', 1), E('all_four', '四個都算', 4, '四個質數要一個一個判斷，不是每一個都能整除。', 0)])
  const form = item(`第 2 步。把貼紙的張數 ${A} 寫成標準分解式。它的標準分解式裡，一共寫了幾個不同的質數？寫整數。`, [
    ...divSteps(A, P).slice(0, 4),
    S('寫成標準分解式，數一數有幾個不同的質數', `${A} = ${mul(P)} = ${std(fa)}，有 ${fa.map(([p]) => p).join('、')}，一共 ${fa.length} 個不同的質數。`, I(fa.length, '個'))],
  R(P.length - 1 > 4 ? 4 : P.length - 1, '相同的質因數出現好幾次，在標準分解式裡怎麼寫？', ['合成一個，個數寫在指數', '每出現一次，就照樣寫一次', '只寫一次，個數不用寫'], `相同的質因數合起來寫成次方，例如 ${A} = ${std(fa)}。所以不同的質數各只出現一次。`),
  ['用短除法，從最小的質數開始除。', '相同的質因數寫成次方以後，只算一個。'],
  [E('with_repeats', '重複的也算', P.length, '這是全部質因數的個數。相同的質因數寫成次方以後只算一個。', P.length - 1), E('exponent', '寫成指數', Math.max(...fa.map(([, e]) => e)), '這是最大的指數。題目問的是有幾個不同的質數。', P.length - 1)].filter(e => e.match !== fa.length))
  const most = item(`第 3 步。${A} = ${sf(A)}，${B} = ${sf(B)}。每一袋的貼紙一樣多，糖也一樣多，全部要分完。最多可以分成幾袋？寫整數，不用寫單位。`, [
    minStep(A, B, 2), minStep(A, B, 3),
    S('比 5 和 7 的指數，把取到的質因數乘起來', `5 取 ${Math.min(expOf(A, 5), expOf(B, 5))} 個，7 取 ${Math.min(expOf(A, 7), expOf(B, 7))} 個。最大公因數是 ${sf(g)} = ${g}。`, I(g, '袋'))],
  R(2, '最多幾袋，為什麼是最大公因數？', ['袋數是兩個數量的公因數，要取最大的', '因為公因數比公倍數容易算', '因為兩個數量的差就是最大公因數'], '袋數要同時整除貼紙和糖的數量，所以是公因數。題目要最多袋，就取公因數裡最大的。'),
  ['袋數要能同時整除兩個數量。', '每個質因數取兩個數裡比較小的指數。'],
  [E('larger', '指數取了較大的', lcm(A, B), '這是取較大指數的結果，是公倍數。袋數不會比貼紙的張數多。', 0), E('once_each', '共同的質因數只乘一次', prod(factorize(g).map(([p]) => p)), '共同的質因數要照較小的指數乘，不是每個只乘一次。', 2)].filter(e => e.match !== g))
  const each = item(`第 4 步。分成 ${g} 袋。每一袋裡，貼紙和糖合起來一共有幾樣東西？寫整數。`, [
    S('算出每袋的貼紙', `${A} ÷ ${g} = ${x}。`, I(x), '貼紙的張數除以袋數。', '每一袋有幾張貼紙？'),
    S('算出每袋的糖', `${B} ÷ ${g} = ${y}。`, I(y), '糖的顆數除以袋數。', '每一袋有幾顆糖？'),
    S('兩種加起來', `${x} + ${y} = ${x + y}。`, I(x + y))],
  R(2, `每袋 ${x} 張貼紙和 ${y} 顆糖。${x} 和 ${y} 還有比 1 大的公因數嗎？`, ['沒有，不然袋數還能更多', '有，因為兩個數都比 1 大', '有，因為兩個數相加是整數'], `如果 ${x} 和 ${y} 還有比 1 大的公因數，每一袋就能再平分成更多袋，${g} 就不是最多的袋數了。`),
  ['每袋的數量 = 全部的數量 ÷ 袋數。', '貼紙和糖分開算，再相加。'],
  [E('cards', '只算貼紙', x, '這是每袋的貼紙。糖也要加進去。', 2), E('candies', '只算糖', y, '這是每袋的糖。貼紙也要加進去。', 2), E('bags', '寫成袋數', g, '這是袋數。題目問的是每一袋裡有幾樣東西。', 0)].filter(e => e.match !== x + y))
  return { params: { A, B }, context: `園遊會的攤位有 ${A} 張貼紙和 ${B} 顆糖。要全部分裝成禮物袋，每一袋的貼紙一樣多，糖也一樣多。`, items: [[1, which], [2, form], [2, most], [2, each]] }
})
export const unit = U
// reviewed false positives of dev/lint_content.mjs
const lintOk = { 'mathc7.c4': { M3: '上標經正規化後被當成兩位數；次序不同的寫法本來就是錯誤選項' }, 'mathc7.s2.b1': { M3: '上標經正規化後被當成兩位數；次序不同的寫法本來就是錯誤選項' } }
for (const x of [...unit.templates, ...unit.bank, ...unit.mix_sets, ...unit.concept]) if (lintOk[x.id]) x.lint_ok = lintOk[x.id]
