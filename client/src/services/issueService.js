import api from './api'

export const submitIssue = async (formData) =>
  api.post('/issues', formData, { headers: { 'Content-Type': 'multipart/form-data' } })

export const findSimilarIssues = async (data) => api.post('/issues/similar', data)

export const supportIssue = async (id) => api.post(`/issues/${id}/support`)

export const reopenIssue = async (id, data) => api.post(`/issues/${id}/reopen`, data)

export const getMyIssues = async () => api.get('/issues/my')

export const getIssueDetails = async (id) => api.get(`/issues/${id}`)

export const getAllIssues = async (params) => api.get('/issues', { params })

export const reviewIssue = async (id, data) =>
  api.patch(`/issues/${id}/review`, data)

export const assignWorker = async (id, data) =>
  api.patch(`/issues/${id}/assign-worker`, data)

export const workerAcceptTask = async (id) => api.patch(`/issues/${id}/accept`)

export const uploadEvidence = async (id, formData) =>
  api.post(`/issues/${id}/evidence`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })

export const submitForVerification = async (id, data) =>
  api.patch(`/issues/${id}/submit-verification`, data)

export const verifyWork = async (id, data) =>
  api.patch(`/issues/${id}/verify`, data)

export const submitFeedback = async (id, data) =>
  api.post(`/issues/${id}/feedback`, data)

export const getAnalytics = async () => api.get('/issues/analytics')
