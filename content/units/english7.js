// Unit english7: present simple (s1) and present progressive / choosing between the two (s2).
const id = 'english7'
const S1 = id + '.s1', S2 = id + '.s2'
const skills = [
  { id:S1, name:'現在簡單式', requires:[],
    difficulty_note:{up:'從一個動詞的變化進到否定、問句和多句短文。',down:'先練習主詞是一個人時，動詞怎麼變化。'} },
  { id:S2, name:'進行式與兩者選用', requires:[S1],
    difficulty_note:{up:'從寫出進行式進到同一段話裡分辨習慣和此刻。',down:'先練習有 now 或 Look! 的句子。'} }
]

// Answer spec helpers. The first option of ch() is the correct one; od() lists options in the correct order.
const ch = (...options) => ({type:'choice',value:0,options})
const pick = (value,options) => ({type:'choice',value,options})
const fl = (...cells) => ({type:'fill',blanks:cells.map(c => {
  const [value,...accept] = [c].flat()
  return accept.length ? {value,accept} : {value}
})})
const od = (...options) => ({type:'order',value:options.map((_,i)=>i),options})
const mu = (value,...options) => ({type:'multi',value,options})

// Error types shared by this unit: code -> label shown to the adult view.
const E = {
  third_s:'第三人稱單數的動詞沒有變化', plural_s:'主詞不是第三人稱單數卻加了 s', spell:'字尾變化拼錯', aux:'do 和 does 用錯',
  aux_verb:'助動詞後面沒有用原形', be_aux:'一般動詞誤用 be 動詞', tense:'簡單式和進行式選錯', no_be:'進行式漏掉 be 動詞',
  be_agree:'be 動詞沒有配合主詞', state:'狀態動詞誤用進行式', partial:'只找到一部分', word_order:'字的順序排錯',
  fact:'內容和資料不符', reason:'說明的原因不對'
}

// Build one item from compact parts.
// steps: [name, text, blank, hint_on_wrong?, ask?]; ask is the question shown above the answer box.
// the last step always reuses the answer spec.
// reason: [step, prompt, right, wrongA, wrongB, explain]; errors: [type, match, message, step?].
function make(key, skill, difficulty, transfer, prompt, answer, steps, reason, hints, errors) {
  return {
    id:key, version:1, skill, difficulty, transfer, themeable:false, prompt, answer,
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
  card(1,'兩種「現在」',
    ['現在簡單式說習慣和固定的事，例如 I walk to school every day.','現在進行式說此刻正在做的事，例如 I am walking now.','兩種都叫「現在」，但是說的事情不同。'],
    null,
    '你要說「我此刻正在寫功課」。要用哪一種？原因是什麼？',
    [['現在進行式，因為動作此刻正在發生','此刻正在做的事，用現在進行式。'],['現在簡單式，因為中文有「現在」兩個字','看的是動作正在發生，還是習慣。這句是正在發生。'],
     ['現在簡單式，因為每天都要寫功課','這句說的是此刻，不是每天的習慣。'],['兩種都可以，意思相同','兩種的意思不同：一個是習慣，一個是此刻。']],
    '習慣用現在簡單式。此刻正在做的事用現在進行式。'),
  card(2,'為什麼動詞要變化',
    ['英文用動詞的樣子告訴別人「誰做」和「哪一種現在」。','簡單式：主詞是 he、she、it 或一個人，動詞加 s 或 es。否定和問句用 does，動詞用原形。','進行式：be 動詞加動詞 ing。'],
    ['簡單式：He plays. 否定：He does not play.','問句：Does he play? 這時 play 不加 s。','進行式：He is playing. 少了 is 就不完整。'],
    'He doesn\'t ___ milk. 空格填 like，不填 likes。原因是什麼？',
    [['does 已經配合主詞，後面的動詞用原形','does 表示了第三人稱單數，動詞不用再加 s。'],['否定句的主詞都算複數','主詞 He 還是一個人。是 does 已經做了變化。'],
     ['milk 不能數，所以動詞不加 s','動詞看主詞和助動詞，不看後面的 milk。'],['He 不是第三人稱單數','He 是第三人稱單數，所以才用 does。']],
    'do、does 後面的動詞一律用原形。'),
  card(3,'從頭做一次：看線索選時態',
    ['題目：Listen! Tom ___ (sing) in his room.','先找時間線索，不要急著寫動詞。Listen! 是叫人此刻注意聽，動作正在發生，所以用進行式。','主詞 Tom 是一個人，配 is。sing 加 ing。'],
    ['找線索：Listen! 表示此刻。','選時態：此刻正在做，用進行式。','寫動詞：Tom 配 is，寫成 is singing。'],
    'Tom ___ (sing) in the school choir every Friday. 空格要填什麼？',
    [['sings','every Friday 表示習慣，用簡單式。Tom 是一個人，動詞加 s。'],['is singing','every Friday 表示每週重複，不是此刻。'],
     ['sing','時態對了。主詞 Tom 是一個人，動詞要加 s。'],['singing','單獨的 ing 不能當句子的動詞。']],
    '先找線索，再選時態，最後配合主詞寫動詞。'),
  card(4,'三個最常見的錯',
    ['第一，主詞是一個人，簡單式卻忘了加 s。','第二，進行式漏掉 be 動詞，寫成 He playing。','第三，like、know、want 說的是狀態，不是動作，不用進行式。說此刻也寫 I know。'],
    ['檢查簡單式：主詞是一個人，動詞加 s 了嗎？','檢查進行式：有 am、is 或 are 嗎？','檢查動詞：like、know、want 用簡單式。'],
    '下面哪一句正確？',
    [['I know the answer now.','know 是狀態，有 now 也用簡單式。'],['I am knowing the answer now.','know 是狀態，不用進行式。'],
     ['She playing the piano now.','進行式少了 be 動詞 is。'],['He like music.','主詞 He 是一個人，like 要加 s。']],
    '寫完句子，照這三點檢查一次。'),
  card(5,'什麼時候用哪一種',
    ['看到 every day、usually、often、on Sundays，說的是習慣，用簡單式。','看到 now、right now、Look!、Listen!，說的是此刻，用進行式。','沒有線索時，問自己：這是平常的事，還是正在發生的事？'],
    null,
    '下面哪一句說的是「平常的習慣」？',
    [['Amy reads a book before bed every night.','every night 表示每晚重複，是習慣。'],['Amy is reading a book right now.','right now 表示此刻。'],
     ['Look! Amy is reading.','Look! 是叫人此刻看，動作正在發生。'],['Amy is reading a book at the moment.','at the moment 是「此刻」的意思。']],
    '重複發生的事是習慣，用簡單式。')
]

const THIRD = ['第三人稱單數（he、she、it 或一個人、一樣東西）','不是第三人稱單數（I、you、we、they 或複數）','從句子看不出來']
// Template data: [base, third-person form, rule index, rest of sentence].
const S_RULES = ['直接在字尾加 s','字尾是 s、x、ch、sh 或 o，加 es','字尾是「子音＋y」，把 y 改成 i 再加 es','have 是特例，變成 has']
const VERBS = [['play','plays',0,'basketball after school'],['watch','watches',1,'TV at night'],['study','studies',2,'English every day'],
  ['go','goes',1,'to bed at ten'],['have','has',3,'breakfast at seven'],['wash','washes',1,'the dishes after dinner'],
  ['fly','flies',2,'a kite on Sundays'],['teach','teaches',1,'me math on weekends'],['do','does',1,'the laundry on Sundays'],
  ['read','reads',0,'comic books on weekends'],['cry','cries',2,'at sad movies'],['fix','fixes',1,'bikes on weekends'],
  ['walk','walks',0,'to school every day'],['enjoy','enjoys',0,'music after class']]
const ONE = ['My brother','She','He','My cousin','Amy','My sister']
// Template data for do/does: [subject in a question, subject in a statement, 1 when third-person singular].
const ASKED = [['you','I',0],['your parents','My parents',0],['they','They',0],['the students','The students',0],
  ['your sister','My sister',1],['he','He',1],['Mr. Wang','Mr. Wang',1],['your dad','My dad',1]]
const HABITS = ['like fish','play the piano','get up early','walk to school','drink milk','watch TV at night']
// Template data: [base, ing form, rule index, rest of sentence].
const ING_RULES = ['直接加 ing','字尾是「短母音＋一個子音」，重複最後一個字母再加 ing','字尾是不發音的 e，去掉 e 再加 ing']
const INGS = [['run','running',1,'in the park'],['make','making',2,'a cake'],['swim','swimming',1,'in the pool'],['write','writing',2,'a letter'],
  ['sit','sitting',1,'on the sofa'],['play','playing',0,'a game'],['study','studying',0,'English'],['dance','dancing',2,'in the gym'],
  ['read','reading',0,'comic books'],['cook','cooking',0,'dinner'],['jog','jogging',1,'in the park'],['ride','riding',2,'the bus'],
  ['eat','eating',0,'lunch'],['shop','shopping',1,'at the market']]
const DOERS = [['I','am'],['She','is'],['They','are'],['My dad','is'],['We','are'],['Tom','is']]
// Template data: [base, third-person form, ing form, object]; [subject, be verb, 1 when third-person singular]; [marker, 1 when it leads the sentence, 1 when it means now].
const ACTIONS = [['play','plays','playing','basketball'],['watch','watches','watching','TV'],['read','reads','reading','comic books'],['cook','cooks','cooking','dinner'],
  ['clean','cleans','cleaning','the living room'],['listen','listens','listening','to music'],['draw','draws','drawing','pictures'],['sing','sings','singing','songs']]
const ACTORS = [['Tom','is',1],['My sister','is',1],['They','are',0],['My friends','are',0],['I','am',0]]
const MARKERS = [['every day',0,0],['on weekends',0,0],['every Saturday',0,0],['very often',0,0],['Look!',1,1],['now',0,1],['right now',0,1],['at the moment',0,1]]
const TENSES = ['平常的習慣，用簡單式','此刻正在做，用進行式','已經結束的事']
// The two rule texts that are not the correct one, for reason options.
const others = (rules,i) => rules.filter((_,k) => k !== i).slice(0,2)

const templates = [
  { id:S1+'.t1', version:1, skill:S1, difficulty:1, transfer:false, themeable:false,
    gen(rng) {
      const [verb,third,rule,rest] = rng.pick(VERBS), who = rng.pick(ONE)
      const naive = rule ? verb + 's' : verb + 'es'
      return { params:{who,verb}, ...make(S1+'.t1',S1,1,false,
        `用括號裡動詞的正確形式填空：${who} ___ (${verb}) ${rest}.`, fl(third),
        [['判斷主詞',`${who} 是一個人，不是 I 和 you，是第三人稱單數。`,pick(0,THIRD),null,`主詞 ${who} 是不是第三人稱單數？`],
         ['寫出動詞',`${verb}：${S_RULES[rule]}，寫成 ${third}。`]],
        [1,`${verb} 配第三人稱單數時，要怎麼變化？`,S_RULES[rule],...others(S_RULES,rule),`${verb} 的變化：${S_RULES[rule]}。`],
        ['先看主詞是不是第三人稱單數。','再看動詞的字尾是哪幾個字母，決定怎麼變化。'],
        [['third_s',verb,`主詞 ${who} 是第三人稱單數。動詞要變化，不能寫原形。`,0],
         ['spell',naive,rule ? '這個動詞不能直接加 s。看它的字尾，用另一種變化。' : '這個動詞只要加一個字母，不用加 es。']]) }
    } },
  { id:S1+'.t2', version:1, skill:S1, difficulty:2, transfer:false, themeable:false,
    gen(rng) {
      const [asked,stated,third] = rng.pick(ASKED), habit = rng.pick(HABITS), question = rng.int(0,1) === 1
      const verb = habit.split(' ')[0]
      const answer = question ? fl(third ? 'Does' : 'Do') : fl(third ? ["doesn't",'does not'] : ["don't",'do not'])
      const opposite = question ? (third ? 'Do' : 'Does') : (third ? "don't" : "doesn't")
      const be = question ? (third ? 'Is' : 'Are') : (third ? "isn't" : stated === 'I' ? 'am not' : "aren't")
      const who = question ? asked : stated
      return { params:{who,habit,question}, ...make(S1+'.t2',S1,2,false,
        question ? `填入 Do 或 Does：___ ${asked} ${habit}?` : `填入 don't 或 doesn't：${stated} ___ ${habit}.`, answer,
        [['判斷主詞',`主詞是 ${who}，${third ? '是' : '不是'}第三人稱單數。`,pick(third ? 0 : 1,THIRD),null,`主詞 ${who} 是不是第三人稱單數？`],
         ['填入助動詞',`${third ? '第三人稱單數用 does 這一組' : '其他主詞用 do 這一組'}。後面的 ${verb} 用原形。`]],
        [1,`這句的動詞 ${verb} 為什麼用原形？`,'助動詞已經配合主詞','問句和否定句的主詞都算複數','這個動詞本來就不能加 s',
         'do、does、don\'t、doesn\'t 後面的動詞一律用原形。'],
        ['先看主詞是不是第三人稱單數。','第三人稱單數用有 es 的那一個。其他主詞用沒有 es 的那一個。'],
        [['aux',opposite,third ? '主詞是第三人稱單數。要用有 es 的那一個。' : '主詞不是第三人稱單數。要用沒有 es 的那一個。',0],
         ['be_aux',be,`這句有一般動詞 ${verb}，不能用 be 動詞造${question ? '問句' : '否定句'}。`]]) }
    } },
  { id:S2+'.t1', version:1, skill:S2, difficulty:1, transfer:false, themeable:false,
    gen(rng) {
      const [verb,ing,rule,rest] = rng.pick(INGS), [who,be] = rng.pick(DOERS)
      const errors = [['tense',verb,'be 動詞後面要用 ing 形式，不能寫原形。',0]]
      if (rule) errors.push(['spell',verb + 'ing',`不能直接加 ing。看 ${verb} 的字尾，要先變化。`])
      if (verb === 'study') errors.push(['spell','studing','加 ing 時，字尾的 y 要留著。'])
      return { params:{who,verb}, ...make(S2+'.t1',S2,1,false,
        `這是現在進行式。填入動詞的 ing 形式：${who} ${be} ___ (${verb}) ${rest} now.`, fl(ing),
        [['判斷字尾的種類',`${verb}：${ING_RULES[rule]}。`,pick(rule,ING_RULES),null,`${verb} 的字尾屬於哪一種，要怎麼加 ing？`],
         ['寫出 ing 形式',`照規則寫成 ${ing}。`]],
        [0,`${verb} 加 ing 時，要怎麼變化？`,ING_RULES[rule],...others(ING_RULES,rule),`${verb} 的變化：${ING_RULES[rule]}，寫成 ${ing}。`],
        ['先看動詞的最後兩、三個字母。','字尾是不發音的 e，或是「短母音＋一個子音」時，要先變化再加 ing。'],
        errors) }
    } },
  { id:S2+'.t2', version:1, skill:S2, difficulty:2, transfer:false, themeable:false,
    gen(rng) {
      const [verb,third,ing,object] = rng.pick(ACTIONS), [who,be,one] = rng.pick(ACTORS), picked = rng.pick(MARKERS)
      // Nobody says "Look!" about themselves, so I takes "right now" instead.
      const [marker,lead,now] = who === 'I' && picked[1] ? MARKERS[6] : picked
      const simple = one ? third : verb, right = now ? `${be} ${ing}` : simple
      const errors = now
        ? [['tense',simple,`${marker} 表示此刻正在發生，不是習慣。`,0],['no_be',ing,'進行式少了 be 動詞。ing 前面要有 am、is 或 are。']]
        : [['tense',`${be} ${ing}`,`${marker} 表示習慣，不是此刻。`,0],
           one ? ['third_s',verb,'時態對了。主詞是第三人稱單數，動詞要變化。'] : ['plural_s',third,'時態對了。主詞不是第三人稱單數，動詞不用加 s。']]
      return { params:{who,verb,marker}, ...make(S2+'.t2',S2,2,false,
        `看時間線索，用括號裡的動詞填空（可以寫一個或兩個字）：${lead ? marker + ' ' : ''}${who} ___ (${verb}) ${object}${lead ? '' : ' ' + marker}.`, fl(right),
        [['判斷時間線索',`${marker} 表示${now ? '此刻正在發生' : '重複發生的習慣'}。`,pick(now,TENSES),null,'句子裡的時間線索，表示哪一種情況？'],
         ['寫出動詞',now ? `進行式：主詞 ${who} 配 ${be}，${verb} 寫成 ${ing}。` : `簡單式：主詞 ${who}${one ? ' 是第三人稱單數，動詞寫成 ' + third : ' 不是第三人稱單數，動詞用原形 ' + verb}。`]],
        [0,`${marker} 告訴我們什麼？`,now ? '動作此刻正在發生' : '動作重複發生，是習慣',now ? '動作每天重複發生' : '動作此刻正在發生','動作已經結束',
         now ? `${marker} 指的是此刻，所以用現在進行式。` : `${marker} 指的是重複發生的事，所以用現在簡單式。`],
        ['先找句子裡的時間線索。',now ? '線索表示此刻。進行式要有 be 動詞，動詞加 ing。' : '線索表示習慣。用簡單式，再看主詞決定動詞要不要變化。'],
        errors) }
    } }
]

const a = n => S1 + '.b' + n, c = n => S2 + '.b' + n
const bank = [
  // s1: present simple
  make(a(1),S1,2,true,'上學方式調查表寫著：Amy—walks to school｜Ben and Joy—take the bus。哪一句和表格相符，文法也正確？',
    ch('Ben and Joy take the bus to school.','Ben and Joy takes the bus to school.','Amy walk to school.','Amy takes the bus to school.'),
    [['判斷 Ben and Joy 的動詞','Ben and Joy 是兩個人，動詞用原形 take。',ch('用原形 take','加 s 變成 takes','加 ing'),null,'主詞是 Ben and Joy，動詞 take 要用哪一種形式？'],
     ['選出相符又正確的句子','Amy 是走路，Ben and Joy 是搭公車。']],
    [0,'Ben and Joy 後面的動詞為什麼不加 s？','and 連起來是兩個人，是複數','Joy 是女生，動詞不加 s','bus 才是要加 s 的字','只有第三人稱單數的動詞加 s。兩個人是複數。'],
    ['先對照表格：誰走路，誰搭公車？','再檢查主詞是一個人還是兩個人。'],
    [['plural_s',1,'Ben and Joy 是兩個人，動詞不用加 s。',0],['third_s',2,'Amy 是一個人，動詞要加 s。',0],['fact',3,'表格寫 Amy 是走路上學。']]),
  make(a(2),S1,2,true,'介紹寵物，用括號裡的字填空：My cat ___ (sleep) on the sofa every afternoon. It ___ (not like) water.',fl('sleeps',["doesn't like",'does not like']),
    [['判斷主詞','My cat 和 It 都是一隻動物，是第三人稱單數。',pick(0,THIRD),null,'主詞 My cat 和 It 是不是第三人稱單數？'],
     ['填入兩格','sleep 加 s。否定用 doesn\'t，後面的 like 用原形。']],
    [1,'第二格的 like 為什麼不加 s？','doesn\'t 已經配合主詞','like 後面接 water，不可數就不加 s','It 指動物，動物的動詞不加 s','does、doesn\'t 後面的動詞一律用原形。'],
    ['動物和東西也是第三人稱單數。','第一格是肯定句，動詞要變化。','第二格是否定句：助動詞加 not，再加動詞原形。'],
    [['third_s',['sleep',"doesn't like"],'主詞 My cat 是第三人稱單數，sleep 要變化。',0],['aux',['sleeps',"don't like"],'主詞 It 是第三人稱單數。否定要用有 es 的那一個。'],['aux_verb',['sleeps',"doesn't likes"],'助動詞後面的動詞用原形，不加 s。']]),
  make(a(3),S1,2,true,'你想問對方的弟弟打不打棒球。把字排成正確的問句。',od('Does','your brother','play','baseball?'),
    [['選出問句開頭的字','主詞 your brother 是第三人稱單數，問句用 Does 開頭。',ch('Does','your brother','play'),null,'這個問句要用哪一個字開頭？'],
     ['排出問句','Does＋主詞＋動詞原形＋其他。']],
    [1,'問句的順序是什麼？','助動詞＋主詞＋動詞原形','主詞＋助動詞＋動詞原形','動詞原形＋主詞＋助動詞','一般動詞的問句，把 Do 或 Does 放在主詞前面。'],
    ['問句的第一個字是大寫開頭的字。','助動詞後面先放主詞，再放動詞。'],
    [['word_order',[1,0,2,3],'這是問句。助動詞要放在主詞前面。'],['word_order',[0,2,1,3],'助動詞後面先放主詞，再放動詞。']]),
  make(a(4),S1,2,true,'找出錯字：Does she likes math? 哪一個字要改？',ch('likes','Does','she','math'),
    [['找出助動詞','句子用 Does 開頭，是一般動詞的問句。',ch('Does','she','math'),null,'「Does she likes math?」的助動詞是哪一個字？'],
     ['找出要改的字','Does 後面的動詞要用原形 like。']],
    [1,'動詞為什麼要改回原形？','Does 已經配合主詞 she','問句句尾有問號，動詞不能有 s','math 是科目，科目前面用原形','一個句子只要一個地方表示第三人稱單數。Does 已經表示了。'],
    ['主詞 she 配 Does，這兩個字是對的。','看助動詞後面的動詞是不是原形。'],
    [['aux',1,'主詞 she 是第三人稱單數，用 Does 是對的。'],['reason',2,'she 是主詞，沒有錯。看動詞。'],['reason',3,'math 是科目名稱，沒有錯。看動詞。']]),
  make(a(5),S1,2,true,'選出 3 個正確的句子。',mu([0,1,4],'My mom drinks coffee every morning.','We don\'t have class on Sunday.','He don\'t eat meat.','Does your friends live here?','The bus comes at seven.'),
    [['檢查 He don\'t eat meat.','He 是第三人稱單數，要用 doesn\'t。',ch('有錯','正確','無法判斷'),null,"「He don't eat meat.」這句正確還是有錯？"],
     ['檢查 Does your friends live here?','your friends 是複數，要用 Do。',ch('有錯','正確','無法判斷'),null,'「Does your friends live here?」這句正確還是有錯？'],
     ['選出全部正確的句子','My mom drinks、We don\'t have、The bus comes 都配合主詞。']],
    [1,'Does your friends live here? 錯在哪裡？','friends 是複數，助動詞要用 Do','live 少了 s，要寫成 lives','here 不能放在問句的最後','複數主詞配 Do。第三人稱單數才配 Does。'],
    ['每一句先找主詞，判斷是不是第三人稱單數。','再看動詞或助動詞有沒有配合。','東西（例如 bus）也算第三人稱單數。'],
    [['aux',[0,1,2],'He 是第三人稱單數，否定不能用沒有 es 的那一個。bus 是一樣東西，動詞加 s 是對的。',0],['aux',[0,1,3],'your friends 是複數，不配 Does。bus 是一樣東西，動詞加 s 是對的。',1],['aux',[0,2,4],'He 是第三人稱單數，否定不能用沒有 es 的那一個。主詞是 We 的那一句才正確。',0]]),
  make(a(6),S1,2,true,'A: Does Mr. Lin teach English? 要回答「是」。哪一個回答正確？',ch('Yes, he does.','Yes, he is.','Yes, he do.','Yes, I do.'),
    [['找出問句的助動詞','問句用 Does 開頭。',ch('Does','Is','Do'),null,'問句開頭的助動詞是哪一個字？'],
     ['選出回答','用同一個助動詞回答。Mr. Lin 是男生，用 he。']],
    [0,'回答為什麼不用 is？','用 Does 問，就用 does 回答','is 只能用在否定的回答裡','teach 是動作，動作的回答都用 does','用 Do、Does 問，就用 do、does 回答。用 be 動詞問，才用 be 動詞回答。'],
    ['看問句的第一個字。','回答時用同一個助動詞。','Mr. Lin 要換成哪一個代名詞？'],
    [['be_aux',1,'問句不是用 be 動詞問的。看問句的第一個字。',0],['aux',2,'he 是第三人稱單數，要用有 es 的那一個。'],['fact',3,'問的是 Mr. Lin，不是問你。']]),
  make(a(7),S1,3,false,'用括號裡的字填空：Lisa ___ (get) up at six every day. She ___ (not eat) breakfast at home. Her parents ___ (go) to work at seven.',fl('gets',["doesn't eat",'does not eat'],'go'),
    [['判斷三個主詞','Lisa、She 是第三人稱單數。Her parents 是複數。',ch('前兩個是單數，第三個是複數','三個都是單數','三個都是複數'),null,'主詞 Lisa、She、Her parents 各是單數還是複數？'],
     ['填入三格','gets、doesn\'t eat、go。']],
    [0,'第三格為什麼不寫 goes？','Her parents 是複數','go 的字尾是 o，不能再加 es','work 前面的動詞不能有 es','parents 是爸爸和媽媽兩個人。複數主詞的動詞用原形。'],
    ['每一格都先找自己那一句的主詞。','第二格是否定句：助動詞加 not，再加動詞原形。','第三格：parents 是幾個人？'],
    [['plural_s',['gets',"doesn't eat",'goes'],'Her parents 是兩個人，動詞不用加 es。',0],['third_s',['get',"doesn't eat",'go'],'Lisa 是第三人稱單數，第一格的動詞要變化。',0],['aux',['gets',"don't eat",'go'],'She 是第三人稱單數。否定要用有 es 的那一個。']]),
  make(a(8),S1,3,false,'Tom and his sister walk to school. 動詞 walk 為什麼沒有加 s？',ch('Tom 和 sister 是兩個人','離動詞最近的 sister 不是人名','school 是地方，動詞不加 s','walk 這個動詞不能加 s'),
    [['找出完整的主詞','主詞是 Tom and his sister。',ch('Tom and his sister','his sister','Tom'),null,'這句話完整的主詞是哪一個？'],
     ['說明原因','and 連起來是兩個人，是複數，動詞用原形。']],
    [0,'為什麼不能只看 his sister？','and 前後的人合起來才是主詞','sister 是女生，不能當主詞','his 是所有格，後面不算主詞','主詞要看整組。Tom 加上 sister 是兩個人。'],
    ['先找完整的主詞，不是只看動詞前面那個字。','and 連起來一共幾個人？'],
    [['reason',1,'主詞不是只有 sister。and 前面還有 Tom。',0],['reason',2,'動詞看主詞，不看後面的地方。'],['reason',3,'walk 可以加 s，例如 She walks.']]),
  make(a(9),S1,3,false,'句子 I study English every day. 把主詞換成 My brother。整句是哪一句？',
    ch('My brother studies English every day.','My brother studys English every day.','My brother study English every day.','My brother is studies English every day.'),
    [['判斷新的主詞','My brother 是第三人稱單數，動詞要變化。',pick(0,THIRD),null,'新的主詞 My brother 是不是第三人稱單數？'],
     ['選出整句','study 字尾是「子音＋y」，把 y 改成 i 再加 es。']],
    [1,'study 為什麼不是直接加 s？','字尾是「子音＋y」','字尾是 y 的動詞，第三人稱都不變化','字尾是 dy 的動詞，直接加 es 就好','d 是子音。「子音＋y」結尾的動詞，y 改成 i 加 es。play 是「母音＋y」，才直接加 s。'],
    ['主詞換成一個人，動詞要變化。','看 study 最後兩個字母。'],
    [['spell',1,'字尾是「子音＋y」，不能直接加 s。'],['third_s',2,'My brother 是第三人稱單數，動詞要變化。',0],['be_aux',3,'簡單式的一般動詞前面不加 be 動詞。']]),
  make(a(10),S1,3,false,'短文裡有兩句有錯。選出有錯的兩句。',mu([1,3],'My dad works in a hospital.','He go to work by bus.','He doesn\'t work on Sundays.','Does he likes his job?','Yes, he does.'),
    [['檢查 He go to work by bus.','He 是第三人稱單數，go 要寫成 goes。',ch('有錯','正確','無法判斷'),null,'「He go to work by bus.」這句正確還是有錯？'],
     ['檢查 Does he likes his job?','Does 後面的動詞要用原形 like。',ch('有錯','正確','無法判斷'),null,'「Does he likes his job?」這句正確還是有錯？'],
     ['選出有錯的兩句','He go to work by bus. 和 Does he likes his job? 有錯。']],
    [1,'He doesn\'t work on Sundays. 為什麼正確？','doesn\'t 配合 He，work 用原形','Sundays 有 s，所以動詞不用加 s','work 是不能加 s 的動詞，否定也一樣','否定句：第三人稱單數用 doesn\'t，動詞用原形。'],
    ['肯定句：主詞是第三人稱單數，動詞有沒有變化？','問句和否定句：助動詞後面的動詞是不是原形？'],
    [['aux_verb',[1,2],'否定句的助動詞後面用原形 work 是對的。再檢查問句裡的動詞。',1],['third_s',[0,3],'My dad 是第三人稱單數，works 加 s 是對的。再檢查另一句肯定句的動詞。',0],['aux',[3,4],'簡答用 does 是對的。再檢查肯定句的動詞有沒有變化。',0]]),
  make(a(11),S1,3,false,'你想問商店幾點開門。把字排成正確的問句。',od('What time','does','the store','open?'),
    [['選出助動詞後面的字','助動詞 does 後面先放主詞 the store。',ch('the store','open?','What time'),null,'問句裡，助動詞 does 後面緊接著放哪一個？'],
     ['排出問句','疑問詞＋does＋主詞＋動詞原形。']],
    [0,'open 為什麼沒有加 s？','前面已經有 does','store 是地方，地方後面的動詞不變','問句最後一個字不能加 s','the store 是第三人稱單數，由 does 表示。動詞用原形。'],
    ['疑問詞放最前面。','疑問詞後面是助動詞，再來是主詞。'],
    [['word_order',[0,2,1,3],'問句的助動詞要放在主詞前面。'],['word_order',[0,1,3,2],'助動詞後面先放主詞，動詞放在主詞後面。',0]]),
  make(a(12),S1,3,true,'自然課的事實，用括號裡的字填空：The sun ___ (rise) in the east. Water ___ (boil) at 100°C.',fl('rises','boils'),
    [['判斷用哪一種時態','太陽從東邊升起、水在 100°C 沸騰，是不會變的事實，用現在簡單式。',ch('現在簡單式','現在進行式','兩種都不能用'),null,'這兩句說的是自然課的事實，要用哪一種時態？'],
     ['填入兩格','The sun 和 Water 都是第三人稱單數，動詞加 s。']],
    [0,'不會變的事實為什麼用現在簡單式？','簡單式說習慣，也說固定不變的事','事實很久以前就存在了','事實此刻也正在發生','固定不變的事和習慣一樣，都用現在簡單式。'],
    ['這兩句說的是永遠如此的事。','The sun 和 Water 各是一樣東西。'],
    [['third_s',['rise','boil'],'主詞是一樣東西，是第三人稱單數。動詞要變化。'],['tense',['is rising','is boiling'],'這是固定的事實，不是此刻才發生的事。',0],['third_s',['rises','boil'],'Water 也是第三人稱單數。第二格的動詞要變化。']]),
  make(a(13),S1,3,true,'公車時刻表寫著 Bus 12：7:15。哪一句正確說出這件固定的事？',
    ch('The bus leaves at 7:15 every morning.','The bus leave at 7:15 every morning.','The bus is leave at 7:15 every morning.','The buses leaves at 7:15 every morning.'),
    [['判斷主詞','The bus 是一輛公車，是第三人稱單數。',pick(0,THIRD),null,'主詞 The bus 是不是第三人稱單數？'],
     ['選出句子','時刻表是固定的事，用簡單式。動詞 leave 加 s。']],
    [0,'公車不是人，為什麼動詞也要加 s？','一樣東西也是第三人稱單數','公車上有很多人，算複數加 s','時刻表有數字，數字後面加 s','he、she、it、一個人、一樣東西，都是第三人稱單數。'],
    ['時刻表每天都一樣，是固定的事。','主詞是一輛公車。'],
    [['third_s',1,'The bus 是第三人稱單數，動詞要變化。'],['be_aux',2,'簡單式的一般動詞前面不加 be 動詞。'],['plural_s',3,'buses 是複數，動詞不加 s。而且表格只有一班公車。',0]]),
  make(a(14),S1,3,true,'Kevin 說：I play the guitar, but I don\'t sing. 把他的話說給別人聽：Kevin ___ the guitar, but he ___ sing.',fl('plays',["doesn't",'does not']),
    [['判斷主詞的改變','主詞從 I 變成 Kevin 和 he，是第三人稱單數。',ch('變成第三人稱單數','還是第一人稱','變成複數'),null,'把 Kevin 的話說給別人聽，主詞從 I 變成哪一種？'],
     ['填入兩格','play 加 s。don\'t 改成 doesn\'t。']],
    [0,'轉述時為什麼動詞要改？','主詞從 I 換成 Kevin，動詞要配合','轉述別人的話，動詞都要加 s','句子有 but，前後動詞要不同','動詞跟著主詞變化。主詞換了，動詞和助動詞都要檢查。'],
    ['主詞換成 Kevin 以後，是第幾人稱？','第一格是肯定句，第二格是否定句。兩格都要配合新的主詞。'],
    [['third_s',['play',"doesn't"],'主詞換成 Kevin，是第三人稱單數。第一格的動詞要變化。'],['aux',['plays',"don't"],'主詞是 he。否定要用有 es 的那一個。'],['third_s',['play',"don't"],'主詞從 I 換成 Kevin 了。兩格都要配合新的主詞。',0]]),
  // s2: present progressive and choosing between the two tenses
  make(c(1),S2,2,true,'電話裡。A: Where is Dad? B: He is in the kitchen. 用括號裡的字填入兩個字：He ___ ___ (cook) dinner.',fl('is','cooking'),
    [['判斷是習慣還是此刻','A 問爸爸此刻在哪裡。B 說他此刻在廚房做的事。',pick(1,TENSES),null,'要填空的這一句，說的是哪一種情況？'],
     ['填入兩格','進行式：He 配 is，cook 加 ing。']],
    [0,'這句沒有 now，為什麼用進行式？','對話在說爸爸此刻做的事','廚房裡做的事都用進行式','回答問句都要用進行式','沒有時間線索時，看前後文。這裡說的是此刻。'],
    ['A 問的是此刻的事。','進行式有兩個部分：be 動詞和動詞 ing。'],
    [['tense',['is','cook'],'be 動詞後面的動詞要加 ing。'],['be_agree',['are','cooking'],'He 是一個人，不配 are。'],['tense',['does','cook'],'這句說的是此刻正在做的事，不是習慣。',0]]),
  make(c(2),S2,2,true,'這句有錯：Look! The baby sleeping. 依 Look! 的線索，哪一個說明正確？',ch('sleeping 前面少了 be 動詞 is','sleeping 要改成 sleeps','Look 要改成 Looks','baby 要改成 babies'),
    [['判斷時態','Look! 表示此刻，要用進行式。',pick(1,TENSES),null,'Look! 這個線索表示哪一種情況？'],
     ['找出少了什麼','進行式是 be 動詞加動詞 ing。這句只有 ing。']],
    [1,'為什麼只有 sleeping 不行？','ing 前面要有 be 動詞','sleeping 是名詞，不能當動詞','baby 是單數，動詞要加 s 不加 ing','進行式要兩個部分都有：am、is、are 加上動詞 ing。'],
    ['Look! 表示動作此刻正在發生。','檢查進行式的兩個部分是不是都有。'],
    [['tense',1,'Look! 表示此刻，不是習慣，要用進行式。',0],['reason',2,'Look! 是叫對方看，不用加 s。'],['reason',3,'只有一個 baby 沒有錯。看動詞的部分。']]),
  make(c(3),S2,2,true,'哪一句說的是「此刻正在發生」的事？',ch('My mom is watering the flowers.','My mom waters the flowers every morning.','My mom often waters the flowers.','My mom waters the flowers on Sundays.'),
    [['找出動詞的樣子不同的一句','只有一句的動詞是「be 動詞＋ing」。',ch('is watering 那一句','every morning 那一句','on Sundays 那一句'),null,'哪一句的動詞是「be 動詞＋ing」的樣子？'],
     ['選出句子','「be 動詞＋ing」是進行式，說此刻正在做的事。']],
    [0,'另外三句為什麼不是此刻？','它們有 every morning 這類習慣線索','它們的動詞有加 s，加 s 表示過去','它們的句子比較長，長句說的是習慣','這些字表示重複發生，動詞用簡單式 waters。'],
    ['看每一句動詞的樣子。','再看有沒有表示「重複發生」的字。'],
    [['tense',1,'every morning 表示每天早上重複，是習慣。',0],['tense',2,'often 是「常常」，是習慣。',0],['tense',3,'on Sundays 表示每個星期日，是習慣。',0]]),
  make(c(4),S2,2,true,'你看到學生此刻在打掃。把字排成正確的句子。',od('The students','are','cleaning','the classroom.'),
    [['選出這句的 be 動詞位置','be 動詞緊接在主詞後面，再接動詞 ing。',ch('主詞和 cleaning 中間','句子最後','cleaning 後面'),null,'be 動詞 are 要放在句子的哪個位置？'],
     ['排出整句','主詞＋are＋cleaning＋其他。']],
    [0,'are 為什麼放在 cleaning 前面？','be 動詞在前，動詞 ing 在後','are 是助動詞，要放在主詞前面','cleaning 是形容詞，要放在 are 後面','進行式：主詞＋be 動詞＋動詞 ing。'],
    ['主詞放最前面。','be 動詞和動詞 ing 要連在一起，be 動詞在前。'],
    [['word_order',[0,2,1,3],'be 動詞要放在動詞 ing 前面。'],['word_order',[1,0,2,3],'這句不是問句。主詞放最前面。',0]]),
  make(c(5),S2,2,true,'描述公園此刻的情形，每一句填入兩個字：Two boys ___ ___ (run). A girl ___ ___ (ride) a bike.',fl('are','running','is','riding'),
    [['選出兩句的 be 動詞','Two boys 是複數，配 are。A girl 是一個人，配 is。',ch('are 和 is','is 和 are','兩句都用 is'),null,'主詞 Two boys 和 A girl，各配哪一個 be 動詞？'],
     ['填入四格','run 要重複 n 再加 ing。ride 要去掉 e 再加 ing。']],
    [1,'run 和 ride 加 ing 的方法為什麼不同？','run 是短母音加子音，ride 是 e 結尾','run 只有三個字母，三個字母的字都要重複字尾','ride 是不規則動詞，run 是規則動詞','run 重複字尾寫成 running。ride 去掉 e 寫成 riding。'],
    ['每一句先數主詞的人數，選 be 動詞。','再看動詞的字尾，決定怎麼加 ing。'],
    [['spell',['are','runing','is','rideing'],'這兩個動詞不能直接加 ing。看字尾，要先變化。'],['be_agree',['is','running','are','riding'],'be 動詞放反了。Two boys 是複數，A girl 是一個人。',0],['spell',['are','running','is','rideing'],'ride 的字尾是不發音的 e。要先去掉 e。']]),
  make(c(6),S2,2,true,'看線索。哪 3 句的空格要用現在進行式？',mu([0,1,4],'Listen! Someone ___ (knock) on the door.','Shh! The baby ___ (sleep) right now.','My dad ___ (drive) to work every day.','She ___ (visit) her grandma on weekends.','I can\'t talk now. I ___ (do) my homework.'),
    [['找出表示此刻的線索','Listen!、right now、now 都表示此刻。',ch('Listen!、right now、now','every day、on weekends','句子裡的主詞'),null,'哪些字詞表示事情此刻正在發生？'],
     ['選出全部','有此刻線索的三句用進行式。every day、on weekends 是習慣。']],
    [0,'every day 那一句為什麼不選？','every day 表示每天重複，是習慣','開車是狀態，不是動作','主詞 My dad 不能配進行式','習慣用現在簡單式：My dad drives to work every day.'],
    ['每一句找時間線索。','表示此刻的線索用進行式。表示重複的線索用簡單式。'],
    [['tense',[0,1,2],'every day 表示每天重複，是習慣。看最後一句的前半：說話的人此刻不能講話。',0],['tense',[0,1,3],'on weekends 表示每個週末，是習慣。看最後一句的前半：說話的人此刻不能講話。',0],['tense',[0,2,4],'every day 表示每天重複，是習慣。right now 才是此刻。',0]]),
  make(c(7),S2,3,false,'用括號裡的字填入三個字：My dad usually ___ (drive) to work, but today he ___ ___ (take) the bus.',fl('drives','is','taking'),
    [['判斷前半句','usually 是「通常」，說的是習慣，用簡單式。',pick(0,TENSES),null,'前半句的 usually 表示哪一種情況？'],
     ['判斷後半句','but today 說今天和平常不同，是此刻這段時間的事，用進行式。',pick(1,TENSES),null,'後半句的 but today 表示哪一種情況？'],
     ['填入三格','drive 加 s。he 配 is。take 去掉 e 加 ing。']],
    [1,'同一句話為什麼用兩種時態？','前半是習慣，後半是今天的情形','一句話有兩個動詞，時態要不同','but 後面的動詞一定用進行式','but 把「通常」和「今天」分開。兩邊說的事不同，時態就不同。'],
    ['找兩個時間線索：usually 和 today。','usually 是習慣。主詞 My dad 是第三人稱單數。','今天和平常不同，用進行式。注意 take 的字尾。'],
    [['third_s',['drive','is','taking'],'My dad 是第三人稱單數，第一格的動詞要變化。',0],['spell',['drives','is','takeing'],'take 的字尾是不發音的 e。要先去掉 e。'],['tense',['is driving','is','taking'],'usually 表示習慣，前半句不用進行式。',0]]),
  make(c(8),S2,3,false,'你此刻很渴。哪一句正確？',ch('I want some water now.','I am wanting some water now.','I wanting some water now.','I wants some water now.'),
    [['判斷 want 是哪一種動詞','want 是「想要」，是心裡的狀態，不是動作。',ch('狀態','動作','兩種都不是'),null,'want（想要）是動作，還是狀態？'],
     ['選出句子','狀態動詞有 now 也用簡單式。主詞 I，動詞不加 s。']],
    [0,'句子有 now，為什麼不用進行式？','want 是狀態動詞','now 放在句尾時不用進行式','water 不可數，不能配進行式','like、know、want 說的是狀態。說此刻也用簡單式。'],
    ['先想 want 是動作，還是心裡的狀態。','狀態動詞不加 ing。再看主詞是 I。'],
    [['state',1,'want 是狀態，不是動作，不用進行式。',0],['state',2,'want 不加 ing。而且 ing 不能單獨當動詞。',0],['plural_s',3,'主詞是 I，動詞不加 s。']]),
  make(c(9),S2,3,false,'She is reading a book. 和 She reads a book every night. 這兩句的差別是什麼？',
    ch('第一句是此刻，第二句是每晚的習慣','第一句是習慣，第二句是此刻正在讀','兩句的意思完全相同，只是寫法不同','第一句是過去的事，第二句是現在的事'),
    [['判斷第一句','is reading 是「be 動詞＋ing」，是進行式。',pick(1,TENSES),null,'第一句「She is reading a book.」是哪一種情況？'],
     ['比較兩句','第二句是簡單式，又有 every night，是習慣。']],
    [0,'怎麼從動詞看出第一句是此刻？','動詞是「be 動詞＋ing」','句子裡沒有時間的字','動詞後面有受詞','進行式的樣子是 am、is、are 加動詞 ing，說此刻正在做的事。'],
    ['看兩句動詞的樣子有什麼不同。','再看第二句的時間線索。'],
    [['tense',1,'弄反了。「be 動詞＋ing」說的是此刻。',0],['tense',2,'動詞的樣子不同，意思也不同。',0],['tense',3,'兩句都是現在式，沒有過去的事。',0]]),
  make(c(10),S2,3,false,'下面有兩句有錯。選出有錯的兩句。',mu([1,2],'Look! It is raining.','My brother is play a game now.','I am knowing his name.','We have English class every Monday.','They are swimming right now.'),
    [['檢查 is play','be 動詞後面的動詞要加 ing：is playing。',ch('有錯','正確','無法判斷'),null,'「My brother is play a game now.」正確還是有錯？'],
     ['檢查 am knowing','know 是狀態動詞，不用進行式。要寫 I know his name.',ch('有錯','正確','無法判斷'),null,'「I am knowing his name.」這句正確還是有錯？'],
     ['選出有錯的兩句','My brother is play a game now. 和 I am knowing his name. 有錯。']],
    [1,'I am knowing his name. 為什麼錯？','know 是狀態，不用進行式','主詞 I 要配 is，不是 am','name 前面有 his，動詞不能加 ing','know、like、want 是狀態動詞，用簡單式。'],
    ['進行式要有 be 動詞和動詞 ing，兩個都要有。','有些動詞說的是狀態，不用進行式。'],
    [['tense',[1,3],'every Monday 是習慣，用簡單式 have 是對的。再檢查有沒有狀態動詞用了進行式。',1],['tense',[0,2],'Look! 表示此刻，is raining 是對的。再檢查 be 動詞後面的動詞有沒有加 ing。',0],['tense',[2,4],'right now 表示此刻，are swimming 是對的。再檢查 be 動詞後面的動詞有沒有加 ing。',0]]),
  make(c(11),S2,3,false,'用括號裡的字填入三個字：It is seven p.m. Mom ___ ___ (wash) the dishes. She ___ (wash) them every night.',fl('is','washing','washes'),
    [['判斷第二句','第一句說此刻是晚上七點。第二句說媽媽此刻在做的事。',pick(1,TENSES),null,'第二句（Mom 那一句）說的是哪一種情況？'],
     ['判斷第三句','every night 表示每晚重複，是習慣。',pick(0,TENSES),null,'第三句的 every night 表示哪一種情況？'],
     ['填入三格','進行式 is washing。簡單式：wash 字尾是 sh，加 es。']],
    [1,'同一個動詞 wash 為什麼寫法不同？','一句說此刻，一句說每晚的習慣','一句的主詞是 Mom，一句是 She','dishes 和 them 不同','此刻用進行式，習慣用簡單式。主詞都是媽媽一個人。'],
    ['第二句：It is seven p.m. 表示在說此刻。','第三句：找時間線索。','wash 的字尾是 sh。'],
    [['spell',['is','washing','washs'],'wash 的字尾是 sh，不能直接加 s。'],['third_s',['is','washing','wash'],'She 是第三人稱單數，第三格的動詞要變化。'],['tense',['is','washing','is washing'],'every night 表示習慣，第三格不用進行式。',1]]),
  make(c(12),S2,3,true,'Amy 在電話裡說：I usually walk to school, but I am taking the bus this week. Amy 這個星期怎麼上學？',ch('搭公車','走路','先走路，再搭公車','沒有上學'),
    [['判斷 usually walk','usually 加簡單式，說的是平常的習慣：平常走路。',ch('平常的習慣','這個星期的事','已經結束的事'),null,'「I usually walk to school」說的是哪一種情況？'],
     ['判斷 am taking the bus this week','進行式加 this week，說的是這個星期正在發生的事：搭公車。']],
    [1,'怎麼知道搭公車是這個星期的事？','動詞是 am taking，後面有 this week','the bus 寫在句子後半','but 後面的事才是真的','進行式也說「這一陣子」正在發生、和平常不同的事。'],
    ['句子用 but 分成兩半。兩半的時態不同。','題目問的是這個星期。找 this week 在哪一半。'],
    [['tense',1,'走路是 usually，說的是平常的習慣。題目問這個星期。',0],['tense',2,'but 前後是兩種不同的情形，不是同一天做兩件事。',0],['fact',3,'Amy 沒有說不上學。她說的是上學的方式。']]),
  make(c(13),S2,3,true,'足球賽轉播，用括號裡的字填入三個字：Number 7 ___ ___ (run) to the goal now! He ___ (score) in every game.',fl('is','running','scores'),
    [['判斷第一句','now 表示此刻，用進行式。',pick(1,TENSES),null,'第一句的 now 表示哪一種情況？'],
     ['判斷第二句','in every game 表示每一場比賽都這樣，是習慣，用簡單式。',pick(0,TENSES),null,'第二句的 in every game 表示哪一種情況？'],
     ['填入三格','is running（重複 n）。He 是第三人稱單數，score 加 s。']],
    [1,'in every game 為什麼是習慣？','every 表示每一場都重複','game 是比賽，比賽的事都算習慣','這句放在最後，最後一句說習慣','every day、every night、every game 都表示重複，用簡單式。'],
    ['第一句的線索是 now。','第二句的線索是 every。','run 加 ing 時要注意字尾。'],
    [['spell',['is','runing','scores'],'run 是「短母音＋一個子音」。要重複最後一個字母再加 ing。'],['third_s',['is','running','score'],'He 是第三人稱單數，第三格的動詞要變化。'],['tense',['is','running','is scoring'],'every game 表示習慣，第三格不用進行式。',1]]),
  make(c(14),S2,3,true,'句子 Tom plays the guitar every day. 把 every day 換成 right now。動詞 plays 要改成什麼？',ch('is playing','plays','playing','are playing'),
    [['判斷新的線索','right now 表示此刻，要用進行式。',pick(1,TENSES),null,'新的線索 right now 表示哪一種情況？'],
     ['選出動詞','Tom 是一個人，配 is。play 直接加 ing。']],
    [0,'換了時間線索，為什麼動詞要跟著改？','every day 是習慣，right now 是此刻','right now 在句尾，句尾的線索要用 ing','guitar 是樂器，彈樂器的動作用進行式','時間線索決定用簡單式還是進行式。'],
    ['right now 是習慣，還是此刻？','進行式要有 be 動詞。Tom 是一個人。'],
    [['tense',1,'right now 表示此刻，不能再用簡單式。',0],['no_be',2,'進行式少了 be 動詞。'],['be_agree',3,'Tom 是一個人，不配 are。']])
]

// Mix sets: four linked questions each; every question uses a different judgment.
const m = (n,k) => id + '.m' + n + '.q' + k
const links = [0,1,2].map(from => ({from,to:from+1}))
const mix_sets = [
  { id:id+'.m1', version:1, skills:[S1], context:'平日作息調查：Ken 每天 6:30 起床，走路上學，不吃早餐。他的爸媽 7:00 開車上班。', links, items:[
    make(m(1,1),S1,2,false,'用括號裡的字填空：Ken ___ (get) up at six thirty every day.',fl('gets'),
      [['判斷主詞','Ken 是一個人，是第三人稱單數。',pick(0,THIRD),null,'主詞 Ken 是不是第三人稱單數？'],['寫出動詞','get 直接加 s。']],
      [0,'every day 告訴我們什麼？','這是每天重複的習慣','這是此刻正在做的事','這件事昨天已經做完','習慣用現在簡單式。主詞是第三人稱單數時動詞加 s。'],
      ['every day 表示習慣，用簡單式。','主詞 Ken 是一個人。'],
      [['third_s','get','Ken 是第三人稱單數，動詞要變化。',0],['tense','is getting','every day 表示習慣，不用進行式。',0]]),
    make(m(1,2),S1,2,false,'要說 Ken 不吃早餐。哪一句正確？',ch('Ken doesn\'t eat breakfast.','Ken don\'t eat breakfast.','Ken doesn\'t eats breakfast.','Ken isn\'t eat breakfast.'),
      [['選出助動詞','Ken 是第三人稱單數，否定用 doesn\'t。',ch('doesn\'t','don\'t','isn\'t'),null,'要說 Ken「不」吃早餐，動詞前面用哪一個字？'],['選出整句','doesn\'t 後面的動詞用原形 eat。']],
      [1,'eat 為什麼不加 s？','doesn\'t 已經配合主詞，動詞用原形','breakfast 不可數','否定句的動詞要去掉字尾','助動詞後面的動詞一律用原形。'],
      ['一般動詞的否定句要用助動詞。','看主詞是不是第三人稱單數，再看助動詞後面的動詞。'],
      [['aux',1,'Ken 是第三人稱單數，不配 don\'t。',0],['aux_verb',2,'助動詞後面的動詞用原形，不加 s。'],['be_aux',3,'eat 是一般動詞，否定句不用 be 動詞。',0]]),
    make(m(1,3),S1,2,false,'說爸媽的事，用括號裡的字填空：His parents ___ (drive) to work at seven.',fl('drive'),
      [['判斷主詞','His parents 是爸爸和媽媽兩個人，是複數。',pick(1,THIRD),null,'主詞 His parents 是不是第三人稱單數？'],['寫出動詞','複數主詞，動詞用原形。']],
      [0,'這一格為什麼和 Ken 那一句不同？','主詞從一個人變成兩個人','時間從六點三十分變成七點整','動作從走路變成開車','只有第三人稱單數的動詞加 s。parents 是複數。'],
      ['parents 是幾個人？','複數主詞的動詞不用變化。'],
      [['plural_s','drives','His parents 是兩個人，動詞不用加 s。',0],['tense','are driving','這是每天固定的事，不用進行式。']]),
    make(m(1,4),S1,3,false,'你想確認 Ken 是不是走路上學。把字排成正確的問句。',od('Does','Ken','walk','to school?'),
      [['選出問句開頭的字','Ken 是第三人稱單數，問句用 Does 開頭。',ch('Does','Ken','walk'),null,'這個問句要用哪一個字開頭？'],['排出問句','Does＋主詞＋動詞原形＋其他。']],
      [1,'walk 為什麼沒有加 s？','Does 已經配合主詞','Ken 是名字，名字後面不加 s','school 是地方，地方前面用原形','助動詞後面的動詞一律用原形。'],
      ['問句的第一個字是助動詞。','助動詞後面先放主詞，再放動詞。'],
      [['word_order',[1,0,2,3],'這是問句。助動詞要放在主詞前面。'],['word_order',[0,2,1,3],'助動詞後面先放主詞，再放動詞。']])
  ]},
  { id:id+'.m2', version:1, skills:[S1], context:'Mia 寫了一段短文介紹好朋友，裡面有錯：(1) My best friend is Sara. (2) She live near my house. (3) She plays the violin. (4) She don\'t like sports. (5) We go to school together.', links, items:[
    make(m(2,1),S1,2,false,'先找出有錯的 2 句。',mu([1,3],'第 (1) 句','第 (2) 句','第 (3) 句','第 (4) 句','第 (5) 句'),
      [['檢查第 (2) 句','She 是第三人稱單數，live 要加 s。有錯。',ch('有錯','正確','無法判斷'),null,'第 (2) 句「She live near my house.」正確還是有錯？'],['選出全部有錯的句子','第 (2) 句動詞沒有加 s。第 (4) 句 She 要配 doesn\'t。']],
      [0,'第 (3) 句為什麼正確？','She 是第三人稱單數，plays 有加 s','violin 是樂器，樂器前面加 s','這句沒有 not，沒有 not 就正確','主詞和動詞配合：She plays。'],
      ['找出每一句的主詞和動詞。','主詞是 She 的句子，動詞或助動詞有沒有配合？','一共有兩句有錯。'],
      [['plural_s',[1,4],'第 (5) 句主詞是 We，動詞不變，是正確的。再檢查否定句的助動詞。'],['third_s',[2,3],'第 (3) 句 plays 有加 s，是正確的。再檢查另一句肯定句的動詞。',0],['be_aux',[0,3],'第 (1) 句用 be 動詞介紹名字，是正確的。再檢查肯定句的動詞有沒有變化。',0]]),
    make(m(2,2),S1,2,false,'改第 (2) 句，填入一個字：She ___ near my house.',fl('lives'),
      [['判斷主詞','She 是第三人稱單數。',pick(0,THIRD),null,'主詞 She 是不是第三人稱單數？'],['寫出動詞','live 直接加 s。']],
      [1,'live 要怎麼變化？',S_RULES[0],S_RULES[1],S_RULES[2],'live 的字尾是 e，直接加 s。'],
      ['主詞 She 是第三人稱單數。','在原來的動詞後面加一個字母。'],
      [['third_s','live','She 是第三人稱單數，動詞要變化。',0],['tense','is living','這句說的是固定的事，用簡單式。']]),
    make(m(2,3),S1,2,false,'改第 (4) 句，填入助動詞：She ___ like sports.',fl(["doesn't",'does not']),
      [['判斷主詞','She 是第三人稱單數。',pick(0,THIRD),null,'主詞 She 是不是第三人稱單數？'],['寫出助動詞','第三人稱單數的否定用 doesn\'t。']],
      [0,'原來的 don\'t 為什麼不對？','She 是第三人稱單數','don\'t 只能用在問句的回答','sports 是複數，要配 doesn\'t','She 是第三人稱單數，要用有 es 的那一個。'],
      ['主詞是 She。','第三人稱單數用有 es 的那一個。'],
      [['aux',"don't",'She 是第三人稱單數，要換一個助動詞。',0],['be_aux',"isn't",'like 是一般動詞，否定句不用 be 動詞。']]),
    make(m(2,4),S1,3,false,'第 (5) 句 We go to school together. 的 go 要不要改成 goes？原因是什麼？',
      ch('不用改。主詞 We 是複數','要改。句子在說 Sara','要改。每一句的動詞都要加 es','不用改。go 這個動詞不能加 es'),
      [['找出主詞','主詞是 We。',ch('We','school','Sara'),null,'第 (5) 句的主詞是哪一個字？'],['選出判斷和原因','We 不是第三人稱單數，動詞用原形。']],
      [0,'為什麼要先找主詞？','動詞要不要變化，由主詞決定','主詞在最前面，要照順序檢查','主詞錯了，整句就要重寫','只有第三人稱單數的主詞，動詞才加 s 或 es。'],
      ['這一句的主詞是哪一個字？','它是不是第三人稱單數？'],
      [['reason',1,'這一句的主詞是 We，不是 Sara。',0],['reason',2,'動詞要看主詞，不是每一句都加。'],['reason',3,'go 可以加 es，例如 She goes.']])
  ]},
  { id:id+'.m3', version:1, skills:[S1,S2], context:'星期六下午四點。Joy 的習慣是每個星期六下午打羽球。今天下雨，她此刻在家看影片。', links, items:[
    make(m(3,1),S1,2,false,'說 Joy 的習慣，用括號裡的字填空：Joy ___ (play) badminton every Saturday afternoon.',fl('plays'),
      [['判斷時間線索','every Saturday afternoon 表示每週重複，是習慣。',pick(0,TENSES),null,'every Saturday afternoon 表示哪一種情況？'],['寫出動詞','簡單式。Joy 是第三人稱單數，play 加 s。']],
      [0,'這句為什麼不用進行式？','每個星期六都做，是習慣','打羽球是運動，運動用簡單式','今天下雨沒打，所以不用進行式','習慣用簡單式。今天有沒有打，不影響習慣的說法。'],
      ['every 表示重複發生。','主詞 Joy 是一個人。'],
      [['tense','is playing','every Saturday afternoon 表示習慣，不是此刻。',0],['third_s','play','時態對了。Joy 是第三人稱單數，動詞要變化。']]),
    make(m(3,2),S2,2,false,'說 Joy 此刻做的事，用括號裡的字填入兩個字：Right now, she ___ ___ (watch) a video at home.',fl('is','watching'),
      [['判斷時間線索','Right now 表示此刻。',pick(1,TENSES),null,'Right now 表示哪一種情況？'],['填入兩格','進行式：she 配 is，watch 直接加 ing。']],
      [0,'Right now 告訴我們什麼？','動作此刻正在發生','動作每天都會發生','動作剛剛已經結束','此刻正在做的事用進行式。'],
      ['Right now 表示此刻。','進行式有兩個部分：be 動詞和動詞 ing。'],
      [['tense',['is','watches'],'be 動詞後面的動詞要加 ing，不是加 es。'],['tense',['is','watch'],'be 動詞後面的動詞要加 ing。'],['be_agree',['are','watching'],'she 是一個人，不配 are。']]),
    make(m(3,3),S2,2,false,'It ___ now, so Joy is at home. 空格要填哪一個？',ch('is raining','rains','raining','rain'),
      [['判斷時間線索','now 表示此刻。',pick(1,TENSES),null,'句子裡的 now 表示哪一種情況？'],['選出動詞','進行式：It 配 is，rain 加 ing。']],
      [1,'為什麼不能只填 raining？','ing 前面要有 be 動詞','raining 是名詞，不能放在 It 後面','It 是東西，東西不能做動作','進行式要有 am、is、are，再加動詞 ing。'],
      ['now 表示此刻。','進行式的兩個部分都要有。'],
      [['tense',1,'now 表示此刻，不用簡單式。',0],['no_be',2,'進行式少了 be 動詞。'],['tense',3,'It 是第三人稱單數，而且這句說的是此刻。',0]]),
    make(m(3,4),S2,3,false,'同樣在說 Joy，為什麼一句用 plays，另一句用 is watching？',
      ch('打羽球是習慣，看影片是此刻的事','打羽球在戶外，看影片在室內','play 這個動詞不能加 ing','主詞從 Joy 換成 she'),
      [['判斷 plays 那一句','every Saturday afternoon 是習慣，用簡單式。',pick(0,TENSES),null,'用 plays 的那一句，說的是哪一種情況？'],['比較並說明','Right now 是此刻，用進行式。']],
      [0,'時態由什麼決定？','說的是習慣，還是此刻正在做的事','動作在室內還是戶外發生','主詞是名字還是代名詞','簡單式說習慣，進行式說此刻。和地點、主詞的寫法無關。'],
      ['看兩句各自的時間線索。','一個表示重複發生，一個表示此刻。'],
      [['reason',1,'時態和地點無關。看時間線索。'],['reason',2,'play 可以加 ing，例如 She is playing.'],['reason',3,'Joy 和 she 是同一個人，都是第三人稱單數。']])
  ]}
]

export const unit = {
  id, subject:'english', grade:7, title:'現在簡單式與現在進行式', task_line:'分辨平常的習慣和此刻的動作，寫出正確的動詞。',
  codes:['Ad-Ⅳ-1','B-Ⅳ-5'].map(code => ({code,note:'編碼待與官方領綱核對'})), grade_note:'年級為本專案安排',
  skills, concept, templates, bank, passages:[], mix_sets
}
