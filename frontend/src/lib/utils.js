// 工具函数

export function calculateDaysLeft(expiryDate) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const expiry = new Date(expiryDate)
  expiry.setHours(0, 0, 0, 0)
  const diffTime = expiry.getTime() - today.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  return diffDays
}

export function getStatus(daysLeft) {
  if (daysLeft > 3) return 'normal'
  if (daysLeft >= 0) return 'warning'
  return 'expired'
}

export function getStatusText(status) {
  const statusMap = {
    normal: '正常',
    warning: '即将到期',
    expired: '已过期',
  }
  return statusMap[status] || status
}

export function formatDate(dateStr) {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
