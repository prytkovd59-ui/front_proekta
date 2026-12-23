CREATE SCHEMA auth;
CREATE TABLE auth.users(id serial PRIMARY KEY, login text UNIQUE NOT NULL, name text NOT NULL, role text NOT NULL CHECK(role IN ('app_user','app_admin')), pass_hash text NOT NULL);
CREATE TABLE workshops(id serial PRIMARY KEY,name varchar(64) UNIQUE NOT NULL);
CREATE TABLE machines(id serial PRIMARY KEY,name varchar(64) NOT NULL, inventory varchar(20) UNIQUE NOT NULL, workshop_id integer NOT NULL REFERENCES workshops);
CREATE TABLE service_types(id serial PRIMARY KEY,name varchar(64) UNIQUE NOT NULL);
CREATE TABLE statuses(id serial PRIMARY KEY,name varchar(64) UNIQUE NOT NULL);
CREATE TABLE requests(
 id serial PRIMARY KEY, number varchar(20) UNIQUE NOT NULL CHECK(length(trim(number))>0),
 machine_id integer NOT NULL REFERENCES machines, service_id integer NOT NULL REFERENCES service_types,
 status_id integer NOT NULL DEFAULT 1 REFERENCES statuses, user_id integer NOT NULL REFERENCES auth.users,
 description varchar(500) NOT NULL CHECK(length(trim(description))>0),
 priority integer NOT NULL CHECK(priority BETWEEN 1 AND 3),
 planned date NOT NULL, created date NOT NULL DEFAULT current_date,
 CONSTRAINT valid_plan CHECK(planned>=created));
INSERT INTO workshops(name) VALUES ('Цех № 1'),('Цех № 2'),('Цех № 3'),('Цех № 4');
INSERT INTO machines(name,inventory,workshop_id) VALUES
('Токарный 16К20','1042',1),('Фрезерный 6Р13','1055',2),('Сверлильный 2Н135','1068',3),('Токарный 1К62','1081',4),
('Шлифовальный 3М151','1094',1),('Фрезерный 6Р12','1107',2),('Токарный 16К20','1120',3),('Сверлильный 2М112','1133',4);
INSERT INTO service_types(name) VALUES ('Диагностика'),('Плановое ТО'),('Ремонт'),('Замена деталей'),('Смазка узлов');
INSERT INTO statuses(name) VALUES ('Новая'),('В работе'),('Выполнена'),('Отменена');
