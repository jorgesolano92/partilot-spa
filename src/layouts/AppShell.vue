<script setup lang="ts">
import { computed, onMounted, onUnmounted, provide, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import { useLotteriesStore } from '@/stores/lotteries'
import type { UnreadCountResponse } from '@/types'
import PendingInvitationBanner from '@/components/PendingInvitationBanner.vue'
import ComprobarParticipacionPanel from '@/components/ComprobarParticipacionPanel.vue'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const lotteries = useLotteriesStore()
const unreadCount = ref(0)
const drawerOpen = ref(false)
const hidePhoneHeader = ref(false)
provide('partilotHidePhoneHeader', hidePhoneHeader)
let unreadTimer: ReturnType<typeof setInterval> | null = null

const displayName = computed(() => {
  if (!auth.user) return 'Usuario'
  return [auth.user.name, auth.user.last_name].filter(Boolean).join(' ') || 'Usuario'
})

const displayEmail = computed(() => auth.user?.email || '')

const activeTab = computed(() => {
  const name = String(route.name || '')
  if (name === 'usuario-home') return 'home'
  if (name === 'usuario') return 'cartera'
  if (name.includes('digitalizar')) return 'digitalizar'
  if (name.includes('historial')) return 'historial'
  if (name.includes('sorteos')) return 'sorteos'
  if (name.includes('faq')) return 'faq'
  if (name.includes('juego')) return 'juego-responsable'
  if (name.includes('condiciones')) return 'condiciones-legales'
  if (name.includes('perfil') || name.includes('notificaciones') || name.includes('cobrar')) return 'perfil'
  return 'home'
})

const showBack = computed(() => activeTab.value !== 'home')

const topLinks = [
  { tab: 'home', name: 'usuario-home', label: 'Home' },
  { tab: 'cartera', name: 'usuario', label: 'Cartera' },
  { tab: 'historial', name: 'usuario-historial', label: 'Historial' },
  { tab: 'sorteos', name: 'usuario-sorteos', label: 'Sorteos' },
  { tab: 'faq', name: 'usuario-faq', label: 'FAQ' },
  { tab: 'juego-responsable', name: 'usuario-juego-responsable', label: 'Juego Responsable' },
  { tab: 'condiciones-legales', name: 'usuario-condiciones', label: 'Condiciones Legales' },
  { tab: 'perfil', name: 'usuario-perfil', label: 'Perfil' },
] as const

async function refreshUnread() {
  if (!auth.isAuthenticated) {
    unreadCount.value = 0
    return
  }
  try {
    const { data } = await api.get<UnreadCountResponse>('/notifications/unread/count')
    unreadCount.value = data.count || 0
  } catch {
    /* silent */
  }
}

function logout() {
  drawerOpen.value = false
  auth.logout()
  router.push({ name: 'welcome' })
}

function goBack() {
  if (window.history.length > 1) router.back()
  else router.push({ name: 'usuario-home' })
}

function closeDrawer() {
  drawerOpen.value = false
}

function openDrawer() {
  drawerOpen.value = true
}

watch(
  () => auth.isAuthenticated,
  (ok) => {
    if (ok) void refreshUnread()
    else unreadCount.value = 0
  },
)

watch(
  () => route.fullPath,
  () => {
    drawerOpen.value = false
  },
)

function onVisibilityChange() {
  if (document.visibilityState === 'visible' && auth.isAuthenticated) {
    void auth.refresh()
    void refreshUnread()
  }
}

onMounted(() => {
  auth.setMode('usuario')
  void refreshUnread()
  void lotteries.load()
  unreadTimer = setInterval(() => {
    void refreshUnread()
  }, 60000)
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onUnmounted(() => {
  if (unreadTimer) clearInterval(unreadTimer)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
</script>

<template>
  <div>
    <header class="web-topbar">
      <div class="web-topbar-inner">
        <RouterLink class="web-topbar-brand" :to="{ name: 'usuario-home' }" aria-label="PARTILOT Web">
          <img src="/web/svg/logo_menu.svg" alt="PARTILOT" width="136" height="21" />
        </RouterLink>

        <nav class="web-topbar-nav" aria-label="Menú principal">
          <RouterLink
            v-for="link in topLinks"
            :key="link.tab"
            class="top-nav-link"
            :class="{ 'is-active': activeTab === link.tab }"
            :to="{ name: link.name }"
          >
            {{ link.label }}
          </RouterLink>
        </nav>

        <div class="profile-card-bar">
          <RouterLink class="profile-card-main" :to="{ name: 'usuario-perfil' }" title="Ir a Mi Perfil">
            <span class="profile-avatar" />
            <span class="profile-text">
              <strong>{{ displayName }}</strong>
              <small>{{ displayEmail }}</small>
            </span>
          </RouterLink>
          <button type="button" class="profile-logout-icon" aria-label="Cerrar sesión" title="Cerrar sesión" @click="logout">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </div>
    </header>

    <div class="web-app-layout">
      <aside class="side-rail side-rail--left" aria-label="Comprobar participación">
        <ComprobarParticipacionPanel variant="rail" />
      </aside>

      <main class="mobile-stage" aria-label="Aplicación Partilot">
        <section class="app-screen app-screen--authed">
          <header v-show="!hidePhoneHeader" class="app-topbar">
            <button
              v-show="showBack"
              type="button"
              class="back-circle back-circle--sm"
              aria-label="Atrás"
              @click="goBack"
            >
              ‹
            </button>
            <img src="/web/svg/logo_menu.svg" alt="PARTILOT" class="app-topbar-logo" width="132" height="20" />
            <button
              type="button"
              class="app-hamburger-btn"
              aria-label="Abrir menú"
              :aria-expanded="drawerOpen"
              aria-controls="mobile-drawer"
              @click="openDrawer"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true">
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="18" x2="20" y2="18" />
              </svg>
            </button>
          </header>

          <div
            id="mobile-drawer-backdrop"
            class="mobile-drawer-backdrop"
            :hidden="!drawerOpen"
            @click="closeDrawer"
          />
          <aside
            id="mobile-drawer"
            class="mobile-drawer"
            aria-label="Menú de la aplicación"
            :hidden="!drawerOpen"
          >
            <div class="mobile-drawer-head">
              <div class="mobile-drawer-logo">
                <img src="/web/svg/logo_menu.svg" alt="PARTILOT" width="124" height="19" />
              </div>
              <button type="button" class="mobile-drawer-close" aria-label="Cerrar menú" @click="closeDrawer">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <nav class="mobile-drawer-list" aria-label="Secciones">
              <RouterLink
                v-for="link in topLinks"
                :key="`drawer-${link.tab}`"
                class="mobile-drawer-item"
                :class="{ 'is-active': activeTab === link.tab }"
                :to="{ name: link.name }"
                @click="closeDrawer"
              >
                <span>{{ link.label }}</span>
              </RouterLink>
              <RouterLink
                class="mobile-drawer-item"
                :class="{ 'is-active': route.name === 'usuario-digitalizar' }"
                :to="{ name: 'usuario-digitalizar' }"
                @click="closeDrawer"
              >
                <span>Escaner</span>
              </RouterLink>
            </nav>

            <div class="mobile-drawer-user">
              <RouterLink class="mobile-drawer-user-btn" :to="{ name: 'usuario-perfil' }" @click="closeDrawer">
                <span class="mobile-drawer-avatar">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                </span>
                <span class="mobile-drawer-user-text">
                  <strong>{{ displayName }}</strong>
                  <small>{{ displayEmail }}</small>
                </span>
              </RouterLink>
              <button type="button" class="mobile-drawer-logout" aria-label="Cerrar sesión" title="Cerrar sesión" @click="logout">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
              </button>
            </div>
          </aside>

          <PendingInvitationBanner :refresh-key="unreadCount" @answered="refreshUnread" />

          <div class="app-scroll-body">
            <RouterView />
          </div>

          <nav class="app-bottom-bar" aria-label="Menú inferior">
            <RouterLink
              class="tab-bar-item"
              :class="{ 'is-active': activeTab === 'cartera' }"
              :to="{ name: 'usuario' }"
            >
              <img
                :src="activeTab === 'cartera' ? '/web/app-icons/menu/cartera_s.svg' : '/web/app-icons/menu/cartera.svg'"
                alt=""
                width="20"
                height="20"
              />
              <span>Cartera</span>
            </RouterLink>
            <RouterLink
              class="tab-bar-item"
              :class="{ 'is-active': activeTab === 'historial' }"
              :to="{ name: 'usuario-historial' }"
            >
              <img
                :src="activeTab === 'historial' ? '/web/app-icons/menu/historial_s.svg' : '/web/app-icons/menu/historial.svg'"
                alt=""
                width="20"
                height="20"
              />
              <span>Historial</span>
            </RouterLink>
            <RouterLink
              class="tab-bar-item"
              :class="{ 'is-active': activeTab === 'home' }"
              :to="{ name: 'usuario-home' }"
            >
              <img
                :src="activeTab === 'home' ? '/web/app-icons/menu/home_s.svg' : '/web/app-icons/menu/home.svg'"
                alt=""
                width="20"
                height="20"
              />
              <span>Home</span>
            </RouterLink>
            <RouterLink
              class="tab-bar-item"
              :class="{ 'is-active': activeTab === 'sorteos' }"
              :to="{ name: 'usuario-sorteos' }"
            >
              <img
                :src="activeTab === 'sorteos' ? '/web/app-icons/menu/sorteos_s.svg' : '/web/app-icons/menu/sorteos.svg'"
                alt=""
                width="20"
                height="20"
              />
              <span>Sorteos</span>
            </RouterLink>
            <RouterLink
              class="tab-bar-item"
              :class="{ 'is-active': activeTab === 'digitalizar' }"
              :to="{ name: 'usuario-digitalizar' }"
            >
              <img
                :src="activeTab === 'digitalizar' ? '/web/app-icons/menu/escaner_s.svg' : '/web/app-icons/menu/escaner.svg'"
                alt=""
                width="20"
                height="20"
              />
              <span>Escaner</span>
            </RouterLink>
          </nav>
        </section>
      </main>

      <aside class="side-rail side-rail--right" aria-label="Últimos sorteos">
        <div class="side-info-card">
          <h3>Sorteos</h3>
          <p class="side-sub">Resultados recientes.</p>
          <div class="side-results-list">
            <p v-if="lotteries.loading" class="side-result-item"><small>Cargando…</small></p>
            <p v-else-if="lotteries.error" class="side-result-item"><small>{{ lotteries.error }}</small></p>
            <template v-else-if="lotteries.items.length">
              <div v-for="item in lotteries.items.slice(0, 5)" :key="item.id" class="side-result-item">
                <strong>{{ item.name }}</strong>
                <small>{{ item.dateLabel }} · 1º {{ item.firstPrize }}</small>
              </div>
            </template>
            <div v-else class="side-result-item">
              <strong>Lotería Nacional</strong>
              <small>Sin resultados recientes</small>
            </div>
          </div>
          <RouterLink class="pill-btn pill-btn--dark side-submit-btn" :to="{ name: 'usuario-sorteos' }">
            Ver todos
          </RouterLink>
        </div>
      </aside>
    </div>
  </div>
</template>
