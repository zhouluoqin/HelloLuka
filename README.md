# HelloLuka

HelloLuka 的首页、随笔与项目分别使用蓝、橙、红三色边栏，排版统一使用霞鹜文楷。随笔列表与文章保留留空的橙色边栏，项目以一张长页展示千角灯 V13 与 YQ-669 吸尘器结构手稿。

建议使用 Node.js 22.12 或更新版本。在项目目录运行：

```sh
pnpm install
pnpm dev
```

打开终端显示的本地地址。用 `pnpm build` 生成静态文件 `dist/`，`pnpm preview` 预览构建产物。推送到 `main` 后，现有 GitHub Actions 工作流会构建并发布到 GitHub Pages。

作品列表从 `src/content.js` 读取。案例正文和随笔在 `src/reading/pages.mjs` 中维护。首页的联系链接使用 `profile.email`。

首页和项目列表的项目标题链接到各自的案例页，案例页内可打开相应的三维演示。霞鹜文楷字形分包和许可文件位于 `public/fonts/wenkai/`。

## 千角灯 V13

三维演示的线上地址为 <https://helloluka.cn/qianjiao/>。源码及全部运行资源位于 `public/qianjiao/`，Vite 构建时会原样复制到 `dist/qianjiao/`。该项目包含分类调研、真实纸板实验照片、红色渐变透明亚克力模型、内部微光、滚动拼装、分步镜头及独立板件查看器。

Three.js、控制器、几何数据和图片均已放入项目，具体文件与资料出处见 `public/qianjiao/README.md`。
