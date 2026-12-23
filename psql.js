import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
// Local PostgreSQL 18 adapter. Values are passed separately via psql variables.
export default {Pool:class{
 constructor(config){this.config=config}
 async connect(){
  let batch=''
  return {release(){},query:async(sql,v)=>{
   batch+=this.bind(sql,v)+';\n'
   if(sql==='COMMIT')this.run(batch)
  }}
 }
 bind(sql,v=[]){
  let prefix=''
  v.forEach((value,i)=>{
   if(!['number','string','boolean'].includes(typeof value)||String(value).includes('\0'))throw Error('Invalid parameter')
   const encoded=Buffer.from(String(value)).toString('base64')
   prefix+="select convert_from(decode('"+encoded+"','base64'),'UTF8') as p"+(i+1)+" \\gset\n"
  })
  return prefix+sql.replace(/\$(\d+)/g,(_,i)=>":'p"+i+"'")
 }
 run(input){
  return execFileSync(join(this.config.bin,'psql.exe'),['-XAtq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U',this.config.user,'-h',this.config.host,'-p',String(this.config.port),'-d',this.config.database],{input,encoding:'utf8',stdio:'pipe',windowsHide:true,env:{...process.env,PGPASSWORD:this.config.password,PGCLIENTENCODING:'UTF8'}}).trim()
 }
 async query(sql,v){try{
  const result=this.run(this.bind('with result as ('+sql+') select row_to_json(result) from result;',v))
  return {rows:result?result.split(/\r?\n/).map(x=>JSON.parse(x)):[]}
 }catch(e){const error=new Error('PostgreSQL request failed');error.code=e.stderr?.match(/(23505|23514|22001|23503|22007|22P02)/)?.[0];throw error}}
}}
