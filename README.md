# 雾灯村 · 狼人杀

一款单机中文狼人杀 App。你与 5–8 位由 DeepSeek 驱动的 AI 村民围桌夜谈：他们会根据私密身份、性格、公开笔录与自己不断变化的“心证”发言、藏身份、带票和撒谎。AI 台词用本机 **VITS 多说话人中文语音模型**朗读，也可以用语音输入说自己的发言。

![首页](docs/screenshots/home.png)
![对局](docs/screenshots/game.png)
![复盘](docs/screenshots/result.png)
![独立版填入自己的 Key](docs/screenshots/apikey.png)

## 下载 APK

两个版本都可以在 [Releases](https://github.com/xupy6/wumiao-werewolf/releases) 下载：

| 版本 | 适合谁 | 依赖 |
| --- | --- | --- |
| **[雾灯村 · 独立版 APK](https://github.com/xupy6/wumiao-werewolf/releases/latest/download/Wumiao-1.0.1-standalone.apk)** | 直接安装使用、分享给别人 | 只需网络；首次打开自行填入 DeepSeek API Key |
| **[雾灯村 · 本机版 APK](https://github.com/xupy6/wumiao-werewolf/releases/latest/download/Wumiao-1.0.1-local.apk)** | 已经在这台手机运行 DSH 服务的人 | 需要 `127.0.0.1:4173` 服务；保留 VITS 开源语音 |

两个 APK 包名不同，可以同时安装。Android 7.0+。

独立版不包含任何 API Key：安装后点「点灯入局」，按提示填入**你自己的 DeepSeek Key**，Key 只存在本机 WebView 的 localStorage，不会上传到本项目服务器（项目也没有服务器）。声音使用 Android 系统 TTS，语音输入使用 Android 原生语音识别。

本机版要求先启动服务：

```bash
cd /root/workspace/werewolf-ai
./scripts/start.sh
```

也可以不装 APK，直接打开 **http://127.0.0.1:4173**，用 Chrome 菜单「添加到主屏幕」安装 PWA。

### APK 签名与安全

发布用的签名密钥只保存在构建机上（`~/.wumiao-signing/`），不会提交到仓库。独立版的 DeepSeek Key 由用户在 App 内填写，保存在 WebView localStorage，不进入 APK、仓库或任何中转服务器。

### 从源码构建 APK

见 [android/README.md](android/README.md)，或直接运行：

```bash
npm run build
./scripts/build-apk.sh
```

## 功能

- **6 / 8 / 9 人可选**
  - 6 人：2 狼、预言家、女巫、2 村民（无猎人）
  - 8 人：3 狼、预言家、女巫、猎人、2 村民
  - 9 人：3 狼、预言家、女巫、猎人、3 村民
- **完整流程**：看牌 → 夜晚（狼刀/查验/女巫用药）→ 天光 → 发言 → 投票 → 放逐 → 猎人开枪 → 下一夜 → 终局复盘。
- **自建 DeepSeek 多智能体**：8 位 AI 各有姓名、职业、性格、说话风格与音色；每局随机入座，随机分牌。不是 DeepSeek Harness；Agent 循环、人格、心证与决策都在本项目内。
- **开局可指定身份**，或把身份交给随机；六人局自动禁用猎人。
- **AI 语音**：本机版使用 VITS 多说话人中文模型（Theresa 22kHz / Fanchen 16kHz）（Apache-2.0），每种角色不同音色；独立 APK 使用 Android 系统 TTS，失败回退浏览器朗读。
- **ASR 语音输入**：在轮到发言时点击麦克风，用浏览器 Web Speech 识别中文；不支持时明确提示改用文字。
- **博弈心证**：贝叶斯怀疑更新、票型预判、狼队威胁评估、收益函数、level-k 式跟票估计。
- **NLP 侧写**：分析发言中的含糊、自证、攻击性、证据密度和复读程度，作为 AI 更新怀疑的弱信号；终局展示每位 AI 的语言侧写。
- **终局复盘**：翻牌、胜负手、你投中狼的比例、AI 心证曲线、语用可疑度、完整笔录与私记。
- **本地优先与隐私**：API Key 只在服务端 `.env`；语音合成在本机完成；一局结束后不会上传对局记录。
- **可安装 PWA**：Manifest、192/512 图标、离线应用外壳缓存。
- **界面**：参考 GitHub 上的 [`frontend-design`](https://github.com/anthropics/skills/tree/main/skills/frontend-design) 设计技能；图标来自开源 [Lucide](https://lucide.dev/)；全部插画/月亮/狼徽为项目内 SVG。

## 自建 Agent（不是 DeepSeek Harness）

AI 村民不是接 DeepSeek Harness 或某个现成聊天框架，而是本项目自己写的多智能体层：每个角色有自己的私有信息、心证表、性格提示词、发言 JSON 协议；投票/刀人/用药由本地博弈函数决策，DeepSeek 只负责生成公开发言。独立 APK 里这套引擎与状态机直接跑在 WebView 内，通过 DeepSeek 官方接口请求；本机版则由 Node 运行同一套代码。

## 技术结构

```text
React + Vite + TypeScript
  ├── 首页 / 身份牌 / 圆桌 / 夜谈笔录 / 操作栏 / 终局复盘
  ├── 浏览器 Web Speech ASR
  └── 共享 Audio 元素 + 服务端 TTS 缓存

Node + Express（server/）
  ├── engine.js       确定性狼人杀状态机、胜负、猎人、事件
  ├── agents.js       DeepSeek Agent：人格 + 私有信息 + 局势 → 结构化发言
  ├── gameTheory.js   贝叶斯心证 / 狼刀威胁 / 投票收益 / 预判票型
  ├── nlp.js          中文语用特征与终局侧写
  ├── deepseek.js     Chat Completions 客户端（超时/重试/JSON 解析）
  └── tts.js          VITS 本地 worker → Edge TTS 回退 → 音频缓存
        └── vits_worker.py  sherpa-onnx VITS 双模型，常驻进程
```

每个 AI 村民的发言提示词包含：自己的身份与私密信息、公开笔录、场上身份宣称、当前心证 Top4、性格与说话风格、难度对应的策略。模型输出结构化 JSON（发言、指控、信任、身份宣称、情绪、内部策略），服务端再更新所有 AI 的心证。AI 的投票与狼刀由独立的博弈函数完成，不依赖模型是否擅长数学。

## 本地开发

```bash
cd /root/workspace/werewolf-ai
npm install
npm run build
npm start            # http://127.0.0.1:4173
```

开发模式（两个终端）：

```bash
npm run dev          # Vite :5173，代理 /api 到 4173
npm run dev:server
```

### 环境变量

复制 `.env.example` 为 `.env`：

```dotenv
PORT=4173
HOST=127.0.0.1
DEEPSEEK_API_KEY=...
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
EDGE_TTS_BIN=/opt/python/bin/edge-tts
```

`HOST=0.0.0.0` 可让局域网设备访问；本服务没有登录鉴权，不建议在不可信网络中开放。

### 开源语音

VITS 中文双模型约 240 MB，下载一次：

```bash
python3 scripts/download-vits.py
```

依赖：

```bash
python3 -m pip install sherpa-onnx soundfile
```

模型文件放在：
- `models/vits-zh-theresa/`：Theresa 22.05kHz，804 个女声音色
- `models/vits-zh-fanchen/`：Fanchen-C 16kHz，187 个男女声音色

如果模型缺失，服务会自动回退到 Edge TTS；Edge 也不可用时，前端回退到系统 `speechSynthesis`。本项目的模型文件已下载并验证可合成。

### 测试

```bash
npx tsc --noEmit
node --check server/*.js
```

已实际验证：6 人/8 人开局与完整对局、夜间狼刀/验人/女巫、发言、投票、猎人、终局复盘、DeepSeek 结构化发言、VITS 双模型中文语音合成、字幕与音频同步显示、PWA 打开和页面无控制台错误。真实麦克风 ASR 依赖设备权限与浏览器支持，需在手机上手动授权。

## 目录

```text
server/           游戏引擎、Agent、NLP、博弈、TTS
src/              React 界面
src/components/   首页、身份、圆桌、笔录、行动、复盘、抽屉
src/lib/          API、语音播放、ASR、标签
public/           PWA 图标 / manifest / service worker
models/vits-zh-theresa/    VITS 中文双模型（大文件）
scripts/          模型下载、图标生成
docs/screenshots/ 视觉截图
design-notes.md   设计规划与自查
```

## 已知边界

- 独立 APK 的 API Key 保存在本机 WebView localStorage，未做硬件加密；请使用单独的、限额的 DeepSeek Key。
- 本机版 APK / PWA 的对局存放在服务端内存，重启服务会丢失未结束的牌局；浏览器刷新仍可通过 `?game=` / localStorage 恢复。
- APK 用本机生成的签名密钥签名，密钥不在仓库；如换机重新构建，安装前需要卸载旧版。
- 本机 VITS 语音每句约 3–8 秒（手机 CPU），首次会略慢；界面会显示「正在备声」，字幕与声音同时出现，不再先跑字幕。
- 中文 ASR 使用浏览器能力，Chrome 支持最好；本地服务地址需是 `127.0.0.1` 或 HTTPS 才能申请麦克风权限。
- DeepSeek 不可用时，AI 会退化为本地人格模板，游戏仍可继续。

## 许可与来源

- VITS（Theresa / Fanchen-C）：Apache-2.0；`sherpa-onnx`：Apache-2.0。
- 设计参考：`anthropics/skills` 的 `frontend-design`（见 `.skills/frontend-design/`）。
- 图标：Lucide（ISC）。
- 本项目内的人物画像、月轮、狼徽、山村背景均为自制 SVG，不依赖外链图片。

详见 [THIRD_PARTY.md](THIRD_PARTY.md)。
