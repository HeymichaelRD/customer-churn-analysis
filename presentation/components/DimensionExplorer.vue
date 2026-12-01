<script setup lang="ts">
/** Tasa de abandono por criterio. Se puede cambiar de criterio en vivo. */
import { computed, ref } from 'vue'
import project from '../data/project.json'

const selected = ref(0)
const average = project.kpis.rate
const groups = computed(() => project.dimensions[selected.value].groups)
const factor = computed(() => {
  const rates = groups.value.map((g) => g.rate)
  return (Math.max(...rates) / Math.min(...rates)).toFixed(0)
})
const SCALE = 60
</script>

<template>
  <div>
    <div class="tabs">
      <button v-for="(d, i) in project.dimensions" :key="d.name" type="button" :aria-pressed="i === selected" @click="selected = i">{{ d.name }}</button>
    </div>
    <div class="chart" :style="{ minHeight: '270px', alignContent: 'start' }">
      <div class="avg" :style="{ '--n': groups.length, left: `calc(250px + (100% - 250px - 170px) * ${average / SCALE})` }"><span>Promedio {{ average }}%</span></div>
      <div v-for="g in groups" :key="g.label" class="row" :title="`${g.churned.toLocaleString('en-US')} de ${g.customers.toLocaleString('en-US')} clientes`">
        <span class="label">{{ g.label }}</span>
        <span class="track"><i :class="{ up: g.rate > average }" :style="{ width: `${(g.rate / SCALE) * 100}%` }" /></span>
        <span class="value"><b>{{ g.rate.toFixed(1) }}%</b> de {{ g.customers.toLocaleString('en-US') }}</span>
      </div>
    </div>
    <p class="note">Entre el grupo que más se va y el que menos hay <strong>{{ factor }} veces</strong> de diferencia. Es una relación, no una causa.</p>
  </div>
</template>

<style scoped>
.chart { position: relative; margin: 56px 0 34px; display: grid; gap: 28px; padding: 18px 0 8px; }
.row { display: grid; grid-template-columns: 250px 1fr 170px; align-items: center; }
.label { font-size: 22px; line-height: 31px; }
.track i { display: block; height: 24px; border-radius: 0 4px 4px 0; background: var(--low); transition: width .5s cubic-bezier(.25,.8,.25,1); }
.track i.up { background: var(--high); }
.value { padding-left: 14px; font-size: 18px; color: var(--fg-3); white-space: nowrap; font-variant-numeric: tabular-nums; }
.value b { font-size: 22px; color: var(--fg); }
.avg { position: absolute; top: 0; height: calc(var(--n) * 59px - 4px); width: 1px; background: var(--axis); }
.avg span { position: absolute; top: -22px; left: -60px; width: 120px; text-align: center; font-size: 16px; color: var(--fg-3); white-space: nowrap; }
</style>
