import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { vpsApi } from '../lib/api.js'
import { calculateDaysLeft, getStatus, getStatusText, formatDate } from '../lib/utils.js'

export default function VPSList() {
  const [vpsList, setVpsList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    fetchVPS()
  }, [])

  async function fetchVPS() {
    try {
      setLoading(true)
      setError('')
      const data = await vpsApi.list()
      setVpsList(data || [])
    } catch (err) {
      setError(err.message || '加载失败')
    } finally {
      setLoading(false)
    }
  }

  const vpsWithStatus = vpsList.map((vps) => {
    const daysLeft = calculateDaysLeft(vps.expiry_date)
    const status = getStatus(daysLeft)
    return { ...vps, daysLeft, status }
  })

  const filteredList = vpsWithStatus.filter((vps) => {
    if (filter === 'all') return true
    return vps.status === filter
  })

  const stats = {
    total: vpsWithStatus.length,
    normal: vpsWithStatus.filter((v) => v.status === 'normal').length,
    warning: vpsWithStatus.filter((v) => v.status === 'warning').length,
    expired: vpsWithStatus.filter((v) => v.status === 'expired').length,
  }

  return (
    <div className="container">
      <div className="header">
        <h1>VPS到期提醒系统</h1>
        <Link to="/admin" className="btn btn-primary">
          进入管理界面
        </Link>
      </div>

      {error && <div className="error">{error}</div>}

      <div className="stats-grid">
        <div className="stat-card stat-total">
          <h3>{stats.total}</h3>
          <p>总计VPS</p>
        </div>
        <div className="stat-card stat-normal">
          <h3>{stats.normal}</h3>
          <p>正常</p>
        </div>
        <div className="stat-card stat-warning">
          <h3>{stats.warning}</h3>
          <p>即将到期</p>
        </div>
        <div className="stat-card stat-expired">
          <h3>{stats.expired}</h3>
          <p>已过期</p>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">全部状态</option>
            <option value="normal">正常</option>
            <option value="warning">即将到期</option>
            <option value="expired">已过期</option>
          </select>
          <span style={{ color: '#666', alignSelf: 'center' }}>
            共 {filteredList.length} 条记录
          </span>
        </div>

        {loading ? (
          <div className="loading">加载中...</div>
        ) : filteredList.length === 0 ? (
          <div className="empty-state">
            <p>暂无VPS数据</p>
            <Link to="/admin" className="btn btn-primary">
              添加VPS
            </Link>
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>VPS名称</th>
                <th>IP地址</th>
                <th>到期日期</th>
                <th>剩余天数</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              {filteredList.map((vps) => (
                <tr key={vps.id}>
                  <td>{vps.name}</td>
                  <td>{vps.ip_address}</td>
                  <td>{formatDate(vps.expiry_date)}</td>
                  <td>
                    {vps.daysLeft > 0
                      ? `${vps.daysLeft} 天`
                      : vps.daysLeft === 0
                      ? '今天到期'
                      : `已过期 ${Math.abs(vps.daysLeft)} 天`}
                  </td>
                  <td>
                    <span className={`status-badge status-${vps.status}`}>
                      {getStatusText(vps.status)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
