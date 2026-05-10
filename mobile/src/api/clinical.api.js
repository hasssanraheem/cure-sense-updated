import apiClient from './client';

export const clinicalApi = {
  startSession: () =>
    apiClient.post('/clinical/start'),

  sendMessage: (sessionId, text) =>
    apiClient.post('/clinical/message', { sessionId, text }),

  shareSession: (sessionId) =>
    apiClient.post('/clinical/share', { sessionId }),

  getSessions: () =>
    apiClient.get('/clinical'),

  getSession: (sessionId) =>
    apiClient.get(`/clinical/${sessionId}`),

  deleteSession: (sessionId) =>
    apiClient.delete(`/clinical/${sessionId}`),
};
