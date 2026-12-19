<script lang="ts">
  const id = $props.id()
  let { duration = 2600 }: { duration?: number } = $props()

  // Irregular peaks, varied segment lengths and occasional plateaus.
  const desktopLine =
    'M0 342 L56 326 L118 337 L174 310 L218 282 L294 297 L322 284 L378 296 L442 241 L478 249 L539 211 L624 236 L661 220 L716 164 L748 174 L812 168 L861 193 L926 123 L982 137 L1014 115 L1096 141 L1142 83 L1174 91 L1248 49 L1306 78 L1364 64 L1440 22'

  // Fewer peaks to avoid compressing desktop geometry on mobile.
  const mobileLine =
    'M0 342 L128 312 L234 329 L356 252 L427 268 L588 218 L704 246 L826 153 L915 174 L1038 110 L1172 139 L1306 56 L1440 28'

  const area = (line: string) =>
    `${line} L1440 400 L0 400 Z`
</script>

<svg
  class="market-chart"
  style={`--reveal-duration: ${duration}ms; --drift-delay: ${duration + 200}ms`}
  viewBox="0 0 1440 400"
  preserveAspectRatio="none"
  aria-hidden="true"
  focusable="false"
>
  <defs>
    <linearGradient
      id={`${id}-stroke`}
      x1="0%" y1="0%"
      x2="100%" y2="0%"
    >
      <stop offset="0%" stop-color="#478cf5" />
      <stop offset="55%" stop-color="#6366f1" />
      <stop offset="100%" stop-color="#22d3ee" />
    </linearGradient>

    <linearGradient
      id={`${id}-area`}
      x1="0%" y1="0%"
      x2="0%" y2="100%"
    >
      <stop offset="0%" stop-color="#478cf5" stop-opacity=".28" />
      <stop offset="100%" stop-color="#478cf5" stop-opacity="0" />
    </linearGradient>

    <clipPath id={`${id}-reveal`}>
      <rect
        class="reveal-mask"
        x="0"
        y="-20"
        width="1450"
        height="440"
      />
    </clipPath>
  </defs>

  <g clip-path={`url(#${id}-reveal)`}>
    <g class="market-motion">

      <!-- Desktop geometry -->
      <g class="desktop-chart">
        <path
          class="market-fill"
          d={area(desktopLine)}
          fill={`url(#${id}-area)`}
        />
        <path
          class="market-line"
          d={desktopLine}
          stroke={`url(#${id}-stroke)`}
        />
      </g>

      <!-- Mobile geometry -->
      <g class="mobile-chart">
        <path
          class="market-fill"
          d={area(mobileLine)}
          fill={`url(#${id}-area)`}
        />
        <path
          class="market-line"
          d={mobileLine}
          stroke={`url(#${id}-stroke)`}
        />
      </g>

    </g>
  </g>
</svg>

<style>
  .market-chart {
    position: absolute;
    inset: auto 0 0;
    width: 100%;
    height: 55%;
    pointer-events: none;
    opacity: 0.4;
    overflow: hidden;
  }

  .market-line {
    fill: none;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
    filter: drop-shadow(0 0 3px #478cf540);
  }

  /*
   * Reveal the chart horizontally instead of using stroke-dashoffset.
   * This ensures the animation travels across the entire viewport
   * at a consistent speed, regardless of path length.
   */
  .reveal-mask {
    transform-box: fill-box;
    transform-origin: left center;
    animation: reveal var(--reveal-duration) 0.2s linear both;
  }

  .market-fill {
    animation: fade-in var(--reveal-duration) 0.2s ease-out both;
  }

  /* Subtle ambient movement after the initial reveal. */
  .market-motion {
    animation: drift 12s var(--drift-delay) ease-in-out infinite;
  }

  .mobile-chart {
    display: none;
  }

  @keyframes reveal {
    from {
      transform: scaleX(0);
    }

    to {
      transform: scaleX(1);
    }
  }

  @keyframes fade-in {
    from {
      opacity: 0;
    }

    to {
      opacity: 1;
    }
  }

  @keyframes drift {
    0%, 100% {
      transform: translateY(0);
    }

    50% {
      transform: translateY(-5px);
    }
  }

  @media (max-width: 767px) {
    .market-chart {
      height: 42%;
      opacity: 0.32;
    }

    .desktop-chart {
      display: none;
    }

    .mobile-chart {
      display: inline;
    }

    .market-line {
      stroke-width: 1.5;
    }


  }

  @media (prefers-reduced-motion: reduce) {
    .reveal-mask,
    .market-fill,
    .market-motion {
      animation: none;
      transform: none;
      opacity: 1;
    }
  }
</style>
