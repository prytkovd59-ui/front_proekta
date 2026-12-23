import assert from 'node:assert/strict'
import {once} from 'node:events'
process.env.TEST_MODE='1'
const {server}=await import('./launch.js')
if(!server.listening)await once(server,'listening')
const origin='http://127.0.0.1:4178'
let cookie=''
async function call(path,status=200,method='GET',body){
 const res=await fetch(origin+'/api/'+path,{method,headers:{cookie,origin,'Content-Type':'application/json'},body:JSON.stringify(body)})
 const data=await res.json()
 assert.equal(res.status,status,JSON.stringify(data))
 if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
 console.log(method,path,status)
 return data
}
try{
for(const asset of ['/login','/style.css','/app.js']){const res=await fetch(origin+asset);assert.equal(res.status,200);console.log(asset,(await res.text()).length)}
await call('data',401)
await call('login',401,'POST',{login:'operator',password:'wrong'})
await call('login',200,'POST',{login:'operator',password:'Stanok26!'})
const op=cookie
await call('admin',403)
const data=await call('data')
assert.equal(data.machines.length,8)
const r={number:'T-'+Date.now(),status_id:3,priority:1,machine_id:1,service_id:1,plan:'2099-12-01',description:'Проверка'}
const {id}=await call('requests',200,'POST',r)
const path='requests/'+id
assert.equal((await call('data')).rows.find(x=>x.id===id).status_id,1)
assert.match((await call('requests',400,'POST',r)).error,/UNIQUE/)
assert.match((await call(path,400,'PUT',{...r,plan:'2000-01-01'})).error,/CHECK/)
await call(path,200,'PUT',{...r,priority:2})
cookie=''
await call('login',200,'POST',{login:'admin',password:'Master26!'})
const admin=cookie
await call('admin')
await call(path,200,'PUT',r)
cookie=op
await call(path,403,'DELETE')
cookie=admin
await call(path,200,'DELETE')
await call('logout',200,'POST')
await call('data',401)
console.log('OK')
process.exit(0)
}catch(e){console.error(e);process.exit(1)}


