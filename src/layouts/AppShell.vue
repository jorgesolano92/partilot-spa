<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import type { UnreadCountResponse } from '@/types'
import PendingInvitationBanner from '@/components/PendingInvitationBanner.vue'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const unreadCount = ref(0)
let unreadTimer: ReturnType<typeof setInterval> | null = null

const displayName = computed(() => {
  if (!auth.user) return 'Usuario'
  return [auth.user.name, auth.user.last_name].filter(Boolean).join(' ')
})

const activeTab = computed(() => {
  const name = String(route.name || '')
  if (name.includes('digitalizar')) return 'digitalizar'
  if (name.includes('historial')) return 'historial'
  if (name.includes('sorteos')) return 'sorteos'
  if (name.includes('perfil') || name.includes('notificaciones') || name.includes('cobrar')) return 'perfil'
  return 'cartera'
})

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
  auth.logout()
  router.push({ name: 'landing' })
}

watch(
  () => auth.isAuthenticated,
  (ok) => {
    if (ok) void refreshUnread()
    else unreadCount.value = 0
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
  <div class="user-shell">
    <header class="user-top">
      <RouterLink class="brand" :to="{ name: 'usuario' }">
        <img src="/web/svg/logo_menu.svg" alt="Partilot" class="brand-logo" />
      </RouterLink>
      <div class="user-top-right">
        <RouterLink
          class="bell"
          :to="{ name: 'usuario-notificaciones' }"
          title="Notificaciones"
          aria-label="Notificaciones"
        >
          <svg width="18" height="18" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true">
            <path d="M427 168.8A178.45 178.45 0 0 0 256 64C147.45 64 59.6 147.8 49.59 254.5A16 16 0 0 0 65.49 272h30.1a14 14 0 0 0 13.96-13.29A145 145 0 0 1 256 96a145.53 145.53 0 0 1 146.2 162.64 14 14 0 0 0 13.95 13.36h30.1a16 16 0 0 0 15.49-17.32zM441.33 289.6A16 16 0 0 0 427 272H85a16 16 0 0 0-14.33 17.6C80.51 370.57 157.07 448 256 448s175.49-77.43 185.33-158.4z"/>
          </svg>
          <span v-if="unreadCount > 0" class="badge">{{ unreadCount > 99 ? '99+' : unreadCount }}</span>
        </RouterLink>
        <div class="who">
          <strong>{{ displayName }}</strong>
          <span class="muted tiny">Zona de usuario</span>
        </div>
        <button class="btn btn-ghost" type="button" @click="logout">Salir</button>
      </div>
    </header>

    <PendingInvitationBanner :refresh-key="unreadCount" @answered="refreshUnread" />

    <main class="user-main">
      <RouterView />
    </main>

    <nav class="user-tabs" aria-label="Navegación usuario">
      <RouterLink class="tab" :class="{ active: activeTab === 'cartera' }" :to="{ name: 'usuario' }">
        <img :src="activeTab === 'cartera' ? '/web/app-icons/menu/cartera_s.svg' : '/web/app-icons/menu/cartera.svg'" alt="" />
        <span>Cartera</span>
      </RouterLink>
      <RouterLink class="tab" :class="{ active: activeTab === 'digitalizar' }" :to="{ name: 'usuario-digitalizar' }">
        <img :src="activeTab === 'digitalizar' ? '/web/app-icons/menu/escaner_s.svg' : '/web/app-icons/menu/escaner.svg'" alt="" />
        <span>Escanear</span>
      </RouterLink>
      <RouterLink class="tab" :class="{ active: activeTab === 'sorteos' }" :to="{ name: 'usuario-sorteos' }">
        <img :src="activeTab === 'sorteos' ? '/web/app-icons/menu/sorteos_s.svg' : '/web/app-icons/menu/sorteos.svg'" alt="" />
        <span>Sorteos</span>
      </RouterLink>
      <RouterLink class="tab" :class="{ active: activeTab === 'historial' }" :to="{ name: 'usuario-historial' }">
        <img :src="activeTab === 'historial' ? '/web/app-icons/menu/historial_s.svg' : '/web/app-icons/menu/historial.svg'" alt="" />
        <span>Historial</span>
      </RouterLink>
      <RouterLink class="tab" :class="{ active: activeTab === 'perfil' }" :to="{ name: 'usuario-perfil' }">
        <img :src="activeTab === 'perfil' ? '/web/app-icons/menu/home_s.svg' : '/web/app-icons/menu/home.svg'" alt="" />
        <span>Perfil</span>
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.user-shell {
  min-height: 100vh;
  max-width: 720px;
  margin: 0 auto;
  padding: 0.85rem 0.85rem 5.5rem;
  display: flex;
  flex-direction: column;
  background: #f6f7f9;
}
.user-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}
.brand-logo {
  height: 22px;
  width: auto;
  display: block;
}
.user-top-right {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}
.who {
  text-align: right;
  display: none;
  flex-direction: column;
  line-height: 1.15;
}
.tiny {
  font-size: 0.75rem;
}
.bell {
  position: relative;
  width: 2.35rem;
  height: 2.35rem;
  border-radius: 999px;
  border: 1px solid #e5e7eb;
  background: #fff;
  display: grid;
  place-items: center;
  color: #111;
  text-decoration: none;
}
.badge {
  position: absolute;
  top: -0.3rem;
  right: -0.3rem;
  min-width: 1.1rem;
  height: 1.1rem;
  border-radius: 999px;
  background: #f49200;
  color: #fff;
  font-size: 0.65rem;
  font-weight: 800;
  display: grid;
  place-items: center;
  padding: 0 0.2rem;
}
.user-main {
  flex: 1;
  min-height: 0;
}
.user-tabs {
  position: fixed;
  left: 50%;
  transform: translateX(-50%);
  bottom: 0.75rem;
  width: min(720px - 1.7rem, calc(100% - 1.2rem));
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 0.15rem;
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid #e5e7eb;
  border-radius: 1.15rem;
  padding: 0.35rem;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
  backdrop-filter: blur(8px);
  z-index: 40;
}
.tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  text-decoration: none;
  color: #6b7280;
  font-size: 0.68rem;
  font-weight: 600;
  padding: 0.4rem 0.2rem;
  border-radius: 0.85rem;
}
.tab img {
  width: 22px;
  height: 22px;
}
.tab.active {
  color: #111;
  background: #f3f4f6;
}
@media (min-width: 640px) {
  .who {
    display: flex;
  }
}
</style>
