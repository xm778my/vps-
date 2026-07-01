// 前端 API 客户端 - 调用 Cloudflare Worker API

const API_BASE = import.meta.env.VITE_API_BASE || ''

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  if (!res.ok) {
    let errorMsg = `请求失败: ${res.status}`
    try {
      const errorData = await res.json()
      errorMsg = errorData.error || errorMsg
    } catch {
      // 忽略JSON解析错误
    }
    throw new Error(errorMsg)
  }

  return res.json()
}

// VPS API
export const vpsApi = {
  list: () => request('/api/vps'),
  create: (data) => request('/api/vps', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/api/vps/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id) => request(`/api/vps/${id}`, { method: 'DELETE' }),
}

// 续费记录 API
export const renewalApi = {
  list: (vpsId) => request(`/api/renewals${vpsId ? `?vps_id=${vpsId}` : ''}`),
  create: (data) => request('/api/renewals', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/api/renewals/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id) => request(`/api/renewals/${id}`, { method: 'DELETE' }),
}
