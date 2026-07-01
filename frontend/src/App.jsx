import { Routes, Route } from 'react-router-dom'
import VPSList from './pages/VPSList.jsx'
import Admin from './pages/Admin.jsx'

function App() {
  return (
    <Routes>
      <Route path="/" element={<VPSList />} />
      <Route path="/admin" element={<Admin />} />
    </Routes>
  )
}

export default App
