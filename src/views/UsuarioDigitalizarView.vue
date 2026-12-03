<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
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

const mode = ref<'menu' | 'manual' | 'camera'>('menu')
const referencia = ref('')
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
    s.src = '/vendor/jsQR.min.js'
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
      // fallback: try link by referencia alone if API accepts it
      await api.post('/wallet/participations/link', { referencia: referenciaValue })
      success.value = check.message || 'Participación añadida a tu cartera.'
    }
    mode.value = 'menu'
    stopCamera()
  } catch (e: unknown) {
    const msg =
      (e as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      'No se pudo digitalizar esa participación.'
    error.value = msg
  } finally {
    busy.value = false
  }
}

async function submitManual() {
  await claimOrLink(referencia.value)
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
    const video = videoRef.value
    if (!video) return
    video.srcObject = stream
    await video.play()
    scanning = true
    const tick = () => {
      if (!scanning) return
      const v = videoRef.value
      const c = canvasRef.value
      if (v && c && v.readyState >= 2 && window.jsQR) {
        c.width = v.videoWidth
        c.height = v.videoHeight
        const ctx = c.getContext('2d')
        if (ctx) {
          ctx.drawImage(v, 0, 0, c.width, c.height)
          const img = ctx.getImageData(0, 0, c.width, c.height)
          const code = window.jsQR(img.data, img.width, img.height)
          if (code?.data) {
            scanning = false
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
  <section class="page stack digi">
    <div class="section-header">
      <h1 class="section-title">Digitalizar</h1>
      <p class="section-subtitle">Escanea el QR o introduce el nº de seguridad / referencia.</p>
    </div>

    <p v-if="success" class="ok">{{ success }}</p>
    <p v-if="error" class="error">{{ error }}</p>

    <div v-if="mode === 'menu'" class="stack actions">
      <button class="btn" type="button" :disabled="busy" @click="startCamera">Escanear QR con la cámara</button>
      <button class="btn btn-ghost" type="button" :disabled="busy" @click="openManual">Introducir referencia manual</button>
      <RouterLink class="btn btn-ghost" :to="{ name: 'usuario' }">Volver a cartera</RouterLink>
    </div>

    <div v-else-if="mode === 'manual'" class="card stack">
      <label class="field">
        <span>Referencia o nº de seguridad</span>
        <input v-model="referencia" type="text" inputmode="numeric" placeholder="21 dígitos o referencia" autocomplete="off" />
      </label>
      <div class="row">
        <button class="btn btn-ghost" type="button" :disabled="busy" @click="backMenu">Atrás</button>
        <button class="btn" type="button" :disabled="busy || !referencia.trim()" @click="submitManual">
          {{ busy ? 'Procesando…' : 'Añadir a cartera' }}
        </button>
      </div>
    </div>

    <div v-else class="card stack camera-wrap">
      <video ref="videoRef" class="camera" playsinline muted autoplay></video>
      <canvas ref="canvasRef" class="hidden-canvas"></canvas>
      <p class="muted center">Apunta al QR de la participación…</p>
      <button class="btn btn-ghost" type="button" :disabled="busy" @click="backMenu">Cancelar</button>
    </div>
  </section>
</template>

<style scoped>
.digi {
  gap: 0.85rem;
}
.actions .btn {
  width: 100%;
}
.row {
  display: flex;
  gap: 0.5rem;
  justify-content: flex-end;
}
.ok {
  margin: 0;
  padding: 0.75rem 0.9rem;
  border-radius: 0.85rem;
  background: #ecfdf5;
  color: #065f46;
  font-weight: 600;
}
.camera-wrap {
  overflow: hidden;
}
.camera {
  width: 100%;
  border-radius: 0.9rem;
  background: #111;
  aspect-ratio: 3 / 4;
  object-fit: cover;
}
.hidden-canvas {
  display: none;
}
.center {
  text-align: center;
}
</style>
