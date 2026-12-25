# 知命 · 东方命理体验（MVP）

给用户算命的 H5 网页：输入生辰 → 排出八字命盘 → 流式文字解读 → 生成两张可保存的图卡（八字命盘、五行能量）。
**仅供娱乐与传统文化体验**，不构成医疗、投资、法律等任何专业建议。

## 已实现

- 公历 / 农历（含闰月）出生日期，公历 1900–2100
- 性别（乾造 / 坤造）、可选称呼
- 时辰未知（只排年、月、日三柱）
- 出生地 → 真太阳时校正（经度差 + 均时差近似）
- 四柱：天干地支、十神、藏干、纳音、空亡；生肖、星座、命宫、身宫、胎元
- 五行分布（天干地支本气计数，不含藏干）
- 文字解读：默认自动使用本机 DSH 里的 OpenCode Go 凭据（模型 `deepseek-v4.1-flash`，服务端读取，浏览器端不接收也不展示任何 key），SSE 流式输出；失败自动回退本地规则引擎
- 也支持 DeepSeek 官方 API、本机 Ollama（通过环境变量切换，见下）
- 两张 Canvas 模板图卡（1080×1440 PNG）：八字命盘、五行能量雷达图，页面内展示并可下载
- 免责声明 + AI 辅助生成标识

## 启动

本机 `node` 不在 PATH 里，用随 DSH 附带的 Node：

```powershell
cd C:\Users\GZH\Documents\deepseek-harness\default-workspace\fortune-h5
& 'C:\Users\GZH\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe' server.mjs
```

然后打开 <http://127.0.0.1:8787>。

换端口：`$env:PORT=8788; ... node server.mjs`。

## PWA（添加到手机主屏幕）

项目已带完整的 PWA 配置：

- `public/manifest.webmanifest`：应用名「知命」、独立窗口（`standalone`）、主题色、192/512 图标和 maskable 图标
- `public/sw.js`：Service Worker，预缓存页面外壳，离线也能打开页面；`/api/` 一律走网络，排盘、AI 解读和 SSE 不缓存
- `public/icons/`：由 `node scripts/generate-icons.mjs` 生成，重新生成用 `npm run icons`
- 页面会自动注册 Service Worker；支持的浏览器会显示「安装到手机」按钮，iPhone Safari 会显示“分享 → 添加到主屏幕”的提示

手机使用要求 **HTTPS**（`localhost` 调试除外）。安装方式：

- 安卓 Chrome：打开网址 → 菜单 →「安装应用 / 添加到主屏幕」
- iPhone：用 **Safari** 打开 → 底部分享按钮 →「添加到主屏幕」
- QQ / 微信内置浏览器不支持安装，需点右上角「在浏览器打开」后再操作

## 部署到 Render 免费版

项目已带 `render.yaml`（免费 Web Service，Node 22，`HOST=0.0.0.0`，健康检查 `/api/health`）。

1. 把 `fortune-h5` 推到一个 Git 仓库（GitHub 等，**不要提交** `node_modules`、`.cache`、任何 key）。
2. Render 控制台 → **New** → **Blueprint** → 选这个仓库；Render 读取 `render.yaml`。
3. 部署时 `OPENCODE_GO_API_KEY` 会提示填写（`sync: false`，不进入仓库），粘贴本机 DSH 凭据里的值即可；若留空会回退本地规则引擎。
4. 部署完成后访问 Render 给出的 `https://fortune-h5-xxxx.onrender.com`，检查 `/api/health` 的 `llm` 是否为 `AI 解读（OpenCode Go · deepseek-v4.1-flash）`。

注意：Render 免费实例空闲约 15 分钟后休眠，首次访问要等 30–60 秒冷启动；750 小时/月。公网链接没有访问密码，任何拿到链接的人都会消耗你的 OpenCode Go 额度，正式分享前建议加访问码或限流。

## LLM 解读（已用你的 key，前端无需填写）

服务端默认 `LLM_PROVIDER=auto`，按下面顺序自动选：

1. 环境变量有 `DEEPSEEK_API_KEY` → 走 DeepSeek 官方 API；
2. 否则读取本机 DSH 凭据 `~/.dsh/.credentials.yaml` 里的 `OPENCODE_GO_API_KEY`（`DSH_HOME` 可改目录）→ 走 OpenCode Go 网关 `https://opencode.ai/zen/go/v1`，模型 `deepseek-v4.1-flash`，并自动带上网关要求的 `x-opencode-session` 头；
3. 两者都没有（或都失败且尚未输出任何字）→ 自动回退本地规则引擎，页面会如实标注引擎。

key 全程只在服务端读取，不写进前端、接口响应或日志；页面没有也不需要有 key 输入框。用户直接打开页面即可。部署到云平台时，用环境变量 `OPENCODE_GO_API_KEY` 注入，服务端同样优先读取环境变量。

想换引擎时启动前设置环境变量：

```powershell
# 强制本机 Ollama（需要先 ollama serve / 已运行）
$env:LLM_PROVIDER = 'ollama'
$env:OLLAMA_MODEL = 'deepseek-r1:7b-16k'   # 默认值
& 'C:\Users\GZH\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe' server.mjs

# 强制 DeepSeek 官方 API
$env:LLM_PROVIDER = 'deepseek'
$env:DEEPSEEK_API_KEY = '<你的 DeepSeek key>'
& 'C:\Users\GZH\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe' server.mjs
```

其它环境变量：`OPENCODE_GO_MODEL`、`OPENCODE_GO_BASE_URL`、`OPENCODE_GO_API_KEY`（覆盖本机凭据）、`DEEPSEEK_MODEL`（默认 `deepseek-chat`）、`DEEPSEEK_BASE_URL`、`OLLAMA_URL`（默认 `http://127.0.0.1:11434`）、`LLM_TIMEOUT_MS`（默认 120000）、`LLM_PROVIDER=rule|none` 强制规则引擎。

OpenCode Go 请求显式发送 `thinking: { type: 'disabled' }`，只把 `delta.content` 推给前端，忽略 `reasoning_content`，避免把思考过程展示给用户或拖慢输出。实测一次流式请求首字约 1.8 秒、127 token 约 3.7 秒。

> 本机 Ollama 的 `deepseek-r1:7b-16k` 很慢（80 token 约 49 秒），不建议演示用。LLM 失败（未配置、超时、报错）时，如果还没输出任何内容，会自动回退到规则引擎并在页面标注；若输出到一半失败，则保留已生成部分并提示。

## 接口

- `GET /api/health` → `{ ok, llm, time }`
- `POST /api/chart` → 排盘 JSON。请求体示例：

```json
{ "calendar": "solar", "year": 1990, "month": 5, "day": 20, "hour": 14, "minute": 30,
  "timeUnknown": false, "gender": "male", "name": "测试", "city": "" }
```

农历时 `month` 为正数，闰月另传 `"leap": true`。

- `POST /api/reading` → SSE 流。请求体 `{ "chart": <上一步返回的命盘 JSON> }`，事件为 `data: {"type":"meta"|"delta"|"done"|"error", ...}`。

## 测试

集成与 DOM 冒烟脚本会自动启动一个临时的规则引擎服务（端口 8791/8792），无需先启动 8787，也不会消耗你的 LLM 额度。要测正在运行的服务则设置 `BASE_URL`（如 `$env:BASE_URL='http://127.0.0.1:8787'`）。在 `fortune-h5` 目录执行：

```powershell
$node = 'C:\Users\GZH\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'

# 1) 单元 + 静态一致性（不需要服务）
& $node test/check.mjs
& $node test/static.mjs

# 2) 接口集成：首页 / health / 公历与农历排盘 / 真太阳时 / 非法日期 400 / SSE meta+delta+done
& $node test/integration.mjs

# 3) DOM 冒烟：jsdom 加载真实 index.html + app.js，提交表单并等解读流完成
& $node test/dom-smoke.mjs

# 4) 图卡服务端真实渲染 + 版面检查（不需要服务）
& $node test/render-cards.mjs      # 输出 PNG 到 ../.cache/fortune-h5/card-pillar.png、card-element.png
& $node test/card-layout.mjs      # 用 Skia 字形度量检查越界/重叠/系统字体
```

`card-layout.mjs` 用 @napi-rs/canvas（Skia）真实渲染图卡，记录每个 fillText 的包围盒：示例命盘下「八字命盘」50 段文本边界 L110/R976/T104/B1368，「五行能量」26 段边界 L177/R964/T104/B1372，均无越界、无严重重叠，KaiTi/SimSun/Microsoft YaHei 字体存在。生成的样张可用于人工查看实际观感。

覆盖：已知命盘对照（1990-05-20 14:30 → 庚午 辛巳 乙酉 癸未）、五行计数、十神归类、日主气势、农历往返、时辰未知、真太阳时（乌鲁木齐 14:30 → 12:24）、非法日期报错、规则解读结构与确定性、app.js 引用的 31 个 id 全部存在、cards.js 导出与下载按钮对应、表单提交 → 排盘 → 四柱/五行/图卡尺寸/解读渲染 → 重置。

`dom-smoke.mjs` 用 jsdom 模拟浏览器，Canvas 用空实现的 2D 上下文代理，**不校验图片像素**；图卡实际观感需在浏览器里看。jsdom 是 devDependency。

> 为什么有 `.npmrc`：Windows 上 pnpm 默认的 junction 结构在 Node 24 下解析不到 jsdom 的传递依赖，故设置 `node-linker=hoisted` 并固定 npmmirror 源（本机直连 npmjs 不可达）。

## 目录

```
fortune-h5/
├─ server.mjs            # 零框架 Node HTTP 服务：静态文件 + /api/chart + /api/reading(SSE)
├─ lib/
│  ├─ chart.mjs          # 排盘：lunar-javascript + 真太阳时 + 五行/十神/气势/开运
│  ├─ reading.mjs        # 本地规则解读引擎（8 个小节，确定性）
│  └─ llm.mjs            # OpenCode Go（读取本机 DSH 凭据）/ DeepSeek / Ollama 流式解读
├─ public/
│  ├─ index.html         # 表单 + 结果结构
│  ├─ styles.css         # 暗色金墨风格，移动端优先
│  ├─ app.js             # 表单交互、结果渲染、SSE、下载
│  └─ cards.js           # Canvas 图卡渲染（命盘卡 / 五行雷达图）
├─ test/check.mjs        # 无依赖断言测试
├─ test/helpers.mjs      # 测试用临时规则引擎服务
└─ package.json
```

## 计算口径与边界（请在长期使用前确认）

- 排盘用 [lunar-javascript](https://www.npmjs.com/package/lunar-javascript) 1.7.9；子时换日、月柱以节气为界等均按该库默认口径。
- 真太阳时 = 北京时间 + (经度 − 120°) × 4 分钟 + 均时差近似（误差约 ±30 秒）；城市经度表内置 33 个城市，未列出的城市不校正。
- 五行统计只数四柱天干 + 地支本气，不含藏干；生克取木→火→土→金→水→木的通用顺序。
- 日主气势（偏旺/中和/偏弱）只按五行的同党/异党个数粗算，是简化提示，不是流派喜用神结论。
- 图片全部在浏览器本地用 Canvas 绘制，不依赖图片生成服务；因此中文字形与排版可控，也天然带有「AI 辅助生成」标识。
- 出生信息只随本次请求进入内存，不落盘、不写数据库；没有登录与历史记录。
- 公开运营前请自行确认：ICP 备案、生成式 AI 相关备案/登记、个人信息告知与删除机制；微信小程序/应用商店对「算命占卜」类目审核风险很高，建议只做 H5。
- 塔罗牌面、神像等素材如需使用，请用公有领域或自绘素材。
