const TOKEN_KEY = 'cyberquest_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; user: any }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  register: (username: string, password: string, displayName: string) =>
    request<{ token: string; user: any }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password, displayName }),
    }),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ success: boolean; message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  me: () => request<{ user: any; achievements: any[]; stats: any; history: any[] }>('/api/auth/me'),

  leaderboard: () => request<{ leaderboard: any[] }>('/api/leaderboard'),

  getChallenges: (mode?: 'instructor') =>
    request<{ challenges: any[] }>(`/api/challenges${mode === 'instructor' ? '?mode=instructor' : ''}`),

  getChallenge: (id: string, mode?: 'instructor') =>
    request<{ challenge: any }>(`/api/challenges/${id}${mode === 'instructor' ? '?mode=instructor' : ''}`),

  startChallenge: (id: string) =>
    request<{ challenge: any }>(`/api/challenges/${id}/start`, { method: 'POST' }),

  unlockHint: (challengeId: string, hintId: string) =>
    request<{ hint: any }>(`/api/challenges/${challengeId}/hints/${hintId}/unlock`, { method: 'POST' }),

  submitFlag: (challengeId: string, flag: string, objectiveId?: string) =>
    request<any>(`/api/challenges/${challengeId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ flag, objectiveId }),
    }),

  runTerminal: (challengeId: string, command: string) =>
    request<{ stdout: string; stderr: string; cwd: string; clearScreen?: boolean; uiAction?: any }>(
      `/api/challenges/${challengeId}/terminal`,
      {
        method: 'POST',
        body: JSON.stringify({ command }),
      }
    ),

  autocomplete: (challengeId: string, input: string) =>
    request<{ suggestions: string[] }>(`/api/challenges/${challengeId}/terminal/autocomplete`, {
      method: 'POST',
      body: JSON.stringify({ input }),
    }),

  resetTerminal: (challengeId: string) =>
    request<{ cwd: string; message: string }>(`/api/challenges/${challengeId}/terminal/reset`, {
      method: 'POST',
    }),

  previewFile: (challengeId: string, fileId: string) =>
    request<any>(`/api/challenges/${challengeId}/files/${fileId}/preview`),

  fileRawUrl: (challengeId: string, fileId: string) => {
    const token = getToken() || '';
    return `/api/challenges/${challengeId}/files/${fileId}/preview?raw=1&token=${encodeURIComponent(token)}`;
  },

  fileDownloadUrl: (challengeId: string, fileId: string) => {
    const token = getToken() || '';
    return `/api/challenges/${challengeId}/files/${fileId}/download?token=${encodeURIComponent(token)}`;
  },

  // Instructor endpoints
  createChallenge: (payload: any) =>
    request<{ challenge: any }>('/api/instructor/challenges', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateChallenge: (id: string, payload: any) =>
    request<{ challenge: any }>(`/api/instructor/challenges/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteChallenge: (id: string) =>
    request<{ deleted: boolean }>(`/api/instructor/challenges/${id}`, { method: 'DELETE' }),

  uploadFiles: (challengeId: string, formData: FormData) =>
    request<{ files: any[] }>(`/api/instructor/challenges/${challengeId}/files`, {
      method: 'POST',
      body: formData,
    }),

  updateFile: (challengeId: string, fileId: string, payload: any) =>
    request<{ file: any }>(`/api/instructor/challenges/${challengeId}/files/${fileId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteFile: (challengeId: string, fileId: string) =>
    request<{ deleted: boolean }>(`/api/instructor/challenges/${challengeId}/files/${fileId}`, {
      method: 'DELETE',
    }),

  getAnalytics: () => request<{ students: any[]; recentSubmissions: any[]; activityLogs: any[] }>('/api/instructor/analytics'),

  awardStudentXp: (studentId: string, amount: number, reason?: string) =>
    request<{ student: any }>(`/api/instructor/students/${studentId}/xp`, {
      method: 'POST',
      body: JSON.stringify({ amount, reason }),
    }),
};
