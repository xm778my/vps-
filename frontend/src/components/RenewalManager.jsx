import { useState, useEffect } from 'react'
import { vpsApi, renewalApi } from '../lib/api.js'
import { formatDate } from '../lib/utils.js'

const PERIOD_OPTIONS = ['1个月', '3个月', '6个月', '1年', '2年', '3年']

export default function RenewalManager() {
  const [vpsList, setVpsList] = useState([])
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [filterVpsId, setFilterVpsId] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingRecord, setEditingRecord] = useState(null)
  const [formData, setFormData] = useState({
    vps_id: '',
    renewal_date: '',
    amount: '',
    period: '1个月',
    remark: '',
  })
  const [formError, setFormError] = useState('')
  const [sortOrder, setSortOrder] = useState('desc')

  useEffect(() => {
    fetchVPS()
    fetchRecords()
  }, [])

  useEffect(() => {
    fetchRecords()
  }, [filterVpsId, sortOrder])

  async function fetchVPS() {
    try {
      const data = await vpsApi.list()
      setVpsList(data || [])
    } catch (err) {
      console.error('Failed to fetch VPS:', err)
    }
  }

  async function fetchRecords() {
    try {
      setLoading(true)
      setError('')
      const data = await renewalApi.list(filterVpsId || undefined)
      const sorted = [...data].sort((a, b) => {
        const cmp = a.renewal_date.localeCompare(b.renewal_date)
        return sortOrder === 'asc' ? cmp : -cmp
      })
      setRecords(sorted || [])
    } catch (err) {
      setError(err.message || '加载失败')
    } finally {
      setLoading(false)
    }
  }

  function handleAdd() {
    setEditingRecord(null)
    setFormData({
      vps_id: filterVpsId || (vpsList[0]?.id || ''),
      renewal_date: formatDate(new Date()),
      amount: '',
      period: '1个月',
      remark: '',
    })
    setFormError('')
    setShowModal(true)
  }

  function handleEdit(record) {
    setEditingRecord(record)
    setFormData({
      vps_id: record.vps_id,
      renewal_date: formatDate(record.renewal_date),
      amount: record.amount,
      period: record.period,
      remark: record.remark || '',
    })
    setFormError('')
    setShowModal(true)
  }

  async function handleDelete(record) {
    if (!confirm('确定要删除这条续费记录吗？')) return
    try {
      setError('')
      await renewalApi.delete(record.id)
      setSuccess('删除成功')
      setTimeout(() => setSuccess(''), 3000)
      fetchRecords()
    } catch (err) {
      setError(err.message || '删除失败')
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')

    if (!formData.vps_id) {
      setFormError('请选择关联VPS')
      return
    }
    if (!formData.renewal_date) {
      setFormError('请选择续费日期')
      return
    }
    if (!formData.amount || isNaN(parseFloat(formData.amount)) || parseFloat(formData.amount) < 0) {
      setFormError('请输入有效的续费金额')
      return
    }
    if (!formData.period) {
      setFormError('请选择续费周期')
      return
    }

    try {
      if (editingRecord) {
        await renewalApi.update(editingRecord.id, { vps_id: formData.vps_id, renewal_date: formData.renewal_date, amount: formData.amount, period: formData.period, remark: formData.remark })
        setSuccess('更新成功')
      } else {
        await renewalApi.create({ vps_id: formData.vps_id, renewal_date: formData.renewal_date, amount: formData.amount, period: formData.period, remark: formData.remark })
        setSuccess('添加成功')
      }
      setTimeout(() => setSuccess(''), 3000)
      setShowModal(false)
      fetchRecords()
    } catch (err) {
      setFormError(err.message || '保存失败')
    }
  }

  const totalAmount = records.reduce((sum, r) => sum + parseFloat(r.amount || 0), 0)

  return (
    <div>
      {error && <div className="error">{error}</div>}
      {success && <div className="success">{success}</div>}

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
          <h2>续费记录</h2>
          <button className="btn btn-primary" onClick={handleAdd} disabled={vpsList.length === 0}>
            添加续费记录
          </button>
        </div>

        <div className="filter-bar">
          <select
            value={filterVpsId}
            onChange={(e) => setFilterVpsId(e.target.value)}
          >
            <option value="">全部VPS</option>
            {vpsList.map((vps) => (
              <option key={vps.id} value={vps.id}>
                {vps.name}
              </option>
            ))}
          </select>
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
          >
            <option value="desc">按日期倒序</option>
            <option value="asc">按日期正序</option>
          </select>
          <span style={{ color: '#666', alignSelf: 'center' }}>
            共 {records.length} 条记录，总金额：¥{totalAmount.toFixed(2)}
          </span>
        </div>

        {loading ? (
          <div className="loading">加载中...</div>
        ) : records.length === 0 ? (
          <div className="empty-state">
            <p>暂无续费记录</p>
            {vpsList.length > 0 && (
              <button className="btn btn-primary" onClick={handleAdd}>
                添加第一条续费记录
              </button>
            )}
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>VPS名称</th>
                <th>续费日期</th>
                <th>续费金额</th>
                <th>续费周期</th>
                <th>备注</th>
                <th>创建时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id}>
                  <td>{record.vps?.name || '-'}</td>
                  <td>{formatDate(record.renewal_date)}</td>
                  <td>¥{parseFloat(record.amount).toFixed(2)}</td>
                  <td>{record.period}</td>
                  <td>{record.remark || '-'}</td>
                  <td style={{ fontSize: '12px', color: '#999' }}>
                    {formatDate(record.created_at)}
                  </td>
                  <td>
                    <button
                      className="btn btn-sm btn-secondary"
                      style={{ marginRight: '8px' }}
                      onClick={() => handleEdit(record)}
                    >
                      编辑
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => handleDelete(record)}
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
            <h2>{editingRecord ? '编辑续费记录' : '添加续费记录'}</h2>
            {formError && <div className="error">{formError}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>关联VPS *</label>
                <select
                  value={formData.vps_id}
                  onChange={(e) => setFormData({ ...formData, vps_id: e.target.value })}
                >
                  <option value="">请选择VPS</option>
                  {vpsList.map((vps) => (
                    <option key={vps.id} value={vps.id}>
                      {vps.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>续费日期 *</label>
                <input
                  type="date"
                  value={formData.renewal_date}
                  onChange={(e) => setFormData({ ...formData, renewal_date: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>续费金额 (元) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  placeholder="请输入续费金额"
                />
              </div>
              <div className="form-group">
                <label>续费周期 *</label>
                <select
                  value={formData.period}
                  onChange={(e) => setFormData({ ...formData, period: e.target.value })}
                >
                  {PERIOD_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>备注</label>
                <textarea
                  value={formData.remark}
                  onChange={(e) => setFormData({ ...formData, remark: e.target.value })}
                  placeholder="选填，备注信息"
                  rows={3}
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
    </div>
  )
}
