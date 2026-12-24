// Preserve the research ranges when a topic has no finer mapping.
function entry(grade, title, ranges, unit_id) {
  const codes = ranges.split(' ').flatMap(range => {
    const [prefix, stage, first, last = first] = range.split('-');
    return Array.from({ length: Number(last) - Number(first) + 1 }, (_, i) =>
      ({ code: prefix + '-' + stage + '-' + (Number(first) + i), note: '' }));
  });
  return { grade, title, codes, grade_note: '年級為本專案安排',
    ...(unit_id ? { status: 'available', unit_id, available: true } : { status: 'planned' }) };
}

export const map = [
  entry(5, '燃燒三要素', 'INe-Ⅲ-3', 'science5'),
  entry(5, '物質變化、溶解與酸鹼', 'INe-Ⅲ-2 INe-Ⅲ-4-5', 'scienceb5'),
  entry(5, '摩擦力、簡單機械與力', 'INb-Ⅲ-3-4 INc-Ⅲ-5'),
  entry(5, '生物與生態', 'INb-Ⅲ-5-8 INc-Ⅲ-7-9 INe-Ⅲ-11-13'),
  entry(5, '地球與天文', 'INc-Ⅲ-10-15 INd-Ⅲ-7-12'),
  entry(6, '熱的傳播與保溫', 'INa-Ⅲ-8', 'science6'),
  entry(6, '粒子、溫度、混合物、空氣、能量、電與動能', 'INa-Ⅲ-1-7'),
  entry(6, '速度', 'INc-Ⅲ-6'),
  entry(6, '聲音與光', 'INe-Ⅲ-6-8', 'scienceb6'),
  entry(6, '地磁與電磁鐵', 'INe-Ⅲ-9-10'),
  entry(6, '科技與環境', 'INf-Ⅲ-1-6 INg-Ⅲ-1-7'),
  entry(7, '細胞到個體的層次', 'Da-Ⅳ-1-3', 'science7'),
  entry(7, '細胞', 'Da-Ⅳ-4'),
  entry(7, '酵素', 'Bc-Ⅳ-1'),
  entry(7, '呼吸作用', 'Bc-Ⅳ-2'),
  entry(7, '光合作用', 'Bc-Ⅳ-3-4', 'scienceb7'),
  entry(7, '動植物構造與功能', 'Db-Ⅳ-1-8'),
  entry(7, '神經、內分泌、防禦與恆定', 'Dc-Ⅳ-1-5'),
  entry(7, '生殖與遺傳', 'Ga-Ⅳ-1-6'),
  entry(7, '化石', 'Gb-Ⅳ-1'),
  entry(7, '分類', 'Gc-Ⅳ-1-4'),
  entry(7, '生態', 'Bd-Ⅳ-1-3 Fc-Ⅳ-1-2 La-Ⅳ-1 Lb-Ⅳ-1-3'),
  entry(9, '板塊與地震', 'Ia-Ⅳ-2-4', 'science9'),
  entry(9, '地球構造、岩石、大氣與海水', 'Fa-Ⅳ-1-5'),
  entry(9, '板塊', 'Ia-Ⅳ-1'),
  entry(9, '地層', 'Hb-Ⅳ-1-2'),
  entry(9, '天文與四季', 'Ed-Ⅳ-1-2 Fb-Ⅳ-1-4 Id-Ⅳ-1-3'),
  entry(9, '天氣', 'Ib-Ⅳ-1-6', 'scienceb9'),
  entry(9, '海流與潮汐', 'Ic-Ⅳ-1-4'),
  entry(9, '災害', 'Md-Ⅳ-2-5'),
  entry(9, '氣候變遷', 'Nb-Ⅳ-1-3')
];
