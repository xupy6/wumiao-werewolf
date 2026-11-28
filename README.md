# 雾灯村 · 狼人杀

一款单机中文狼人杀 App。你与 5–8 位由 DeepSeek 驱动的 AI 村民围桌夜谈：他们带着私密身份、性格、公开笔录和不断变化的“心证”发言、藏身份、带票和撒谎。

**v1.0.2 只有一个 APK，不再分“独立版 / 本机版”。** 所有玩家首次进入都必须填写自己的两把 Key：

- **DeepSeek API Key**：生成 AI 村民的发言与决策意图。
- **Qwen3-TTS API Key**（阿里云百炼）：把台词变成清晰语音。语音使用 2026 年最新的 **Qwen3-TTS-Flash** 云端模型，每个角色分配不同音色。

两把 Key 都只保存在手机 App 的本地 WebView 中，直接请求各自官方接口，不经过本项目服务器；也不在 APK、源码或 GitHub 里。

![首页](docs/screenshots/home.png)
![对局](docs/screenshots/game.png)
![复盘](docs/screenshots/result.png)
![填入两位 Key](docs/screenshots/apikey.png)

## 下载 APK

**[下载雾灯村 1.0.2 单版本 APK](https://github.com/xupy6/wumiao-werewolf/releases/latest/download/Wumiao-1.0.2.apk)**

Android 7.0+。安装后允许“安装未知应用”，打开 → 点「点灯入局」→ 填入 DeepSeek Key 和 Qwen-TTS Key → 保存并测试 → 开局。

- DeepSeek Key：[DeepSeek 开放平台](https://platform.deepseek.com/api_keys)
- Qwen-TTS Key：[阿里云百炼](https://bailian.console.aliyun.com/)（开通 Qwen-TTS，使用 `qwen3-tts-flash` 模型）
- 两边费用分别由各自的账户结算。

> 没有 Qwen-TTS Key 时，App 不允许开始游戏；这是为了保证声音确实来自 2026 模型而不是系统机械音。

## 功能

- **6 / 8 / 9 人局可选**
  - 6 人：2 狼、预言家、女巫、2 村民（无猎人）
  - 8 人：3 狼、预言家、女巫、猎人、2 村民
  - 9 人：3 狼、预言家、女巫、猎人、3 村民
- **完整流程**：看牌 → 夜间（狼刀/查验/女巫用药）→ 天光 → 发言 → 投票 → 放逐 → 猎人开枪 → 下一夜 → 终局复盘。
- **自建 DeepSeek 多智能体**：8 位 AI 各有姓名、职业、性格、说话风格和音色；每局随机入座、随机分牌。不是 DeepSeek Harness；Agent 循环、人格、心证与决策都在项目内。
- **Qwen3-TTS-Flash（2026）语音**：每位角色不同音色；字幕严格等到音频真正开始才出现，不再“字幕先跑”。
- **ASR 语音输入**：发言时点麦克风；Android APK 使用系统原生语音识别，浏览器环境使用 Web Speech。
- **博弈心证**：贝叶斯怀疑更新、票型预判、狼队威胁评估、收益函数、level-k 式跟票。
- **NLP 侧写**：含糊、自证、攻击性、证据密度、复读等语用信号，作为 AI 心证变化的输入；终局展示发言侧写。
- **终局复盘**：翻牌、胜负手、投中狼比例、AI 心证曲线、语用可疑度、完整笔录与私记。
- **界面**：参考 GitHub 上的 [`frontend-design`](https://github.com/anthropics/skills/tree/main/skills/frontend-design) 设计技能；图标来自开源 [Lucide](https://lucide.dev/)；人物、月亮、狼徽、山村均为项目内 SVG。

## 技术结构

```text
React + Vite + TypeScript（全部在 APK 内）
  ├── 首页 / 身份牌 / 圆桌 / 夜谈笔录 / 操作栏 / 终局复盘
  ├── 自建 Agent 状态机与游戏引擎（server/ 同构模块）
  ├── DeepSeek Chat 直连（用户 Key）
  ├── Qwen3-TTS 直连（用户 Key，失败回退系统语音）
  ├── Android 原生 TTS / ASR 桥接（WebView）
  └── 字幕与音频同步：音频 onplaying 后才放出对应台词
```

引擎模块：
- `server/engine.js`：狼人杀状态机、胜负、猎人、事件
- `server/agents.js`：Agent 人格 + 私有信息 + 公开笔录 → 结构化发言
- `server/gameTheory.js`：贝叶斯心证、狼刀威胁、投票收益、票型预判
- `server/nlp.js`：中文语用特征与终局侧写
- `server/deepseek.js`：最新 DeepSeek V4.1 Flash 客户端
- `src/lib/qwenTts.ts`：Qwen3-TTS 客户端（阿里云百炼）

独立 APK 使用同一套 TypeScript/JS 引擎直接运行在 WebView 内；DeepSeek 与 Qwen TTS 都由用户手机直连官方接口。

## 从源码构建 APK

```bash
cd /root/workspace/werewolf-ai
npm install
npm run build
./scripts/build-apk.sh
```

输出：`release/Wumiao-1.0.2.apk`。Android 工程与手工打包流程见 [android/README.md](android/README.md)。

发布签名密钥保存在构建机的 `~/.wumiao-signing/`，不会提交。换签名后安装需要先卸载旧版。

## 已知边界

- 必须联网；必须有自己的 DeepSeek Key 和 Qwen-TTS Key。Qwen-TTS 由阿里云计费。
- Qwen3-TTS 是云端模型：首次合成有网络延迟；界面会显示「正在备声」，字幕与声音同步出现。
- 独立 APK 的 Key 保存在本机 WebView localStorage，未做硬件加密；请使用单独、限额的 Key。
- 对局只存在当前页面内，关闭 App 后开始新局；本机服务仅用于托管静态开发页面。
- 语音识别需要麦克风权限；不支持语音识别的浏览器可打字。
- 旧版本 1.0.1 的本机 VITS 服务代码仍留在源码中用于开发，但不再参与单 APK 的声音。

## 许可与来源

- Qwen3-TTS-Flash：阿里云百炼在线模型；接口与音色见 [Qwen-TTS API 文档](https://help.aliyun.com/en/model-studio/qwen-tts-api)。
- DeepSeek：按 DeepSeek 服务条款使用。
- 设计参考 `anthropics/skills` 的 `frontend-design`；图标 Lucide（ISC）；字体 LXGW WenKai / Noto Serif SC（OFL）。
- 本项目内人物画像、月轮、狼徽、山村背景均为自制 SVG。

详见 [THIRD_PARTY.md](THIRD_PARTY.md)。
