<script setup lang="ts">
import { PROJECT_LINKS } from '../config/links'
const base = import.meta.env.BASE_URL
</script>

<template>
  <div>
    <img :src="`${base}qr-repo.svg`" alt="Código QR del repositorio">
    <p>El código, los modelos y los datos</p>
    <p class="links"><a :href="PROJECT_LINKS.web">Página web</a><a v-if="PROJECT_LINKS.powerBi" :href="PROJECT_LINKS.powerBi">Power BI</a><a :href="`${PROJECT_LINKS.github}/actions`">Actions</a></p>
  </div>
</template>

<style scoped>
img { box-sizing: border-box; width: 232px; height: 232px; padding: 14px; border-radius: 12px; background: #fff; margin-bottom: 18px; }
p { font-size: 18px; color: var(--fg-2); }
.links { display: flex; gap: 18px; margin-top: 10px !important; }
</style>
