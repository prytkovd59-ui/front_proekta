-- Только локальные демонстрационные учётные записи.
insert into auth.users(name,login,role,pass_hash)
select n,mail,r,auth.crypt('Workshop!26',auth.gen_salt('bf',11))
from (values
 ('Анна Орлова','admin','app_admin'),
 ('Илья Савин','worker','app_worker'),
 ('Олег Титов','user','app_user'),
 ('Михаил Денисов','master','app_worker'),
 ('Нина Котова','shift','app_user')
) d(n,mail,r);

insert into public.equipment(name,inventory_number,model,location) values
 ('Токарный станок','EQ-001','16К20','Цех № 1'),
 ('Фрезерный станок','EQ-002','6Р82','Цех № 1'),
 ('Гидравлический пресс','EQ-003','П6324','Цех № 2'),
 ('Сварочный аппарат','EQ-004','САИ-250','Цех № 3'),
 ('Ленточный конвейер','EQ-005',null,'Цех № 2'),
 ('Воздушный компрессор','EQ-006','К-24','Цех № 4');

insert into public.priorities(name,rank) values
 ('Низкий',10), ('Средний',20), ('Высокий',30), ('Критический',40);

alter sequence public.requests_id_seq restart with 101;
insert into public.requests(request_number,equipment_id,user_id,worker_id,title,description,priority_id,status,created_at,completed_at) values
 ('TS-101',4,3,null,'Заменить держатель','Изношена ручка держателя.',1,'cancelled',now()-interval '6 days',null),
 ('TS-102',1,5,4,'Заменить ремень привода','Проскальзывает ремень при запуске.',3,'completed',now()-interval '4 days',now()-interval '3 days'),
 ('TS-103',2,3,2,'Настроить подачу стола','Подача идёт рывками.',2,'completed',now()-interval '3 days',now()-interval '2 days'),
 ('TS-104',4,3,2,'Проверить вентилятор','После включения слышен скрежет.',1,'pending_confirmation',now()-interval '1 day',null),
 ('TS-105',6,5,4,'Падает давление','Манометр показывает ниже рабочего диапазона.',2,'in_progress',now()-interval '7 hours',null),
 ('TS-106',1,3,2,'Вибрация шпинделя','Сильная вибрация на высоких оборотах.',3,'in_progress',now()-interval '3 hours',null),
 ('TS-107',2,3,2,'Люфт маховика','Есть заметный люфт при повороте.',2,'assigned',now()-interval '95 minutes',null),
 ('TS-108',3,5,null,'Подтекает масло','Масло у основания пресса. Оборудование остановлено.',3,'new',now()-interval '50 minutes',null),
 ('TS-109',5,3,null,'Остановилась лента','Линия остановлена, лента не движется.',4,'new',now()-interval '12 minutes',null);
