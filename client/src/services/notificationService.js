import api from './api'

export const getNotifications = async () => api.get('/notifications')

export const markAsRead = async (id) =>
  api.patch(`/notifications/${id}/read`)

export const markAllRead = async () => api.patch('/notifications/read-all')
