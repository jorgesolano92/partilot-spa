<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <section class="app-screen app-screen--welcome">
    <div class="welcome-spacer" />
    <div class="welcome-brand">
      <img src="/web/svg/logo.svg" alt="" class="welcome-isotipo" width="110" height="55" />
      <div class="welcome-wordmark">PARTI<span>LOT</span></div>
    </div>
    <div class="welcome-actions">
      <RouterLink :to="{ name: 'login' }" class="pill-btn pill-btn--dark">Accede</RouterLink>
      <RouterLink :to="{ name: 'registro' }" class="pill-btn pill-btn--white">Regístrate</RouterLink>
    </div>
  </section>
</template>
