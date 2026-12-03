<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <div class="app-tab-view">
    <RouterLink class="tutorial-banner" :to="{ name: 'usuario-digitalizar' }">
      <img src="/web/app-icons/play.png" alt="" width="34" height="34" />
      <strong>¿Primera vez aquí?</strong>
      <span>Mira nuestros tutoriales y descubre lo que tiene <strong>PARTILOT</strong> para ti</span>
    </RouterLink>

    <div class="home-tiles-grid">
      <RouterLink class="home-tile home-tile--cartera" :to="{ name: 'usuario' }">
        <strong>Cartera</strong>
        <span>Gestiona tus participaciones</span>
        <img src="/web/app-icons/cartera.png" alt="" width="86" height="86" />
      </RouterLink>
      <RouterLink class="home-tile home-tile--escaner" :to="{ name: 'usuario-digitalizar' }">
        <strong>Escáner</strong>
        <span>Comprueba si hay premio en tus participaciones</span>
        <img src="/web/app-icons/escaner.png" alt="" width="86" height="86" />
      </RouterLink>
    </div>

    <RouterLink class="home-tile home-tile--social" to="/#ecosistema">
      <div>
        <strong>Lotería Social</strong>
        <span>Adquiere participaciones de nuestras entidades colaboradoras de toda España.</span>
      </div>
      <img src="/web/app-icons/loteria_social.png" alt="" width="110" height="76" />
    </RouterLink>
  </div>
</template>
