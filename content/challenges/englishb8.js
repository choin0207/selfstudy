// Challenge questions for englishb8 (DESIGN_L5). Fixed items; options are shuffled by the screen.
const step = (kind, name, text, from) => ({ kind, name, text, ...(from && { from }) })
const err = (match, message) => ({ match, message })

export const challenge = { unit: 'englishb8', version: 1, sets: [
  { id: 'englishb8.h1', theme: '太空', title: '行星的一圈和一年', data: 'real',
    question: '行星自轉一圈的時間，一定比它繞太陽一圈的時間短嗎？',
    context: [
      '表格的數字是查證過的資料。spin 是旋轉，turn 是行星自轉一圈，year 是繞太陽一圈。自轉一圈的時間，不等於那個行星上從日出到下一次日出的一天。',
      'A planet spins. One full spin is one turn. A planet also goes around the Sun. One trip around the Sun is one year on that planet. The table shows the two times for four planets. The numbers are in Earth days.'],
    figure: { type: 'table', alt: '四個行星自轉一圈和繞太陽一圈各要幾個地球日。', data: [
      ['Planet', 'One turn (Earth days)', 'One year (Earth days)'],
      ['Mercury', '59', '88'],
      ['Venus', '243', '225'],
      ['Earth', '1', '365'],
      ['Mars', '1.03', '687']] },
    needs: ['englishb8.s1'],
    sources: [{ title: 'NASA NSSDC：Planetary Fact Sheet（自轉週期：水星 1407.6、金星 5832.5、地球 23.9、火星 24.6、木星 9.9、土星 10.7 小時；公轉週期：88.0、224.7、365.2、687.0 天）', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/', checked: '2026-12-25' }],
    expect: '一定。每個行星自轉一圈，都比繞太陽一圈短很多。',
    finding: '不一定。金星自轉一圈要 243 個地球日，繞太陽一圈只要 225 個地球日。',
    why: ['表格裡，地球轉一圈是 1 天，一年是 365 天，差很多。', '金星那一列，One turn 的數字比 One year 的數字大。', '所以在金星上，自轉一圈比一年還長。'],
    items: [
      { id: 'englishb8.h1.q1', version: 1, moves: ['select_info', 'multi_step'], uses: [], decide: true,
        prompt: 'Ray 要在海報上寫兩句比較「一年長短」的句子。選出兩句和表格相符、而且形式正確的句子。',
        answer: { type: 'multi', value: [0, 1], options: [
          'A year on Mercury is shorter than a year on Venus.',
          'A year on Earth is shorter than a year on Mars.',
          'A year on Venus is more shorter than a year on Earth.',
          'A year on Earth is shorter than a year on Venus.',
          'A year on Mars is as short as a year on Earth.'] },
        unique_reason: 'One year 那一欄是 88、225、365、687。水星比金星短，地球比火星短，這兩句對。more shorter 把 more 和 er 一起用，形式不對。地球的一年比金星長。火星和地球的一年不一樣長。',
        hints: ['這一題只看 One year 那一欄。', 'A is shorter than B：A 的數字要比 B 小。', '比較級已經加了 er，前面還可以再加 more 嗎？as short as 是什麼意思？'],
        errors: [
          err([0, 2], '內容對了，但是 shorter 已經是比較級，前面不能再加 more。'),
          err([0, 3], '地球的一年是 365 天，金星是 225 天。than 前面的要是比較短的那一個。'),
          err([1, 4], 'as short as 是「一樣短」。火星是 687 天，地球是 365 天，不一樣。')],
        solution: [
          step('infer', '讀出四個數字', 'One year 那一欄：Mercury 88、Venus 225、Earth 365、Mars 687。'),
          step('infer', '檢查內容', '88 比 225 小，365 比 687 小，所以水星比金星短、地球比火星短。地球比金星短的那一句不對。'),
          step('decide', '檢查形式', 'more shorter 的形式不對。as short as 表示一樣，和表格不符。剩下兩句。')] },
      { id: 'englishb8.h1.q2', version: 1, moves: ['select_info', 'counterexample'], uses: [],
        prompt: '照表格回答，每格寫一個英文字，用 long 的正確形式。Q: On Venus, is one turn shorter than one year? A: No, it isn\'t. One turn is (1)＿＿ (2)＿＿ one year.',
        answer: { type: 'fill', blanks: [{ value: 'longer' }, { value: 'than' }] },
        unique_reason: '金星那一列是 243 和 225，自轉一圈比較長。兩個東西相比，long 是短的形容詞，比較級加 er，後面接 than。',
        hints: ['先找到 Venus 那一列，比兩個數字。', '兩個東西相比、而且不一樣，用比較級。', 'long 是短的形容詞，比較級在字尾加 er。比較級後面要接哪一個字？'],
        errors: [
          err(['shorter', 'than'], '看 Venus 那一列：One turn 是 243，One year 是 225。哪一個比較長？'),
          err(['long', 'than'], '兩個東西相比，形容詞要用比較級。'),
          err(['longer', 'as'], '比較級後面接 than。as 用在「一樣」的句子。'),
          err(['longest', 'than'], '只有兩個東西在比，用比較級，不用最高級。')],
        solution: [
          step('infer', '比兩個數字', 'Venus 那一列：One turn 是 243，One year 是 225。243 比 225 大，所以自轉一圈比較長。'),
          step('infer', '選形式', '兩個相比、不一樣，用比較級。long 加 er。'),
          step('infer', '接上被比的', '比較級後面接 than：One turn is longer than one year.')] },
      { id: 'englishb8.h1.q3', version: 1, moves: ['multi_step', 'pattern'], uses: [],
        prompt: '再加兩個行星 Jupiter 和 Saturn。讀下面三句，把四個行星照「自轉一圈的時間」排列，時間最短的排最前面。One turn of Saturn is shorter than one turn of Earth. One turn of Jupiter is shorter than one turn of Saturn. One turn of Earth is a little shorter than one turn of Mars.',
        answer: { type: 'order', value: [0, 1, 2, 3], options: ['Jupiter', 'Saturn', 'Earth', 'Mars'] },
        unique_reason: '三句話是 Saturn 比 Earth 短、Jupiter 比 Saturn 短、Earth 比 Mars 短。連起來只有一種順序：Jupiter、Saturn、Earth、Mars。',
        hints: ['A is shorter than B：A 的時間比較短，排在 B 前面。', '先用第一句和第三句排出 Saturn、Earth、Mars。', '第二句說 Jupiter 和 Saturn 的先後。把 Jupiter 放進去。'],
        errors: [
          err([1, 0, 2, 3], '第二句：One turn of Jupiter is shorter than one turn of Saturn. than 前面的比較短。'),
          err([3, 2, 1, 0], '順序反了。題目要時間最短的排最前面。'),
          err([0, 1, 3, 2], '第三句：One turn of Earth is a little shorter than one turn of Mars. 地球比較短。')],
        solution: [
          step('infer', '讀第一句和第三句', 'Saturn 比 Earth 短，Earth 比 Mars 短。所以是 Saturn、Earth、Mars。'),
          step('infer', '讀第二句', 'Jupiter 比 Saturn 短，所以 Jupiter 在 Saturn 前面。'),
          step('decide', '排順序', 'Jupiter、Saturn、Earth、Mars。')],
        alt: { name: '先找最短的', steps: [
          step('infer', '找沒有出現在 than 後面的', '每一句 than 後面的行星，都不是最短的。Earth、Saturn、Mars 都出現在 than 後面，只有 Jupiter 沒有。所以 Jupiter 最短。'),
          step('infer', '再找最長的', 'Mars 只出現在 than 後面，沒有比任何行星短，所以最長。'),
          step('decide', '排中間', '第一句說 Saturn 比 Earth 短。順序是 Jupiter、Saturn、Earth、Mars。')] } },
      { id: 'englishb8.h1.q4', version: 1, moves: ['multi_step', 'cross_unit'], uses: ['englishb8.h1.q3'],
        prompt: '現在一共有六個行星：表格裡的四個，加上第 3 題的兩個。完成句子。第 1、3 格寫行星的英文名稱。第 2、4 格用括號裡的字，改成正確的形式，各寫一個英文字。Of the six planets, (1)＿＿ has the (2)＿＿ (short) turn, and (3)＿＿ has the (4)＿＿ (long) turn.',
        answer: { type: 'fill', blanks: [{ value: 'Jupiter' }, { value: 'shortest' }, { value: 'Venus' }, { value: 'longest' }] },
        unique_reason: '第 3 題排出 Jupiter 比 Saturn、Earth、Mars 都短，表格裡 Earth 又是四個裡最短的，所以六個裡最短的只有 Jupiter。表格的 243 最大，另外兩個比 Earth 還短，所以最長的只有 Venus。六個在比，用最高級，short 和 long 的最高級各只有一種寫法。',
        hints: ['六個行星裡，自轉一圈最短和最長的各是誰？表格只有四個，另外兩個要用第 3 題的順序。', '第 3 題的三句話說出另外兩個行星和 Earth 誰比較短。再看表格 One turn 那一欄最大的數字。', '三個以上選出「最」的那一個，用最高級：the 加上形容詞加 est。'],
        errors: [
          err(['Earth', 'shortest', 'Venus', 'longest'], '表格裡地球最短。但是第 3 題說，還有兩個行星自轉一圈比地球短。'),
          err(['Jupiter', 'shorter', 'Venus', 'longer'], '行星找對了。六個行星在比，要選出「最」的那一個，用最高級。'),
          err(['Jupiter', 'shortest', 'Mars', 'longest'], '第 3 題的四個行星裡 Mars 最長。但是表格裡還有數字更大的行星。'),
          err(['Saturn', 'shortest', 'Venus', 'longest'], '第 3 題有一句：One turn of Jupiter is shorter than one turn of Saturn.'),
          err(['Venus', 'longest', 'Jupiter', 'shortest'], '兩邊放反了。看括號裡的字：前面是 short，後面是 long。')],
        solution: [
          step('infer', '找最短的', '第 3 題排出 Jupiter 比 Saturn、Earth、Mars 都短。表格裡 Earth 的 1 是四個裡最小的，所以 Jupiter 是六個裡最短的。', 'englishb8.h1.q3'),
          step('infer', '找最長的', '表格的 One turn 那一欄，Venus 的 243 最大。Jupiter 和 Saturn 比 Earth 還短，所以 Venus 是六個裡最長的。'),
          step('infer', '寫最高級', '六個裡選出「最」的那一個，用最高級：short 變成 shortest，long 變成 longest。')] }] },

  { id: 'englishb8.h2', theme: '遊戲', title: '機器人賽跑遊戲', data: 'made',
    question: '時間數字最大的機器人，是跑得最快的嗎？',
    context: [
      '這是為題目設定的資料。遊戲是為題目設計的。track 是跑道。',
      'Four friends played a robot racing game. Each robot ran on the same track. The game showed the time of each robot. Amy\'s robot was faster than Ben\'s robot. Dora\'s robot was slower than Ben\'s robot. Cody\'s robot took more time than Dora\'s robot. No two of the four robots had the same time. The four times were 30, 40, 50 and 60 seconds.'],
    needs: ['englishb8.s1'], sources: [],
    expect: '是。數字最大的就是最快的。',
    finding: '不是。時間是 60 秒的 Cody 最慢。時間最少的 Amy 才是最快的。',
    why: ['同一條跑道，花的時間越少，就是跑得越快。', 'took more time 的意思是花了比較多時間，也就是比較慢。', '所以最大的數字 60 屬於最慢的機器人。'],
    items: [
      { id: 'englishb8.h2.q1', version: 1, moves: ['multi_step'], uses: [],
        prompt: '照短文，把四個人的機器人照快慢排列。最快的排最前面。',
        answer: { type: 'order', value: [0, 1, 3, 2], options: ['Amy 的機器人', 'Ben 的機器人', 'Cody 的機器人', 'Dora 的機器人'] },
        unique_reason: 'Amy 比 Ben 快，Dora 比 Ben 慢，Cody 花的時間比 Dora 多。三句連起來只有一種順序：Amy、Ben、Dora、Cody。',
        hints: ['A was faster than B：A 排在 B 前面。A was slower than B：A 排在 B 後面。', 'took more time 是花了比較多時間。花比較多時間的，是比較快還是比較慢？', '先排 Amy 和 Ben，再把 Dora 放到 Ben 後面，最後看 Cody 和 Dora。'],
        errors: [
          err([0, 1, 2, 3], 'Cody\'s robot took more time than Dora\'s robot. 花比較多時間的比較慢，所以 Cody 在 Dora 後面。'),
          err([0, 3, 1, 2], 'Dora\'s robot was slower than Ben\'s robot. Dora 比較慢，排在 Ben 後面。'),
          err([2, 3, 1, 0], '順序反了。題目要最快的排最前面。')],
        solution: [
          step('infer', '讀前兩句', 'Amy 比 Ben 快。Dora 比 Ben 慢。所以是 Amy、Ben、Dora。'),
          step('infer', '讀 took more time', 'Cody 花的時間比 Dora 多，所以 Cody 比 Dora 慢。'),
          step('decide', '排順序', 'Amy、Ben、Dora、Cody。')],
        alt: { name: '先分配秒數', steps: [
          step('infer', '把句子換成時間的大小', '比較快就是時間比較少。Amy 的時間比 Ben 少，Ben 比 Dora 少，Dora 比 Cody 少。'),
          step('infer', '分配四個數字', '四個時間不同，由少到多是 30、40、50、60。所以 Amy 30、Ben 40、Dora 50、Cody 60。'),
          step('decide', '照時間排', '時間少的在前：Amy、Ben、Dora、Cody。')] } },
      { id: 'englishb8.h2.q2', version: 1, moves: ['multi_step', 'work_backward'], uses: ['englishb8.h2.q1'],
        prompt: '完成句子。第一格寫一個人的名字。第二格用 slow 的正確形式，寫一個英文字。第三格寫數字。(1)＿＿\'s robot was the (2)＿＿ of the four. Its time was (3)＿＿ seconds.',
        answer: { type: 'fill', blanks: [{ value: 'Cody' }, { value: 'slowest' }, { value: '60', accept: ['sixty'] }] },
        unique_reason: '四個在比、前面有 the，要用最高級，slow 的最高級只有一種寫法。照第 1 題的順序，排最後的只有一個人。最慢的機器人花的時間最多，四個時間裡最大的只有一個。',
        hints: ['四個在比，句子裡有 the ... of the four。形容詞要用哪一種形式？', '第 1 題的順序裡，誰排在最後？', '最慢的機器人，花的時間是最多還是最少？'],
        errors: [
          err(['Cody', 'slower', '60'], '四個在比，而且前面有 the，要用最高級。'),
          err(['Cody', 'slowest', '30'], '最慢的機器人花的時間最多，不是最少。'),
          err(['Dora', 'slowest', '60'], '短文寫 Cody\'s robot took more time than Dora\'s robot. 花比較多時間的比較慢。'),
          err(['Amy', 'slowest', '30'], '這一句要用 slow。Amy 的機器人比 Ben 的快，不會是最慢的。'),
          err(['Cody', 'most slow', '60'], 'slow 是短的形容詞，最高級是在字尾加 est。')],
        solution: [
          step('read', '拿出順序', '第 1 題排出 Amy、Ben、Dora、Cody。Cody 最慢。', 'englishb8.h2.q1'),
          step('infer', '寫最高級', '四個裡選出最慢的那一個，用最高級：the slowest。'),
          step('infer', '時間和快慢的關係', '越慢，花的時間越多。'),
          step('decide', '找出秒數', '四個時間裡最大的是 60，所以 Cody 是 60 秒。')] },
      { id: 'englishb8.h2.q3', version: 1, moves: ['multi_step', 'counterexample'], uses: ['englishb8.h2.q1'], decide: true,
        prompt: '遊戲結束後要在紀錄板上寫兩句話。選出兩句和短文相符、而且形式正確的句子。',
        answer: { type: 'multi', value: [0, 1], options: [
          'Ben\'s robot was faster than Cody\'s robot.',
          'Amy\'s robot had the shortest time of the four.',
          'Dora\'s robot was more faster than Cody\'s robot.',
          'The robot with the biggest number was the fastest.',
          'Ben\'s robot was slower than Dora\'s robot.'] },
        unique_reason: '順序是 Amy、Ben、Dora、Cody，所以 Ben 比 Cody 快，Amy 的時間最短。more faster 的形式不對。數字最大的機器人花的時間最多，是最慢的。Ben 比 Dora 快。',
        hints: ['用第 1 題排好的順序，一句一句檢查。', '短文沒有直接比 Ben 和 Cody。他們中間隔了誰？', '比較級已經加了 er，前面不能再加 more。時間的數字最大，代表最快還是最慢？'],
        errors: [
          err([0, 2], '內容對了，但是 faster 已經是比較級，前面不能再加 more。'),
          err([1, 3], '時間的數字大，代表花的時間多，是比較慢。'),
          err([0, 4], '短文寫 Dora\'s robot was slower than Ben\'s robot. 比較慢的是 Dora。')],
        solution: [
          step('infer', '比 Ben 和 Cody', '第 1 題的順序是 Amy、Ben、Dora、Cody。Ben 在 Cody 前面，所以 Ben 比 Cody 快。', 'englishb8.h2.q1'),
          step('infer', '看 Amy', 'Amy 最快，所以她的時間最短。the shortest time of the four 是對的。'),
          step('decide', '排除其他三句', 'more faster 的形式不對。Cody 的 60 秒最多，是最慢。Ben 比 Dora 快，不是慢。')] },
      { id: 'englishb8.h2.q4', version: 1, moves: ['work_backward', 'multi_step'], uses: ['englishb8.h2.q1'],
        prompt: 'Fay 後來也玩了一次，她的機器人花了 40 秒。完成回答，每格寫一個英文字。三格裡要有 fast 的原形，不加字尾。Q: Was Fay\'s robot faster than Ben\'s robot? A: No, it wasn\'t. It was (1)＿＿ (2)＿＿ (3)＿＿ Ben\'s robot.',
        answer: { type: 'fill', blanks: [{ value: 'as' }, { value: 'fast' }, { value: 'as' }] },
        unique_reason: 'Ben 排第二，時間是第二少的 40 秒，和 Fay 一樣。兩個一樣，用 as 加形容詞原形加 as。題目指定用 fast 的原形，所以不能寫 not faster than，三格只有一種寫法。',
        hints: ['先找出 Ben 的機器人花了幾秒。短文沒有直接寫。', '第 1 題的順序裡，Ben 排第幾？四個時間由少到多排，第幾個是他的？', '兩個東西一樣時，用 as 加形容詞原形，再加 as。'],
        errors: [
          err(['as', 'faster', 'as'], 'as ... as 中間的形容詞用原形，不加 er。'),
          err(['not', 'faster', 'than'], '這一句的意思沒有錯，但是題目要用 fast 的原形。先算出 Ben 的時間，再說兩個機器人的關係。'),
          err(['so', 'fast', 'as'], '「一樣快」的寫法，前後兩個字相同。')],
        solution: [
          step('infer', '找 Ben 的時間', '第 1 題的順序是 Amy、Ben、Dora、Cody。時間由少到多是 30、40、50、60，所以 Ben 是 40 秒。', 'englishb8.h2.q1'),
          step('infer', '比 Fay 和 Ben', 'Fay 也是 40 秒。兩個機器人一樣快。'),
          step('infer', '選句型', '兩個一樣，用 as 加形容詞原形加 as：It was as fast as Ben\'s robot.')] }] }] }
