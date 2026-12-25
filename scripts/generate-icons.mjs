// 生成 PWA 图标（PNG）。用法：node scripts/generate-icons.mjs
import { createCanvas } from '@napi-rs/canvas';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const outDir = fileURLToPath(new URL('../public/icons/', import.meta.url));
await mkdir(outDir, { recursive: true });

const KAI = '"KaiTi","STKaiti","Kaiti SC","FangSong","SimSun",serif';

function rr(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function makeIcon(size, maskable = false) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // 底色：深靛蓝到暗紫，和页面主题一致
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#0b0d1c');
  bg.addColorStop(0.55, '#131528');
  bg.addColorStop(1, '#201626');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // 星点（固定伪随机，保证每次生成一致）
  let seed = 20261225;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 42; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = Math.max(0.6, size * (0.002 + rnd() * 0.005));
    ctx.globalAlpha = 0.25 + rnd() * 0.5;
    ctx.fillStyle = '#f3eee2';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 主体范围：maskable 版留出安全区
  const content = size * (maskable ? 0.66 : 0.78);
  const safeCx = cx;
  const safeCy = cy;
  const ringR = content * 0.43;
  const seal = content * 0.46;
  const lineW = Math.max(2, size * (maskable ? 0.016 : 0.022));

  // 外圈金环
  ctx.strokeStyle = 'rgba(229,192,123,0.72)';
  ctx.lineWidth = lineW;
  ctx.beginPath();
  ctx.arc(safeCx, safeCy, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // 内圈细环
  ctx.strokeStyle = 'rgba(127,183,164,0.26)';
  ctx.lineWidth = Math.max(1, lineW * 0.45);
  ctx.beginPath();
  ctx.arc(safeCx, safeCy, ringR * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  // 四个方位点
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    const px = safeCx + Math.cos(a) * ringR;
    const py = safeCy + Math.sin(a) * ringR;
    ctx.fillStyle = '#e5c07b';
    ctx.beginPath();
    ctx.arc(px, py, Math.max(2, size * 0.013), 0, Math.PI * 2);
    ctx.fill();
  }

  // 朱砂方印
  const sx = safeCx - seal / 2;
  const sy = safeCy - seal / 2;
  const sealRadius = seal * 0.1;
  const sealGrad = ctx.createLinearGradient(sx, sy, sx + seal, sy + seal);
  sealGrad.addColorStop(0, '#b8453c');
  sealGrad.addColorStop(1, '#8f2f29');
  ctx.fillStyle = sealGrad;
  rr(ctx, sx, sy, seal, seal, sealRadius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248,236,217,0.72)';
  ctx.lineWidth = Math.max(1.5, size * 0.01);
  rr(ctx, sx + size * 0.014, sy + size * 0.014, seal - size * 0.028, seal - size * 0.028, sealRadius * 0.8);
  ctx.stroke();

  // 印文「命」
  ctx.fillStyle = '#f8ecd9';
  ctx.font = `700 ${Math.round(seal * 0.56)}px ${KAI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('命', safeCx, safeCy + seal * 0.025);

  return canvas;
}

const outputs = [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, false],
  ['favicon-32.png', 32, false],
];

for (const [name, size, maskable] of outputs) {
  const png = makeIcon(size, maskable).toBuffer('image/png');
  await writeFile(outDir + name, png);
  console.log(`${name} ${size}x${size} ${(png.length / 1024).toFixed(1)} KB`);
}
