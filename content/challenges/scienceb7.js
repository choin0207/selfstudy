// Challenge questions for scienceb7 (DESIGN_L5). Fixed items, two sets of four.
const unit = 'scienceb7';

// Monthly mean CO2 at Mauna Loa for 2021 and January 2022 (NOAA GML, co2_mm_mlo.txt), rounded to whole ppm.
// Month names are written in Chinese numerals so that only the concentrations count as numbers on screen.
const co2Table = { type: 'table',
  data: [['月份', '二氧化碳（ppm）'],
    ['一月', 415], ['二月', 417], ['三月', 418], ['四月', 419], ['五月', 419], ['六月', 419], ['七月', 417],
    ['八月', 414], ['九月', 413], ['十月', 414], ['十一月', 415], ['十二月', 417], ['隔年一月', 418]],
  alt: '表格：夏威夷山上測站十三個月的二氧化碳濃度，單位是 ppm。一月 415，二月 417，三月 418，四月 419，五月 419，六月 419，七月 417，八月 414，九月 413，十月 414，十一月 415，十二月 417，隔年一月 418。' };

export const challenge = { unit, version: 1, sets: [
  { id: unit + '.h1', theme: '植物與食物', title: '空氣裡的二氧化碳', data: 'real',
    question: '空氣裡的二氧化碳，一年到頭都一樣多嗎？',
    figure: co2Table,
    context: [
      '表格是美國海洋暨大氣總署在夏威夷山上測到的二氧化碳濃度，是 2021 年每個月的平均，四捨五入到整數。',
      'ppm 的意思是：一百萬份空氣裡，有幾份是二氧化碳。',
      '這個測站在北半球。北半球的陸地和植物比南半球多很多。'],
    needs: ['scienceb7.s1'],
    sources: [{ title: '美國海洋暨大氣總署全球監測實驗室（NOAA GML）：Mauna Loa CO2 monthly mean data', url: 'https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.txt', checked: '2026-12-25' }],
    expect: '二氧化碳一直在增加，所以每個月都比前一個月多。',
    finding: '濃度不是一路上升。七月到九月每個月都在下降，九月最低，秋天以後又升回來。一年上升的合計是 9 ppm，下降的合計是 6 ppm，所以隔年一月比一月多。',
    why: ['數字是測站量到的。原因是推論：北半球的夏天，植物長得茂盛，光合作用用掉很多二氧化碳。',
      '秋冬很多植物落葉，光合作用變少，生物的呼吸和人類使用燃料，繼續放出二氧化碳，濃度就升回來。',
      '放出的比植物用掉的多，所以一年下來還是增加。'],
    items: [
      { id: unit + '.h1.q1', version: 1, moves: ['select_info', 'pattern'], uses: [],
        prompt: '看表格：哪一段時間，每個月都比前一個月低？選一項。',
        answer: { type: 'choice', value: 2, options: ['一月到三月', '四月到六月', '七月到九月', '十月到十二月', '五月到七月', '八月到十月'] },
        unique_reason: '七月 417 比六月 419 低，八月 414 比七月低，九月 413 比八月低。其他選項裡，至少有一個月沒有比前一個月低：五月和四月一樣，十月比九月高。',
        hints: ['每個選項有三個月。每一個月都要和它的前一個月比。', '第一個月也要比：它要比選項外面的前一個月低。', '先找表格裡最低的月份，再往前看是從哪個月開始下降的。'],
        errors: [
          { match: 4, message: '五月和四月一樣，沒有比較低。六月也和五月一樣。' },
          { match: 5, message: '十月比九月高，已經開始回升了。' },
          { match: 1, message: '四月、五月、六月的數字一樣，沒有下降。' }],
        solution: [
          { kind: 'read', name: '找最低的月份', text: '九月 413，是表格裡最低的。' },
          { kind: 'infer', name: '往前找下降的起點', text: '六月 419，七月 417，八月 414，九月 413。從七月開始，每個月都比前一個月低。' },
          { kind: 'infer', name: '排除前後的月份', text: '六月和五月一樣是 419，沒有下降。十月 414 比九月高。所以是七月到九月。' }] },

      { id: unit + '.h1.q2', version: 1, moves: ['counterexample'], uses: [], decide: true,
        prompt: '小安說：「夏天開冷氣用很多電，發電會放出二氧化碳，所以夏天空氣裡的二氧化碳應該增加最快。」表格和他說的不一樣。哪一個說明最合理？選一項。',
        answer: { type: 'choice', value: 4, options: [
          '夏天發電其實不會放出二氧化碳',
          '夏天氣溫高，二氧化碳受熱以後消失了',
          '夏天常下雨，雨水把空氣裡大部分的二氧化碳都洗到地面去了',
          '夏天植物的呼吸作用停止了，所以不再放出二氧化碳',
          '夏天植物光合作用用掉的二氧化碳，比放進空氣的還多',
          '夏天白天比較長，測站量到的時間比較短'] },
        unique_reason: '夏天仍然有二氧化碳放進空氣，但濃度下降，表示有東西把它用掉，而且用掉的比放出的多。夏天植物長得茂盛、白天長，光合作用旺盛。植物的呼吸作用不會停止，物質也不會憑空消失。',
        hints: ['小安說的「夏天有二氧化碳放進空氣」可能是對的。那麼濃度還下降，表示什麼？', '想一想：什麼會用掉二氧化碳？它在夏天有什麼不同？', '植物的呼吸作用，白天、晚上、四季都在進行。'],
        errors: [
          { match: 3, message: '植物的呼吸作用一年四季都在進行，不會停止。' },
          { match: 1, message: '物質不會因為受熱就消失。要找的是把二氧化碳用掉的過程。' },
          { match: 0, message: '用燃料來發電，不管哪個季節都會放出二氧化碳。' }],
        solution: [
          { kind: 'infer', name: '看表格和說法差在哪裡', text: '七月到九月濃度下降。就算夏天放出的二氧化碳沒有變少，空氣裡的還是減少了。' },
          { kind: 'infer', name: '想誰用掉二氧化碳', text: '光合作用的原料是二氧化碳和水。夏天北半球的植物葉子多、照光久，用掉的二氧化碳很多。' },
          { kind: 'decide', name: '選出說明', text: '用掉的比放進空氣的多，濃度才會下降。所以選「光合作用用掉的比放進空氣的還多」。' }] },

      { id: unit + '.h1.q3', version: 1, moves: ['multi_step', 'estimate'], uses: [],
        prompt: '比較表格的一月和隔年一月。假設以後每一年都增加一樣多，從表格的一月算起，幾年後的一月會到 445 ppm？只寫數字。',
        answer: { type: 'int', value: 10, unit: '年' },
        unique_reason: '一月 415，隔年一月 418，一年增加 3 ppm。445 − 415 = 30，30 ÷ 3 = 10 年。',
        hints: ['先算一年增加多少。要比同一個月份，才不會被季節的起伏影響。', '再算從表格的一月到 445，一共要增加多少。', '一年增加 3 ppm。'],
        errors: [
          { match: 30, message: '這是一共要增加的 ppm。題目問要幾年。' },
          { match: 9, message: '題目是從表格的一月算起，不是從隔年一月算起。' }],
        solution: [
          { kind: 'compute', name: '算一年增加多少', text: '418 − 415 = 3 ppm。' },
          { kind: 'compute', name: '算一共要增加多少', text: '445 − 415 = 30 ppm。' },
          { kind: 'compute', name: '算要幾年', text: '30 ÷ 3 = 10 年。' },
          { kind: 'check', name: '想一想這個假設', text: '「每年增加一樣多」是題目的假設。實際上每年增加的量不一樣，所以這只是估計。' }] },

      { id: unit + '.h1.q4', version: 1, moves: ['work_backward', 'multi_step'], uses: [unit + '.h1.q1', unit + '.h1.q3'],
        prompt: '假設上升的月份都照表格不變。如果要讓隔年一月和一月一樣高，從六月到九月，濃度一共要下降幾 ppm？只寫數字。',
        answer: { type: 'int', value: 9, unit: 'ppm' },
        unique_reason: '一月到六月上升 419 − 415 = 4，九月到隔年一月上升 418 − 413 = 5，一共上升 9 ppm。下降也要 9 ppm，一年下來才會剛好不增不減。',
        hints: ['把一年分成三段：上升、下降、再上升。', '先算兩段上升一共升了多少。', '要回到原來的高度，下降的合計要和上升的合計一樣。'],
        errors: [
          { match: 6, message: '這是表格裡實際下降的量。這樣一年下來還是增加，像第 3 題算的那樣。' },
          { match: 3, message: '這是要多下降的量。題目問一共要下降多少。' }],
        solution: [
          { kind: 'compute', name: '算第一段上升', text: '一月 415 到六月 419，上升 4 ppm。' },
          { kind: 'compute', name: '算第二段上升', text: '九月 413 到隔年一月 418，上升 5 ppm。' },
          { kind: 'compute', name: '合計上升', text: '4 + 5 = 9 ppm。' },
          { kind: 'infer', name: '倒推下降', from: unit + '.h1.q1', text: '第 1 題找到下降的是七月到九月。下降的合計要等於上升的合計，才會回到原來的高度，所以要下降 9 ppm。' },
          { kind: 'check', name: '和實際比', from: unit + '.h1.q3', text: '表格實際下降 419 − 413 = 6 ppm。9 − 6 = 3，剛好是第 3 題算出的一年增加量。' }],
        alt: { name: '從實際的下降量補上去', steps: [
          { kind: 'compute', name: '算實際下降', text: '六月 419 到九月 413，下降 6 ppm。' },
          { kind: 'compute', name: '算一年多出來的', text: '隔年一月比一月多 418 − 415 = 3 ppm。' },
          { kind: 'compute', name: '補上去', text: '下降要再多 3 ppm 才能抵掉，6 + 3 = 9 ppm。' }] } }
    ] },

  { id: unit + '.h2', theme: '植物與食物', title: '密封瓶裡的水草和小蝦', data: 'made',
    question: '密封的瓶子裡，氧氣為什麼沒有被用完？',
    context: [
      '這是為題目設定的資料。密封的玻璃瓶裡有水和水草，放在窗邊，每天照光 9 小時，其餘時間是暗的。',
      '題目設定：照光時，水草的光合作用每小時製造 7 份氧氣。水草的呼吸作用整天都在進行，每小時用掉 1 份氧氣。',
      '題目設定：一隻小蝦整天都在呼吸，每小時用掉 3 份氧氣。'],
    needs: ['scienceb7.s1'],
    expect: '瓶子密封了，氧氣只會越用越少，總有一天會用完。',
    finding: '水草照光時製造的氧氣，要夠水草自己和小蝦用一整天，瓶子才能維持。照題目的設定，每天至少要照光 14 小時。照光不夠的日子少掉的氧氣，要好幾個照光多的日子才補得回來。',
    why: ['光合作用只在照光時進行，呼吸作用整天都在進行。',
      '所以要比的是一整天製造的合計和一整天用掉的合計。',
      '瓶子密封，物質出不去也進不來，但是光可以照進去，光合作用才能一直進行。'],
    items: [
      { id: unit + '.h2.q1', version: 1, moves: ['multi_step'], uses: [],
        prompt: '瓶裡只有水草，沒有小蝦。照題目的設定，過了一整天，瓶裡的氧氣比一天前多幾份？只寫數字。',
        answer: { type: 'int', value: 39, unit: '份' },
        unique_reason: '照光 9 小時製造 7 × 9 = 63 份。水草整天呼吸，用掉 1 × 24 = 24 份。63 − 24 = 39 份。',
        hints: ['製造氧氣和用掉氧氣，進行的時間不一樣長。', '光合作用只算照光的時間。水草的呼吸作用要算一整天。', '照光時一共製造 63 份。一整天有幾小時？'],
        errors: [
          { match: 63, message: '這是製造的氧氣。水草自己的呼吸作用也會用掉氧氣。' },
          { match: 54, message: '水草的呼吸作用不是只在照光時進行，暗的時候也在進行。' },
          { match: 48, message: '水草的呼吸作用不是只在暗的時候進行，照光時也在進行。' }],
        solution: [
          { kind: 'compute', name: '算製造的氧氣', text: '7 × 9 = 63 份。' },
          { kind: 'compute', name: '算水草用掉的氧氣', text: '一整天是 24 小時。1 × 24 = 24 份。' },
          { kind: 'compute', name: '算多出來的', text: '63 − 24 = 39 份。' }],
        alt: { name: '分成亮的時候和暗的時候', steps: [
          { kind: 'compute', name: '算亮的時候', text: '照光時每小時多 7 − 1 = 6 份。6 × 9 = 54 份。' },
          { kind: 'compute', name: '算暗的時候', text: '暗的時間是 24 − 9 = 15 小時，每小時少 1 份，一共少 15 份。' },
          { kind: 'compute', name: '合起來', text: '54 − 15 = 39 份。' }] } },

      { id: unit + '.h2.q2', version: 1, moves: ['multi_step', 'counterexample'], uses: [unit + '.h2.q1'],
        prompt: '在瓶裡再放進一隻小蝦。小安說：「有水草在製造氧氣，氧氣一定夠用。」照題目的設定算算看：過了一整天，瓶裡的氧氣比一天前少幾份？只寫數字。',
        answer: { type: 'int', value: 33, unit: '份' },
        unique_reason: '只有水草時，一天多 39 份。小蝦一天用掉 3 × 24 = 72 份。72 − 39 = 33，所以一天少 33 份。',
        hints: ['第 1 題算過只有水草時，一天會多出多少。', '小蝦整天都在呼吸。先算牠一天用掉幾份。', '小蝦一天用掉 72 份。和水草多出來的比一比。'],
        errors: [
          { match: 72, message: '這是小蝦一天用掉的氧氣。水草多出來的氧氣可以抵掉一部分。' },
          { match: 12, message: '小蝦不是只在照光時呼吸，暗的時候也在呼吸。' }],
        solution: [
          { kind: 'infer', name: '用第 1 題的結果', from: unit + '.h2.q1', text: '只有水草時，一天多出 39 份氧氣。' },
          { kind: 'compute', name: '算小蝦用掉的', text: '3 × 24 = 72 份。' },
          { kind: 'compute', name: '比較', text: '72 − 39 = 33。用掉的比較多，所以一天少 33 份。' },
          { kind: 'infer', name: '回頭看小安的話', text: '有水草不代表氧氣一定夠。要看一整天製造的合計，夠不夠一整天用掉的合計。' }] },

      { id: unit + '.h2.q3', version: 1, moves: ['work_backward', 'multi_step'], uses: [], decide: true,
        prompt: '瓶裡有水草和一隻小蝦。如果照光的時間可以調整，而且只能調成整數小時，每天至少要照光幾小時，瓶裡的氧氣才不會一天比一天少？只寫數字。',
        answer: { type: 'int', value: 14, unit: '小時' },
        unique_reason: '水草和小蝦一天一共用掉 24 + 72 = 96 份。照光 13 小時製造 91 份，不夠。照光 14 小時製造 98 份，夠了。所以至少 14 小時。',
        hints: ['先算水草和小蝦一整天一共用掉幾份氧氣。這個數字不會因為照光時間而改變。', '照光每多 1 小時，製造的氧氣多幾份？', '一天一共用掉 96 份。找出製造的氧氣第一次不比它少的時數。'],
        errors: [
          { match: 13, message: '照光 13 小時製造 91 份，比一天用掉的少。' },
          { match: 24, message: '不必整天照光。算算看照光幾小時製造的氧氣就夠用。' },
          { match: 11, message: '水草自己的呼吸作用也要算進用掉的氧氣裡。' }],
        solution: [
          { kind: 'compute', name: '算一天用掉的合計', text: '水草 1 × 24 = 24 份，小蝦 3 × 24 = 72 份，一共 96 份。' },
          { kind: 'infer', name: '列出條件', text: '製造的氧氣不能比 96 份少。每照光 1 小時製造 7 份。' },
          { kind: 'compute', name: '試時數', text: '7 × 13 = 91，不夠。7 × 14 = 98，夠了。' },
          { kind: 'decide', name: '定出答案', text: '至少要照光 14 小時。' }] },

      { id: unit + '.h2.q4', version: 1, moves: ['multi_step', 'work_backward'], uses: [unit + '.h2.q2'],
        prompt: '瓶裡有水草和一隻小蝦。連續 3 天，每天只照光 9 小時。之後改成每天照光 15 小時。要過幾個照光 15 小時的日子，才能把那 3 天少掉的氧氣補回來？只寫數字。',
        answer: { type: 'int', value: 11, unit: '天' },
        unique_reason: '照光 9 小時的日子，一天少 33 份，3 天少 99 份。照光 15 小時的日子製造 105 份、用掉 96 份，一天多 9 份。99 ÷ 9 = 11 天。',
        hints: ['先算那 3 天一共少了多少。第 2 題算過一天少多少。', '再算照光 15 小時的日子，一天多出幾份。一整天用掉的合計和照光時間無關。', '照光 15 小時的日子，一天多出 9 份。'],
        errors: [
          { match: 1, message: '照光 15 小時的日子，製造的氧氣大部分被當天的呼吸用掉了。先算一天真正多出幾份。' },
          { match: 99, message: '這是 3 天少掉的份數。題目問要幾天補回來。' },
          { match: 3, message: '一天多出來的不是 33 份。算算看照光 15 小時那天製造多少、用掉多少。' }],
        solution: [
          { kind: 'compute', name: '算少掉的合計', from: unit + '.h2.q2', text: '第 2 題算出一天少 33 份。3 × 33 = 99 份。' },
          { kind: 'compute', name: '算新的製造量', text: '7 × 15 = 105 份。' },
          { kind: 'compute', name: '算新的一天多幾份', text: '水草和小蝦一天用掉 24 + 72 = 96 份。105 − 96 = 9 份。' },
          { kind: 'compute', name: '算要幾天', text: '99 ÷ 9 = 11 天。' },
          { kind: 'infer', name: '說明結果的意思', text: '少照光 3 天，要過 11 天，才補得回來。少掉很快，補回來很慢。' }] }
    ] }
] };
