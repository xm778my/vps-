import { useState, useEffect } from 'react'
import { vpsApi } from '../lib/api.js'
import { calculateDaysLeft, getStatus, getStatusText, formatDate } from '../lib/utils.js'

export default function VPSManager() {
  const [vpsList, setVpsList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingVps, setEditingVps] = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    ip_address: '',
    expiry_date: '',
  })
  const [formError, setFormError] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState(null)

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

  function handleAdd() {
    setEditingVps(null)
    setFormData({ name: '', ip_address: '', expiry_date: '' })
    setFormError('')
    setShowModal(true)
  }

  function handleEdit(vps) {
    setEditingVps(vps)
    setFormData({
      name: vps.name,
      ip_address: vps.ip_address,
      expiry_date: formatDate(vps.expiry_date),
    })
    setFormError('')
    setShowModal(true)
  }

  function handleDelete(vps) {
    setDeleteConfirm(vps)
  }

  async function confirmDelete() {
    if (!deleteConfirm) return
    try {
      setError('')
      await vpsApi.delete(deleteConfirm.id)
      setSuccess('删除成功')
      setTimeout(() => setSuccess(''), 3000)
      fetchVPS()
    } catch (err) {
      setError(err.message || '删除失败')
    } finally {
      setDeleteConfirm(null)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')

    if (!formData.name.trim()) {
      setFormError('请填写VPS名称')
      return
    }
    if (!formData.ip_address.trim()) {
      setFormError('请填写IP地址')
      return
    }
    if (!formData.expiry_date) {
      setFormError('请选择到期日期')
      return
    }

    try {
      if (editingVps) {
        await vpsApi.update(editingVps.id, { name: formData.name, ip_address: formData.ip_address, expiry_date: formData.expiry_date })
        setSuccess('更新成功')
      } else {
        await vpsApi.create({ name: formData.name, ip_address: formData.ip_address, expiry_date: formData.expiry_date })
        setSuccess('添加成功')
      }
      setTimeout(() => setSuccess(''), 3000)
      setShowModal(false)
      fetchVPS()
    } catch (err) {
      setFormError(err.message || '保存失败')
    }
  }

  const vpsWithStatus = vpsList.map((vps) => {
    const daysLeft = calculateDaysLeft(vps.expiry_date)
    const status = getStatus(daysLeft)
    return { ...vps, daysLeft, status }
  })

  return (
    <div>
      {error && <div className="error">{error}</div>}
      {success && <div className="success">{success}</div>}

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
          <h2>VPS列表</h2>
          <button className="btn btn-primary" onClick={handleAdd}>
            添加VPS
          </button>
        </div>

        {loading ? (
          <div className="loading">加载中...</div>
        ) : vpsList.length === 0 ? (
          <div className="empty-state">
            <p>暂无VPS数据</p>
            <button className="btn btn-primary" onClick={handleAdd}>
              添加第一台VPS
            </button>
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
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {vpsWithStatus.map((vps) => (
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
                  <td>
                    <button
                      className="btn btn-sm btn-secondary"
                      style={{ marginRight: '8px' }}
                      onClick={() => handleEdit(vps)}
                    >
                      编辑
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => handleDelete(vps)}
                    >
                      删除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editingVps ? '编辑VPS' : '添加VPS'}</h2>
            {formError && <div className="error">{formError}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>VPS名称 *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="请输入VPS名称"
                />
              </div>
              <div className="form-group">
                <label>IP地址 *</label>
                <input
                  type="text"
                  value={formData.ip_address}
                  onChange={(e) => setFormData({ ...formData, ip_address: e.target.value })}
                  placeholder="请输入IP地址"
                />
              </div>
              <div className="form-group">
                <label>到期日期 *</label>
                <input
                  type="date"
                  value={formData.expiry_date}
                  onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })}
                />
              </div>
              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary">
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="modal-overlay" onClick={() => setDeleteConfirm(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>确认删除</h2>
            <p style={{ marginBottom: '20px' }}>
              确定要删除 VPS「{deleteConfirm.name}」吗？
              <br />
              该操作将同时删除所有关联的续费记录，且无法恢复。
            </p>
            <div className="form-actions">
              <button
                className="btn btn-secondary"
                onClick={() => setDeleteConfirm(null)}
              >
                取消
              </button>
              <button className="btn btn-danger" onClick={confirmDelete}>
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
