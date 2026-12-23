import React,{useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
const path=location.pathname

const colors=['#85b9ff','#ffc168','#5ce1b3','#abb7c4']
const levels=['Низкий','Средний','Высокий'].map((name,i)=>({id:i+1,name}))
const lookup=(list,id)=>list.find(x=>x.id===Number(id))
async function api(url,method='GET',body){
 const res=await fetch('/api/'+url,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const data=await res.json()
 if(res.status===401&&path!=='/login')location.assign('/login')
 if(!res.ok)throw Error(data.error||'Ошибка сервера')
 return data
}
function Select({list,value,change,empty,disabled}){
 return <select disabled={disabled} value={value} onChange={e=>change(Number(e.target.value))}>
 {empty&&<option value={0}>{empty}</option>}
 {list.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>
}
function Login(){
 const [error,setError]=useState('')
 async function enter(e){
 e.preventDefault()
 try{await api('login','POST',Object.fromEntries(new FormData(e.target)));location.assign('/')}
 catch(err){setError(err.message)}
 }
 return <div className="login"><form className="panel" onSubmit={enter}>
 <strong>ЧКПЗ <em>/ ТО</em></strong><h1>Вход в систему</h1>
 <label>Логин<input name="login" autoComplete="username" required/></label>
 <label>Пароль<input name="password" type="password" autoComplete="current-password" required/></label>
 {error&&<output>{error}</output>}<button className="primary">Войти</button></form></div>
}
function Editor({db,initial,close,refresh}){
 const ref=useRef(null)
 const [r,set]=useState(initial),[err,error]=useState(''),[busy,wait]=useState(false)
 useEffect(()=>{ref.current.showModal()},[])
 const admin=db.user.role==='app_admin',locked=!admin&&r.status_id!==1
 const shop=lookup(db.machines,r.machine_id).workshop_id
 const machines=db.machines.filter(m=>m.workshop_id===shop)
 const field=k=>({value:r[k],disabled:locked,onChange:e=>set({...r,[k]:e.target.value})})
 const select=(k,list,disabled=locked)=><Select list={list} value={r[k]} change={v=>set({...r,[k]:v})} disabled={disabled}/>
 async function save(remove){
 if(remove&&!confirm('Удалить заявку '+r.number+'?'))return
 if(!remove&&(!r.description.trim()||!r.number.trim()))return error('Введите номер и описание работ.')
 wait(true)
 try{await api('requests'+(r.id?'/'+r.id:''),remove?'DELETE':r.id?'PUT':'POST',r);close();refresh()}
 catch(e){error(e.message);wait(false)}
 }
 return <dialog ref={ref} onCancel={close}><form onSubmit={e=>{e.preventDefault();save(false)}}>
 <div className="row"><h2>{r.id?'Заявка '+initial.number:'Новая заявка'}</h2><button className="right" type="button" aria-label="Закрыть" onClick={close}>✕</button></div>
 <label>Номер заявки<input {...field('number')} maxLength={20} required/></label>
 <label>Цех<Select list={db.workshops} disabled={locked} value={shop} change={v=>set({...r,machine_id:db.machines.find(m=>m.workshop_id===v).id})}/></label>
 <label>Станок{select('machine_id',machines.map(m=>({...m,name:m.name+' · № '+m.inventory})))}</label>
 <label>Вид ТО{select('service_id',db.service_types)}</label>
 <label>Описание работ<textarea {...field('description')} maxLength={500} required rows={3}/></label>
 <label>Приоритет{select('priority',levels)}</label>
 <label>Плановая дата<input {...field('plan')} required type="date"/></label>
 <label>Статус{select('status_id',db.statuses,!admin)}</label>
 <div className="row">{err&&<output>{err}</output>}{locked?<p>Доступно только для просмотра</p>:<>
 {r.id&&<button type="button" disabled={busy} id="del" onClick={()=>save(true)}>Удалить</button>}
 <button id="save" disabled={busy} className="primary right">{r.id?'Сохранить':'Создать заявку'}</button></>}</div>
 </form></dialog>
}
function Journal(){
 const [db,set]=useState(null),[error,fail]=useState(''),[edit,open]=useState(null)
 const [q,search]=useState(''),[shop,S]=useState(0),[status,T]=useState(0),[priority,P]=useState(0),[expanded,toggle]=useState(false),[page,go]=useState(0)
 const eq=path==='/equipment',control=path==='/admin'
 function reset(){search('');S(0);T(0);P(0);go(0)}
 async function load(){
 try{fail('');set(await api(control?'admin':'data'));reset()}
 catch(e){fail(e.message)}
 }
 useEffect(()=>{load()},[])
 if(error)return <main><h1>{control?'403 · ':''}{error}</h1><a href="/">Вернуться к заявкам</a></main>
 if(!db)return <main>Загружаем журнал…</main>
 const {machines,workshops,service_types,statuses,user,rows}=db
 const admin=user.role==='app_admin'
 function create(m=machines[0]){
 const d=new Date();d.setDate(d.getDate()+1)
 open({machine_id:m.id,service_id:1,status_id:1,priority:2,description:'',plan:[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'),number:'ТО-'+String(Date.now()).slice(-8)})
 }
 function match(m,text=''){return (!shop||m.workshop_id===shop)&&[m.name,m.inventory,text].join(' ').toLowerCase().includes(q.trim().toLowerCase())}
 const base=rows.filter(r=>match(lookup(machines,r.machine_id),r.number+' '+r.description)&&(!priority||priority===r.priority))
 const list=eq?machines.filter(m=>match(m)):base.filter(r=>!status||status===r.status_id)
 const pages=Math.max(1,Math.ceil(list.length/7))
 const columns=eq?['Станок','Инв. номер','Цех','Заявки','']:['№ заявки','Оборудование','Цех','Вид ТО','Приоритет','Статус','Плановая дата','']
 const filter=(setter,value)=>{setter(value);go(0)}
 return <><header><svg width="35" height="35" viewBox="0 0 40 40"><path d="M1 3h10v13h6V3h10v22H1zM17 28h13V3h9v34H17z"/></svg><strong>ЧКПЗ</strong>
 <nav>{[['/','Журнал заявок'],['/equipment','Оборудование'],...(admin?[['/admin','Администрирование']]:[])].map(([url,name])=><button id={url==='/admin'?'admin':undefined} key={url} className={path===url?'on':''} onClick={()=>location.assign(url)}>{name}</button>)}</nav>
 <small className="right">{user.name}</small><button onClick={async()=>{try{await api('logout','POST');location.assign('/login')}catch(e){fail(e.message)}}}>Выйти</button></header>
 <main><div className="row"><div><h1 id="title">{eq?'Оборудование':control?'Администрирование':'Журнал заявок'}</h1>
 <p>{eq?'Выберите станок для подачи заявки':control?'Выберите заявку для изменения статуса':'Техническое обслуживание станков'}</p></div>
 <button className="primary right" id="add" onClick={()=>create()}>＋　Новая заявка</button></div>
 {!eq&&<section>{['Всего заявок','Новые','В работе','Выполнены'].map((name,i)=>{
 const n=i?base.filter(r=>r.status_id===i).length:base.length,percent=Math.round(n*100/(base.length||1))
 return <article key={i} style={{'--c':colors[i-1]||'#c3d1db'}} className={status===i?'active':''} role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter')filter(T,i)}} onClick={()=>filter(T,i)}><i/>{name}<b>{n}</b><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="none" stroke="#354144" strokeWidth="4"/><circle cx="24" cy="24" r="20" fill="none" stroke="var(--c)" strokeWidth="4" pathLength="100" strokeDasharray={percent+' 100'} transform="rotate(-90 24 24)"/><text x="24" y="27" textAnchor="middle" fill="var(--c)" fontSize="10">{percent}%</text></svg></article>
 })}</section>}
 <div className="panel"><div className={'tools '+(expanded?'expanded':'')}>
 <input type="search" id="search" value={q} placeholder="Номер или станок" onChange={e=>filter(search,e.target.value)}/>
 <button id="filters" onClick={()=>toggle(!expanded)}>Фильтры</button>
 <Select list={workshops} value={shop} change={v=>filter(S,v)} empty="Все цеха"/>
 {!eq&&<><Select list={statuses} value={status} change={v=>filter(T,v)} empty="Все статусы"/><Select list={levels} value={priority} change={v=>filter(P,v)} empty="Все приоритеты"/></>}
 <button id="reset" className="right" onClick={reset}>↺ Сбросить</button></div>
 <div style={{overflow:'auto'}}><table id="grid" className={eq?'eq':''}><thead><tr>{columns.map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>
 {list.slice(page*7,page*7+7).map(r=>{
 const m=eq?r:lookup(machines,r.machine_id),name=lookup(workshops,m.workshop_id).name
 const cells=eq?[m.name,m.inventory,name,rows.filter(a=>a.machine_id===m.id).length,'＋']:[<>{r.number}<small>{r.author}</small></>,<><b>{m.name}</b><small>Инв. № {m.inventory}</small></>,name,lookup(service_types,r.service_id).name,<><i style={{'--c':['#8fa8bf','#ffc168','#ff7979'][r.priority-1]}}/>{lookup(levels,r.priority).name}</>,<span className="tag" style={{'--c':colors[r.status_id-1]}}><i/>{lookup(statuses,r.status_id).name}</span>,r.plan.split('-').reverse().join('.'),'›']
 return <tr key={r.id} tabIndex={0} className={edit?.id===r.id?'selected':''} onClick={()=>eq?create(m):open(r)} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.click()}}>{cells.map((x,j)=><td key={j}>{x}</td>)}</tr>
 })}</tbody></table></div>
 <div className="row bottom">{list.length?'Найдено: '+list.length:'Ничего не найдено'}<button className="right" disabled={!page} onClick={()=>go(page-1)}>‹</button>{page+1} / {pages}<button disabled={page+1>=pages} onClick={()=>go(page+1)}>›</button></div></div>
 {edit&&<Editor db={db} initial={edit} close={()=>open(null)} refresh={()=>{if(eq)location.assign('/');else load()}}/>}
 </main><footer>{db.student}<span className="right">Вариант 6</span></footer></>
}
createRoot(document.getElementById('root')).render(<>{path==='/login'?<Login/>:<Journal/>}</>)

