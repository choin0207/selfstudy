// Challenge questions for chemistryc8 (DESIGN_L5). Both sets use published atomic weights, rounded.
const step = (kind, name, text, from) => ({ kind, name, text, ...(from && { from }) })
const err = (match, message) => ({ match, message })
const CIAAW = 'https://www.ciaaw.org/abridged-atomic-weights.htm'

export const challenge = { unit: 'chemistryc8', version: 1, sets: [
  { id: 'chemistryc8.h1', theme: '材料偵查', title: '週期表缺了一格', data: 'real',
    question: '週期表上缺了一格，只看旁邊的元素，能不能猜出它的原子量？',
    context: [
      '1869 年，門得列夫照原子量排出週期表。後來他發現矽的下面缺了一格。那個元素當時還沒有被發現。',
      '這一格的上面是矽，原子量 28.1。下面是錫，原子量 118.7。左邊是鎵，原子量 69.7。右邊是砷，原子量 74.9。',
      '左邊的鎵當時也還沒有被發現。這個情境用現在的週期表和原子量，把預測重做一次。'],
    needs: ['chemistryc8.s1', 'chemistryc8.s2'],
    sources: [
      { title: 'IUPAC CIAAW：Abridged Standard Atomic Weights（矽 28.085、錫 118.71、鎵 69.723、砷 74.922、鍺 72.630、鋁 26.982、銦 114.82、鋅 65.38）', url: CIAAW, checked: '2026-12-25' },
      { title: 'Royal Society of Chemistry：Periodic Table, Germanium（採用「Mendeleev came up with an atomic weight of 72, compared to an actual value of 72.6」這一句與 Discovery date 1886；同頁歷史段落另寫 about 71）', url: 'https://periodic-table.rsc.org/element/32/germanium', checked: '2026-12-25' },
      { title: 'Royal Society of Chemistry：Periodic Table, Gallium（Discovery date 1875）', url: 'https://periodic-table.rsc.org/element/31/gallium', checked: '2026-12-25' }],
    expect: '還沒有發現的元素，沒有辦法知道它的原子量。',
    finding: '可以猜得很接近。四個鄰居的平均是 72.85，後來發現的元素叫做鍺，原子量是 72.6。',
    why: ['週期表裡，原子量大致照著位置一步一步變大。', '缺的那一格夾在四個鄰居中間，所以它的原子量也會落在它們中間。', '門得列夫當年預測大約是 72，十幾年後發現的鍺幾乎一樣。'],
    items: [
      { id: 'chemistryc8.h1.q1', version: 1, moves: ['multi_step'], uses: [],
        prompt: '有兩種預測的方法。第一種：用上面和下面兩個元素的原子量平均。第二種：用左邊和右邊兩個元素的原子量平均。兩種方法的預測值相差多少？寫小數。',
        answer: { type: 'decimal', value: '1.1' },
        unique_reason: '四個原子量都固定，兩個平均值固定，差只有一個值。',
        hints: ['先分清楚哪兩個是上下，哪兩個是左右。', '平均是兩個數相加，再除以 2。兩種方法各算一次。', '把兩個平均值相減，大的減小的。'],
        errors: [
          err('2.2', '這是兩組的和相減。平均要先各自除以 2。'),
          err('73.4', '這是第一種方法的預測值。題目問的是兩種方法相差多少。'),
          err('72.3', '這是第二種方法的預測值。題目問的是兩種方法相差多少。')],
        solution: [
          step('compute', '算上下的平均', '（28.1 + 118.7）÷ 2 = 73.4。'),
          step('compute', '算左右的平均', '（69.7 + 74.9）÷ 2 = 72.3。'),
          step('compute', '相減', '73.4 − 72.3 = 1.1。')] },
      { id: 'chemistryc8.h1.q2', version: 1, moves: ['compare_plans', 'multi_step'], uses: ['chemistryc8.h1.q1'], decide: true,
        prompt: '還有第三種方法：把四個鄰居的原子量一起平均。後來這個元素被發現了，原子量是 72.6。三種方法裡，最接近 72.6 的預測值是多少？寫小數。',
        answer: { type: 'decimal', value: '72.85' },
        unique_reason: '三個預測值和 72.6 的差分別是 0.8、0.3、0.25，三個都不同，最小的只有一個。',
        hints: ['先把第三種方法的預測值算出來。', '三個預測值各減 72.6，或用 72.6 去減，看哪一個差得最少。', '差的大小要算到小數第二位才分得出來。'],
        errors: [
          err('72.3', '這是左右平均，和 72.6 差 0.3。還有一個預測值差得更少。'),
          err('73.4', '這是上下平均，和 72.6 差 0.8，是三個裡差最多的。'),
          err('0.25', '這是最小的差。題目要寫的是那個預測值。')],
        solution: [
          step('compute', '算第三種方法', '（28.1 + 118.7 + 69.7 + 74.9）÷ 4 = 291.4 ÷ 4 = 72.85。'),
          step('compute', '算三個差', '第 1 題的兩個預測值是 73.4 和 72.3。73.4 − 72.6 = 0.8。72.6 − 72.3 = 0.3。72.85 − 72.6 = 0.25。', 'chemistryc8.h1.q1'),
          step('decide', '選最接近的', '0.25 最小，所以最接近的是四個鄰居的平均 72.85。')],
        alt: { name: '用前兩個平均值', steps: [
          step('infer', '四個數的平均', '上下一組、左右一組，兩組一樣多。所以四個數的平均，就是兩組平均值的平均。', 'chemistryc8.h1.q1'),
          step('compute', '算平均', '（73.4 + 72.3）÷ 2 = 72.85。'),
          step('decide', '比較', '72.85 在 73.4 和 72.3 的正中間，離 72.6 只有 0.25，是三個裡最近的。')] } },
      { id: 'chemistryc8.h1.q3', version: 1, moves: ['pattern', 'multi_step'], uses: [],
        prompt: '同一族的元素，化學性質相似。矽的氧化物是 SiO₂，錫的氧化物是 SnO₂。照這個規律寫出新元素的氧化物，再算它的式量。新元素的原子量用 72.6，氧的原子量是 16。寫小數。',
        answer: { type: 'decimal', value: '104.6' },
        unique_reason: '照同族的規律，氧化物裡有 1 個新元素的原子和 2 個氧原子。原子量固定，式量只有一個值。',
        hints: ['新元素和矽、錫在同一直行。它們的氧化物，寫法有什麼一樣的地方？', '每 1 個矽原子或錫原子，配幾個氧原子？新元素也照這個比例。', '把 1 個新元素的原子量，加上全部氧原子的原子量。'],
        errors: [
          err('88.6', '氧原子不只 1 個。照 SiO₂ 和 SnO₂ 的寫法，氧原子有 2 個。'),
          err('161.2', '有 2 個的是氧原子，不是新元素的原子。'),
          err('60.1', '這是 SiO₂ 的式量。題目問的是新元素的氧化物。')],
        solution: [
          step('infer', '找出規律', '矽和錫的氧化物，都是 1 個原子配 2 個氧原子。新元素在同一族，氧化物也是 1 個原子配 2 個氧原子。'),
          step('compute', '算氧的部分', '16 × 2 = 32。'),
          step('compute', '算式量', '72.6 + 32 = 104.6。')] },
      { id: 'chemistryc8.h1.q4', version: 1, moves: ['pattern', 'multi_step'], uses: ['chemistryc8.h1.q2'],
        prompt: '用第 2 題裡最接近的那一種方法，再預測一格。這一格的上面是鋁，原子量 27.0。下面是銦，原子量 114.8。左邊是鋅，原子量 65.4。右邊就是剛才那個新元素，原子量 72.6。這一格的預測值是多少？寫小數。',
        answer: { type: 'decimal', value: '69.95' },
        unique_reason: '第 2 題最接近的方法只有一種，四個原子量固定，預測值只有一個。',
        hints: ['第 2 題裡，哪一種方法最接近？', '那一種方法要用到四個鄰居，一個都不能少。', '四個原子量相加，再除以 4。'],
        errors: [
          err('70.9', '這是上下兩個的平均。第 2 題最接近的方法是四個一起平均。'),
          err('69', '這是左右兩個的平均。第 2 題最接近的方法是四個一起平均。'),
          err('279.8', '這是四個原子量的和。還要除以 4。')],
        solution: [
          step('decide', '選方法', '第 2 題最接近的是四個鄰居的平均。', 'chemistryc8.h1.q2'),
          step('compute', '相加', '27.0 + 114.8 + 65.4 + 72.6 = 279.8。'),
          step('compute', '算平均', '279.8 ÷ 4 = 69.95。'),
          step('check', '和實際比', '這一格是鎵，情境裡寫了它的原子量是 69.7。預測值只差 0.25。')] }] },

  { id: 'chemistryc8.h2', theme: '材料偵查', title: '營養標示上的鈉', data: 'real',
    question: '營養標示寫鈉 1840 mg，等於吃進多少食鹽？',
    context: [
      '食鹽是氯化鈉，化學式是 NaCl。原子量：鈉 23，氯 35.5。',
      '食品包裝上的營養標示，寫的是「鈉」有幾 mg，不是「鹽」有幾 mg。',
      '小芸看到一碗湯麵的標示寫著：鈉 1840 mg。假設這些鈉都來自食鹽。湯麵的數字是為題目設定的。'],
    needs: ['chemistryc8.s1', 'chemistryc8.s2'],
    sources: [
      { title: 'IUPAC CIAAW：Abridged Standard Atomic Weights（鈉 22.990、氯 35.45、碳 12.011、氮 14.007、氫 1.0080、氧 15.999）', url: CIAAW, checked: '2026-12-25' },
      { title: 'WHO：Sodium reduction（成人每天的鈉建議少於 2000 mg，相當於食鹽少於 5 g）', url: 'https://www.who.int/news-room/fact-sheets/detail/sodium-reduction', checked: '2026-12-25' }],
    safety: '這個情境只用算的。碳酸鈉是清潔用品，不是食物，不可以吃，也不要自己拿來試。',
    expect: '鈉就是鹽，所以是 1840 mg 的食鹽。',
    finding: '是 4680 mg 的食鹽，大約是鈉的 2.5 倍。',
    why: ['食鹽裡每 1 個鈉原子，都配 1 個氯原子。', '氯原子比鈉原子重，所以鈉只占食鹽質量的四成左右。', '標示上的鈉要乘以大約 2.5，才是食鹽的質量。'],
    items: [
      { id: 'chemistryc8.h2.q1', version: 1, moves: ['multi_step'], uses: [],
        prompt: '117 g 的食鹽裡，鈉有幾 g？寫整數，不用寫單位。',
        answer: { type: 'int', value: 46 },
        unique_reason: '食鹽裡鈉和氯的原子個數比固定，原子量固定，鈉占的質量只有一個值。',
        hints: ['先算 NaCl 的式量。', '把式量的數字當成 1 份食鹽的 g 數。117 g 是幾份？', '每 1 份食鹽裡，鈉占的 g 數就是鈉的原子量。'],
        errors: [
          err('58.5', '食鹽不是一半鈉、一半氯。氯原子比鈉原子重，要照原子量來分。'),
          err('23', '這是 58.5 g 的食鹽裡的鈉。117 g 是它的 2 倍。'),
          err('71', '這是氯的質量。題目問的是鈉。')],
        solution: [
          step('compute', '算式量', '23 + 35.5 = 58.5。'),
          step('compute', '算有幾份', '117 ÷ 58.5 = 2（份）。'),
          step('compute', '算鈉的質量', '每份有 23 g 的鈉。23 × 2 = 46（g）。')] },
      { id: 'chemistryc8.h2.q2', version: 1, moves: ['work_backward', 'counterexample'], uses: ['chemistryc8.h2.q1'],
        prompt: '小芸說：「標示寫鈉 1840 mg，就是放了 1840 mg 的鹽。」這碗湯麵的鈉，實際上相當於幾 mg 的食鹽？寫整數，不用寫單位。',
        answer: { type: 'int', value: 4680 },
        unique_reason: '鈉的質量固定，份數就固定。每份食鹽的質量固定，食鹽的質量只有一個值。',
        hints: ['這一題的方向和第 1 題相反：知道鈉，要求食鹽。', '把 23 mg 的鈉當成 1 份。1840 mg 是幾份？', '每 1 份鈉，對應 1 份食鹽。1 份食鹽是 58.5 mg。'],
        errors: [
          err('1840', '這是小芸的說法。食鹽裡除了鈉還有氯，所以食鹽比鈉重。'),
          err('2840', '這是氯的質量。食鹽的質量要把鈉和氯加起來。'),
          err('3680', '食鹽不是鈉的 2 倍重。氯原子比鈉原子重，要照原子量來算。')],
        solution: [
          step('compute', '算鈉有幾份', '照第 1 題的分法，1 份鈉是 23 mg。1840 ÷ 23 = 80（份）。', 'chemistryc8.h2.q1'),
          step('infer', '食鹽也是這麼多份', '每 1 個鈉原子配 1 個氯原子，所以食鹽也是 80 份。'),
          step('compute', '算食鹽的質量', '80 × 58.5 = 4680（mg）。'),
          step('check', '對照小芸的說法', '4680 mg 大約是 1840 mg 的 2.5 倍，不是一樣多。')],
        alt: { name: '把氯加回去', steps: [
          step('compute', '算鈉有幾份', '1840 ÷ 23 = 80（份）。'),
          step('compute', '算氯的質量', '氯也是 80 份，80 × 35.5 = 2840（mg）。'),
          step('compute', '相加', '1840 + 2840 = 4680（mg）。')] } },
      { id: 'chemistryc8.h2.q3', version: 1, moves: ['multi_step', 'estimate'], uses: ['chemistryc8.h2.q2'],
        prompt: '世界衛生組織建議，成人每天吃進的鈉要少於 2000 mg。2000 mg 的鈉，相當於幾 g 的食鹽？四捨五入到小數第一位，不用寫單位。',
        answer: { type: 'decimal', value: '5.1' },
        unique_reason: '鈉的質量固定，照固定的比例換成食鹽，再照題目說的位數取位，只有一個值。',
        hints: ['做法和第 2 題一樣，只是數字除不盡。', '先算 2000 mg 是幾份 23 mg，可以留兩位小數。再乘以 58.5。', '算出來的單位是 mg。1 g 是 1000 mg。換成 g 之後再四捨五入。'],
        errors: [
          err('5087', '這是用 mg 當單位的答案。題目要的是 g。'),
          err('2', '這是鈉的質量換成 g。題目問的是食鹽。'),
          err('5', '題目要四捨五入到小數第一位。再多算一位。')],
        solution: [
          step('compute', '算鈉有幾份', '照第 2 題的做法，2000 ÷ 23 大約是 86.96（份）。', 'chemistryc8.h2.q2'),
          step('compute', '算食鹽的質量', '86.96 × 58.5 大約是 5087（mg）。'),
          step('compute', '換成 g 再取位', '5087 mg 是 5.087 g，四捨五入是 5.1 g。大約是一茶匙。'),
          step('check', '看這個數字的意思', '世界衛生組織把它寫成大約 5 g。這是長期平均的建議，不是每一餐的規定。鈉也是身體需要的東西。')] },
      { id: 'chemistryc8.h2.q4', version: 1, moves: ['compare_plans', 'multi_step'], uses: ['chemistryc8.h2.q1'], decide: true,
        prompt: '廚房和家裡還有別的含鈉的東西。食鹽是 NaCl，小蘇打是 NaHCO₃，味精是 C₅H₈NO₄Na，洗滌用的碳酸鈉是 Na₂CO₃（清潔用品，不可以吃）。原子量：氫 1，碳 12，氮 14，氧 16，鈉 23，氯 35.5。各取一樣的質量，照裡面鈉的質量排列，鈉最多的排最前面。',
        answer: { type: 'order', value: [3, 0, 1, 2], options: ['食鹽', '小蘇打', '味精', '碳酸鈉'] },
        unique_reason: '鈉占的質量比例分別大約是 43.4%、39.3%、27.4%、13.6%，四個數都不同，順序只有一種。',
        hints: ['質量一樣時，要比的是鈉在每一種裡占多少比例。', '比例是鈉的原子量乘以鈉原子的個數，再除以式量。先把四個式量算出來。', '注意右下角的數字。有一種化學式裡，鈉原子不只 1 個。'],
        errors: [
          err([0, 3, 1, 2], '碳酸鈉的化學式裡有 2 個鈉原子。算比例時，鈉的部分是 23 × 2。'),
          err([0, 1, 3, 2], '只看式量會排錯。碳酸鈉的式量比較大，但是裡面有 2 個鈉原子。'),
          err([2, 3, 1, 0], '順序反了。式量越大，1 個鈉原子占的比例越小。')],
        solution: [
          step('compute', '算四個式量', '食鹽 23 + 35.5 = 58.5。小蘇打 23 + 1 + 12 + 48 = 84。味精 60 + 8 + 14 + 64 + 23 = 169。碳酸鈉 46 + 12 + 48 = 106。'),
          step('compute', '算鈉占的比例', '照第 1 題的想法，鈉的部分除以式量。食鹽 23 ÷ 58.5，大約 39.3%。小蘇打 23 ÷ 84，大約 27.4%。味精 23 ÷ 169，大約 13.6%。碳酸鈉 46 ÷ 106，大約 43.4%。', 'chemistryc8.h2.q1'),
          step('decide', '排順序', '43.4% 最大，再來是 39.3%、27.4%、13.6%。順序是碳酸鈉、食鹽、小蘇打、味精。'),
          step('check', '看這代表什麼', '一樣的質量，味精裡的鈉大約只有食鹽的三分之一。碳酸鈉不是食物，不可以吃。')] }] }] }
