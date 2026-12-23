import React from 'react'
import { Link } from 'react-router'
import Footer from '../../components/Footer/Footer'
export default function NoPermissionPage() {
  return (
    <div className="page">
      <main className="empty">
        <h1>403 Доступ запрещён</h1>
        <p>
          <Link to="/">На главную</Link>
        </p>
      </main>
      <Footer />
    </div>
  )
}
