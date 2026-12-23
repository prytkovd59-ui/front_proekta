import test from 'node:test'
import assert from 'node:assert/strict'

const base = 'http://127.0.0.1:5173/api/'
async function send(token, path, method = 'GET', body) {
  const res = await fetch(base + path, {
    method,
    body: JSON.stringify(body),
    headers: {
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
  })
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) throw Error(res.status + ' ' + JSON.stringify(data))
  return data
}
const login = async (name) =>
  (await send(null, 'rpc/login', 'POST', { username: name, password: 'Workshop!26' })).token
test('OpenAPI, регистрация, отказ в доступе, смена роли', async () => {
  const spec = await send(null, '')
  assert.equal((await send(null, 'rpc/me')).role, 'anon')
  for (const path of ['/equipment', '/requests', '/rpc/login']) assert.ok(spec.paths[path])
  await assert.rejects(send(null, 'requests'), /401/)
  await assert.rejects(login('nobody'), /401/)
  const body = {
    name: 'Тест регистрации',
    username: 'qa' + Date.now() + '@demo.ru',
    password: 'QA-example-2026',
  }
  const { token } = await send(null, 'rpc/register', 'POST', body)
  const me = await send(token, 'rpc/me')
  assert.equal(me.role, 'app_user')
  const admin = await login('admin')
  assert.equal((await send(admin, 'rpc/me')).isAdmin, true)
  const change = { person: me.id, new_role: 'app_worker' }
  await assert.rejects(send(token, 'rpc/change_role', 'POST', change), /403/)
  await send(admin, 'rpc/change_role', 'POST', change)
  await assert.rejects(send(token, 'rpc/me'), /401/)
  assert.equal((await send(admin, 'users_view?id=eq.' + me.id))[0].role, 'app_worker')
  await send(admin, 'rpc/change_role', 'POST', { ...change, new_role: 'app_user' })
})
test('CRUD, запись, права, назначение и возврат в работу', async () => {
  const [admin, user, worker, other] = await Promise.all(['admin', 'user', 'worker', 'shift'].map(login))
  const executor = await send(worker, 'rpc/me')
  const item = {
    name: 'Контрольный стенд',
    inventory_number: 'TEST-' + Date.now(),
    location: 'Лаборатория',
  }
  await assert.rejects(send(user, 'equipment', 'POST', item), /403/)
  const [eq] = await send(admin, 'equipment', 'POST', item)
  const data = {
    title: 'Проверка',
    request_number: 'TS-' + Date.now(),
    priority_id: 2,
    equipment_id: eq.id,
    audio: '\\x0102',
    audio_type: 'audio/webm',
    status: 'completed',
    user_id: 999,
  }
  const [r] = await send(user, 'requests', 'POST', data)
  const path = 'requests?id=eq.' + r.id
  const patch = (t, body) => send(t, path, 'PATCH', body)
  assert.equal(r.user_id, (await send(user, 'rpc/me')).id)
  assert.equal(r.status, 'new')
  assert.equal(r.audio, data.audio)
  assert.deepEqual(await send(other, path), [])
  await patch(user, { title: 'Новая проверка' })
  await assert.rejects(patch(user, { status: 'completed' }), /403/)
  await patch(admin, { worker_id: executor.id, status: 'assigned' })
  await patch(worker, { status: 'in_progress' })
  await assert.rejects(patch(user, { title: 'Запрет' }), /403/)
  await patch(worker, { status: 'pending_confirmation' })
  await assert.rejects(patch(worker, { status: 'completed' }), /403/)
  await patch(user, { status: 'in_progress' })
  await patch(worker, { status: 'pending_confirmation' })
  assert.ok((await patch(user, { status: 'completed' }))[0].completed_at)
  assert.deepEqual(await send(user, path, 'DELETE'), [])
  assert.equal((await send(admin, path, 'DELETE')).length, 1)
  const [r2] = await send(user, 'requests', 'POST', data)
  const path2 = 'requests?id=eq.' + r2.id
  const take = { worker_id: executor.id, status: 'in_progress' }
  assert.equal((await send(worker, path2 + '&revision=eq.1', 'PATCH', take)).length, 1)
  assert.deepEqual(await send(worker, path2 + '&revision=eq.1', 'PATCH', take), [])
  await send(user, path2, 'PATCH', { status: 'cancelled' })
  await send(admin, path2, 'DELETE')
  await send(admin, 'equipment?id=eq.' + eq.id, 'DELETE')
})
test('Оба справочника, ограничения SQL, удаление автором', async () => {
  const [admin, user] = await Promise.all(['admin', 'user'].map(login))
  await assert.rejects(send(user, 'users_view'), /403/)
  assert.ok((await send(admin, 'users_view')).every((p) => !('pass_hash' in p)))
  const [eq] = await send(user, 'equipment')
  const item = { name: 'Контрольный ' + Date.now(), rank: 97 }
  await assert.rejects(send(user, 'priorities', 'POST', item), /403/)
  const [pr] = await send(admin, 'priorities', 'POST', item)
  const priority = 'priorities?id=eq.' + pr.id
  await send(admin, priority, 'PATCH', { rank: 98 })
  const data = {
    request_number: 'TS-' + Date.now(),
    title: 'Двигатель',
    description: 'Стук',
    priority_id: pr.id,
    equipment_id: eq.id,
  }
  const [r] = await send(user, 'requests', 'POST', data)
  await assert.rejects(send(user, 'requests', 'POST', data), /23505/)
  await assert.rejects(send(user, 'requests?id=eq.' + r.id, 'PATCH', { request_number: 'BAD' }), /23514/)
  await assert.rejects(send(admin, priority, 'DELETE'), /23503/)
  assert.equal((await send(user, 'requests?id=eq.' + r.id, 'DELETE')).length, 1)
  await send(admin, priority, 'DELETE')
})
