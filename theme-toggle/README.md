# Theme Toggle Demo

Element Plus 官网风格的明暗主题切换 demo：基于 **View Transitions API** 的圆形揭示动画。零依赖、无构建步骤，原生 HTML/CSS/JS 实现（核心逻辑提取自一个 React + Zustand 生产项目，行为逐行对应）。

## 特性

- **两态主题**（light / dark）：localStorage 记住用户上次选择，无记录默认 light，不跟随系统
- **防闪烁**：`index.html` 内联脚本在首帧前应用已持久化的主题
- **动画语义**：切亮时明亮从点击处向四周扩散；切暗时黑色从边缘向点击处聚拢
- **连点安全**：排队合并策略——动画连续、无黑屏、无闪烁，终态与点击次数奇偶严格一致
- **键盘可访问**：Enter / Space 触发时以按钮中心为动画原点
- **优雅降级**：浏览器不支持 View Transitions 或用户偏好减少动效（`prefers-reduced-motion`）时瞬时切换
- **原生 UI 跟随**：`color-scheme` 驱动滚动条、表单控件等浏览器原生 UI

## 运行

ES module 需要 HTTP 环境（直接双击 `file://` 打开会被浏览器 CORS 拦截）：

```bash
npx serve .
# 或
python3 -m http.server 8080
```

也可以直接部署到 GitHub Pages（仓库根目录即本文件夹时，Pages 选 root 即可）。

## 文件结构

| 文件 | 职责 |
|---|---|
| `index.html` | demo 页面、防闪烁内联脚本、按钮接线（点击坐标 / 键盘中心） |
| `theme.css` | 明暗设计 token、页面布局、View Transitions 动画（keyframes / 方向 / 层级） |
| `theme.js` | 主题状态、localStorage 持久化、DOM 反射（`.dark` class + `color-scheme` meta） |
| `theme-transition.js` | 动画核心：原点计算、排队合并、兜底清理、降级路径 |

## 核心原理

### 动画机制

`document.startViewTransition(callback)` 捕获旧/新两帧快照，生成 `::view-transition-old(root)` / `::view-transition-new(root)` 伪元素。关闭默认交叉淡化后，用 CSS `@keyframes` 驱动圆形 `clip-path`：

- 原点与半径由 JS 写入 `--theme-x` / `--theme-y` / `--theme-r`（半径取到最远角的距离，保证覆盖全屏）
- 方向与层级由 `.dark` class 决定（class 在 callback 内切换，伪元素树样式在其后计算）：
  - 切亮：新（亮）快照在上层，`circle(0 → R)` 扩散
  - 切暗：旧（亮）快照在上层，`circle(R → 0)` 收缩，露出下层暗色
- `fill: both` 防止动画末尾回弹闪烁
- 时长唯一来源是 `--theme-duration`（CSS 定义，JS 运行时读取用于兜底定时器）

### 连点：排队合并

任何时刻**最多一个快照过渡**，绝不 `skipTransition()` + 立即 `startViewTransition()`（该组合会撞上快照捕获/清理的渲染竞态，产生全黑帧）：

1. 动画进行中的点击只记账（`pending++`）并记录最新坐标
2. 当前动画播完后，`pending` 为奇数 → 以最新坐标补播一次完整动画；偶数 → 净变化为零
3. 补播期间的新点击继续记账，递归同上

代价：中间点击不即时翻转主题，状态在 ≤2 轮动画内追平；奇偶保证终态正确。

### 清理策略

`fill: both` 下 Chromium 的 `transition.finished` 可能永不落定，不能独依赖它清空 `active`：

- **兜底**：`动画时长 + 150ms` 定时器强制清理
- **快路径**：`finished` 正常落定时提前清理
- 两路谁先到谁生效（`active === transition` 守卫防重复）

## 踩坑记录

1. **WAAPI `fill: 'forwards'` 残留**：Animation 对象按伪元素名残留，污染下一次过渡的旧快照（被裁为 0）→ 两层全空露出画布 = 全黑帧。**改用 CSS `@keyframes`**——动画随伪元素树生灭，无残留。
2. **WAAPI ready 间隙**：`transition.ready` 之后才启动动画，间隙内快照未裁剪 → 闪烁。CSS 动画首帧即生效，无此问题。
3. **skip + start 同任务竞态**：显式 `skipTransition()` 后立即 `startViewTransition()` 会黑屏。**永不 skip**，用排队合并。
4. **`finished` 不落定**：`fill: both` 下可能永远 pending → 状态卡死、后续点击全走降级。**定时器兜底**。
5. **末尾回弹闪**：动画结束瞬间伪元素移除、样式回弹 → 闪一帧。**`fill: both`** 保持终帧。

## 自定义

- **动画时长**：改 `theme.css` 的 `--theme-duration`（唯一调整点，JS 自动跟随）
- **配色**：改 `theme.css` 顶部 token 变量（`:root` / `.dark`）
- **存储键**：改 `theme.js` 的 `STORAGE_KEY`，**必须同步** `index.html` 防闪烁脚本中的键名

## 浏览器支持

| 浏览器 | 行为 |
|---|---|
| Chrome / Edge 111+ | 完整动画 |
| Safari 18+ | 完整动画 |
| Firefox（暂不支持 View Transitions） | 自动降级瞬时切换 |
| `prefers-reduced-motion: reduce` | 瞬时切换（尊重系统偏好） |

## License

MIT（可按需修改）