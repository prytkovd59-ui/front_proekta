import React, { useState } from 'react'

import { Voice, Player } from '../Voice/Voice'
import { DictionaryOptions, Modal, Status, Priority, closed, dateTime } from '../../common'
import { encodeAudio } from '../../utils/api/api'

// Одна форма обслуживает создание и редактирование. Проп ticket заполняется при редактировании.
export function TicketForm({ ticket: r, equipment, priorities, save, close, actions }) {
  const [number] = useState(() => r?.request_number || 'TS-' + Date.now())
  const [text, setText] = useState(r?.description || '')
  // undefined сохраняет прежнюю запись, null удаляет её, Blob заменяет.
  const [audio, setAudio] = useState(undefined)
  const [busy, setBusy] = useState(false)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault()
    if (recording || busy) return
    setError('')
    setBusy(true)
    const data = Object.fromEntries(new FormData(e.target))
    data.title = data.title.trim()
    data.request_number = data.request_number.trim()
    data.equipment_id = Number(data.equipment_id)
    data.priority_id = Number(data.priority_id)
    data.description = text.trim()
    try {
      if (data.title.length < 3) throw Error('Введите название от трёх символов')
      if (!data.description && !audio && !(r?.has_audio && audio === undefined))
        throw Error('Опишите проблему или добавьте запись')
      if (audio !== undefined) Object.assign(data, await encodeAudio(audio))
      await save(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title={r ? 'Заявка ' + r.request_number : 'Новая заявка'}
      close={() => !busy && (!recording || confirm('Остановить запись и закрыть форму?')) && close()}
    >
      <form className="stack request-form" onInput={() => setError('')} onSubmit={submit}>
        <div className="pair">
          <label>
            Номер заявки
            <input
              required
              name="request_number"
              maxLength={24}
              defaultValue={number}
              placeholder="TS-123"
            />
          </label>
          <label>
            Приоритет
            <select
              name="priority_id"
              required
              defaultValue={
                r?.priority_id || priorities.find((p) => p.rank === 20)?.id || priorities[0]?.id
              }
            >
              <DictionaryOptions rows={priorities} />
            </select>
          </label>
        </div>
        <label>
          Оборудование
          <select name="equipment_id" required defaultValue={r?.equipment_id || ''}>
            <option value="" disabled>
              Выберите оборудование
            </option>
            <DictionaryOptions rows={equipment} />
          </select>
        </label>
        <label>
          Краткое название
          <input
            maxLength={150}
            name="title"
            required
            defaultValue={r?.title}
            placeholder="Например, не запускается двигатель"
          />
        </label>
        <label>
          Описание
          <textarea
            rows="3"
            maxLength={3000}
            placeholder="Что произошло? Можно приложить запись вместо текста."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <Voice
          value={audio}
          originalId={r?.has_audio ? r.id : null}
          onChange={(value) => {
            setError('')
            setAudio(value)
          }}
          onBusy={setRecording}
          onText={(s) => setText((t) => (t + ' ' + s).trim().slice(0, 3000))}
        />
        {error && <div className="error">{error}</div>}
        <footer>
          <button type="button" disabled={busy || recording} onClick={close}>
            Отмена
          </button>
          <button className="primary" disabled={busy || recording}>
            {busy ? 'Сохранение…' : r ? 'Изменить' : 'Добавить'}
          </button>
        </footer>
      </form>
      {actions}
    </Modal>
  )
}

// Кнопки зависят от роли и статуса. Повторная проверка прав идёт в 04_access.sql.
export function TicketView({
  ticket: r,
  close,
  me,
  people,
  equip,
  priority,
  save,
  remove,
  inline = false,
}) {
  const [worker, setWorker] = useState(r.worker_id || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const admin = me.role === 'app_admin',
    mine = me.id === r.user_id
  const master = me.role === 'app_worker',
    assigned = me.id === r.worker_id
  const name = (id) => people.find((p) => p.id === id)?.name || 'Не назначен'
  async function run(action) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  function change(status, worker_id) {
    if (status === 'cancelled' && !confirm('Отменить заявку? Она останется в журнале.')) return
    run(() => save({ status, worker_id }))
  }
  const content = (
    <div className="stack details">
      <div className="row between">
        <Status value={r.status} />
        <Priority value={priority} />
      </div>
      {!inline && (
        <>
          <div>
            <h2>{r.title}</h2>
            <p className="description">{r.description}</p>
          </div>
          {r.has_audio && <Player id={r.id} />}
        </>
      )}
      <dl>
        {!inline && (
          <>
            <dt>Оборудование</dt>
            <dd>
              {equip?.name} {equip?.model} · {equip?.inventory_number}
            </dd>
            <dt>Расположение</dt>
            <dd>{equip?.location}</dd>
          </>
        )}
        <dt>Автор</dt>
        <dd>{name(r.user_id)}</dd>
        <dt>Исполнитель</dt>
        <dd>{name(r.worker_id)}</dd>
        <dt>Создана</dt>
        <dd>{dateTime(r.created_at)}</dd>
        {r.completed_at && (
          <>
            <dt>Завершена</dt>
            <dd>{dateTime(r.completed_at)}</dd>
          </>
        )}
      </dl>
      {error && <div className="error">{error}</div>}
      <fieldset disabled={busy} className="stack">
        {admin && ['new', 'assigned', 'in_progress'].includes(r.status) && (
          <div className="row">
            <select
              aria-label="Выбрать работника"
              value={worker}
              onChange={(e) => setWorker(e.target.value)}
            >
              <option value="">Выбрать работника</option>
              {people
                .filter((x) => x.role === 'app_worker')
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
            <button
              className="primary"
              disabled={!worker || +worker === r.worker_id}
              onClick={() => change('assigned', +worker)}
            >
              Назначить
            </button>
          </div>
        )}
        {master && (r.status === 'new' || (assigned && r.status === 'assigned')) && (
          <button className="primary" onClick={() => change('in_progress', me.id)}>
            Взять в работу
          </button>
        )}
        {master && assigned && r.status === 'in_progress' && (
          <button className="primary" onClick={() => change('pending_confirmation')}>
            Передать на проверку
          </button>
        )}
        {mine && r.status === 'pending_confirmation' && (
          <>
            <button className="primary" onClick={() => change('completed')}>
              Подтвердить выполнение
            </button>
            <button onClick={() => change('in_progress')}>Вернуть в работу</button>
          </>
        )}
        <footer>
          {(mine || admin) && !closed(r) && (
            <button onClick={() => change('cancelled')}>Отменить заявку</button>
          )}
          {(admin || (mine && r.status === 'new')) && (
            <button
              className="danger"
              onClick={() =>
                confirm('Удалить заявку ' + r.request_number + ' без возможности восстановления?') &&
                run(remove)
              }
            >
              Удалить
            </button>
          )}
        </footer>
      </fieldset>
    </div>
  )
  return inline ? (
    content
  ) : (
    <Modal title={'Заявка ' + r.request_number} close={() => !busy && close()}>
      {content}
    </Modal>
  )
}
