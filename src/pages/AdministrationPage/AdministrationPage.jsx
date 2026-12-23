import React, { useState } from 'react'
import { useSession } from '../../Session'
import PageLayout from '../../components/PageLayout/PageLayout'
import { Machines, MachineForm, PriorityForm, People } from '../../components/Directory/Directory'
export default function AdministrationPage({ equipmentOnly = false }) {
  const { data, error, setError, busy, load, mutate, change } = useSession()
  const { me, equipment, priorities, people } = data
  const [section, setSection] = useState('equipment')
  const [editing, setEditing] = useState(null)
  const table = equipmentOnly ? 'equipment' : section
  const admin = me.role === 'app_admin'
  const Form = table === 'equipment' ? MachineForm : PriorityForm
  function close() {
    setEditing(null)
  }
  async function save(body) {
    await mutate(table, editing?.id ? editing : null, body)
    close()
  }
  function remove(item) {
    mutate(table, item, undefined, true).catch((e) => setError(e.message))
  }
  return (
    <PageLayout>
      <section className="wrap workspace">
        <div className="heading row between">
          <h1>{equipmentOnly ? 'Оборудование' : 'Администрирование'}</h1>
          <div className="row">
            <button disabled={busy} onClick={load}>
              Обновить
            </button>
            {admin && table !== 'users' && (
              <button className="primary" onClick={() => setEditing({})}>
                Добавить
              </button>
            )}
          </div>
        </div>
        {!equipmentOnly && (
          <div className="summary">
            {Object.entries({
              equipment: 'Оборудование',
              priorities: 'Приоритеты',
              users: 'Сотрудники',
            }).map(([v, label]) => (
              <button
                key={v}
                className="link"
                aria-pressed={section === v}
                onClick={() => {
                  setSection(v)
                  setError('')
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {error && (
          <div className="error row between">
            {error}
            <button className="link" onClick={() => setError('')}>
              Закрыть
            </button>
          </div>
        )}
        {table === 'equipment' && (
          <Machines equipment={equipment} admin={admin} edit={setEditing} remove={remove} />
        )}
        {table === 'users' && admin && <People me={me} people={people} change={change} />}
        {table === 'priorities' && admin && (
          <section className="panel">
            {priorities.map((p) => (
              <div key={p.id} className="entry row">
                <div className="grow">
                  <b>{p.name}</b>
                  <small>Уровень {p.rank}</small>
                </div>
                <button className="link" onClick={() => setEditing(p)}>
                  Изменить
                </button>
                <button
                  className="link danger"
                  onClick={() => confirm('Удалить приоритет «' + p.name + '»?') && remove(p)}
                >
                  Удалить
                </button>
              </div>
            ))}
          </section>
        )}
        {editing && admin && <Form item={editing} close={close} save={save} />}
      </section>
    </PageLayout>
  )
}
