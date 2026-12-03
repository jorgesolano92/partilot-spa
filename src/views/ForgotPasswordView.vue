<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '@/api/client'

const email = ref('')
const loading = ref(false)
const error = ref<string | null>(null)
const sentMessage = ref<string | null>(null)

async function onSubmit() {
  error.value = null
  loading.value = true
  try {
    const { data } = await api.post<{ message?: string }>('/auth/password/forgot', {
      email: email.value.trim(),
    })
    sentMessage.value =
      data.message ||
      'Si existe una cuenta con ese email, recibirás un correo con un enlace para restablecer la contraseña.'
  } catch (e: unknown) {
    const err = e as {
      response?: { status?: number; data?: { message?: string; errors?: Record<string, string[]> } }
    }
    const firstFieldError = err.response?.data?.errors
      ? Object.values(err.response.data.errors)[0]?.[0]
      : null
    error.value =
      err.response?.status === 429
        ? 'Demasiados intentos. Espera un minuto y vuelve a probar.'
        : firstFieldError || err.response?.data?.message || 'No se pudo enviar la solicitud.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="app-screen app-screen--auth">
    <RouterLink class="back-circle" :to="{ name: 'login' }" aria-label="Volver">‹</RouterLink>
    <div class="auth-center-head">
      <img src="/web/svg/logo.svg" alt="" width="76" height="38" />
      <h1><strong>Recuperar</strong><br />contraseña de <strong>PARTILOT</strong></h1>
    </div>

    <div v-if="error" class="app-alert">{{ error }}</div>
    <div v-if="sentMessage" class="app-alert" style="background: #ecfdf5; color: #065f46">{{ sentMessage }}</div>

    <form v-if="!sentMessage" class="app-auth-form" @submit.prevent="onSubmit">
      <div class="pill-input-wrap">
        <span class="pill-icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
        </span>
        <input v-model="email" type="email" autocomplete="email" placeholder="Email de tu cuenta" required />
      </div>
      <button type="submit" class="pill-btn pill-btn--dark" :disabled="loading">
        {{ loading ? 'Enviando…' : 'Enviar enlace' }}
      </button>
    </form>

    <p class="auth-bottom-switch">
      <RouterLink class="link-orange" :to="{ name: 'login' }">Volver a Accede</RouterLink>
    </p>
  </section>
</template>
