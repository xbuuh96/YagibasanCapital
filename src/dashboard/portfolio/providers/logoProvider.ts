import type { AssetKind, CatalogAsset } from '../types';

export interface LogoAssetInput {
  ticker?: string;
  isin?: string;
  name?: string;
  shortName?: string;
  kind?: AssetKind;
  monogramColor?: string;
}

export interface MonogramBadge {
  initials: string;
  color: string;
}

const DEFAULT_COLOR_BY_KIND: Record<AssetKind, string> = {
  etf_ucits: '#e0937a',
  etf_us: '#a89b8d',
  stock_us: '#c47a63',
  stock_eu: '#c47a63',
  crypto: '#d4b37e',
  metal: '#d4b37e',
};

const ALLOWED_HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

function sanitizeFileSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
}

/**
 * Liefert ausschließlich lokale Pfad-Kandidaten unter `public/logos/`
 * (`/logos/{tickerLower}.svg`, `/logos/{tickerLower}.png`, optional `/logos/{isinLower}.svg`).
 * Es werden niemals externe Logo-CDNs kontaktiert.
 */
export function getLocalLogoCandidates(
  asset: CatalogAsset | LogoAssetInput | null | undefined
): string[] {
  if (!asset) return [];
  const candidates: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (path: string) => {
    if (!seen.has(path)) {
      seen.add(path);
      candidates.push(path);
    }
  };

  if (asset.ticker) {
    const tickerLower = sanitizeFileSlug(asset.ticker);
    if (tickerLower) {
      pushUnique(`/logos/${tickerLower}.svg`);
      pushUnique(`/logos/${tickerLower}.png`);
      const compactTicker = tickerLower.replace(/[._-]/g, '');
      if (compactTicker && compactTicker !== tickerLower) {
        pushUnique(`/logos/${compactTicker}.svg`);
        pushUnique(`/logos/${compactTicker}.png`);
      }
    }
  }

  if (asset.isin) {
    const isinLower = sanitizeFileSlug(asset.isin);
    if (isinLower) {
      pushUnique(`/logos/${isinLower}.svg`);
    }
  }

  return candidates;
}

// Einmalig gecachtes lokales Manifest (/logos/manifest.json), um unnötige 404-Fehler
// in der Browser-Konsole für nicht abgelegte SVG/PNG-Dateien zu vermeiden.
let cachedLogoManifestSet: Set<string> | 'wildcard' | null = null;
let logoManifestPromise: Promise<Set<string> | 'wildcard'> | null = null;

export function getCachedLocalLogoManifest(): Set<string> | 'wildcard' | null {
  return cachedLogoManifestSet;
}

export function loadLocalLogoManifest(): Promise<Set<string> | 'wildcard'> {
  if (cachedLogoManifestSet !== null) {
    return Promise.resolve(cachedLogoManifestSet);
  }
  if (logoManifestPromise !== null) {
    return logoManifestPromise;
  }
  if (typeof fetch !== 'function') {
    cachedLogoManifestSet = new Set<string>();
    return Promise.resolve(cachedLogoManifestSet);
  }

  logoManifestPromise = fetch('/logos/manifest.json', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
    .then(async (res) => {
      if (!res.ok) return new Set<string>();
      const data = (await res.json()) as { files?: unknown };
      if (!Array.isArray(data?.files)) return new Set<string>();
      const normalized = data.files
        .filter((f): f is string => typeof f === 'string')
        .map((f) => f.trim().toLowerCase())
        .filter(Boolean);
      if (normalized.includes('*')) {
        return 'wildcard' as const;
      }
      return new Set<string>(normalized);
    })
    .catch(() => new Set<string>())
    .then((result) => {
      cachedLogoManifestSet = result;
      return result;
    });

  return logoManifestPromise;
}

/**
 * Erzeugt ein ruhiges Quiet-Luxury-Monogramm (1–3 Zeichen + Markenfarbe)
 * als Offline-Fallback ohne jegliche Netzwerk-Anfragen.
 */
export function getMonogramBadge(
  asset: CatalogAsset | LogoAssetInput | null | undefined
): MonogramBadge {
  const fallbackColor =
    asset?.monogramColor && ALLOWED_HEX_PATTERN.test(asset.monogramColor)
      ? asset.monogramColor
      : asset?.kind
        ? DEFAULT_COLOR_BY_KIND[asset.kind]
        : '#e0937a';

  if (!asset) {
    return { initials: 'YC', color: fallbackColor };
  }

  const labelSource = `${asset.shortName ?? ''} ${asset.name ?? ''}`;
  if (/s&p\s*500/i.test(labelSource)) {
    return { initials: 'S&P', color: fallbackColor };
  }

  const rawTicker = (asset.ticker ?? '').trim().toUpperCase();
  if (rawTicker) {
    const cleaned = rawTicker.replace(/[^A-Z0-9&]/g, '');
    if (cleaned.length >= 1 && cleaned.length <= 3) {
      return { initials: cleaned, color: fallbackColor };
    }
    if (cleaned.length > 3) {
      return { initials: cleaned.slice(0, 2), color: fallbackColor };
    }
  }

  const words = (asset.shortName ?? asset.name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    const twoChars = `${words[0].charAt(0)}${words[1].charAt(0)}`.toUpperCase();
    return { initials: twoChars || 'YC', color: fallbackColor };
  }
  if (words.length === 1 && words[0].length > 0) {
    return {
      initials: words[0].slice(0, 2).toUpperCase(),
      color: fallbackColor,
    };
  }

  return { initials: 'YC', color: fallbackColor };
}
