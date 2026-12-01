<script setup lang="ts">
/** F1 de los dos modelos en las mismas 5 divisiones de los datos. */
import project from '../data/project.json'

const MODELS = [
  { name: 'Regresión logística', color: 'var(--accent)' },
  { name: 'Random Forest', color: 'var(--medium)' },
]
const MIN = 0.59, MAX = 0.66, W = 640
const x = (v: number) => ((v - MIN) / (MAX - MIN)) * W
const rows = [...new Set(project.splits.map((s) => s.split))].map((split, i) => ({
  label: `División ${i + 1}`,
  values: MODELS.map((m) => project.splits.find((s) => s.split === split && s.model === m.name)!.f1),
}))
const means = MODELS.map((m) => (project.means as any)[m.name].f1_yes as number)
</script>

<template>
  <div>
    <div class="legend"><span v-for="m in MODELS" :key="m.name"><i :style="{ background: m.color }" />{{ m.name }}</span></div>
    <svg width="820" height="330" viewBox="0 0 820 330" role="img" aria-label="F1 de cada modelo en cinco divisiones de los datos">
      <g transform="translate(140 14)">
        <g v-for="t in [0.6, 0.62, 0.64, 0.66]" :key="t">
          <line :x1="x(t)" :x2="x(t)" y1="0" y2="284" stroke="var(--line)" />
          <text :x="x(t)" y="308" text-anchor="middle">{{ t.toFixed(2) }}</text>
        </g>
        <g v-for="(r, i) in rows" :key="r.label" :transform="`translate(0 ${18 + i * 44})`">
          <text x="-20" y="6" text-anchor="end">{{ r.label }}</text>
          <line :x1="x(r.values[0])" :x2="x(r.values[1])" y1="0" y2="0" stroke="var(--axis)" stroke-width="3" />
          <circle v-for="(v, j) in r.values" :key="j" :cx="x(v)" cy="0" r="9" :fill="MODELS[j].color" stroke="var(--bg)" stroke-width="2"><title>{{ MODELS[j].name }}: {{ v.toFixed(3) }}</title></circle>
        </g>
        <line x1="-140" :x2="W" y1="238" y2="238" stroke="var(--line)" />
        <text class="strong" x="-20" y="268" text-anchor="end">Promedio</text>
        <line :x1="x(means[0])" :x2="x(means[1])" y1="262" y2="262" stroke="var(--axis)" stroke-width="3" />
        <circle v-for="(v, j) in means" :key="j" :cx="x(v)" cy="262" r="11" :fill="MODELS[j].color" stroke="var(--bg)" stroke-width="2" />
        <text class="strong" :x="x(means[0]) + 20" y="268">{{ means[0].toFixed(3) }}</text>
        <text class="strong" :x="x(means[1]) - 20" y="268" text-anchor="end">{{ means[1].toFixed(3) }}</text>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.legend { display: flex; gap: 28px; font-size: 19px; color: var(--fg-2); margin-bottom: 14px; }
.legend i { display: inline-block; width: 15px; height: 15px; border-radius: 50%; margin-right: 8px; vertical-align: -1px; }
text { font: 17px var(--text); fill: var(--fg-3); }
text.strong { font-weight: 650; font-size: 19px; fill: var(--fg); }
</style>
