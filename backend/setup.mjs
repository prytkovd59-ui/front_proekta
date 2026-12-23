import { randomBytes, createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { startDB, localPassword, stopDB, run } from './local-db.mjs'
import { join } from 'node:path'

const win = process.platform === 'win32'
const secret = () => randomBytes(32).toString('hex')
const file = '.local/config.json'
mkdirSync('.local', { recursive: true })
// Берём Swagger UI из установленных пакетов, а не с внешнего сайта.
for (const name of ['swagger-ui-bundle.js', 'swagger-ui.css', 'NOTICE', 'LICENSE']) {
  copyFileSync('node_modules/swagger-ui-dist/' + name, 'public/swagger/' + name)
}
if (win && !existsSync('.local/postgrest.exe')) {
  const zip = '.local/postgrest.zip'
  if (!existsSync(zip)) {
    console.log('Загрузка PostgREST 13.0.7 из официального репозитория ...')
    const response = await fetch(
      'https://github.com/PostgREST/postgrest/releases/download/v13.0.7/postgrest-v13.0.7-windows-x86-64.zip',
    )
    if (!response.ok) throw Error('Не удалось скачать PostgREST. См. инструкцию.')
    writeFileSync(zip, Buffer.from(await response.arrayBuffer()))
  }
  const data = readFileSync(zip)
  if (
    createHash('sha256').update(data).digest('hex') !==
    '4c3fe26ba42da1c3d53246dac660eb054cf8be209fc728272f7be12e7cd693ae'
  )
    throw Error('Архив PostgREST повреждён')
  run('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    'Expand-Archive -LiteralPath .local/postgrest.zip -DestinationPath .local -Force',
  ])
}
if (existsSync(file)) {
  console.log('Установка ранее выполнена.')
} else {
  const pg = join(process.env.ProgramFiles || 'C:/Program Files', 'PostgreSQL', '18', 'bin', 'psql.exe')
  const config = { password: secret(), key: secret(), port: 55433, isolated: true }
  writeFileSync(file + '.tmp', JSON.stringify(config), { mode: 0o600 })
  startDB()
  try {
    run(
      win && existsSync(pg) ? pg : 'psql',
      [
        '-X',
        '-h',
        '127.0.0.1',
        '-p',
        String(config.port),
        '-U',
        'postgres',
        '-d',
        'postgres',
        '-f',
        'database/install.sql',
      ],
      {
        TS_SECRET: config.key,
        TS_PASSWORD: config.password,
        PGCLIENTENCODING: 'UTF8',
        PGPASSWORD: localPassword(),
      },
    )
    renameSync(file + '.tmp', file)
    console.log('База создана. Запустите npm.cmd run dev.')
  } finally {
    stopDB()
  }
}
