<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const email = ref('')
const password = ref('')
const showPass = ref(false)
const localError = ref<string | null>(null)

async function onSubmit() {
  localError.value = null
  try {
    await auth.login(email.value.trim(), password.value)
    const redirect =
      typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/app')
        ? route.query.redirect
        : { name: 'usuario-home' as const }
    await router.replace(redirect)
  } catch {
    localError.value = auth.error || 'No se pudo iniciar sesión'
  }
}
</script>

<template>
  <section class="app-screen app-screen--auth">
    <RouterLink class="back-circle" :to="{ name: 'welcome' }" aria-label="Volver">‹</RouterLink>
    <div class="auth-center-head">
      <img src="/web/svg/logo.svg" alt="" width="76" height="38" />
      <h1><strong>Bienvenido</strong><br />de nuevo a <strong>PARTILOT</strong></h1>
    </div>

    <div v-if="localError" class="app-alert">{{ localError }}</div>

    <form class="app-auth-form" @submit.prevent="onSubmit">
      <div class="pill-input-wrap">
        <span class="pill-icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
        </span>
        <input v-model="email" type="email" autocomplete="username" placeholder="Email de Acceso" required />
      </div>

      <div class="pill-input-wrap">
        <span class="pill-icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
        </span>
        <input
          v-model="password"
          :type="showPass ? 'text' : 'password'"
          autocomplete="current-password"
          placeholder="Contraseña"
          required
        />
        <button type="button" class="toggle-pass" aria-label="Mostrar u ocultar contraseña" @click="showPass = !showPass">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.8 21.8 0 0 1 5.06-6.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.76 21.76 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
        </button>
      </div>

      <div class="auth-right-link">
        <RouterLink class="link-orange" :to="{ name: 'recuperar-contrasena' }">Recordar Contraseña</RouterLink>
      </div>

      <button type="submit" class="pill-btn pill-btn--muted" :disabled="auth.loading">
        {{ auth.loading ? 'Entrando…' : 'Accede' }}
      </button>
    </form>

    <p class="auth-bottom-switch">
      ¿Aún no tienes cuenta?
      <RouterLink class="link-orange" :to="{ name: 'registro' }">Regístrate</RouterLink>
    </p>
  </section>
</template>
