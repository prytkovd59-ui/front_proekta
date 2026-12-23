// npm run dev запускает все три части. npm run api оставлен для отдельной проверки API.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'
import { startDB, stopDB } from './local-db.mjs'

const host = '127.0.0.1'
const previewMode = process.argv.includes('--preview')
const dev = process.argv.includes('--dev')
const windows = process.platform === 'win32'
const executable = windows ? resolve('.local/postgrest.exe') : 'postgrest'
let api
let startedDB = false

function checkPort(port) {
  return new Promise((ok, fail) => {
    const probe = createServer()
    probe.once('error', () =>
      fail(Error('Порт ' + port + ' занят. Закройте предыдущий запуск через Ctrl+C.')),
    )
    probe.listen(port, host, () => probe.close(ok))
  })
}

// Ждём загрузки схемы PostgreSQL, чтобы первый запрос входа дошёл до сервера.
async function waitForAPI() {
  const end = Date.now() + 30000
  while (Date.now() < end) {
    try {
      const response = await fetch('http://127.0.0.1:3100/', { signal: AbortSignal.timeout(1500) })
      const spec = await response.json()
      if (response.ok && spec.paths?.['/rpc/login'] && spec.paths?.['/requests']) return
    } catch {
      /* PostgREST ещё запускается */
    }
    await sleep(350)
  }
  throw Error('API не готов за 30 с. Проверьте сообщения PostgREST выше и .local/postgres.log.')
}

async function start() {
  if (!existsSync('.local/config.json') || (windows && !existsSync(executable))) {
    throw Error('Установка не завершена. Выполните npm.cmd run setup, затем npm.cmd run dev.')
  }
  const config = JSON.parse(readFileSync('.local/config.json', 'utf8'))
  if (dev || previewMode) await checkPort(5173)
  await checkPort(3100)
  if (config.port !== 55433 || !config.isolated)
    throw Error('Используйте новую папку проекта без старой .local')
  if (config.isolated) {
    if (!existsSync('.local/data/PG_VERSION'))
      throw Error('Не найдены данные .local/data. Проверьте, что открыли исходную папку проекта.')
    console.log('Запуск PostgreSQL на порту ' + config.port)
    startedDB = startDB()
  }
  console.log('Запуск PostgREST на порту 3100…')
  api = spawn(executable, [], {
    stdio: 'inherit',
    env: {
      ...process.env,
      PGRST_DB_URI:
        'postgres://authenticator:' + config.password + '@127.0.0.1:' + config.port + '/service_course',
      PGRST_DB_SCHEMAS: 'public',
      PGRST_DB_PRE_REQUEST: 'auth.check_session',
      PGRST_DB_ANON_ROLE: 'anon',
      PGRST_JWT_SECRET: config.key,
      PGRST_SERVER_HOST: host,
      PGRST_SERVER_PORT: '3100',
      PGRST_OPENAPI_MODE: 'ignore-privileges',
      PGRST_OPENAPI_SERVER_PROXY_URI: 'http://127.0.0.1:5173/api',
    },
  })
  api.on('error', (e) => {
    console.error('Не удалось запустить PostgREST:', e.message)
    process.exit(1)
  })
  api.on('exit', (code, signal) => {
    console.error('PostgREST остановился. Код:', code ?? signal)
    if (code >>> 0 === 0xc0000135)
      console.error('Проверьте libpq.dll в папке bin PostgreSQL 18 и переменную Path.')
    process.exit(1)
  })
  await waitForAPI()
  console.log('API готов: http://127.0.0.1:3100/')
  if (previewMode) {
    const { preview } = await import('vite')
    const app = await preview()
    app.printUrls()
  } else if (dev) {
    const { createServer } = await import('vite')
    const vite = await createServer()
    await vite.listen()
    vite.printUrls()
  }
}

process.on('exit', () => {
  api?.kill()
  if (startedDB) stopDB()
})
for (const event of ['SIGINT', 'SIGTERM']) process.on(event, () => process.exit(0))
start().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
