import { useEffect, useRef } from 'react';

interface BladeSpec {
  /** Center position in normalized 1200x880 design space */
  cx: number;
  cy: number;
  length: number;
  width: number;
  intensity: number;
  blueEdge: number;
}

/**
 * Procedural 2D Canvas recreation of Raycast's iconic diagonal stippled crimson + cyan-edged
 * light blades (H3BVAa_heroBackground) on pure #07080a ground.
 */
const BLADES: BladeSpec[] = [
  // Far upper-right thin crimson-blue blade
  { cx: 835, cy: 195, length: 500, width: 34, intensity: 0.72, blueEdge: 0.42 },
  // Upper-right wide blade
  { cx: 730, cy: 255, length: 740, width: 88, intensity: 0.98, blueEdge: 0.40 },
  // Main hero blade cutting behind H1
  { cx: 635, cy: 335, length: 880, width: 114, intensity: 1.06, blueEdge: 0.36 },
  // Center-lower blade behind subtitle & primary CTA
  { cx: 545, cy: 430, length: 900, width: 110, intensity: 1.04, blueEdge: 0.34 },
  // Lower blade sweeping behind announcement pill
  { cx: 455, cy: 525, length: 820, width: 88, intensity: 0.94, blueEdge: 0.32 },
  // Bottom-left blade
  { cx: 365, cy: 615, length: 680, width: 58, intensity: 0.78, blueEdge: 0.28 },
  // Far bottom-left accent streak
  { cx: 280, cy: 690, length: 520, width: 28, intensity: 0.52, blueEdge: 0.24 },
];

function hashNoise(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function HeroStreaksCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    // Render at crisp internal resolution (960x704) and let CSS scale smoothly across 1200x880 stage
    const W = 960;
    const H = 704;
    canvas.width = W;
    canvas.height = H;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    const img = ctx.createImageData(W, H);
    const data = img.data;

    // 45-degree diagonal axis (top-left -> bottom-right, matching raycast.com screenshot)
    const angle = (45 * Math.PI) / 180;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    // Scale from 1200x880 design coordinates to WxH buffer
    const sx = W / 1200;
    const sy = H / 880;

    const bgR = 7;
    const bgG = 8;
    const bgB = 10;

    for (let py = 0; py < H; py++) {
      const y = py / sy;
      for (let px = 0; px < W; px++) {
        const x = px / sx;

        let accR = 0;
        let accG = 0;
        let accB = 0;

        const grain = hashNoise(px, py);

        for (let i = 0; i < BLADES.length; i++) {
          const b = BLADES[i]!;
          const dx = x - b.cx;
          const dy = y - b.cy;

          // u: coordinate along the 41° blade length; v: signed perpendicular distance
          // Positive v -> upper-right razor edge; Negative v -> lower-left stippled belly
          const u = dx * cosA + dy * sinA;
          const v = dx * sinA - dy * cosA;

          const halfLen = b.length * 0.5;
          if (Math.abs(u) > halfLen || v > b.width * 0.28 || v < -b.width * 1.15) {
            continue;
          }

          // Smooth longitudinal taper toward both tips (width tapers too so tips stay pointed)
          const uNorm = Math.abs(u) / halfLen;
          const taper = Math.max(0, 1 - uNorm * uNorm);
          const longFade = Math.pow(taper, 1.55);
          if (longFade <= 0.002) {
            continue;
          }

          const effWidth = b.width * (0.22 + 0.78 * Math.pow(taper, 0.55));
          const edgeTop = effWidth * 0.16;
          const bellyBot = -effWidth * 1.08;

          if (v > edgeTop) {
            // Subtle cool blue-indigo chromatic halo just outside the sharp crimson edge
            const rimDist = (v - edgeTop) / (effWidth * 0.14 + 2);
            if (rimDist <= 1) {
              const rim = Math.pow(1 - rimDist, 2.2) * longFade * b.blueEdge;
              accR += 24 * rim;
              accG += 95 * rim;
              accB += 210 * rim;
            }
            continue;
          }

          const t = (v - bellyBot) / (edgeTop - bellyBot); // 0 (bottom-left) .. 1 (sharp top-right edge)
          if (t <= 0) {
            continue;
          }

          // Stippled film-grain dither threshold: dense scarlet near edge, airy stipple across belly
          const profile = Math.pow(t, 1.55) * longFade * b.intensity;
          const dithered = profile * (0.76 + 0.48 * (grain - 0.34));
          if (dithered <= 0.015) {
            continue;
          }

          // Deep crimson belly -> saturated Raycast scarlet-coral edge
          const hotEdge = Math.pow(t, 4.0) * longFade;
          const blueInner = Math.pow(t, 16.0) * b.blueEdge * longFade;

          accR += 238 * dithered + 48 * hotEdge;
          accG += 22 * dithered + 36 * hotEdge + 55 * blueInner;
          accB += 38 * dithered + 46 * hotEdge + 135 * blueInner;
        }

        // Edge vignette so canvas blends invisibly into #07080a on all 4 sides
        const vx = Math.min(px / (W * 0.1), (W - px) / (W * 0.1), 1);
        const vy = Math.min(py / (H * 0.08), (H - py) / (H * 0.16), 1);
        const vig = Math.max(0, Math.min(1, vx * vy));

        const r = Math.min(255, Math.round(bgR + accR * vig));
        const g = Math.min(255, Math.round(bgG + accG * vig));
        const bCol = Math.min(255, Math.round(bgB + accB * vig));

        const idx = (py * W + px) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = bCol;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 -bottom-24 z-0 mx-auto max-w-[1260px] overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        className="h-full w-full object-cover opacity-100"
      />
      {/* Bottom & side seamless feather into --grey-900 (#07080a) matching H3BVAa_heroBackground:after */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(to bottom, rgba(7,8,10,0.04) 0%, rgba(7,8,10,0.04) 80%, #07080a 100%), linear-gradient(to right, #07080a 0%, transparent 8%, transparent 92%, #07080a 100%)',
        }}
      />
    </div>
  );
}
