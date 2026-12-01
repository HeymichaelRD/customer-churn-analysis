<script setup lang="ts">
/** Cliente 9305-CDSKC del dataset: las respuestas de POST /predict y POST /recommendations. */
import { computed, ref } from 'vue'
const actions = [
  { name: 'Como está hoy', p: 75, note: 'Riesgo alto. En los datos, se fue.' },
  { name: 'Pago automático con tarjeta', p: 67, note: 'Baja 8 puntos. Sigue en riesgo alto.' },
  { name: 'Contrato de un año', p: 60, note: 'Baja 15 puntos. Sigue en riesgo alto.' },
  { name: 'Contrato de dos años', p: 43, note: 'Baja 32 puntos. Pasa a riesgo medio.' },
]
const selected = ref(0)
const now = computed(() => actions[selected.value])
const tone = computed(() => (now.value.p >= 60 ? 'var(--high)' : now.value.p >= 32.5 ? 'var(--medium)' : 'var(--low)'))
const LENGTH = 2 * Math.PI * 120
const facts = [['Contrato', 'Mes a mes'], ['Antigüedad', '8 meses'], ['Internet', 'Fibra óptica'], ['Pago', 'Cheque electrónico'], ['Cargo mensual', 'US$99.65']]
</script>

<template>
  <div class="case">
    <div>
      <h2>Cliente 9305-CDSKC</h2>
      <dl><div v-for="[k, v] in facts" :key="k"><dt>{{ k }}</dt><dd>{{ v }}</dd></div></dl>
    </div>
    <div class="dial">
      <svg width="290" height="290" viewBox="0 0 290 290" aria-hidden="true">
        <circle cx="145" cy="145" r="120" fill="none" stroke="var(--fill)" stroke-width="26" />
        <circle cx="145" cy="145" r="120" fill="none" :stroke="tone" stroke-width="26" stroke-linecap="round" transform="rotate(-90 145 145)" :stroke-dasharray="LENGTH" :stroke-dashoffset="LENGTH * (1 - now.p / 100)" class="arc" />
      </svg>
      <p><b>{{ now.p }}%</b>de irse</p>
    </div>
    <div>
      <h2>Qué pasaría si</h2>
      <button v-for="(a, i) in actions" :key="a.name" type="button" :aria-pressed="i === selected" @click="selected = i"><span>{{ a.name }}</span><b>{{ a.p }}%</b></button>
      <p class="note">{{ now.note }}</p>
    </div>
  </div>
</template>

<style scoped>
.case { display: grid; grid-template-columns: 300px 320px 1fr; gap: 56px; align-items: center; }
dl { margin: 0; }
dl div { display: flex; justify-content: space-between; padding: 12px 0; border-top: 1px solid var(--line); font-size: 19px; }
dt { color: var(--fg-3); } dd { margin: 0; font-weight: 600; }
.dial { position: relative; display: grid; place-items: center; }
.dial p { position: absolute; text-align: center; color: var(--fg-2); line-height: 1.2 !important; }
.dial b { display: block; font: 700 78px/1 var(--display); letter-spacing: -0.045em; color: var(--fg); }
.arc { transition: stroke-dashoffset .6s cubic-bezier(.25,.8,.25,1), stroke .3s; }
button { display: flex; justify-content: space-between; width: 100%; padding: 14px 18px; margin-bottom: 8px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); font: 500 20px/1.2 var(--text); color: var(--fg); cursor: pointer; }
button[aria-pressed="true"] { border: 2px solid var(--accent); padding: 13px 17px; }
.note { margin-top: 14px !important; min-height: 52px; }
</style>
