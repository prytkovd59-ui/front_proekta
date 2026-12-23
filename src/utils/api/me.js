import { api } from './api'
export const getMe = () => api('rpc/me')
export const getPeople = (role) => api(role === 'app_admin' ? 'users_view?order=id' : 'rpc/people')
