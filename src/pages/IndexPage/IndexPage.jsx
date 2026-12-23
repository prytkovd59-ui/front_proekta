import React, { useState } from 'react'
import { Navigate } from 'react-router'
import { useSession } from '../../Session'
import PageLayout from '../../components/PageLayout/PageLayout'
import SelectTable from '../../components/SelectTable/SelectTable'
import { TicketForm, TicketView } from '../../components/RequestForm/RequestForm'

export default function IndexPage({ mine = false }) {
  const { data, load, busy, error, mutate } = useSession()
  const { me, equipment, priorities, people, tickets } = data
  const [selected, setSelected] = useState(null)
  const [open, setOpen] = useState(false)
  if (mine && me.role !== 'app_worker') return <Navigate to="/403" replace />
  const rows = mine ? tickets.filter((r) => r.worker_id === me.id) : tickets
  const title = mine ? 'Мои работы' : me.role === 'app_user' ? 'Мои заявки' : 'Журнал заявок'
  const canEdit =
    !selected || me.role === 'app_admin' || (selected.user_id === me.id && selected.status === 'new')
  function select(row) {
    setSelected(row)
    setOpen(true)
  }
  function close() {
    setOpen(false)
  }
  async function save(body, remove = false) {
    await mutate('requests', selected, body, remove)
    if (remove) setSelected(null)
    close()
  }
  const actions = selected && (
    <TicketView
      ticket={selected}
      me={me}
      people={people}
      inline={canEdit}
      equip={equipment.find((x) => x.id === selected.equipment_id)}
      priority={priorities.find((p) => p.id === selected.priority_id)}
      save={save}
      remove={() => save(undefined, true)}
      close={close}
    />
  )
  return (
    <PageLayout>
      <section className="wrap workspace">
        <div className="heading row between">
          <h1>{title}</h1>
          <div className="row">
            <button disabled={busy} onClick={load}>
              {busy ? 'Загрузка…' : 'Обновить'}
            </button>
            {!mine && (
              <button className="primary" onClick={() => select(null)}>
                Добавить
              </button>
            )}
          </div>
        </div>
        {error && <div className="error">{error}</div>}
        <SelectTable
          priorities={priorities}
          tickets={rows}
          equipment={equipment}
          people={people}
          onSelect={select}
          currentId={selected?.id}
        />
        {open &&
          (canEdit ? (
            <TicketForm
              ticket={selected}
              close={close}
              save={save}
              equipment={equipment}
              priorities={priorities}
              actions={actions}
            />
          ) : (
            actions
          ))}
      </section>
    </PageLayout>
  )
}
