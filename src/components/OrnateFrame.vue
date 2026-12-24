<script setup>
// 主面板的細框：四角往內凹，各有一顆小星。放在有定位的外層裡，貼著它的邊；顏色是 --frame
</script>

<template>
  <div class="frame" aria-hidden="true">
    <svg v-for="corner in 4" :key="corner" viewBox="0 0 25 25">
      <path class="curve" d="M7 25A18 18 0 0 0 25 7" />
      <path class="star" d="M7 1Q7 7 13 7Q7 7 7 13Q7 7 1 7Q7 7 7 1Z" />
    </svg>
  </div>
</template>

<style scoped>
.frame {
  --corner: 25px;
  --edge: linear-gradient(var(--frame) 0 0) no-repeat;
  --length: calc(100% - 2 * var(--corner));
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    var(--edge) 50% 6.25px / var(--length) 1.5px,
    var(--edge) 50% calc(100% - 6.25px) / var(--length) 1.5px,
    var(--edge) 6.25px 50% / 1.5px var(--length),
    var(--edge) calc(100% - 6.25px) 50% / 1.5px var(--length);
}
svg { position: absolute; width: var(--corner); height: var(--corner); }
svg:nth-child(-n + 2) { top: 0; }
svg:nth-child(n + 3) { bottom: 0; }
svg:nth-child(odd) { left: 0; }
svg:nth-child(even) { right: 0; }
svg:nth-child(2) { transform: scaleX(-1); }
svg:nth-child(3) { transform: scaleY(-1); }
svg:nth-child(4) { transform: scale(-1); }
.curve { fill: none; stroke: var(--frame); stroke-width: 1.5; }
.star { fill: var(--frame); }
</style>
