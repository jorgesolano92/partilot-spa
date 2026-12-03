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
  <section class="app-tab-view app-sheet-view">
    <div class="sorteos-sheet-head">
      <div class="cartera-sheet-head" style="margin-bottom: 0">
        <div class="cartera-title-line">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l2.4 2.4 3.4-.5.5 3.4L20.7 9.7l-1.5 3 1.5 3-2.4 2.4-.5 3.4-3.4-.5L12 22l-2.4-2.4-3.4.5-.5-3.4L3.3 14.3l1.5-3-1.5-3 2.4-2.4.5-3.4 3.4.5Z"/><path d="m9 12 2 2 4-4"/></svg>
          <h2>Resultados</h2>
        </div>
        <p>Todos los sorteos en un vistazo</p>
      </div>
      <div class="loteria-nacional-badge" aria-label="Lotería Nacional">
        <img src="/web/app-icons/lottery-blue.svg" alt="" width="28" height="28" />
        <span>Lotería<br />Nacional</span>
      </div>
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
