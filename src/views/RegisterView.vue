<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()

const email = ref('')
const password = ref('')
const fechaNacimiento = ref('')
const aceptar = ref(false)
const showPass = ref(false)
const error = ref<string | null>(null)

async function onSubmit() {
  error.value = null
  if (!aceptar.value) {
    error.value = 'Debes aceptar las condiciones de uso.'
    return
  }
  try {
    await auth.register({
      email: email.value.trim(),
      password: password.value,
      fecha_nacimiento: fechaNacimiento.value,
      aceptar_condiciones: true,
    })
    await router.replace({ name: 'usuario-home' })
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }
    const firstFieldError = err.response?.data?.errors
      ? Object.values(err.response.data.errors)[0]?.[0]
      : null
    error.value = firstFieldError || auth.error || 'No se pudo completar el registro.'
  }
}
</script>

<template>
  <section class="app-screen app-screen--auth">
    <RouterLink class="back-circle" :to="{ name: 'welcome' }" aria-label="Volver">‹</RouterLink>
    <div class="auth-center-head">
      <img src="/web/svg/logo.svg" alt="" width="76" height="38" />
      <h1><strong>Créate una cuenta</strong><br />y únete a <strong>PARTILOT</strong></h1>
    </div>

    <div v-if="error" class="app-alert">{{ error }}</div>

    <form class="app-auth-form" @submit.prevent="onSubmit">
      <div class="pill-input-wrap">
        <span class="pill-icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
        </span>
        <input v-model="email" type="email" autocomplete="email" placeholder="Email de Acceso" required />
      </div>

      <div class="pill-input-wrap">
        <span class="pill-icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
        </span>
        <input
          v-model="password"
          :type="showPass ? 'text' : 'password'"
          minlength="6"
          autocomplete="new-password"
          placeholder="Contraseña"
          required
        />
        <button type="button" class="toggle-pass" aria-label="Mostrar u ocultar contraseña" @click="showPass = !showPass">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.8 21.8 0 0 1 5.06-6.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.76 21.76 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
        </button>
      </div>

      <div class="pill-input-wrap">
        <span class="pill-icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        </span>
        <input v-model="fechaNacimiento" type="date" aria-label="Fecha de Nacimiento" required />
      </div>

      <label class="terms-check">
        <input v-model="aceptar" type="checkbox" required />
        <span>Acepto las <RouterLink :to="{ name: 'terminos' }">Condiciones de uso</RouterLink> (+18)</span>
      </label>

      <button type="submit" class="pill-btn pill-btn--muted" :disabled="auth.loading">
        {{ auth.loading ? 'Registrando…' : 'Regístrate' }}
      </button>
    </form>

    <p class="auth-bottom-switch">
      ¿Ya tienes cuenta?
      <RouterLink class="link-orange" :to="{ name: 'login' }">Accede</RouterLink>
    </p>
  </section>
</template>
