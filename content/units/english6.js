// Unit english6: telling the time and describing a daily routine.
const id = 'english6'
const S = id + '.s1'
const skills = [{
  id:S, name:'時間與作息句型', requires:[],
  difficulty_note:{up:'從讀一個時間進到換算、推算經過時間和檢查整段作息。',down:'先練習把一個數字時間寫成英文。'}
}]

// Answer spec helpers. The first option of ch() is the correct one; od() lists options in the correct order.
const ch = (...options) => ({type:'choice',value:0,options})
const fl = (...cells) => ({type:'fill',blanks:cells.map(c => {
  const [value,...accept] = [c].flat()
  return accept.length ? {value,accept} : {value}
})})
const od = (...options) => ({type:'order',value:options.map((_,i)=>i),options})
const mu = (value,...options) => ({type:'multi',value,options})
const minutes = value => ({type:'int',value,unit:'分鐘'})

// Error types shared by this unit: code -> label shown to the adult view.
const E = {
  time_order:'小時和分鐘順序顛倒', teen_ty:'teen 和 ty 弄混', oclock:'整點的讀法不對', ampm:'a.m. 和 p.m. 弄混',
  prep:'at 和 in 弄混', verb_s:'動作沒有配合主詞', elapsed:'經過的時間算錯', convert:'24 小時制換算錯',
  fact:'內容和資料不符', partial:'只找到一部分', word_order:'字的順序排錯', off_question:'沒有回答到問題', digits:'數字看錯'
}

// Build one item from compact parts.
// steps: [name, text, blank, hint_on_wrong?, ask?]; ask is the question shown above the answer box.
// the last step always reuses the answer spec.
// reason: [step, prompt, right, wrongA, wrongB, explain]; errors: [type, match, message, step?].
function make(key, difficulty, transfer, prompt, answer, steps, reason, hints, errors) {
  return {
    id:key, version:1, skill:S, difficulty, transfer, themeable:false, prompt, answer,
    steps:steps.map(([name,text,blank,hint,ask],i) => ({
      name, text, blank:i===steps.length-1 ? answer : blank, ...(hint ? {hint_on_wrong:hint} : {}), ...(ask ? {ask} : {})
    })),
    reason:{step:reason[0],prompt:reason[1],options:reason.slice(2,5),answer:0,explain:reason[5]},
    hints,
    errors:errors.map(([type,match,message,step]) => ({type,label:E[type],match,message,step:step ?? steps.length-1}))
  }
}

// Number words 0-23 and the minute words used in this unit.
const NUM = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three'.split(' ')
const MIN = {0:"o'clock",10:'ten',15:'fifteen',20:'twenty',30:'thirty',40:'forty',45:'forty-five',50:'fifty'}
const MINUTES = [10,15,20,30,40,45,50]
// Clock text such as 7:05 from hour and minute.
const show = (h,m) => h + ':' + String(m).padStart(2,'0')
// English wording of a 12-hour time: [main form, ...other accepted forms]. h is 1-12, m is a key of MIN.
function timeWords(h,m) {
  const H = NUM[h], N = NUM[h % 12 + 1]
  const other = {0:[H,`${H} oclock`], 10:[`ten past ${H}`], 15:[`a quarter past ${H}`,`quarter past ${H}`], 20:[`twenty past ${H}`],
    30:[`half past ${H}`], 40:[`twenty to ${N}`], 45:[`${H} forty five`,`a quarter to ${N}`,`quarter to ${N}`], 50:[`ten to ${N}`]}
  return [`${H} ${MIN[m]}`,...other[m]]
}

const card = (n,title,body,steps,prompt,options,explain) => ({
  id:id+'.c'+n, title, body, ...(steps ? {steps} : {}),
  check:{prompt,options:options.map(([text,why]) => ({text,why})),answer:0,explain}
})
const concept = [
  card(1,'用英文說時間',
    ['說現在幾點，用 It is 開頭。','讀法和數字時鐘一樣：先讀小時，再讀分鐘。7:30 讀作 seven thirty。','整點沒有分鐘，在小時後面加 o\'clock，例如 seven o\'clock。'],
    null,
    '時鐘顯示 8:15。照「先小時、再分鐘」的讀法，是哪一個？',
    [['eight fifteen','8 是小時，先讀。15 是分鐘，後讀。'],['fifteen eight','順序反了。小時要先讀。'],
     ['eight fifty','fifty 是 50。15 是 fifteen。'],['eight o\'clock fifteen','o\'clock 只用在整點。8:15 不是整點。']],
    '先讀小時 eight，再讀分鐘 fifteen。'),
  card(2,'為什麼時間前面要加 at',
    ['說固定幾點做一件事，句子是「主詞＋動作＋at＋時間」。','幾點是一個時間點，前面用 at。','早上、下午、晚上是一段時間，前面用 in the，例如 in the morning。兩個不能互換。'],
    ['先說誰做什麼：I get up','加上 at 和時間：I get up at six thirty','要說時段再加：I get up at six thirty in the morning.'],
    'I go to bed ___ nine thirty. 空格填 at。原因是什麼？',
    [['nine thirty 是一個時間點','幾點幾分是時間點，前面用 at。'],['晚上做的事都用 at','晚上這個時段要說 in the evening。用 at 是因為後面接幾點。'],
     ['go to bed 後面一定接 at','後面也可以接別的字，例如 go to bed early。'],['at 和 in the 可以互換，只是 at 比較常用','兩個不能互換。用哪一個要看後面接時間點還是時段。']],
    '幾點幾分前面用 at。時段前面用 in the。'),
  card(3,'從頭做一次：Amy 的早上',
    ['Amy 六點四十分起床，七點十五分吃早餐，七點五十分上學。','照時間先後，一件事寫一句。','主詞是 Amy 一個人，所以動作要變化：get 變 gets，eat 變 eats，go 變 goes。'],
    ['Amy gets up at six forty.','She eats breakfast at seven fifteen.','She goes to school at seven fifty.'],
    'Amy 八點十分到學校。哪一句正確？',
    [['She gets to school at eight ten.','主詞 She 配 gets。時間點前面用 at。先小時再分鐘。'],['She get to school at eight ten.','主詞是 She 一個人，get 要加 s。'],
     ['She gets to school in eight ten.','eight ten 是時間點，前面用 at。'],['She gets to school at ten eight.','順序反了。8:10 先讀 eight。']],
    '三件事都要對：動作加 s、用 at、先小時再分鐘。'),
  card(4,'最常見的錯：teen 和 ty、a.m. 和 p.m.',
    ['fifteen 是十五，fifty 是五十。字尾 teen 是十幾，字尾 ty 是幾十。','a.m. 是半夜十二點到中午以前。p.m. 是中午十二點到半夜以前。','下午三點寫成 3:00 p.m.。'],
    ['看分鐘的字尾：teen 還是 ty？','teen 是 13 到 19。ty 是 20、30、40、50。','看時段：中午以前是 a.m.，中午和中午以後是 p.m.。'],
    '才藝課在晚上 6:50 下課。哪一個說法正確？',
    [['six fifty p.m.','50 是 fifty。晚上是中午以後，用 p.m.。'],['six fifteen p.m.','fifteen 是 15。50 的字尾是 ty。'],
     ['six fifty a.m.','a.m. 是中午以前。晚上要用 p.m.。'],['fifty six p.m.','順序反了。小時 six 要先讀。']],
    '分鐘看字尾，時段看中午以前或以後。'),
  card(5,'什麼時候用這些句子',
    ['看課表、約朋友、搭車、介紹自己一天的作息時都會用到。','問現在幾點：What time is it? 回答用 It is 開頭。','問別人幾點做某件事：What time do you get up? 回答時把時間放在 at 後面。'],
    null,
    '朋友問：What time do you have lunch? 哪一句回答了他的問題？',
    [['I have lunch at twelve.','問題問你幾點吃午餐。這句說出做這件事的時間。'],['It is twelve o\'clock.','這句是回答「現在幾點」，不是回答幾點吃午餐。'],
     ['I have lunch at school.','這句回答的是地方，沒有說時間。'],['Yes, I do.','問題用 What time 開頭，要回答時間，不能回答 Yes。']],
    'What time do you… 問的是做某件事的時間，回答用「at＋時間」。')
]

// Template data: [base phrase, third-person phrase, sensible hours, time-of-day phrase].
const ACTS = [['get up','gets up',[5,6,7],'in the morning'],['eat breakfast','eats breakfast',[6,7],'in the morning'],
  ['go to school','goes to school',[7],'in the morning'],['have lunch','has lunch',[12],'in the afternoon'],
  ['go home','goes home',[4,5],'in the afternoon'],['do {p} homework','does {p} homework',[7,8],'in the evening'],
  ['take a bath','takes a bath',[8,9],'in the evening'],['go to bed','goes to bed',[9,10],'at night']]
// Template data: [subject, 1 when the verb takes the third-person form, possessive word for {p}].
const WHO = [['I',0,'my'],['We',0,'our'],['My sister and I',0,'our'],['Amy',1,'her'],['My brother',1,'his'],['She',1,'her'],['Tom',1,'his']]
const CONFUSE = {15:'fifty',50:'fifteen',30:'thirteen',40:'fourteen',20:'twelve'}

const templates = [
  { id:id+'.s1.t1', version:1, skill:S, difficulty:1, transfer:false, themeable:false,
    gen(rng) {
      const h = rng.int(1,12), picked = rng.pick([0,...MINUTES]), m = h === 10 && picked === 10 ? 30 : picked
      const H = NUM[h], words = timeWords(h,m), part = m === 45 ? ['forty-five','forty five'] : m === 0 ? ["o'clock",'oclock'] : [MIN[m]]
      const errors = m === 0
        ? [['oclock',`${H} zero`,'整點不讀 zero。在小時後面加表示整點的那個字。',1],['oclock',`${H} zero zero`,'整點不讀 zero。在小時後面加表示整點的那個字。',1]]
        : [['time_order',`${MIN[m]} ${H}`,'順序反了。冒號左邊的小時要先寫。',0]]
      if (CONFUSE[m]) errors.push(['teen_ty',`${H} ${CONFUSE[m]}`,`${CONFUSE[m]} 不是 ${m}。再看一次分鐘。字尾 teen 是十幾，字尾 ty 是幾十。`,1])
      return { params:{h,m}, ...make(id+'.s1.t1',1,false,
        `用英文字寫出時間，不寫數字（例：9:25 寫 nine twenty-five）：${show(h,m)}`, fl(words),
        [['寫出小時',`冒號左邊是小時。${h} 的英文是 ${H}。`,fl(H),null,'冒號左邊的小時，英文怎麼寫？填一個英文字。'],
         ['寫出分鐘',m === 0 ? '冒號右邊是 00，表示整點。整點在小時後面加 o\'clock。' : `冒號右邊是分鐘。${m} 的英文是 ${MIN[m]}。`,fl(part),null,m === 0 ? '冒號右邊是 00，表示整點。小時後面要加哪一個英文字？' : '冒號右邊的分鐘，英文怎麼寫？用英文字，不寫數字。'],
         ['寫出完整時間',`小時在前，分鐘在後：${words[0]}。`]],
        [0,'為什麼先寫小時？','順序和數字時鐘一樣','小時的數字比較小，小的先寫','分鐘是補充說明，補充的放後面',
         '數字時鐘先顯示小時，再顯示分鐘。英文照同樣的順序讀。'],
        ['冒號左邊是小時，右邊是分鐘。',m === 0 ? '分鐘是 00，表示整點。整點要在小時後面加一個字。' : '把兩個數字分別換成英文，小時寫在前面。','注意分鐘的字尾：teen 是十幾，ty 是幾十。'],
        errors) }
    } },
  { id:id+'.s1.t2', version:1, skill:S, difficulty:2, transfer:false, themeable:false,
    gen(rng) {
      const [who,third,poss] = rng.pick(WHO), picked0 = rng.pick(ACTS), act = [picked0[0].replace('{p}',poss),picked0[1].replace('{p}',poss),picked0[2],picked0[3]], h = rng.pick(act[2]), picked = rng.pick(MINUTES)
      // 10:10 is skipped so that the reversed wording is never correct.
      const m = h === 10 && picked === 10 ? 30 : picked, when = act[3]
      const verb = act[third], other = act[1-third], words = timeWords(h,m)
      const kinds = ['主詞是一個人，而且不是 I 和 you：動作要變化','主詞是 I、we 或兩個人以上：動作不變','每一句的動作都要加 ing']
      return { params:{who,act:act[0],h,m}, ...make(id+'.s1.t2',2,false,
        `完成句子。第一格用括號裡的動作，第二格用英文字寫 ${show(h,m)}：${who} ___ (${act[0]}) at ___ ${when}.`, fl(verb,words),
        [['判斷動作要不要變化',`主詞是 ${who}。${third ? '是一個人，而且不是 I 和 you，動作要變化。' : '動作不用變化。'}`,{type:'choice',value:third ? 0 : 1,options:kinds},null,`主詞是 ${who}，括號裡的動作要不要變化？`],
         ['寫出動作',third ? `${act[0]} 配合主詞，變成 ${verb}。` : `動作照原樣寫：${verb}。`,fl(verb),null,`第一格填什麼？寫出 ${act[0]} 配合主詞的形式。`],
         ['填入兩格',`${show(h,m)} 先讀小時再讀分鐘：${words[0]}。整句是 ${who} ${verb} at ${words[0]} ${when}.`]],
        [0,'什麼時候動作的字尾要變化？','主詞是一個人或一樣東西，不是 I、you','動作後面接時間的時候，不論主詞','做這件事的時間在中午以前',
         '說平常固定做的事時，主詞是 he、she 或一個人名，動作要加 s 或 es，have 變成 has。'],
        ['先看主詞是誰。','主詞是一個人（不是 I、you）時，動作字尾加 s 或 es，have 要變成 has。其他主詞不變。','時間：先寫小時，再寫分鐘。'],
        [['verb_s',[other,words[0]],third ? `主詞 ${who} 是一個人。動作要配合主詞變化。` : `主詞是 ${who}，動作不用加 s。`,1],
         ['time_order',[verb,`${MIN[m]} ${NUM[h]}`],'時間的順序反了。冒號左邊的小時要先寫。']]) }
    } },
  { id:id+'.s1.t3', version:1, skill:S, difficulty:2, transfer:true, themeable:false,
    gen(rng) {
      const h24 = rng.int(13,23), m = rng.pick(MINUTES), h = h24 - 12, tail = MIN[m]
      return { params:{h24,m}, ...make(id+'.s1.t3',2,true,
        `公車時刻表用 24 小時制，寫著 ${show(h24,m)}。用英文 12 小時制怎麼說？`,
        ch(`${NUM[h]} ${tail} p.m.`,`${NUM[h]} ${tail} a.m.`,`${NUM[h24-10]} ${tail} p.m.`,`${NUM[h24]} ${tail} p.m.`),
        [['判斷 a.m. 或 p.m.',`小時 ${h24} 比 12 大，是中午以後，用 p.m.。`,ch('p.m.','a.m.','兩個都可以'),null,`時刻表上的 ${show(h24,m)} 要用 a.m. 還是 p.m.？`],
         ['算出 12 小時制的小時',`${h24} − 12 = ${h}。`,{type:'int',value:h},'把 24 小時制的小時減掉 12。',`換成 12 小時制，${h24} 點是幾點？只寫小時的數字。`],
         ['選出說法',`小時是 ${NUM[h]}，分鐘 ${m} 是 ${tail}，時段是 p.m.。`]],
        [1,'為什麼要減 12？','12 小時制過了中午 12 點，會從 1 重新數','24 小時制的每個小時都比 12 小時制多 12','p.m. 的意思就是「減 12」',
         '中午 12 點以後，24 小時制繼續數 13、14、15。12 小時制從 1 重新數，所以相差 12。中午以前兩種寫法相同。'],
        ['小時比 12 大，表示中午以後。','把小時減掉 12，分鐘不變。'],
        [['ampm',1,'小時算對了。但是比 12 大的小時在中午以後，不是 a.m.。',0],['convert',2,'要減 12，不是減 10。半天有 12 個小時。',1],
         ['convert',3,'12 小時制沒有比 12 大的小時。要先減 12。',1]]) }
    } }
]

const b = n => S + '.b' + n
const bank = [
  make(b(1),1,false,'你想知道現在幾點。要問哪一句？',ch('What time is it?','What day is it?','How old are you?','What is it?'),
    [['找出表示「幾點」的字','time 是時間。What time 問的是幾點。',ch('What time','What day','How old'),null,'哪兩個字是在問「幾點」？'],
     ['選出問句','問現在幾點：What time is it?']],
    [0,'What day is it? 為什麼不對？','day 問的是星期幾，不是幾點','day 只能用來問生日','day 前面要用 Which','What day 問星期幾。What time 問幾點。'],
    ['問「幾點」的句子裡，有一個字是「時間」。','「時間」的英文是 time。'],
    [['off_question',1,'這句問的是星期幾。',0],['off_question',2,'這句問的是年紀。',0],['off_question',3,'這句問的是「這是什麼」，沒有問時間。',0]]),
  make(b(2),1,false,'你每天 6:30 起床。把字排成正確的句子。',od('I','get up','at','six thirty.'),
    [['找出 at 的位置','at 要緊接在時間前面。',ch('時間前面','句子最前面','主詞前面'),null,'at 要放在句子的哪個位置？'],
     ['排出整句','主詞 I＋動作 get up＋at＋時間。']],
    [0,'at 為什麼放在 six thirty 前面？','at 帶出後面的時間點','時間一定放句尾，at 只是用來隔開','at 表示動作正在進行','「at＋時間」是一組，表示在幾點。'],
    ['先放主詞，再放動作。','at 和時間是一組，at 在前。'],
    [['word_order',[0,2,1,3],'先說做什麼（get up），再說「at＋時間」。'],['word_order',[0,1,3,2],'at 要放在時間前面，不是後面。',0]]),
  make(b(3),2,false,'每一格填 at 或 in：I do my homework ___ seven thirty ___ the evening.',fl('at','in'),
    [['分辨兩格後面的字','第一格後面是幾點（時間點）。第二格後面是 the evening（時段）。',ch('第一格時間點，第二格時段','兩格都是時間點','兩格都是時段'),null,'兩格後面的字，各是時間點還是時段？'],
     ['填入兩格','時間點前面用 at。時段前面用 in。']],
    [0,'為什麼要先看空格後面的字？','後面是時間點或時段，決定用哪一個字','後面的字開頭是母音就用 in','前面的動作決定用哪一個字','at 帶時間點，in the 帶早上、下午、晚上。'],
    ['第一格後面是 seven thirty，是幾點幾分。','第二格後面是 the evening，是一段時間。'],
    [['prep',['in','in'],'seven thirty 是一個時間點，前面不用 in。',0],['prep',['at','at'],'the evening 是一段時間，前面不用 at。',0],['prep',['in','at'],'兩格放反了。先看每一格後面的字。',0]]),
  make(b(4),2,false,'找出錯字：My brother go to school at seven forty. 哪一個字要改？',ch('go','brother','at','forty'),
    [['判斷主詞','主詞是 My brother，是一個人，不是 I 和 you。',ch('一個人（不是 I、you）','兩個人以上','說話的人自己'),null,'這句的主詞是哪一種？'],
     ['找出要改的字','主詞是一個人，動作要加 es，變成 goes。']],
    [0,'為什麼主詞是一個人時，動作要變化？','主詞是一個人，不是 I 和 you','句子裡有幾點幾分，動作就要加 es','school 前面的動作都要加 es','這是英文的規則：My brother goes，I 和 we 不用變。'],
    ['先找主詞，數一數幾個人。','再看動作的字尾有沒有配合主詞。'],
    [['verb_s',1,'brother 沒有錯。看主詞後面的動作。'],['prep',2,'seven forty 是時間點，前面用 at 是對的。'],['teen_ty',3,'forty 是 40，拼法正確。看主詞後面的動作。']]),
  make(b(5),2,false,'下面哪 3 個時間要用 p.m.？',mu([0,2,4],'晚餐時間 6:30','上午第一節課 8:10','下午放學 4:00','半夜睡覺時 2:00','午餐後午休 12:40'),
    [['判斷午休 12:40','p.m. 從中午十二點開始。12:40 已經過了中午十二點，是 p.m.。',ch('p.m.','a.m.','兩個都不是'),null,'午休的 12:40 是 a.m. 還是 p.m.？'],
     ['選出全部','晚餐、下午放學、午休都在中午十二點以後。上午的課和半夜是 a.m.。']],
    [0,'中午 12:40 為什麼是 p.m.？','p.m. 從中午十二點開始算','十二點算一天的最後一個小時','有 12 的時間都是 p.m.','a.m. 到中午以前結束。中午十二點整開始就是 p.m.。'],
    ['a.m. 是半夜十二點到中午以前。','p.m. 是中午十二點到半夜以前。','注意剛過中午十二點的時間。'],
    [['ampm',[0,2,3],'半夜兩點在中午以前，是 a.m.。剛過中午十二點的時間才是 p.m.。',0],['ampm',[0,1,2],'上午的課在中午以前，是 a.m.。剛過中午十二點的時間才是 p.m.。',0]]),
  make(b(6),2,false,'It is twelve fifteen. 到 It is twelve fifty. 中間經過幾分鐘？寫數字。',minutes(35),
    [['把 fifteen 換成數字','fifteen 字尾是 teen，是 15。',{type:'int',value:15},null,'twelve fifteen 的 fifteen 是多少？寫數字。'],
     ['把 fifty 換成數字','fifty 字尾是 ty，是 50。',{type:'int',value:50},null,'twelve fifty 的 fifty 是多少？寫數字。'],
     ['算出經過的分鐘','小時相同，分鐘相減：50 − 15 = 35。']],
    [0,'怎麼分辨 fifteen 和 fifty？','看字尾：teen 是十幾，ty 是幾十','看開頭：fif 是十幾，fiv 是幾十','看字母數：比較長的是幾十','兩個字開頭相同。字尾 teen 是 15，字尾 ty 是 50。'],
    ['先把兩個時間寫成數字。','兩個時間的小時相同，只要比分鐘。','用比較大的分鐘減比較小的分鐘。'],
    [['teen_ty',0,'這兩個時間不一樣。fifteen 和 fifty 是不同的數字，看字尾。',0],['elapsed',65,'問的是中間經過多久，要相減，不是相加。']]),
  make(b(7),2,true,'電影票寫著 Show time: 2:45 p.m.。朋友問：What time is the movie? 哪一句回答正確？',
    ch('It is at two forty-five in the afternoon.','It is at two forty-five in the morning.','It is at two fifty-four in the afternoon.','It is in two forty-five in the afternoon.'),
    [['判斷時段','p.m. 是中午以後。兩點多是下午。',ch('in the afternoon','in the morning','兩個都可以'),null,'票上的 2:45 p.m. 是一天的哪個時段？'],
     ['選出回答','45 是 forty-five。時間點前面用 at。']],
    [0,'p.m. 為什麼對應 in the afternoon？','p.m. 是中午十二點以後','p.m. 是天亮以後到天黑以前','p.m. 專指下午，不包含晚上','a.m. 是中午以前，p.m. 是中午以後。'],
    ['先看票上是 a.m. 還是 p.m.。','再看分鐘：十位數是 4，個位數是 5。','最後檢查時間點前面的字。'],
    [['ampm',1,'票上寫 p.m.，是中午以後。',0],['digits',2,'分鐘的兩個數字讀反了。票上是 45。'],['prep',3,'幾點幾分是時間點，前面不用 in。']]),
  make(b(8),2,true,'課表寫著 English class 10:20–11:00。用英文字寫時間：English class starts at ___ and ends at ___.',fl(timeWords(10,20),timeWords(11,0)),
    [['寫出開始的時間','10:20 先讀小時 ten，再讀分鐘 twenty。',fl(timeWords(10,20)),null,'第一格：課表上開始的時間，用英文字怎麼寫？'],
     ['填入兩格','11:00 是整點，寫 eleven o\'clock。']],
    [1,'11:00 為什麼要加 o\'clock？','分鐘是 00，表示整點','11 是兩位數','下課時間都要加 o\'clock','o\'clock 只用在整點，放在小時後面。'],
    ['starts 是開始，ends 是結束。看課表的兩個時間。','第一格：先寫小時，再寫分鐘。','第二格的分鐘是 00，是整點。'],
    [['time_order',['twenty ten','eleven o\'clock'],'第一格順序反了。小時要先寫。',0],['teen_ty',['ten twelve','eleven o\'clock'],'twelve 是 12。20 的字尾是 ty。',0],['oclock',['ten twenty','eleven zero'],'整點不讀 zero。在小時後面加表示整點的那個字。']]),
  make(b(9),3,false,'Ken gets up at six forty. He leaves home at seven fifteen. 從起床到出門，經過幾分鐘？寫數字。',minutes(35),
    [['算到七點整','6:40 到 7:00 是 20 分鐘。',{type:'int',value:20},'一小時有 60 分鐘。從 40 分到下一個整點還差多少？','從 six forty 到七點整，經過幾分鐘？寫數字。'],
     ['加上七點以後的分鐘','7:00 到 7:15 是 15 分鐘。20 + 15 = 35。']],
    [0,'為什麼要分成「到七點整」和「七點以後」兩段？','兩個時間的小時不同，中間跨過整點','分鐘不能直接相減，要先換成小時','七點以前和以後的算法不同','跨過整點時，分成兩段算比較不會錯。一小時是 60 分鐘，不是 100 分鐘。'],
    ['先把兩個時間寫成數字：6:40 和 7:15。','先算 6:40 到 7:00。','再加上 7:00 到 7:15。'],
    [['elapsed',25,'不能只用 40 和 15 相減。兩個時間的小時不同，要跨過七點整。',0],['elapsed',75,'不能用 715 減 640。一小時是 60 分鐘，不是 100 分鐘。',0],['elapsed',55,'問的是中間經過多久，不是把兩個分鐘相加。']]),
  make(b(10),3,false,'照時間先後，排出 Lily 的一天。',od('She gets up at six thirty a.m.','She has lunch at twelve ten p.m.','She goes home at four p.m.','She goes to bed at nine thirty p.m.'),
    [['找出最早的一句','只有一句是 a.m.，在中午以前，最早。',ch('gets up 那一句','has lunch 那一句','goes home 那一句'),null,'Lily 起床、吃午餐、回家，哪一件事的時間最早？'],
     ['排出四句','p.m. 的三句照時間排：12:10 剛過中午，最早；再來是 4:00；最後是 9:30。']],
    [1,'twelve ten p.m. 為什麼排在 four p.m. 前面？','p.m. 從中午十二點開始','12 比 4 大，大的數字排前面','十二點多的分鐘數比較小','p.m. 的順序是 12 點多、1 點、2 點…一直到 11 點多。'],
    ['先分成 a.m. 和 p.m. 兩組。a.m. 在前。','p.m. 這一組裡，十二點多是剛過中午。','再照小時由早到晚排。'],
    [['ampm',[0,2,3,1],'十二點十分 p.m. 是剛過中午，比下午四點早。'],['ampm',[1,2,3,0],'a.m. 是中午以前，要排最前面。',0]]),
  make(b(11),3,false,'作息表寫著：Dad｜晚餐｜6:50 p.m.。填入三個字：Dad ___ dinner ___ six ___ in the evening.',fl(['has','eats'],'at','fifty'),
    [['判斷動作要不要變化','主詞 Dad 是一個人，動作要變化：have 變 has。',ch('要變化','不用變化','要加 ing'),null,'主詞是 Dad，「吃」這個動作要不要變化？'],
     ['寫出 50 的英文','50 是幾十，字尾是 ty：fifty。',fl('fifty'),null,'50 的英文怎麼寫？填一個英文字。'],
     ['填入三格','Dad has dinner at six fifty in the evening. 第一格也可以寫 eats。']],
    [0,'第一格為什麼不寫 have？','Dad 是一個人，have 變成 has','dinner 前面的 have 都要寫成 has','晚上的事要用 has，白天用 have','主詞是一個人（不是 I、you）時，have 變成 has。'],
    ['第一格：主詞是一個人。「吃」這個動作要配合主詞。','第二格：後面接幾點。','第三格：50 的字尾是 teen 還是 ty？'],
    [['verb_s',['have','at','fifty'],'主詞 Dad 是一個人。動作要配合主詞變化。',0],['teen_ty',['has','at','fifteen'],'fifteen 是 15。作息表寫的是 50。',1],['prep',['has','in','fifty'],'six fifty 是時間點，前面不用 in。']]),
  make(b(12),3,false,'Tina goes to bed at nine thirty p.m. 她睡了 9 個小時。她幾點起床？',ch('six thirty a.m.','six thirty p.m.','seven thirty a.m.','nine thirty a.m.'),
    [['算到半夜十二點後還剩多久','9:30 p.m. 到半夜 12:00 是 2 小時 30 分。還剩 6 小時 30 分。',ch('還剩 6 小時 30 分','還剩 9 小時','還剩 3 小時 30 分'),null,'睡到半夜十二點時，9 小時的睡眠還剩多久？'],
     ['選出起床時間','半夜 12:00 再過 6 小時 30 分是 6:30。過了半夜是 a.m.。']],
    [1,'起床時間為什麼是 a.m.？','過了半夜十二點，p.m. 變成 a.m.','睡滿 8 小時以後就換成 a.m.','9 加 9 超過 12，超過就寫 a.m.','p.m. 到半夜以前結束。半夜十二點以後是 a.m.。'],
    ['分兩段算：先算到半夜十二點。','再把剩下的時間，從半夜十二點往後加。','過了半夜十二點，a.m. 和 p.m. 會換。'],
    [['ampm',1,'小時算對了。過了半夜十二點以後，就不是 p.m.。'],['elapsed',2,'多算了一小時。先算到半夜十二點，看還剩多久。',0],['elapsed',3,'這是過了 12 小時。題目說睡 9 小時。',0]]),
  make(b(13),3,false,'短文裡有兩句有錯。選出有錯的兩句。',mu([1,3],'I get up at six.','My sister get up at seven.','We eat breakfast at seven twenty.','We go to school in seven fifty.','School starts at eight ten.'),
    [['檢查 My sister 那一句','主詞 My sister 是一個人，get 要加 s。這句有錯。',ch('有錯','正確','無法判斷'),null,'「My sister get up at seven.」這句正確還是有錯？'],
     ['檢查時間前面的字','seven fifty 是時間點，前面要用 at，不是 in。',ch('in 要改成 at','at 要改成 in','都不用改'),null,'in seven fifty 那一句，時間前面的字要不要改？'],
     ['選出有錯的兩句','My sister get up at seven. 和 We go to school in seven fifty. 有錯。']],
    [0,'School starts at eight ten. 的 starts 為什麼有 s？','School 是一樣東西，動作加 s','start 的原形本來就是 starts','後面有時間，動作要加 s','主詞是一個人或一樣東西（不是 I、you）時，動作加 s。'],
    ['每一句檢查兩件事：動作有沒有配合主詞；時間點前面是不是 at。','有一句的主詞是一個人，動作沒有變化。','有一句的時間點前面用錯字。'],
    [['verb_s',[1,4],'School 是一樣東西，starts 加 s 是對的。再檢查每個時間前面的字。',1],['verb_s',[0,3],'主詞是 I，get 不用變化，這句正確。再檢查主詞是一個人的句子。',0],['prep',[1,2],'seven twenty 前面用 at 是對的。再檢查其他時間前面的字。',1]]),
  make(b(14),3,true,'Ben gets up at six fifteen. Joy gets up at six fifty. 哪一個說法正確？',ch('Ben 比 Joy 早 35 分鐘起床','Joy 比 Ben 早 35 分鐘起床','兩個人同時起床','Ben 比 Joy 早 5 分鐘起床'),
    [['把兩個時間寫成數字','fifteen 是 15，fifty 是 50。Ben 是 6:15，Joy 是 6:50。',ch('6:15 和 6:50','6:50 和 6:15','6:15 和 6:15'),null,'Ben 和 Joy 起床的時間，寫成數字各是幾點幾分？'],
     ['比較並選出說法','6:15 比 6:50 早。50 − 15 = 35。']],
    [0,'為什麼要先寫成數字？','兩個字很像，寫成數字才不會比錯','英文的時間不能直接比早晚','題目要求用數字作答','字尾 teen 是十幾，字尾 ty 是幾十。寫成 15 和 50 就容易比較。'],
    ['看兩個分鐘的字尾。','把兩個時間寫成數字再比。','時間的數字比較小，表示比較早。'],
    [['teen_ty',1,'誰早誰晚弄反了。fifteen 是十幾，fifty 是幾十。',0],['teen_ty',2,'這兩個時間不一樣。看分鐘的字尾。',0],['elapsed',3,'分鐘差算錯了。把兩個分鐘寫成數字再相減。']]),
  make(b(15),3,true,'火車時刻表寫著 Taipei 08:10 → Taichung 09:00。填入三個英文字：The train leaves Taipei at ___ ___ a.m. It takes ___ minutes.',fl('eight','ten','fifty'),
    [['算出車程','8:10 到 9:00，60 − 10 = 50 分鐘。',{type:'int',value:50},null,'火車從 Taipei 到 Taichung 要幾分鐘？寫數字。'],
     ['填入三格','出發時間 8:10 是 eight ten。車程 50 分鐘是 fifty。']],
    [0,'車程為什麼用 60 減 10？','一小時 60 分鐘，從 10 分到整點','火車每 60 分鐘開一班，扣掉 10 分','10 是出發的小時，60 是抵達的分鐘','從 8:10 到 9:00，還差 60 − 10 分鐘。'],
    ['leaves 是出發。先看出發時間。','前兩格：先小時，再分鐘。','takes … minutes 是要花幾分鐘。從出發算到抵達。'],
    [['teen_ty',['eight','ten','fifteen'],'車程的分鐘是幾十，字尾不是 teen。',0],['time_order',['ten','eight','fifty'],'出發時間的順序反了。小時要先寫。'],['elapsed',['eight','ten','sixty'],'出發時間是 8:10，不是 8:00。要從 8:10 算起。',0]]),
  make(b(16),3,true,'Joy 寫：I go to school at eight in the morning. Tom 寫：I go to school at eight a.m. 兩句的時間一樣嗎？',
    ch('一樣。a.m. 是中午以前，早上八點就是 8:00 a.m.','不一樣。a.m. 是晚上','不一樣。in the morning 不能和 at 一起用','一樣。a.m. 和 p.m. 可以隨意互換'),
    [['判斷 in the morning 的時段','morning 是早上，在中午以前。',ch('中午以前','中午以後','半夜以前'),null,'in the morning 是一天的哪一段時間？'],
     ['比較兩句','a.m. 也是中午以前。兩句都是早上八點。']],
    [0,'a.m. 和 in the morning 為什麼可以表示同一個時間？','兩個都指中午以前','a.m. 是 morning 的縮寫','兩個都放在句子最後','早上在中午以前，所以早上八點可以寫 8:00 a.m.。'],
    ['先想 in the morning 是一天的哪一段。','再想 a.m. 是中午以前還是以後。'],
    [['ampm',1,'a.m. 是中午以前。晚上要用另一個。',0],['prep',2,'at 帶幾點，in the morning 帶時段，可以放在同一句。'],['ampm',3,'a.m. 和 p.m. 不能互換。互換後相差 12 小時。']]),
  make(b(17),3,false,'朋友回答：I go to bed at ten. 他被問的是哪一個問題？填入兩個字：What ___ do you go ___ bed?',fl('time','to'),
    [['判斷回答的重點','回答說 at ten，是在說幾點。問題問的是時間。',ch('時間','地方','原因'),null,'回答裡的 at ten 是在說什麼？'],
     ['填入兩格','問幾點用 What time。「上床睡覺」是 go to bed。']],
    [0,'怎麼知道問題問的是時間？','回答裡有「at＋幾點」','回答裡有 go to bed','回答的主詞是 I','回答說了做這件事的時間，所以問題是 What time 開頭。'],
    ['看回答：at ten 是在說什麼？','第二格：回答裡的 go 和 bed 中間有一個字。'],
    [['off_question',['day','to'],'day 問的是星期幾。回答說的是幾點。',0],['prep',['time','at'],'「上床睡覺」的說法在回答裡。看 go 和 bed 中間的字。'],['prep',['time','in'],'「上床睡覺」的說法在回答裡。看 go 和 bed 中間的字。']]),
  make(b(18),3,false,'Sam 說：I have piano class at four fifteen. It ends at five o\'clock. 鋼琴課上多久？',ch('45 分鐘','85 分鐘','15 分鐘','10 分鐘'),
    [['把兩個時間寫成數字','four fifteen 是 4:15。five o\'clock 是 5:00。',ch('4:15 和 5:00','4:50 和 5:00','4:15 和 5:15'),null,"four fifteen 和 five o'clock 寫成數字各是幾點幾分？"],
     ['算出經過的時間','4:15 到 5:00，60 − 15 = 45 分鐘。']],
    [1,'為什麼用 60 減 15？','一小時 60 分鐘，從 15 分到整點','鋼琴課一堂固定 60 分鐘，扣掉 15 分','15 是開始的小時，60 是結束的分鐘','從 4:15 到 5:00 沒有超過一小時。差 60 − 15 分鐘。'],
    ['ends 是結束。先把開始和結束的時間寫成數字。','從開始時間算到下一個整點。'],
    [['elapsed',1,'不能用 500 減 415。一小時是 60 分鐘，不是 100 分鐘。'],['elapsed',2,'這是開始時間的分鐘，不是上課的長度。'],['teen_ty',3,'fifteen 是十幾，不是 fifty。開始時間是四點十五分。',0]])
]

// Mix sets: four linked questions each; every question uses a different judgment.
const m = (n,k) => id + '.m' + n + '.q' + k
const links = [0,1,2].map(from => ({from,to:from+1}))
const mix_sets = [
  { id:id+'.m1', version:1, skills:[S], context:'Leo 的星期一：6:30 起床，7:10 吃早餐，7:40 出門，8:00 到學校。', links, items:[
    make(m(1,1),2,false,'Leo 說自己幾點起床。用英文字寫時間：I get up at ___.',fl(timeWords(6,30)),
      [['寫出小時','起床是 6:30。6 的英文是 six。',fl('six'),null,'起床時間的小時，英文怎麼寫？填一個英文字。'],['寫出完整時間','30 是 thirty。小時在前：six thirty。']],
      [1,'30 為什麼不是 thirteen？','30 是幾十，字尾是 ty','thirteen 的字母太多','起床時間不能用 teen','thirteen 是 13。thirty 是 30。'],
      ['起床時間是 6:30。','先寫小時，再寫分鐘。分鐘的字尾是 ty。'],
      [['time_order','thirty six','順序反了。小時要先寫。',0],['teen_ty','six thirteen','thirteen 是 13。30 的字尾是 ty。']]),
    make(m(1,2),2,false,'老師向大家說 Leo 幾點吃早餐。哪一句正確？',ch('Leo eats breakfast at seven ten.','Leo eat breakfast at seven ten.','Leo eats breakfast in seven ten.','Leo eats breakfast at ten seven.'),
      [['判斷動作要不要變化','主詞 Leo 是一個人，eat 要加 s。',ch('要加 s','不用變化','要加 ing'),null,'主詞是 Leo，動作 eat 要不要變化？'],['選出整句','時間點前面用 at。7:10 先讀 seven。']],
      [0,'eat 為什麼要加 s？','Leo 是一個人，不是 I 和 you','早餐只有一份，所以動作加 s','句子裡有時間，動作就加 s','說別人平常固定做的事，主詞是一個人時，動作加 s。'],
      ['檢查三個地方：動作、時間前面的字、時間的順序。','主詞是 Leo 一個人。'],
      [['verb_s',1,'主詞 Leo 是一個人。動作要配合主詞變化。',0],['prep',2,'seven ten 是時間點，前面不用 in。'],['time_order',3,'時間的順序反了。吃早餐是 7:10。']]),
    make(m(1,3),2,false,'Leo 從出門到抵達學校，經過幾分鐘？寫數字。',minutes(20),
      [['找出兩個時間','出門 7:40，到學校 8:00。',ch('7:40 和 8:00','7:10 和 8:00','6:30 和 7:40'),null,'Leo 出門和到學校的時間各是幾點幾分？'],['算出經過的分鐘','7:40 到 8:00，60 − 40。']],
      [1,'為什麼用 60 減 40？','一小時 60 分鐘，從 40 分到整點','40 是出門的小時，60 是到校的分鐘','學校規定 60 分鐘內要到','從 7:40 到 8:00，還差 60 − 40 分鐘。'],
      ['出門和到學校各是幾點？','從出門的時間算到下一個整點。'],
      [['elapsed',60,'不能用 800 減 740。一小時是 60 分鐘，不是 100 分鐘。'],['fact',50,'這是從吃早餐算起。題目問的是從出門算起。',0]]),
    make(m(1,4),3,false,'同學 Amy 比 Leo 晚 15 分鐘到學校。填入兩個英文字：Amy gets to school at ___ ___.',fl('eight','fifteen'),
      [['算出 Amy 到學校的時間','Leo 8:00 到學校。8:00 再過 15 分鐘是 8:15。',ch('8:15','7:45','8:50'),null,'Amy 到學校的時間，用數字寫是幾點幾分？'],['填入兩格','8 是 eight。15 是十幾，字尾是 teen：fifteen。']],
      [0,'「晚 15 分鐘」為什麼用加的？','比較晚，時間要往後','15 比 8 大','Amy 走得比較快','晚到表示時間在後面，所以往後加 15 分鐘。'],
      ['先找 Leo 到學校的時間。','比較晚，所以時間往後。','分鐘是十幾，字尾是 teen。'],
      [['teen_ty',['eight','fifty'],'fifty 是 50。這裡的分鐘是十幾。'],['elapsed',['seven','forty-five'],'晚到是時間往後，不是往前。',0],['time_order',['fifteen','eight'],'順序反了。小時要先寫。']])
  ]},
  { id:id+'.m2', version:1, skills:[S], context:'圖書館公告：Open 9:00 a.m.｜Close 5:30 p.m.｜Story time 2:15 p.m.–3:00 p.m.', links, items:[
    make(m(2,1),2,false,'圖書館幾點開門？',ch('nine o\'clock in the morning','nine o\'clock in the evening','five thirty in the afternoon','nine thirty in the morning'),
      [['找出開門的時間','Open 是開門。公告寫 9:00 a.m.。',ch('9:00 a.m.','5:30 p.m.','2:15 p.m.'),null,'公告上，圖書館開門的時間是哪一個？'],['選出說法','9:00 是整點，用 o\'clock。a.m. 是早上。']],
      [0,'怎麼知道要看 Open 那一項？','Open 的意思是開門','Open 後面是 a.m.，a.m. 就是開門','Open 後面的時間最早','Open 是開門，Close 是關門。'],
      ['Open 是開門，Close 是關門。','開門時間的分鐘是 00。','a.m. 是中午以前。'],
      [['ampm',1,'公告寫 a.m.，是中午以前。'],['fact',2,'這是 Close 的時間。題目問開門。',0],['digits',3,'開門時間的分鐘是 00，是整點。']]),
    make(m(2,2),2,false,'故事時間幾點開始？用英文字寫時間：It starts at ___ p.m.',fl(timeWords(2,15)),
      [['找出開始的時間','Story time 2:15 p.m.–3:00 p.m.，前面的 2:15 是開始。',ch('2:15','3:00','5:30'),null,'公告上，故事時間開始的時間是哪一個？'],['寫出時間','2 是 two。15 是十幾：fifteen。']],
      [0,'為什麼看「–」前面的時間？','「–」前面是開始，後面是結束','公告只看每一項的第一個時間','後面的時間是下一場的開始','2:15–3:00 表示從 2:15 到 3:00。'],
      ['Story time 那一項有兩個時間。前面的是開始。','先寫小時，再寫分鐘。分鐘是十幾。'],
      [['teen_ty','two fifty','fifty 是 50。公告寫 15，字尾是 teen。'],['fact','three o\'clock','這是結束的時間。題目問開始。',0],['time_order','fifteen two','順序反了。小時要先寫。']]),
    make(m(2,3),2,false,'故事時間一共幾分鐘？寫數字。',minutes(45),
      [['選出算式','故事時間從 2:15 到 3:00。從 15 分到整點，用 60 減。',ch('60 − 15','300 − 215','15 + 0'),null,'要算故事時間的長度，該用哪一個算式？'],['寫出分鐘數','60 − 15 就是故事時間的長度。']],
      [0,'為什麼不能用 300 減 215？','一小時是 60 分鐘，不是 100 分鐘','300 和 215 是時間，時間不能相減','要先把 p.m. 換成 24 小時制才能減','時間每 60 分鐘進位一次，不能當成一般的三位數相減。'],
      ['開始是 2:15，結束是 3:00。','從 2:15 算到下一個整點。'],
      [['elapsed',85,'不能用 300 減 215。一小時是 60 分鐘，不是 100 分鐘。',0],['elapsed',15,'這是開始時間的分鐘，不是故事時間的長度。',0]]),
    make(m(2,4),3,false,'Mia 在 five forty p.m. 到圖書館。她進得去嗎？原因是什麼？',
      ch('進不去。圖書館五點三十分關門，她晚了十分鐘','進得去。圖書館五點四十分才關門','進不去。圖書館早上才開門，下午不開','進得去。p.m. 是早上，圖書館剛開門'),
      [['把 Mia 到的時間寫成數字','five forty p.m. 是下午 5:40。',ch('下午 5:40','下午 5:14','早上 5:40'),null,'five forty p.m. 寫成數字是什麼時間？'],['和關門時間比較','Close 是 5:30 p.m.。5:40 比 5:30 晚。']],
      [1,'為什麼要和 Close 的時間比？','下午到圖書館，要看關門了沒有','Close 的時間比 Open 晚','Close 寫在公告的中間','進不進得去，要看到的時候是不是在開門和關門之間。'],
      ['先把 five forty p.m. 寫成數字。','找公告上關門的時間。','比較哪一個時間比較晚。'],
      [['teen_ty',1,'關門時間是 5:30。forty 是 40，比 30 晚。'],['fact',2,'公告寫開到下午 5:30，下午有開。',0],['ampm',3,'p.m. 是中午以後，不是早上。',0]])
  ]},
  { id:id+'.m3', version:1, skills:[S], context:'Nina 寫了一篇作息短文，裡面有錯：(1) I get up at six fifty. (2) My mom get up at six. (3) We eat breakfast in seven fifteen. (4) I go to school at seven forty. (5) I go to bed at nine thirty.', links, items:[
    make(m(3,1),2,false,'先找出文法有錯的 2 句。',mu([1,2],'第 (1) 句','第 (2) 句','第 (3) 句','第 (4) 句','第 (5) 句'),
      [['檢查第 (2) 句','主詞 My mom 是一個人，get 要加 s。有錯。',ch('有錯','正確','無法判斷'),null,'第 (2) 句「My mom get up at six.」正確還是有錯？'],['選出全部有錯的句子','第 (2) 句動作沒有加 s。第 (3) 句時間點前面用了 in。']],
      [0,'第 (1) 句的 get 為什麼不用加 s？','主詞是 I','時間比較早','句子在最前面','主詞是 I 的時候，動作不變。'],
      ['每一句檢查動作有沒有配合主詞。','再檢查時間點前面是不是 at。','一共有兩句有錯。'],
      [['verb_s',[0,2],'第 (1) 句主詞是 I，動作不用變，是正確的。再檢查主詞是一個人的句子。',0],['prep',[1,3],'第 (4) 句時間點前面用 at，是正確的。再檢查每個時間前面的字。'],['prep',[1,4],'第 (5) 句時間點前面用 at，是正確的。再檢查每個時間前面的字。']]),
    make(m(3,2),2,false,'改第 (2) 句，填入一個字：My mom ___ up at six.',fl('gets'),
      [['判斷動作要不要變化','主詞 My mom 是一個人，動作要變化。',ch('要變化','不用變化','要加 ing'),null,'主詞是 My mom，動作 get 要不要變化？'],['寫出動作','get 加 s。']],
      [0,'My mom 為什麼和 I 的動作寫法不同？','My mom 是一個人，不是 I 和 you','My mom 是大人，大人的動作要加 s','My mom 有兩個字，兩個字的主詞加 s','主詞是 he、she 或一個人時，動作加 s。'],
      ['主詞是一個人（不是 I、you）。','在原來的動作後面加一個字母。'],
      [['verb_s','get','主詞是 My mom 一個人。動作要配合主詞變化。',0],['verb_s','getting','這句說的是每天固定的事，不用加 ing。',0]]),
    make(m(3,3),2,false,'改第 (3) 句，填入一個字：We eat breakfast ___ seven fifteen.',fl('at'),
      [['判斷後面是時間點或時段','seven fifteen 是幾點幾分，是時間點。',ch('時間點','時段','地方'),null,'空格後面的 seven fifteen 是時間點、時段，還是地方？'],['寫出這個字','時間點前面用 at。']],
      [0,'這裡為什麼不能用 in？','in 用在早上、下午這種時段','in 只用在地方，不能用在時間','in 後面一定要接 the','in the morning 是時段。幾點幾分是時間點。'],
      ['看空格後面是幾點幾分，還是一段時間。','幾點幾分是一個時間點。'],
      [['prep','in','seven fifteen 是時間點，不是時段。',0],['prep','on','on 用在星期幾，例如 on Monday。這裡是幾點幾分。',0]]),
    make(m(3,4),3,false,'Nina 想在第 (5) 句加上時段。她是晚上睡覺。哪一句正確？',
      ch('I go to bed at nine thirty p.m.','I go to bed at nine thirty a.m.','I go to bed in nine thirty p.m.','I go to bed at nine thirteen p.m.'),
      [['判斷 a.m. 或 p.m.','晚上在中午以後，用 p.m.。',ch('p.m.','a.m.','兩個都可以'),null,'晚上睡覺的時間要用 a.m. 還是 p.m.？'],['選出整句','時間點前面用 at。30 是 thirty。']],
      [0,'晚上為什麼用 p.m.？','晚上在中午十二點以後、半夜以前','p.m. 的 p 代表睡覺的時段','九點以後一律寫 p.m.','p.m. 是中午十二點到半夜以前。'],
      ['晚上是中午以前還是以後？','再檢查時間點前面的字和分鐘的字尾。'],
      [['ampm',1,'a.m. 是中午以前。Nina 是晚上睡覺。',0],['prep',2,'nine thirty 是時間點，前面不用 in。'],['teen_ty',3,'thirteen 是 13。原來的句子是三十分。']])
  ]}
]

export const unit = {
  id, subject:'english', grade:6, title:'時間與每日作息', task_line:'用英文讀寫時間，說出一天的作息。',
  codes:['B-Ⅲ-2','Ad-Ⅲ-2'].map(code => ({code,note:'編碼待與官方領綱核對'})), grade_note:'年級為本專案安排',
  skills, concept, templates, bank, passages:[], mix_sets
}
