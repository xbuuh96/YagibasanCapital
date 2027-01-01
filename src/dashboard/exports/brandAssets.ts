import React from 'react';

/**
 * Verbindliche Quiet-Luxury-Markenpalette — Yagibasan Capital (Print & Export)
 * Einheitlich für alle 4 A4-PDF-Templates und 3 Excel-Workbooks.
 */
export const BRAND_COLORS = {
  // Dunkles Obsidian / Espresso
  espressoCover: '#090808',
  espressoBanner: '#120e0c',
  espressoBase: '#120e0c',
  espressoTableHead: '#211a16',

  // Gebürstetes Kupfer (100 % einheitlich für Logo + Akzente!)
  copperOnDark: '#e0937a',
  copperOnLight: '#b86b52',
  copperRule: '#c97a60',

  // Warmes Elfenbein / Pergament
  ivory: '#f6f1e9',
  parchmentTint: '#efe8de',
  parchmentSoft: '#faf7f2',
  zebraLight: '#f3ede4',
  hairline: '#ded5c8',
  hairlineLight: '#e8dfd3',
  writingLine: '#cfc4b6',

  // Schriftfarben
  inkPrimary: '#1c1815',
  inkSecondary: '#5c534b',
  inkFooter: '#6f655c',
  ivoryText: '#f4ede3',
  champagneOnDark: '#cfc5b8',
  mutedOnDark: '#b3a799',
  footerMutedOnDark: '#9c8f82',
  taglineOnLight: '#7a6f64',

  // Ruhige Print-Statusfarben (kein Neon!)
  sage: '#3d6b56',
  sageBg: '#eef3f0',
  terracotta: '#9c473f',
  terracottaBg: '#f8f0ef',
} as const;

/**
 * Harmonische Diagramm- & Allokations-Palette (warmes Espresso/Kupfer statt reinem Schwarz)
 */
export const ALLOC_COLORS = {
  notgroschen: '#b8a898', // warmes Steingrau
  reserve: '#8d7c6e',     // Taupe
  etfs: '#c4785d',        // Satin-Kupfer
  einzelaktien: '#4b3d35', // warmes Espresso-Braun
  krypto: '#cfa96e',      // gedämpftes Messing/Gold
  edelmetalle: '#a88f64', // Antik-Bronze
  schuld: '#9c473f',      // Print-Terrakotta
} as const;

export const FONT_SANS_STACK = "Inter, -apple-system, 'Segoe UI', sans-serif";
export const FONT_SERIF_STACK = "'Playfair Display', Georgia, serif";

export type BrandVariant = 'onDark' | 'onLight';
export type BrandLockupSize = 'sm' | 'md' | 'lg';

function resolveCopperHex(variant: BrandVariant): string {
  return variant === 'onDark'
    ? BRAND_COLORS.copperOnDark
    : BRAND_COLORS.copperOnLight;
}

/**
 * Exaktes Yagibasan-Capital-Hexagon-Vektor-SVG (1:1 nach /Icon_Verlauf_HighRes.png).
 * 100 % lokal, gestochen scharf in jedem A4-PDF-Zoom und als 512px-PNG-Quelle für ExcelJS.
 */
export function buildYagibasanHexagonSvgMarkup(options?: {
  gradId?: string;
  size?: number;
  variant?: 'paper' | 'dark' | BrandVariant;
  solidColor?: string;
}): string {
  const size = options?.size ?? 512;
  const rawVariant = options?.variant ?? 'onDark';
  const isDark = rawVariant === 'dark' || rawVariant === 'onDark';
  const strokeColor =
    options?.solidColor ??
    (isDark ? BRAND_COLORS.copperOnDark : BRAND_COLORS.copperOnLight);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}" fill="none">
  <path d="M 88 68.5 L 49 91 L 49 152 L 100 181.5 L 151 152 L 151 91 L 112 68.5" stroke="${strokeColor}" stroke-width="7.8" stroke-linecap="butt" stroke-linejoin="miter" />
  <line x1="100" y1="181.5" x2="100" y2="25" stroke="${strokeColor}" stroke-width="7.8" stroke-linecap="butt" />
  <path d="M 81.5 43.5 L 100 25 L 118.5 43.5" stroke="${strokeColor}" stroke-width="7.8" stroke-linecap="square" stroke-linejoin="miter" />
  <line x1="100" y1="128" x2="66.5" y2="81" stroke="${strokeColor}" stroke-width="7.2" stroke-linecap="butt" />
  <line x1="100" y1="128" x2="133.5" y2="81" stroke="${strokeColor}" stroke-width="7.2" stroke-linecap="butt" />
</svg>`;
}

export interface YagibasanLogoSvgProps {
  size?: number;
  gradId?: string;
  variant?: 'paper' | 'dark' | BrandVariant;
  strokeColor?: string;
  strokeWidthScale?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const YagibasanLogoSvg: React.FC<YagibasanLogoSvgProps> = ({
  size = 44,
  variant = 'onLight',
  strokeColor,
  strokeWidthScale = 1,
  className = '',
  style,
}) => {
  const isDark = variant === 'dark' || variant === 'onDark';
  const color =
    strokeColor ??
    (isDark ? BRAND_COLORS.copperOnDark : BRAND_COLORS.copperOnLight);

  return React.createElement(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: '0 0 200 200',
      width: size,
      height: size,
      fill: 'none',
      role: 'img',
      'aria-label': 'Yagibasan Capital Logo',
      className,
      style: { display: 'block', flexShrink: 0, ...style },
    },
    React.createElement('path', {
      d: 'M 88 68.5 L 49 91 L 49 152 L 100 181.5 L 151 152 L 151 91 L 112 68.5',
      stroke: color,
      strokeWidth: 7.8 * strokeWidthScale,
      strokeLinecap: 'butt',
      strokeLinejoin: 'miter',
    }),
    React.createElement('line', {
      x1: '100',
      y1: '181.5',
      x2: '100',
      y2: '25',
      stroke: color,
      strokeWidth: 7.8 * strokeWidthScale,
      strokeLinecap: 'butt',
    }),
    React.createElement('path', {
      d: 'M 81.5 43.5 L 100 25 L 118.5 43.5',
      stroke: color,
      strokeWidth: 7.8 * strokeWidthScale,
      strokeLinecap: 'square',
      strokeLinejoin: 'miter',
    }),
    React.createElement('line', {
      x1: '100',
      y1: '128',
      x2: '66.5',
      y2: '81',
      stroke: color,
      strokeWidth: 7.2 * strokeWidthScale,
      strokeLinecap: 'butt',
    }),
    React.createElement('line', {
      x1: '100',
      y1: '128',
      x2: '133.5',
      y2: '81',
      stroke: color,
      strokeWidth: 7.2 * strokeWidthScale,
      strokeLinecap: 'butt',
    })
  );
};

const LOCKUP_SIZES: Record<
  BrandLockupSize,
  {
    icon: number;
    wordmarkPt: string;
    taglinePt: string;
    gapMm: string;
    taglineMarginMm: string;
    wordmarkWeight: number;
  }
> = {
  sm: {
    icon: 24,
    wordmarkPt: '8.2pt',
    taglinePt: '5.1pt',
    gapMm: '2.2mm',
    taglineMarginMm: '0.6mm',
    wordmarkWeight: 500,
  },
  md: {
    icon: 34,
    wordmarkPt: '9.8pt',
    taglinePt: '5.6pt',
    gapMm: '2.8mm',
    taglineMarginMm: '0.8mm',
    wordmarkWeight: 600,
  },
  lg: {
    icon: 44,
    wordmarkPt: '11.4pt',
    taglinePt: '6.2pt',
    gapMm: '3.2mm',
    taglineMarginMm: '1.1mm',
    wordmarkWeight: 600,
  },
};

export interface BrandLockupProps {
  variant?: BrandVariant;
  size?: BrandLockupSize;
  tagline?: string;
  showTagline?: boolean;
  centered?: boolean;
  gradId?: string;
}

/**
 * Verbindlicher Yagibasan-Capital-Marken-Lockup.
 * WICHTIG: Hexagon-Icon UND komplette Wortmarke „YAGIBASAN CAPITAL“ tragen
 * ausnahmslos exakt dasselbe Kupfer (#e0937a auf Dunkel / #a85c43 auf Hell).
 */
export const BrandLockup: React.FC<BrandLockupProps> = ({
  variant = 'onDark',
  size = 'md',
  tagline = 'STRATEGIC FINANCIAL MENTORING',
  showTagline = true,
  centered = false,
  gradId,
}) => {
  const copperHex = resolveCopperHex(variant);
  const taglineHex =
    variant === 'onDark'
      ? BRAND_COLORS.champagneOnDark
      : BRAND_COLORS.taglineOnLight;
  const metrics = LOCKUP_SIZES[size];

  if (centered) {
    return React.createElement(
      'div',
      {
        className: 'yc-brand-lockup',
        style: {
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          fontFamily: FONT_SANS_STACK,
        },
      },
      React.createElement(YagibasanLogoSvg, {
        size: metrics.icon,
        gradId,
        variant,
        strokeColor: copperHex,
      }),
      React.createElement(
        'div',
        {
          style: {
            marginTop: metrics.taglineMarginMm,
            letterSpacing: '0.22em',
            fontSize: metrics.wordmarkPt,
            fontWeight: metrics.wordmarkWeight,
            lineHeight: 1.15,
            textTransform: 'uppercase',
            color: copperHex,
            whiteSpace: 'nowrap',
          },
        },
        'YAGIBASAN CAPITAL'
      ),
      showTagline
        ? React.createElement(
            'div',
            {
              style: {
                marginTop: '0.8mm',
                letterSpacing: '0.2em',
                fontSize: metrics.taglinePt,
                fontWeight: 500,
                lineHeight: 1.15,
                textTransform: 'uppercase',
                color: taglineHex,
                whiteSpace: 'nowrap',
              },
            },
            tagline
          )
        : null
    );
  }

  return React.createElement(
    'div',
    {
      className: 'yc-brand-lockup',
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: metrics.gapMm,
        fontFamily: FONT_SANS_STACK,
      },
    },
    React.createElement(YagibasanLogoSvg, {
      size: metrics.icon,
      gradId,
      variant,
      strokeColor: copperHex,
    }),
    React.createElement(
      'div',
      { style: { lineHeight: 1.15 } },
      React.createElement(
        'div',
        {
          style: {
            letterSpacing: '0.22em',
            fontSize: metrics.wordmarkPt,
            fontWeight: metrics.wordmarkWeight,
            textTransform: 'uppercase',
            color: copperHex,
            whiteSpace: 'nowrap',
          },
        },
        'YAGIBASAN CAPITAL'
      ),
      showTagline
        ? React.createElement(
            'div',
            {
              style: {
                marginTop: metrics.taglineMarginMm,
                letterSpacing: '0.18em',
                fontSize: metrics.taglinePt,
                fontWeight: 500,
                textTransform: 'uppercase',
                color: taglineHex,
                whiteSpace: 'nowrap',
              },
            },
            tagline
          )
        : null
    )
  );
};

/**
 * Abwärtskompatibler Wrapper für bestehende Importe — leitet 1:1 auf BrandLockup um
 * (komplett kupferfarbene Wortmarke!).
 */
export const YagibasanBrandLockup: React.FC<{
  gradId?: string;
  centered?: boolean;
  iconSize?: number;
  subtitle?: string;
  variant?: 'paper' | 'dark' | BrandVariant;
  showTagline?: boolean;
}> = ({
  gradId,
  centered = false,
  iconSize = 36,
  subtitle = 'STRATEGIC FINANCIAL MENTORING',
  variant = 'onDark',
  showTagline = true,
}) => {
  const normalizedVariant: BrandVariant =
    variant === 'paper' || variant === 'onLight' ? 'onLight' : 'onDark';
  const mappedSize: BrandLockupSize =
    iconSize <= 26 ? 'sm' : iconSize >= 42 ? 'lg' : 'md';
  return React.createElement(BrandLockup, {
    gradId,
    centered,
    size: mappedSize,
    tagline: subtitle,
    showTagline,
    variant: normalizedVariant,
  });
};

let cachedExcelLogoPngPromise: Promise<string | null> | null = null;

/**
 * Konvertiert das Yagibasan-Vektor-SVG client-seitig per Offscreen-Canvas in ein
 * gestochen scharfes 512×512 Base64-PNG (transparent, reines gebürstetes Kupfer #e0937a).
 */
export function getYagibasanLogoPngDataUrl(sizePx = 512): Promise<string | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  if (cachedExcelLogoPngPromise && sizePx === 512) {
    return cachedExcelLogoPngPromise;
  }

  const promise = new Promise<string | null>((resolve) => {
    try {
      const svgMarkup = buildYagibasanHexagonSvgMarkup({
        size: sizePx,
        variant: 'onDark',
        solidColor: BRAND_COLORS.copperOnDark,
      });
      const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
        svgMarkup
      )}`;
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = sizePx;
          canvas.height = sizePx;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.clearRect(0, 0, sizePx, sizePx);
          ctx.drawImage(img, 0, 0, sizePx, sizePx);
          const pngUrl = canvas.toDataURL('image/png');
          resolve(pngUrl);
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => {
        if (sizePx === 512) cachedExcelLogoPngPromise = null;
        resolve(null);
      };
      img.src = svgDataUrl;
    } catch {
      if (sizePx === 512) cachedExcelLogoPngPromise = null;
      resolve(null);
    }
  });

  if (sizePx === 512) {
    cachedExcelLogoPngPromise = promise;
  }
  return promise;
}

/**
 * Vorab offline optimierte, zugeschnittene PNG-Marken-Assets in /public/
 * (ersetzen alle 8192×8192-Original-PNGs — 0 Runtime-Cropping, < 46 KB je Datei!).
 */
export const PDF_BRAND_ICON_URL = '/yc-brand-icon-512.png';
export const PDF_BRAND_WORDMARK_URL = '/yc-brand-wordmark-512.png';
export const PDF_BRAND_WORDMARK_NOSUB_URL = '/yc-brand-wordmark-nosub-512.png';
export const PDF_WATERMARK_COVER_URL = '/yc-watermark-cover.png';
export const PDF_WATERMARK_LIGHT_URL = '/yc-watermark-light.png';

export interface PrintBrandAssetUrls {
  iconUrl: string;
  wordmarkWithSublineUrl: string;
  wordmarkNoSublineUrl: string;
}

const STATIC_PRINT_BRAND_ASSETS: PrintBrandAssetUrls = {
  iconUrl: PDF_BRAND_ICON_URL,
  wordmarkWithSublineUrl: PDF_BRAND_WORDMARK_URL,
  wordmarkNoSublineUrl: PDF_BRAND_WORDMARK_NOSUB_URL,
};

let cachedPrintBrandAssetsPromise: Promise<PrintBrandAssetUrls> | null = null;

export function getCachedPrintBrandAssets(): PrintBrandAssetUrls {
  return STATIC_PRINT_BRAND_ASSETS;
}

function preloadStaticImageWithTimeout(src: string, timeoutMs = 2500): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().catch(() => {}).finally(() => {
            window.clearTimeout(timer);
            finish();
          });
        } else {
          window.clearTimeout(timer);
          finish();
        }
      };
      img.onerror = () => {
        window.clearTimeout(timer);
        finish();
      };
      img.src = src;
    } catch {
      window.clearTimeout(timer);
      finish();
    }
  });
}

/**
 * Lädt die 5 kleinen vorab optimierten PDF-Marken-PNGs einmalig mit Timeout vorab,
 * ohne im Browser 8192×8192-Texturen zu dekodieren oder zuzuschneiden.
 */
export function ensurePrintBrandAssetsReady(): Promise<PrintBrandAssetUrls> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(STATIC_PRINT_BRAND_ASSETS);
  }
  if (cachedPrintBrandAssetsPromise) return cachedPrintBrandAssetsPromise;

  cachedPrintBrandAssetsPromise = Promise.all([
    preloadStaticImageWithTimeout(PDF_BRAND_ICON_URL),
    preloadStaticImageWithTimeout(PDF_BRAND_WORDMARK_URL),
    preloadStaticImageWithTimeout(PDF_BRAND_WORDMARK_NOSUB_URL),
    preloadStaticImageWithTimeout(PDF_WATERMARK_COVER_URL),
    preloadStaticImageWithTimeout(PDF_WATERMARK_LIGHT_URL),
  ]).then(() => STATIC_PRINT_BRAND_ASSETS);

  return cachedPrintBrandAssetsPromise;
}

/**
 * Vorab zugeschnittenes Marken-Lockup aus /public/ (kompakte 326×512 / 512×190 PNGs,
 * 0 Runtime-Cropping, 100 % identische Proportionen in @media print & html2canvas).
 */
export const PublicBrandLogo: React.FC<{
  variant?: 'cover' | 'header';
}> = ({ variant = 'header' }) => {
  const iconH = variant === 'cover' ? 11.4 : 7.4;
  const iconW = iconH * (4320 / 6784);

  const wmH = variant === 'cover' ? 10.0 : 6.8;
  const wmW = wmH * (7256 / 2688);

  const gap = variant === 'cover' ? 3.2 : 2.3;

  return React.createElement(
    'div',
    {
      className: 'yc-public-brand-logo',
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: `${gap}mm`,
        flexShrink: 0,
        lineHeight: 0,
      },
    },
    React.createElement('img', {
      src: PDF_BRAND_ICON_URL,
      alt: 'Yagibasan Capital Symbol',
      width: 326,
      height: 512,
      loading: 'eager',
      decoding: 'sync',
      crossOrigin: 'anonymous',
      style: {
        width: `${iconW.toFixed(2)}mm`,
        height: `${iconH.toFixed(2)}mm`,
        maxWidth: 'none',
        display: 'block',
        flexShrink: 0,
      },
    }),
    React.createElement('img', {
      src: PDF_BRAND_WORDMARK_URL,
      alt: 'Yagibasan Capital – Strategic Financial Mentoring',
      width: 512,
      height: 190,
      loading: 'eager',
      decoding: 'sync',
      crossOrigin: 'anonymous',
      style: {
        width: `${wmW.toFixed(2)}mm`,
        height: `${wmH.toFixed(2)}mm`,
        maxWidth: 'none',
        display: 'block',
        flexShrink: 0,
      },
    })
  );
};
