import { useState } from 'react'
import { Link } from 'react-router-dom'
import VPSManager from '../components/VPSManager.jsx'
import RenewalManager from '../components/RenewalManager.jsx'

export default function Admin() {
  const [activeTab, setActiveTab] = useState('vps')

  return (
    <div className="container">
      <div className="header">
        <h1>管理员界面</h1>
        <Link to="/" className="btn btn-secondary">
          返回首页
        </Link>
      </div>

      <div className="breadcrumb">
        <Link to="/">首页</Link> / <span>管理界面</span>
      </div>

      <div className="tabs">
        <div
          className={`tab ${activeTab === 'vps' ? 'active' : ''}`}
          onClick={() => setActiveTab('vps')}
        >
          VPS管理
        </div>
        <div
          className={`tab ${activeTab === 'renewal' ? 'active' : ''}`}
          onClick={() => setActiveTab('renewal')}
        >
          续费记录管理
        </div>
      </div>

      {activeTab === 'vps' ? <VPSManager /> : <RenewalManager />}
    </div>
  )
}
