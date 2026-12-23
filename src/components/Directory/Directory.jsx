import React, { useState } from 'react'

import { roles, Options, Modal } from '../../common'

export function Machines({ equipment, admin, edit, remove }) {
  return (
    <section className="panel">
      {equipment.length === 0 && <p className="empty">Справочник пока пуст</p>}
      {equipment.map((x) => (
        <div key={x.id} className="entry row">
          <div className="grow">
            <b>
              {x.name} {x.model}
            </b>
            <small>
              {x.inventory_number} · {x.location}
            </small>
          </div>
          {admin && (
            <>
              <button className="link" aria-label="Изменить оборудование" onClick={() => edit(x)}>
                Изменить
              </button>
              <button
                className="link danger"
                aria-label="Удалить оборудование"
                onClick={() => confirm('Удалить ' + x.name + ' из справочника?') && remove(x)}
              >
                Удалить
              </button>
            </>
          )}
        </div>
      ))}
    </section>
  )
}

export function MachineForm({ item = {}, close, save }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    const data = Object.fromEntries(new FormData(e.target))
    for (const k in data) data[k] = data[k].trim()
    data.model = data.model || null
    try {
      await save(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title={item.id ? 'Изменить оборудование' : 'Новое оборудование'} close={close}>
      <form className="stack" onInput={() => setError('')} onSubmit={submit}>
        {Object.entries({
          name: 'Наименование',
          inventory_number: 'Инвентарный номер',
          model: 'Модель (необязательно)',
          location: 'Местоположение',
        }).map(([k, l]) => (
          <label key={k}>
            {l}
            <input
              name={k}
              required={k !== 'model'}
              maxLength={k === 'model' ? 100 : k === 'inventory_number' ? 50 : 150}
              minLength={k === 'name' ? 3 : 1}
              defaultValue={item[k] || ''}
            />
          </label>
        ))}
        {error && <div className="error">{error}</div>}
        <footer>
          <button type="button" onClick={close}>
            Отмена
          </button>
          <button className="primary" disabled={busy}>
            Сохранить
          </button>
        </footer>
      </form>
    </Modal>
  )
}

// Сервер проверяет роль вызывающего и запрещает изменение собственных прав.
export function People({ people, me, change }) {
  return (
    <section className="panel">
      {people.map((p) => (
        <div className="entry row" key={p.id}>
          <div className="grow">
            <b>{p.name}</b>
            <small>{p.login}</small>
          </div>
          <select
            aria-label={'Роль ' + p.name}
            disabled={me.id === p.id}
            value={p.role}
            onChange={(e) => {
              if (confirm('Изменить роль сотрудника «' + p.name + '»?')) change(p.id, e.target.value)
            }}
          >
            <Options map={roles} />
          </select>
        </div>
      ))}
    </section>
  )
}
export function PriorityForm({ item = {}, save, close }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.target)
    setBusy(true)
    try {
      await save({ name: form.get('name').trim(), rank: Number(form.get('rank')) })
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title={item.id ? 'Изменить приоритет' : 'Новый приоритет'} close={close}>
      <form className="stack" onInput={() => setError('')} onSubmit={submit}>
        <label>
          Наименование
          <input name="name" required minLength={2} maxLength={64} defaultValue={item.name} />
        </label>
        <label>
          Уровень от 1 до 100
          <input type="number" name="rank" min={1} max={100} required defaultValue={item.rank} />
        </label>
        <small>Чем больше число, тем выше приоритет. Уровни не должны повторяться.</small>
        {error && <div className="error">{error}</div>}
        <footer>
          <button type="button" onClick={close}>
            Отмена
          </button>
          <button disabled={busy} className="primary">
            Сохранить
          </button>
        </footer>
      </form>
    </Modal>
  )
}
