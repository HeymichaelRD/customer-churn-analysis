<script setup lang="ts">
/** Mueve el umbral y mira qué cambia. Predicciones out-of-fold de los 7,043 clientes. */
import { computed, ref } from 'vue'
import project from '../data/project.json'

const OFFICIAL = project.holdout.threshold
const index = ref(project.thresholds.findIndex((t) => t.t === OFFICIAL))
const now = computed(() => project.thresholds[index.value])
const W = 1136, H = 236
const step = W / 40
const max = Math.max(...project.histogram.map((b) => b.stay + b.churn))
const y = (n: number) => (n / max) * (H - 4)
const recall = computed(() => now.value.tp / (now.value.tp + now.value.fn))
const precision = computed(() => now.value.tp / (now.value.tp + now.value.fp))
const pct = (v: number) => `${(v * 100).toFixed(0)}%`
const release = (e: Event) => (e.target as HTMLElement).blur() // así las flechas vuelven a pasar diapositivas
</script>

<template>
  <div>
    <div class="legend"><span><i style="background: var(--high)" />Se fue</span><span><i style="background: var(--mute)" />Se quedó</span><em>Cada columna: clientes con esa probabilidad de irse</em></div>
    <svg :width="W" :height="H + 2" :viewBox="`0 0 ${W} ${H + 2}`" role="img" aria-label="Clientes por probabilidad de irse">
      <rect :x="now.t * W" y="0" :width="W - now.t * W" :height="H" fill="var(--accent)" opacity=".14" />
      <g v-for="(b, i) in project.histogram" :key="i">
        <rect :x="i * step + 2" :y="H - y(b.churn)" :width="step - 4" :height="y(b.churn)" fill="var(--high)" />
        <rect v-if="b.stay" :x="i * step + 2" :y="H - y(b.churn) - y(b.stay) - (b.churn ? 2 : 0)" :width="step - 4" :height="y(b.stay)" fill="var(--mute)" />
      </g>
      <line :x1="now.t * W" :x2="now.t * W" y1="0" :y2="H" stroke="var(--accent)" stroke-width="3" />
      <line x1="0" :x2="W" :y1="H" :y2="H" stroke="var(--axis)" />
    </svg>
    <input v-model.number="index" type="range" min="0" :max="project.thresholds.length - 1" aria-label="Umbral" :style="{ marginLeft: `${0.05 * W - 11}px`, width: `${0.85 * W + 22}px` }" @change="release" @pointerup="release">
    <div class="result">
      <p><b>{{ (now.t * 100).toFixed(1) }}%</b>umbral{{ now.t === OFFICIAL ? ' oficial' : '' }}</p>
      <p><b>{{ (now.tp + now.fp).toLocaleString('en-US') }}</b>clientes por llamar</p>
      <p><b>{{ pct(recall) }}</b>de los que se van, detectados</p>
      <p><b>{{ pct(precision) }}</b>de las alertas aciertan</p>
    </div>
  </div>
</template>

<style scoped>
.legend { display: flex; gap: 26px; font-size: 18px; color: var(--fg-2); margin-bottom: 8px; }
.legend i { display: inline-block; width: 14px; height: 14px; border-radius: 3px; margin-right: 8px; vertical-align: -1px; }
.legend em { margin-left: auto; font-style: normal; color: var(--fg-3); }
svg { display: block; }
input { display: block; margin-top: 6px; accent-color: var(--accent); height: 22px; cursor: grab; }
.result { display: grid; grid-template-columns: .8fr 1fr 1.25fr 1fr; gap: 24px; margin-top: 26px; }
.result p { border-top: 1px solid var(--line); padding-top: 12px; font-size: 18px; color: var(--fg-2); line-height: 1.3 !important; }
.result b { display: block; font: 700 46px/1 var(--display); letter-spacing: -0.035em; color: var(--fg); margin-bottom: 4px; font-variant-numeric: tabular-nums; }
</style>
