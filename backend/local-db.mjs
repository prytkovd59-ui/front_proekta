// Для изолированного режима используем бинарные файлы установленного PostgreSQL.
// Все данные и пароли этого экземпляра остаются в папке .local.
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const pgBin = join(process.env.ProgramFiles || 'C:/Program Files', 'PostgreSQL', '18', 'bin')
if (process.platform === 'win32' && existsSync(pgBin)) {
  process.env.PATH = pgBin + ';' + process.env.PATH
}
const folder = '.local/data'
const pw = '.local/cluster-password'
export function run(bin, args, extra = {}) {
  const cmd = spawnSync(bin, args, { stdio: 'inherit', env: { ...process.env, ...extra } })
  if (cmd.error) throw cmd.error
  if (cmd.status !== 0) throw Error('Ошибка запуска ' + bin + '. См. сообщение выше.')
}
export function localPassword() {
  if (!existsSync(pw)) writeFileSync(pw, randomBytes(24).toString('hex'), { mode: 0o600, flag: 'wx' })
  return readFileSync(pw, 'utf8').trim()
}
export function startDB() {
  localPassword()
  if (!existsSync(folder + '/PG_VERSION')) {
    run('initdb', [
      '-D',
      folder,
      '-U',
      'postgres',
      '-E',
      'UTF8',
      '--locale=C',
      '--auth=scram-sha-256',
      '--pwfile=' + pw,
    ])
  }
  if (spawnSync('pg_ctl', ['-D', folder, 'status'], { stdio: 'ignore' }).status !== 0) {
    run('pg_ctl', [
      '-D',
      folder,
      '-l',
      '.local/postgres.log',
      '-o',
      process.platform === 'win32'
        ? '-h 127.0.0.1 -p 55433'
        : "-h 127.0.0.1 -p 55433 -c unix_socket_directories=''",
      '-w',
      'start',
    ])
    return true
  }
  return false
}
export function stopDB() {
  if (
    existsSync(folder + '/PG_VERSION') &&
    spawnSync('pg_ctl', ['-D', folder, 'status'], { stdio: 'ignore' }).status === 0
  )
    run('pg_ctl', ['-D', folder, 'stop', '-m', 'fast', '-w'])
}
