<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '@/api/client'
import { mediaUrl, money } from '@/lib/format'

declare global {
  interface Window {
    jsQR?: (
      data: Uint8ClampedArray,
      width: number,
      height: number,
    ) => { data: string } | null
  }
}

interface CheckParticipation {
  id?: number
  entidad?: string
  sorteo?: string
  fechaSorteo?: string
  importeJugado?: number
  donativo?: number
  importeTotal?: number
  numeroParticipacion?: string
  numeroReferencia?: string
  numeroReservado?: string
  draw_status?: string
  draw_status_label?: string
  premio?: number
  has_won?: boolean
  cobrable?: boolean
  payment_blocked?: boolean
  block_reason?: string | null
  user_message?: string | null
  prize_payment_mode?: string | null
  presencial_contact?: { formatted?: string | null } | null
  preview_image_url?: string | null
  image?: string | null
  snapshot_path?: string | null
}

interface CheckResponse {
  success?: boolean
  status?: string
  message?: string
  participation?: CheckParticipation
  pending?: { id?: number }
  wallet_options?: {
    can_digitalize?: boolean
    can_manage?: boolean
  }
}

const router = useRouter()
const hidePhoneHeader = inject<Ref<boolean> | null>('partilotHidePhoneHeader', null)
const mode = ref<'menu' | 'manual' | 'camera' | 'code' | 'result'>('menu')
const confirmManage = ref(false)
const referencia = ref('')
const codigo = ref('')
const busy = ref(false)
const error = ref<string | null>(null)
const success = ref<string | null>(null)
const result = ref<CheckResponse | null>(null)
const videoRef = ref<HTMLVideoElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
let stream: MediaStream | null = null
let raf = 0
let scanning = false

const participation = computed(() => result.value?.participation ?? null)
const canDigitalize = computed(
  () => result.value?.status === 'can_link' && !!result.value?.wallet_options?.can_digitalize,
)
const prizeAmount = computed(() => Number(participation.value?.premio ?? 0))
const showPrize = computed(
  () => participation.value?.draw_status === 'completed' && !!participation.value?.has_won && prizeAmount.value > 0,
)
const presencialMessage = computed(() => {
  const p = participation.value
  if (!p || !showPrize.value) return ''
  if (p.prize_payment_mode === 'online' && p.block_reason !== 'high_decimo_prize') {
    return ''
  }
  if (p.block_reason === 'mode_presencial' || p.block_reason === 'high_decimo_prize' || p.prize_payment_mode === 'presencial' || p.presencial_contact?.formatted) {
    return p.presencial_contact?.formatted || p.user_message || ''
  }
  return ''
})
const showPresencial = computed(() => presencialMessage.value !== '' || participation.value?.block_reason === 'mode_presencial')
const canManage = computed(() => {
  if (showPresencial.value) return false
  const hasPrize = prizeAmount.value > 0 || !!participation.value?.has_won
  const status = result.value?.status
  return !!result.value?.wallet_options?.can_manage && hasPrize && (status === 'can_link' || status === 'already_mine')
})
const drawCompleted = computed(() => participation.value?.draw_status === 'completed')
const resultTitle = computed(() => {
  if (drawCompleted.value) return 'Comprobación'
  return canDigitalize.value ? 'Digitalizar Participación' : 'Comprobación'
})
const resultSubtitle = computed(() =>
  drawCompleted.value ? 'Comprueba tus participaciones y tus décimos' : 'Gestiona tus participaciones',
)
const showStatusBadge = computed(() => {
  const p = participation.value
  return !!p?.draw_status_label && !(p.draw_status === 'completed' && p.has_won)
})
const ticketImageFailed = ref(false)
const ticketImage = computed(() => {
  if (ticketImageFailed.value) return ''
  return mediaUrl(participation.value?.preview_image_url || participation.value?.image || participation.value?.snapshot_path)
})

function formatEuro(value: number | string | null | undefined): string {
  return money(value).replace(' €', '€')
}

watch(
  () => mode.value === 'result',
  (hide) => {
    if (hidePhoneHeader) hidePhoneHeader.value = hide
  },
  { immediate: true },
)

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
  result.value = null
  try {
    const { data: check } = await api.get<CheckResponse>('/wallet/participations/check', {
      params: { referencia: referenciaValue },
    })

    if (check.pending?.id) {
      await api.post('/wallet/digital-pending/claim', { pending_id: check.pending.id })
      success.value = 'Participación digital reclamada y añadida a tu cartera.'
      mode.value = 'menu'
      return
    }

    referencia.value = referenciaValue
    ticketImageFailed.value = false
    result.value = check
    mode.value = 'result'
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err.response?.data?.message || 'No se pudo comprobar la participación.'
  } finally {
    busy.value = false
  }
}

async function digitalizar() {
  const referenciaValue = participation.value?.numeroReferencia || referencia.value
  if (!referenciaValue || !canDigitalize.value) return
  busy.value = true
  error.value = null
  try {
    await api.post('/wallet/participations/link', { referencia: referenciaValue })
    success.value = 'Participación vinculada a tu cartera.'
    result.value = null
    mode.value = 'menu'
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err.response?.data?.message || 'No se pudo vincular la participación.'
  } finally {
    busy.value = false
  }
}

async function gestionarPremio() {
  if (!canManage.value) return
  if (result.value?.status === 'already_mine') {
    await router.push({ name: 'usuario-cobrar' })
    return
  }
  confirmManage.value = true
}

async function confirmarGestionPremio() {
  const referenciaValue = participation.value?.numeroReferencia || referencia.value
  if (!referenciaValue) return
  confirmManage.value = false
  busy.value = true
  error.value = null
  try {
    await api.post('/wallet/participations/link', { referencia: referenciaValue, for_manage: true })
    await router.push({ name: 'usuario-cobrar' })
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err.response?.data?.message || 'No se pudo añadir la participación a tu cartera.'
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
  result.value = null
}

function openCode() {
  stopCamera()
  mode.value = 'code'
  error.value = null
}

function backMenu() {
  stopCamera()
  confirmManage.value = false
  mode.value = 'menu'
  error.value = null
  result.value = null
}

onMounted(() => {
  /* wait for user action */
})

onBeforeUnmount(() => {
  stopCamera()
  if (hidePhoneHeader) hidePhoneHeader.value = false
})
</script>

<template>
  <div class="app-tab-view app-sheet-view">
    <div v-if="mode !== 'result'" class="cartera-sheet-head">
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
          <span>{{ busy ? 'Buscando…' : 'Buscar y ver datos' }}</span>
        </button>
      </form>
    </div>

    <div v-else-if="mode === 'result' && participation" class="digitalizar-result comprobacion-result">
      <div class="comprobacion-header-row">
        <div class="comprobacion-header-left">
          <span class="comprobacion-header-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM19 14h2v2h-2zM14 19h2v2h-2zM18 18h3v3h-3z"/></svg>
          </span>
          <div>
            <h2 class="comprobacion-title">{{ resultTitle }}</h2>
            <p class="comprobacion-subtitle">{{ resultSubtitle }}</p>
          </div>
        </div>
        <button type="button" class="comprobacion-close-btn" aria-label="Cerrar" @click="backMenu">×</button>
      </div>

      <div class="entidad-title">{{ participation.entidad || '—' }}</div>

      <div
        v-if="showStatusBadge"
        class="estado-sorteo-badge"
        :class="drawCompleted ? 'sorteado' : 'pendiente'"
      >
        {{ participation.draw_status_label }}
        <span v-if="drawCompleted && !participation.has_won"> · Sin premio</span>
      </div>

      <div v-if="ticketImage" class="ticket-image-wrap">
        <img :src="ticketImage" alt="Participación" class="ticket-image" @error="ticketImageFailed = true" />
      </div>
      <div class="ticket-number">{{ participation.numeroReservado || '—' }}</div>

      <div class="figma-detalle-box">
        <div class="detalle-rows-col">
          <div class="detalle-row-inline">
            <span class="detalle-label">Fecha Sorteo:</span>
            <strong class="detalle-value">{{ participation.fechaSorteo || '—' }}</strong>
          </div>
          <div class="detalle-row-inline">
            <span class="detalle-label">Importe Jugado:</span>
            <strong class="detalle-value">{{ formatEuro(participation.importeJugado) }}</strong>
          </div>
          <div class="detalle-row-inline">
            <span class="detalle-label">Donativo:</span>
            <strong class="detalle-value">{{ formatEuro(participation.donativo) }}</strong>
          </div>
          <div class="detalle-row-inline">
            <span class="detalle-label">Importe total:</span>
            <strong class="detalle-value">{{ formatEuro(participation.importeTotal) }}</strong>
          </div>
        </div>
        <div v-if="showPrize" class="premio-pill-green">
          <span class="premio-pill-label">Premio</span>
          <span class="premio-pill-amount">{{ formatEuro(prizeAmount) }}</span>
        </div>
      </div>

      <p class="ticket-ref-line">
        Nº: {{ participation.numeroParticipacion || '—' }} - Nº Referencia: {{ participation.numeroReferencia || referencia || '0000000000000000000' }}
      </p>

      <p v-if="result?.status === 'already_mine'" class="mensaje-ya-posees">Ya la posees en tu cartera.</p>
      <p v-else-if="result?.message && result.status !== 'can_link' && !showPresencial" class="mensaje-consulta">{{ result.message }}</p>

      <div v-if="showPresencial" class="digitalizar-presencial">
        <strong>Cobro presencial</strong>
        <p>Esta participación se cobra en la entidad. Presenta el papel. No se puede cobrar online.</p>
        <p v-if="presencialMessage" class="digitalizar-presencial-data">{{ presencialMessage }}</p>
      </div>

      <button
        v-if="canDigitalize"
        type="button"
        class="comprobacion-btn comprobacion-btn--brand"
        :disabled="busy"
        @click="digitalizar"
      >
        {{ busy ? 'Digitalizando…' : 'Digitalizar' }}
      </button>
      <button
        v-if="canManage"
        type="button"
        class="comprobacion-btn comprobacion-btn--brand"
        :disabled="busy"
        @click="gestionarPremio"
      >
        Gestionar Premio
      </button>
      <button
        v-if="!canManage"
        type="button"
        class="comprobacion-btn comprobacion-btn--outline"
        :disabled="busy"
        @click="backMenu"
      >
        {{ drawCompleted ? 'Escanear otra' : 'Digitalizar otra' }}
      </button>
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

    <div v-if="confirmManage" class="partilot-confirm-overlay" @click="confirmManage = false">
      <div class="partilot-confirm-card" @click.stop>
        <h3>Gestionar participación</h3>
        <p>Se añadirá a tu cartera para que puedas cobrar, donar o generar un código de recarga. ¿Continuar?</p>
        <div class="partilot-confirm-actions">
          <button type="button" class="partilot-btn-cancel" @click="confirmManage = false">Cancelar</button>
          <button type="button" class="partilot-btn-confirm" :disabled="busy" @click="confirmarGestionPremio">Continuar</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.digitalizar-result {
  display: flex;
  flex-direction: column;
  padding-bottom: 2.25rem;
}
.comprobacion-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
}
.comprobacion-header-left {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  text-align: left;
}
.comprobacion-header-icon {
  color: #111827;
  margin-top: 2px;
  flex-shrink: 0;
}
.comprobacion-title {
  margin: 0 0 2px;
  font-size: 1.35rem;
  font-weight: 800;
  color: #111827;
  line-height: 1.15;
}
.comprobacion-subtitle {
  margin: 0;
  font-size: 0.9rem;
  color: #6b7280;
}
.comprobacion-close-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  background: #111827;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
}
.entidad-title {
  text-align: center;
  font-size: 1.2rem;
  font-weight: 800;
  color: #111827;
  margin: 4px 0 12px;
}
.estado-sorteo-badge {
  display: inline-block;
  align-self: center;
  padding: 6px 12px;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 600;
  margin: 0 0 16px;
}
.estado-sorteo-badge.pendiente {
  background: #fff3cd;
  color: #856404;
}
.estado-sorteo-badge.sorteado {
  background: #d4edda;
  color: #155724;
}
.ticket-image-wrap {
  width: 100%;
  margin: 0 auto 16px;
  border-radius: 12px;
  overflow: hidden;
  background: #e9ecef;
}
.ticket-image {
  width: 100%;
  height: auto;
  display: block;
}
.ticket-number {
  font-size: 1.75rem;
  font-weight: 800;
  color: #111827;
  text-align: center;
  margin-bottom: 16px;
}
.figma-detalle-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  background: #f3f4f6;
  border-radius: 16px;
  padding: 14px 16px;
  text-align: left;
}
.detalle-rows-col {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
  min-width: 0;
}
.detalle-row-inline {
  display: flex;
  align-items: baseline;
  gap: 4px;
  font-size: 13.5px;
  color: #374151;
  line-height: 1.35;
  white-space: nowrap;
}
.detalle-label {
  flex-shrink: 0;
}
.detalle-value {
  color: #111827;
  font-weight: 700;
}
.premio-pill-green {
  background: #16a34a;
  color: #ffffff;
  border-radius: 16px;
  padding: 10px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  min-width: 96px;
}
.premio-pill-label {
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 2px;
}
.premio-pill-amount {
  font-size: 20px;
  font-weight: 800;
  line-height: 1.1;
}
.ticket-ref-line {
  margin: 10px 0 14px;
  text-align: center;
  font-size: 11.5px;
  font-style: italic;
  color: #6b7280;
  word-break: break-all;
}
.mensaje-ya-posees {
  color: #f49200;
  font-weight: 500;
  text-align: center;
  margin: 0 0 16px;
}
.mensaje-consulta {
  margin: 0 0 16px;
  text-align: center;
  color: #495057;
  font-size: 0.9rem;
}
.digitalizar-presencial {
  background: #fff7ed;
  border: 1px solid #fed7aa;
  border-radius: 12px;
  padding: 14px 16px;
  margin: 0 0 16px;
}
.digitalizar-presencial strong {
  display: block;
  margin-bottom: 6px;
  color: #212529;
}
.digitalizar-presencial p {
  margin: 0 0 6px;
  font-size: 14px;
  color: #495057;
}
.digitalizar-presencial-data {
  margin: 8px 0 0;
  white-space: pre-line;
  font-weight: 600;
  color: #212529;
}
.comprobacion-btn {
  width: 100%;
  border: none;
  border-radius: 12px;
  font: inherit;
  cursor: pointer;
  margin-bottom: 10px;
}
.comprobacion-btn--brand {
  height: 56px;
  background: #f49200;
  color: #212529;
  font-weight: 600;
  font-size: 18px;
}
.comprobacion-btn--outline {
  height: 48px;
  background: transparent;
  color: #212529;
  border: 1px solid #e9ecef;
  font-weight: 500;
}
.comprobacion-btn:disabled {
  opacity: 0.65;
  cursor: wait;
}
.partilot-confirm-overlay {
  position: fixed;
  inset: 0;
  background: rgba(17, 24, 39, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 40;
  padding: 20px;
}
.partilot-confirm-card {
  width: min(100%, 320px);
  background: #ffffff;
  border-radius: 18px;
  padding: 20px 18px 16px;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.18);
}
.partilot-confirm-card h3 {
  margin: 0 0 8px;
  font-size: 1.05rem;
}
.partilot-confirm-card p {
  margin: 0 0 16px;
  color: #4b5563;
  font-size: 0.92rem;
}
.partilot-confirm-actions {
  display: flex;
  gap: 8px;
}
.partilot-btn-cancel,
.partilot-btn-confirm {
  flex: 1;
  height: 42px;
  border-radius: 12px;
  border: none;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.partilot-btn-cancel {
  background: #f3f4f6;
  color: #111827;
}
.partilot-btn-confirm {
  background: #f49200;
  color: #212529;
}
</style>
