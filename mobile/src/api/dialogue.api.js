import apiClient from './client';

export const dialogueApi = {
  startSession: () =>
    apiClient.post('/dialogue/start'),

  respond: (sessionId, text) =>
    apiClient.post('/dialogue/respond', { sessionId, text }),

  getSession: (sessionId) =>
    apiClient.get(`/dialogue/${sessionId}`),

  getSessions: () =>
    apiClient.get('/dialogue'),

  deleteSession: (sessionId) =>
    apiClient.delete(`/dialogue/${sessionId}`),
};
