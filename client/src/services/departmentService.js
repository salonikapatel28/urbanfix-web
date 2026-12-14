import api from './api'

export const getDepartments = async (params) => api.get('/departments', { params })

export const createDepartment = async (data) => api.post('/departments', data)

export const updateDepartment = async (id, data) =>
  api.patch(`/departments/${id}`, data)
