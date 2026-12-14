import api from './api'

export const getAllUsers = async (params) => api.get('/admin/users', { params })

export const createUser = async (data) => api.post('/admin/users', data)

export const updateUser = async (id, data) =>
  api.patch(`/admin/users/${id}`, data)

export const deactivateUser = async (id) =>
  api.patch(`/admin/users/${id}/deactivate`)
