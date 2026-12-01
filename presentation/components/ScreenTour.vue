<script setup lang="ts">
import { computed, ref } from 'vue'
const pages = [
  { id: 'index', name: 'Inicio', text: 'El problema y los 7,043 clientes, con un caso real.' },
  { id: 'predict', name: 'Predecir', text: 'Cambias un dato y el riesgo se recalcula al instante.' },
  { id: 'batch', name: 'Por lotes', text: 'Subes un CSV y sale a quién llamar primero.' },
  { id: 'insights', name: 'Hallazgos', text: 'Con qué se relaciona el abandono y los 4 segmentos.' },
  { id: 'about', name: 'Sobre el proyecto', text: 'Qué modelos usamos, qué tan bien predicen y sus límites.' },
]
const selected = ref(1)
const page = computed(() => pages[selected.value])
const base = import.meta.env.BASE_URL
</script>

<template>
  <div class="tour">
    <ul>
      <li v-for="(p, i) in pages" :key="p.id"><button type="button" :aria-pressed="i === selected" @click="selected = i"><b>{{ p.name }}</b><span>{{ p.text }}</span></button></li>
    </ul>
    <img :src="`${base}shots/${page.id}.webp`" :alt="`Página ${page.name}`">
  </div>
</template>

<style scoped>
.tour { display: grid; grid-template-columns: 350px 1fr; gap: 40px; align-items: start; }
.tour button { width: 100%; border: 0; border-left: 4px solid var(--line); background: none; padding: 8px 0 8px 18px; text-align: left; cursor: pointer; font: 400 18px/1.32 var(--text); color: var(--fg-2); margin-bottom: 8px; }
.tour button b { display: block; font: 650 22px/1.2 var(--display); color: var(--fg); }
.tour button[aria-pressed="true"] { border-color: var(--accent); }
.tour img { width: 100%; aspect-ratio: 1280 / 800; object-fit: cover; object-position: top; border: 1px solid var(--mute); border-radius: 12px; }
</style>
