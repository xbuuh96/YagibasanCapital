import React from 'react';
import {
  BRAND_COLORS,
  FONT_SANS_STACK,
  FONT_SERIF_STACK,
} from './brandAssets';
import { PrintFooter } from './PrintFooter';

/**
 * Exakte Pixel-Proportionen der 2 transparenten High-Res-PNGs in /public/ (je 8192×8192 px RGBA):
 * - Icon: /Icon_Verlauf_HighRes.png (opaker Zeichenbereich: x=1920..6240 [4320px], y=704..7488 [6784px])
 * - Wortmarke: /YAGIBASAN_CAPITAL_Verlauf_HighRes.png
 *   - Band 1 (YAGIBASAN): y=2791..3476
 *   - Band 2 (CAPITAL):   y=3780..4466
 *   - Transparenter Abstand: y=4467..5147 (681 px komplett alpha=0!)
 *   - Band 3 (Untertitel): y=5148..5396 -> wird per Crop exakt ausgeschlossen!
 *   - Reiner „YAGIBASAN CAPITAL“-Ausschnitt inkl. 40 px Rand: x=468..7672 (7204px), y=2751..4506 (1755px)
 */
const ICON_CROP_RATIO = 4320 / 6784;
const ICON_HEIGHT_FRACTION = 0.8281;
const ICON_TOP_OFFSET = -0.0859;
const ICON_LEFT_OFFSET = -0.2344;

const WM_CROP_X = 468 / 8192;
const WM_CROP_Y = 2751 / 8192;
const WM_CROP_W = 7204 / 8192;
const WM_CROP_H = 1755 / 8192;
const WM_CROP_RATIO = 7204 / 1755;

export const SINGLE_DOC_BORDER_COLOR = '#cfc4b5';
export const SINGLE_DOC_RULE_LIGHT = '#e2d9cd';
export const SINGLE_DOC_HAIRLINE = `0.6pt solid ${SINGLE_DOC_BORDER_COLOR}`;
export const SINGLE_DOC_HAIRLINE_COPPER = '0.65pt solid rgba(201, 122, 96, 0.65)';
export const SINGLE_DOC_PAPER_BG = '#f5efe6';
export const SINGLE_DOC_SHEET_BG = '#fdfaf5';

/**
 * Verbindliches High-Res-PNG-Marken-Logo aus /public/ für alle 4 Einzel-PDFs —
 * ausschließlich Icon-PNG + reines „YAGIBASAN CAPITAL“-PNG (ohne Untertitel!):
 * - Asset 1: /Icon_Verlauf_HighRes.png (8192×8192 RGBA, ungedunkelt)
 * - Asset 2: /YAGIBASAN_CAPITAL_Verlauf_HighRes.png (8192×8192 RGBA, exakt auf „YAGIBASAN CAPITAL“ zugeschnitten)
 */
export const LuminousBrandLockup: React.FC<{
  iconHeightMm?: number;
}> = ({ iconHeightMm = 9.8 }) => {
  const iconWidthMm = iconHeightMm * ICON_CROP_RATIO;
  const iconImgSizeMm = iconHeightMm / ICON_HEIGHT_FRACTION;

  const wmHeightMm = iconHeightMm * 0.68;
  const wmWidthMm = wmHeightMm * WM_CROP_RATIO;
  const wmImgW = wmWidthMm / WM_CROP_W;
  const wmImgH = wmHeightMm / WM_CROP_H;

  return (
    <div
      className="yc-luminous-brand-lockup"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '3.2mm',
        flexShrink: 0,
        lineHeight: 0,
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      <div
        style={{
          width: `${iconWidthMm.toFixed(2)}mm`,
          height: `${iconHeightMm.toFixed(2)}mm`,
          overflow: 'hidden',
          position: 'relative',
          flexShrink: 0,
        }}
      >
        <img
          src="/Icon_Verlauf_HighRes.png"
          alt="Yagibasan Capital Icon"
          loading="eager"
          decoding="sync"
          style={{
            position: 'absolute',
            width: `${iconImgSizeMm.toFixed(2)}mm`,
            height: `${iconImgSizeMm.toFixed(2)}mm`,
            maxWidth: 'none',
            top: `${(ICON_TOP_OFFSET * iconImgSizeMm).toFixed(2)}mm`,
            left: `${(ICON_LEFT_OFFSET * iconImgSizeMm).toFixed(2)}mm`,
            display: 'block',
            WebkitPrintColorAdjust: 'exact',
            printColorAdjust: 'exact',
          }}
        />
      </div>

      <div
        style={{
          width: `${wmWidthMm.toFixed(2)}mm`,
          height: `${wmHeightMm.toFixed(2)}mm`,
          overflow: 'hidden',
          position: 'relative',
          flexShrink: 0,
        }}
      >
        <img
          src="/YAGIBASAN_CAPITAL_Verlauf_HighRes.png"
          alt="Yagibasan Capital"
          loading="eager"
          decoding="sync"
          style={{
            position: 'absolute',
            width: `${wmImgW.toFixed(2)}mm`,
            height: `${wmImgH.toFixed(2)}mm`,
            maxWidth: 'none',
            top: `${(-WM_CROP_Y * wmImgH).toFixed(2)}mm`,
            left: `${(-WM_CROP_X * wmImgW).toFixed(2)}mm`,
            display: 'block',
            WebkitPrintColorAdjust: 'exact',
            printColorAdjust: 'exact',
          }}
        />
      </div>
    </div>
  );
};

/**
 * Großes, ultra-feines Yagibasan-Wasserzeichen aus /public/Icon_Verlauf_HighRes.png
 * (Deckkraft 0.032 — spürbar als echte Papier-Prägung, 0 Störung beim Lesen oder Handschreiben).
 */
export const SingleDocWatermark: React.FC<{
  heightMm?: number;
  opacity?: number;
  rightMm?: number;
  topMm?: number;
}> = ({
  heightMm = 152,
  opacity = 0.032,
  rightMm = -18,
  topMm = 42,
}) => {
  const widthMm = heightMm * ICON_CROP_RATIO;
  const imgSizeMm = heightMm / ICON_HEIGHT_FRACTION;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        zIndex: 0,
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      <div
        style={{
          position: 'absolute',
          right: `${rightMm}mm`,
          top: `${topMm}mm`,
          width: `${widthMm.toFixed(2)}mm`,
          height: `${heightMm.toFixed(2)}mm`,
          overflow: 'hidden',
          opacity,
          pointerEvents: 'none',
          WebkitPrintColorAdjust: 'exact',
          printColorAdjust: 'exact',
        }}
      >
        <img
          src="/Icon_Verlauf_HighRes.png"
          alt=""
          loading="eager"
          decoding="sync"
          style={{
            position: 'absolute',
            width: `${imgSizeMm.toFixed(2)}mm`,
            height: `${imgSizeMm.toFixed(2)}mm`,
            maxWidth: 'none',
            top: `${(ICON_TOP_OFFSET * imgSizeMm).toFixed(2)}mm`,
            left: `${(ICON_LEFT_OFFSET * imgSizeMm).toFixed(2)}mm`,
            display: 'block',
            filter: 'brightness(0.32) sepia(0.32) saturate(0.65)',
            WebkitPrintColorAdjust: 'exact',
            printColorAdjust: 'exact',
          }}
        />
      </div>
    </div>
  );
};

export interface SingleDocTwoTierHeaderProps {
  /** Einzeiliges Kürzel + Datum rechts in der oberen Brand-Leiste */
  topRightLabel: string;
  /** Optionaler Playfair-Haupttitel in der unteren Titel-Zeile (leer bei Briefpapier Seite 2/2) */
  title?: string;
  /** Optionaler ruhiger Untertitel unter dem Haupttitel */
  subtitle?: string;
  /** Optionaler rechter Status-Anker in der Titel-Zeile */
  titleRightSlot?: React.ReactNode;
  paddingXmm?: number;
  iconHeightMm?: number;
}

/**
 * Luftiger 2-stufiger Espresso-Header (#120E0C) — exakt im Geist von „Strategischer Vermögensplan“:
 * - Obere Brand-Leiste: links helles, scharfes Yagibasan-Logo, rechts Kürzel + Datum
 * - Feine 0.5pt Kupfer-Trennlinie (rgba(224,147,122,0.28))
 * - Untere Titel-Zeile (optional): Playfair-Haupttitel + rechter Status-Anker
 * - Unterkante: schlanke 1pt Kupfer-Linie (#C97A60)
 */
export const SingleDocHeader: React.FC<SingleDocTwoTierHeaderProps> = ({
  topRightLabel,
  title,
  subtitle,
  titleRightSlot,
  paddingXmm = 14,
  iconHeightMm = 9.8,
}) => {
  const hasTitleRow = Boolean(title || titleRightSlot);

  return (
    <header
      style={{
        backgroundColor: BRAND_COLORS.espressoBanner,
        borderBottom: `1pt solid ${BRAND_COLORS.copperRule}`,
        padding: `0 ${paddingXmm}mm`,
        boxSizing: 'border-box',
        flexShrink: 0,
        position: 'relative',
        zIndex: 2,
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      {/* Tier 1: Obere Brand-Leiste */}
      <div
        style={{
          minHeight: hasTitleRow ? '14.5mm' : '16.5mm',
          padding: hasTitleRow ? '2.6mm 0 2.4mm 0' : '3.2mm 0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8mm',
          boxSizing: 'border-box',
          borderBottom: hasTitleRow
            ? '0.5pt solid rgba(224, 147, 122, 0.28)'
            : 'none',
        }}
      >
        <LuminousBrandLockup iconHeightMm={iconHeightMm} />

        <span
          className="yc-num"
          style={{
            fontFamily: FONT_SANS_STACK,
            fontSize: '6.2pt',
            fontWeight: 500,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: BRAND_COLORS.champagneOnDark,
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          {topRightLabel}
        </span>
      </div>

      {/* Tier 2: Luftige Dokument-Titel-Zeile */}
      {hasTitleRow && (
        <div
          style={{
            padding: '4mm 0 4.4mm 0',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '8mm',
            boxSizing: 'border-box',
          }}
        >
          <div style={{ minWidth: 0 }}>
            {title && (
              <h1
                className="yc-print-serif"
                style={{
                  fontFamily: FONT_SERIF_STACK,
                  fontSize: '19.5pt',
                  fontWeight: 400,
                  lineHeight: 1.1,
                  color: BRAND_COLORS.ivoryText,
                  margin: 0,
                  whiteSpace: 'nowrap',
                }}
              >
                {title}
              </h1>
            )}
            {subtitle && (
              <p
                style={{
                  margin: '1.2mm 0 0 0',
                  fontFamily: FONT_SANS_STACK,
                  fontSize: '6.9pt',
                  color: BRAND_COLORS.mutedOnDark,
                  whiteSpace: 'nowrap',
                }}
              >
                {subtitle}
              </p>
            )}
          </div>

          {titleRightSlot && (
            <div
              style={{
                textAlign: 'right',
                fontFamily: FONT_SANS_STACK,
                fontVariantNumeric: 'lining-nums tabular-nums',
                flexShrink: 0,
              }}
            >
              {titleRightSlot}
            </div>
          )}
        </div>
      )}
    </header>
  );
};

export interface SingleDocPageBodyProps {
  page: number;
  total: number;
  outerPadding?: string;
  innerPadding?: string;
  outerBg?: string;
  sheetBg?: string;
  watermarkHeightMm?: number;
  watermarkOpacity?: number;
  watermarkRightMm?: number;
  watermarkTopMm?: number;
  children: React.ReactNode;
}

/**
 * Warmes Elfenbein-/Büttenpapier-Blatt mit feinem Außenrahmen (0.6pt #cfc4b5),
 * ultra-feinem Yagibasan-Wasserzeichen im Hintergrund und symmetrischem Footer.
 */
export const SingleDocPageBody: React.FC<SingleDocPageBodyProps> = ({
  page,
  total,
  outerPadding = '5.5mm 14mm 9mm 14mm',
  innerPadding = '5.5mm 7.5mm 5mm 7.5mm',
  outerBg = BRAND_COLORS.ivory,
  sheetBg = BRAND_COLORS.ivory,
  watermarkHeightMm = 152,
  watermarkOpacity = 0.032,
  watermarkRightMm = -16,
  watermarkTopMm = 44,
  children,
}) => (
  <div
    style={{
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      padding: outerPadding,
      boxSizing: 'border-box',
      backgroundColor: outerBg,
      fontFamily: FONT_SANS_STACK,
      fontVariantNumeric: 'lining-nums tabular-nums',
      position: 'relative',
      minHeight: 0,
      WebkitPrintColorAdjust: 'exact',
      printColorAdjust: 'exact',
    }}
  >
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        border: SINGLE_DOC_HAIRLINE,
        padding: innerPadding,
        marginBottom: '3mm',
        boxSizing: 'border-box',
        backgroundColor: sheetBg,
        position: 'relative',
        overflow: 'hidden',
        minHeight: 0,
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      <SingleDocWatermark
        heightMm={watermarkHeightMm}
        opacity={watermarkOpacity}
        rightMm={watermarkRightMm}
        topMm={watermarkTopMm}
      />
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          zIndex: 1,
          minHeight: 0,
        }}
      >
        {children}
      </div>
    </div>

    <PrintFooter page={page} total={total} />
  </div>
);

export interface SignatureFieldSpec {
  label: string;
  sublabel?: string;
  prefilledText?: string;
}

/**
 * Großzügige Unterschriftszeile (Standard 22 mm freie Schreibhöhe über feiner 0.6pt-Linie).
 * "Ort, Datum" bleibt immer leer zum handschriftlichen Ausfüllen; "Stand: ..." steht dezent darunter.
 */
export const SingleDocSignatureRow: React.FC<{
  fields: readonly SignatureFieldSpec[];
  gapMm?: number;
  writeHeightMm?: number;
}> = ({ fields, gapMm = 12, writeHeightMm = 22 }) => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: `repeat(${fields.length}, minmax(0, 1fr))`,
      gap: `${gapMm}mm`,
      fontFamily: FONT_SANS_STACK,
    }}
  >
    {fields.map((f, idx) => (
      <div key={`${f.label}-${idx}`} style={{ minWidth: 0 }}>
        <div
          style={{
            height: `${writeHeightMm}mm`,
            borderBottom: `0.6pt solid ${BRAND_COLORS.inkSecondary}`,
            display: 'flex',
            alignItems: 'flex-end',
            paddingBottom: '1.2mm',
            boxSizing: 'border-box',
            fontSize: '7.8pt',
            fontStyle: 'italic',
            color: BRAND_COLORS.copperOnLight,
          }}
        >
          {f.prefilledText ? f.prefilledText : '\u00a0'}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: '2mm',
            marginTop: '1.4mm',
          }}
        >
          <span
            style={{
              fontSize: '6.2pt',
              fontWeight: 500,
              letterSpacing: '0.09em',
              textTransform: 'uppercase',
              color: BRAND_COLORS.inkSecondary,
              whiteSpace: 'nowrap',
            }}
          >
            {f.label}
          </span>
          {f.sublabel && (
            <span
              className="yc-num"
              style={{
                fontSize: '5.9pt',
                color: '#8a7f74',
                whiteSpace: 'nowrap',
              }}
            >
              {f.sublabel}
            </span>
          )}
        </div>
      </div>
    ))}
  </div>
);

/**
 * Lädt das echte hochauflösende PNG /public/Icon_Verlauf_HighRes.png (8192×8192 RGBA),
 * schneidet exakt auf den opaken Zeichenbereich (4320×6784 px) zu und skaliert
 * proportional auf eine gestochen scharfe transparente PNG-Data-URI (für ExcelJS & Diagramme).
 */
let cachedPublicIconPromise: Promise<{
  dataUrl: string;
  width: number;
  height: number;
} | null> | null = null;

export function getPublicIconPngAsset(targetHeightPx = 420): Promise<{
  dataUrl: string;
  width: number;
  height: number;
} | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  if (cachedPublicIconPromise && targetHeightPx === 420) {
    return cachedPublicIconPromise;
  }

  const promise = new Promise<{
    dataUrl: string;
    width: number;
    height: number;
  } | null>((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        try {
          const natW = img.naturalWidth || 8192;
          const natH = img.naturalHeight || 8192;
          const sx = Math.round(natW * 0.2344);
          const sy = Math.round(natH * 0.0859);
          const sw = Math.round(natW * (4320 / 8192));
          const sh = Math.round(natH * (6784 / 8192));

          const outH = targetHeightPx;
          const outW = Math.round(outH * (sw / sh));

          const canvas = document.createElement('canvas');
          canvas.width = outW;
          canvas.height = outH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.clearRect(0, 0, outW, outH);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
          resolve({
            dataUrl: canvas.toDataURL('image/png'),
            width: outW,
            height: outH,
          });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => {
        if (targetHeightPx === 420) cachedPublicIconPromise = null;
        resolve(null);
      };
      img.src = '/Icon_Verlauf_HighRes.png';
    } catch {
      if (targetHeightPx === 420) cachedPublicIconPromise = null;
      resolve(null);
    }
  });

  if (targetHeightPx === 420) {
    cachedPublicIconPromise = promise;
  }
  return promise;
}
