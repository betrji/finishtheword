export function homeScreenPlatform(
 userAgent: string, platform: string, touchPoints: number, standalone: boolean,
): 'apple' | 'android' | null {
 if (standalone) return null;
 if (/iPhone|iPad|iPod/i.test(userAgent) || (platform === 'MacIntel' && touchPoints > 1)) return 'apple';
 return /Android/i.test(userAgent) ? 'android' : null;
}

export function isHomeScreenEntry(pathname: string, search: string) {
 const params = new URLSearchParams(search);
 return pathname === '/' && !params.has('room') && !params.has('watch');
}
