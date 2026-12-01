<script setup lang="ts">
/** El recorrido completo: qué entrega cada equipo y a quién. */
const boxes = [
  { x: 0, y: 176, w: 152, team: '', name: 'Kaggle', text: '7,043 clientes' },
  { x: 200, y: 176, w: 192, team: 'Limpieza y EDA', name: 'Datos limpios', text: 'y 5 hallazgos' },
  { x: 440, y: 176, w: 218, team: 'Modelos', name: 'Dos modelos', text: 'K-Means, después churn' },
  { x: 714, y: 0, w: 208, team: 'API y Web', name: 'API y página', text: '9 rutas, 5 páginas' },
  { x: 440, y: 352, w: 218, team: 'RPA', name: 'Robot', text: 'valida y actualiza' },
  { x: 714, y: 352, w: 208, team: 'API y Web', name: 'GitHub Actions', text: 'lo ejecuta cada lunes' },
  { x: 978, y: 352, w: 158, team: '', name: 'rpa-data', text: 'CSV publicado' },
  { x: 978, y: 176, w: 158, team: 'Power BI', name: 'Dashboard', text: '3 páginas' },
]
const arrows = [
  'M152 231 H192', 'M392 231 H432', 'M658 215 C 700 215 672 55 706 55',
  'M549 286 V344', 'M658 407 H706', 'M922 407 H970', 'M1057 352 V294',
  'M76 286 C 76 390 200 407 432 407', 'M658 241 H970',
]
</script>

<template>
  <div class="map">
    <svg width="1136" height="464" viewBox="0 0 1136 464" aria-hidden="true">
      <defs><marker id="tip" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M1 1 L8 5 L1 9" fill="none" stroke="var(--axis)" stroke-width="1.6" /></marker></defs>
      <path v-for="d in arrows" :key="d" :d="d" fill="none" stroke="var(--axis)" stroke-width="2" marker-end="url(#tip)" />
    </svg>
    <div v-for="b in boxes" :key="b.name" class="box" :class="{ ours: b.team === 'API y Web', plain: !b.team }" :style="{ left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px` }">
      <small v-if="b.team">{{ b.team }}</small>
      <b>{{ b.name }}</b>
      <span>{{ b.text }}</span>
    </div>
  </div>
</template>

<style scoped>
.map { position: relative; width: 1136px; height: 464px; }
.map svg { position: absolute; inset: 0; }
.box { position: absolute; box-sizing: border-box; height: 110px; padding: 8px 16px; border-radius: 12px; background: var(--surface); border: 1px solid var(--line); display: flex; flex-direction: column; justify-content: center; line-height: 1.22; }
.box.plain { background: transparent; border: 1.5px solid var(--mute); }
.box.ours { border: 2px solid var(--accent); }
.box small { font-size: 16px; color: var(--accent-text); font-weight: 550; }
.box b { font: 650 24px/1.25 var(--display); letter-spacing: -0.015em; }
.box span { font-size: 16px; color: var(--fg-2); }
</style>
