import React, { useEffect, useRef, useState } from 'react'

import { audioData } from '../../utils/api/api'

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
export function Player({ id, blob }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true,
      src
    setUrl('')
    setError('')
    Promise.resolve(blob || audioData(id))
      .then((file) => {
        if (active) {
          src = URL.createObjectURL(file)
          setUrl(src)
        }
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
      if (src) URL.revokeObjectURL(src)
    }
  }, [id, blob])
  if (error) return <div className="error">{error}</div>
  return url ? (
    <audio controls src={url} onError={() => setError('Браузер не смог открыть запись')} />
  ) : (
    <p>Загрузка записи…</p>
  )
}

export function Voice({ value, originalId, onChange, onText, onBusy }) {
  const [mode, setMode] = useState('idle')
  const [seconds, setSeconds] = useState(0)
  const [hint, setHint] = useState('')
  const [recognize, setRecognize] = useState(false)
  const active = useRef(true)
  const rec = useRef(null)
  const speech = useRef(null)
  const timer = useRef(null)
  // Остановка MediaRecorder сама по себе не освобождает микрофон. Закрываем дорожки потока.
  function release() {
    clearInterval(timer.current)
    rec.current?.stream.getTracks().forEach((t) => t.stop())
    try {
      speech.current?.stop()
    } catch {}
    speech.current = null
  }
  useEffect(
    () => () => {
      active.current = false
      release()
    },
    [],
  )
  function stop() {
    if (rec.current?.state === 'recording') {
      setMode('saving')
      rec.current.stop()
      release()
    }
  }
  async function start() {
    setHint('')
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setHint('Для микрофона откройте приложение через localhost в современном браузере.')
      return
    }
    setMode('waiting')
    onBusy(true)
    let stream
    try {
      const type = ['audio/webm', 'audio/ogg', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t))
      if (!type) throw Error()
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!active.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const recorder = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 64000 })
      rec.current = recorder
      const parts = []
      recorder.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data)
      }
      // Последний фрагмент поступает до onstop. Только теперь можно собрать запись целиком.
      recorder.onstop = () => {
        release()
        if (!active.current) return
        const file = new Blob(parts, { type })
        if (file.size > 0 && file.size <= 3145728) onChange(file)
        else setHint('Запись пустая или больше 3 МБ. Запишите ещё раз.')
        setMode('idle')
        onBusy(false)
      }
      recorder.start()
      setMode('recording')
      setSeconds(0)
      let count = 0
      timer.current = setInterval(() => {
        setSeconds(++count)
        if (count >= 60) stop()
      }, 1000)
      // Преобразование речи в текст включается отдельно и не требуется для сохранения аудио.
      if (recognize && Recognition) {
        try {
          const service = new Recognition()
          speech.current = service
          service.lang = 'ru-RU'
          service.continuous = true
          service.onresult = (e) => {
            for (let i = e.resultIndex; i < e.results.length; i++) {
              if (e.results[i].isFinal && active.current) onText(e.results[i][0].transcript)
            }
          }
          service.onerror = () =>
            setHint('Речь не распознана. Можно сохранить звук и дописать текст вручную.')
          service.start()
        } catch {
          setHint('Распознавание недоступно. Запись продолжается.')
        }
      }
    } catch {
      stream?.getTracks().forEach((t) => t.stop())
      if (active.current) {
        setHint('Не удалось записать звук. Проверьте микрофон и разрешение браузера.')
        setMode('idle')
        onBusy(false)
      }
    }
  }
  const saved = value === undefined && originalId
  return (
    <section className="voice stack">
      <div className="row between">
        <b>Голосовая заявка</b>
        <span>до 60 секунд</span>
      </div>
      {value || saved ? (
        <div className="row">
          <Player id={saved} blob={value} />
          <button
            type="button"
            className="link danger"
            aria-label="Удалить запись"
            onClick={() => onChange(null)}
          >
            Удалить
          </button>
        </div>
      ) : (
        <>
          {Recognition && (
            <label className="check">
              <input
                type="checkbox"
                checked={recognize}
                disabled={mode !== 'idle'}
                onChange={(e) => setRecognize(e.target.checked)}
              />
              Распознать речь в описание (звук может передаваться сервису браузера)
            </label>
          )}
          {mode === 'recording' ? (
            <button type="button" className="danger" onClick={stop}>
              Остановить · {seconds} с
            </button>
          ) : (
            <button type="button" onClick={start} disabled={mode !== 'idle'}>
              {mode === 'idle' ? 'Записать сообщение' : 'Подождите…'}
            </button>
          )}
        </>
      )}
      {hint && <p>{hint}</p>}
    </section>
  )
}
