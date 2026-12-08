<script lang="ts">
  let { calm = false }: { calm?: boolean } = $props();
</script>

<div class="aurora" class:calm aria-hidden="true">
  <div class="stars"></div>
  <div class="band b1"></div>
  <div class="band b2"></div>
  <div class="band b3"></div>
  <div class="glow"></div>
</div>

<style>
  .aurora {
    position: fixed;
    inset: 0;
    z-index: -1;
    overflow: hidden;
    background:
      radial-gradient(130% 70% at 50% -12%, #18235f 0%, rgba(11, 16, 38, 0) 60%),
      linear-gradient(180deg, #0c1232 0%, #0b1026 45%, #070b1c 100%);
    pointer-events: none;
  }
  .stars {
    position: absolute;
    inset: 0;
    opacity: 0.55;
    background-image:
      radial-gradient(1.2px 1.2px at 12% 18%, #fff, transparent),
      radial-gradient(1px 1px at 33% 8%, #dfe6ff, transparent),
      radial-gradient(1.4px 1.4px at 58% 22%, #fff, transparent),
      radial-gradient(1px 1px at 78% 12%, #cfe0ff, transparent),
      radial-gradient(1px 1px at 90% 34%, #fff, transparent),
      radial-gradient(1px 1px at 22% 44%, #dfe6ff, transparent),
      radial-gradient(1.2px 1.2px at 46% 58%, #fff, transparent),
      radial-gradient(1px 1px at 68% 66%, #cfe0ff, transparent),
      radial-gradient(1px 1px at 8% 78%, #fff, transparent),
      radial-gradient(1px 1px at 86% 84%, #dfe6ff, transparent);
    background-size: 380px 520px;
    animation: twinkle 7s ease-in-out infinite alternate;
  }
  .band {
    position: absolute;
    left: 50%;
    top: -26vmax;
    width: 150vmax;
    height: 62vmax;
    border-radius: 50%;
    mix-blend-mode: screen;
    will-change: transform;
  }
  .b1 {
    background: radial-gradient(closest-side, rgba(61, 219, 176, 0.42), rgba(61, 219, 176, 0));
    animation: drift1 38s ease-in-out infinite alternate;
  }
  .b2 {
    background: radial-gradient(closest-side, rgba(142, 124, 240, 0.4), rgba(142, 124, 240, 0));
    animation: drift2 47s ease-in-out infinite alternate;
  }
  .b3 {
    background: radial-gradient(closest-side, rgba(243, 139, 194, 0.24), rgba(243, 139, 194, 0));
    animation: drift3 59s ease-in-out infinite alternate;
  }
  .glow {
    position: absolute;
    left: -20%;
    right: -20%;
    bottom: -30vh;
    height: 55vh;
    background: radial-gradient(closest-side, rgba(61, 219, 176, 0.08), transparent);
  }
  .calm .band {
    opacity: 0.55;
  }
  @keyframes drift1 {
    from {
      transform: translate(-62%, 0) rotate(-14deg) scaleY(0.55);
    }
    to {
      transform: translate(-38%, 7vmax) rotate(9deg) scaleY(0.75);
    }
  }
  @keyframes drift2 {
    from {
      transform: translate(-35%, 4vmax) rotate(12deg) scaleY(0.5);
    }
    to {
      transform: translate(-64%, -2vmax) rotate(-10deg) scaleY(0.7);
    }
  }
  @keyframes drift3 {
    from {
      transform: translate(-50%, 10vmax) rotate(-4deg) scaleY(0.45);
    }
    to {
      transform: translate(-44%, 2vmax) rotate(6deg) scaleY(0.6);
    }
  }
  @keyframes twinkle {
    from {
      opacity: 0.35;
    }
    to {
      opacity: 0.65;
    }
  }
</style>
