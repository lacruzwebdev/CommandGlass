export const consoleUrl = 'commandglass://app/index.html';
export const settingsUrl = 'commandglass://app/desktop.html';

export function isApplicationPage(url: string) {
  const page = url.split('#')[0];
  return page === consoleUrl || page === settingsUrl;
}

/** Vite emits plain relative paths. Reject encoded separators and Windows path syntax. */
export function packagedAsset(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'commandglass:' || parsed.host !== 'app' || parsed.username || parsed.password) return null;
    const path = decodeURIComponent(parsed.pathname.slice(1));
    if (isApplicationPage(url)) return path;
    if (/^holograms\/[a-z0-9_]+\.glb$/.test(path)) return path;
    if (!/\.(?:css|js|png|svg|ico|woff2?)$/i.test(path)) return null;
    const safe = path.split('/').every(part => /^[\w.-]+$/.test(part) && !part.endsWith('.')
      && !/^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(part));
    return safe ? path : null;
  } catch {
    return null;
  }
}
