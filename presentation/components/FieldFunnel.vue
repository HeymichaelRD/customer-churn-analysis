<script setup lang="ts">
/** De las 21 columnas del dataset a los 12 campos del modelo. */
const kept = ['gender', 'SeniorCitizen', 'Partner', 'Dependents', 'tenure', 'InternetService', 'Contract', 'PaperlessBilling', 'PaymentMethod', 'MonthlyCharges']
const groups = [
  { title: 'Fuera desde el inicio', note: 'Un código y la respuesta', fields: ['customerID', 'Churn'], out: true },
  { title: 'Fuera tras la comparación', note: 'Sin ellos sube el recall', fields: ['PhoneService', 'MultipleLines', 'TotalCharges'], out: true },
]
const merged = [
  { into: 'SecuritySupportCount', range: '0 a 4', fields: ['OnlineSecurity', 'OnlineBackup', 'DeviceProtection', 'TechSupport'] },
  { into: 'StreamingServicesCount', range: '0 a 2', fields: ['StreamingTV', 'StreamingMovies'] },
]
</script>

<template>
  <div class="funnel">
    <div>
      <h2>5 se quitan</h2>
      <div v-for="g in groups" :key="g.title" class="group">
        <p class="note">{{ g.note }}</p>
        <code v-for="f in g.fields" :key="f" class="out">{{ f }}</code>
      </div>
    </div>
    <div>
      <h2>6 se resumen en 2</h2>
      <div v-for="m in merged" :key="m.into" class="group">
        <code v-for="f in m.fields" :key="f">{{ f }}</code>
        <p class="into">se cuentan en <code class="strong">{{ m.into }}</code> {{ m.range }}</p>
      </div>
    </div>
    <div>
      <h2>10 quedan igual</h2>
      <div class="group"><code v-for="f in kept" :key="f">{{ f }}</code></div>
    </div>
  </div>
</template>

<style scoped>
.funnel { display: grid; grid-template-columns: 260px 1fr 320px; gap: 56px; margin-top: 18px; }
.group { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 30px; }
.group .note { width: 100%; }
.group > code { font-size: 18px; padding: 8px 12px; background: var(--surface); border: 1px solid var(--line); border-radius: 8px; }
.group > code.out { text-decoration: line-through; color: var(--fg-3); background: transparent; }
.into { width: 100%; font-size: 19px; color: var(--fg-2); margin-top: 4px !important; }
.strong { background: var(--accent-soft) !important; color: var(--accent-text) !important; font-weight: 600; }
</style>
