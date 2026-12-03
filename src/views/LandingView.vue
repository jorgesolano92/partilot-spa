<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '@/api/client'
import type { PublicCheckResponse, PublicCheckTicket } from '@/types'
import { formatDrawDate } from '@/lib/lottery'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const mobileOpen = ref(false)
const referencia = ref('')
const loading = ref(false)
const error = ref<string | null>(null)
const ticket = ref<PublicCheckTicket | null>(null)

async function consultar() {
  const ref = referencia.value.replace(/\s+/g, '').trim()
  if (!ref) return
  loading.value = true
  error.value = null
  ticket.value = null
  try {
    const { data } = await api.get<PublicCheckResponse>('/public/participation-check', {
      params: { ref },
    })
    if (data.success && data.ticket) {
      ticket.value = data.ticket
      return
    }
    error.value = data.error || data.message || 'No se encontró esa participación.'
  } catch (e: unknown) {
    const err = e as { response?: { data?: PublicCheckResponse } }
    error.value =
      err.response?.data?.error ||
      err.response?.data?.message ||
      'No se pudo comprobar la participación.'
  } finally {
    loading.value = false
  }
}

function onScroll() {
  document.getElementById('site-header')?.classList.toggle('is-scrolled', window.scrollY > 12)
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
})
onUnmounted(() => window.removeEventListener('scroll', onScroll))
</script>

<template>
  <div class="landing-root">
    <header class="site-header" id="site-header">
      <div class="container header-inner">
        <RouterLink to="/" class="brand-link" aria-label="Partilot Inicio">
          <img src="/web/svg/logo_menu.svg" alt="PARTILOT" class="brand-wordmark" width="158" height="24" />
        </RouterLink>

        <nav class="nav-links" aria-label="Navegación principal">
          <a href="#ecosistema">Ecosistema</a>
          <a href="#como-funciona">Cómo funciona</a>
          <a href="#comprobar">Comprobar</a>
          <a href="#app">App y Zona de Usuario</a>
        </nav>

        <div class="header-actions">
          <RouterLink
            v-if="auth.isAuthenticated"
            :to="{ name: 'usuario-home' }"
            class="btn btn-brand"
          >
            Mi zona
          </RouterLink>
          <template v-else>
            <RouterLink :to="{ name: 'login' }" class="btn btn-glass">Entrar</RouterLink>
            <RouterLink :to="{ name: 'welcome' }" class="btn btn-brand">Zona de Usuario</RouterLink>
          </template>
          <button
            type="button"
            class="mobile-menu-btn"
            aria-label="Abrir menú"
            :aria-expanded="mobileOpen"
            @click="mobileOpen = !mobileOpen"
          >
            ☰
          </button>
        </div>
      </div>

      <nav v-show="mobileOpen" class="mobile-nav-drawer" aria-label="Menú móvil">
        <a href="#ecosistema" @click="mobileOpen = false">Ecosistema</a>
        <a href="#como-funciona" @click="mobileOpen = false">Cómo funciona</a>
        <a href="#comprobar" @click="mobileOpen = false">Comprobar</a>
        <a href="#app" @click="mobileOpen = false">App y Zona de Usuario</a>
        <RouterLink :to="{ name: auth.isAuthenticated ? 'usuario-home' : 'welcome' }" class="btn btn-brand" style="justify-content: center; margin-top: 0.35rem" @click="mobileOpen = false">
          Zona de Usuario
        </RouterLink>
      </nav>
    </header>

    <main>
      <section class="parallax-section hero" aria-label="Presentación Partilot">
        <div class="parallax-media parallax-layer" aria-hidden="true">
          <picture>
            <source srcset="/web/img/hero-parallax.webp" type="image/webp" />
            <img src="/web/img/hero-parallax.jpg" alt="" width="1600" height="894" fetchpriority="high" decoding="async" />
          </picture>
        </div>
        <div class="parallax-scrim" aria-hidden="true"></div>
        <div class="container parallax-content">
          <div class="hero-grid">
            <div>
              <h1>
                Participaciones físicas y digitales, <span class="accent">un mismo control</span>.
              </h1>
              <p class="hero-lead">
                Comprueba premios, digitaliza tu QR y gestiona cartera, cobro o donación desde la Zona de Usuario.
              </p>
              <div class="hero-ctas">
                <RouterLink :to="{ name: auth.isAuthenticated ? 'usuario-home' : 'welcome' }" class="btn btn-brand">
                  Entrar a Zona de Usuario
                </RouterLink>
                <a href="#comprobar" class="btn btn-glass">Comprobar participación</a>
              </div>
              <div class="hero-trust-row">
                <span>✓ Nº de seguridad 21 dígitos</span>
                <span>✓ Escáner QR en móvil</span>
                <span>✓ Cobro, donación o código</span>
              </div>
            </div>
            <div class="hero-phones-stage" aria-label="Vista previa de la app Partilot">
              <div class="phone-3d phone-3d--back">
                <div class="phone-bezel">
                  <div class="phone-screen phone-screen--real">
                    <picture>
                      <source srcset="/web/img/app-cartera-real.webp" type="image/webp" />
                      <img src="/web/img/app-cartera-real.png" alt="Cartera Partilot" width="640" height="1385" decoding="async" />
                    </picture>
                  </div>
                </div>
              </div>
              <div class="phone-3d phone-3d--front">
                <div class="phone-bezel">
                  <div class="phone-screen phone-screen--real">
                    <picture>
                      <source srcset="/web/img/app-home-real.webp" type="image/webp" />
                      <img src="/web/img/app-home-real.png" alt="Home Partilot" width="640" height="1385" decoding="async" />
                    </picture>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="section" id="ecosistema">
        <div class="container">
          <span class="section-kicker">Ecosistema</span>
          <h2 style="font-family: var(--font-display); margin: 0 0 1rem">Hecho para entidades, administraciones y compradores</h2>
          <p style="color: var(--muted); max-width: 52rem; margin: 0">
            Partilot conecta la emisión de participaciones con el control del comprador: comprobar, digitalizar, cobrar o donar sin fricción.
          </p>
        </div>
      </section>

      <section class="section" id="como-funciona">
        <div class="container">
          <span class="section-kicker">Cómo funciona</span>
          <div class="steps-grid" style="display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); margin-top: 1.25rem">
            <div class="step-card card-white" style="padding: 1.25rem; border-radius: 1rem">
              <span class="step-num">1</span>
              <h4>Compra o recibe</h4>
              <p>Participación física con QR o digital en tu cartera.</p>
            </div>
            <div class="step-card card-white" style="padding: 1.25rem; border-radius: 1rem">
              <span class="step-num">2</span>
              <h4>Comprueba</h4>
              <p>Introduce el nº de seguridad de 21 dígitos o escanea el QR.</p>
            </div>
            <div class="step-card card-white" style="padding: 1.25rem; border-radius: 1rem">
              <span class="step-num">3</span>
              <h4>Escrutinio</h4>
              <p>Resultados oficiales y premio asociado a tu participación.</p>
            </div>
            <div class="step-card card-white" style="padding: 1.25rem; border-radius: 1rem">
              <span class="step-num">4</span>
              <h4>Cobro o donación</h4>
              <p>IBAN validado, donativo o código de recarga desde tu zona.</p>
            </div>
          </div>
        </div>
      </section>

      <section class="section" id="comprobar">
        <div class="container checker-single">
          <div class="card-white">
            <span class="section-kicker">Verificación instantánea</span>
            <h2 style="font-family: var(--font-display); margin: 0 0 0.5rem">Comprueba tu participación</h2>
            <p style="color: var(--muted); margin: 0">
              Introduce el número de seguridad de 21 dígitos impreso en tu participación.
            </p>

            <form class="checker-form" @submit.prevent="consultar">
              <input
                v-model="referencia"
                type="text"
                inputmode="numeric"
                maxlength="32"
                placeholder="Número de seguridad (21 dígitos)"
                autocomplete="off"
                required
              />
              <button type="submit" class="btn btn-dark" :disabled="loading">
                {{ loading ? 'Comprobando…' : 'Comprobar' }}
              </button>
            </form>

            <p v-if="error" class="error" style="margin-top: 0.75rem">{{ error }}</p>
            <div v-if="ticket" class="checker-result" style="margin-top: 1rem">
              <strong>{{ ticket.lottery?.name || 'Sorteo' }}</strong>
              <p class="muted" style="margin: 0.25rem 0">{{ formatDrawDate(ticket.lottery?.draw_date) }} · {{ ticket.reserve?.entity?.name || '—' }}</p>
              <p v-if="ticket.prize_info?.has_won" style="font-weight: 700; color: #0a7a3e">
                Premio: {{ Number(ticket.prize_info?.prize_amount ?? 0).toFixed(2) }} €
              </p>
              <p v-else class="muted">Sin premio o pendiente de sorteo.</p>
            </div>

            <div class="checker-tips">
              <div class="checker-tips-item">
                <span class="checker-tips-dot">1</span>
                <span>Ejemplo de nº de seguridad: <strong>533748362332119235283</strong></span>
              </div>
              <div class="checker-tips-item">
                <span class="checker-tips-dot">2</span>
                <span>En la Zona de Usuario también puedes <strong>escanear el QR</strong>.</span>
              </div>
            </div>

            <div class="checker-card-footer">
              <span style="font-size: 0.85rem; color: var(--muted)">¿Quieres gestionar tu cartera o cobrar un premio?</span>
              <RouterLink :to="{ name: auth.isAuthenticated ? 'usuario-home' : 'welcome' }" class="btn btn-brand" style="padding: 0.55rem 1.05rem; font-size: 0.85rem">
                Ir a Zona de Usuario
              </RouterLink>
            </div>
          </div>
        </div>
      </section>

      <section class="parallax-section parallax-band" id="app">
        <div class="parallax-media parallax-layer" aria-hidden="true">
          <picture>
            <source srcset="/web/img/app-parallax.webp" type="image/webp" />
            <img src="/web/img/app-parallax.jpg" alt="" width="1600" height="894" loading="lazy" decoding="async" />
          </picture>
        </div>
        <div class="parallax-scrim" aria-hidden="true"></div>
        <div class="container parallax-content">
          <div style="max-width: 640px">
            <span class="section-kicker" style="color: #ffb648">En tu móvil o navegador</span>
            <h2 style="font-family: var(--font-display); font-size: clamp(1.85rem, 3.2vw, 2.65rem); margin: 0 0 1rem">
              Tu cartera, tus premios y tus donaciones siempre contigo
            </h2>
            <p style="color: var(--muted-light); font-size: 1.06rem; margin: 0 0 2rem">
              Accede a la Zona de Usuario para escanear QR, recibir premios y canjear o donar.
            </p>
            <div class="hero-ctas">
              <RouterLink :to="{ name: auth.isAuthenticated ? 'usuario-home' : 'welcome' }" class="btn btn-brand">
                Ir a Zona de Usuario
              </RouterLink>
            </div>
          </div>
        </div>
      </section>

      <section class="section" aria-label="Seguridad y Juego Responsable">
        <div class="container" style="display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; justify-content: space-between">
          <div>
            <h2 style="font-family: var(--font-display); margin: 0 0 0.5rem">Juego responsable</h2>
            <p style="color: var(--muted); margin: 0">Información legal y de juego responsable siempre a mano.</p>
          </div>
          <div style="display: flex; gap: 0.75rem; flex-wrap: wrap">
            <RouterLink :to="{ name: 'terminos' }" class="btn btn-glass">Términos</RouterLink>
            <RouterLink :to="{ name: 'juego-responsable' }" class="btn btn-glass">Juego responsable</RouterLink>
          </div>
        </div>
      </section>
    </main>

    <footer class="site-footer" style="padding: 2rem 0; border-top: 1px solid rgba(0,0,0,.08)">
      <div class="container" style="display: flex; flex-wrap: wrap; gap: 1rem; justify-content: space-between; align-items: center">
        <img src="/web/svg/logo_menu.svg" alt="PARTILOT" width="120" height="20" />
        <p style="margin: 0; color: var(--muted); font-size: 0.85rem">© {{ new Date().getFullYear() }} Partilot</p>
      </div>
    </footer>
  </div>
</template>
