# ai-agent-demo

一个基于 React + TypeScript + Vite 的 AI Agent 聊天演示项目，支持文本对话与图片生成两种模式，并提供多会话管理。

## 功能特性

- **文本对话**：接入 DeepSeek API，支持流式（SSE）输出，实时渲染回答内容
- **图片生成**：接入火山方舟（Volcano Ark）文生图 API，根据文字描述生成图片
- **多会话管理**：侧边栏历史记录，支持新建、切换、删除对话
- **图片上传与预览**：上传本地图片、生成结果全屏预览
- **响应式布局**：侧边栏可折叠，适配不同屏幕宽度

## 技术栈

- [React](https://react.dev/) 19
- [TypeScript](https://www.typescriptlang.org/) 6
- [Vite](https://vite.dev/) 8
- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react)（使用 Oxc）
- [ESLint](https://eslint.org/) 10

## 环境变量

在项目根目录创建 `.env` 文件，配置以下变量：

```bash
# DeepSeek 对话
VITE_DEEPSEEK_API_KEY=sk-xxx

# 火山方舟图片生成
VITE_ARK_API_KEY=your_ark_api_key
VITE_ARK_MODEL_ID=your_model_id
VITE_ARK_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
```

> `.env` 已加入 `.gitignore`，不会提交到代码仓库。

## 初始化与运行

安装依赖：

```bash
npm install
```

启动开发服务器：

```bash
npm run dev
```

生产构建：

```bash
npm run build
```

本地预览构建产物：

```bash
npm run preview
```

代码检查：

```bash
npm run lint
```
