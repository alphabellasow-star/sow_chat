export interface IceServerEntry {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export const RESILIENT_INTERNATIONAL_STUN_SERVERS: IceServerEntry[] = [
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:global.stun.twilio.com:3478' },
  { urls: 'stun:stun.qq.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export function mergeIceServers(primary?: IceServerEntry[]): IceServerEntry[] {
  const seen = new Set<string>();
  const combined: IceServerEntry[] = [];

  for (const entry of [...(primary || []), ...RESILIENT_INTERNATIONAL_STUN_SERVERS]) {
    if (!entry || !entry.urls) continue;
    const key = Array.isArray(entry.urls) ? entry.urls.join(',') : entry.urls;
    const fullKey = `${key}|${entry.username || ''}`;
    if (seen.has(fullKey)) continue;
    seen.add(fullKey);
    combined.push(entry);
  }

  return combined;
}

export function shouldTriggerIceRestart(
  connectionState: string,
  iceConnectionState: string
): boolean {
  return (
    connectionState === 'failed' ||
    iceConnectionState === 'failed' ||
    iceConnectionState === 'disconnected'
  );
}

export function getShareableAppUrl(href?: string): string {
  if (!href) return '';
  try {
    const parsed = new URL(href);
    return `${parsed.origin}/`;
  } catch {
    return href;
  }
}

export function buildWhatsAppShareUrl(appUrl: string, senderName?: string): string {
  const cleanUrl = getShareableAppUrl(appUrl) || appUrl;
  const intro = senderName?.trim()
    ? `${senderName.trim()} vous invite sur SowChat !`
    : 'Rejoignez-moi sur SowChat !';

  const message = [
    intro,
    `Ouvrez ce lien pour discuter et appeler en audio/vidéo : ${cleanUrl}`,
    `• Sur iPhone (Safari) : touchez Partager puis « Sur l’écran d’accueil ».`,
    `• Sur Android (Chrome) : touchez « Installer l’application ».`,
  ].join('\n');

  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
