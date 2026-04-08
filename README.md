# Anything AI API Proxy

这是一个基于 Anything/Create 脚手架生成并部署的 AI 接口代理项目。它将 Anything 平台内置的 AI model integrations 封装为可公开调用的 OpenAI 兼容和 Anthropic 兼容 API，使第三方客户端能够通过 `{项目域名}/api/...` 的形式接入。

项目的核心目标不是构建聊天前端，而是提供一个稳定、可复用、跨客户端可调用的后端 API 代理层。

## 功能概览

- 提供 OpenAI 兼容接口：`/api/v1/chat/completions`
- 提供 Anthropic 兼容接口：`/api/v1/messages`
- 提供模型列表接口：`/api/v1/models`
- 通过 Anything 内置 `/integrations/...` 相对路径访问平台模型能力
- 支持非流式响应
- 支持伪流式 SSE 响应
- 支持多个模型别名映射
- 支持公开 CORS 调用
- 无需配置外部 OpenAI / Anthropic / Gemini 官方 API Key

## 项目结构

本仓库是一个 monorepo，但本项目的实际后端核心在 `apps/web`。

```text
.
├─ apps/
│  ├─ web/
│  │  ├─ __create/
│  │  │  ├─ index.ts                 # Hono 服务入口
│  │  │  └─ route-builder.ts         # API 路由自动注册
│  │  └─ src/
│  │     └─ app/
│  │        └─ api/
│  │           ├─ v1/
│  │           │  ├─ models/route.js
│  │           │  ├─ chat/completions/route.js
│  │           │  ├─ messages/route.js
│  │           │  └─ utils/ai-config.js
│  │           └─ auth/
│  │              ├─ token/route.js
│  │              └─ expo-web-success/route.js
│  └─ mobile/
│     └─ ...                         # Expo 客户端外壳，非本项目主入口
├─ improve_prompt.md                 # 改进后的生成提示词
├─ 项目变更记录.md
└─ README.md
```

## 工作原理

1. 第三方客户端调用项目暴露的 `/api/v1/*` 接口。
2. 服务端根据 `model` 将请求映射到对应的 Anything integration 路径。
3. 服务端始终以 `stream: false` 调用 integration。
4. 若客户端要求流式输出，则由本项目手动拆分完整响应并模拟 SSE。
5. 最终返回 OpenAI 或 Anthropic 协议兼容格式。

这样做的原因是：平台 integration 的原生流式事件在某些模型下并不稳定，手动伪流式更容易兼容第三方客户端。

## 已支持的主要接口

### `GET /api/v1/models`

返回当前支持的模型列表，格式兼容 OpenAI。

示例：

```bash
curl https://YOUR_DOMAIN/api/v1/models
```

### `POST /api/v1/chat/completions`

OpenAI 兼容聊天接口。

请求要求：

- 必须带 `Authorization: Bearer <任意值>`
- Bearer 后面的值仅用于协议兼容，不校验是否为真实官方 key

非流式示例：

```bash
curl https://YOUR_DOMAIN/api/v1/chat/completions \
  -H "Authorization: Bearer sk-test" \
  -H "Content-Type: application/json" \
  -d "{\"model\":\"gpt-5\",\"messages\":[{\"role\":\"user\",\"content\":\"Say hello\"}],\"stream\":false}"
```

流式示例：

```bash
curl -N https://YOUR_DOMAIN/api/v1/chat/completions \
  -H "Authorization: Bearer sk-test" \
  -H "Content-Type: application/json" \
  -d "{\"model\":\"claude-opus-4-6\",\"messages\":[{\"role\":\"user\",\"content\":\"Count to 5\"}],\"stream\":true}"
```

### `POST /api/v1/messages`

Anthropic 兼容消息接口。

请求要求：

- 必须带 `x-api-key` 或 `Authorization`
- header 的值仅用于协议兼容，不校验是否为真实官方 key

非流式示例：

```bash
curl https://YOUR_DOMAIN/api/v1/messages \
  -H "x-api-key: sk-test" \
  -H "Content-Type: application/json" \
  -H "anthropic-version: 2023-06-01" \
  -d "{\"model\":\"claude-opus-4-6\",\"max_tokens\":1024,\"messages\":[{\"role\":\"user\",\"content\":\"Hello\"}]}"
```

流式示例：

```bash
curl -N https://YOUR_DOMAIN/api/v1/messages \
  -H "x-api-key: sk-test" \
  -H "Content-Type: application/json" \
  -H "anthropic-version: 2023-06-01" \
  -d "{\"model\":\"claude-sonnet-4-5\",\"max_tokens\":1024,\"messages\":[{\"role\":\"user\",\"content\":\"Count to 3\"}],\"stream\":true}"
```

## 模型映射

项目将多个友好别名映射到 Anything 平台的内置 integration 路径。典型示例：

- `gpt-5` / `gpt-5-turbo` / `chat-gpt` -> `/integrations/chat-gpt/conversationgpt4`
- `claude-opus-4.6` / `claude-opus-4-6` -> `/integrations/anthropic-claude-opus-4-6`
- `claude-opus-4.1` / `claude-opus-4-1` -> `/integrations/anthropic-claude-opus-4-1`
- `claude-sonnet-4.5` / `claude-sonnet-4-5` -> `/integrations/anthropic-claude-sonnet-4-5`
- `gemini-2.5-pro` / `gemini-2-5-pro` -> `/integrations/google-gemini-2-5-pro`
- `gemini-2.5-flash` / `gemini-2-5-flash` -> `/integrations/google-gemini-2-5-flash`
- `gemini-3.0-pro` / `gemini-3-0-pro` -> `/integrations/google-gemini-3-0-pro`
- `o3` -> `/integrations/openai-o3`
- `grok-4` -> `/integrations/grok-4-0709`
- `gpt-oss` / `gpt-oss-120b` -> `/integrations/gpt-oss`

未知模型默认回退到：

```text
/integrations/chat-gpt/conversationgpt4
```

## 伪流式实现说明

本项目默认不依赖 integration 原生流式能力，而采用“先完整请求，再手动拆分”的方式模拟流式输出。

OpenAI 风格：

- 先获取完整内容
- 按词拆分
- 逐块输出 `chat.completion.chunk`
- 最后输出 `data: [DONE]`

Anthropic 风格：

- 先获取完整内容
- 输出 `message_start`
- 多次输出 `content_block_delta`
- 最后输出 `message_stop`

这样可以显著提高对第三方客户端的兼容性。

## 环境变量

本项目依赖 Anything/Create 平台注入的环境上下文。不同部署环境可能需要的变量略有区别，常见变量如下：

### `apps/web/.env`

- `ANYTHING_PROJECT_TOKEN`

### 运行时可能使用的 Web 侧变量

- `NEXT_PUBLIC_CREATE_BASE_URL`
- `NEXT_PUBLIC_CREATE_HOST`
- `NEXT_PUBLIC_PROJECT_GROUP_ID`
- `AUTH_SECRET`
- `AUTH_URL`
- `DATABASE_URL`
- `CORS_ORIGINS`

### `apps/mobile/.env`

- `EXPO_PUBLIC_APP_URL`
- `EXPO_PUBLIC_BASE_URL`
- `EXPO_PUBLIC_HOST`
- `EXPO_PUBLIC_PROJECT_GROUP_ID`
- `EXPO_PUBLIC_CREATE_ENV`

说明：

- 这个项目的 AI 代理能力不要求配置外部 OpenAI / Anthropic / Gemini 官方 API Key。
- 客户端调用时填写的 `sk-test` 一类值只是占位 token，用于兼容通用客户端。

## 本地开发

如果你要在本地查看或调试 Web 服务，优先关注 `apps/web`。

### Web

```bash
cd apps/web
bun install
bun run dev
```

类型检查：

```bash
cd apps/web
bun run typecheck
```

### Mobile

`apps/mobile` 主要是 Expo 客户端外壳，不是本项目 API 的核心入口。除非你要调试登录桥接或嵌入式容器行为，否则一般不需要改它。

## 关键文件说明

- `apps/web/__create/index.ts`
  - Hono 服务入口
  - 负责鉴权初始化、`/integrations/*` 代理和 `/api/*` 路由挂载

- `apps/web/__create/route-builder.ts`
  - 自动扫描并注册 `src/app/api/**/route.js`

- `apps/web/src/app/api/v1/utils/ai-config.js`
  - 维护模型映射、CORS 响应头、错误响应辅助逻辑

- `apps/web/src/app/api/v1/chat/completions/route.js`
  - OpenAI 兼容接口

- `apps/web/src/app/api/v1/messages/route.js`
  - Anthropic 兼容接口

- `apps/web/src/app/api/v1/models/route.js`
  - 模型列表接口

- `apps/web/src/app/api/auth/token/route.js`
  - 当前登录态转 JWT JSON

- `apps/web/src/app/api/auth/expo-web-success/route.js`
  - 给 WebView / iframe 登录桥接回传 JWT

## 注意事项

- 这是一个公开代理型 API 项目，不是传统的用户级 SaaS 后端。
- 当前设计偏重“兼容性”和“可调用性”，不是强鉴权网关。
- 如果你希望将其用于严肃生产环境，应额外补充真正的鉴权、限流、审计和配额控制。
- 如果浏览器端需要严格预检，请确认 `OPTIONS` 已在当前脚手架中真正挂载，而不是只导出了函数。

## 相关文档

- [improve_prompt.md](./improve_prompt.md)
- [项目变更记录.md](./项目变更记录.md)
