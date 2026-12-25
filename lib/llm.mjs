// LLM 解读：OpenCode Go（用户本机 DSH 凭据）、DeepSeek 官方 API 或本地 Ollama，均走 OpenAI 兼容流式协议。
// 默认 auto：优先使用已有 DEEPSEEK_API_KEY，否则自动读取 DSH 的 OpenCode Go 凭据，均无则回退规则引擎。
// 前端不接收、不展示任何 key；key 只在服务端本机读取。

import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

const OPEN_CODE_DEFAULT_BASE = 'https://opencode.ai/zen/go/v1';
const OPEN_CODE_DEFAULT_MODEL = 'deepseek-v4.1-flash';

function readOpenCodeGoKey() {
  const fromEnv = String(process.env.OPENCODE_GO_API_KEY || '').trim();
  if (fromEnv) return fromEnv;
  const dshHome = process.env.DSH_HOME || join(homedir(), '.dsh');
  try {
    const text = readFileSync(join(dshHome, '.credentials.yaml'), 'utf8');
    const match = /^\s*OPENCODE_GO_API_KEY:\s*(\S+)\s*$/mu.exec(text);
    if (match?.[1]) return match[1].trim();
  } catch {
    // 没有 DSH 或凭据文件时静默回退到规则引擎
  }
  return null;
}

function openCodeGoLabel() {
  const model = process.env.OPENCODE_GO_MODEL || OPEN_CODE_DEFAULT_MODEL;
  return `AI 解读（OpenCode Go · ${model}）`;
}

export function getLLMConfig() {
  const forced = String(process.env.LLM_PROVIDER || '').trim().toLowerCase();
  if (forced === 'rule' || forced === 'none' || forced === 'off') return null;
  if (forced === 'deepseek') {
    return { provider: 'deepseek', label: 'DeepSeek（LLM）' };
  }
  if (forced === 'ollama') {
    return { provider: 'ollama', label: '本地 Ollama（LLM）' };
  }
  if (forced === 'opencode' || forced === 'opencode-go') {
    return readOpenCodeGoKey() ? { provider: 'opencode', label: openCodeGoLabel() } : null;
  }
  if (forced === 'auto' || forced === '') {
    if (process.env.DEEPSEEK_API_KEY) {
      return { provider: 'deepseek', label: 'DeepSeek（LLM）' };
    }
    if (readOpenCodeGoKey()) {
      return { provider: 'opencode', label: openCodeGoLabel() };
    }
    return null;
  }
  return null;
}

const SYSTEM_PROMPT = `你是一位温和、克制的中文命理解读师，熟悉八字命理文化。请基于给定的命盘数据，用现代、积极、不宿命的语气写一篇约 700–900 字的解读。

要求：
1. 只使用提供的数据，不要自行重新排盘，也不要编造新的干支、十神或五行数字；
2. 结构依次为【总览】【性格底色】【事业方向】【财运提示】【情感关系】【身心调养】【开运小贴士】【免责声明】；
3. 不使用恐吓、绝对化措辞；不做生死、疾病诊断、投资、法律、婚姻吉凶等具体预测；
4. 末尾【免责声明】写明：内容仅供娱乐与传统文化体验，不构成医疗、投资、法律等任何专业建议；
5. 直接输出正文，不要使用 Markdown 标题符号，不要提及人工智能、模型或提示词；
6. 语气像一位靠谱的朋友在聊天，具体、可执行，避免堆砌术语；
7. 全文必须使用简体中文，不得夹带任何英文单词、英文缩写、品牌名或英文括注。外来的概念必须译成自然中文，例如不要写“multitasking”，要写“多任务切换”；不要写“self-care”，要写“自我照顾”。`;

// 模型偶尔会夹带英文（如 multitasking）。这里做服务端兜底，保证流式输出也是纯中文。
const ZH_TERM_REPLACEMENTS = [
  [/\bmultitasking\b/gi, '多任务切换'],
  [/\bmulti-tasking\b/gi, '多任务切换'],
  [/\bself[- ]care\b/gi, '自我照顾'],
  [/\bwork[- ]life balance\b/gi, '工作与生活的平衡'],
  [/\bboundar(?:y|ies)\b/gi, '边界感'],
  [/\bcomfort zone\b/gi, '舒适区'],
  [/\bburnout\b/gi, '过度消耗'],
  [/\bmindfulness\b/gi, '正念'],
  [/\bFOMO\b/gi, '错失焦虑'],
  [/\bflow\b/gi, '心流'],
  [/\bdeadline\b/gi, '截止时间'],
  [/\bto-?do list\b/gi, '待办清单'],
  [/\bschedule\b/gi, '日程'],
  [/\broutine\b/gi, '日常习惯'],
  [/\bhobbies\b/gi, '兴趣爱好'],
  [/\bhobby\b/gi, '兴趣爱好'],
  [/\bemail\b/gi, '邮件'],
  [/\bmeeting\b/gi, '会议'],
  [/\bproject\b/gi, '项目'],
  [/\bplan\b/gi, '计划'],
  [/\bhabit\b/gi, '习惯'],
  [/\bgoals?\b/gi, '目标'],
  [/\bfocus\b/gi, '专注'],
  [/\bcareer\b/gi, '职业发展'],
  [/\bjob\b/gi, '工作'],
  [/\bprofessional\b/gi, '专业人士'],
  [/\bOK\b/g, '好'],
  [/\bokay\b/gi, '好'],
  [/\bAI\b/gi, '人工智能'],
  [/\bapp\b/gi, '应用'],
  [/\bPPT\b/gi, '演示文稿'],
  [/\bExcel\b/gi, '电子表格'],
  [/\bWord\b/gi, '文档'],
  [/\bPDF\b/gi, '文档'],
  [/\bonline\b/gi, '线上'],
  [/\boffline\b/gi, '线下'],
  [/\bteam\b/gi, '团队'],
  [/\bleader\b/gi, '领导者'],
  [/\bpartner\b/gi, '伴侣'],
  [/\bsleep\b/gi, '睡眠'],
  [/\brelax\b/gi, '放松'],
  [/\bstress\b/gi, '压力'],
  [/\banxiety\b/gi, '焦虑'],
];

const ASCII_WORD_RE = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;

export function sanitizeReadingText(text) {
  let out = String(text ?? '');
  for (const [pattern, replacement] of ZH_TERM_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  // 极端情况的兜底：提示词没管住时，宁可删掉残留英文，也不让英文出现在解读里。
  out = out.replace(ASCII_WORD_RE, '');
  out = out.replace(/[ \t]{2,}/g, ' ');
  out = out.replace(/\s+([，。；：！？、）】》])/g, '$1');
  out = out.replace(/([（【《])\s+/g, '$1');
  out = out.replace(/\(\s*\)/g, '');
  return out;
}

async function* chineseOnlyStream(source) {
  let pending = '';
  const trailingAscii = /(?:[A-Za-z]+(?:['’-][A-Za-z]+)*)(?:[ \t]+[A-Za-z]+(?:['’-][A-Za-z]+)*)*$/u;
  for await (const delta of source) {
    if (!delta) continue;
    pending += delta;
    const match = trailingAscii.exec(pending);
    let tail = '';
    if (match) {
      tail = match[0];
      pending = pending.slice(0, pending.length - tail.length);
    }
    if (pending) {
      const clean = sanitizeReadingText(pending);
      if (clean) yield clean;
    }
    pending = tail;
  }
  if (pending) {
    const clean = sanitizeReadingText(pending);
    if (clean) yield clean;
  }
}

export function buildChartBrief(chart) {
  const p = chart.pillars;
  const pillarText = ['year', 'month', 'day', 'time']
    .map((k) => {
      const v = p[k];
      if (!v) return '';
      if (v.unknown) return '时柱：未知';
      const hide = (v.hideGan || []).map((h) => `${h.gan}(${h.shiShen})`).join('、');
      return `${v.label}：${v.ganZhi}｜天干十神 ${v.shiShenGan}｜纳音 ${v.naYin}｜藏干 ${hide}`;
    })
    .filter(Boolean)
    .join('\n');

  return [
    `称呼：${chart.name || '有缘人'}（${chart.gender === 'female' ? '女' : '男'}）`,
    `公历：${chart.solar.text}`,
    `农历：${chart.lunar.text}`,
    `生肖：${chart.shengXiao}；星座：${chart.xingZuo}`,
    `日主：${chart.dayMaster.title}（${chart.dayMaster.yinYang}${chart.dayMaster.element}）`,
    `四柱：\n${pillarText}`,
    `五行数量：木${chart.fiveElements['木']} 火${chart.fiveElements['火']} 土${chart.fiveElements['土']} 金${chart.fiveElements['金']} 水${chart.fiveElements['水']}`,
    `五行缺失：${chart.missingElements.length ? chart.missingElements.join('、') : '无'}`,
    `十神归类计数：比劫${chart.shiShenCount['比劫']} 食伤${chart.shiShenCount['食伤']} 财星${chart.shiShenCount['财星']} 官杀${chart.shiShenCount['官杀']} 印星${chart.shiShenCount['印星']}`,
    `日主气势粗算：${chart.strength.label}（同党${chart.strength.same}，异党${chart.strength.other}）`,
    `开运参考：元素${chart.lucky.element}，颜色${chart.lucky.color}，方位${chart.lucky.direction}，数字${chart.lucky.numbers}`,
    chart.timeUnknown ? '注意：出生时辰未知，只有三柱，请在文中说明这一点，不要猜测时柱。' : '',
  ].filter(Boolean).join('\n');
}

async function* streamDeepSeek(chart, signal) {
  const base = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/+$/, '');
  const url = `${base}/chat/completions`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY || ''}`,
    },
    body: JSON.stringify({
      model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
      stream: true,
      temperature: 0.8,
      max_tokens: 1400,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `命盘数据：\n${buildChartBrief(chart)}\n\n请用简体中文开始解读，全文不要出现英文单词。` },
      ],
    }),
    signal,
  });
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => '');
    throw new Error(`DeepSeek 请求失败（HTTP ${res.status}）${detail ? `：${detail.slice(0, 200)}` : ''}`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      try {
        const json = JSON.parse(data);
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) yield delta;
      } catch {
        // 忽略无法解析的心跳/空行
      }
    }
  }
}

async function* streamOpenCode(chart, signal) {
  const key = readOpenCodeGoKey();
  if (!key) {
    const err = new Error('未配置 OpenCode Go 凭据');
    err.code = 'LLM_NOT_CONFIGURED';
    throw err;
  }
  const base = (process.env.OPENCODE_GO_BASE_URL || OPEN_CODE_DEFAULT_BASE).replace(/\/+$/, '');
  const model = process.env.OPENCODE_GO_MODEL || OPEN_CODE_DEFAULT_MODEL;
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
      'x-opencode-session': randomUUID(),
      'x-opencode-client': 'fortune-h5',
    },
    body: JSON.stringify({
      model,
      stream: true,
      temperature: 0.8,
      max_tokens: 1400,
      thinking: { type: 'disabled' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `命盘数据：\n${buildChartBrief(chart)}\n\n请用简体中文开始解读，全文不要出现英文单词。` },
      ],
    }),
    signal,
  });
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => '');
    throw new Error(`OpenCode Go 请求失败（HTTP ${res.status}）${detail ? `：${detail.slice(0, 200)}` : ''}`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      try {
        const json = JSON.parse(data);
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) yield delta;
      } catch {
        // 忽略无法解析的心跳/空行
      }
    }
  }
}

async function* streamOllama(chart, signal) {
  const base = (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  const res = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.OLLAMA_MODEL || 'deepseek-r1:7b-16k',
      stream: true,
      think: false,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `命盘数据：\n${buildChartBrief(chart)}\n\n请用简体中文开始解读，全文不要出现英文单词。` },
      ],
      options: { temperature: 0.8, num_predict: 1400 },
    }),
    signal,
  });
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Ollama 请求失败（HTTP ${res.status}）${detail ? `：${detail.slice(0, 200)}` : ''}`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line) continue;
      try {
        const json = JSON.parse(line);
        if (json.message?.content) yield json.message.content;
        if (json.done) return;
      } catch {
        // 忽略不完整行
      }
    }
  }
}

export async function* generateReadingStream(chart) {
  const cfg = getLLMConfig();
  if (!cfg) {
    // 由调用方回退到规则引擎
    const err = new Error('未配置 LLM');
    err.code = 'LLM_NOT_CONFIGURED';
    throw err;
  }
  const timeoutMs = Number(process.env.LLM_TIMEOUT_MS || 120000);
  const signal = AbortSignal.timeout(timeoutMs);
  const source = cfg.provider === 'deepseek'
    ? streamDeepSeek(chart, signal)
    : cfg.provider === 'opencode'
      ? streamOpenCode(chart, signal)
      : streamOllama(chart, signal);
  yield* chineseOnlyStream(source);
}
