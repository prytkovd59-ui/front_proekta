import { api } from './api'
// Список не загружает многомегабайтные записи. Аудио запрашивается при открытии.
export const listPath =
  'requests?select=id,request_number,title,description,priority_id,status,user_id,worker_id,equipment_id,created_at,completed_at,revision,has_audio&order=id.desc'
export const getRequests = () => api(listPath)
