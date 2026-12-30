<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '@/api/client'
import { isoDate, mediaUrl, money } from '@/lib/format'
import type { WalletListResponse, WalletParticipation } from '@/types'

const loading = ref(false)
const error = ref<string | null>(null)
const items = ref<WalletParticipation[]>([])
const expandedId = ref<number | null>(null)
const feedback = ref<string | null>(null)

const dateTo = new Date()
const dateFrom = new Date()
dateFrom.setMonth(dateFrom.getMonth() - 3)

const filters = reactive({
  date_from: isoDate(dateFrom),
  date_to: isoDate(dateTo),
  include_expired: false,
  page: 1,
  per_page: 20,
})
const lastPage = ref(1)
const total = ref(0)

const modal = ref<'none' | 'digitalizar' | 'codigo' | 'regalo'>('none')
const busy = ref(false)
const modalError = ref<string | null>(null)
const referencia = ref('')
const codigo = ref('')
const giftEmail = ref('')
const giftMessage = ref('')
const giftTarget = ref<WalletParticipation | null>(null)

const cartera = computed(() => items.value.filter((p) => !p.is_storage))
const almacen = computed(() => items.value.filter((p) => p.is_storage))
const hayCobrables = computed(() =>
  cartera.value.some((p) => p.cobrable && (p.premio ?? 0) > 0 && p.estado !== 'cobrada'),
)

function estadoLabel(estado?: string) {
  const map: Record<string, string> = {
    cobrada: 'Pagada',
    donada: 'Donada',
    caducada: 'Caducada',
    regalada: 'Regalada',
    pendiente_regalo: 'Regalo pendiente',
  }
  return estado ? map[estado] || '' : ''
}

function atenuada(p: WalletParticipation) {
  return p.estado === 'regalada' || p.estado === 'pendiente_regalo'
}

function numerosDe(p: WalletParticipation): string[] {
  const raw = String(p.numeroReservado || p.numero || p.id || '').trim()
  if (!raw) return []
  return raw
    .split(/[\s,;|/·–—-]+/)
    .map((n) => n.trim())
    .filter((n) => /^\d{1,6}$/.test(n))
}

function muestraCobroPresencial(p: WalletParticipation) {
  if (!p.presencial_contact?.formatted || !((p.premio ?? 0) > 0)) return false
  if (p.prize_payment_mode === 'online' && p.block_reason !== 'high_decimo_prize') return false
  return true
}

function puedeRegalar(p: WalletParticipation) {
  if (p.is_storage) return false
  if (p.can_gift === false) return false
  const e = p.estado || 'activa'
  if (['cobrada', 'donada', 'caducada', 'regalada', 'pendiente_regalo'].includes(e)) return false
  if (p.received_from_email || p.gift_status === 'accepted') return false
  return true
}

function closeModal() {
  modal.value = 'none'
  modalError.value = null
  busy.value = false
  referencia.value = ''
  codigo.value = ''
  giftEmail.value = ''
  giftMessage.value = ''
  giftTarget.value = null
}

async function load() {
  loading.value = true
  error.value = null
  try {
    const { data } = await api.get<WalletListResponse>('/wallet/participations', {
      params: {
        page: filters.page,
        per_page: filters.per_page,
        date_from: filters.date_from,
        date_to: filters.date_to,
        paginate: 1,
        ...(filters.include_expired ? { include_expired: 1 } : {}),
      },
    })
    items.value = data.participations || []
    lastPage.value = data.meta?.last_page || 1
    total.value = data.meta?.total || items.value.length
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err.response?.data?.message || 'No se pudo cargar la cartera'
    items.value = []
  } finally {
    loading.value = false
  }
}

function applyFilters() {
  filters.page = 1
  void load()
}

function toggle(id: number) {
  expandedId.value = expandedId.value === id ? null : id
}

async function digitalizar() {
  const ref = referencia.value.trim()
  if (!ref) return
  busy.value = true
  modalError.value = null
  try {
    await api.post('/wallet/participations/link', { referencia: ref })
    closeModal()
    feedback.value = 'Participación digitalizada y añadida a tu cartera.'
    await load()
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    modalError.value = err.response?.data?.message || 'No se pudo digitalizar.'
  } finally {
    busy.value = false
  }
}

async function vincularCodigo() {
  const code = codigo.value.trim()
  if (!code) return
  busy.value = true
  modalError.value = null
  try {
    const { data } = await api.post<{ success: boolean; message?: string; quantity?: number }>(
      '/wallet/digital-pending/claim',
      { link_code: code },
    )
    closeModal()
    feedback.value = data.message || 'Participaciones vinculadas a tu cartera.'
    await load()
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    modalError.value = err.response?.data?.message || 'Código no válido o ya utilizado.'
  } finally {
    busy.value = false
  }
}

function openGift(p: WalletParticipation, event: Event) {
  event.stopPropagation()
  giftTarget.value = p
  giftEmail.value = ''
  giftMessage.value = ''
  modal.value = 'regalo'
}

async function enviarRegalo() {
  if (!giftTarget.value || !giftEmail.value.trim()) return
  if (!confirm(`¿Enviar la participación a ${giftEmail.value.trim()}? No se puede deshacer.`)) return
  busy.value = true
  modalError.value = null
  try {
    await api.post('/wallet/participations/gift', {
      participation_id: giftTarget.value.id,
      email: giftEmail.value.trim(),
      message: giftMessage.value.trim() || undefined,
    })
    closeModal()
    feedback.value = 'Participación enviada. El destinatario recibirá un email.'
    await load()
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    modalError.value = err.response?.data?.message || 'No se pudo enviar el regalo.'
  } finally {
    busy.value = false
  }
}

async function aceptarRegalo(p: WalletParticipation, event: Event) {
  event.stopPropagation()
  if (!p.gift_id) return
  if (!confirm('Al aceptar, la participación pasará a tu cartera de forma definitiva.')) return
  try {
    await api.post(`/wallet/gifts/${p.gift_id}/accept`)
    feedback.value = 'Regalo aceptado. La participación ya es tuya.'
    await load()
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err.response?.data?.message || 'No se pudo aceptar el regalo.'
  }
}

async function rechazarRegalo(p: WalletParticipation, event: Event) {
  event.stopPropagation()
  if (!p.gift_id) return
  if (!confirm('¿Rechazar? La participación volverá a quien te la envió.')) return
  try {
    await api.post(`/wallet/gifts/${p.gift_id}/reject`)
    feedback.value = 'Has rechazado el regalo.'
    await load()
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err.response?.data?.message || 'No se pudo rechazar el regalo.'
  }
}

function hideBrokenImage(event: Event) {
  const img = event.target as HTMLImageElement | null
  if (img) img.style.display = 'none'
}

function prevPage() {
  if (filters.page <= 1) return
  filters.page -= 1
  void load()
}

function nextPage() {
  if (filters.page >= lastPage.value) return
  filters.page += 1
  void load()
}

onMounted(() => {
  void load()
})
</script>

<template>
  <section class="app-tab-view app-sheet-view cartera">
    <div class="cartera-sheet-head">
      <div class="cartera-title-line">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>
        <h2>Mi Cartera</h2>
      </div>
      <p>Gestiona tus participaciones</p>
    </div>

    <div class="cartera-actions-row">
      <RouterLink class="soft-action-btn" :to="{ name: 'usuario-digitalizar' }">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM19 14h2v2h-2zM14 19h2v2h-2zM18 18h3v3h-3z"/></svg>
        <span>Digitalizar /<br />Vincular</span>
      </RouterLink>
      <RouterLink class="soft-action-btn" :to="{ name: 'usuario-cobrar' }">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/></svg>
        <span>{{ hayCobrables ? 'Cobrar/' : 'Cobrar/' }}<br />Gestionar</span>
      </RouterLink>
    </div>

    <form class="filters-card" @submit.prevent="applyFilters">
      <label class="field">
        <span>Desde</span>
        <input v-model="filters.date_from" type="date" />
      </label>
      <label class="field">
        <span>Hasta</span>
        <input v-model="filters.date_to" type="date" />
      </label>
      <label class="check">
        <input v-model="filters.include_expired" type="checkbox" />
        Incluir caducadas
      </label>
      <button class="pill-btn pill-btn--dark filters-submit" type="submit">Filtrar</button>
    </form>

    <p v-if="feedback" class="feedback-ok">{{ feedback }}</p>
    <p v-if="error" class="error">{{ error }}</p>
    <p v-if="loading" class="loading-block">Cargando cartera…</p>

    <template v-else>
      <div v-if="!cartera.length && !almacen.length" class="empty-state">
        <div class="empty-state-icon">👛</div>
        <h3>Sin participaciones</h3>
        <p>No tienes participaciones aún. Usa Digitalizar o el panel de Comprobar.</p>
        <RouterLink class="pill-btn pill-btn--white" style="margin-top:12px" :to="{ name: 'usuario-digitalizar' }">
          Digitalizar primera participación
        </RouterLink>
      </div>

      <h3 v-if="cartera.length" class="section-heading">Mi cartera</h3>
      <article
        v-for="p in cartera"
        :key="p.id"
        class="participacion-card"
        :class="{ dim: atenuada(p) }"
      >
        <button type="button" class="participacion-item compact" @click="toggle(p.id)">
          <img
            v-if="p.snapshot_path || p.preview_image_url"
            class="participacion-thumb"
            :src="mediaUrl(p.snapshot_path || p.preview_image_url)"
            alt=""
            @error="hideBrokenImage"
          />
          <div v-else class="participacion-thumb compact-thumb">🎫</div>
          <div class="participacion-body">
            <div class="participacion-title-row">
              <strong>{{ p.entidad || 'Entidad' }}</strong>
            </div>
            <div v-if="numerosDe(p).length" class="numeros-line">
              <span v-for="(n, i) in numerosDe(p)" :key="i" class="numero-chip">{{ n }}</span>
            </div>
            <div class="participacion-meta-row">
              <span v-if="p.is_digital" class="status-badge digital">Digital</span>
              <span v-if="p.numeroParticipacion" class="muted tiny">{{ p.numeroParticipacion }}</span>
              <span v-if="p.sorteo" class="muted tiny">{{ p.sorteo }}</span>
              <span v-if="p.fechaSorteo" class="muted tiny">{{ p.fechaSorteo }}</span>
            </div>
          </div>
          <div class="participacion-aside">
            <span v-if="p.estado !== 'regalada' && (p.premio ?? 0) > 0" class="prize-amount">{{ money(p.premio) }}</span>
            <span v-if="estadoLabel(p.estado)" class="status-badge" :class="p.estado === 'cobrada' ? 'pagada' : ''">{{ estadoLabel(p.estado) }}</span>
            <span v-if="p.cobrable && (p.premio ?? 0) > 0" class="status-badge accent">Cobro disponible</span>
            <span v-if="p.payment_blocked && (p.premio ?? 0) > 0 && p.estado !== 'cobrada'" class="status-badge warn">
              Premio bloqueado
            </span>
            <span class="chevron">{{ expandedId === p.id ? '▾' : '›' }}</span>
          </div>
        </button>

        <div v-if="expandedId === p.id" class="participacion-detalle">
          <p><span>Sorteo</span> {{ p.sorteo || '—' }}</p>
          <p><span>Fecha</span> {{ p.fechaSorteo || '—' }}</p>
          <p><span>Importe jugado</span> {{ money(p.importeJugado) }}</p>
          <p><span>Donativo</span> {{ money(p.donativo) }}</p>
          <p><span>Total</span> {{ money(p.importeTotal) }}</p>
          <p v-if="(p.premio ?? 0) > 0"><span>Premio</span> {{ money(p.premio) }}</p>
          <p v-if="p.user_message"><span>Cobro</span> {{ p.user_message }}</p>
          <p v-if="muestraCobroPresencial(p)">
            <span>Cobro presencial</span> {{ p.presencial_contact?.formatted }}
          </p>
          <p><span>Nº</span> {{ p.numeroParticipacion || '—' }}</p>
          <p><span>Referencia</span> {{ p.numeroReferencia || '—' }}</p>
          <p v-if="p.gifted_to_email"><span>Enviado a</span> {{ p.gifted_to_email }}</p>
          <p v-if="p.received_from_name || p.received_from_email">
            <span>Regalada por</span> {{ p.received_from_name || p.received_from_email }}
          </p>
          <p v-if="p.gift_message"><span>Mensaje</span> {{ p.gift_message }}</p>

          <div v-if="p.estado === 'pendiente_regalo' && p.gift_id" class="row">
            <button class="btn" type="button" @click="aceptarRegalo(p, $event)">Aceptar regalo</button>
            <button class="btn btn-ghost" type="button" @click="rechazarRegalo(p, $event)">Rechazar</button>
          </div>
          <RouterLink
            v-if="p.cobrable && (p.premio ?? 0) > 0"
            class="btn"
            :to="{ name: 'usuario-cobrar' }"
            @click.stop
          >
            Cobrar {{ money(p.premio) }}
          </RouterLink>
          <button v-if="puedeRegalar(p)" class="btn btn-soft" type="button" @click="openGift(p, $event)">
            Regalar
          </button>
        </div>
      </article>

      <template v-if="almacen.length">
        <h3 class="section-heading">Almacén</h3>
        <p class="muted">Solo consulta. Para cobrar, acude a la entidad o digitaliza.</p>
        <article v-for="p in almacen" :key="'s' + p.id" class="participacion-card">
          <button type="button" class="participacion-item" @click="toggle(p.id)">
            <div class="participacion-info">
              <strong>{{ p.entidad || 'Entidad' }}</strong>
              <span class="status-badge">Almacén</span>
            </div>
            <span v-if="(p.premio ?? 0) > 0" class="prize-amount">{{ money(p.premio) }}</span>
          </button>
          <div v-if="expandedId === p.id" class="participacion-detalle">
            <p v-if="p.storage_message">{{ p.storage_message }}</p>
            <p v-if="(p.premio ?? 0) > 0"><span>Premio orientativo</span> {{ money(p.premio) }}</p>
            <p v-if="muestraCobroPresencial(p)">
              <span>Cobro presencial</span> {{ p.presencial_contact?.formatted }}
            </p>
          </div>
        </article>
      </template>

      <div v-if="lastPage > 1" class="row pager">
        <button class="btn btn-ghost" type="button" :disabled="filters.page <= 1" @click="prevPage">
          Anterior
        </button>
        <span class="muted">Pág. {{ filters.page }} / {{ lastPage }} · {{ total }}</span>
        <button
          class="btn btn-ghost"
          type="button"
          :disabled="filters.page >= lastPage"
          @click="nextPage"
        >
          Siguiente
        </button>
      </div>
    </template>
  </section>

  <div v-if="modal !== 'none'" class="overlay" @click.self="closeModal">
    <div class="card sheet stack">
      <template v-if="modal === 'digitalizar'">
        <h3>Digitalizar participación</h3>
        <p class="muted">Introduce la referencia del QR. El proceso no se puede deshacer.</p>
        <label class="field">
          <span>Referencia</span>
          <input v-model="referencia" type="text" @keyup.enter="digitalizar" />
        </label>
        <p v-if="modalError" class="error">{{ modalError }}</p>
        <div class="row">
          <button class="btn" type="button" :disabled="busy || !referencia.trim()" @click="digitalizar">
            {{ busy ? 'Procesando…' : 'Digitalizar' }}
          </button>
          <button class="btn btn-ghost" type="button" @click="closeModal">Cancelar</button>
        </div>
      </template>

      <template v-else-if="modal === 'codigo'">
        <h3>Vincular con código</h3>
        <p class="muted">Código que te dio el colaborador al comprar participaciones digitales.</p>
        <label class="field">
          <span>Código</span>
          <input v-model="codigo" type="text" @keyup.enter="vincularCodigo" />
        </label>
        <p v-if="modalError" class="error">{{ modalError }}</p>
        <div class="row">
          <button class="btn" type="button" :disabled="busy || !codigo.trim()" @click="vincularCodigo">
            {{ busy ? 'Vinculando…' : 'Vincular' }}
          </button>
          <button class="btn btn-ghost" type="button" @click="closeModal">Cancelar</button>
        </div>
      </template>

      <template v-else>
        <h3>Regalar participación</h3>
        <p class="muted">Asegúrate de que el email es correcto: no se puede deshacer.</p>
        <label class="field">
          <span>Email destinatario</span>
          <input v-model="giftEmail" type="email" />
        </label>
        <label class="field">
          <span>Mensaje (opcional)</span>
          <textarea v-model="giftMessage" />
        </label>
        <p v-if="modalError" class="error">{{ modalError }}</p>
        <div class="row">
          <button class="btn" type="button" :disabled="busy || !giftEmail.trim()" @click="enviarRegalo">
            {{ busy ? 'Enviando…' : 'Regalar' }}
          </button>
          <button class="btn btn-ghost" type="button" @click="closeModal">Cancelar</button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.filters-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 0.65rem 0.6rem;
  align-items: end;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  margin-bottom: 1rem;
}
.filters-card .field {
  margin: 0;
  min-width: 0;
}
.filters-card .field input {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}
.filters-card .check {
  grid-column: 1 / -1;
  display: flex;
  gap: 0.4rem;
  align-items: center;
  font-size: 0.88rem;
}
.filters-card .filters-submit {
  grid-column: 1 / -1;
  width: 100%;
  box-sizing: border-box;
  padding: 0.7rem 1rem;
  font-size: 0.9rem;
}
.participacion-card.dim {
  opacity: 0.7;
}
.pager {
  justify-content: space-between;
}
</style>
