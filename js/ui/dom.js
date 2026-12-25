// `inert` needs iOS 15.5: without it, disabling the controls inside keeps them from being used
if(!('inert' in HTMLElement.prototype))Object.defineProperty(HTMLElement.prototype,'inert',{configurable:true,
  get(){return this.hasAttribute('inert')},
  set(on){this.toggleAttribute('inert',on);for(const n of this.querySelectorAll('input,button,select,textarea'))n.disabled=on}})
export const $=q=>document.querySelector(q), main=$('main'), foot=$('footer'), sync=$('#sync')
export function el(tag,attrs={},...children){
  const node=document.createElement(tag)
  for(const [k,v] of Object.entries(attrs)){
    if(typeof v==='function') node.addEventListener(k,v)
    else if(v!=null && v!==false) node.setAttribute(k,v===true?'':v)
  }
  for(const c of children.flat(Infinity)){
    if(c==null||c===false) continue
    if(c instanceof Node) node.append(c)
    else {const t=document.createElement('span'); t.textContent=String(c);node.append(...t.childNodes)}
  }
  return node
}
export const box=(cls,...cs)=>el('div',{class:cls},...cs), stack=(...cs)=>box('stack',...cs),
 row=(...cs)=>box('row',...cs), p=(...cs)=>el('p',{},...cs), note=t=>el('small',{},t),
 msg=(...cs)=>box('msg',...cs), details=(t,...cs)=>el('details',{},el('summary',{},t),stack(...cs)),
 title=t=>el('h2',{},t), status=()=>el('div',{role:'status'}), wide=()=>matchMedia('(min-width:1024px)').matches
export function btn(label,action,fn,cls=''){
  return el('button',{type:'button','data-action':action,class:cls,click:async e=>{
    const b=e.currentTarget
    if(b.hasAttribute('aria-busy'))return
    try{
      const res=fn(b)
      if(!res?.then)return
      const old=[...b.childNodes]
      b.setAttribute('aria-busy','true');b.textContent='處理中'
      try{await res}finally{b.removeAttribute('aria-busy');b.replaceChildren(...old)}
    }catch(err){if(!err.stale)failure(err,fn)}
  }},label)
}
export const primary=(label,fn)=>btn(label,'primary',fn),
 big=(label,info,id,fn)=>btn([el('strong',{},label),note(info)],id,fn,'big')
export function failure(err,retry){
  console.error(err)
  main.prepend(msg('這一頁出了問題，不是你做錯。請按「重新開啟」。',btn('重新開啟','retry',retry)))
}
export function option(name,value,label,checked=false,change,multi=false,action){
  return el('label',{class:'option'},el('input',{type:multi?'checkbox':'radio',name,value,checked,change,'data-action':action}),el('span',{},label))
}
export const group=(legend,...cs)=>el('fieldset',{},el('legend',{},legend),...cs)
export function field(label,attrs={}){
  const input=el('input',{autocomplete:'off',...attrs})
  const wrap=stack(el('label',{},label,input))
  return {input,wrap}
}
export function pin(label){
  const {input,wrap}=field(label,{type:'password',inputmode:'numeric'})
  input.style.flex='1'
  wrap.firstChild.htmlFor=input.id=crypto.randomUUID()
  wrap.append(row(input,btn('顯示','show',b=>{
    input.type=input.type==='password'?'text':'password'
    b.textContent=input.type==='text'?'隱藏':'顯示'
  })))
  return {input,wrap}
}
export const weakText='這組數字太容易被猜到。請換一組，不要用同一個數字，也不要用連續的數字。'
export const weakRule='不要用同一個數字，也不要用連續的數字。'
// Six-digit passcode that is all one digit or counts up/down by one
export const weak=code=>/^(\d)\1{5}$/.test(code)||'0123456789'.includes(code)||'9876543210'.includes(code)
export function invalid(input,text,...extra){
  document.getElementById('field-error')?.remove()
  document.querySelectorAll('[aria-invalid]').forEach(n=>{n.removeAttribute('aria-invalid');n.removeAttribute('aria-describedby')})
  const err=el('div',{id:'field-error',class:'error',role:'alert'},text,...extra)
  ;(input.closest('label')||input.parentNode).after(err)
  input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby',err.id);input.focus()
}
export function select(label,items,value,change){
  return el('label',{class:'stack'},label,el('select',{change:e=>change(e.target.value)},items.map(([v,t])=>el('option',{value:v,selected:String(v)===String(value)},t))))
}
// Input: header cells, rows, class. Output: a box that scrolls sideways when the table is wider than it. A phone shows
// no scrollbar, so only then a line says so and the box can be focused and scrolled with the arrow keys.
export function table(head,rows,cls='cards'){
  const grid=el('table',{class:cls},el('thead',{},el('tr',{},head.map(t=>el('th',{scope:'col'},t)))),
    el('tbody',{},rows.map(r=>el('tr',{},r.map((c,i)=>el(cls==='map'&&!i?'th':'td',{'data-label':head[i],scope:cls==='map'&&!i?'row':null},c))))))
  const hint=el('small',{class:'swipe',lang:'zh-Hant',hidden:true},'表格可以左右滑動'),holder=box('scroll',hint,grid)
  // size changes cover text size, rotation and a box being opened; the next frame avoids an observer loop
  const watch=new ResizeObserver(()=>requestAnimationFrame(()=>{
    const wide=holder.clientWidth>0&&grid.offsetLeft+grid.offsetWidth>holder.clientWidth+1
    hint.hidden=!wide
    for(const [name,value] of [['tabindex','0'],['role','region'],['aria-label','表格可以左右滑動']])
      wide?holder.setAttribute(name,value):holder.removeAttribute(name)
  }))
  watch.observe(holder);watch.observe(grid)
  return holder
}
export function modal(full,...cs){
  const d=$('dialog');d.className=full?'full':'';d.replaceChildren(...cs);d.showModal()
}
export const close=()=>$('dialog').close()
export const subjects={math:'數學',chinese:'語文',english:'英文',science:'自然科學',physics:'物理',chemistry:'化學'}
export const stages={concept:'概念',practice:'生活範例',mix:'綜合題',review:'複習',probe:'先試 3 題'}
export const grades=[5,6,7,8,9]
// Starting levels 0-3 as the child reads them (local edition), with one sentence on what appears
export const levels=['看完整步驟','只做最後一步','一步一步做','全部自己做']
export const levelInfo=['步驟和答案都寫好。你看完，再選出理由。','前面的步驟寫好了。你完成最後一步。','照步驟名稱，一次做一步。','沒有先寫好的步驟。需要時可以看提示。']
export function frame(screen,name,{back,settings,pause,stage,heading=name,large=false,before,open=false}={}){
  document.title=name+'｜自學課程'
  $('header').replaceChildren(row(back?btn(pause?'暫停':'返回',pause?'pause':'back',back):el('span',{}),
    el('strong',{},screen==='enter'?'':name),settings?btn('設定','settings',settings):el('span',{})))
  const index=['concept','practice','mix'].indexOf(stage)
  $('nav').replaceChildren(...(index<0?[]:[row(['1 概念','2 生活範例','3 綜合題'].map((s,i)=>
    el('span',{'aria-current':index===i?'step':null},open?s:i<index?'✓ '+s:i>index?s+'\n未開放':s)))]))
  main.className=large?'wide':''
  main.dataset.screen=screen
  if(!tapScreens.includes(screen))delete main.dataset.locked
  delete main.dataset.qstate;delete main.dataset.qtype
  const h=el('h1',{tabindex:-1},heading)
  main.replaceChildren(...(before?[before]:[]),h)
  foot.replaceChildren()
  scrollTo(0,0);h.focus({preventScroll:true})
}
// While a changed question ignores taps (M2) the footer buttons look unavailable; they keep the focus
const tapScreens=['question','concept']
export function lockTaps(on){
  if(on)main.dataset.locked='1';else delete main.dataset.locked
  for(const b of foot.querySelectorAll('[data-action=primary],[data-action=skip],[data-action=unknown]'))
    on?b.setAttribute('aria-disabled','true'):b.removeAttribute('aria-disabled')
}
export function actions(...cs){
  foot.replaceChildren(row(...cs))
  if(main.dataset.locked)lockTaps(true)
}
// Drawn as a stacked fraction: digits/digits, one lower-case letter (with a coefficient) over a number, and a bracketed
// expression over a number, letter or bracket. A letter below is taken only under a bracket, so units stay (km/h, m/s).
const TERM='[(（][^()（）/]*[\\d+−×-][^()（）/]*[)）]'
// No lookbehind: iOS before 16.4 cannot parse it. Group 1 is the letter form; its left neighbour is checked in cut().
const FRACTION=new RegExp('-?\\d+\\/\\d+'+
  '|(\\d*[a-z]\\/\\d+(?![A-Za-z\\d./²³]))'+
  '|'+TERM+'\\/(?:'+TERM+'|\\d*[a-z](?![A-Za-z])|\\d+(?![A-Za-z\\d.²³]))','g')
// Text cut into [plain, fraction, plain, ...]
function cut(text){
  const out=[];let from=0,m
  FRACTION.lastIndex=0
  while((m=FRACTION.exec(text))){
    if(m[1]&&m.index&&/[A-Za-z\d.]/.test(text[m.index-1])){FRACTION.lastIndex=m.index+1;continue}
    out.push(text.slice(from,m.index),m[0]);from=FRACTION.lastIndex
  }
  return [...out,text.slice(from)]
}
const POWER=/([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ]+)/g
const powers=s=>s.split(POWER).map((t,i)=>i%2?el('span',{class:'pow'},t):t).filter(t=>t!=='')
const inner=s=>/^[(（].*[)）]$/.test(s)?s.slice(1,-1):s
// {線段AB}, {射線AB}, {直線AB}: the two letters with the textbook sign above; read aloud in words
const GEO=/\{(線段|射線|直線) ?([A-Z]′?[A-Z]′?)\}/g
const KIND={線段:'segment',射線:'ray',直線:'line'}
export function rich(text){
  const parts=String(text).split(GEO)
  if(parts.length===1)return plainRich(parts[0])
  const out=[]
  for(let i=0;i<parts.length;i+=3){
    out.push(...plainRich(parts[i]))
    if(i+2<parts.length)out.push(el('span',{class:'geo geo-'+KIND[parts[i+1]],role:'img','aria-label':parts[i+1]+' '+parts[i+2]},el('span',{'aria-hidden':'true'},parts[i+2])))
  }
  return out
}
function plainRich(text){
  return cut(String(text)).flatMap((s,i)=>{
    if(i%2===0)return powers(s)
    const at=s.lastIndexOf('/'),n=inner(s.slice(0,at)),d=inner(s.slice(at+1))
    return el('span',{class:'frac',role:'img','aria-label':d+'分之'+n},el('span',{},...powers(n)),el('span',{},...powers(d)))
  })
}
