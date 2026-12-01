<script setup lang="ts">
/** Los 7,043 clientes del dataset, un punto por cliente. Se reordenan al entrar a la diapositiva.
 *  mode: "sea" (mezclados), "churn" (se fueron | se quedaron) o "segments" (los 4 grupos de K-Means). */
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { onSlideEnter, onSlideLeave } from '@slidev/client'
import project from '../data/project.json'
import { SEGMENT_COLORS } from '../config/facts'

type Mode = 'sea' | 'churn' | 'segments'
const props = withDefaults(
  defineProps<{ mode: Mode; from?: Mode; width: number; height: number; cell?: number; focus?: number | null; gap?: number }>(),
  { cell: 9, focus: null, gap: 40 },
)

const canvas = ref<HTMLCanvasElement>()
const people = [...project.customers].map((c) => {
  const code = c.charCodeAt(0) - 65
  return { segment: code >> 1, churned: code % 2 === 1 }
})
const ORDER = [...project.segments].sort((a, b) => b.rate - a.rate).map((s) => s.id)

function layout(mode: Mode) {
  const { width, height, cell } = props
  const xs = new Float32Array(people.length)
  const ys = new Float32Array(people.length)
  if (mode === 'sea') {
    const cols = Math.floor(width / cell)
    people.forEach((_, i) => { xs[i] = (i % cols) * cell; ys[i] = Math.floor(i / cols) * cell })
  } else if (mode === 'churn') {
    const rows = Math.floor(height / cell)
    const counts = { yes: 0, no: 0 }
    const start = Math.ceil(project.kpis.churned / rows) * cell + props.gap
    people.forEach((p, i) => {
      const n = p.churned ? counts.yes++ : counts.no++
      xs[i] = (p.churned ? 0 : start) + Math.floor(n / rows) * cell
      ys[i] = (n % rows) * cell
    })
  } else {
    const blockWidth = (width - 3 * props.gap) / 4
    const cols = Math.floor(blockWidth / cell)
    const next: Record<number, { yes: number; no: number }> = {}
    for (const s of project.segments) next[s.id] = { yes: 0, no: s.churned }
    people.forEach((p, i) => {
      const n = p.churned ? next[p.segment].yes++ : next[p.segment].no++
      xs[i] = ORDER.indexOf(p.segment) * (blockWidth + props.gap) + (n % cols) * cell
      ys[i] = height - cell - Math.floor(n / cols) * cell
    })
  }
  return { xs, ys }
}

const STAYED = '#5A5A74', CHURNED = '#F75E7A' // --mute y --high: el canvas no lee variables de CSS
function colorOf(p: { segment: number; churned: boolean }) {
  if (props.mode === 'segments') {
    const dim = props.focus !== null && props.focus !== p.segment
    if (dim) return p.churned ? STAYED : '#22222E'
    return p.churned ? SEGMENT_COLORS[p.segment] : `${SEGMENT_COLORS[p.segment]}66`
  }
  return p.churned ? CHURNED : STAYED
}

let frame = 0
function draw(a: ReturnType<typeof layout>, b: ReturnType<typeof layout>, progress: number) {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx) return
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  ctx.clearRect(0, 0, props.width, props.height)
  const size = props.cell - Math.max(1.5, props.cell * 0.24)
  people.forEach((p, i) => {
    const t = Math.min(1, Math.max(0, progress * 1.5 - ((i * 37) % 100) / 200))
    const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
    ctx.fillStyle = colorOf(p)
    ctx.fillRect(a.xs[i] + (b.xs[i] - a.xs[i]) * e, a.ys[i] + (b.ys[i] - a.ys[i]) * e, size, size)
  })
}

function settle() {
  cancelAnimationFrame(frame)
  const end = layout(props.mode)
  draw(end, end, 1)
}

function play() {
  if (!props.from || matchMedia('(prefers-reduced-motion: reduce)').matches) return settle()
  const a = layout(props.from)
  const b = layout(props.mode)
  let start = 0
  const tick = (now: number) => {
    start ||= now
    const progress = Math.min(1, (now - start) / 1500)
    draw(a, b, progress)
    if (progress < 1) frame = requestAnimationFrame(tick)
  }
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(tick)
}

onMounted(settle)
onSlideEnter(play)
onSlideLeave(settle)
watch(() => props.focus, settle)
onUnmounted(() => cancelAnimationFrame(frame))
</script>

<template>
  <canvas ref="canvas" :width="width * 2" :height="height * 2" :style="{ width: `${width}px`, height: `${height}px`, display: 'block' }"
    role="img" :aria-label="`${project.kpis.customers} clientes, un punto por cliente; ${project.kpis.churned} se fueron`" />
</template>
