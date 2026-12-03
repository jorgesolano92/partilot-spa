<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useLotteriesStore } from '@/stores/lotteries'

const lotteries = useLotteriesStore()
const expandedId = ref<number | null>(null)

onMounted(() => {
  void lotteries.load()
})

function toggle(id: number) {
  expandedId.value = expandedId.value === id ? null : id
}
</script>

<template>
  <section class="page stack">
    <div class="section-header">
      <h1 class="section-title">Sorteos</h1>
      <p class="section-subtitle">Resultados recientes para consultar desde tu zona de usuario.</p>
    </div>

    <p v-if="lotteries.loading" class="muted">Cargando sorteos…</p>
    <p v-else-if="lotteries.error" class="error">{{ lotteries.error }}</p>
    <p v-else-if="!lotteries.items.length" class="muted">No hay sorteos con resultados.</p>

    <ul v-else class="list">
      <li
        v-for="item in lotteries.items"
        :key="item.id"
        class="item card"
        :class="{ open: expandedId === item.id }"
      >
        <button type="button" class="item-btn" @click="toggle(item.id)">
          <strong>{{ item.name }}</strong>
          <span class="muted date">{{ item.dateLabel }}</span>
          <span class="prizes">1º {{ item.firstPrize }} · 2º {{ item.secondPrize }}</span>
        </button>
        <div v-if="expandedId === item.id && item.reintegros.length" class="extra muted">
          Reintegros: {{ item.reintegros.join(', ') }}
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.65rem;
}
.item {
  padding: 0;
  overflow: hidden;
}
.item-btn {
  width: 100%;
  border: 0;
  background: transparent;
  text-align: left;
  padding: 0.9rem 1rem;
  display: grid;
  gap: 0.2rem;
  cursor: pointer;
}
.date {
  font-size: 0.85rem;
}
.prizes {
  font-size: 0.9rem;
  font-weight: 600;
}
.extra {
  padding: 0 1rem 0.9rem;
  font-size: 0.85rem;
}
</style>
