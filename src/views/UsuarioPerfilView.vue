<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import type { User } from '@/types'

const auth = useAuthStore()
const loading = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)
const success = ref<string | null>(null)

const form = reactive({
  name: '',
  last_name: '',
  email: '',
  phone: '',
  nif_cif: '',
})

const nifLocked = ref(false)

function hydrateFromUser(user: User | null) {
  if (!user) return
  form.name = user.name || ''
  form.last_name = user.last_name || ''
  form.email = user.email || ''
  form.phone = (user as User & { phone?: string | null }).phone || ''
  form.nif_cif = user.nif_cif || ''
  nifLocked.value = Boolean(user.nif_cif)
}

watch(
  () => auth.user,
  (user) => hydrateFromUser(user),
  { immediate: true },
)

async function refresh() {
  loading.value = true
  error.value = null
  try {
    await auth.fetchUser()
    hydrateFromUser(auth.user)
  } catch {
    error.value = 'No se pudo cargar el perfil.'
  } finally {
    loading.value = false
  }
}

async function onSubmit() {
  saving.value = true
  error.value = null
  success.value = null
  try {
    const payload: Record<string, string> = {
      name: form.name.trim(),
      last_name: form.last_name.trim(),
      phone: form.phone.trim(),
    }
    if (!nifLocked.value && form.nif_cif.trim()) {
      payload.nif_cif = form.nif_cif.trim().toUpperCase()
    }

    const { data } = await api.put<{ success?: boolean; message?: string; user?: User }>('/profile', payload)
    if (data.user) {
      auth.user = data.user
      hydrateFromUser(data.user)
    } else {
      await auth.fetchUser()
      hydrateFromUser(auth.user)
    }
    success.value = data.message || 'Perfil actualizado.'
  } catch (e: unknown) {
    const err = e as {
      response?: { data?: { message?: string; errors?: Record<string, string[]> } }
    }
    const firstFieldError = err.response?.data?.errors
      ? Object.values(err.response.data.errors)[0]?.[0]
      : null
    error.value = firstFieldError || err.response?.data?.message || 'No se pudo guardar el perfil.'
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void refresh()
})
</script>

<template>
  <section class="app-tab-view">
    <div class="app-page-title">
      <h2>Mi Perfil</h2>
      <p>Datos de tu cuenta</p>
    </div>

    <form class="app-white-card" @submit.prevent="onSubmit">
      <div class="pill-input-wrap pill-input-wrap--bordered">
        <input v-model="form.name" type="text" name="name" placeholder="Nombre" required autocomplete="given-name" />
      </div>
      <div class="pill-input-wrap pill-input-wrap--bordered">
        <input
          v-model="form.last_name"
          type="text"
          name="last_name"
          placeholder="Apellidos"
          autocomplete="family-name"
        />
      </div>
      <div class="pill-input-wrap pill-input-wrap--bordered">
        <input v-model="form.email" type="email" name="email" disabled autocomplete="email" />
      </div>
      <div class="pill-input-wrap pill-input-wrap--bordered">
        <input v-model="form.phone" type="tel" name="phone" placeholder="Teléfono" autocomplete="tel" />
      </div>
      <div class="pill-input-wrap pill-input-wrap--bordered">
        <input
          v-model="form.nif_cif"
          type="text"
          name="nif_cif"
          placeholder="NIF / NIE / CIF"
          :disabled="nifLocked"
          autocomplete="off"
        />
      </div>
      <p v-if="nifLocked" class="muted tiny">El documento de identidad no se puede modificar una vez guardado.</p>

      <div v-if="error" class="app-alert">{{ error }}</div>
      <div v-if="success" class="app-alert" style="background: #ecfdf5; color: #065f46">{{ success }}</div>

      <button class="pill-btn pill-btn--dark" type="submit" :disabled="saving || loading">
        {{ saving ? 'Guardando…' : 'Guardar cambios' }}
      </button>
      <RouterLink
        class="pill-btn pill-btn--white"
        :to="{ name: 'usuario-notificaciones' }"
        style="margin-top: 12px; text-align: center"
      >
        Notificaciones
      </RouterLink>
    </form>
  </section>
</template>

<style scoped>
.tiny {
  margin: 0;
  font-size: 0.78rem;
}
</style>
