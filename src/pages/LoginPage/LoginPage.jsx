import React, { useState } from 'react'

import { api, key } from '../../utils/api/api'
import { roles } from '../../common'

import { useSession } from '../../Session'
import { Navigate } from 'react-router'
import Footer from '../../components/Footer/Footer'
export default function LoginPage() {
  const { logged, onLogin, error } = useSession()
  if (logged) return <Navigate to="/" replace />
  return (
    <>
      <Login onLogin={onLogin} initialError={error} />
      <Footer />
    </>
  )
}
function Login({ onLogin, initialError }) {
  const [register, setRegister] = useState(false)
  const [error, setError] = useState(initialError)
  const [busy, setBusy] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  // И вход, и регистрация возвращают token. Родитель загружает профиль после onLogin.
  async function submit(e) {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.target))
    setBusy(true)
    setError('')
    try {
      const data = await api(register ? 'rpc/register' : 'rpc/login', 'POST', body)
      sessionStorage.setItem(key, data.token)
      onLogin()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="login">
      <section className="auth">
        <form onInput={() => setError('')} onSubmit={submit} className="stack">
          <div className="brand">Техслужба</div>
          <div>
            <h1>{register ? 'Регистрация' : 'Вход в систему'}</h1>
            <p>
              {register
                ? 'Логин от 3 символов. Используйте латиницу, цифры или почту.'
                : 'Введите логин и пароль.'}
            </p>
          </div>
          {register && (
            <label>
              Имя и фамилия
              <input name="name" required minLength={2} maxLength={100} autoComplete="name" />
            </label>
          )}
          <label>
            Логин
            <input
              type="text"
              placeholder="Логин или почта"
              name="username"
              maxLength={150}
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          <label>
            Пароль
            <input
              placeholder={register ? 'Минимум 8 символов' : 'Введите пароль'}
              type="password"
              name="password"
              required
              minLength={register ? 8 : 1}
              autoComplete={register ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && <div className="error">{error}</div>}
          <button disabled={busy} className="primary">
            {busy ? 'Подождите…' : register ? 'Создать аккаунт' : 'Ок'}
          </button>
          <button
            type="button"
            className="link"
            onClick={() => {
              setRegister(!register)
              setError('')
              setUsername('')
              setPassword('')
            }}
          >
            {register ? 'Уже есть аккаунт? Войти' : 'Зарегистрироваться'}
          </button>
          {!register && (
            <div className="demo">
              <small>Тестовые аккаунты</small>
              {Object.entries(roles).map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    setUsername(v.slice(4))
                    setPassword('Workshop!26')
                    setError('')
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
          )}
        </form>
      </section>
    </main>
  )
}
