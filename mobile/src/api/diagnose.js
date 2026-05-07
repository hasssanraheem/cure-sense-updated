import apiClient from './client';

export const diagnoseApi = {
  sendMessage: (content, sessionId = null) =>
    apiClient.post('/diagnose/message', { content, sessionId }),

  getSession: (sessionId) =>
    apiClient.get(`/diagnose/${sessionId}`),

  listSessions: () =>
    apiClient.get('/diagnose'),
};
