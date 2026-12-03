<script setup lang="ts">
import { RouterView } from 'vue-router'
</script>

<template>
  <div class="web-app-layout is-guest">
    <aside class="side-rail side-rail--left" aria-hidden="true" />
    <main class="mobile-stage" aria-label="Acceso Partilot">
      <RouterView />
    </main>
    <aside class="side-rail side-rail--right" aria-hidden="true" />
  </div>
</template>
