import React from 'react'
import { NavLink } from 'react-router'
import { useSession } from '../../Session'
import { roles } from '../../common'
export default function Header() {
  const {
    data: { me },
    logout,
    load,
  } = useSession()
  return (
    <header className="top">
      <div className="wrap">
        <div className="row between">
          <b className="brand">Техслужба</b>
          <div className="row profile">
            <span>
              {me.name} · {roles[me.role]}
            </span>
            <button className="link" onClick={() => logout()}>
              Выйти
            </button>
          </div>
        </div>
        <nav>
          <NavLink to="/" onClick={load}>
            {me.role === 'app_user' ? 'Мои заявки' : 'Журнал заявок'}
          </NavLink>
          {me.role === 'app_worker' && (
            <NavLink to="/mine" onClick={load}>
              Мои работы
            </NavLink>
          )}
          <NavLink to="/equipment" onClick={load}>
            Оборудование
          </NavLink>
          {me.role === 'app_admin' && (
            <NavLink to="/admin" onClick={load}>
              Администрирование
            </NavLink>
          )}
          <a href="/swagger/index.html">Swagger API</a>
        </nav>
      </div>
    </header>
  )
}
