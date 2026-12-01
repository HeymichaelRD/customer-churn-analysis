<script setup lang="ts">
/** La primera ejecución real de "Robot RPA", con los segundos de cada paso. */
import { FACTS } from '../config/facts'
const steps = [
  ['Descargar el repo', 2], ['Instalar Python', 2], ['Instalar las librerías', 42],
  ['Traer la última versión publicada', 0], ['Ejecutar el robot', 3], ['Publicar en rpa-data', 2],
] as const
</script>

<template>
  <div>
    <p class="file">Primera ejecución, {{ FACTS.run.date }}</p>
    <ul class="facts">
      <li v-for="[name, s] in steps" :key="name"><svg width="22" height="22" viewBox="0 0 22 22" aria-label="Correcto"><circle cx="11" cy="11" r="11" fill="var(--low)" /><path d="M6 11.5 L9.6 15 L16 7.8" fill="none" stroke="var(--on-accent)" stroke-width="2.4" /></svg><span>{{ name }}</span><em>{{ s < 1 ? 'menos de 1 s' : `${s} s` }}</em></li>
    </ul>
    <p class="note">{{ FACTS.run.seconds }} segundos en total, {{ FACTS.run.rows.toLocaleString('en-US') }} clientes publicados, nadie frente a la computadora.</p>
  </div>
</template>

<style scoped>
.facts > li { display: flex; align-items: center; gap: 14px; padding: 10px 0; font-size: 20px; }
em { margin-left: auto; font-style: normal; color: var(--fg-3); font-variant-numeric: tabular-nums; }
svg { flex: none; }
.note { margin-top: 18px !important; }
</style>
