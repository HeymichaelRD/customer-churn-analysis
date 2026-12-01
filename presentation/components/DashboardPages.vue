<script setup lang="ts">
import { DASHBOARD } from '../config/facts'
const base = import.meta.env.BASE_URL
</script>

<template>
  <div class="pages">
    <div v-for="(p, i) in DASHBOARD.pages" :key="p.name">
      <img v-if="p.image" :src="`${base}dashboard/${p.image}`" :alt="p.name">
      <p class="q">{{ p.question }}</p>
      <h2>{{ p.name }}</h2>
      <ul class="facts"><li v-for="item in p.items" :key="item">{{ item }}</li></ul>
      <p v-if="i === 2 && !DASHBOARD.riskPageReady" class="wip">En construcción</p>
    </div>
  </div>
</template>

<style scoped>
.pages { display: grid; grid-template-columns: repeat(3, 1fr); gap: 48px; }
img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; object-position: top; border: 1px solid var(--line); border-radius: 10px; margin-bottom: 16px; }
.q { font: 700 32px/1.12 var(--display) !important; letter-spacing: -0.03em; min-height: 74px; text-wrap: balance; }
h2 { color: var(--accent-text); font-size: 21px !important; margin: 12px 0 14px !important; }
.facts > li { font-size: 19px; padding: 11px 0; line-height: 1.35; }
.wip { display: inline-block; margin-top: 14px !important; padding: 4px 12px; border-radius: 8px; background: var(--medium-soft); color: var(--medium-text); font-size: 17px; font-weight: 600; }
</style>
