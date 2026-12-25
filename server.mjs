import http from 'node:http';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeChart } from './lib/chart.mjs';
import { ruleReading } from './lib/reading.mjs';
import { getLLMConfig, generateReadingStream } from './lib/llm.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1024 * 1024) throw new Error('请求体过大');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('请求体不是合法的 JSON');
  }
}

async function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  try {
    rel = decodeURIComponent(rel);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad path');
    return;
  }
  const filePath = path.resolve(PUBLIC_DIR, rel);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }
  try {
    const stat = await fsp.stat(filePath);
    if (stat.isDirectory()) throw new Error('is directory');
    const data = await fsp.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': data.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });
    if (req.method === 'HEAD') res.end();
    else res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

async function handleChart(req, res) {
  const input = await readJson(req);
  const chart = computeChart(input);
  sendJson(res, 200, chart);
}

async function handleReading(req, res) {
  const body = await readJson(req);
  const chart = body.chart;
  if (!chart || !chart.pillars || !chart.dayMaster || !chart.fiveElements) {
    sendJson(res, 400, { error: '缺少命盘数据，请先排盘' });
    return;
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(': connected\n\n');

  let disconnected = false;
  res.on('close', () => {
    if (!res.writableEnded) disconnected = true;
  });

  const send = (obj) => {
    if (disconnected || res.writableEnded) return;
    res.write(`data: ${JSON.stringify(obj)}\n\n`);
  };

  const cfg = getLLMConfig();
  send({ type: 'meta', engine: cfg ? cfg.label : '本地规则引擎' });

  let sentChars = 0;
  try {
    if (cfg) {
      try {
        for await (const delta of generateReadingStream(chart)) {
          if (disconnected) return;
          if (!delta) continue;
          sentChars += delta.length;
          send({ type: 'delta', text: delta });
        }
        if (sentChars === 0) throw new Error('LLM 未返回内容');
        send({ type: 'done' });
        res.end();
        return;
      } catch (err) {
        if (disconnected) return;
        console.error('[reading] LLM 失败：', err.message);
        if (sentChars > 0) {
          send({ type: 'delta', text: `\n\n（AI 解读中断：${String(err.message).slice(0, 120)}。可刷新重试，或清空 LLM_PROVIDER 使用本地规则解读。）` });
          send({ type: 'done', fallback: true });
          res.end();
          return;
        }
        send({ type: 'meta', engine: '本地规则引擎（LLM 不可用，已自动回退）' });
      }
    }

    const text = ruleReading(chart);
    for (let i = 0; i < text.length; i += 24) {
      if (disconnected) return;
      send({ type: 'delta', text: text.slice(i, i + 24) });
      await sleep(16);
    }
    send({ type: 'done' });
    res.end();
  } catch (err) {
    console.error('[reading] 生成失败：', err);
    send({ type: 'error', message: String(err.message || err) });
    if (!res.writableEnded) res.end();
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    if (pathname === '/api/health') {
      sendJson(res, 200, { ok: true, llm: getLLMConfig()?.label || '本地规则引擎', time: new Date().toISOString() });
      return;
    }
    if (pathname === '/api/chart' && req.method === 'POST') {
      await handleChart(req, res);
      return;
    }
    if (pathname === '/api/reading' && req.method === 'POST') {
      await handleReading(req, res);
      return;
    }
    if (pathname === '/favicon.ico') {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method === 'GET' || req.method === 'HEAD') {
      await serveStatic(req, res, pathname);
      return;
    }
    sendJson(res, 404, { error: '接口不存在' });
  } catch (err) {
    if (res.headersSent) {
      if (!res.writableEnded) res.end();
      return;
    }
    const status = /日期|时间|年份|月份|不正确|不存在|检查/.test(String(err.message)) ? 400 : 500;
    if (status === 500) console.error('[server] 未处理错误：', err);
    sendJson(res, status, { error: String(err.message || '服务器错误') });
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`端口 ${PORT} 已被占用，请换一个端口：$env:PORT=8788; node server.mjs`);
  } else {
    console.error('[server] 启动失败：', err);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const cfg = getLLMConfig();
  console.log(`[fortune-h5] 已启动：http://${HOST}:${PORT}`);
  console.log(`[fortune-h5] 解读引擎：${cfg ? cfg.label : '本地规则引擎（未配置 LLM，可用 LLM_PROVIDER=deepseek|ollama 开启）'}`);
});
