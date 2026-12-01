<script setup lang="ts">
/** Los 4 segmentos, con los 7,043 clientes. Haz clic en uno para destacarlo. */
import { computed, ref } from 'vue'
import project from '../data/project.json'
import { SEGMENT_COLORS } from '../config/facts'

const ordered = [...project.segments].sort((a, b) => b.rate - a.rate)
const focus = ref<number | null>(null)
const profile: Record<number, string> = {
  0: 'Llevan 63 meses (mediana) y pagan US$90.65. La mitad tiene contrato de dos años.',
  1: 'Todos con DSL. Llevan 14 meses (mediana) y el 74% paga mes a mes.',
  2: 'Todos con fibra óptica. Llevan 13 meses (mediana) y el 96% paga mes a mes.',
  3: 'Casi todos sin internet. Pagan US$20.15 al mes (mediana).',
}
const toggle = (id: number) => { focus.value = focus.value === id ? null : id }
const chosen = computed(() => project.segments.find((s) => s.id === focus.value))
</script>

<template>
  <div>
    <CustomerField mode="segments" from="churn" :width="1136" :height="214" :cell="5.6" :gap="32" :focus="focus" />
    <div class="labels">
      <button v-for="s in ordered" :key="s.id" type="button" :aria-pressed="focus === s.id" :class="{ dim: focus !== null && focus !== s.id }" @click="toggle(s.id)">
        <b><i :style="{ background: SEGMENT_COLORS[s.id] }" />{{ s.name }}</b>
        <span class="rate">{{ s.rate.toFixed(1) }}% se fue</span>
        <span class="count">{{ s.customers.toLocaleString('en-US') }} clientes</span>
      </button>
    </div>
    <p class="detail">
      <template v-if="chosen">{{ profile[chosen.id] }} Reúne el <strong>{{ chosen.churn_share }}%</strong> de todos los que se fueron.</template>
      <template v-else>Color intenso: se fue. Color suave: se quedó. <strong>Fibra en riesgo</strong> es el 27% de los clientes y el 58.5% de los que se fueron.</template>
    </p>
  </div>
</template>

<style scoped>
.labels { display: grid; grid-template-columns: repeat(4, 1fr); gap: 32px; margin-top: 12px; }
.labels button { border: 0; border-top: 1px solid var(--line); background: none; padding: 12px 0 0; text-align: left; cursor: pointer; font-family: var(--text); color: var(--fg); display: grid; gap: 2px; transition: opacity .3s; }
.labels button.dim { opacity: .45; }
.labels b { font-size: 20px; font-weight: 600; display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.labels b i { width: 14px; height: 14px; border-radius: 3px; flex: none; }
.rate { font: 700 30px/1.15 var(--display); letter-spacing: -0.03em; }
.count { font-size: 17px; color: var(--fg-3); }
.detail { margin-top: 20px !important; min-height: 60px; font-size: 20px; color: var(--fg-2); }
</style>
