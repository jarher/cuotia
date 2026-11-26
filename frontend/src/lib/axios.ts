import axios from 'axios'
import { getTimeZone } from './timezone'

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
})

api.interceptors.request.use((config) => {
  config.headers.set('X-Time-Zone', getTimeZone())
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.startsWith('/ingreso')) {
      window.location.assign('/ingreso')
    }

    return Promise.reject(error)
  },
)
