import React, { useEffect, useRef } from 'react'

export const roles = { app_user: 'Пользователь', app_worker: 'Работник', app_admin: 'Администратор' }
export const states = {
  new: 'Новая',
  assigned: 'Назначена',
  in_progress: 'В работе',
  pending_confirmation: 'На проверке',
  completed: 'Завершена',
  cancelled: 'Отменена',
}
// Подписи приходят из БД. Сервер принимает числовые внешние ключи.
export function DictionaryOptions({ rows }) {
  return rows.map((x) => (
    <option key={x.id} value={x.id}>
      {x.inventory_number ? x.inventory_number + ' · ' + x.name + ' · ' + x.location : x.name}
    </option>
  ))
}
export const closed = (r) => ['cancelled', 'completed'].includes(r.status)
export const dateTime = (d) =>
  new Date(d).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
export function Options({ map }) {
  return Object.entries(map).map(([v, l]) => (
    <option key={v} value={v}>
      {l}
    </option>
  ))
}
export function Status({ value }) {
  return <span className={'badge ' + value}>{states[value]}</span>
}
export function Priority({ value }) {
  return (
    <span className={'priority ' + (value?.rank >= 40 ? 'critical' : value?.rank >= 30 ? 'high' : '')}>
      {value?.name}
    </span>
  )
}
export function Modal({ title, close, children }) {
  const ref = useRef()
  useEffect(() => {
    const d = ref.current
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <header className="row between">
        <h2>{title}</h2>
        <button className="link" aria-label="Закрыть" onClick={close}>
          Закрыть
        </button>
      </header>
      {children}
    </dialog>
  )
}
