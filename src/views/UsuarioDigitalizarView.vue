<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { api } from '@/api/client'

declare global {
  interface Window {
    jsQR?: (
      data: Uint8ClampedArray,
      width: number,
      height: number,
    ) => { data: string } | null
  }
}

const mode = ref<'menu' | 'manual' | 'camera' | 'code'>('menu')
const referencia = ref('')
const codigo = ref('')
const busy = ref(false)
const error = ref<string | null>(null)
const success = ref<string | null>(null)
const videoRef = ref<HTMLVideoElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
let stream: MediaStream | null = null
let raf = 0
let scanning = false

async function ensureJsQR() {
  if (window.jsQR) return
  await new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = '/web/js/jsQR.min.js'
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('No se pudo cargar el escáner QR'))
    document.head.appendChild(s)
  })
}

function extractRef(raw: string): string {
  const text = raw.trim()
  const m21 = text.match(/\b(\d{21})\b/)
  if (m21) return m21[1]
  try {
    const url = new URL(text)
    const q = url.searchParams.get('ref') || url.searchParams.get('referencia') || url.searchParams.get('code')
    if (q) return q.trim()
  } catch {
    /* not a URL */
  }
  return text
}

async function claimOrLink(refRaw: string) {
  const referenciaValue = extractRef(refRaw)
  if (!referenciaValue) {
    error.value = 'Introduce o escanea una referencia válida.'
    return
  }
  busy.value = true
  error.value = null
  success.value = null
  try {
    const { data: check } = await api.get<{
      success?: boolean
      message?: string
      participation?: { id?: number }
      pending?: { id?: number }
    }>('/wallet/participations/check', { params: { referencia: referenciaValue } })

    if (check.pending?.id) {
      await api.post('/wallet/digital-pending/claim', { pending_id: check.pending.id })
      success.value = 'Participación digital reclamada y añadida a tu cartera.'
    } else if (check.participation?.id) {
      await api.post('/wallet/participations/link', {
        participation_id: check.participation.id,
        referencia: referenciaValue,
      })
      success.value = 'Participación vinculada a tu cartera.'
    } else {
      await api.post('/wallet/participations/link', { referencia: referenciaValue })
      success.value = 'Participación vinculada a tu cartera.'
    }
    mode.value = 'menu'
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err.response?.data?.message || 'No se pudo vincular la participación.'
  } finally {
    busy.value = false
  }
}

async function submitManual() {
  await claimOrLink(referencia.value)
}

async function submitCode() {
  const code = codigo.value.trim()
  if (!code) {
    error.value = 'Introduce un código de vinculación.'
    return
  }
  busy.value = true
  error.value = null
  success.value = null
  try {
    const { data } = await api.post<{ message?: string }>('/wallet/digital-pending/claim', {
      code,
      link_code: code,
    })
    success.value = data.message || 'Participaciones vinculadas correctamente.'
    codigo.value = ''
    mode.value = 'menu'
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err.response?.data?.message || 'No se pudo vincular con ese código.'
  } finally {
    busy.value = false
  }
}

async function startCamera() {
  error.value = null
  success.value = null
  mode.value = 'camera'
  await nextTick()
  try {
    await ensureJsQR()
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    })
    if (!videoRef.value) return
    videoRef.value.srcObject = stream
    await videoRef.value.play()
    scanning = true
    const tick = () => {
      if (!scanning || !videoRef.value || !canvasRef.value || !window.jsQR) {
        raf = requestAnimationFrame(tick)
        return
      }
      const video = videoRef.value
      if (video.readyState >= 2) {
        const canvas = canvasRef.value
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
          const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
          const code = window.jsQR(image.data, image.width, image.height)
          if (code?.data) {
            stopCamera()
            void claimOrLink(code.data)
            return
          }
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
  } catch (e: unknown) {
    error.value =
      (e as Error)?.message ||
      'No se pudo abrir la cámara. Prueba en HTTPS/localhost o usa entrada manual.'
    mode.value = 'manual'
  }
}

function stopCamera() {
  scanning = false
  if (raf) cancelAnimationFrame(raf)
  raf = 0
  if (stream) {
    stream.getTracks().forEach((t) => t.stop())
    stream = null
  }
  if (videoRef.value) videoRef.value.srcObject = null
}

function openManual() {
  stopCamera()
  mode.value = 'manual'
  error.value = null
}

function openCode() {
  stopCamera()
  mode.value = 'code'
  error.value = null
}

function backMenu() {
  stopCamera()
  mode.value = 'menu'
  error.value = null
}

onMounted(() => {
  /* wait for user action */
})

onBeforeUnmount(() => stopCamera())
</script>

<template>
  <div class="app-tab-view app-sheet-view">
    <div class="cartera-sheet-head">
      <div class="cartera-title-line">
        <span aria-hidden="true" style="display: inline-flex">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM19 14h2v2h-2zM14 19h2v2h-2zM18 18h3v3h-3z"/></svg>
        </span>
        <h2>Digitalizar / Vincular</h2>
      </div>
      <p>Elige cómo quieres añadir tu participación</p>
    </div>

    <div v-if="success" class="app-alert" style="background: #ecfdf5; color: #065f46">{{ success }}</div>
    <div v-if="error" class="app-alert">{{ error }}</div>

    <div v-if="mode === 'menu'" class="digitalizar-menu">
      <button type="button" class="digitalizar-option digitalizar-option--brand" :disabled="busy" @click="startCamera">
        <span class="digitalizar-option-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><rect x="7" y="7" width="4" height="4"/><rect x="13" y="7" width="4" height="4"/><rect x="7" y="13" width="4" height="4"/><path d="M13 13h4v4h-4z"/></svg>
        </span>
        <span class="digitalizar-option-text">
          <strong>Escanear código</strong>
          <small>Lee el QR de tu participación física</small>
        </span>
      </button>

      <button type="button" class="digitalizar-option" :disabled="busy" @click="openManual">
        <span class="digitalizar-option-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="6" x2="15" y2="6"/><line x1="3" y1="12" x2="12" y2="12"/><line x1="3" y1="18" x2="9" y2="18"/><path d="M16.5 12.5 20 9l2 2-3.5 3.5L16 15l.5-2.5z"/></svg>
        </span>
        <span class="digitalizar-option-text">
          <strong>Añadir manualmente</strong>
          <small>Introduce solo el número de referencia</small>
        </span>
      </button>

      <button type="button" class="digitalizar-option" :disabled="busy" @click="openCode">
        <span class="digitalizar-option-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
        </span>
        <span class="digitalizar-option-text">
          <strong>Vincular con código</strong>
          <small>Usa el código de tu compra digital</small>
        </span>
      </button>
    </div>

    <div v-else-if="mode === 'manual'">
      <button type="button" class="digitalizar-back-link" @click="backMenu">‹ Volver a opciones</button>
      <form class="manual-ref-form" @submit.prevent="submitManual">
        <label class="manual-ref-label" for="manual-ref-input">Referencia</label>
        <div class="pill-input-wrap pill-input-wrap--soft">
          <span class="pill-icon pill-icon--hash" aria-hidden="true">#</span>
          <input
            id="manual-ref-input"
            v-model="referencia"
            type="text"
            placeholder="Ej: 0000000000000000000"
            autocomplete="off"
            required
          />
        </div>
        <button type="submit" class="pill-btn pill-btn--brand manual-search-btn" :disabled="busy">
          <span>{{ busy ? 'Procesando…' : 'Buscar y ver datos' }}</span>
        </button>
      </form>
    </div>

    <div v-else-if="mode === 'code'">
      <button type="button" class="digitalizar-back-link" @click="backMenu">‹ Volver a opciones</button>
      <form class="manual-ref-form" @submit.prevent="submitCode">
        <label class="manual-ref-label" for="claim-code-input">Código de vinculación</label>
        <div class="pill-input-wrap pill-input-wrap--soft">
          <span class="pill-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>
          </span>
          <input
            id="claim-code-input"
            v-model="codigo"
            type="text"
            placeholder="Ej: Ab3K9m"
            autocomplete="off"
            required
          />
        </div>
        <button type="submit" class="pill-btn pill-btn--brand manual-search-btn" :disabled="busy">
          <span>{{ busy ? 'Vinculando…' : 'Vincular participaciones' }}</span>
        </button>
      </form>
    </div>

    <div v-else class="mobile-scanner-card">
      <button type="button" class="digitalizar-back-link" @click="backMenu">‹ Volver a opciones</button>
      <div class="scanner-viewport-wrap">
        <video ref="videoRef" class="scanner-video" playsinline autoplay muted></video>
        <div class="scanner-frame" aria-hidden="true"></div>
      </div>
      <canvas ref="canvasRef" style="display: none"></canvas>
      <div class="scanner-controls">
        <button type="button" class="pill-btn pill-btn--white" :disabled="busy" @click="backMenu">Detener cámara</button>
      </div>
    </div>
  </div>
</template>
