const BASE = '/api'

function token() {
  return localStorage.getItem('token')
}

// Envoie la requête avec la session courante, enregistre la session prolongée
// et signale une session expirée (écouté par AuthProvider).
async function send(path, options = {}) {
  const headers = { ...options.headers }
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
  }
  const sent = token()
  if (sent) headers['Authorization'] = `Bearer ${sent}`

  const res = await fetch(`${BASE}${path}`, { ...options, headers })

  // Ignorer la réponse si l'utilisateur s'est déconnecté ou reconnecté entre-temps
  if (sent === token()) {
    const renewed = res.headers.get('X-Refresh-Token')
    if (renewed) localStorage.setItem('token', renewed)
    if (res.status === 401 && !path.startsWith('/auth/') && localStorage.getItem('user')) {
      window.dispatchEvent(new Event('session-expired'))
    }
  }
  return res
}

async function request(path, options = {}) {
  const res = await send(path, options)
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Erreur')
  return data
}

export const api = {
  auth: {
    register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
    login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
    forgotPassword: (body) => request('/auth/forgot-password', { method: 'POST', body: JSON.stringify(body) }),
    resetPassword: (body) => request('/auth/reset-password', { method: 'POST', body: JSON.stringify(body) }),
  },
  content: {
    list: (params = {}) => {
      const q = new URLSearchParams(params).toString()
      return request(`/content${q ? '?' + q : ''}`)
    },
    listPage: (params = {}) => {
      const q = new URLSearchParams(params).toString()
      return request(`/content${q ? '?' + q : ''}`)
    },
    get: (id) => request(`/content/${id}`),
    create: (formData) => request('/content', { method: 'POST', body: formData }),
    update: (id, formData) => request(`/content/${id}`, { method: 'PUT', body: formData }),
    delete: (id) => request(`/content/${id}`, { method: 'DELETE' }),
    addBubble: (id, bubbleId) => request(`/content/${id}/bubbles`, { method: 'POST', body: JSON.stringify({ bubbleId }) }),
    removeFromBubble: (id, bubbleId) => request(`/content/${id}/bubbles/${bubbleId}`, { method: 'DELETE' }),
  },
  reviews: {
    list: (contentId) => request(`/content/${contentId}/reviews`),
    create: (contentId, body) => request(`/content/${contentId}/reviews`, { method: 'POST', body: JSON.stringify(body) }),
    delete: (contentId) => request(`/content/${contentId}/reviews`, { method: 'DELETE' }),
  },
  admin: {
    users: () => request('/admin/users'),
    backup: async () => {
      const r = await send('/admin/backup', { method: 'POST' })
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Erreur')
      return r.blob()
    },
    approve: (id) => request(`/admin/users/${id}/approve`, { method: 'PATCH' }),
    revoke: (id) => request(`/admin/users/${id}/revoke`, { method: 'PATCH' }),
    deleteUser: (id) => request(`/admin/users/${id}`, { method: 'DELETE' }),
    seedCastelGreg: () => request('/admin/seed-castelgreg', { method: 'POST' }),
  },
  contributors: {
    list: () => request('/content/contributors'),
  },
  activity: {
    get: (params = {}) => {
      const q = new URLSearchParams(params).toString()
      return request(`/activity${q ? '?' + q : ''}`)
    },
  },
  tags: {
    list: (type) => request(`/tags${type ? `?type=${type}` : ''}`),
    create: (data) => request('/tags', { method: 'POST', body: JSON.stringify(data) }),
    delete: (id) => request(`/tags/${id}`, { method: 'DELETE' }),
  },
  votes: {
    get: (contentId) => request(`/content/${contentId}/votes`),
    cast: (contentId, type) => request(`/content/${contentId}/votes`, { method: 'POST', body: JSON.stringify({ type }) }),
  },
  users: {
    updatePreferences: (data) => request('/users/me', { method: 'PATCH', body: JSON.stringify(data) }),
    setDefaultBubble: (bubbleId) => request('/users/me/default-bubble', { method: 'PATCH', body: JSON.stringify({ bubbleId }) }),
  },
  notifications: {
    get:      () => request('/notifications'),
    markRead: () => request('/notifications/read', { method: 'POST' }),
  },
  linkPreview: (url) => request(`/link-preview?url=${encodeURIComponent(url)}`),
  stories: {
    mine: () => request('/stories'),
    create: (title) => request('/stories', { method: 'POST', body: JSON.stringify({ title }) }),
    update: (id, title) => request(`/stories/${id}`, { method: 'PATCH', body: JSON.stringify({ title }) }),
    delete: (id) => request(`/stories/${id}`, { method: 'DELETE' }),
  },
  // Générique : `path` est le sous-chemin de l'étape (premises, depths, problems…).
  step: {
    list: (path, storyId) => request(`/stories/${storyId}/${path}`),
    create: (path, storyId, text) => request(`/stories/${storyId}/${path}`, { method: 'POST', body: JSON.stringify({ text }) }),
    improve: (path, storyId, text) => request(`/stories/${storyId}/${path}/improve`, { method: 'POST', body: JSON.stringify({ text }) }),
    update: (path, storyId, id, data) => request(`/stories/${storyId}/${path}/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    delete: (path, storyId, id) => request(`/stories/${storyId}/${path}/${id}`, { method: 'DELETE' }),
  },
  contextSummary: (storyId) => request(`/stories/${storyId}/context-summary`),
  ai: {
    getPrompt: (key) => request(`/ai/prompts/${key}`),
    savePrompt: (key, content) => request(`/ai/prompts/${key}`, { method: 'PUT', body: JSON.stringify({ content }) }),
    resetPrompt: (key) => request(`/ai/prompts/${key}`, { method: 'DELETE' }),
    costs: () => request('/ai/costs'),
  },
  bubbles: {
    mine: () => request('/bubbles/mine'),
    create: (name) => request('/bubbles', { method: 'POST', body: JSON.stringify({ name }) }),
    invite: (id, email) => request(`/bubbles/${id}/invite`, { method: 'POST', body: JSON.stringify({ email }) }),
    leave: (id) => request(`/bubbles/${id}/leave`, { method: 'DELETE' }),
    join: (token) => request(`/bubbles/join/${token}`),
  },
}
