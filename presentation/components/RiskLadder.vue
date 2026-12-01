<script setup lang="ts">
/** Cada paso suma una condición. Con cada clic aparece el siguiente. */
import project from '../data/project.json'
defineProps<{ step: number }>()
</script>

<template>
  <ol class="ladder">
    <li v-for="(s, i) in project.ladder" :key="s.label" :class="{ off: i > step }">
      <p class="rate" :class="{ last: i === 3 }">{{ s.rate.toFixed(1) }}%</p>
      <div class="waffle" role="img" :aria-label="`${Math.round(s.rate)} de cada 100 se fueron`"><i v-for="n in 100" :key="n" :class="{ on: n <= Math.round(s.rate) }" /></div>
      <p class="name">{{ s.label }}</p>
      <p class="note">{{ s.customers.toLocaleString('en-US') }} clientes</p>
    </li>
  </ol>
</template>

<style scoped>
.ladder { display: grid; grid-template-columns: repeat(4, 1fr); gap: 44px; margin: 0; padding: 0; list-style: none; }
.ladder li { margin: 0; transition: opacity .4s; }
.ladder li.off { opacity: 0; }
.rate { font: 700 62px/1 var(--display) !important; letter-spacing: -0.04em; margin-bottom: 16px !important; }
.rate.last { color: var(--high-text); }
.waffle { display: grid; grid-template-columns: repeat(10, 1fr); gap: 4px; width: 232px; }
.waffle i { aspect-ratio: 1; background: var(--mute); border-radius: 2px; }
.waffle i.on { background: var(--high); }
.name { margin-top: 18px !important; font-weight: 600; line-height: 1.25 !important; }
</style>
