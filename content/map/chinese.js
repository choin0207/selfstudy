export const map = []
function add(grade,title,list='',available=false,unit='chinese'+grade) {
  const note = list ? '編碼待與官方領綱核對' : '未查到編碼'
  const codes = list.split(' ').map(code=>({code,note}))
  map.push({subject:'chinese',grade,title,codes,note,available,
    grade_note:'年級為本專案安排',status:available?'available':'planned',
    ...(available?{id:unit,unit_id:unit}:{})})
}
add(5,'意義段與大意','Ad-Ⅲ-1 Ad-Ⅲ-2',true)
add(6,'事實與論點','Bd-Ⅲ-1 Bd-Ⅲ-2',true)
add(7,'主旨與篇章結構','Ad-Ⅳ-1',true)
add(8,'說明文與圖表','Bc-Ⅳ-1 Bc-Ⅳ-2 Bc-Ⅳ-3',true)
add(9,'論點、論據、論證','Bd-Ⅳ-1 Bd-Ⅳ-2',true)
add(5,'字詞','Ab-Ⅲ-1 Ab-Ⅲ-2 Ab-Ⅲ-3 Ab-Ⅲ-4 Ab-Ⅲ-5 Ab-Ⅲ-6 Ab-Ⅲ-8')
add(5,'標點','Ac-Ⅲ-1')
add(5,'複句','Ac-Ⅲ-3',true,'chineseb5')
add(5,'文句的情感與意義','Ac-Ⅲ-4')
add(5,'故事、童詩、散文','Ad-Ⅲ-3')
add(5,'順敘與倒敘','Ba-Ⅲ-1')
add(6,'古典詩文','Ad-Ⅲ-4')
add(6,'抒情','Bb-Ⅲ-1 Bb-Ⅲ-2 Bb-Ⅲ-4 Bb-Ⅲ-5',true,'chineseb6')
add(6,'議論','Bd-Ⅲ-1 Bd-Ⅲ-2 Bd-Ⅲ-3')
add(6,'簡報、演講稿','Be-Ⅲ-3')
add(6,'文化','Cb-Ⅲ-2 Cc-Ⅲ-1')
add(6,'說明文（未查到編碼）')
add(7,'字詞與文言','Ab-Ⅳ-1 Ab-Ⅳ-3 Ab-Ⅳ-5 Ab-Ⅳ-6 Ab-Ⅳ-7 Ab-Ⅳ-8')
add(7,'標點、句型、文句邏輯','Ac-Ⅳ-1 Ac-Ⅳ-2 Ac-Ⅳ-3')
add(7,'敘述順序','Ba-Ⅳ-1',true,'chineseb7')
add(8,'描寫','Ba-Ⅳ-2',true,'chineseb8')
add(8,'各文類','Ad-Ⅳ-2 Ad-Ⅳ-3 Ad-Ⅳ-4')
add(8,'抒情','Bb-Ⅳ-1 Bb-Ⅳ-3 Bb-Ⅳ-5')
add(9,'文化','Ca-Ⅳ-2 Cb-Ⅳ-1 Cb-Ⅳ-2 Cc-Ⅳ-1')
add(9,'應用文（未查到編碼）','',true,'chineseb9')
