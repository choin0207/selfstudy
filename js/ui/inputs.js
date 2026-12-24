import {el,box,stack,row,p,btn,option,field,invalid,status,rich} from './dom.js'
import {check} from '../core/answer.js'

export const qtype=s=>({int:'number',decimal:'number',choice:'single'})[s.type]||s.type
// Instruction for fill blanks: says the writing system and whether one word is enough, never the answer itself
export function fillHint(blanks){
  const values=blanks.map(b=>String(b.value).trim()),n=blanks.length
  if(values.every(v=>/[a-z]/i.test(v)&&!/\p{Script=Han}/u.test(v)))
    return values.every(v=>!/\s/.test(v))?'填入 '+n+' 個英文單字。':(n>1?n+' 格都':'')+'填入英文，可以超過 1 個字。'
  const kind=values.every(v=>/\p{Script=Han}/u.test(v))?'中文':values.every(v=>/^[\d\s.,:/+-]+$/.test(v))?'數字':'答案'
  return (n>1?n+' 格都':'')+'填入'+kind+'。'
}
export function editor(spec,initial,save){
  const type=qtype(spec),root=stack(),order=spec.option_order||spec.options?.map((_,i)=>i)
  root.dataset.qtype=type
  let raw=initial,controls=[],target=0
  function update(value){raw=value;save(raw)}
  function cell(label,value,width,attrs,change){
    const {input,wrap}=field(label,{value:value??'',...attrs,input:e=>change(e.target.value)})
    input.style.width=width;controls.push(input)
    input.addEventListener('focus',()=>setTimeout(()=>input.scrollIntoView({block:'nearest'}),200))
    return wrap
  }
  if(type==='number'){
    const line=row()
    const num=cell('答案',raw,'200px',{inputmode:'decimal'},update)
    if(spec.allow_negative)line.append(btn('正負號','sign',()=>{
      const input=controls[0]
      input.value=input.value.startsWith('-')?input.value.slice(1):'-'+input.value
      update(input.value);input.focus()
    }))
    line.append(num,spec.unit||'');root.append(p('寫數字，不用寫單位。'),line)
  }else if(type==='fraction'){
    const [a='',d='']=String(raw??'').split('/')
    const parts=a.split(' '),v=[parts.length>1?parts[0]:'',parts.at(-1),d]
    const part=(label,i)=>cell(label,v[i],'96px',{inputmode:'numeric'},x=>{
      v[i]=x;update((v[0]?v[0]+' ':'')+v[1]+'/'+v[2])
    })
    root.append(p('寫分子和分母。'+(spec.form==='reduced'?'寫成最簡分數。':'')),
      row(spec.mixed&&part('整數',0),stack(part('分子',1),box('den',part('分母',2))),spec.unit))
  }else if(type==='single'||type==='multi'){
    const multi=type==='multi'
    if(multi)raw=raw||[]
    root.append(p(multi?'選 '+spec.value.length+' 個答案。':'選 1 個答案。'))
    for(const i of order){
      const label=option('answer',i,rich(spec.options[i].text??spec.options[i]),multi?raw.includes(i):raw===i,
        e=>update(!multi?i:e.target.checked?[...raw,i]:raw.filter(x=>x!==i)),multi)
      controls.push(label.firstChild);root.append(label)
    }
  }else if(type==='order'){
    raw=raw||[...order]
    const list=stack(),live=status()
    function draw(){
      list.replaceChildren(...raw.map((v,i)=>{
        function arrow(dir){
          const b=btn(dir<0?'上移':'下移',dir<0?'up':'down',()=>{
            const j=i+dir,copy=raw.slice()
            copy[i]=copy[j];copy[j]=v;update(copy);draw()
            const line=list.children[j]
            const next=line.children[dir<0?1:2]
            ;(next.hidden?line.querySelector('button:not([hidden])'):next).focus()
            live.textContent=spec.options[v]+'，現在第 '+(j+1)+' 個'
          })
          if(!raw.hasOwnProperty(i+dir)){b.hidden=true;return box('space',b)}
          return b
        }
        return box('order',p((i+1)+'．',rich(spec.options[v])),arrow(-1),arrow(1))
      }))
    }
    draw();root.append(p('依照先後，由上到下排好。'),list,live)
  }else if(type==='fill'){
    const blanks=spec.blanks||[spec]
    raw=raw||blanks.map(()=>'')
    let at=0
    function put(i,v){const copy=raw.slice();copy[i]=v;update(copy)}
    root.append(p(fillHint(blanks)))
    const line=row()
    blanks.forEach((b,i)=>{
      const name='空格 '+(i+1)
      if(spec.word_bank){
        const button=btn(raw[i]?rich(raw[i]):name,'blank',()=>{
          at=i;put(i,'');button.textContent=name
          controls.forEach((c,j)=>c.setAttribute('aria-pressed',j===at))
        })
        controls.push(button);line.append(stack(name,button))
      }else line.append(cell(name,raw[i],'max(96px, '+(Math.max(...[b.value,...(b.accept||[])].map(x=>x.length))+4)+'ch)',
        {autocapitalize:'off',autocorrect:'off',spellcheck:'false'},v=>put(i,v)))
    })
    root.append(line)
    if(spec.word_bank)root.append(row(spec.word_bank.map(w=>btn(rich(w),'word',()=>{
      put(at,w);controls[at].replaceChildren(...[rich(w)].flat())
      const empty=raw.findIndex(x=>!x);if(empty>=0)at=empty
      controls[at].focus()
    }))))
  }
  function validate(){
    const result=check(spec,raw)
    let text=''
    if(type==='fraction'&&(!raw||raw.endsWith('/')||/(^| )\//.test(raw))){
      text='分子和分母都要寫。';target=raw?.endsWith('/')?controls.length-1:controls.length-2
    }else if(result.status==='invalid'){
      if(type==='single')text='請先選 1 個答案。'
      else if(type==='multi'){
        const n=spec.value.length-raw.length
        text=n>0?'還要再選 '+n+' 個。':'請取消 '+(-n)+' 個。'
      }else if(type==='fill'){
        target=Math.max(0,raw.findIndex(x=>!x.trim()));text='空格 '+(target+1)+' 還沒填。'
      }else text=({empty:'請先寫答案。',zero_denominator:'分母不能是 0。',unit_mismatch:'寫數字，不用寫單位。'})[result.code]||'這裡只能寫數字，例如 12 或 3.5。'
    }
    if(text)invalid(controls[target],text)
    return !text
  }
  return {root,validate,read:()=>raw,focus:()=>root.querySelector('input,button')?.focus()}
}
