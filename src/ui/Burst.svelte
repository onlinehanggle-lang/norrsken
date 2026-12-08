<script lang="ts">
  // Celebration when a level is completed: an aurora flash with sparkles.
  const sparks = Array.from({ length: 16 }, (_, i) => ({
    angle: (i / 16) * 360 + (i % 2 ? 8 : -8),
    dist: 110 + (i % 4) * 28,
    delay: (i % 5) * 40,
    hue: ['#3DDBB0', '#8E7CF0', '#F38BC2', '#FFD66B', '#5BC8F5'][i % 5],
  }));
</script>

<div class="burst" aria-hidden="true">
  <div class="flash"></div>
  <div class="ring r1"></div>
  <div class="ring r2"></div>
  {#each sparks as s, i (i)}
    <span class="spark" style="--a:{s.angle}deg; --d:{s.dist}px; --delay:{s.delay}ms; --c:{s.hue}"></span>
  {/each}
</div>

<style>
  .burst {
    position: fixed;
    left: 50%;
    top: 38%;
    width: 0;
    height: 0;
    z-index: 30;
    pointer-events: none;
  }
  .flash {
    position: absolute;
    left: -220px;
    top: -220px;
    width: 440px;
    height: 440px;
    border-radius: 50%;
    background: radial-gradient(closest-side, rgba(61, 219, 176, 0.55), rgba(142, 124, 240, 0.25) 55%, transparent);
    animation: flash 1.3s var(--ease-out) both;
  }
  .ring {
    position: absolute;
    left: -60px;
    top: -60px;
    width: 120px;
    height: 120px;
    border-radius: 50%;
    border: 3px solid rgba(61, 219, 176, 0.8);
    animation: ring 1.1s var(--ease-out) both;
  }
  .r2 {
    border-color: rgba(142, 124, 240, 0.7);
    animation-delay: 0.15s;
  }
  .spark {
    position: absolute;
    left: -5px;
    top: -5px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--c);
    box-shadow: 0 0 12px var(--c);
    animation: spark 1s var(--ease-out) var(--delay) both;
  }
  @keyframes flash {
    0% {
      transform: scale(0.2);
      opacity: 0;
    }
    30% {
      opacity: 1;
    }
    100% {
      transform: scale(1.4);
      opacity: 0;
    }
  }
  @keyframes ring {
    from {
      transform: scale(0.3);
      opacity: 1;
    }
    to {
      transform: scale(3.2);
      opacity: 0;
    }
  }
  @keyframes spark {
    0% {
      transform: rotate(var(--a)) translateX(0) scale(0.4);
      opacity: 0;
    }
    20% {
      opacity: 1;
    }
    100% {
      transform: rotate(var(--a)) translateX(var(--d)) scale(1);
      opacity: 0;
    }
  }
</style>
