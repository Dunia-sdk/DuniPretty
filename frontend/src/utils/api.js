/**
 * api.js — Client HTTP centralisé pour le backend Laravel
 *
 * - URL base configurable via VITE_API_URL (défaut : http://localhost:8000)
 * - Bearer token stocké dans localStorage (clé : dp_token)
 * - Gestion centralisée des erreurs HTTP
 */

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

function getToken() {
  return localStorage.getItem('dp_token')
}

function buildHeaders(extra = {}) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...extra,
  }
  const token = getToken()
  if (token) headers['Authorization'] = `Bearer ${token}`
  return headers
}

async function handleResponse(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const error = new Error(data.message || `HTTP ${res.status}`)
    error.status = res.status
    error.errors = data.errors ?? {}
    throw error
  }
  return data
}

export const api = {
  get: (path) =>
    fetch(`${BASE_URL}${path}`, {
      method: 'GET',
      headers: buildHeaders(),
    }).then(handleResponse),

  post: (path, body) =>
    fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify(body),
    }).then(handleResponse),

  put: (path, body) =>
    fetch(`${BASE_URL}${path}`, {
      method: 'PUT',
      headers: buildHeaders(),
      body: JSON.stringify(body),
    }).then(handleResponse),

  patch: (path, body) =>
    fetch(`${BASE_URL}${path}`, {
      method: 'PATCH',
      headers: buildHeaders(),
      body: JSON.stringify(body),
    }).then(handleResponse),

  delete: (path) =>
    fetch(`${BASE_URL}${path}`, {
      method: 'DELETE',
      headers: buildHeaders(),
    }).then(handleResponse),

  setToken: (token) => {
    if (token) localStorage.setItem('dp_token', token)
    else localStorage.removeItem('dp_token')
  },

  hasToken: () => !!getToken(),
}
