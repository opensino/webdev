/**
 * 主题状态：简单两态（light/dark），只记住用户上次选择，无记录默认 light，不跟随系统。
 * localStorage 键与值格式必须与 index.html 防闪烁脚本保持一致（裸字符串，非 JSON）。
 */

const STORAGE_KEY = 'color-scheme'

function readStored() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

let scheme = readStored()

export function getScheme() {
  return scheme
}

/**
 * DOM 反射：
 * - `.dark` class 驱动设计 token（见 theme.css）
 * - `<meta name="color-scheme">` 驱动浏览器原生 UI（滚动条/表单控件）
 */
function applyScheme(next) {
  document.documentElement.classList.toggle('dark', next === 'dark')
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', next)
}

export function toggleScheme() {
  scheme = scheme === 'dark' ? 'light' : 'dark'
  try {
    localStorage.setItem(STORAGE_KEY, scheme)
  } catch {
    /* 持久化失败（如存储被禁）仍应用主题 */
  }
  applyScheme(scheme)
}

// 初始兜底应用（首帧前已由 index.html 防闪烁脚本应用）
applyScheme(scheme)
