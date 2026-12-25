import { drawPillarCard, drawElementCard } from './cards.js';

const $ = (id) => document.getElementById(id);
const ELEMENTS = ['木', '火', '土', '金', '水'];
const DEFAULT_YEAR = 1995;
const DEFAULT_MONTH = 6;
const DEFAULT_DAY = 15;

const state = {
  lastChart: null,
  readingAbort: null,
  busy: false,
  toastTimer: null,
};
let deferredInstallPrompt = null;

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

function debounceToast(message) {
  const el = $('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
}

function getCalendar() {
  const checked = document.querySelector('input[name="calendar"]:checked');
  return checked ? checked.value : 'solar';
}

function populateYears() {
  const sel = $('year');
  const now = new Date().getFullYear();
  for (let y = now; y >= 1900; y--) {
    sel.appendChild(new Option(`${y} 年`, y));
  }
  sel.value = String(DEFAULT_YEAR);
}

function populateMonths() {
  const sel = $('month');
  for (let m = 1; m <= 12; m++) {
    sel.appendChild(new Option(`${m} 月`, m));
  }
  sel.value = String(DEFAULT_MONTH);
}

function populateDays(keepDay) {
  const cal = getCalendar();
  const y = Number($('year').value) || DEFAULT_YEAR;
  const m = Number($('month').value) || 1;
  const max = cal === 'solar' ? new Date(y, m, 0).getDate() : 30;
  const current = keepDay ? Number(keepDay) : Number($('day').value) || DEFAULT_DAY;
  const sel = $('day');
  sel.innerHTML = '';
  for (let d = 1; d <= max; d++) {
    sel.appendChild(new Option(`${d} 日`, d));
  }
  sel.value = String(Math.min(Math.max(1, current), max));
}

function syncCalendarUI() {
  const cal = getCalendar();
  $('leapWrap').hidden = cal !== 'lunar';
  if (cal !== 'lunar') $('leap').checked = false;
  $('calendarHint').textContent = cal === 'lunar' ? '农历日期（闰月请勾选）' : '公历日期（公历 1900–' + new Date().getFullYear() + '）';
}

function syncTimeUnknownUI() {
  const unknown = $('timeUnknown').checked;
  $('time').disabled = unknown;
}

function getFormValues() {
  const fd = new FormData($('birthForm'));
  const [hh, mm] = String(fd.get('time') || '12:00').split(':').map(Number);
  return {
    calendar: fd.get('calendar') || 'solar',
    year: Number(fd.get('year')),
    month: Number(fd.get('month')),
    day: Number(fd.get('day')),
    leap: fd.get('leap') === 'on',
    hour: Number.isFinite(hh) ? hh : 12,
    minute: Number.isFinite(mm) ? mm : 0,
    timeUnknown: fd.get('timeUnknown') === 'on',
    gender: fd.get('gender') || 'male',
    name: String(fd.get('name') || ''),
    city: String(fd.get('city') || ''),
  };
}

function setBusy(busy) {
  state.busy = busy;
  const btn = $('submitBtn');
  btn.disabled = busy;
  btn.querySelector('.btn-text').textContent = busy ? '推演中…' : '开始推演';
}

function showError(message) {
  const el = $('formError');
  el.textContent = message;
  el.hidden = false;
}

function clearError() {
  $('formError').hidden = true;
  $('formError').textContent = '';
}

function pillarHTML(p) {
  if (p.unknown) {
    return `<div class="pillar pillar-unknown">
      <div class="pillar-label">${esc(p.label)}</div>
      <div class="pillar-gan">未知</div>
      <div class="pillar-hide">时辰未详</div>
    </div>`;
  }
  const isDay = p.label === '日柱';
  const hide = (p.hideGan || []).map((h) => h.gan).join(' ');
  return `<div class="pillar${isDay ? ' pillar-day' : ''}">
    <div class="pillar-label">${esc(p.label)}</div>
    <div class="pillar-shishen">${esc(p.shiShenGan)}</div>
    <div class="pillar-gan">${esc(p.gan)}</div>
    <div class="pillar-zhi">${esc(p.zhi)}</div>
    <div class="pillar-wuxing">${esc(p.ganElement)} · ${esc(p.zhiElement)}</div>
    <div class="pillar-hide">藏干 ${esc(hide)}</div>
    <div class="pillar-nayin">${esc(p.naYin)}</div>
  </div>`;
}

function renderChart(chart) {
  const name = chart.name || '有缘人';
  $('resultTitle').textContent = `${name}的命盘`;
  $('dayMasterChip').textContent = chart.dayMaster.title;
  $('metaName').textContent = `${name} · ${chart.gender === 'female' ? '坤造' : '乾造'}`;
  $('metaBirth').innerHTML = `公历 ${esc(chart.solar.text)}<br>农历 ${esc(chart.lunar.text)}`;

  const keys = ['year', 'month', 'day', 'time'];
  $('pillars').innerHTML = keys.map((k) => pillarHTML(chart.pillars[k])).join('');

  const chips = [
    ['生肖', chart.shengXiao],
    ['星座', `${chart.xingZuo}座`],
    ['日主', chart.dayMaster.title],
    ['命宫', chart.mingGong],
    ['身宫', chart.shenGong],
    ['胎元', chart.taiYuan],
    ['五行', chart.missingElements.length ? `缺 ${chart.missingElements.join('、')}` : '俱全'],
  ].filter(([, v]) => v);
  $('infoChips').innerHTML = chips
    .map(([k, v]) => `<span class="chip">${esc(k)} <strong>${esc(v)}</strong></span>`)
    .join('');

  const max = Math.max(1, ...ELEMENTS.map((e) => chart.fiveElements[e] || 0));
  $('elements').innerHTML = ELEMENTS.map((el) => {
    const n = chart.fiveElements[el] || 0;
    const pct = Math.round((n / max) * 100);
    return `<div class="el-row${n === 0 ? ' missing' : ''}">
      <span class="el-label">${el}</span>
      <div class="el-track"><div class="el-fill" style="width:${pct}%"></div></div>
      <span class="el-count">${n === 0 ? '0 · 缺' : n}</span>
    </div>`;
  }).join('');

  const note = $('correctionNote');
  if (chart.correction) {
    note.textContent = `真太阳时校正（${chart.correction.city}）：${chart.correction.note}`;
    note.hidden = false;
  } else {
    note.hidden = true;
    note.textContent = '';
  }

  $('engineBadge').textContent = '正在连接解读引擎…';
  const textEl = $('readingText');
  textEl.textContent = '';
  textEl.classList.remove('placeholder', 'streaming');

  try {
    drawPillarCard($('pillarCanvas'), chart);
    drawElementCard($('elementCanvas'), chart);
  } catch (err) {
    console.error('图卡渲染失败', err);
    debounceToast('图卡渲染失败，请截图保存文字内容');
  }
}

async function startReading(chart) {
  if (state.readingAbort) state.readingAbort.abort();
  const controller = new AbortController();
  state.readingAbort = controller;

  const textEl = $('readingText');
  const badge = $('engineBadge');
  const placeholder = document.createElement('span');
  placeholder.className = 'reading-placeholder';
  placeholder.textContent = '正在推演……';
  textEl.textContent = '';
  textEl.appendChild(placeholder);
  textEl.classList.add('streaming');
  badge.textContent = '解读生成中…';

  let received = 0;
  try {
    const res = await fetch('/api/reading', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chart }),
      signal: controller.signal,
    });
    if (!res.ok || !res.body) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || `解读请求失败（HTTP ${res.status}）`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let sep;
      while ((sep = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, sep);
        buf = buf.slice(sep + 2);
        const dataLine = block.split('\n').find((l) => l.startsWith('data:'));
        if (!dataLine) continue;
        let msg;
        try {
          msg = JSON.parse(dataLine.slice(5).trim());
        } catch (e) {
          continue;
        }
        if (msg.type === 'meta') {
          if (msg.engine) badge.textContent = msg.engine;
        } else if (msg.type === 'delta') {
          if (!received) {
            textEl.textContent = '';
            placeholder.remove();
          }
          received += msg.text.length;
          textEl.append(msg.text);
        } else if (msg.type === 'error') {
          throw new Error(msg.message || '解读生成失败');
        }
      }
    }
    if (!received) {
      textEl.textContent = '暂未生成解读内容，请稍后重试。';
      textEl.classList.remove('streaming');
    }
  } catch (err) {
    if (err.name === 'AbortError') return;
    if (!received) {
      placeholder.remove();
      textEl.textContent = `解读生成失败：${err.message}`;
    } else {
      textEl.append(`\n\n（连接中断：${err.message}）`);
    }
    debounceToast('解读生成失败，请稍后重试');
  } finally {
    if (state.readingAbort === controller) {
      state.readingAbort = null;
      textEl.classList.remove('streaming');
    }
  }
}

async function onSubmit(event) {
  event.preventDefault();
  if (state.busy) return;
  clearError();
  setBusy(true);
  try {
    const payload = getFormValues();
    const res = await fetch('/api/chart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `排盘失败（HTTP ${res.status}）`);

    state.lastChart = data;
    renderChart(data);
    $('formPanel').classList.add('hidden');
    $('result').classList.remove('hidden');
    requestAnimationFrame(() => {
      $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    startReading(data);
  } catch (err) {
    showError(err.message || '排盘失败，请检查输入');
  } finally {
    setBusy(false);
  }
}

function resetResult() {
  if (state.readingAbort) {
    state.readingAbort.abort();
    state.readingAbort = null;
  }
  state.lastChart = null;
  $('readingText').textContent = '';
  $('readingText').classList.remove('streaming');
  $('result').classList.add('hidden');
  $('formPanel').classList.remove('hidden');
  $('resultTitle').textContent = '命盘';
  requestAnimationFrame(() => {
    $('formPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function downloadCanvas(canvas, filename) {
  try {
    canvas.toBlob((blob) => {
      if (!blob) {
        debounceToast('图片生成失败，请重试');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    }, 'image/png');
  } catch (err) {
    console.error('下载失败', err);
    debounceToast('下载失败，可长按图片保存');
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const register = () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('Service Worker 注册失败', err);
    });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

function setupInstallUi() {
  const box = $('pwaInstall');
  const btn = $('installBtn');
  const hint = $('installHint');
  const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
    || window.navigator.standalone === true;
  if (standalone) return;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    btn.hidden = false;
    hint.hidden = true;
    box.hidden = false;
  });

  btn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    promptEvent.prompt();
    try {
      const choice = await promptEvent.userChoice;
      if (choice && choice.outcome === 'accepted') box.hidden = true;
    } catch (err) {
      console.warn('安装提示失败', err);
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    box.hidden = true;
  });

  if (/iphone|ipad|ipod/i.test(navigator.userAgent || '')) {
    btn.hidden = true;
    hint.textContent = 'iPhone：用 Safari 打开后点分享按钮 →「添加到主屏幕」';
    hint.hidden = false;
    box.hidden = false;
  }
}

function init() {
  registerServiceWorker();
  setupInstallUi();
  populateYears();
  populateMonths();
  populateDays(DEFAULT_DAY);
  syncCalendarUI();
  syncTimeUnknownUI();

  $('year').addEventListener('change', () => populateDays());
  $('month').addEventListener('change', () => populateDays());
  document.querySelectorAll('input[name="calendar"]').forEach((el) => {
    el.addEventListener('change', () => {
      syncCalendarUI();
      populateDays();
    });
  });
  $('timeUnknown').addEventListener('change', syncTimeUnknownUI);
  $('birthForm').addEventListener('submit', onSubmit);
  $('resetBtn').addEventListener('click', resetResult);
  $('resetBottom').addEventListener('click', resetResult);

  document.querySelectorAll('[data-download]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.lastChart) return;
      const kind = btn.dataset.download;
      const canvas = kind === 'pillar' ? $('pillarCanvas') : $('elementCanvas');
      const name = state.lastChart.name || '有缘人';
      const label = kind === 'pillar' ? '八字命盘' : '五行能量';
      downloadCanvas(canvas, `知命-${name}-${label}.png`);
    });
  });
}

init();
