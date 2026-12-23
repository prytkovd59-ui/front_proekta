import {existsSync,readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {join,resolve} from 'node:path'
export function setup(){
 const base='C:/Program Files/PostgreSQL'
 const bin=process.env.PGBIN||join(base,readdirSync(base).filter(x=>/^\d+$/.test(x)).sort((a,b)=>b-a)[0],'bin')
 const dir=resolve('local'),data=join(dir,'pgdata'),key=join(dir,'key')
 mkdirSync(dir,{recursive:true})
 const run=(cmd,args)=>execFileSync(join(bin,cmd+'.exe'),args,{stdio:'inherit'})
 if(!existsSync(key))writeFileSync(key,randomBytes(32).toString('hex'))
 if(!existsSync(join(data,'PG_VERSION')))run('initdb',['-D',data,'-U','graphite','--auth=scram-sha-256','--pwfile='+key,'--locale=C','-E','UTF8'])
 let started=false
 try{execFileSync(join(bin,'pg_ctl.exe'),['status','-D',data],{stdio:'ignore'})}catch{
 run('pg_ctl',['start','-D',data,'-l',join(dir,'postgres.log'),'-o','-h 127.0.0.1 -p 55438','-w','-t','10'])
 started=true
 }
 process.on('exit',()=>{if(started)run('pg_ctl',['stop','-D',data,'-m','fast','-w'])})
 return {bin,host:'127.0.0.1',port:55438,user:'graphite',database:'postgres',password:readFileSync(key,'utf8').trim()}
}


