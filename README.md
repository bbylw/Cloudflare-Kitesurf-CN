![Kitesurf 标志](https://raw.githubusercontent.com/cloudflare/kitesurf/main/.github/assets/kitesurf_logo.png)

# Kitesurf

Kitesurf 是一个运行在 Cloudflare Workers 上的实验性浏览器引擎。它解析 HTML、应用 CSS、运行页面 JavaScript 并渲染截图——不需要 Chrome，也不需要浏览器容器。

Kitesurf 实现了 [Chrome DevTools Protocol（CDP）](https://chromedevtools.github.io/devtools-protocol/)，因此可以与 Puppeteer 等 CDP 客户端配合使用。

> [!IMPORTANT]
> Kitesurf 需要 Cloudflare Dynamic Workers 为页面创建隔离的 Worker。Dynamic Workers 属于 [Workers 付费计划](https://developers.cloudflare.com/dynamic-workers/pricing/)。
> 本地开发使用 `wrangler dev`。在 Cloudflare 上运行 Kitesurf 需要 Workers 付费计划。

> [!WARNING]
> 不要在本地 Kitesurf 上打开不可信站点，包括 [Docker 镜像](#使用-docker-运行)。本地运行时，Kitesurf 在 `workerd` 中执行页面 JavaScript，而 [`workerd` 不是加固沙箱](https://developers.cloudflare.com/workers/local-development/#security-considerations)。

## 环境要求

- [Bazelisk](https://github.com/bazelbuild/bazelisk)，安装为 `bazel`。Bazel 负责构建一切：它会自行下载固定版本的 Bazel、Rust 工具链、wasm-bindgen 与 binaryen。
- Node.js 22 或更高版本
- pnpm 9.15.4（仓库在 `package.json` 中固定了该版本）
- macOS 上需要 Apple 开发者工具与 macOS SDK
- Linux 上需要 GCC 及 libstdc++ 开发文件（Debian 与 Ubuntu 上执行 `sudo apt install g++`）。缺少它们时，首个 Rust host 工具会链接失败并报 `cannot find -lstdc++`。
- 通过 [rustup](https://rustup.rs/) 安装的 Rust，仅在编辑 vendored crate 补丁时需要。`rust-toolchain.toml` 固定了与 Bazel 使用的同一个 nightly。

若尚未安装 pnpm，请单独安装：

```bash
npm install --global pnpm@9.15.4
```

## 在本地构建与运行

克隆仓库并安装依赖：

```bash
git clone https://github.com/cloudflare/kitesurf.git
cd kitesurf
pnpm install --frozen-lockfile
```

构建并启动本地引擎：

```bash
pnpm run dev
```

引擎监听 `http://127.0.0.1:8787`。访问 `http://127.0.0.1:8787/health` 确认它正在运行。

根 URL 显示着陆页，其中有在 Chrome DevTools 中打开 URL 的表单、示例页面，以及给智能体和其他客户端使用的 CDP 端点。参见[使用 Chrome DevTools](#使用-chrome-devtools)。

`pnpm run dev` 会先用 Bazel 构建 WebAssembly 模块以及页面与渲染器 bundle，然后启动 `wrangler dev`。首次构建会编译 Rust 核心及其 vendored crate，因此耗时较长；之后的构建会复用 Bazel 缓存。

若 `8787` 端口已被占用，设置 `KITESURF_PORT`：

```bash
KITESURF_PORT=8799 pnpm run dev
```

### 在本地运行大量导航

每次导航都会启动新的页面 isolate 并停止上一个。`pnpm run dev` 会以 V8 标志 `--no-flush-liftoff-code` 启动运行时。没有它时，每个新的页面 isolate 都会重新编译引擎的 wasm，且旧的编译代码会留在内存中。在一次没有该标志的 Playwright 测试中，每个页面的耗时增加了 50%，引擎占用的内存也翻了一倍多。

如果直接启动 `wrangler dev`（例如在容器里），需要自行设置该标志。在 `packages/engine` 下运行，并追加你的其他选项：

```bash
MINIFLARE_WORKERD_V8_FLAGS="--no-flush-liftoff-code" wrangler dev --env local
```

若你为 `pnpm run dev` 设置了 `MINIFLARE_WORKERD_V8_FLAGS`，你的值会替换默认值，请在其中包含 `--no-flush-liftoff-code`。

## 使用 Docker 运行

Docker 镜像在 workerd（开源的 Workers 运行时）上运行引擎，不需要 Node.js。它不需要 Cloudflare 账户。例如，可以在 CI 中用 Playwright 或 Puppeteer 运行端到端测试。带标签的发布会把镜像发布到 `ghcr.io/cloudflare/kitesurf`，覆盖 `linux/amd64` 与 `linux/arm64`。

启动引擎：

```bash
docker run --rm -p 127.0.0.1:8787:8787 ghcr.io/cloudflare/kitesurf
```

引擎在不到一秒内启动。引擎能响应请求时 `/health` 会返回答案；它不会打开页面。

镜像包含 Chrome DevTools 前端。要检查页面，在 Chrome 中打开 `http://127.0.0.1:8787/`。参见[使用 Chrome DevTools](#使用-chrome-devtools)。

引擎在启动时编译其 WebAssembly，因此首个页面无需等待编译。这会占用内存：引擎空闲时约 350 MiB，运行过页面后约 550 MiB。自带 WebAssembly 的页面在加载时也会编译它的全部内容。

要在本机构建镜像，请在仓库根目录执行下面的命令。宿主机不需要 Bazel、Node.js 或 Rust：

```bash
docker build -f docker/Dockerfile -t kitesurf .
```

首次构建会编译 Rust 核心，耗时较长。Docker 会把 Bazel 缓存保存在 build cache mount 中，因此之后的构建更快。若处在检查 TLS 的代理之后，请通过 `--secret id=ca_certificates,src=<root.pem>` 向构建提供代理的根证书。

Chrome DevTools 前端约占镜像的 50 MB（压缩后 11 MB）。加上 `--build-arg DEVTOOLS=0` 可以省略它。这样着陆页会使用 Chrome 托管的 DevTools 前端，它只连接 `127.0.0.1`。

把 Playwright 连接到浏览器端点：

```js
import { chromium } from "playwright";

const browser = await chromium.connectOverCDP("ws://127.0.0.1:8787/devtools/browser");
const page = await browser.contexts()[0].newPage();
await page.goto("https://example.com/");
await page.screenshot({ path: "page.png" });
await browser.close();
```

[`docker/examples/`](https://github.com/cloudflare/kitesurf/tree/main/docker/examples/) 提供了完整的 Playwright 与 Puppeteer 测试套件、Compose 文件，以及针对该镜像运行它们的 GitHub Actions job。

用 `docker run -e` 设置这些环境变量：

- `KITESURF_PORT` 选择容器内端口，默认 `8787`。
- `KITESURF_NATIVE_EVAL` 在镜像中默认为 `1`。此时 CDP 求值（例如 Playwright 与 Puppeteer 的 `evaluate` 及定位器，以及页面的 `eval` 与 `new Function`）运行在 V8 上；在 Cloudflare 上它们运行在 boa——引擎 WebAssembly 内的 JavaScript 解释器，速度更慢。该变量还允许页面在运行时编译 WebAssembly，而 Cloudflare 会阻止这一行为，因此依赖它的测试可能在镜像中通过、在 Cloudflare 上失败。把该变量设为空值即可像 Cloudflare 一样使用 boa。
- `KITESURF_ALLOW_PRIVATE_NETWORK=1` 允许公开页面向回环与私有地址发送请求。引擎默认阻止这些请求。你在私有地址上打开的页面无需该变量即可加载自身资源。只对你信任的页面设置它。
- `SSL_CERT_FILE` 选择 HTTPS 请求使用的 CA 证书包。处在检查 TLS 的代理之后时，挂载包含代理根证书的证书包，并把该变量设为其路径。
- 其他 `KITESURF_*` 与 `WEB_BOT_AUTH_*` 变量会覆盖 `packages/engine/wrangler.jsonc` 中的引擎变量。

在容器内部，`127.0.0.1` 指容器自身。要访问宿主机上的应用，请使用 `host.docker.internal`。Linux 上需添加 `--add-host=host.docker.internal:host-gateway`。在 Compose 文件或 CI 服务中，把引擎与应用放在同一网络并使用服务名。

> [!WARNING]
> 不要用镜像打开不可信站点。镜像在 `workerd` 中运行页面 JavaScript，而 [`workerd` 不是加固沙箱](https://developers.cloudflare.com/workers/local-development/#security-considerations)，容器也不会让它变成沙箱。引擎同样没有任何鉴权。不要把它的端口发布到公网。

## 用 Puppeteer 连接

在要控制 Kitesurf 的项目中安装 `puppeteer-core`，然后连接到浏览器 WebSocket 端点：

```js
import puppeteer from "puppeteer-core";

const browser = await puppeteer.connect({
  browserWSEndpoint: "ws://127.0.0.1:8787/devtools/browser",
});

const page = await browser.newPage();
await page.goto("https://example.com/");
await page.screenshot({ path: "page.png" });

await browser.disconnect();
```

若选择了别的端口，请使用 `KITESURF_PORT` 指定的端口。HTTP 发现端点位于 `http://127.0.0.1:8787/json/version`。

## 使用 Chrome DevTools

通过 `pnpm run dev` 或 Docker 镜像启动时，在 Chrome 中打开 `http://127.0.0.1:8787/`。输入要检查的 URL，或选择一个示例页面。DevTools 会在该页面的标签页中打开。要直接进入 DevTools，打开 `http://127.0.0.1:8787/?url=https://example.com`，或打开 `http://127.0.0.1:8787/?inspect=1` 得到一个空白页。

除非使用 `DEVTOOLS=0` 构建，Docker 镜像会从引擎自己的源提供打包的 DevTools 前端。在构建过打包前端时，`pnpm run dev` 也会这样做。参见[使用内置的 DevTools 前端](#使用内置的-devtools-前端)。否则，DevTools 前端来自 `chrome-devtools-frontend.appspot.com`，即 Google 为 Chrome 托管的构建版本。托管前端有以下限制：

- 首次连接时，Chrome 会询问 `chrome-devtools-frontend.appspot.com` 是否可以访问本机上的应用。选择 **Allow**。
- 如果阻止了该访问，DevTools 会显示 WebSocket 已断开。要再次允许，点击地址栏左侧的站点信息图标，允许访问后重新连接 DevTools。
- 前端只能连接 `127.0.0.1`。因此它不能用于已部署的引擎。

也可以使用 `chrome://inspect`：

1. 在 Chrome 中打开 `chrome://inspect/#devices`。请把它输入或粘贴到地址栏，因为网页无法链接到该地址。
2. 选择 **Discover network targets**。
3. 选择 **Configure...**，添加 `127.0.0.1:8787`。
4. 在 **Remote Target** 下，选择 **kitesurf** 旁边的 **inspect**。
5. 在 screencast 上方的地址栏中输入页面 URL。

选择其他本地端口时，使用 `KITESURF_PORT` 指定的端口。Chrome 通过普通 HTTP 与 WebSocket 连接发现 target。`chrome://inspect` 流程无法连接 HTTPS 引擎；请搭配本地引擎使用。

Kitesurf 提供的是 CDP 端点，而不是完整的 Chrome 实现。部分 Chrome DevTools 功能目前还不可用。我们会持续补充更多支持。Puppeteer 与其他 CDP 客户端可以连接到 `ws://127.0.0.1:8787/devtools/browser`。

### 使用内置的 DevTools 前端

Kitesurf 可以从自己的源提供 Chrome DevTools 前端。这样 DevTools 无需托管前端、无需权限提示，也不受 `127.0.0.1` 限制。已部署的引擎始终使用这份副本。除非用 `DEVTOOLS=0` 构建镜像，Docker 镜像都会包含它。前端是 Google 为 Chromium 发布的预构建版本。默认的本地构建不包含它。

这份副本只有英文文本。如果你在 DevTools 设置中选择其他语言，DevTools 仍会保持英文。

这份副本启用了 Protocol Monitor，可显示 DevTools 与引擎之间的每条 CDP 消息。打开方式：**More tools** > **Protocol monitor**。托管前端没有这项改动。

#### 构建前端

`--config=devtools` Bazel 选项会把前端加入构建。首次带该选项构建时会下载前端（约 250 MB）。Bazel 会把下载保留在缓存中供后续构建使用。

要构建一次前端，请在仓库根目录运行：

```bash
bazel run --config=devtools //packages/engine:dev_build
```

要让每次本地构建都包含前端，把该选项加入 `.bazelrc.user`。Git 会忽略这个文件。之后 `pnpm run build` 与 `pnpm run dev` 都会包含前端。

```bash
echo 'common --config=devtools' >> .bazelrc.user
```

构建会把前端复制到 `packages/engine/public/inspector/`。Git 会忽略该目录。不带该选项的构建会移除它。要关闭前端，请删除 `.bazelrc.user` 中的这一行。

#### 在本地运行前端

1. 按上文构建前端。
2. 用 `pnpm run dev` 启动引擎。若构建包含前端，引擎会提供内置前端；否则提供托管前端。
3. 在 Chrome 中打开 `http://127.0.0.1:8787/`。输入 URL 或选择示例页面，DevTools 会在该标签页中打开。

要直接从某个页面开始，打开 `http://127.0.0.1:8787/?url=https://example.com`。

#### 重新构建前端

选择能解决问题的最小步骤：

- 只重新复制前端文件：删除副本后重新构建：

  ```bash
  rm -rf packages/engine/public/inspector
  bazel run --config=devtools //packages/engine:dev_build
  ```

- 只重新解压归档（例如修改了 `bazel/devtools_frontend.BUILD` 之后）：重新获取再构建：

  ```bash
  bazel fetch --force --repo=@devtools_frontend --config=devtools
  bazel run --config=devtools //packages/engine:dev_build
  ```

  Bazel 会从缓存中解压归档。要从 Google 重新下载归档，请在 `bazel fetch` 命令中加上 `--repository_cache=`。

不要为此使用 `bazel clean --expunge`。它会同时清除 WebAssembly 构建和其余 Bazel 缓存。

#### 更新前端版本

两个 pin 决定前端版本：

- `MODULE.bazel` 中的 `DEVTOOLS_FRONTEND_REV` 及其后的值决定内置前端。其上方的注释说明如何选择新的快照。
- `packages/engine/wrangler.jsonc` 的 `local` 环境中的 `KITESURF_INSPECTOR_FALLBACK_URL` 决定托管前端。使用 `https://chromiumdash.appspot.com/fetch_version?version=<chrome-version>` 返回的 `hashes.chromium` 对应的 Chrome commit。

让两个 pin 保持在同一 Chrome 版本。修改 `MODULE.bazel` 后，下一次构建会下载新的归档。

## 构建与测试

pnpm 脚本是 Bazel 的前端入口：

```bash
pnpm run build                    # bazel run //packages/engine:dev_build
pnpm run check                    # 类型检查、打包与仓库检查
pnpm run test:unit                # engine 的 vitest 与 Rust 宿主测试
pnpm run test:e2e <file-substring>
pnpm run format:check             # oxfmt；pnpm run format 会重写相同文件
pnpm run format:rust              # 使用 Bazel 固定版本的 rustfmt 格式化 Rust
pnpm run lint                     # oxlint、自定义 lint 规则与 Rust lint
```

Rust 格式化器会重写已跟踪和未被忽略的未跟踪文件，但排除 `.oxfmtrc.json` 中的路径。

`pnpm run build` 会把 Bazel 构建的 WebAssembly、bundle 和 RBI 文件复制到源码树中，供 `wrangler dev` 读取。其他目标直接运行，例如用 `bazel test //tests/e2e:gate` 运行完整 e2e 测试套件。其他 Bazel 工作区也可以把本仓库作为模块依赖。

### 在 workerd 上剖析引擎

```bash
pnpm run profile:core         # 10 份文档
pnpm run profile:core 100     # 更长的一次运行
```

Miniflare 会在临时回环端口上启动引擎。一个 Rust CDP 客户端加载[文章测试夹具](packages/engine/test/fixtures-worker/assets/bench-static.html)，用 JavaScript 缩窄页面范围，读取布局指标并截取 PNG。引擎、页面和渲染器都运行在 workerd 中，不需要访问外部站点。

[Hotpath](https://hotpath.rs) 统计的是 CDP 往返耗时，包含序列化和 WebSocket 流量，而不是单个 Wasm 函数。内存一行显示从变更到截图期间 PageScript Wasm 的最高峰值、该文档加载完成后的基线，以及相对基线的增长量。它不包含引擎和渲染器的 isolate。

参见[剖析引擎](docs/PROFILING.md)，了解如何调整工作负载、保存 JSON 报告，以及与基线比较改动。

## 技术栈

Kitesurf 组合了多个开源 Rust 项目：

- [Blitz](https://github.com/DioxusLabs/blitz) 提供 HTML 解析、DOM、布局和绘制，采用 `MIT OR Apache-2.0` 许可。
- [Stylo](https://github.com/servo/stylo) 提供 CSS 解析、层叠和计算样式，采用 `MPL-2.0` 许可。
- [Boa](https://github.com/boa-dev/boa) 在 WebAssembly 中运行页面 JavaScript，采用 `Unlicense OR MIT` 许可。
- [Linebender](https://linebender.org/) 的库提供文本布局和 2D 图形能力，包括 [Parley](https://github.com/linebender/parley)、[Vello](https://github.com/linebender/vello)、[Kurbo](https://github.com/linebender/kurbo) 和 [Peniko](https://github.com/linebender/peniko)。这些库采用 `Apache-2.0 OR MIT` 许可。
- [Krilla](https://github.com/LaurenzV/krilla) 生成 PDF 输出，采用 `MIT OR Apache-2.0` 许可。

Kitesurf 会为自己的 Rust 依赖打补丁。补丁序列位于 [`scripts/patches/`](scripts/patches/)，由 Bazel 自行应用。

## 部署到 Cloudflare

> [!WARNING]
> 不要在没有身份验证保护的情况下部署 Kitesurf。请使用
> [Cloudflare Access](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/#manage-access-to-workersdev)
> （Cloudflare Zero Trust）或其他身份验证层。引擎自身不提供身份验证。拿到 URL 的人可以：
>
> - 打开 DevTools 并通过你的引擎浏览网页。
> - 让 Puppeteer 和其他 CDP 客户端连接到它。
> - 发送来自你的 Cloudflare 账户的出站请求。
> - 消耗由你的账户付费的 CPU 时间和 Dynamic Workers。
>
> `workers.dev` URL 默认是公开的。它的名称遵循可预测的格式：`kitesurf.<your-subdomain>.workers.dev`。

要把引擎作为 Worker 部署到你的 Cloudflare 账户：

1. 部署引擎。在仓库根目录执行以下命令；如果位于某个包目录中，请使用 `pnpm -w run deploy`。

   ```bash
   pnpm run deploy
   ```

2. 立即用 Cloudflare Access 保护 Worker URL。按照[管理 `workers.dev` 的访问权限](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/#manage-access-to-workersdev)操作。对于自定义域名或路由，请使用[自托管 Access 应用](https://developers.cloudflare.com/cloudflare-one/applications/configure-apps/self-hosted-public-app/)加以保护。
3. 在 Chrome 中打开 Worker URL。Access 会要求你登录，之后会打开着陆页。输入一个 URL，即可在 DevTools 中打开它。

在第 1 步和第 2 步之间，引擎是公开的。要避免这段空档，请在部署前为账户中的所有 Worker 开启 Access。第 2 步中的 `workers.dev` 页面会说明具体做法。

该命令会用 Bazel 构建引擎，再通过 Wrangler 上传。Wrangler 使用 `wrangler login` 对应的账户，或 `CLOUDFLARE_ACCOUNT_ID` 与 `CLOUDFLARE_API_TOKEN` 指定的账户。命令会把其他参数传给 `wrangler deploy`，例如 `--name <worker-name>`。不指定 `--name` 时，Worker 名称为 `kitesurf`。

要只构建部署产物而不上传，请运行 `pnpm run deploy --dry-run`。

要上传一个版本但不把流量切到它，请运行 `pnpm run deploy:preview`。该命令会执行 `wrangler versions upload`。如果该 Worker 开启了 Version URL，Wrangler 会打印新版本的 URL。Version URL 同样是公开的，也需要用 Access 保护。请按照[管理 Version URL 的访问权限](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/#manage-access-to-version-urls)操作。

部署始终使用 `--config=devtools` 构建，因此会包含 Chrome DevTools 前端，不需要 `.bazelrc.user`。首次部署会下载该前端，与首次本地构建时相同。部署会把 `KITESURF_INSPECTOR_BASE_URL` 设为 `/inspector/inspector.html`。要使用其他前端，可在命令中添加 `--var KITESURF_INSPECTOR_BASE_URL:<url>`。

DevTools 从 Worker 自身的源加载，因此它的 WebSocket 会携带 Access cookie。位于其他源的 DevTools 前端无法通过 Access 连接。

### 通过 Access 连接 CDP 客户端

Access 会拦截没有浏览器会话的 CDP 客户端。要连接 Puppeteer：

1. 创建一个 [Access 服务令牌](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/)。
2. 添加一条策略，使用 **Service Auth** 动作允许该令牌。
3. 在 WebSocket 连接中发送令牌请求头：

   ```js
   const browser = await puppeteer.connect({
     browserWSEndpoint: "wss://<worker-host>/devtools/browser",
     headers: {
       "CF-Access-Client-Id": process.env.CF_ACCESS_CLIENT_ID,
       "CF-Access-Client-Secret": process.env.CF_ACCESS_CLIENT_SECRET,
     },
   });
   ```

请妥善保管服务令牌的密钥。该令牌拥有与已登录用户相同的访问权限。

引擎配置包含一个 Worker Loader 绑定。Kitesurf 使用该绑定为每个页面和渲染器启动独立的 Worker。Cloudflare Dynamic Workers 提供这项能力，但需要 Workers Paid 套餐。在规划 Cloudflare 部署前，请先阅读 [Dynamic Workers 定价](https://developers.cloudflare.com/dynamic-workers/pricing/)文档。

## 包

| 包                                             | 说明                                  |
| ---------------------------------------------- | ------------------------------------- |
| [`engine`](packages/engine/)                   | Cloudflare Worker 与 CDP 服务器       |
| [`page-script`](packages/page-script/)         | 页面 DOM 与 JavaScript 运行时         |
| [`page-renderer`](packages/page-renderer/)     | 用于已记录页面场景的渲染器            |
| [`dom-shim`](packages/dom-shim/)               | 页面 Worker 内的 DOM API              |
| [`core`](packages/core/)                       | Rust 布局、绘制与 JavaScript 引擎代码 |
| [`renderer-core`](packages/renderer-core/)     | 用于页面渲染的 Rust 场景光栅化器      |
| [`scene-host-wasm`](packages/scene-host-wasm/) | 终端客户端使用的本地场景光栅化器      |
| [`kitesurf-cli`](packages/kitesurf-cli/)       | 终端客户端                            |

## 参与贡献

在提交 issue 或 pull request 之前，请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。
报告安全问题请按照 [SECURITY.md](SECURITY.md) 中的说明进行。

## 许可证

Kitesurf 采用 [Apache 2.0](LICENSE) 许可。打包的字体、数据和依赖各自保留其许可证。参见 [NOTICE](NOTICE)。
