// Challenge questions for scienceb6 (DESIGN_L5). Fixed items, two sets of four.
const unit = 'scienceb6';

export const challenge = { unit, version: 1, sets: [
  // The source gives "about 5 seconds to travel a mile"; 1 mile is about 1.6 km, so about 3 seconds per km (conversion done by the author).
  { id: unit + '.h1', theme: '動物與聲音', title: '閃電和雷聲', data: 'real',
    question: '只靠數秒，能知道雷雨離我們多遠、多久會到嗎？',
    safety: '聽到雷聲，就要馬上進到室內，不要停在外面數秒。數秒只能在室內做。這一題只用想的。',
    context: [
      '美國國家氣象局說明：閃電一亮就看得到，雷聲要花時間才傳得到。把它的數字換成公里，雷聲大約每 3 秒走 1 公里。',
      '題目設定：小安在屋裡，第一次看到閃電後 27 秒聽到雷聲。10 分鐘後又有一次閃電，隔 12 秒聽到雷聲。',
      '題目設定：雷雨一直朝小安家直直移動，快慢不變。'],
    needs: ['scienceb6.s1'],
    sources: [{ title: '美國國家氣象局（NWS）：Understanding Lightning: Thunder', url: 'https://www.weather.gov/safety/lightning-science-thunder', checked: '2026-12-25' }],
    expect: '閃電和雷聲差幾秒，只能知道雷打得近不近，算不出別的。',
    finding: '數兩次秒數，就能算出雷雨每分鐘靠近 500 公尺，照題目的設定再過 8 分鐘會到頭上，從第一次閃電算起一共有 48 分鐘聽得到雷聲。這些數字不代表還有幾分鐘是安全的：聽得到雷聲的整段時間，都要待在室內。',
    why: ['閃電和雷聲同時發生，光幾乎立刻就到，聲音走得慢，所以隔的秒數可以換成距離。',
      '兩次的距離不一樣，相減就知道雷雨移動了多遠；雷雨照同樣的快慢移動，是題目的設定。',
      '聽得到雷聲，就已經在閃電打得到的範圍裡。算出來的幾分鐘，不代表這段時間在外面是安全的。'],
    items: [
      { id: unit + '.h1.q1', version: 1, moves: ['counterexample'], uses: [], decide: true,
        prompt: '小美說：「先看到閃電、後聽到雷聲，是因為眼睛的反應比耳朵快。」情境裡的哪一件事，最能說明她的想法不對？選一項。',
        answer: { type: 'choice', value: 3, options: [
          '閃電很亮，雷聲很大',
          '小安在屋裡也聽得到雷聲',
          '閃電只亮一下，雷聲會響比較久',
          '兩次閃電到雷聲隔的秒數不一樣',
          '雷雨朝著小安家移動',
          '兩次閃電相隔了好幾分鐘'] },
        unique_reason: '如果只是眼睛比耳朵快，每一次隔的時間都應該一樣。情境裡兩次隔的秒數不同，可見隔多久和雷雨的距離有關，是聲音在路上花了時間。',
        hints: ['先照小美的想法推下去：如果原因在眼睛和耳朵，每一次閃電到雷聲隔的時間會怎麼樣？',
          '同一個人的眼睛和耳朵，反應的快慢不會一下子改變。',
          '找一找情境裡有沒有哪件事，是「每一次不一樣」的。'],
        errors: [
          { match: 0, message: '很亮和很大聲，說明不了誰先誰後。' },
          { match: 2, message: '這是雷聲響多久，不是隔多久才聽到。' },
          { match: 5, message: '這是兩次閃電之間隔多久。要看的是每一次閃電和它的雷聲之間隔多久。' }],
        solution: [
          { kind: 'infer', name: '照小美的想法推', text: '如果只是眼睛的反應比耳朵快，每一次閃電到雷聲隔的時間應該都一樣。' },
          { kind: 'infer', name: '和情境比', text: '情境裡第一次隔 27 秒，第二次隔 12 秒，兩次不一樣。' },
          { kind: 'decide', name: '說出結論', text: '隔的時間會跟著距離變，所以原因是聲音在路上要花時間，不是眼睛比耳朵快。' }] },

      { id: unit + '.h1.q2', version: 1, moves: ['multi_step'], uses: [],
        prompt: '照情境的兩次紀錄，雷雨平均每分鐘靠近小安家幾公尺？只寫數字。',
        answer: { type: 'int', value: 500, unit: '公尺' },
        unique_reason: '第一次 27 ÷ 3 = 9 公里，第二次 12 ÷ 3 = 4 公里。10 分鐘靠近 5 公里，也就是 5000 公尺。5000 ÷ 10 = 500 公尺。',
        hints: ['先把兩次的秒數各換成距離。', '兩次的距離相減，就是這段時間雷雨移動的距離。', '第一次：27 ÷ 3 = 9 公里。第二次也照這樣算，再看兩次之間隔了幾分鐘。'],
        errors: [
          { match: 5, message: '這是 10 分鐘裡靠近的公里數。題目問每分鐘幾公尺。' },
          { match: 5000, message: '這是 10 分鐘裡靠近的公尺數。題目問每分鐘。' },
          { match: 900, message: '要用兩次距離的差，不是第一次的距離。' }],
        solution: [
          { kind: 'compute', name: '算第一次的距離', text: '27 ÷ 3 = 9 公里。' },
          { kind: 'compute', name: '算第二次的距離', text: '12 ÷ 3 = 4 公里。' },
          { kind: 'compute', name: '算靠近了多遠', text: '9 − 4 = 5 公里，也就是 5000 公尺。' },
          { kind: 'compute', name: '算每分鐘', text: '5000 ÷ 10 = 500 公尺。' }],
        alt: { name: '先算秒數的差', steps: [
          { kind: 'compute', name: '算秒數差', text: '27 − 12 = 15 秒。' },
          { kind: 'compute', name: '換成距離', text: '15 ÷ 3 = 5 公里，也就是 5000 公尺。' },
          { kind: 'compute', name: '算每分鐘', text: '5000 ÷ 10 = 500 公尺。' }] } },

      { id: unit + '.h1.q3', version: 1, moves: ['multi_step', 'work_backward'], uses: [unit + '.h1.q2'],
        prompt: '接著第 2 題。從第二次閃電算起，再過幾分鐘，雷雨會到小安家的正上方？只寫數字。',
        answer: { type: 'int', value: 8, unit: '分鐘' },
        unique_reason: '第二次閃電時雷雨在 4 公里外，也就是 4000 公尺。每分鐘靠近 500 公尺，4000 ÷ 500 = 8 分鐘。',
        hints: ['先想第二次閃電的時候，雷雨離小安家多遠。', '把那個距離換成公尺，才能和第 2 題的答案一起算。', '第二次閃電時，雷雨在 4 公里外。'],
        errors: [
          { match: 18, message: '這是從第一次閃電算起的時間。題目問從第二次閃電算起。' },
          { match: 4, message: '這是第二次閃電時的公里數。題目問還要幾分鐘。' }],
        solution: [
          { kind: 'compute', name: '算第二次的距離', text: '12 ÷ 3 = 4 公里，也就是 4000 公尺。' },
          { kind: 'infer', name: '用第 2 題的快慢', from: unit + '.h1.q2', text: '第 2 題算出雷雨每分鐘靠近 500 公尺。' },
          { kind: 'compute', name: '算還要多久', text: '4000 ÷ 500 = 8 分鐘。' }] },

      { id: unit + '.h1.q4', version: 1, moves: ['multi_step', 'work_backward'], uses: [unit + '.h1.q2', unit + '.h1.q3'],
        prompt: '題目設定：雷雨經過小安家以後，照同樣的快慢直直離開；雷雨離開到 15 公里遠，小安就聽不到雷聲了。從第一次閃電算起，小安一共有幾分鐘聽得到雷聲？只寫數字。',
        answer: { type: 'int', value: 48, unit: '分鐘' },
        unique_reason: '第一次閃電時雷雨在 9 公里外，每分鐘走 500 公尺，18 分鐘到頭上。再走 15 公里要 30 分鐘。18 + 30 = 48 分鐘。',
        hints: ['分成兩段想：雷雨靠近的一段，和離開的一段。',
          '靠近的一段，可以用前面兩題的結果：兩次閃電之間的時間，加上第 3 題的時間。',
          '離開的一段：把 15 公里換成公尺，再用第 2 題的快慢算要幾分鐘。'],
        errors: [
          { match: 30, message: '這是離開那一段的時間。靠近的那一段也聽得到雷聲。' },
          { match: 38, message: '題目是從第一次閃電算起。兩次閃電之間的那一段時間也要算。' },
          { match: 18, message: '這是雷雨到頭上的時間。雷雨離開的時候，還會再聽到一段時間。' }],
        solution: [
          { kind: 'compute', name: '算靠近的時間', from: unit + '.h1.q3', text: '兩次閃電之間的時間，加上第 3 題的 8 分鐘，一共 18 分鐘。' },
          { kind: 'compute', name: '把離開的距離換成公尺', text: '15 公里是 15000 公尺。' },
          { kind: 'compute', name: '算離開的時間', from: unit + '.h1.q2', text: '第 2 題知道每分鐘 500 公尺。15000 ÷ 500 = 30 分鐘。' },
          { kind: 'compute', name: '合起來', text: '18 + 30 = 48 分鐘。' },
          { kind: 'check', name: '用總距離檢查', text: '雷雨一共走了 9 + 15 = 24 公里，也就是 24000 公尺。24000 ÷ 500 = 48 分鐘。' }] }
    ] },

  { id: unit + '.h2', theme: '動物與聲音', title: '蝙蝠聽回聲', data: 'made',
    question: '蝙蝠在黑暗裡，怎麼知道蟲有多遠？',
    context: [
      '這是為題目設定的資料。蝙蝠發出很高的聲音，聲音碰到蟲會彈回來，蝙蝠再聽回聲。這一段是從美國國家公園管理局的說明讀到的。',
      '題目設定：聲音每 1 毫秒走 34 公分。毫秒是很短的時間，比 1 秒短很多。',
      '題目設定：蝙蝠停在樹枝上不動，而且要等回聲回來，才發出下一聲。'],
    needs: ['scienceb6.s1'],
    sources: [{ title: '美國國家公園管理局（NPS）：Echolocation（只用到蝙蝠發出超音波、聽回聲、靠近獵物時叫聲變密這三點；數字都是題目設定）', url: 'https://www.nps.gov/subjects/bats/echolocation.htm', checked: '2026-12-25' }],
    expect: '回聲回來要多久，換成聲音走的距離，就是蟲的距離。',
    finding: '聲音要去一趟、回一趟，所以蟲的距離只有聲音走的一半。蟲越近，回聲越早回來，蝙蝠就能叫得越密。比較兩次回聲，還能知道蟲靠近得多快。',
    why: ['回聲是聲音碰到東西彈回來，所以聲音走了兩趟。',
      '距離越短，來回的時間越短。',
      '兩次量到的距離不同，表示蟲在這段時間裡移動了。'],
    items: [
      { id: unit + '.h2.q1', version: 1, moves: ['multi_step'], uses: [],
        prompt: '一隻蟲停在離蝙蝠 510 公分的葉子上。蝙蝠發出一聲，要過幾毫秒才聽得到蟲彈回來的回聲？只寫數字。',
        answer: { type: 'int', value: 30, unit: '毫秒' },
        unique_reason: '聲音要去一趟、回一趟，一共走 510 × 2 = 1020 公分。每毫秒走 34 公分，1020 ÷ 34 = 30 毫秒。',
        hints: ['想一想聲音走的路線：從蝙蝠出發，最後回到哪裡？', '先算聲音一共要走多遠，再算要花多久。', '聲音一共要走 1020 公分。'],
        errors: [
          { match: 15, message: '這是聲音到蟲那裡的時間。回聲還要再走回來。' },
          { match: 60, message: '來回是兩趟，不是四趟。聲音一共走 1020 公分。' }],
        solution: [
          { kind: 'infer', name: '想路線', text: '聲音從蝙蝠到蟲，再從蟲回到蝙蝠，一共兩趟。' },
          { kind: 'compute', name: '算聲音走多遠', text: '510 × 2 = 1020 公分。' },
          { kind: 'compute', name: '算要多久', text: '1020 ÷ 34 = 30 毫秒。' }] },

      { id: unit + '.h2.q2', version: 1, moves: ['pattern'], uses: [], decide: true,
        prompt: '錄音發現：蝙蝠越靠近獵物，叫聲越密。照題目的設定，哪一個說明最合理？選一項。',
        answer: { type: 'choice', value: 1, options: [
          '蟲越近，回聲越大聲，所以蝙蝠不必等回聲',
          '蟲越近，回聲越早回來，所以可以更早發出下一聲',
          '蟲越近，聲音走得越快，所以叫聲變密',
          '蟲越近，蝙蝠越用力叫，所以每一聲變得更高',
          '蟲越近，回聲越晚回來，所以要多叫幾聲補上',
          '叫聲變密，是因為聲音在蟲和蝙蝠之間來回彈很多次'] },
        unique_reason: '題目設定蝙蝠要等回聲回來才發下一聲。蟲越近，來回的路越短，回聲越早回來，兩聲之間就可以隔得更短。聲音的快慢不變。',
        hints: ['題目設定裡，蝙蝠什麼時候才可以發出下一聲？', '蟲變近的時候，聲音來回一趟的時間變長還是變短？', '聲音的快慢沒有變，變的是來回的距離。'],
        errors: [
          { match: 2, message: '題目設定聲音每毫秒走的距離是固定的，不會因為蟲近就變快。' },
          { match: 4, message: '蟲變近，來回的路變短還是變長？' },
          { match: 0, message: '題目設定蝙蝠要等回聲回來，才發出下一聲。' }],
        solution: [
          { kind: 'infer', name: '看設定', text: '蝙蝠要等回聲回來，才發出下一聲。所以兩聲之間最短隔多久，要看回聲多久回來。' },
          { kind: 'infer', name: '看距離的影響', text: '蟲越近，聲音來回的路越短。聲音快慢不變，所以回聲越早回來。' },
          { kind: 'decide', name: '說出結論', text: '回聲越早回來，就可以越早發下一聲，叫聲就變密了。' }] },

      { id: unit + '.h2.q3', version: 1, moves: ['work_backward', 'multi_step'], uses: [],
        prompt: '蝙蝠快抓到蟲的時候，每 5 毫秒就發出一聲。照題目的設定，這時蟲離蝙蝠最遠是幾公分？只寫數字。',
        answer: { type: 'int', value: 85, unit: '公分' },
        unique_reason: '回聲最慢要在 5 毫秒內回來。聲音 5 毫秒走 5 × 34 = 170 公分，這是來回，所以蟲最遠在 170 ÷ 2 = 85 公分。',
        hints: ['蝙蝠要等回聲回來才發下一聲。所以回聲最慢要在多久以內回來？', '算出聲音在這段時間裡最多走多遠。', '聲音最多走 170 公分。這是來回的距離。'],
        errors: [
          { match: 170, message: '這是聲音來回一共走的距離。蟲的距離只有一半。' },
          { match: 340, message: '聲音走了兩趟，所以要除以 2，不是乘以 2。' }],
        solution: [
          { kind: 'infer', name: '找回聲的時間上限', text: '每 5 毫秒發一聲，而且要等回聲回來才發。所以回聲最慢 5 毫秒就要回來。' },
          { kind: 'compute', name: '算聲音最多走多遠', text: '5 × 34 = 170 公分。' },
          { kind: 'compute', name: '算蟲最遠多遠', text: '170 ÷ 2 = 85 公分。' }] },

      { id: unit + '.h2.q4', version: 1, moves: ['multi_step', 'compare_plans'], uses: [unit + '.h2.q1'],
        prompt: '一隻蟲朝蝙蝠直直飛來。蝙蝠發出第一聲時，蟲和第 1 題一樣，在 510 公分外。剛好 1 秒後再發一聲，這次回聲 18 毫秒後回來。算蟲移動了多久時，就當作兩聲之間剛好是 1 秒。蟲平均每秒靠近蝙蝠幾公分？只寫數字。',
        answer: { type: 'int', value: 204, unit: '公分' },
        unique_reason: '第一聲時蟲在 510 公分外。第二聲時在 18 × 34 ÷ 2 = 306 公分外。1 秒裡靠近了 510 − 306 = 204 公分。',
        hints: ['第一聲時蟲的距離，題目已經說了。第二聲的回聲可以算出另一個距離。', '用同樣的方法算第二次的距離。', '兩次距離的差，就是蟲在這 1 秒裡靠近的距離。'],
        errors: [
          { match: 306, message: '這是第二聲時蟲的距離。題目問蟲靠近了多少。' },
          { match: 408, message: '這是聲音來回少走的路。蟲靠近的距離只有一半。' },
          { match: 12, message: '這是兩次回聲差的毫秒數。還要換成距離。' }],
        solution: [
          { kind: 'infer', name: '用第 1 題的距離', from: unit + '.h2.q1', text: '第一聲時，蟲和第 1 題一樣在 510 公分外。聲音來回的想法也和第 1 題一樣。' },
          { kind: 'compute', name: '算第二次聲音走多遠', text: '18 × 34 = 612 公分。' },
          { kind: 'compute', name: '算第二次的距離', text: '612 ÷ 2 = 306 公分。' },
          { kind: 'compute', name: '算靠近了多少', text: '510 − 306 = 204 公分。' },
          { kind: 'infer', name: '說成每秒', text: '兩聲相隔 1 秒，所以蟲平均每秒靠近 204 公分。回聲的幾十毫秒比 1 秒短很多，這裡不計。' }],
        alt: { name: '用回聲時間的差', steps: [
          { kind: 'compute', name: '算時間差', text: '第 1 題算出 510 公分的回聲要 30 毫秒。30 − 18 = 12 毫秒。' },
          { kind: 'compute', name: '算來回少走多少', text: '12 × 34 = 408 公分。' },
          { kind: 'compute', name: '換成單程', text: '408 ÷ 2 = 204 公分。' }] } }
    ] }
] };
