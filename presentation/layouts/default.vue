<script setup lang="ts">
import { computed } from 'vue'
import { useSlideContext } from '@slidev/client'
import { TEAMS } from '../config/facts'

const { $frontmatter, $page, $nav } = useSlideContext()
const current = computed(() => TEAMS.findIndex((t) => t.id === $frontmatter?.team))
const people = computed(() => ($frontmatter?.opens ? TEAMS[current.value]?.people : ''))
</script>

<template>
  <div class="slidev-layout deck">
    <p v-if="people" class="people">{{ /,| y /.test(people) ? 'Presentan' : 'Presenta' }} {{ people }}</p>
    <slot />
    <footer class="rail">
      <ol>
        <li v-for="(team, i) in TEAMS" :key="team.id" :class="{ now: i === current, done: i < current || $frontmatter?.after }">
          {{ team.name }}
        </li>
      </ol>
      <span>{{ $page }} de {{ $nav.total }}</span>
    </footer>
  </div>
</template>

<style scoped>
.people { margin-bottom: 8px !important; font-size: 19px; color: var(--accent-text); font-weight: 550; }
.rail { position: absolute; left: 72px; right: 72px; bottom: 26px; display: flex; align-items: end; gap: 40px; font-size: 16px; color: var(--fg-3); }
.rail ol { flex: 1; display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin: 0; padding: 0; list-style: none; }
.rail li { margin: 0; padding-top: 8px; border-top: 3px solid var(--line); line-height: 1.2; }
.rail li.done { border-color: var(--mute); }
.rail li.now { border-color: var(--accent); color: var(--fg); font-weight: 600; }
.rail span { min-width: 72px; text-align: right; font-variant-numeric: tabular-nums; }
</style>
