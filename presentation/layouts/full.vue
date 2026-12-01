<template>
  <div class="slidev-layout deck full"><slot /></div>
</template>

<style scoped>
.full { padding: 64px 72px !important; }
/* El brillo de la portada de la web */
.full::before {
  content: "";
  position: absolute;
  inset: 0;
  background:
    radial-gradient(52% 78% at 30% 46%, var(--glow-a), transparent 70%),
    radial-gradient(40% 62% at 80% 62%, var(--glow-b), transparent 70%);
}
</style>
