// Keep grouped topics together where the research gives only a range.
export const map = [
  [8,"重量百分濃度","Jb-Ⅳ-4","chemistry8"],
  [8,"物質","Ab-Ⅳ-1 Ab-Ⅳ-2 Ab-Ⅳ-3 Ab-Ⅳ-4"],
  [8,"分離與鑑定","Ca-Ⅳ-1 Ca-Ⅳ-2"],
  [8,"原子與元素","Aa-Ⅳ-1 Aa-Ⅳ-2 Aa-Ⅳ-3 Aa-Ⅳ-4 Aa-Ⅳ-5","chemistryc8"],
  [8,"分子","Cb-Ⅳ-1 Cb-Ⅳ-2 Cb-Ⅳ-3"],
  [8,"化學反應","Ja-Ⅳ-1 Ja-Ⅳ-2 Ja-Ⅳ-3 Ja-Ⅳ-4"],
  [8,"氧化還原","Jc-Ⅳ-1 Jc-Ⅳ-2 Jc-Ⅳ-3 Jc-Ⅳ-4"],
  [8,"電解質","Jb-Ⅳ-1 Jb-Ⅳ-2 Jb-Ⅳ-3"],
  [8,"酸鹼","Jd-Ⅳ-1 Jd-Ⅳ-2 Jd-Ⅳ-3 Jd-Ⅳ-4 Jd-Ⅳ-5 Jd-Ⅳ-6","chemistryb8"],
  [8,"反應速率與平衡","Je-Ⅳ-1 Je-Ⅳ-2 Je-Ⅳ-3"],
  [8,"有機","Jf-Ⅳ-1 Jf-Ⅳ-2 Jf-Ⅳ-3 Jf-Ⅳ-4"],
  [9,"電池與電解","Jc-Ⅳ-5 Jc-Ⅳ-6 Jc-Ⅳ-7","chemistry9"],
  [9,"電池","Ba-Ⅳ-4"]
].map(([grade,title,range,unit_id])=>({
  grade,title,grade_note:'年級為本專案安排',
  codes:range.split(' ').map(code=>({code,note:''})),
  status:unit_id?'available':'planned',available:!!unit_id,...(unit_id?{unit_id}:{})
}))
