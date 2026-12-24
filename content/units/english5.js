// Unit english5: introduce yourself and your family (be verbs, possessives, family words).
const id = 'english5'
const S = id + '.s1'
const skills = [{
  id:S, name:'be 動詞與家人句型', requires:[],
  difficulty_note:{up:'從一句話進到多句短文、親屬推理和說明原因。',down:'先練習只有一個主詞、一個空格的句子。'}
}]

// Answer spec helpers. The first option of ch() is the correct one; od() lists options in the correct order.
const ch = (...options) => ({type:'choice',value:0,options})
const fl = (...cells) => ({type:'fill',blanks:cells.map(c => {
  const [value,...accept] = [c].flat()
  return accept.length ? {value,accept} : {value}
})})
const od = (...options) => ({type:'order',value:options.map((_,i)=>i),options})
const mu = (value,...options) => ({type:'multi',value,options})

// Error types shared by this unit: code -> label shown to the adult view.
const E = {
  be_i:'be 動詞沒有配 I', be_one:'單數主詞用錯 be 動詞', be_many:'沒有數主詞的人數',
  poss:'主詞和所有格弄混', kin:'親屬稱呼的輩分或性別弄錯', word_order:'字的順序排錯',
  partial:'只找到一部分', fact:'內容和資料不符', reason:'說明的原因不對'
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

const card = (n,title,body,steps,prompt,options,explain) => ({
  id:id+'.c'+n, title, body, ...(steps ? {steps} : {}),
  check:{prompt,options:options.map(([text,why]) => ({text,why})),answer:0,explain}
})
const concept = [
  card(1,'be 動詞是什麼',
    ['英文說「誰是什麼」時，主詞後面要放 be 動詞。','be 動詞有三個：am、is、are，意思像中文的「是」。','例如 I am Amy. 就是「我是 Amy」。中文有時省略「是」，英文不能省。'],
    null,
    '中文說「她十歲」，沒有「是」。英文要怎麼說？',
    [['She is ten.','英文不能省略 be 動詞，She 配 is。'],['She ten.','少了 be 動詞。英文句子不能省略它。'],
     ['Is ten.','少了主詞 She。英文句子要先說是誰。'],['She ten is.','be 動詞要放在主詞後面，不是句子最後。']],
    '英文句子要有主詞和 be 動詞：She is ten.'),
  card(2,'為什麼有三個 be 動詞',
    ['用哪一個 be 動詞，要看主詞，也就是句子在說誰。','I 配 am。一個人或一樣東西配 is。you 和兩個人以上配 are。','主詞換了，be 動詞就要跟著換。'],
    ['找主詞：句子在說誰？','數人數：是 I、一個人，還是兩個人以上？','選 be 動詞：I 用 am，一個用 is，you 或多個用 are。'],
    'My mom and dad are teachers. 這句為什麼用 are？',
    [['主詞 My mom and dad 是兩個人','兩個人以上配 are。'],['句子最後的 teachers 有 s','be 動詞看主詞，不是看句子最後的字。'],
     ['主詞裡有 My','My 是「我的」，不決定 be 動詞。'],['dad 離空格最近，dad 配 are','dad 一個人配 is。這裡要把 mom 和 dad 合起來數。']],
    'be 動詞跟著主詞。主詞是 mom 和 dad 兩個人，所以用 are。'),
  card(3,'從頭做一次：介紹姊姊',
    ['你要向新同學介紹十二歲的姊姊 Lily。','先用 This is 指出這個人，再用 She is 說她的事。','介紹女生用 She，介紹男生用 He。每一句都有 be 動詞。'],
    ['指出人：This is my sister, Lily.','說年紀：She is twelve years old.','說身分：She is a student.'],
    '接著要說哥哥 Sam 十四歲。哪一句對？',
    [['He is fourteen years old.','Sam 是男生，用 He。一個人配 is。'],['She is fourteen years old.','Sam 是哥哥，是男生，不用 She。'],
     ['He are fourteen years old.','He 是一個人，不配 are。'],['This is fourteen years old.','This is 用來指出人。說他的年紀要用 He 開頭。']],
    '說一位男生的事用 He is 開頭。'),
  card(4,'最常見的錯：He 和 His',
    ['He 是「他」，當主詞，後面接 be 動詞。','His 是「他的」，後面一定接名詞，例如 his mom。','I 和 My、She 和 Her 也是這樣分。看空格後面是什麼字，就能分辨。'],
    ['看空格後面的字。','後面是名詞（name、mom）：用 My、His、Her。','後面是 am、is、are：用 I、He、She。'],
    '___ name is Ken. 空格要填 His，不填 He。原因是什麼？',
    [['空格後面是名詞 name，要用「他的」','name 是名詞，前面用 His 說明是誰的名字。'],['Ken 是男生，男生都用 His','男生可以用 He 或 His，要看後面的字。'],
     ['He 不能放在句子開頭','He 可以放在開頭，例如 He is Ken.'],['句子裡有 is，is 前面要用 His','is 前面是 name。His 是配後面的名詞 name。']],
    'His 後面接名詞。He 後面接 be 動詞。'),
  card(5,'什麼時候用這些句子',
    ['認識新朋友、介紹家人、看全家照片時都會用到。','說名字、年紀、身分、和誰是什麼關係，都用「主詞＋be 動詞」。','uncle 是和爸媽同一輩的男性長輩，例如叔叔、舅舅等。aunt 是女性長輩，例如阿姨、姑姑等。cousin 是堂表兄弟姊妹。'],
    null,
    '下面哪一件事，可以用「主詞＋be 動詞」來說？',
    [['說爺爺七十歲','年紀用 be 動詞：My grandpa is seventy.'],['說爺爺每天散步','散步是動作，要用動作的動詞 walks。'],
     ['說爺爺喜歡喝茶','喜歡要用動詞 likes，不是 be 動詞。'],['說爺爺會游泳','會做某件事要用 can。']],
    '年紀、名字、身分、關係，用 be 動詞來說。')
]

// Template data: [subject, be verb, kind index, hint]. Complements fit both one person and many.
const SUBJECTS = [
  ['I','am',0,'I 是說話的人自己。'],['You','are',2,'You 是聽你說話的人。'],['He','is',1,'He 是一位男生。'],
  ['She','is',1,'She 是一位女生。'],['My mom','is',1,'My mom 是一個人。'],['My brother','is',1,'My brother 沒有 s，是一個人。'],
  ['Uncle Bob','is',1,'Uncle Bob 是一個人。'],['We','are',2,'We 是「我們」，兩個人以上。'],['They','are',2,'They 是「他們」，兩個人以上。'],
  ['My parents','are',2,'My parents 是爸爸和媽媽兩個人。'],['Tom and I','are',2,'Tom and I 是兩個人，不是只有 I。'],
  ['My sisters','are',2,'My sisters 有 s，是兩個人以上。'],['Amy and Ben','are',2,'Amy and Ben 是兩個人。']
]
const PLACES = ['at home','happy today','in the park','very tall','in the kitchen','from Taiwan']
const KINDS = ['I（說話的人自己）','一個人','you 或兩個人以上']
const WRONG_BE = {
  am:['be_i','am 只配單獨的 I。'], is:['be_one','is 配一個人或一樣東西。'], are:['be_many','are 配 you 或兩個人以上。']
}
// Template data: [owner, relative, answer, accept, generation index, zh text, errors]
const KIN = [
  ["mom's",'sister','aunt',[],0,'媽媽的姊妹','uncle'],["mom's",'brother','uncle',[],0,'媽媽的兄弟','aunt'],
  ["dad's",'sister','aunt',[],0,'爸爸的姊妹','uncle'],["dad's",'brother','uncle',[],0,'爸爸的兄弟','aunt'],
  ["mom's",'mother','grandma',['grandmother'],1,'媽媽的媽媽','grandpa'],["mom's",'father','grandpa',['grandfather'],1,'媽媽的爸爸','grandma'],
  ["dad's",'mother','grandma',['grandmother'],1,'爸爸的媽媽','grandpa'],["dad's",'father','grandpa',['grandfather'],1,'爸爸的爸爸','grandma'],
  ["aunt's",'son','cousin',[],2,'阿姨或姑姑的兒子','brother'],["aunt's",'daughter','cousin',[],2,'阿姨或姑姑的女兒','sister'],
  ["uncle's",'son','cousin',[],2,'叔叔或舅舅的兒子','brother'],["uncle's",'daughter','cousin',[],2,'叔叔或舅舅的女兒','sister']
]
const GENERATIONS = ['和爸媽同一輩','比爸媽高一輩','和我同一輩']

const templates = [
  { id:id+'.s1.t1', version:1, skill:S, difficulty:1, transfer:false, themeable:false,
    gen(rng) {
      const [subject,be,kind,hint] = rng.pick(SUBJECTS), place = rng.pick(PLACES)
      const wrong = ['am','is','are'].filter(v => v !== be)
      return { params:{subject,place}, ...make(id+'.s1.t1',1,false,
        `填入 be 動詞（am、is、are 選一個）：${subject} ___ ${place}.`, fl(be),
        [['判斷主詞是哪一種',`主詞是 ${subject}。${hint}`,{type:'choice',value:kind,options:KINDS},null,`主詞 ${subject} 屬於下面哪一種？`],
         ['選出 be 動詞',`${KINDS[kind]}配 ${be}，所以寫 ${subject} ${be} ${place}.`,null,'照主詞的種類，從三個 be 動詞裡選一個。']],
        [0,'為什麼要先看主詞？','be 動詞要跟著主詞變','be 動詞要跟著空格後面的字變','主詞的第一個字母決定 be 動詞',
         `am、is、are 意思相同。用哪一個，由主詞 ${subject} 決定。`],
        ['先找出句子在說誰。',hint],
        wrong.map(v => [WRONG_BE[v][0],v,`${WRONG_BE[v][1]}這句的主詞是 ${subject}。${hint}`,0])) }
    } },
  { id:id+'.s1.t2', version:1, skill:S, difficulty:2, transfer:false, themeable:false,
    gen(rng) {
      const [owner,relative,answer,accept,level,zh,swap] = rng.pick(KIN)
      return { params:{owner,relative}, ...make(id+'.s1.t2',2,false,
        `填入一個家人稱呼：My ${owner} ${relative} is my ___.`, fl([answer,...accept]),
        [['判斷這個人的輩分',`${zh}，${GENERATIONS[level]}。`,{type:'choice',value:level,options:GENERATIONS},null,`「My ${owner} ${relative}」說的這個人是哪一輩？`],
         ['寫出英文稱呼',`${GENERATIONS[level]}，${relative} 是${/sister|mother|daughter/.test(relative)?'女生':'男生'}，英文稱呼是 ${answer}。`]],
        [0,'為什麼要先判斷輩分？','輩分不同，英文稱呼就不同','英文稱呼只看是爸爸那邊還是媽媽那邊','只要知道是男生或女生，就能決定稱呼',
         '英文不分爸爸那邊或媽媽那邊，但是分輩分。aunt、uncle 和爸媽同輩；grandma、grandpa 高一輩；cousin 和我同輩。'],
        [`先用中文想：${zh}，我要怎麼叫他？`,'再想這個人是哪一輩。是男生還是女生？'],
        [['kin',swap,level===2 ? `${swap} 是同一個爸媽生的。${zh}是親戚的孩子，稱呼不同。` : `性別弄反了。${relative} 是${/sister|mother/.test(relative)?'女生':'男生'}。`,1],
         ['kin',relative,`${relative} 是題目裡已經有的字。題目問的是：${zh}，我要怎麼叫他？`,0]]) }
    } }
]

const b = n => S + '.b' + n
const bank = [
  make(b(1),1,false,'把字排成正確的句子，介紹奶奶。',od('This','is','my','grandma.'),
    [['找出開頭的字','介紹眼前的人，用 This 開頭。',ch('This','my','grandma.'),null,'這個句子的第一個字是哪一個？'],
     ['排出整句','This 後面接 be 動詞 is，再接 my grandma。']],
    [1,'為什麼 is 排在 This 後面？','be 動詞要緊接在主詞後面','This 是大寫開頭，大寫的字後面都接 is','my 後面不能接名詞','英文句子的順序是「主詞＋be 動詞＋其他」。This 是主詞。'],
    ['開頭的字第一個字母是大寫。','主詞後面先放 be 動詞。','my 要緊接在家人稱呼前面。'],
    [['word_order',[0,2,1,3],'be 動詞要緊接在主詞後面，不是放在 my 後面。'],['word_order',[2,3,1,0],'句子開頭的字第一個字母是大寫。先找出它。',0]]),
  make(b(2),1,false,'你要說「我的名字是 Amy」。選出正確的句子。',ch('My name is Amy.','I name is Amy.','My name am Amy.','Me name is Amy.'),
    [['選出 name 前面的字','name 是名詞。名詞前面用「我的」My。',ch('My','I','Me'),null,'句子裡 name 前面要放哪一個字？'],
     ['選出整句','主詞是 My name，是一樣東西，be 動詞用 is。']],
    [0,'name 前面為什麼用 My？','name 是名詞，前面用所有格','My 要放在句子開頭','I 後面只能接 am','My 是「我的」，後面接名詞。I 是「我」，後面接 am。'],
    ['先看 name 前面要放「我」還是「我的」。','再看主詞。主詞是「我的名字」，不是「我」。'],
    [['poss',1,'I 是「我」。name 是名詞，前面要用「我的」。',0],['be_i',2,'am 只配 I。這句的主詞是 My name，是一樣東西。'],['poss',3,'Me 不能放在名詞前面表示「我的」。',0]]),
  make(b(3),2,false,'找出錯字：Tom and I am classmates. 哪一個字要改？',ch('am','Tom','and','classmates'),
    [['數主詞有幾個人','主詞是 Tom and I，一共兩個人。',ch('兩個人','一個人','沒有主詞'),null,'這句的主詞一共有幾個人？'],
     ['找出要改的字','兩個人要配 are，所以 be 動詞那個字要改。']],
    [0,'為什麼要把 Tom 和 I 合起來數？','and 把兩個人連成一個主詞','句子開頭的名字都要和下一個字合起來數','I 單獨出現時不能當主詞，要加一個人','and 前後的人合起來是主詞。主詞是兩個人，be 動詞用 are。'],
    ['先找主詞。主詞不是只有 I。','數一數 and 連起來的一共幾個人。','再檢查 be 動詞有沒有配合人數。'],
    [['be_many',1,'Tom 是人名，沒有錯。檢查 be 動詞有沒有配合兩個人。'],['be_many',2,'and 用來連接兩個人，沒有錯。檢查 be 動詞。'],['be_many',3,'兩個人用 classmates 是對的。檢查 be 動詞。']]),
  make(b(4),2,false,'填入兩個字：This is my uncle. ___ name ___ Bob.',fl('His','is'),
    [['判斷第一格的種類','第一格後面是名詞 name，要用所有格。',ch('所有格（誰的）','主詞（誰）','be 動詞'),null,'第一格要填哪一種字？'],
     ['填入兩格','uncle 是男生，用 His。主詞 His name 是一樣東西，be 動詞用 is。']],
    [0,'第一格為什麼不填 He？','後面是名詞 name，要用「他的」','uncle 是長輩，不用 He','He 只用在說過名字的人','He 後面接 be 動詞。名詞 name 前面要用所有格 His。'],
    ['第一格：看後面的字是不是名詞。','uncle 是男生還是女生？','第二格：主詞是「他的名字」，是一樣東西。'],
    [['poss',['He','is'],'第一格後面是名詞 name。要用「他的」，不是「他」。',0],['kin',['Her','is'],'uncle 是叔叔、舅舅等男性長輩。'],['be_one',['His','are'],'主詞是 His name，是一樣東西，不配 are。']]),
  make(b(5),2,false,'選出 3 個正確的句子。',mu([0,1,4],'We are cousins.','My dad is a cook.','You is my friend.','Her are ten.','I am eleven.'),
    [['檢查 You is my friend.','You 要配 are，這句有錯。',ch('有錯','正確','無法判斷'),null,'「You is my friend.」這句正確還是有錯？'],
     ['檢查 Her are ten.','Her 是「她的」，不能當主詞。要寫 She is ten.',ch('有錯','正確','無法判斷'),null,'「Her are ten.」這句正確還是有錯？'],
     ['選出全部正確的句子','We 配 are，My dad 配 is，I 配 am。這三句正確。']],
    [1,'Her are ten. 錯在哪裡？','Her 不能當主詞，一個人也不配 are','ten 是數字，數字前面不能用 are','Her 是女生，女生的句子要用 is 開頭','主詞要用 She。She 是一個人，配 is。'],
    ['每一句都先找主詞。','檢查主詞和 be 動詞是不是一組。','再檢查主詞是不是用了「誰的」那種字。'],
    [['be_many',[0,1,2],'You 不配 is。主詞是 I 的那一句才正確。',0],['poss',[0,1,3],'Her 是「她的」，不能當主詞。主詞是 I 的那一句才正確。',1],['be_many',[0,2,4],'You 不配 is。再檢查主詞是 My dad 的那一句。',0]]),
  make(b(6),2,false,'My sisters are tall. 這句為什麼用 are？',ch('sisters 是兩個人以上','主詞裡有 My，My 配 are','tall 是形容詞，形容詞前面用 are','句子在說女生'),
    [['找出主詞','主詞是 My sisters。',ch('My sisters','tall','are'),null,'「My sisters are tall.」的主詞是哪一個？'],
     ['說明原因','sisters 字尾有 s，是兩個人以上，所以用 are。']],
    [1,'怎麼知道 sisters 是兩個人以上？','名詞字尾加了 s','前面有 My','後面有 tall','sister 是一個姊妹。加 s 變成 sisters，表示兩個以上。'],
    ['be 動詞看主詞。先找主詞。','看主詞的名詞字尾有沒有 s。'],
    [['reason',1,'My 是「我的」，不決定 be 動詞。看 My 後面的名詞。'],['reason',2,'be 動詞看主詞，不是看後面的形容詞。'],['reason',3,'男生女生不影響 be 動詞。要看人數。']]),
  make(b(7),2,true,'介紹寵物，填入兩個字：My dog ___ three years old. ___ name is Lucky.',fl('is',['Its','His','Her']),
    [['數主詞','My dog 是一隻狗，算一個。',ch('一個','兩個以上','是說話的人自己'),null,'第一句的主詞 My dog 是一個還是兩個以上？'],
     ['填入兩格','一個配 is。第二格後面是名詞 name，用所有格 Its（牠的）。把狗當家人時也可以寫 His 或 Her。']],
    [0,'My dog 為什麼和 My mom 用同一個 be 動詞？','都是單數：一個人或一隻動物','都是家人，用同一個字','都用 My 開頭','動物和東西也照數量選 be 動詞。一隻狗是單數。'],
    ['第一格：主詞是幾隻狗？','第二格：後面的 name 是名詞。','名詞前面要放表示「誰的」的字。'],
    [['be_many',['are','Its'],'My dog 只有一隻，不配 are。',0],['poss',['is','It'],'第二格後面是名詞 name。要用表示「牠的」的字。'],['poss',['is','It\'s'],'It\'s 是 It is 的縮寫。這一格要用表示「牠的」的字，沒有撇號。'],['be_i',['am','Its'],'am 只配 I。這句的主詞是 My dog。',0]]),
  make(b(8),2,true,'學生證寫著：Name: Lin Mei｜Age: 11｜School: Sunny School。Mei 自我介紹。哪一句和學生證相符，文法也正確？',
    ch('I am eleven years old.','I am twelve years old.','I is eleven years old.','My am Mei.'),
    [['找出學生證上的年紀','Age 是年紀，寫 11，英文是 eleven。',ch('eleven','twelve','ten'),null,'學生證上 Mei 的年紀，用英文怎麼說？'],
     ['選出相符又正確的句子','主詞 I 配 am，年紀是 eleven。']],
    [1,'I is eleven years old. 為什麼不能選？','內容對，但是 I 不配 is','年紀寫錯了','eleven 後面不能接 years old','這句的年紀和學生證相符，但是 I 要配 am。內容和文法都要對。'],
    ['先看 Age 那一欄的數字。','去掉年紀不符的句子。','剩下的句子，檢查主詞和 be 動詞。'],
    [['fact',1,'學生證的 Age 是 11，不是 12。',0],['be_i',2,'年紀對了，但是主詞 I 的 be 動詞不對。'],['poss',3,'My 是「我的」，後面要接名詞，不能直接接 be 動詞。']]),
  make(b(9),2,true,'介紹阿姨的職業。把字排成正確的句子。',od('My aunt','is','a','nurse.'),
    [['找出主詞','句子在說阿姨，主詞是 My aunt。',ch('My aunt','nurse.','a'),null,'這個句子的主詞是哪一個？'],
     ['排出整句','主詞後面接 is，再接 a nurse（一位護理師）。']],
    [1,'a 為什麼排在 nurse 前面？','a 是「一位」，要緊接在職業前面','a 是 be 動詞的一部分，跟在 is 後面','a 用來連接主詞和後面的名詞','職業是可以數的名詞。一個人的職業前面加 a。'],
    ['開頭是句子在說的那個人。','主詞後面先放 be 動詞。','最後的字後面有句點。'],
    [['word_order',[0,2,1,3],'be 動詞要緊接在主詞後面。a 要緊接在職業前面。'],['word_order',[2,3,1,0],'主詞是阿姨，要放在最前面。',0]]),
  make(b(10),2,true,'句子 He is my brother. 把 He 換成 They（兩個人）。整句要變成哪一句？',
    ch('They are my brothers.','They is my brothers.','They are my brother.','They am my brothers.'),
    [['選出 They 的 be 動詞','They 是兩個人以上，配 are。',ch('are','is','am'),null,'主詞 They 要配哪一個 be 動詞？'],
     ['選出整句','兩個人，所以 brother 也要加 s 變成 brothers。']],
    [1,'brother 為什麼要加 s？','They 是兩個人，兄弟也是兩個','They 後面的每個字都要加 s','my 後面的名詞都要加 s','主詞變成兩個人，後面說的身分也要是兩個：brothers。'],
    ['主詞換了，先換 be 動詞。','再看後面的名詞：現在是幾個兄弟？'],
    [['be_many',1,'They 是兩個人以上，不配 is。',0],['be_many',2,'be 動詞對了。兩個人，brother 要改成複數。'],['be_i',3,'am 只配 I。',0]]),
  make(b(11),2,true,'視訊時朋友問：Who is she? 你要回答「她是我的阿姨」。填入兩個字：___ ___ my aunt.',fl('She','is'),
    [['判斷第一格的種類','第一格後面要接 be 動詞，所以用主詞。',ch('主詞（誰）','所有格（誰的）','家人稱呼'),null,'第一格要填哪一種字？'],
     ['填入兩格','阿姨是女生，主詞用 She。一個人配 is。']],
    [0,'第一格為什麼不填 Her？','這一格是主詞，後面接 be 動詞','Her 只能用在問句','aunt 是長輩，不能用 Her','Her 是「她的」，後面接名詞。這裡後面接 be 動詞，要用 She。'],
    ['問句問的是 she。回答時也用同一個人當主詞。','第一格後面不是名詞。','第二格：主詞是一個人。'],
    [['poss',['Her','is'],'Her 是「她的」，後面要接名詞。這一格是主詞。',0],['kin',['He','is'],'aunt 是阿姨、姑姑等女性長輩。'],['be_one',['She','are'],'主詞是一個人，不配 are。']]),
  make(b(12),2,true,'哪一句和「His name is Ken.」意思相同，文法也正確？',ch('He is Ken.','His is Ken.','He name is Ken.','Ken is his.'),
    [['判斷新句子的主詞','不說「他的名字」，改說「他」，主詞用 He。',ch('He','His','Ken'),null,'新句子要用「他」當主詞。「他」的英文是哪一個字？'],
     ['選出句子','He 後面直接接 be 動詞 is，再接名字。']],
    [0,'換一種說法時，為什麼 His 要改成 He？','後面沒有名詞了，要用主詞','句子變短，要換成比較短的字','His 只能用在第二次提到的人','His 後面一定接名詞。拿掉 name 之後，就要用主詞 He。'],
    ['「他的名字是 Ken」也可以說成「他是 Ken」。','「他」當主詞時，用哪一個字？'],
    [['poss',1,'His 後面要接名詞。這句沒有名詞。',0],['poss',2,'name 是名詞。名詞前面要用「他的」，不是「他」。',0],['fact',3,'這句是「Ken 是他的」，意思不同。']]),
  make(b(13),3,false,'填入三個字：This is my family. My dad ___ a doctor. My mom and I ___ at home today. ___ are happy.',fl('is','are','We'),
    [['數第二格那一句的主詞','My mom and I 是兩個人。',ch('兩個人','只有 I 一個人','只有 mom 一個人'),null,'第二格那一句的主詞一共有幾個人？'],
     ['判斷第三格代替誰','第三格代替 My mom and I，裡面有說話的人，用 We。',ch('We','They','I'),null,'第三格要用哪一個字代替 My mom and I？'],
     ['填入三格','My dad 一個人配 is。My mom and I 兩個人配 are。媽媽和我合起來是 We。']],
    [1,'第三格為什麼用 We，不用 They？','這兩個人包含說話的人自己','They 只指三個人以上','They 用在外人','包含「我」的一群人用 We。不包含「我」才用 They。'],
    ['每一格都先找主詞。','第二格：and 連起來一共幾個人？','第三格：媽媽和「我」合起來，要用哪一個字代替？'],
    [['be_i',['is','am','We'],'主詞不是只有 I，還有 My mom。兩個人要換一個 be 動詞。',0],['poss',['is','are','They'],'這兩個人裡面有「我」。包含自己時不用 They。',1],['be_many',['is','is','We'],'My mom and I 是兩個人，不配 is。',0]]),
  make(b(14),3,false,'Ann is my mom\'s sister. Tim is Ann\'s son. Tim 是我的誰？',ch('cousin','uncle','brother','grandpa'),
    [['判斷 Ann 是我的誰','媽媽的姊妹是 aunt（阿姨）。',ch('aunt','grandma','sister'),null,'依第一句，Ann 是我的誰？'],
     ['判斷 Tim 是我的誰','阿姨的兒子和我同一輩，是 cousin。']],
    [1,'Tim 為什麼不是 brother？','Tim 的媽媽是阿姨，不是我媽媽','Tim 的年紀比我小，要用別的稱呼','brother 只能用來稱呼哥哥','同一個爸媽生的才是 brother。阿姨、叔叔的孩子是 cousin。'],
    ['分兩步。先想 Ann 是我的誰。','再想 Ann 的兒子和我是不是同一輩。','同一輩，但不是同一個爸媽生的。'],
    [['kin',1,'uncle 和爸媽同一輩。Tim 是阿姨的兒子，和我同一輩。'],['kin',2,'brother 是我爸媽的兒子。Tim 的媽媽是 Ann。'],['kin',3,'grandpa 比爸媽高一輩。Tim 和我同一輩。']]),
  make(b(15),3,false,'短文裡有兩句有錯。選出有錯的兩句。',mu([2,4],'I am Leo.','This is my grandma.','She name is Mary.','She is seventy.','My grandma and I is good friends.'),
    [['檢查 name 前面的字','name 是名詞，前面要用 Her，不是 She。',ch('有錯','正確','無法判斷'),null,'「She name is Mary.」這句正確還是有錯？'],
     ['檢查「My grandma and I」那一句的主詞人數','My grandma and I 是兩個人，要配 are。',ch('兩個人','一個人','沒有主詞'),null,'「My grandma and I is …」這句的主詞有幾個人？'],
     ['選出有錯的兩句','She name is Mary. 和 My grandma and I is good friends. 有錯。']],
    [0,'She name is Mary. 要怎麼改？','She 改成 Her，後面是名詞 name','is 改成 are，Mary 是另一個人','name 改成 names，She 要配複數','名詞前面用所有格：Her name is Mary.'],
    ['每一句檢查兩件事：主詞和 be 動詞是不是一組；名詞前面是不是用所有格。','有一句的名詞前面用錯字。','有一句的主詞是兩個人。'],
    [['be_one',[1,4],'This 指一個人，配 is，這句正確。還有一句在名詞前面用錯字。',0],['be_i',[0,2],'主詞 I 的 be 動詞沒有錯，這句正確。再檢查主詞是兩個人的那一句。',1],['be_one',[2,3],'She 是一個人，配 is，這句正確。再檢查主詞是兩個人的那一句。',1]]),
  make(b(16),3,false,'說自己和 Tom 同班。把字排成正確的句子。',od('Tom and I','are','in','the same class.'),
    [['選出 be 動詞的位置','主詞 Tom and I 後面緊接 be 動詞。',ch('緊接在主詞後面','句子最前面','句子最後面'),null,'be 動詞要放在句子的哪個位置？'],
     ['排出整句','主詞＋are＋in the same class（在同一班）。']],
    [0,'這句的 be 動詞為什麼是 are？','主詞 Tom and I 是兩個人','I 的複數形配 are','class 是一群人','and 連起來的兩個人是主詞，配 are。'],
    ['開頭是句子在說的人。','主詞後面先放 be 動詞。','in 要放在地方或班級前面。'],
    [['word_order',[0,2,1,3],'be 動詞要緊接在主詞後面，再接 in。'],['word_order',[1,0,2,3],'這句不是問句。主詞要放在 be 動詞前面。',0]]),
  make(b(17),3,true,'卡片寫著：Name: Joy｜Age: 9｜Joy 是我的妹妹。完成介紹，填入三個字：This ___ my sister. ___ name is Joy. ___ is nine.',fl('is','Her','She'),
    [['分辨第二格和第三格','第二格後面是名詞 name，用所有格。第三格後面是 be 動詞，用主詞。',ch('第二格所有格，第三格主詞','兩格都是主詞','兩格都是所有格'),null,'第二格和第三格各要填哪一種字？'],
     ['填入三格','This 配 is。妹妹是女生：所有格 Her，主詞 She。']],
    [0,'第二格和第三格為什麼不能填同一個字？','一格後面是名詞，一格後面是 be 動詞','同一個人在一段話裡要輪流用不同的字','第三格在句子開頭，開頭要用比較短的字','後面接名詞用 Her。後面接 be 動詞用 She。'],
    ['第一格：This 指一個人。','第二格：看後面的 name 是不是名詞。','第三格：看後面是不是 be 動詞。'],
    [['poss',['is','She','She'],'第二格後面是名詞 name。要用「她的」。',0],['poss',['is','Her','Her'],'第三格後面是 be 動詞。要用主詞，不是「她的」。',0],['kin',['is','His','He'],'sister 是姊妹，是女生。']]),
  make(b(18),3,true,'Mike 寫：My cousins is in Taipei. 老師說要改。哪一個說明正確？',
    ch('cousins 是兩個人以上，is 要改成 are','My 要改成 I，才能配 is','cousins 要改成 cousin\'s','in Taipei 前面不能用 be 動詞'),
    [['找出主詞','主詞是 My cousins。',ch('My cousins','Taipei','My'),null,'「My cousins is in Taipei.」的主詞是哪一個？'],
     ['選出正確的說明','cousins 字尾有 s，是兩個人以上，be 動詞要用 are。']],
    [1,'如果只有一位 cousin，這句要怎麼寫？','My cousin is in Taipei.','My cousin are in Taipei.','My cousins am in Taipei.','一位 cousin 是單數，配 is，名詞不加 s。'],
    ['先找主詞。','看主詞的名詞字尾。','主詞的人數和 be 動詞要是一組。'],
    [['reason',1,'I cousins 不是正確的說法。名詞前面用 My 是對的。'],['reason',2,'cousin\'s 是「cousin 的」，意思不同。問題在 be 動詞。'],['reason',3,'說「在某個地方」可以用 be 動詞，例如 I am in Taipei.']]),
  make(b(19),3,true,'看全家照片，填入三個字：The man ___ my grandpa. The two girls ___ my cousins. The woman is my aunt. ___ name is Lisa.',fl('is','are','Her'),
    [['數前兩句的主詞','The man 是一個人。The two girls 是兩個人。',ch('一個人、兩個人','兩句都是一個人','兩句都是兩個人'),null,'第一句和第二句的主詞各是幾個人？'],
     ['填入三格','一個人配 is，兩個人配 are。aunt 是女生，name 前面用 Her。']],
    [0,'The two girls 後面為什麼不用 is？','two 表示兩個人，要配 are','girls 是女生，女生的句子配 are','The 開頭都配 are','主詞有幾個人，決定用 is 還是 are。'],
    ['每一句先找主詞，數人數。','two 是「兩個」。','第三格後面是名詞 name。aunt 是男生還是女生？'],
    [['be_many',['is','is','Her'],'The two girls 是兩個人，不配 is。',0],['poss',['is','are','She'],'第三格後面是名詞 name。要用「她的」。'],['kin',['is','are','His'],'aunt 是阿姨、姑姑等女性長輩。']]),
  make(b(20),3,false,'你要介紹爸爸的媽媽，她六十五歲。哪一組句子全部正確？',
    ch('This is my grandma. She is sixty-five.','This is my grandma. Her is sixty-five.','This is my aunt. She is sixty-five.','This are my grandma. She is sixty-five.'),
    [['選出稱呼','爸爸的媽媽比爸媽高一輩，是 grandma。',ch('grandma','aunt','cousin'),null,'爸爸的媽媽，英文稱呼是哪一個？'],
     ['選出全部正確的一組','This 配 is。說她的年紀用主詞 She 加 is。']],
    [0,'爸爸的媽媽為什麼不是 aunt？','aunt 和爸媽同一輩','aunt 只用在媽媽那邊的親戚','aunt 是比祖母更高一輩的長輩','爸媽的媽媽高一輩，是 grandma。和爸媽同一輩的女性長輩（阿姨、姑姑等）才是 aunt。'],
    ['先決定稱呼：爸爸的媽媽是哪一輩？','再檢查每一句的主詞和 be 動詞。','第二句的開頭要用主詞。'],
    [['poss',1,'Her 是「她的」，不能當主詞。'],['kin',2,'aunt 和爸媽同一輩。爸爸的媽媽高一輩。',0],['be_one',3,'This 指一個人，不配 are。']])
]

// Mix sets: four linked questions each; every question uses a different judgment.
const m = (n,k) => id + '.m' + n + '.q' + k
const links = [0,1,2].map(from => ({from,to:from+1}))
const mix_sets = [
  { id:id+'.m1', version:1, skills:[S], context:'Amy 要在班上介紹自己和爸爸。照順序幫她完成四句話。', links, items:[
    make(m(1,1),2,false,'先介紹自己，填入一個字：Hello! I ___ Amy.',fl('am'),
      [['判斷主詞是哪一種','主詞是 I，是說話的人自己。',{type:'choice',value:0,options:KINDS},null,'這句的主詞屬於下面哪一種？'],['填入 be 動詞','I 只配一個 be 動詞：am。']],
      [0,'這句的 be 動詞看哪一個字決定？','主詞 I','名字 Amy','Hello','be 動詞跟著主詞。主詞是 I。'],
      ['先找主詞。','主詞是說話的人自己。'],
      [['be_i','is','is 配一個人或一樣東西。主詞是 I 的時候要換一個。',0],['be_i','are','are 配 you 或兩個人以上。主詞是 I 的時候要換一個。',0]]),
    make(m(1,2),2,false,'接著拿出爸爸的照片。哪一句正確？',ch('This is my dad.','This are my dad.','This is I dad.','She is my dad.'),
      [['選出 dad 前面的字','dad 是名詞，前面用「我的」my。',ch('my','I','me'),null,'句子裡 dad 前面要放哪一個字？'],['選出整句','This 指一個人，配 is。']],
      [1,'This 為什麼配 is？','This 指一個人','This 是第一個字','照片只有一張','This 指眼前的一個人或一樣東西，配 is。'],
      ['先檢查 dad 前面的字。','再檢查 This 後面的 be 動詞。'],
      [['be_one',1,'This 指一個人，不配 are。'],['poss',2,'dad 是名詞，前面要用「我的」。',0],['kin',3,'dad 是爸爸，是男生，不用 She。']]),
    make(m(1,3),2,false,'再說爸爸的名字，填入一個字：___ name is David.',fl('His'),
      [['判斷這一格的種類','後面是名詞 name，要用所有格。',ch('所有格（誰的）','主詞（誰）','be 動詞'),null,'這一格要填哪一種字？'],['填入這個字','爸爸是男生，「他的」是 His。']],
      [0,'怎麼知道要用所有格？','空格後面是名詞 name','空格在句子開頭','句子裡有 is','名詞前面用所有格，說明是誰的名字。'],
      ['看空格後面的字是不是名詞。','爸爸是男生。「他的」英文是哪一個字？'],
      [['poss','He','He 是「他」，後面接 be 動詞。這一格後面是名詞。',0],['kin','Her','Her 是「她的」。爸爸是男生。'],['poss','My','這句在說爸爸的名字，不是我的名字。']]),
    make(m(1,4),3,false,'最後說自己和爸爸兩個人，填入兩個字：My dad and I ___ baseball fans. ___ are happy together.',fl('are','We'),
      [['數主詞','My dad and I 是兩個人。',ch('兩個人','只有 I','只有 dad'),null,'第一句的主詞一共有幾個人？'],['填入兩格','兩個人配 are。爸爸和我合起來用 We。']],
      [0,'第一格為什麼不填 am？','主詞是 dad 和 I 兩個人','I 前面有 and，and 後面的字不算主詞','fans 是複數，be 動詞跟著 fans 變','am 只配單獨的 I。and 連起來的兩個人配 are。'],
      ['第一格：and 連起來一共幾個人？','第二格：爸爸和「我」合起來，用哪一個字代替？'],
      [['be_i',['am','We'],'主詞不是只有 I，還有 My dad。',0],['poss',['are','They'],'這兩個人裡面有「我」。包含自己時不用 They。'],['be_many',['is','We'],'主詞是兩個人，不配 is。',0]])
  ]},
  { id:id+'.m2', version:1, skills:[S], context:'Ben 的家人：Ben 的媽媽是 Helen。Helen 的哥哥是 Paul。Paul 的女兒是 Ruby。', links, items:[
    make(m(2,1),2,false,'Paul 是 Ben 的誰？',ch('uncle','aunt','cousin','grandpa'),
      [['判斷 Paul 的輩分','Paul 是媽媽的哥哥，和爸媽同一輩。',{type:'choice',value:0,options:GENERATIONS},null,'Paul 是哪一輩的人？'],['選出稱呼','和爸媽同一輩的男生是 uncle。']],
      [0,'Paul 為什麼和爸媽同一輩？','他是媽媽的哥哥','他有女兒','他的年紀比 Ben 大','媽媽的兄弟姊妹和媽媽同一輩。'],
      ['Paul 是媽媽的哥哥。先想中文怎麼叫。','他和媽媽同一輩，是男生。'],
      [['kin',1,'aunt 是女生。Paul 是哥哥，是男生。'],['kin',2,'cousin 和 Ben 同一輩。Paul 和媽媽同一輩。',0],['kin',3,'grandpa 是媽媽的爸爸。Paul 是媽媽的哥哥。',0]]),
    make(m(2,2),2,false,'Ruby 是 Ben 的誰？寫一個英文字。',fl('cousin'),
      [['判斷 Ruby 的輩分','Ruby 是舅舅的女兒，和 Ben 同一輩。',{type:'choice',value:2,options:GENERATIONS},null,'Ruby 是哪一輩的人？'],['寫出稱呼','舅舅的孩子，英文稱呼是 cousin。']],
      [0,'Ruby 為什麼不是 Ben 的 sister？','Ruby 的爸爸是 Paul，不是 Ben 的爸爸','Ruby 的年紀比 Ben 小，不能叫 sister','sister 只能用來稱呼自己的姊姊','同一個爸媽生的才是 sister。'],
      ['Ruby 是 Paul 的女兒。Paul 是 Ben 的舅舅。','舅舅的孩子和 Ben 同一輩，但不是同一個爸媽生的。'],
      [['kin','sister','sister 是同一個爸媽生的。Ruby 的爸爸是 Paul。'],['kin','daughter','daughter 是「女兒」。Ruby 是 Paul 的女兒，題目問她是 Ben 的誰。',0],['kin','aunt','aunt 和爸媽同一輩。Ruby 和 Ben 同一輩。',0]]),
    make(m(2,3),2,false,'Ben 介紹 Paul 的職業，填入兩個字：This is my uncle. ___ ___ a farmer.',fl('He','is'),
      [['判斷第一格的種類','第一格後面接 be 動詞，要用主詞。',ch('主詞（誰）','所有格（誰的）','家人稱呼'),null,'第一格要填哪一種字？'],['填入兩格','uncle 是男生，主詞用 He。一個人配 is。']],
      [0,'第一格為什麼不填 His？','His 後面要接名詞，這裡接 be 動詞','His 是稱呼女生用的字，uncle 是男生','His 只能放在句子中間，不能放開頭','His 是「他的」。說「他是農夫」要用主詞 He。'],
      ['第一格後面不是名詞。','uncle 是男生。','第二格：主詞是一個人。'],
      [['poss',['His','is'],'His 是「他的」，後面要接名詞。',0],['kin',['She','is'],'uncle 是男生。'],['be_one',['He','are'],'主詞是一個人，不配 are。']]),
    make(m(2,4),3,false,'Ben 一次介紹 Paul 和 Ruby 兩個人。把字排成正確的句子。',od('My uncle and my cousin','are','from','Hualien.'),
      [['選出這句的 be 動詞','主詞是舅舅和表妹兩個人，配 are。',ch('are','is','am'),null,'這個句子要用哪一個 be 動詞？'],['排出整句','主詞＋are＋from Hualien（來自花蓮）。']],
      [0,'這句為什麼不用 is？','主詞用 and 連了兩個人','Hualien 是地名','主詞很長，算複數','and 連起來的兩個人是主詞，配 are。'],
      ['開頭是句子在說的兩個人。','主詞後面先放 be 動詞。','from 要放在地名前面。'],
      [['word_order',[0,2,1,3],'be 動詞要緊接在主詞後面，再接 from。'],['word_order',[1,0,2,3],'這句不是問句。主詞要放在最前面。']])
  ]},
  { id:id+'.m3', version:1, skills:[S], context:'Mia 寫了自我介紹，裡面有錯：(1) I is Mia. (2) I am eleven. (3) This is my brother. (4) He name is Joe. (5) Joe and I am students.', links, items:[
    make(m(3,1),2,false,'先找出有錯的 3 句。',mu([0,3,4],'第 (1) 句','第 (2) 句','第 (3) 句','第 (4) 句','第 (5) 句'),
      [['檢查第 (1) 句','I 要配 am，第 (1) 句有錯。',ch('有錯','正確','無法判斷'),null,'第 (1) 句「I is Mia.」正確還是有錯？'],['選出全部有錯的句子','第 (1) 句 be 動詞錯。第 (4) 句 name 前面用錯字。第 (5) 句主詞是兩個人。']],
      [0,'第 (2) 句為什麼正確？','主詞 I 配 am','eleven 是數字','年紀前面都用 am','I am eleven. 的主詞和 be 動詞是一組。'],
      ['每一句檢查主詞和 be 動詞是不是一組。','再檢查名詞前面是不是用所有格。','一共有三句有錯。'],
      [['be_many',[0,1,3],'第 (2) 句的主詞和 be 動詞是一組，是正確的。檢查主詞是兩個人的句子。'],['poss',[0,2,4],'第 (3) 句 This 配 is，是正確的。檢查 name 前面的字。'],['be_i',[1,3,4],'第 (2) 句是正確的。檢查另一句主詞是 I 的句子。',0]]),
    make(m(3,2),2,false,'改第 (1) 句，填入一個字：I ___ Mia.',fl('am'),
      [['判斷主詞是哪一種','主詞是 I，是說話的人自己。',{type:'choice',value:0,options:KINDS},null,'這句的主詞屬於下面哪一種？'],['填入 be 動詞','I 只配一個 be 動詞：am。']],
      [0,'Mia 是一個人，為什麼不用 is？','be 動詞看主詞 I，不是看名字','Mia 是女生，不配 is','is 只用在介紹別人','主詞是 I。名字 Mia 在 be 動詞後面，不決定 be 動詞。'],
      ['先找主詞，不是找名字。','主詞是說話的人自己。'],
      [['be_i','is','is 配一個人或一樣東西。這句的主詞是 I。',0],['be_i','are','are 配 you 或兩個人以上。這句的主詞是 I。',0]]),
    make(m(3,3),2,false,'改第 (4) 句，填入一個字：___ name is Joe.',fl('His'),
      [['判斷這一格的種類','後面是名詞 name，要用所有格。',ch('所有格（誰的）','主詞（誰）','be 動詞'),null,'這一格要填哪一種字？'],['填入這個字','brother 是男生，「他的」是 His。']],
      [0,'原來的 He 為什麼不對？','He 後面接 be 動詞，不能接名詞','He 是稱呼女生用的字，brother 是男生','He 只能用在第二次提到這個人的時候','He 是主詞。名詞 name 前面要用所有格。'],
      ['看空格後面的字是不是名詞。','brother 是男生。「他的」英文是哪一個字？'],
      [['poss','He','He 是「他」。這一格後面是名詞，要用「他的」。',0],['kin','Her','Her 是「她的」。brother 是男生。'],['poss','My','這句在說弟弟的名字，不是我的名字。']]),
    make(m(3,4),3,false,'第 (5) 句 Joe and I am students. 要怎麼改？原因是什麼？',
      ch('am 改成 are，因為 Joe and I 是兩個人','am 改成 is，因為 Joe 是一個人','不用改，因為主詞裡有 I','I 改成 my，因為後面是 am'),
      [['數主詞','Joe and I 是兩個人。',ch('兩個人','只有 I','只有 Joe'),null,'第 (5) 句的主詞一共有幾個人？'],['選出改法和原因','兩個人配 are。']],
      [0,'主詞裡有 I，為什麼不能用 am？','am 只配單獨的 I，這裡還有 Joe','am 不能放在 students 前面','I 沒有放在句子開頭','and 把 Joe 和 I 連成兩個人的主詞。'],
      ['先找完整的主詞。','數一數 and 連起來一共幾個人。'],
      [['be_one',1,'主詞不是只有 Joe，還有 I。兩個人不配 is。',0],['be_i',2,'主詞不是只有 I，還有 Joe。',0],['poss',3,'my 是「我的」，不能當主詞。問題在 be 動詞。']])
  ]}
]

export const unit = {
  id, subject:'english', grade:5, title:'介紹自己與家人', task_line:'用 be 動詞和家人稱呼，介紹自己和家人。',
  codes:['B-Ⅲ-1','Ad-Ⅲ-2'].map(code => ({code,note:'編碼待與官方領綱核對'})), grade_note:'年級為本專案安排',
  skills, concept, templates, bank, passages:[], mix_sets
}
