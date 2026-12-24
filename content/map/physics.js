// Keep grouped topics together where the research gives only a range.
export const map = [
  [8,"熱量與比熱","Bb-Ⅳ-2 Bb-Ⅳ-3","physics8"],
  [8,"測量與密度","Ea-Ⅳ-1 Ea-Ⅳ-2 Ea-Ⅳ-3","physicsb8"],
  [8,"波與聲音","Ka-Ⅳ-1 Ka-Ⅳ-2 Ka-Ⅳ-3 Ka-Ⅳ-4 Ka-Ⅳ-5"],
  [8,"光","Ka-Ⅳ-6 Ka-Ⅳ-7 Ka-Ⅳ-8 Ka-Ⅳ-9 Ka-Ⅳ-10 Ka-Ⅳ-11"],
  [8,"溫度與熱","Bb-Ⅳ-1 Bb-Ⅳ-2 Bb-Ⅳ-3 Bb-Ⅳ-4 Bb-Ⅳ-5"],
  [8,"摩擦力","Eb-Ⅳ-4"],
  [8,"壓力","Eb-Ⅳ-5"],
  [8,"浮力","Eb-Ⅳ-6"],
  [8,"大氣壓力","Ec-Ⅳ-1 Ec-Ⅳ-2"],
  [9,"直線運動","Eb-Ⅳ-8","physics9"],
  [9,"運動與牛頓定律","Eb-Ⅳ-8 Eb-Ⅳ-9 Eb-Ⅳ-10 Eb-Ⅳ-11 Eb-Ⅳ-12 Eb-Ⅳ-13"],
  [9,"重力","Kb-Ⅳ-1 Kb-Ⅳ-2"],
  [9,"力矩","Eb-Ⅳ-1 Eb-Ⅳ-2"],
  [9,"簡單機械","Eb-Ⅳ-7"],
  [9,"功與能","Ba-Ⅳ-1 Ba-Ⅳ-5 Ba-Ⅳ-6 Ba-Ⅳ-7","physicsb9"],
  [9,"電與磁","Kc-Ⅳ-1 Kc-Ⅳ-2 Kc-Ⅳ-3 Kc-Ⅳ-4 Kc-Ⅳ-5 Kc-Ⅳ-6 Kc-Ⅳ-7 Kc-Ⅳ-8"],
  [9,"用電","Mc-Ⅳ-5 Mc-Ⅳ-6 Mc-Ⅳ-7"]
].map(([grade,title,range,unit_id])=>({
  grade,title,grade_note:'年級為本專案安排',
  codes:range.split(' ').map(code=>({code,note:''})),
  status:unit_id?'available':'planned',available:!!unit_id,...(unit_id?{unit_id}:{})
}))
