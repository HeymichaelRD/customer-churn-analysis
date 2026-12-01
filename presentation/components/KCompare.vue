<script setup lang="ts">
/** Por qué k = 4: separación de los grupos (silueta) y tamaño del más pequeño. */
import project from '../data/project.json'

const W = 470, H = 250
const x = (k: number) => 44 + ((k - 2) / 6) * (W - 64)
const charts = [
  { key: 'silhouette' as const, title: 'Separación de los grupos (silueta)', max: 0.5, ticks: [0, 0.25, 0.5], text: (v: number) => v.toFixed(2) },
  { key: 'min_pct' as const, title: 'Tamaño del grupo más pequeño', max: 50, ticks: [0, 25, 50], text: (v: number) => `${v.toFixed(0)}%` },
]
const series = [
  { name: 'K-Means', color: 'var(--accent)' },
  { name: 'Gaussian Mixture', color: '#7C7C94' },
]
const points = (algorithm: string) => project.k_values.filter((p) => p.algorithm === algorithm)
</script>

<template>
  <div>
    <div class="legend"><span v-for="s in series" :key="s.name"><i :style="{ background: s.color }" />{{ s.name }}</span></div>
    <div class="pair">
      <figure v-for="c in charts" :key="c.key">
        <figcaption>{{ c.title }}</figcaption>
        <svg :width="W" :height="H + 34" :viewBox="`0 0 ${W} ${H + 34}`" role="img" :aria-label="c.title">
          <g v-for="t in c.ticks" :key="t">
            <line x1="44" :x2="W" :y1="H - (t / c.max) * (H - 14)" :y2="H - (t / c.max) * (H - 14)" stroke="var(--line)" />
            <text x="36" :y="H - (t / c.max) * (H - 14) + 5" text-anchor="end">{{ c.text(t) }}</text>
          </g>
          <line :x1="x(4)" :x2="x(4)" y1="8" :y2="H" stroke="var(--fg)" stroke-width="1" opacity=".35" />
          <g v-for="s in [...series].reverse()" :key="s.name">
            <polyline :points="points(s.name).map((p) => `${x(p.k)},${H - (p[c.key] / c.max) * (H - 14)}`).join(' ')" fill="none" :stroke="s.color" stroke-width="2.5" stroke-linejoin="round" />
            <circle v-for="p in points(s.name)" :key="p.k" :cx="x(p.k)" :cy="H - (p[c.key] / c.max) * (H - 14)" r="5" :fill="s.color" stroke="var(--bg)" stroke-width="2"><title>{{ s.name }}, k = {{ p.k }}: {{ p[c.key] }}</title></circle>
          </g>
          <text v-for="k in [2, 3, 4, 5, 6, 7, 8]" :key="k" :x="x(k)" :y="H + 24" text-anchor="middle" :class="{ on: k === 4 }">{{ k === 4 ? 'k = 4' : k }}</text>
          <text class="val" :x="x(4) + (c.key === 'silhouette' ? -10 : 10)" :text-anchor="c.key === 'silhouette' ? 'end' : 'start'" :y="H - (points('K-Means')[2][c.key] / c.max) * (H - 14) - 16">{{ c.key === 'silhouette' ? '0.396' : '21.7%' }}</text>
        </svg>
      </figure>
    </div>
  </div>
</template>

<style scoped>
.legend { display: flex; gap: 28px; font-size: 18px; color: var(--fg-2); }
.legend i { display: inline-block; width: 22px; height: 4px; border-radius: 2px; margin-right: 8px; vertical-align: middle; }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: 72px; margin-top: 18px; }
figure { margin: 0; }
figcaption { font-size: 20px; font-weight: 600; margin-bottom: 12px; }
text { font: 16px var(--text); fill: var(--fg-3); }
text.on { fill: var(--fg); font-weight: 650; }
text.val { font: 700 22px var(--display); fill: var(--fg); }
</style>
