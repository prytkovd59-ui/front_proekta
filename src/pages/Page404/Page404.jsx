import React from 'react'
import { Link } from 'react-router'
import Footer from '../../components/Footer/Footer'
export default function Page404() {
  return (
    <div className="page">
      <main className="empty">
        <h1>404 Страница не найдена</h1>
        <p>
          <Link to="/">На главную</Link>
        </p>
      </main>
      <Footer />
    </div>
  )
}
