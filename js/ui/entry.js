import {main,el,box,stack,row,p,note,msg,btn,big,primary,option,group,field,pin,invalid,grades,actions,status,weak,weakText,weakRule} from './dom.js'
import {themes} from '../../content/themes.js'
const defaults={size:18,line:1.75,color:'light',sound:false,reduced:false,theme:null}
const key='selfstudy:prefs'
export let prefs={...defaults}
try{Object.assign(prefs,JSON.parse(localStorage.getItem(key)))}catch{}
function apply(){
  const html=document.documentElement
  html.style.fontSize=prefs.size+'px';html.style.lineHeight=prefs.line;html.dataset.theme=prefs.color
  html.dataset.motion=prefs.reduced?'reduce':'system'
}
apply()
export function settings({page},reset=false){
  page('settings','設定',{large:true,settings:null})
  const live=status(),list=stack()
  function save(){
    apply()
    try{localStorage.setItem(key,JSON.stringify(prefs));live.textContent=reset?'已恢復預設值':'已套用'}
    catch{live.textContent='設定只在這次有效，關掉頁面後會恢復。'}
    reset=false
  }
  function choose(name,t,labels,values,info){
    list.append(group(t,labels.map((label,i)=>option(name,values[i],label,prefs[name]===values[i],()=>{
      prefs[name]=values[i];save()
    })),info&&note(info)))
  }
  choose('size','字的大小',['小','標準','大','特大'],[16,18,21,24])
  choose('line','行距',['緊','標準','寬'],[1.5,1.75,2.1])
  choose('color','配色',['淺色','深色','柔和'],['light','dark','soft'])
  choose('sound','音效',['關','開'],[false,true],'開啟後，送出答案時有一個短音。對或錯都是同一個聲音。')
  choose('reduced','動態效果',['跟裝置設定一樣','減少'],[false,true])
  if(themes.length)choose('theme','題目主題',['不使用',...themes.map(x=>x.label)],[null,...themes.map(x=>x.id)],'只換題目裡的名稱，計算方法一樣。有些題目不會使用主題。')
  list.append(btn('恢復預設值','reset',()=>{prefs={...defaults};settings({page},true)}))
  main.append(box('split settings',el('aside',{class:'panel stack'},el('strong',{},'預覽'),box('prompt','有 12 支筆，平均分給 3 人。每人分到幾支筆？'),btn('看提示','preview',b=>{b.after(p('把總數除以人數。'));b.remove()}),live),list))
  if(reset)save()
}
// One short tone on submit, same for right and wrong; off by default
let audio
export function beep(){
  if(!prefs.sound)return
  try{
    audio??=new AudioContext()
    const tone=audio.createOscillator(),gain=audio.createGain()
    gain.gain.value=.05;tone.frequency.value=520;tone.connect(gain).connect(audio.destination)
    tone.start();tone.stop(audio.currentTime+.12)
  }catch{}
}
export const time=ms=>new Date(ms).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
export function enter(ctx,mode='',name=''){
  const {user,page,go,leave,clear,auth,pending,expired,countAll,countMine,unsent}=ctx
  const unsentLine=expired&&unsent?'還沒送出的紀錄：'+unsent+' 筆，先存在這台裝置。':''
  const back=()=>enter(ctx,'',name)
  // "cancel" returns to the screen that asked
  const askClear=async()=>enter({...ctx,pending:await countAll(),from:mode},'clear',name)
  const links=()=>main.append(btn('家長或老師登入','adult',()=>go('adult'),'link'),btn('清除這台裝置上的學習資料','clear-device',askClear,'link'))
  if(mode==='clear'){
    const back=()=>enter(ctx,ctx.from,name)
    page('enter','清除這台裝置上的學習資料',{back})
    main.append(p('按「確認清除」會刪掉這台裝置上的這些資料：'),
      el('ul',{},['記住的名稱和登入狀態','做到一半的題目','設定（字的大小、配色等）','還沒送出的紀錄'].map(t=>el('li',{},t))),
      msg('還沒送出的紀錄：'+(pending||0)+' 筆。'+(pending?'清除後找不回來。':'')),
      p('已經送出的紀錄不會因為這個按鈕被刪掉。'))
    actions(btn('先不要','cancel',back),primary('確認清除',clear));return
  }
  if(mode==='rename'){
    page('enter','換一個名稱',{back:()=>enter(ctx,'returning',name)})
    main.append(p('這台裝置會先登出「'+user.name+'」。'),
      msg('還沒送出的紀錄：'+pending+' 筆。'+(pending?'會留在這台裝置，要用「'+user.name+'」登入成功才會送出。':'')))
    actions(btn('先不要','cancel',()=>enter(ctx,'returning',name)),primary('換一個名稱',()=>leave(true)));return
  }
  // F1: the same words whether or not the name exists, so nothing about other accounts is revealed
  // only for the name this device is signed in as: another name typed here was never known to be deleted
  const mine=user?.name===name
  const stuck=()=>[btn('換一個名稱','rename',async()=>user?enter({...ctx,pending:await countMine()},'rename',name):enter(ctx)),
    btn('清除這台裝置的資料','wipe',askClear)]
  if(user&&!mode){
    page('enter','歡迎回來',{back:null})
    if(unsentLine)main.append(note(unsentLine))
    actions(btn('換別人使用','switch',leave),primary('以「'+user.name+'」繼續',()=>go('today')))
    links();return
  }
  if(!mode){
    page('enter','輸入名稱，開始學習',{back:null})
    const {input,wrap}=field('名稱',{value:name,name:'nickname'})
    function choose(kind){
      const n=input.value.trim()
      if([...n].length<2||[...n].length>12)return invalid(input,'名稱要 2 到 12 個字。')
      if(!/^(?:測試-)?[\p{Script=Han}a-zA-Z0-9]+$/u.test(n))return invalid(input,'名稱只能用中文字、英文字母和數字。')
      enter(ctx,kind,n)
    }
    main.append(wrap,note('用暱稱，2 到 12 個字。不要寫真實姓名或學校。'),
      big('我來過','輸入通關碼，接著上次的進度','returning',()=>choose('returning')),
      big('我第一次來','選年級，設一組通關碼','new',()=>choose('new')))
    links();return
  }
  const fresh=mode==='new'
  page('enter',name+(fresh?'，設定你的練習':'，輸入通關碼'),{back})
  const first=pin(fresh?'設一組通關碼':'通關碼'),second=pin('再輸入一次')
  const remember=option('remember','yes','在這台裝置記住我',false,null,true)
  if(fresh)main.append(group('你現在的年級',box('stack grades',grades.map(g=>option('grade',g,g+' 年級')))),
    note('之後可以選其他年級的單元。'))
  if(!fresh&&expired&&mine)main.append(box('msg stack',p('需要再輸入一次通關碼。可能是隔太久沒有使用、通關碼改過，或是家長已經刪除「'+name+'」這個名稱。'),unsentLine&&p(unsentLine),...stuck()))
  main.append(first.wrap)
  if(fresh)main.append(note(weakRule))
  if(fresh)main.append(second.wrap,note('請寫在紙上收好。下次進來要用。不要用生日。'))
  main.append(remember,note('多人共用的裝置不要勾。'))
  if(!fresh)main.append(note('忘記通關碼：請家長或老師登入後重設。'))
  async function submit(){
    const grade=Number(main.querySelector('[name=grade]:checked')?.value)
    const passcode=first.input.value
    if(fresh&&!grade)return invalid(main.querySelector('[name=grade]'),'請選一個年級。')
    if(!/^\d{6}$/.test(passcode))return invalid(first.input,'通關碼要 6 個數字。')
    if(fresh&&weak(passcode))return invalid(first.input,weakText)
    if(fresh&&passcode!==second.input.value)return invalid(second.input,'兩次輸入的通關碼不一樣。請再輸入一次。')
    first.input.value=second.input.value=''
    const res=await auth(fresh,{name,grade,passcode,remember:remember.firstChild.checked})
    if(!res||res.ok)return
    const err=res.error
    const closed='現在不能建立新名稱。請告訴大人。'
    const messages={weak_code:weakText,bad_credentials:mine?'名稱或通關碼不對。可能是打錯了，也可能是家長已經刪除這個名稱。請檢查後再輸入一次。':'名稱或通關碼不對。請檢查後再輸入一次。',
      locked:'輸入錯誤太多次。請在 '+time(res.until_ms??res.data?.until_ms)+' 之後再試，或請大人重設通關碼。',
      name_taken:'這個名稱有人用了。請換一個，例如在後面加一個數字。如果這是你的名稱，請按「我來過」。',
      registration_closed:closed,full:closed,rate_limited:fresh?closed:'現在登入的人太多。請過 1 分鐘再試。'}
    invalid(first.input,messages[err]||(navigator.onLine?'現在連不到資料庫，沒辦法確認名稱。請晚一點再試，或告訴大人。':'現在離線，沒辦法確認名稱。請連上網路後再試。'),
      err==='name_taken'?btn('我來過','returning',()=>enter(ctx,'returning',name)):!messages[err]&&btn('再試一次','retry',()=>first.input.focus()),
      // only once: the buttons are already on the page when the sign-in had expired
      ...err==='bad_credentials'&&mine&&!expired?stuck():[])
  }
  actions(primary(fresh?'開始':'進入',submit))
}
