import {readFileSync,writeFileSync} from 'node:fs'
import {createInterface} from 'node:readline/promises'
const name=readFileSync('student.txt','utf8').trim()
if(!name.includes(' · ')){
 const rl=createInterface({input:process.stdin,output:process.stdout})
 const group=await rl.question('Группа для подвала сайта (Enter — указать позже): ')
 if(group.trim())writeFileSync('student.txt',name+' · '+group.trim())
 rl.close()
}
