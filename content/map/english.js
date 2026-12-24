export const map = []
function add(grade,title,list,available=false,unit='english'+grade) {
  const note = list ? '編碼待與官方領綱核對' : '未查到編碼'
  const codes = list.split(' ').map(code=>({code,note}))
  map.push({grade,title,codes,subject:'english',grade_note:'年級為本專案安排',
    note,available,status:available?'available':'planned',...(available?{unit_id:unit,id:unit}:{})})
}
add(5,'介紹自己與家人','B-Ⅲ-1 Ad-Ⅲ-2',true)
add(6,'時間與每日作息','B-Ⅲ-2 Ad-Ⅲ-2',true)
add(7,'現在簡單式與現在進行式','Ad-Ⅳ-1 B-Ⅳ-5',true)
add(8,'過去式與故事順序','Ad-Ⅳ-1 Ae-Ⅳ-6',true)
add(9,'圖表短文與因果','Ae-Ⅳ-2 D-Ⅳ-3',true)

add(5,'語音拼讀','Ab-Ⅲ-1 Ab-Ⅲ-2 Ab-Ⅲ-3 Ab-Ⅲ-4 Ab-Ⅲ-5')
add(5,'標示、用語與字詞','Ac-Ⅲ-1 Ac-Ⅲ-2 Ac-Ⅲ-3 Ac-Ⅲ-4',true,'englishb5')
add(5,'標點','Ad-Ⅲ-1')
add(5,'歸類','D-Ⅲ-1')
add(6,'短文與繪本（選）','Ae-Ⅲ-1 Ae-Ⅲ-2',true,'englishb6')
add(6,'文化','C-Ⅲ-1 C-Ⅲ-2')
add(6,'排序','D-Ⅲ-2')
add(6,'猜測','D-Ⅲ-3')
add(7,'語音','Ab-Ⅳ-1 Ab-Ⅳ-2 Ab-Ⅳ-3')
add(7,'用語與字詞','Ac-Ⅳ-1 Ac-Ⅳ-2 Ac-Ⅳ-3 Ac-Ⅳ-4')
add(7,'溝通','B-Ⅳ-1 B-Ⅳ-2 B-Ⅳ-3 B-Ⅳ-4 B-Ⅳ-5 B-Ⅳ-6 B-Ⅳ-7 B-Ⅳ-8',true,'englishb7')
add(7,'猜測','D-Ⅳ-1')
add(8,'短文故事','Ae-Ⅳ-1')
add(8,'書信','Ae-Ⅳ-4')
add(8,'比較排序','D-Ⅳ-2',true,'englishb8')
add(8,'文化','C-Ⅳ-1 C-Ⅳ-2 C-Ⅳ-3 C-Ⅳ-4 C-Ⅳ-5')
add(9,'廣播、體裁、觀點與大意（選）','Ae-Ⅳ-3 Ae-Ⅳ-5 Ae-Ⅳ-7 Ae-Ⅳ-8')
add(9,'事實與意見（選）','D-Ⅳ-4',true,'englishb9')
