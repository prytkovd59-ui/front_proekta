export const key = 'course-token'
// Токен хранится до закрытия вкладки. PostgREST возвращает изменённые строки по заголовку Prefer.
export async function api(path, method = 'GET', body) {
  const token = sessionStorage.getItem(key)
  const headers = { 'Content-Type': 'application/json', Prefer: 'return=representation' }
  if (token) headers.Authorization = 'Bearer ' + token
  let response
  try {
    response = await fetch('/api/' + path, { method, headers, body: JSON.stringify(body) })
  } catch {
    throw Error('Сервер недоступен. Проверьте окно запуска.')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    if (!data && response.status >= 500)
      throw Error('Нет связи с API. Проверьте терминал npm.cmd run dev и порт 3100.')
    if (response.status === 401 && token) window.dispatchEvent(new Event('expired'))
    const errors = {
      23505: path.startsWith('requests')
        ? '23505 · UNIQUE. Такой номер заявки уже существует. Измените номер.'
        : path.startsWith('equipment')
          ? '23505 · UNIQUE. Название или инвентарный номер уже заняты.'
          : '23505 · UNIQUE. Повторяется название или уровень приоритета.',
      23503: '23503 · Запись связана с другими данными. Проверьте ссылки в заявках.',
      23514: data?.message?.includes('number_format')
        ? '23514 · CHECK. Введите TS- и от 3 до 16 цифр, например TS-123.'
        : '23514 · CHECK. Проверьте длину полей, формат логина и допустимые значения.',
      22001: 'Одно из полей слишком длинное',
      PGRST301: 'Срок сессии истёк. Войдите снова.',
    }
    throw Error(errors[data?.code] || data?.message || 'Ошибка сервера ' + response.status)
  }
  return data
}

export async function audioData(id) {
  const [row] = await api('requests?id=eq.' + id + '&select=audio,audio_type')
  if (!row?.audio) throw Error('Запись недоступна')
  const hex = row.audio.slice(2)
  const buffer = new Uint8Array(hex.length / 2)
  for (let i = 0; i < buffer.length; i++) buffer[i] = parseInt(hex.slice(2 * i, 2 * i + 2), 16)
  return new Blob([buffer], { type: row.audio_type })
}
// Каждый байт превращаем в две цифры hex. Префикс служит признаком шестнадцатеричного формата bytea.
export async function encodeAudio(blob) {
  if (!blob) return { audio: null, audio_type: null }
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const hex = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'))
  return {
    audio: '\\x' + Array.from(bytes, (b) => hex[b]).join(''),
    audio_type: blob.type.split(';')[0],
  }
}
