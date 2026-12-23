import pg from './psql.js'
import {setup} from './db.js'
import {readFileSync as read} from 'node:fs'
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
const db=new pg.Pool({...setup(),connectionTimeoutMillis:5000})
const query=async(sql,v)=>(await db.query(sql,v)).rows
if(!(await query("select to_regclass('public.requests') as t"))[0].t){
 const c=await db.connect()
 try{
 await c.query('BEGIN')
 await c.query(read('schema.sql','utf8'))
 for(const [login,name,role,password] of [['operator','Оператор','app_user','Stanok26!'],['admin','Администратор','app_admin','Master26!']]){
 const salt=randomBytes(16).toString('hex')
 await c.query('insert into auth.users(login,name,role,pass_hash) values($1,$2,$3,$4)',[login,name,role,salt+':'+scryptSync(password,salt,64).toString('hex')])
 }
 await c.query(read('seed.sql','utf8'))
 await c.query('COMMIT')
 }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
}
const sessions=new Map(),home='http://127.0.0.1:4178'
const errors={'23505':'Номер заявки уже занят (UNIQUE).','23514':'Дата ТО должна быть не раньше даты создания (CHECK).','22001':'Превышена длина поля.','23503':'Объект не найден в справочнике.','22007':'Проверьте дату.','22P02':'Некорректный формат данных.'}
export const server=createServer(async(req,res)=>{
 const send=(status,obj)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
 const fail=(n,error)=>send(n,{error})
 try{
 const path=req.url,method=req.method
 if(req.headers.host!=='127.0.0.1:4178')return fail(403,'Недопустимый адрес')
 let raw=''
 if(method!=='GET'){
 if(req.headers.origin!==home||req.headers['content-type']!=='application/json')return fail(403,'Доступ запрещён')
 for await(const part of req.setEncoding('utf8')){raw+=part;if(raw.length>8000)return fail(413,'Слишком большой запрос')}
 }
 const b=JSON.parse(raw||'{}')||{}
 const sid=req.headers.cookie?.match(/(?:^|; *)chkpz=([a-f0-9]+)/)?.[1]
 const session=sessions.get(sid),user=session?.until>Date.now()?session.user:null
 const admin=user?.role==='app_admin'
 if(method==='GET'&&['/','/admin','/login','/equipment','/app.js','/style.css'].includes(path)){
 const asset=path==='/app.js'||path==='/style.css'
 if(!asset&&(!user&&path!=='/login'||user&&path==='/login')){res.writeHead(302,{Location:user?'/':'/login'});return res.end()}
 res.writeHead(path==='/admin'&&!admin?403:200,{'Content-Type':(asset?(path==='/app.js'?'text/javascript':'text/css'):'text/html')+'; charset=utf-8','Cache-Control':'no-store'})
 return res.end(read(asset?path.slice(1):'index.html'))
 }
 if(path==='/api/login'&&method==='POST'){
 const u=(await query('select * from auth.users where login=$1',[b.login]))[0]
 if(!u||typeof b.password!=='string')return fail(401,'Неверный логин или пароль')
 const [salt,hash]=u.pass_hash.split(':')
 if(!timingSafeEqual(scryptSync(b.password,salt,64),Buffer.from(hash,'hex')))return fail(401,'Неверный логин или пароль')
 delete u.pass_hash
 const token=randomBytes(32).toString('hex')
 sessions.delete(sid);sessions.set(token,{user:u,until:Date.now()+28800000})
 res.setHeader('Set-Cookie','chkpz='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800')
 return send(200,u)
 }
 if(!user)return fail(401,'Войдите снова')
 if(path==='/api/logout'&&method==='POST'){sessions.delete(sid);res.setHeader('Set-Cookie','chkpz=; Max-Age=0; Path=/');return send(200,{})}
 if(path==='/api/admin'&&!admin)return fail(403,'Только для администратора')
 if(method==='GET'&&['/api/data','/api/admin'].includes(path)){
 const data={user,student:'ФИО студента · Группа'};try{data.student=read('student.txt','utf8').trim()}catch{}
 for(const table of ['workshops','machines','service_types','statuses'])data[table]=await query('select * from '+table+' order by id')
 data.rows=await query('select r.*,r.planned::text as plan,u.name as author from requests r join auth.users u on u.id=r.user_id where $1 or user_id=$2 order by r.id desc',[admin,user.id])
 return send(200,data)
 }
 const match=path.match(/^\/api\/requests(?:\/(\d+))?$/)
 if(!match)return fail(404,'Не найдено')
 const id=Number(match[1]),allowed=' where id=$1 and ($2 or (user_id=$3 and status_id=1)) returning id'
 let result
 if(method==='DELETE'&&id) result=await query('delete from requests'+allowed,[id,admin,user.id])
 else{
 if(!b.number?.trim()||!b.description?.trim()||!b.plan)return fail(400,'Заполните обязательные поля')
 const v=[b.number.trim(),b.machine_id,b.service_id,admin?b.status_id:1,b.priority,b.description.trim(),b.plan]
 if(method==='POST'&&!id)result=await query('insert into requests(number,machine_id,service_id,status_id,priority,description,planned,user_id) values($1,$2,$3,$4,$5,$6,$7,$8) returning id',[...v,user.id])
 else if(method==='PUT'&&id)result=await query('update requests set number=$4,machine_id=$5,service_id=$6,status_id=$7,priority=$8,description=$9,planned=$10'+allowed,[id,admin,user.id,...v])
 else return fail(405,'Недоступное действие')
 }
 return result.length?send(200,result[0]):fail(403,'Заявка недоступна для изменения')
 }catch(e){if(!errors[e.code])console.error(e.message);fail(errors[e.code]?400:500,errors[e.code]||'Не удалось выполнить запрос')}
})
server.listen(4178,'127.0.0.1',()=>{console.log(home);if(!process.env.TEST_MODE)spawn('explorer.exe',[home],{windowsHide:true}).on('error',()=>console.log(home))})
process.on('SIGINT',()=>process.exit(0))



