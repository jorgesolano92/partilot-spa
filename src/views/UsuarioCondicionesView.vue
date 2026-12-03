<script setup lang="ts">
import { ref } from 'vue'

type Doc = 'terminos' | 'privacidad' | 'aviso'
const doc = ref<Doc>('terminos')
</script>

<template>
  <div class="app-tab-view app-sheet-view condiciones-tab-view">
    <div class="condiciones-layout">
      <div class="condiciones-header">
        <h1 class="condiciones-page-title">Información legal</h1>
        <p class="condiciones-page-intro">Selecciona un documento para leer el contenido completo.</p>

        <div class="legal-tabs" role="tablist">
          <button type="button" class="legal-tab" :class="{ active: doc === 'terminos' }" @click="doc = 'terminos'">
            Términos y condiciones
          </button>
          <button type="button" class="legal-tab" :class="{ active: doc === 'privacidad' }" @click="doc = 'privacidad'">
            Política de privacidad
          </button>
          <button type="button" class="legal-tab" :class="{ active: doc === 'aviso' }" @click="doc = 'aviso'">
            Aviso legal
          </button>
        </div>
      </div>

      <div class="legal-doc-shell">
        <div class="legal-doc-viewer">
          <template v-if="doc === 'terminos'">
            <h2>Términos y condiciones</h2>
            <p>
              El uso de la Zona de Usuario de Partilot implica la aceptación de las condiciones de servicio,
              privacidad y normas de juego responsable aplicables a la comprobación, digitalización y gestión
              de participaciones.
            </p>
            <ul>
              <li>Debes ser mayor de edad para registrarte y operar en la plataforma.</li>
              <li>Los premios se gestionan según el escrutinio oficial y la normativa fiscal vigente.</li>
              <li>Las donaciones y códigos de recarga siguen las reglas de la entidad/administración emisora.</li>
            </ul>
          </template>
          <template v-else-if="doc === 'privacidad'">
            <h2>Política de privacidad</h2>
            <p>
              Tratamos tus datos para prestar el servicio de cartera digital, comprobación de premios y
              cobros/donaciones. Solo compartimos información con los proveedores necesarios para operar
              la plataforma.
            </p>
            <p>Puedes ejercer tus derechos de acceso, rectificación y supresión contactando con soporte.</p>
          </template>
          <template v-else>
            <h2>Aviso legal</h2>
            <p>
              Partilot es una plataforma de gestión de participaciones. La información de sorteos se basa
              en fuentes oficiales. El contenido de esta zona de usuario tiene carácter informativo y de
              gestión para el titular de la cuenta.
            </p>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
