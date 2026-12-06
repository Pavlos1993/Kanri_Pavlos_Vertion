<template>
  <Teleport to="body">
    <canvas ref="canvas" class="kanri-celebration-canvas" hidden aria-hidden="true" />
  </Teleport>
</template>

<script setup lang="ts">
import type { ListCelebration } from "@/types/kanban-types";

const reducedMotion = usePreferredReducedMotion();

const canvas = ref<HTMLCanvasElement | null>(null);
let frame = 0;
const colors = ["#fcd34d", "#fda4af", "#93c5fd", "#86efac", "#c4b5fd", "#fb923c"];

function stop() {
  cancelAnimationFrame(frame);
  if (canvas.value) canvas.value.hidden = true;
}

function play(effect: ListCelebration, point?: { x: number; y: number }) {
  stop();
  const gentle = reducedMotion.value === "reduce";
  const surface = canvas.value;
  if (!surface) return;
  const drawingContext = surface.getContext("2d");
  if (!drawingContext) return;
  const context = drawingContext;

  const width = Math.min(window.innerWidth, gentle ? 220 : 460);
  const height = Math.min(window.innerHeight, gentle ? 220 : 480);
  const scale = Math.min(window.devicePixelRatio || 1, 1.5);
  const left = Math.max(0, Math.min(window.innerWidth - width, (point?.x ?? window.innerWidth / 2) - width / 2));
  const top = Math.max(0, Math.min(window.innerHeight - height, (point?.y ?? window.innerHeight / 2) - height / 2));
  const x = width / 2;
  const y = height / 2;
  surface.style.left = `${left}px`;
  surface.style.top = `${top}px`;
  surface.style.width = `${width}px`;
  surface.style.height = `${height}px`;
  surface.width = Math.round(width * scale);
  surface.height = Math.round(height * scale);
  context.setTransform(scale, 0, 0, scale, 0, 0);
  surface.hidden = false;

  const fireworks = effect === "fireworks";
  const particles = Array.from({ length: gentle ? 16 : fireworks ? 30 : 26 }, (_, index) => {
    const angle = fireworks
      ? index * 2.39996
      : (index % 2 ? 0 : -Math.PI) + (index % 2 ? -1 : 1) * (0.25 + Math.random() * 0.85);
    const distance = gentle ? 35 + Math.random() * 55 : 65 + Math.random() * 120;
    return {
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      color: colors[index % colors.length],
      delay: index % 4 * 34,
      size: 2.5 + Math.random() * 3,
      spin: index % 2 ? 3 : -4,
    };
  });

  const start = performance.now();
  function draw(now: number) {
    const elapsed = now - start;
    if (elapsed >= 1100) {
      stop();
      return;
    }
    context.clearRect(0, 0, width, height);
    if (fireworks && !gentle && elapsed < 420) {
      context.globalAlpha = 0.8 * (1 - elapsed / 420);
      context.strokeStyle = "#fcd34d";
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(x, y, 10 + elapsed / 5, 0, Math.PI * 2);
      context.stroke();
    }

    for (const particle of particles) {
      const t = (elapsed - particle.delay) / 920;
      if (t <= 0 || t >= 1) continue;
      const travel = 1 - (1 - t) ** 3;
      context.save();
      context.globalAlpha = Math.min(t * 11, 1, (1 - t) * 2);
      context.fillStyle = particle.color;
      context.translate(x + particle.x * travel, y + particle.y * travel + (gentle ? 22 : 80) * t * t);
      if (fireworks) {
        context.beginPath();
        context.arc(0, 0, particle.size * (1 - 0.55 * t), 0, Math.PI * 2);
        context.fill();
      } else {
        context.rotate(particle.spin * travel);
        context.strokeStyle = "rgb(24 27 36 / 75%)";
        context.lineWidth = 0.75;
        const w = particle.size * 1.45;
        const h = particle.size * 2.5;
        context.fillRect(-w / 2, -h / 2, w, h);
        context.strokeRect(-w / 2, -h / 2, w, h);
      }
      context.restore();
    }
    context.globalAlpha = 1;
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
}

onBeforeUnmount(stop);
defineExpose({ play });
</script>

<style>
.kanri-celebration-canvas {
  position: fixed;
  z-index: 2147483000;
  pointer-events: none;
}
</style>
