<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

const route = useRoute()
const kind = computed(() => (route.meta.legal === 'juego' ? 'juego' : 'terminos'))
</script>

<template>
  <div class="legal-page">
    <header class="legal-top">
      <RouterLink to="/" class="back">← Volver</RouterLink>
      <img src="/web/svg/logo_menu.svg" alt="Partilot" height="20" />
    </header>

    <article v-if="kind === 'terminos'" class="legal-card">
      <h1>Términos y condiciones</h1>
      <p>
        El uso de la Zona de Usuario de Partilot implica la aceptación de las condiciones de servicio,
        privacidad y normas de juego responsable aplicables a la comprobación, digitalización y gestión
        de participaciones.
      </p>
      <p>
        Para el texto legal completo publicado por Partilot consulta también la documentación oficial
        en el panel y en la app. Esta página resume el acceso web de usuario.
      </p>
      <ul>
        <li>Debes ser mayor de edad para registrarte y operar en la plataforma.</li>
        <li>Los premios se gestionan según el escrutinio oficial y la normativa fiscal vigente.</li>
        <li>Las donaciones y códigos de recarga siguen las reglas de la entidad/administración emisora.</li>
      </ul>
      <p class="muted">Puedes ampliar información en Juego responsable.</p>
      <RouterLink class="btn" :to="{ name: 'juego-responsable' }">Ver juego responsable</RouterLink>
    </article>

    <article v-else class="legal-card">
      <h1>Juego responsable</h1>
      <p>
        Partilot promueve un uso responsable de los productos de lotería. Si sientes que el juego deja
        de ser entretenimiento, busca ayuda profesional.
      </p>
      <ul>
        <li>Establece límites de tiempo y gasto.</li>
        <li>No juegues si eres menor de edad.</li>
        <li>Recursos de ayuda: <a href="https://www.ordenacionjuego.es/participantes-juego/juego-seguro" target="_blank" rel="noopener">juego seguro</a></li>
      </ul>
      <RouterLink class="btn btn-ghost" :to="{ name: 'terminos' }">Ver términos</RouterLink>
    </article>
  </div>
</template>

<style scoped>
.legal-page {
  min-height: 100vh;
  background: #f6f7f9;
  padding: 1rem;
}
.legal-top {
  max-width: 720px;
  margin: 0 auto 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.back {
  text-decoration: none;
  color: #111;
  font-weight: 600;
}
.legal-card {
  max-width: 720px;
  margin: 0 auto;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 1rem;
  padding: 1.25rem;
}
h1 {
  margin-top: 0;
  font-family: var(--font-display, inherit);
}
.muted {
  color: #6b7280;
}
.btn {
  display: inline-flex;
  margin-top: 0.75rem;
}
</style>
