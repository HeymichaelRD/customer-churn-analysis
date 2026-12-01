<script setup lang="ts">
/** El examen final: 1,409 clientes que el modelo no vio. */
import project from '../data/project.json'
const { tp, fn, fp } = project.holdout
const rows = [
  { title: `De los ${tp + fn} que se fueron`, good: tp, bad: fn, goodText: 'detectados', badText: 'se escaparon', metric: `Recall ${(project.holdout.recall * 100).toFixed(1)}%`, total: tp + fn },
  { title: `De las ${tp + fp} alertas del modelo`, good: tp, bad: fp, goodText: 'se fueron de verdad', badText: 'falsas alarmas', metric: `Precisión ${(project.holdout.precision * 100).toFixed(1)}%`, total: tp + fp },
]
</script>

<template>
  <div class="rows">
    <div v-for="r in rows" :key="r.title">
      <p class="head"><b>{{ r.title }}</b><span>{{ r.metric }}</span></p>
      <div class="bar" :style="{ width: `${(r.total / 532) * 100}%` }">
        <i class="good" :style="{ flex: r.good }"><b>{{ r.good }}</b> {{ r.goodText }}</i>
        <i class="bad" :style="{ flex: r.bad }"><b>{{ r.bad }}</b> {{ r.badText }}</i>
      </div>
    </div>
  </div>
</template>

<style scoped>
.rows { display: grid; gap: 36px; }
.head { display: flex; justify-content: space-between; margin-bottom: 12px !important; }
.head b { font-weight: 600; }
.head span { color: var(--fg-2); }
.bar { display: flex; gap: 2px; height: 72px; }
.bar i { display: flex; align-items: center; gap: 8px; padding-left: 18px; font-style: normal; font-size: 19px; border-radius: 4px; white-space: nowrap; }
.bar b { font: 700 30px/1 var(--display); }
.good { background: var(--accent); color: var(--on-accent); }
.bad { background: var(--fill); color: var(--fg); }
</style>
