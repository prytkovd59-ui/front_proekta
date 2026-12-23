INSERT INTO requests(number,machine_id,service_id,user_id,status_id,priority,description,planned)
SELECT 'ТО-'||lpad(i::text,4,'0'),1+i%8,1+i%5,1,(ARRAY[1,2,3,1,2,3,4])[1+i%7],1+i%3,
(ARRAY['Проверить вибрацию шпинделя','Осмотреть узлы по регламенту','Устранить люфт стола','Заменить приводной ремень','Обновить смазку направляющих'])[1+i%5],current_date+i%7 FROM generate_series(1,14) i;
