# Kitesurf — 为 AI 智能体而生的浏览器

**Kitesurf** 是 Cloudflare 推出的全新**无状态、可高度扩展**的浏览器，完全运行在 Cloudflare Workers 之上，专为 AI 智能体（Agent）打造。它不是 Chromium 的精简版，而是从第一性原理出发、为「AI 模型」这类全新用户重新设计的浏览器引擎。

> 我们应该为每一个智能体提供一个在「对 AI 模型重要的事情」上表现卓越的浏览器，即使这意味着在「只对人类有用的东西」上做到极简。 —— Cloudflare 工程团队

在截图与 HTML 提取等常见智能体任务上，与 Chromium 相比：**CPU 消耗降低 3.1–3.8 倍，内存消耗降低 4.7–7.0 倍**，并已通过 **235,000+ 项 Web Platform Tests 子测试**。Beta 阶段在 Browser Run 中**完全免费**使用。

---

## 为什么需要 Kitesurf

像 Chromium 这样的浏览器引擎是**为人类设计的**，它们携带了大量 AI 模型根本不需要的开销：标签页管理、主题系统、扩展程序框架、无障碍树、动画合成器、像素级完美的排版微调……这些都是给眼睛看的，不是给模型读的。

问题在于：

1. **为错误的用户优化** —— 智能体不需要标签页和主题，它们需要的是 token 数量、上下文窗口、扩展性、性能与成本。
2. **成本高到无法普及** —— 单次截图任务 Chromium 需要约 271 MiB 内存。当你要并发运行成千上万个智能体会话时，这个数字直接决定商业模式是否成立。
3. **把 Web 锁在门外** —— 这种成本结构导致互联网的大部分内容只对参数化知识最丰富的昂贵模型开放，而把大量小型、专用的智能体应用完全锁在门外。

Kitesurf 主动舍弃只有人类才需要的特性，专注于对智能体真正重要的事情。

## 设计哲学：能无状态的地方，就应该无状态

**状态是让失败变得昂贵的东西。** 如果没有任何东西需要重建，那么从崩溃中恢复就只是「启动一个新的，然后重放请求」而已。

无状态组件天然是**可丢弃的**，也天然是**并行的**：一卡住就可以立刻杀掉它，可以同时跑一千个，可以按需求量调整规模，而不是维持一堆预热的实例。这与自动化场景完美契合——负载是爆发式到来的，最经济的做法就是启动一份「只按实际用量计费、用完即消失」的工作。

由此推导出四条原则：

| 原则 | 说明 |
| --- | --- |
| 用完即弃 | 每个 Isolate 廉价且可抛弃，失败的 RPC 调用可以安全地终止并重启 |
| 天然并行 | 没有共享状态意味着没有锁竞争，上千个渲染会话互不干扰 |
| 按需伸缩 | 不需要维护温热的浏览器池，规模完全跟随实际请求量 |
| 自包含且可重试 | 每次渲染请求都是自包含的原子操作，天然支持重试而无副作用 |

## 核心特性

- **极致轻量** —— 常见智能体任务上 CPU 降低 3.1–3.8×，内存降低 4.7–7.0×
- **完全无状态** —— 除保存会话状态的 Engine 外，所有组件均无状态
- **CDP 协议兼容** —— 完整支持 Chrome DevTools Protocol（WebSocket + HTTP REST）。Puppeteer、Playwright、chrome-remote-interface 甚至真实的 Chrome DevTools 前端，指向 Kitesurf 即可直接工作
- **全球边缘原生** —— 依托 Workers 平台，全球分布、自动扩展、就近执行，无需管理基础设施
- **严格标准合规** —— 通过 WPT 超过 23.5 万个子测试（DOM 97%、HTML 96%、Selection 99%、Encoding 99%），每周新增数百项
- **Quick Actions 就绪** —— 截图、生成 PDF、HTML 提取，一个 HTTP 请求即可完成
- **纵深防御沙箱** —— 所有网络出口收敛到唯一的 SandboxOutbound Worker，由 Dynamic Workers 强制执行
- **Rust 驱动的引擎** —— 基于 Blitz 模块化渲染引擎与 Stylo（Firefox 的 CSS 引擎），均由 Rust 编写
- **免费公测** —— 只需在端点加上 `browser=kitesurf` 参数即可切换

## 架构：一个请求的完整生命周期

Kitesurf 由四个关键组件构成，通过 Workers 内置的 RPC 系统协同工作：

```
客户端（Puppeteer / Playwright / MCP）
   │  CDP
   ▼
Engine        唯一公网组件 · 持有会话状态 · 处理 CDP WebSocket 与 REST API
   │  RPC
   ▼
PageScript    HTML/CSS 解析 · JS 执行 · DOM（每个页面/OOPIF 一个 isolate）
   │  Scene
   ▼
PageRenderer  栅格化 → PNG / JPEG / PDF
```

| 组件 | 职责 |
| --- | --- |
| **SandboxOutbound** | 唯一的网络出口。抓取任意外部资产是浏览器最危险的操作之一，Kitesurf 将其收敛到这一个 Worker：强制 CORS、注入浏览器形态请求头、过滤响应、为每个页面维护独立 Cookie Jar，违规请求直接返回 403 |
| **Engine** | 唯一面向公网的组件，也是唯一持有状态的组件。处理 CDP WebSocket 与 HTTP REST API。与名字给人的感觉相反，它其实是 Kitesurf 中最简单的组件 |
| **PageScript** | 每个新页面或跨进程 iframe（OOPIF）通过 Dynamic Workers 启动一个长生命周期的 isolate，包含干净的 `globalThis` 与 DOM `document`。HTML/CSS 解析使用 Blitz 与 Stylo；JS 与 Wasm 在同一 isolate 内执行。`eval` 由 Rust 编写的 Boa JS 引擎承接（待 Workers 原生支持后迁移） |
| **PageRenderer** | 从 PageScript 获取页面对象（scene），把一切栅格化进图像缓冲区，以 JPEG/PNG/PDF 返回。绘制由 blitz-paint 完成，文本整形与断行依赖 Parley。渲染器不持有页面状态，引擎可以在任何失败或卡住的 RPC 调用上安全地杀掉并重启它 |

## 技术栈

Kitesurf 并非从零重写一切，而是精心挑选并组合了一批高质量的开源组件：

| 组件 | 角色 |
| --- | --- |
| [Blitz](https://github.com/DioxusLabs/blitz) | 模块化渲染引擎，提供 HTML 解析与布局 |
| Stylo | Firefox 的高性能 CSS 引擎，负责样式解析与级联计算 |
| blitz-paint | Blitz 的绘制模块，把场景对象转换为像素 |
| Parley | 文本整形（glyph）、字体选择与断行 |
| [Boa JS](https://github.com/boa-dev/boa) | Rust 编写的 ECMAScript 引擎，专门处理 `eval` |
| Workers RPC | 组件间通信，无需 schema 与鉴权即可跨 isolate 调用 |
| Dynamic Workers | 按需为每个页面/OOPIF 启动隔离的 PageScript isolate |
| CDP | 对外协议，保证与现有浏览器自动化生态完全兼容 |

## 性能对比：赢在账单，输在墙钟

基于 14 个 URL 语料库上 5 次 Browser Run Quick Action 运行的**中位数**，比较 Chromium（热池）与 Kitesurf：

| 指标 | Kitesurf | Chromium（热池） | 相对表现 |
| --- | ---: | ---: | --- |
| CPU · 截图 | 380 ms | 1,173 ms | ✅ 降低 3.1× |
| CPU · HTML 提取 | 229 ms | 877 ms | ✅ 降低 3.8× |
| 内存 · 截图 | 57.8 MiB | 271.0 MiB | ✅ 降低 4.7× |
| 内存 · HTML 提取 | 39.4 MiB | 273.7 MiB | ✅ 降低 7.0× |
| 墙钟 · 截图 | 1,148 ms | 637 ms | ⚠️ 慢 1.8× |
| 墙钟 · HTML 提取 | 820 ms | 472 ms | ⚠️ 慢 1.7× |

**Kitesurf 赢在内存与 CPU——真正决定账单的东西**，对爆发式、AI 驱动的负载，这直接转化为「相同预算下能跑多少个会话」。**Chromium 赢在墙钟时间**：一个预热好的 JIT 编译器，总会赢过一个冷启动的软件渲染器。如果延迟是第一优先级，Chromium 仍是更好的选择。

## 标准兼容（Web Platform Tests）

Kitesurf 使用 [Web Platform Tests](https://web-platform-tests.org/) 进行标准符合性验证，对智能体最关键的领域覆盖率尤为强劲：DOM 97%、HTML 96%、Selection 99%、SVG 97%、Encoding 99%、CORS 95%、XHR 95%、URL 83%。

目前已能正确渲染 TodoMVC（vanilla / React / Vue / Angular / Preact）、Wikipedia、Hacker News、Cloudflare Blog，以及大部分 Cloudflare Dashboard。

## 使用场景

**非常适合：** AI 智能体渲染网页（可接受非像素级完美渲染）、一次性 Quick Actions（提取内容 / 生成 PDF / 截图）、爆发式 AI 负载、需要大规模并发抓取的场景。

**暂不适用：** 播放视频或渲染 WebGL、需要真实 TLS 指纹通过 bot-challenge、长期认证会话、像素级完美的视觉回归测试。上述场景请使用 Browser Run 默认浏览器（Chromium）。

判断某个站点是否兼容的最佳方式，就是**直接试一下**。

## 快速上手

只需在 Browser Run 端点 URL 中加入 `browser=kitesurf` 参数，现有的 Puppeteer、Playwright、chrome-remote-interface 或任何会说 MCP 与 CDP 的智能体都能立刻工作：

```shell
# 使用 Kitesurf 生成页面截图
curl -X POST 'https://api.cloudflare.com/client/v4/accounts/<ACCOUNT_ID>/browser-run/screenshot?browser=kitesurf' \
  -H 'Authorization: Bearer <API_TOKEN>' \
  -H 'Content-Type: application/json' \
  -d '{ "url": "https://example.com" }' \
  --output "screenshot.png"
```

```javascript
// Puppeteer：唯一的区别是 wsEndpoint 上加入 browser=kitesurf
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.connect({
  browserWSEndpoint:
    `wss://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/browser-run/devtools/browser?browser=kitesurf`,
  headers: { Authorization: `Bearer ${API_TOKEN}` },
});

const page = await browser.newPage();
await page.goto('https://developers.cloudflare.com', { waitUntil: 'networkidle0' });
const html = await page.content();   // 提取 HTML 供 LLM 消费
await page.screenshot({ path: 'shot.png' });
await browser.close();
```

将 `<ACCOUNT_ID>` 替换为你的 Cloudflare 账户 ID，`<API_TOKEN>` 替换为 Browser Run API 令牌。更多用法（PDF、Playwright、MCP 客户端配置）请参考 [Kitesurf 开发者文档](https://developers.cloudflare.com/browser-run/kitesurf/)。

## 相关链接

- [Cloudflare 官方博客：Kitesurf 发布公告](https://blog.cloudflare.com/kitesurf/)
- [Kitesurf 开发者文档](https://developers.cloudflare.com/browser-run/kitesurf/)
- [Browser Run 文档](https://developers.cloudflare.com/browser-run/)
