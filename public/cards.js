// 客户端 Canvas 模板渲染：不依赖任何图片服务，中文字形与排版完全可控。
// 两张图：八字命盘（四柱信息） + 五行能量（雷达图 + 开运参考）。

const W = 1080;
const H = 1440;
const GOLD = '#e5c07b';
const GOLD_SOFT = 'rgba(229,192,123,.82)';
const INK = '#f3eee2';
const FAINT = 'rgba(243,238,226,.4)';
const KAI = '"KaiTi","STKaiti","Kaiti SC","FangSong","SimSun",serif';
const SERIF = '"Songti SC","STSong","Noto Serif SC","SimSun",serif';
const SANS = '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';
const ELEMENTS = ['木', '火', '土', '金', '水'];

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

function text(ctx, str, x, y, opts = {}) {
  const {
    size = 28, color = INK, family = SANS, weight = '400',
    align = 'center', baseline = 'middle', spacing = 0, alpha = 1,
  } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, opts = {}) {
  const { size = 28, color = INK, family = SANS, weight = '400', align = 'left' } = opts;
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  const lines = [];
  let line = '';
  for (const ch of String(str)) {
    if (ch === '\n') {
      lines.push(line);
      line = '';
      continue;
    }
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  let cy = y;
  for (const l of lines) {
    ctx.fillText(l, x, cy);
    cy += lineHeight;
  }
  ctx.restore();
  return cy;
}

function hashCode(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) || 7;
}

function drawBackground(ctx, seed) {
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0c0f24');
  bg.addColorStop(0.55, '#13142e');
  bg.addColorStop(1, '#0a0d1d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.5, H * 0.1, 0, W * 0.5, H * 0.1, 620);
  glow.addColorStop(0, 'rgba(112,90,178,.30)');
  glow.addColorStop(1, 'rgba(112,90,178,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };

  for (let i = 0; i < 150; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const r = rnd() * 1.8 + 0.4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${0.1 + rnd() * 0.45})`;
    ctx.fill();
  }
  for (let i = 0; i < 7; i++) {
    const x = 90 + rnd() * (W - 180);
    const y = 90 + rnd() * (H - 180);
    const len = 8 + rnd() * 8;
    ctx.strokeStyle = 'rgba(246,224,170,.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - len, y);
    ctx.lineTo(x + len, y);
    ctx.moveTo(x, y - len);
    ctx.lineTo(x, y + len);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(246,224,170,.75)';
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(229,192,123,.55)';
  ctx.lineWidth = 3;
  rr(ctx, 40, 40, W - 80, H - 80, 26);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(229,192,123,.2)';
  ctx.lineWidth = 1.2;
  rr(ctx, 58, 58, W - 116, H - 116, 16);
  ctx.stroke();

  // 四角装饰
  for (const [cx, cy] of [[74, 74], [W - 74, 74], [74, H - 74], [W - 74, H - 74]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(229,192,123,.55)';
    ctx.fill();
  }
}

function drawSeal(ctx, x, y, size, label) {
  ctx.save();
  rr(ctx, x, y, size, size, 12);
  const g = ctx.createLinearGradient(x, y, x + size, y + size);
  g.addColorStop(0, '#b8453c');
  g.addColorStop(1, '#8f2f29');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,224,170,.55)';
  ctx.lineWidth = 2;
  rr(ctx, x + 5, y + 5, size - 10, size - 10, 8);
  ctx.stroke();
  const chars = [...label];
  chars.forEach((ch, i) => {
    text(ctx, ch, x + size / 2, y + size / 2 + (i - (chars.length - 1) / 2) * (size * 0.36), {
      size: size * 0.34, color: '#f8ecd9', family: KAI,
    });
  });
  ctx.restore();
}

export function drawPillarCard(canvas, chart) {
  const ctx = canvas.getContext('2d');
  const seed = hashCode(`${chart.ganZhiList}|${chart.name}|${chart.solar.text}`);
  drawBackground(ctx, seed);

  text(ctx, 'TRADITIONAL CHINESE ASTROLOGY', W / 2, 112, { size: 17, color: 'rgba(229,192,123,.5)', spacing: 4 });
  text(ctx, '八 字 命 盘', W / 2, 186, { size: 68, color: GOLD, family: SERIF, weight: '600', spacing: 8 });
  text(ctx, '知命 · 东方命理体验', W / 2, 252, { size: 22, color: 'rgba(243,238,226,.45)', family: SERIF, spacing: 3 });
  drawSeal(ctx, W - 170, 96, 80, '知命');

  const genderText = chart.gender === 'female' ? '坤造' : '乾造';
  text(ctx, `${chart.name || '有缘人'} · ${genderText}`, W / 2, 312, { size: 30, color: 'rgba(243,238,226,.86)', family: SERIF, spacing: 2 });
  text(ctx, `公历 ${chart.solar.text}　·　农历 ${chart.lunar.text}`, W / 2, 356, { size: 20, color: 'rgba(243,238,226,.45)' });

  // 四柱
  const startY = 404;
  const colH = 432;
  const colW = 220;
  const startX = (W - colW * 4) / 2;

  ctx.save();
  ctx.fillStyle = 'rgba(6,8,20,.42)';
  rr(ctx, startX - 4, startY, colW * 4 + 8, colH, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(229,192,123,.18)';
  ctx.lineWidth = 1.5;
  rr(ctx, startX - 4, startY, colW * 4 + 8, colH, 20);
  ctx.stroke();
  ctx.restore();

  const keys = ['year', 'month', 'day', 'time'];
  keys.forEach((key, i) => {
    const p = chart.pillars[key];
    const cx = startX + colW * i + colW / 2;

    if (i > 0) {
      ctx.strokeStyle = 'rgba(229,192,123,.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(startX + colW * i, startY + 32);
      ctx.lineTo(startX + colW * i, startY + colH - 32);
      ctx.stroke();
    }
    if (i === 2) {
      const g = ctx.createLinearGradient(0, startY, 0, startY + colH);
      g.addColorStop(0, 'rgba(229,192,123,.15)');
      g.addColorStop(1, 'rgba(229,192,123,.015)');
      ctx.fillStyle = g;
      ctx.fillRect(startX + colW * i + 1, startY + 1, colW - 2, colH - 2);
    }

    text(ctx, p.label, cx, startY + 44, { size: 22, color: 'rgba(243,238,226,.5)', family: SERIF, spacing: 4 });

    if (p.unknown) {
      text(ctx, '未 知', cx, startY + 190, { size: 46, color: 'rgba(243,238,226,.55)', family: SERIF, spacing: 4 });
      text(ctx, '时辰未详', cx, startY + 262, { size: 22, color: 'rgba(243,238,226,.35)' });
      text(ctx, '—', cx, startY + 340, { size: 30, color: 'rgba(243,238,226,.2)' });
      return;
    }

    text(ctx, p.shiShenGan, cx, startY + 92, { size: 22, color: GOLD_SOFT });
    text(ctx, p.gan, cx, startY + 182, { size: 94, color: key === 'day' ? GOLD : INK, family: KAI });
    text(ctx, p.zhi, cx, startY + 286, { size: 94, color: GOLD, family: KAI });
    text(ctx, `${p.ganElement} · ${p.zhiElement}`, cx, startY + 348, { size: 18, color: 'rgba(243,238,226,.38)' });
    text(ctx, `藏干 ${p.hideGan.map((h) => h.gan).join(' ')}`, cx, startY + 380, { size: 18, color: 'rgba(243,238,226,.55)' });
    text(ctx, p.naYin, cx, startY + 411, { size: 17, color: 'rgba(243,238,226,.32)' });
  });

  // 五行分布
  const elTop = 884;
  text(ctx, '五行分布', 110, elTop, { size: 28, color: GOLD_SOFT, family: SERIF, align: 'left', spacing: 2 });
  text(ctx, '天干地支本气 · 不含藏干', 970, elTop + 2, { size: 18, color: 'rgba(243,238,226,.32)', align: 'right' });

  const counts = chart.fiveElements;
  const max = Math.max(1, ...ELEMENTS.map((e) => counts[e] || 0));
  const trackX = 176;
  const trackW = 660;
  const trackH = 14;
  const rowStart = 952;
  const rowGap = 46;

  ELEMENTS.forEach((el, i) => {
    const y = rowStart + i * rowGap;
    const n = counts[el] || 0;
    const isMissing = n === 0;
    text(ctx, el, 130, y, { size: 30, color: isMissing ? '#e79a8e' : INK, family: KAI });

    ctx.save();
    rr(ctx, trackX, y - trackH / 2, trackW, trackH, 7);
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    ctx.fill();
    if (n > 0) {
      const w = Math.max(14, (n / max) * trackW);
      const bar = ctx.createLinearGradient(trackX, 0, trackX + w, 0);
      bar.addColorStop(0, '#8b6c3a');
      bar.addColorStop(1, '#f6e0aa');
      rr(ctx, trackX, y - trackH / 2, w, trackH, 7);
      ctx.fillStyle = bar;
      ctx.fill();
    }
    ctx.restore();

    text(ctx, isMissing ? '0 · 缺' : `${n}`, 976, y, {
      size: 20, color: isMissing ? '#e79a8e' : 'rgba(243,238,226,.6)', align: 'right',
    });
  });

  // 底部信息
  ctx.strokeStyle = 'rgba(229,192,123,.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(110, 1228);
  ctx.lineTo(970, 1228);
  ctx.stroke();

  text(ctx, `日主 ${chart.dayMaster.title}　·　生肖 ${chart.shengXiao}　·　${chart.xingZuo}座`, W / 2, 1272, {
    size: 24, color: 'rgba(243,238,226,.62)', family: SERIF, spacing: 1,
  });
  text(ctx, '本图依据传统历法排盘生成 · 仅供娱乐与传统文化体验', W / 2, 1322, {
    size: 18, color: 'rgba(243,238,226,.36)',
  });
  text(ctx, 'AI 辅助生成 · 知命', W / 2, 1360, { size: 16, color: 'rgba(243,238,226,.28)' });
}

export function drawElementCard(canvas, chart) {
  const ctx = canvas.getContext('2d');
  const seed = hashCode(`el|${chart.ganZhiList}|${chart.solar.text}`);
  drawBackground(ctx, seed);

  text(ctx, 'FIVE ELEMENTS', W / 2, 112, { size: 17, color: 'rgba(229,192,123,.5)', spacing: 5 });
  text(ctx, '五 行 能 量', W / 2, 186, { size: 68, color: GOLD, family: SERIF, weight: '600', spacing: 8 });
  text(ctx, '知命 · 东方命理体验', W / 2, 252, { size: 22, color: 'rgba(243,238,226,.45)', family: SERIF, spacing: 3 });
  drawSeal(ctx, W - 170, 96, 80, '知命');

  const counts = chart.fiveElements;
  const max = Math.max(1, ...ELEMENTS.map((e) => counts[e] || 0));
  const cx = W / 2;
  const cy = 660;
  const maxR = 300;
  const n = ELEMENTS.length;

  const angleFor = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i, r) => [cx + Math.cos(angleFor(i)) * r, cy + Math.sin(angleFor(i)) * r];

  // 同心多边形
  for (let ring = 1; ring <= 4; ring++) {
    const r = (maxR * ring) / 4;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const [x, y] = pt(i, r);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = `rgba(229,192,123,${ring === 4 ? 0.35 : 0.14})`;
    ctx.lineWidth = ring === 4 ? 1.8 : 1;
    ctx.stroke();
  }
  // 轴线
  for (let i = 0; i < n; i++) {
    const [x, y] = pt(i, maxR);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(x, y);
    ctx.strokeStyle = 'rgba(229,192,123,.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 数据多边形
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const ratio = (counts[ELEMENTS[i]] || 0) / max;
    const r = Math.max(16, ratio * maxR);
    const [x, y] = pt(i, r);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(229,192,123,.2)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,224,170,.9)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 顶点与标签
  ELEMENTS.forEach((el, i) => {
    const ratio = (counts[el] || 0) / max;
    const r = Math.max(16, ratio * maxR);
    const [x, y] = pt(i, r);
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = GOLD;
    ctx.fill();
    ctx.strokeStyle = 'rgba(12,15,36,.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const [lx, ly] = pt(i, maxR + 58);
    const missing = (counts[el] || 0) === 0;
    text(ctx, el, lx, ly - 10, { size: 46, color: missing ? '#e79a8e' : INK, family: KAI });
    text(ctx, missing ? '缺' : `${counts[el]}`, lx, ly + 30, {
      size: 20, color: missing ? '#e79a8e' : 'rgba(243,238,226,.55)',
    });
  });

  // 概要
  const missingText = chart.missingElements.length ? chart.missingElements.join('、') : '无';
  text(ctx, `最旺 ${chart.strongestElement}　·　缺失 ${missingText}`, W / 2, 1032, {
    size: 27, color: 'rgba(243,238,226,.76)', family: SERIF, spacing: 1,
  });

  // 气势框
  ctx.save();
  rr(ctx, 110, 1072, W - 220, 96, 16);
  ctx.fillStyle = 'rgba(6,8,20,.42)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(229,192,123,.16)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
  text(ctx, `日主气势：${chart.strength.label}（同党 ${chart.strength.same} / 异党 ${chart.strength.other}）`, W / 2, 1104, {
    size: 25, color: 'rgba(243,238,226,.78)', family: SERIF,
  });
  text(ctx, '按天干地支五行粗算，仅作文化参考', W / 2, 1142, { size: 17, color: 'rgba(243,238,226,.34)' });

  // 开运参考
  const lucky = chart.lucky || {};
  const luckyCols = [
    { label: '幸运色', value: lucky.color || '—', color: lucky.hex || GOLD },
    { label: '方位参考', value: lucky.direction || '—', color: GOLD },
    { label: '幸运数字', value: lucky.numbers || '—', color: GOLD },
  ];
  luckyCols.forEach((col, i) => {
    const x = 220 + i * 320;
    text(ctx, col.label, x, 1228, { size: 18, color: 'rgba(243,238,226,.38)', spacing: 3 });
    text(ctx, col.value, x, 1278, { size: 36, color: col.color, family: SERIF, weight: '500' });
  });

  text(ctx, '仅供娱乐与传统文化体验 · 不构成任何专业建议', W / 2, 1330, { size: 18, color: 'rgba(243,238,226,.36)' });
  text(ctx, 'AI 辅助生成 · 知命', W / 2, 1364, { size: 16, color: 'rgba(243,238,226,.28)' });
}
