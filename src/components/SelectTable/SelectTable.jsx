import React, { useState } from 'react'

import { Options, Status, Priority, DictionaryOptions, states } from '../../common'

const pagesize = 8
const day = (d) =>
  new Date(d).toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' }).replace('.', '')
const time = (d) => new Date(d).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
export default function SelectTable({ tickets, equipment, people, priorities, currentId, onSelect }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [machine, setMachine] = useState('')
  const [priority, setPriority] = useState('')
  const [sort, setSort] = useState('recent')
  const [page, setPage] = useState(1)
  const rank = (v) => priorities.find((p) => p.id === v)?.rank || 0
  const item = (r) => equipment.find((x) => x.id === r.equipment_id)
  const worker = (r) => people.find((p) => p.id === r.worker_id)?.name
  // Журнал содержит только разрешённые записи. Здесь уточняем выборку по полям формы.
  const rows = tickets.filter((r) => {
    const eq = item(r)
    const fields = [
      r.title,
      r.request_number,
      r.description,
      eq?.name,
      eq?.inventory_number,
      r.id,
      worker(r),
      eq?.location,
    ]
    return (
      (!status || r.status === status) &&
      (!priority || +priority === r.priority_id) &&
      (!machine || +machine === r.equipment_id) &&
      fields.join(' ').toLowerCase().includes(query.trim().toLowerCase())
    )
  })
  rows.sort((a, b) =>
    sort === 'priority'
      ? rank(b.priority_id) - rank(a.priority_id) || b.id - a.id
      : sort === 'recent'
        ? b.id - a.id
        : a.id - b.id,
  )
  const pages = Math.max(1, Math.ceil(rows.length / pagesize))
  const current = Math.min(pages, page)
  const start = (current - 1) * pagesize
  const update = (fn) => (e) => {
    setPage(1)
    fn(e.target.value)
  }
  function reset() {
    setStatus('')
    setMachine('')
    setPriority('')
    setQuery('')
    setPage(1)
  }
  return (
    <>
      <div className="summary">
        <button
          className="link"
          aria-pressed={!status}
          onClick={() => {
            setStatus('')
            setPage(1)
          }}
        >
          Все ({tickets.length})
        </button>
        {Object.entries(states).map(([value, label]) => (
          <button
            className="link"
            key={value}
            aria-pressed={status === value}
            onClick={() => {
              setStatus(value)
              setPage(1)
            }}
          >
            {label} ({tickets.filter((r) => r.status === value).length})
          </button>
        ))}
      </div>
      <div className="panel">
        <div className="filters">
          <div className="search">
            <input
              placeholder="Поиск по заявкам"
              aria-label="Поиск по заявкам"
              type="search"
              value={query}
              onChange={update(setQuery)}
            />
          </div>
          <select aria-label="Статус" value={status} onChange={update(setStatus)}>
            <option value="">Все статусы</option>
            <Options map={states} />
          </select>
          <select aria-label="Приоритет" value={priority} onChange={update(setPriority)}>
            <option value="">Приоритет</option>
            <DictionaryOptions rows={priorities} />
          </select>
          <select aria-label="Оборудование" value={machine} onChange={update(setMachine)}>
            <option value="">Оборудование</option>
            <DictionaryOptions rows={equipment} />
          </select>
          <div className="sort">
            <select aria-label="Сортировка" value={sort} onChange={update(setSort)}>
              <option value="recent">Сначала новые</option>
              <option value="old">Сначала старые</option>
              <option value="priority">По приоритету</option>
            </select>
          </div>
        </div>
        <table className="item-table">
          <thead>
            <tr className="grid th">
              {['Номер', 'Заявка', 'Оборудование', 'Приоритет', 'Статус', 'Создана'].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(start, start + pagesize).map((r) => (
              <tr
                key={r.id}
                className={'grid ticket ' + (r.id === currentId ? 'selected' : '')}
                onClick={() => onSelect(r)}
              >
                <td className="number">
                  <button className="link">{r.request_number}</button>
                </td>
                <td className="topic">
                  <b>{r.title}</b>
                  <small>
                    {r.has_audio && 'Аудио · '}
                    {worker(r) || 'Без исполнителя'}
                  </small>
                </td>
                <td className="machine">
                  {item(r)?.name}
                  <small>
                    {item(r)?.inventory_number} · {item(r)?.location}
                  </small>
                </td>
                <td>
                  <Priority value={priorities.find((p) => p.id === r.priority_id)} />
                </td>
                <td className="state">
                  <Status value={r.status} />
                </td>
                <td className="time" title={new Date(r.created_at).toLocaleString('ru-RU')}>
                  {day(r.created_at)}
                  <small>{time(r.created_at)}</small>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <div className="empty">
            <h3>{tickets.length ? 'По вашему запросу ничего нет' : 'Пока нет заявок'}</h3>
            {tickets.length > 0 && <button onClick={reset}>Сбросить фильтры</button>}
          </div>
        )}
        <div className="pager row between">
          <span>
            {rows.length ? start + 1 : 0}–{Math.min(start + pagesize, rows.length)} из {rows.length}
          </span>
          <div className="row">
            <button aria-label="Назад" disabled={current === 1} onClick={() => setPage(current - 1)}>
              Назад
            </button>
            {current} / {pages}
            <button aria-label="Далее" disabled={current === pages} onClick={() => setPage(current + 1)}>
              Далее
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
