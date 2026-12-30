import { toggleScheme } from './theme.js'

/**
 * 主题切换动画（风格对齐 Element Plus 官网）：
 * View Transitions API + 圆形 clip-path——切亮时明亮从点击处扩散，切暗时黑色从边缘向点击处聚拢。
 *
 * 动画由 CSS @keyframes 驱动（见 theme.css，时长也在那里调）：
 * CSS 动画随伪元素树生灭、首帧即生效，避免 WAAPI 方案的两个坑——
 * ready 间隙的未裁剪帧、fill:forwards 的 Animation 残留污染下一次过渡（全黑闪烁）。
 *
 * 连点策略（排队合并）：绝不中断当前动画、绝不 skip+start（黑屏竞态源头）。
 * 动画进行中的点击累计到 pending，播完后按奇偶以最新坐标补播一次动画；
 * 任何时刻最多一个快照过渡，补播等价于 spaced 单击，无竞态。
 * 代价：中间点击不即时翻转，状态在 ≤2 轮动画内追平，奇偶保证终态正确。
 *
 * 清理策略：fill:both 下 transition.finished 可能永不落定（Chromium），
 * 不能独依赖它清空 active——以"动画时长+缓冲"做确定性兜底，finished 为快路径，
 * 两路谁先到谁生效。残留伪元素树由下次 startViewTransition 按规范自动 skip。
 * 不支持 API 或用户偏好减少动效时降级为瞬时切换。
 */

let active = null
let cleanupTimer = null
/** 动画进行中累计的点击切换次数（终态只关心奇偶） */
let pending = 0
/** 最新点击坐标：补播动画的原点 */
let lastX = 0
let lastY = 0

/** 动画时长唯一来源是 CSS 变量 --theme-duration，运行时读取，避免双处硬编码 */
function readDuration() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--theme-duration')
  const ms = parseFloat(raw)
  return Number.isFinite(ms) && ms > 0 ? ms : 450
}

function startAnimated(x, y) {
  // 动画原点与半径（到最远角，保证覆盖全屏），供 CSS keyframes 消费
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  const style = document.documentElement.style
  style.setProperty('--theme-x', `${x}px`)
  style.setProperty('--theme-y', `${y}px`)
  style.setProperty('--theme-r', `${r}px`)

  const transition = document.startViewTransition(() => {
    toggleScheme()
  })
  active = transition

  const done = () => {
    if (active !== transition) return
    if (cleanupTimer !== null) {
      clearTimeout(cleanupTimer)
      cleanupTimer = null
    }
    active = null
    // 奇偶补播：奇数 → 补一次完整动画；偶数 → 净变化为零
    const odd = pending % 2 === 1
    pending = 0
    if (odd) startAnimated(lastX, lastY)
  }
  // 兜底：fill:both 下 finished 可能不落定，动画时长结束后必须清空 active
  cleanupTimer = setTimeout(done, readDuration() + 150)
  // 快路径：finished 正常落定时提前清理
  transition.finished.then(done, done)
}

/**
 * 带动画的主题切换入口。
 * @param {number} x 动画原点横坐标（通常为点击位置；键盘触发传按钮中心）
 * @param {number} y 动画原点纵坐标
 */
export function toggleSchemeAnimated(x, y) {
  if (
    typeof document.startViewTransition !== 'function' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    toggleScheme()
    return
  }

  // 连点：不打断当前动画，记账等待补播（永不 skip+start，杜绝黑屏竞态）
  if (active) {
    pending++
    lastX = x
    lastY = y
    return
  }

  startAnimated(x, y)
}
