let standaloneCache: boolean | null = null

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false
  if (standaloneCache !== null) return standaloneCache
  let flag = false
  if ((window as any).__WUMIAO_STANDALONE__ === true) flag = true
  try {
    if (new URLSearchParams(window.location.search).get('standalone') === '1') flag = true
  } catch { /* noop */ }
  try {
    if (sessionStorage.getItem('wumiao.standalone') === '1') flag = true
    if (flag) sessionStorage.setItem('wumiao.standalone', '1')
  } catch { /* noop */ }
  standaloneCache = flag
  return flag
}

export function hasNativeBridge(): boolean {
  return typeof window !== 'undefined' && Boolean((window as any).WumiaoNative)
}

export function isAndroidApk(): boolean {
  if (typeof window === 'undefined') return false
  return Boolean((window as any).__WUMIAO_APK__) || /appassets\.local$/.test(window.location.hostname) || window.location.protocol === 'file:'
}
