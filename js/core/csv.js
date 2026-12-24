const columns=['student_name','student_id','event_id','kind','skill_id','seq','client_at_ms','clock_offset_ms','effective_at_ms','received_at_ms','client_seq','payload_json']
function quote(value){
  let s=String(value??'')
  if(/^[=+\-@\t]/.test(s)&&!/^[-+]?\d+(\.\d+)?$/.test(s))s="'"+s
  return '"'+s.replaceAll('"','""')+'"'
}
export function toCsv(events,student){
  const rows=events.map(e=>{
    const row={...e,student_name:student.name,student_id:student.id??student.student_id,client_seq:e.payload.client_seq,payload_json:JSON.stringify(e.payload)}
    return columns.map(k=>quote(row[k])).join(',')
  })
  return '\ufeff'+[columns.join(','),...rows].join('\r\n')+'\r\n'
}
