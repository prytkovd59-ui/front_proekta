import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import { api, key } from './utils/api/api'
import { getMe, getPeople } from './utils/api/me'
import { getRequests } from './utils/api/requests'
import { getDictionaries } from './utils/api/dictionaries'
const Session = createContext(null)
export const useSession = () => useContext(Session)
export function SessionProvider({ children }) {
  const [logged, setLogged] = useState(!!sessionStorage.getItem(key))
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [notice, setNotice] = useState('')
  const seq = useRef(0)
  const timer = useRef(null)
  function logout(msg = '') {
    ++seq.current
    sessionStorage.removeItem(key)
    setData(null)
    setLogged(false)

    setError(msg)

    setNotice('')
    setBusy(false)
  }
  // Независимые запросы выполняются параллельно. seq защищает от запоздалых ответов.
  async function load() {
    const id = ++seq.current
    setBusy(true)
    setError('')
    try {
      const [me, tickets, { equipment, priorities }] = await Promise.all([
        getMe(),
        getRequests(),
        getDictionaries(),
      ])
      if (id !== seq.current) return
      if (!me?.id) return logout('Войдите снова')
      const people = await getPeople(me.role)
      if (id === seq.current) {
        setData({ me, tickets, equipment, priorities, people })
      }
    } catch (e) {
      if (id === seq.current) setError(e.message)
    } finally {
      if (id === seq.current) setBusy(false)
    }
  }
  useEffect(() => {
    function expired() {
      logout('Сеанс истёк. Войдите снова.')
    }
    window.addEventListener('expired', expired)
    if (logged) load()
    return () => window.removeEventListener('expired', expired)
  }, [logged])
  function show(text) {
    setNotice(text)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setNotice(''), 3200)
  }
  // Для PATCH и DELETE передаём версию, которую видел пользователь при открытии карточки.
  async function mutate(table, item, body, remove = false) {
    const path = item
      ? '?id=eq.' + item.id + (table === 'requests' ? '&revision=eq.' + item.revision : '')
      : ''
    const result = await api(table + path, remove ? 'DELETE' : item ? 'PATCH' : 'POST', body)
    if (!result?.length)
      throw Error('Запись уже изменилась или недоступна. Закройте окно и обновите журнал.')
    await load()

    show(
      remove
        ? 'Запись удалена'
        : item
          ? 'Изменения сохранены'
          : table === 'requests'
            ? 'Создана заявка ' + result[0].request_number
            : 'Запись добавлена',
    )
  }
  async function change(person, new_role) {
    try {
      await api('rpc/change_role', 'POST', { person, new_role })
      show('Роль изменена')
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  if (logged && !data)
    return (
      <main className="empty">
        {error ? (
          <>
            <p>{error}</p>
            <button onClick={load}>Повторить</button>
            <button onClick={() => logout()}>Выйти</button>
          </>
        ) : (
          'Загрузка…'
        )}
      </main>
    )
  return (
    <Session.Provider
      value={{
        logged,
        data,
        error,
        setError,
        busy,
        load,
        mutate,
        change,
        onLogin: () => setLogged(true),
        logout,
      }}
    >
      {children}
      {notice && (
        <div role="status" className="notice">
          {notice}
        </div>
      )}
    </Session.Provider>
  )
}
