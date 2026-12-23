(() => {
'use strict';
const roles={operator:{id:1,name:'Оператор',role:'app_user'},admin:{id:2,name:'Администратор',role:'app_admin'}};
const pages=new Set(['/','/login','/equipment','/admin']);
const [path,query]=location.hash.slice(1).split('?');
let role=new URLSearchParams(query).get('role')==='admin'?'admin':'operator';
window.__previewPath=pages.has(path)?path:'/';
window.__previewNavigate=(next,as=role)=>{if(!pages.has(next))return;location.hash=next+'?role='+as;};
window.addEventListener('hashchange',()=>location.reload());
for(const button of document.querySelectorAll('#preview-banner [data-demo]')){
  button.setAttribute('aria-pressed',String(button.dataset.demo===role));
  button.addEventListener('click',()=>window.__previewNavigate(button.dataset.demo==='admin'?'/admin':'/',button.dataset.demo));
}
const values=names=>names.map((name,i)=>({id:i+1,name}));
const db={student:'Прытков Даниил Андреевич · КЭ-206',
  workshops:values(['Цех № 1','Цех № 2','Цех № 3','Цех № 4']),
  statuses:values(['Новая','В работе','Выполнена','Отменена']),
  service_types:values(['Диагностика','Плановое ТО','Ремонт','Замена деталей','Смазка узлов']),
  machines:values(['Токарный 16К20','Фрезерный 6Р13','Сверлильный 2Н135','Токарный 1К62','Шлифовальный 3М151','Фрезерный 6Р12','Токарный 16К20','Сверлильный 2М112']).map((m,i)=>({...m,workshop_id:i%4+1,inventory:['1042','1055','1068','1081','1094','1107','1120','1133'][i]}))
};
const day=(offset=0)=>{const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const notes=['Проверить биение шпинделя','Плановое обслуживание станка','Проверить систему охлаждения','Заменить изношенный подшипник','Проверить датчик подачи','Проверить уровень смазки','Устранить люфт подачи','Проверить работу привода'];
const rows=notes.map((description,i)=>({id:i+1,number:'ТО-'+String(i+1).padStart(4,'0'),machine_id:i+1,service_id:i%5+1,status_id:i%4+1,user_id:i===7?2:1,author:i===7?'Администратор':'Оператор',priority:i%3+1,description,plan:day(i+1),created:day()})).reverse();
let nextId=9;
const reply=(status,payload)=>Promise.resolve({status,ok:status>=200&&status<300,json:async()=>JSON.parse(JSON.stringify(payload))});
const fail=(status,error)=>reply(status,{error});
window.fetch=(url,options={})=>{
  if(typeof url!=='string'||!url.startsWith('/api/'))return Promise.reject(Error('Офлайн-демо: сетевые запросы отключены.'));
  const route=url.slice(5),method=options.method||'GET',data=JSON.parse(options.body||'{}');
  if(route==='login'&&method==='POST'){
    if(!Object.hasOwn(roles,data.login)||!String(data.password||'').trim())return fail(401,'В демо выберите роль кнопкой выше или введите operator либо admin и любой непустой пароль.');
    role=data.login;return reply(200,roles[role]);
  }
  if(route==='logout')return reply(200,{});
  const user=roles[role], admin=role==='admin';
  if(route==='admin'&&!admin)return fail(403,'Только для администратора');
  if(method==='GET'&&(route==='data'||route==='admin'))return reply(200,{...db,user,rows:rows.filter(r=>admin||r.user_id===user.id)});
  const match=route.match(/^requests(?:\/(\d+))?$/);
  if(!match)return fail(404,'Не найдено');
  const id=Number(match[1]),index=rows.findIndex(r=>r.id===id),existing=rows[index];
  if(method!=='POST'&&(!existing||(!admin&&(existing.user_id!==user.id||existing.status_id!==1))))return fail(403,'Заявка недоступна для изменения');
  if(method==='DELETE'){rows.splice(index,1);return reply(200,{id});}
  if(method!=='POST'&&method!=='PUT')return fail(405,'Недоступное действие');
  const number=String(data.number||'').trim(),description=String(data.description||'').trim();
  if(!number||!description||!data.plan)return fail(400,'Заполните обязательные поля');
  if(rows.some(r=>r.number===number&&r.id!==id))return fail(400,'Номер заявки уже занят (UNIQUE).');
  if(data.plan<(existing?.created||day()))return fail(400,'Дата ТО должна быть не раньше даты создания (CHECK).');
  const r={...data,id:id||nextId++,number,description,status_id:admin?Number(data.status_id):1,
    user_id:existing?.user_id||user.id,author:existing?.author||user.name,created:existing?.created||day()};
  if(existing)rows[index]=r;else rows.unshift(r);
  return reply(200,{id:r.id});
};
})();