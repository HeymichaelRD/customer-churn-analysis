<script setup lang="ts">
const steps = [
  ['Descarga', 'De Kaggle, con 3 intentos'],
  ['Valida', 'Columnas, códigos, rangos y coherencia'],
  ['Prepara', 'Limpia y agrega segmento y probabilidad'],
  ['Guarda', 'Reemplaza el CSV solo si todo salió bien'],
  ['Anota', 'Una línea en la bitácora, también si falla'],
]
const rejected = [
  ['Llegan 1,100 de 7,043 clientes', 'Falta más del 10%'],
  ['Un cliente sin customerID', 'Código obligatorio'],
  ['Un cargo mensual de US$99,999', 'Fuera de 0.01 a 500'],
  ['Sin internet, pero con soporte técnico', 'No es coherente'],
  ['Kaggle no responde', '3 intentos y conserva el CSV anterior'],
]
</script>

<template>
  <div>
    <ol class="steps"><li v-for="([name, text], i) in steps" :key="name"><b><i>{{ i + 1 }}</i>{{ name }}</b><span>{{ text }}</span></li></ol>
    <p class="lead">Lo probamos con fallos. En todos, el CSV anterior queda intacto:</p>
    <ul class="facts"><li v-for="[what, why] in rejected" :key="what"><span>{{ what }}</span><span class="why">{{ why }}</span></li></ul>
  </div>
</template>

<style scoped>
.steps { display: grid; grid-template-columns: repeat(5, 1fr); gap: 24px; margin: 0; padding: 0; list-style: none; }
.steps li { margin: 0; line-height: 1.35; }
.steps b { display: flex; align-items: center; gap: 10px; font: 650 24px/1.2 var(--display); }
.steps i { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: var(--accent); color: var(--on-accent); font: 650 18px/1 var(--text); }
.steps span { display: block; margin-top: 8px; font-size: 18px; color: var(--fg-2); }
.lead { margin: 30px 0 10px !important; font-weight: 600; }
.facts > li { display: flex; justify-content: space-between; padding: 9px 0; font-size: 20px; }
.why { color: var(--high-text); font-weight: 550; }
</style>
