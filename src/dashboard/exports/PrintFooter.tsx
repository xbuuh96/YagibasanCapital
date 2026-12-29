import React from 'react';
import { BRAND_COLORS, FONT_SANS_STACK } from './brandAssets';

export interface PrintFooterProps {
  page: number;
  total: number;
  variant?: 'onLight' | 'onDark';
}

/**
 * Einzeiliger, nie umbrechender Family-Office-Footer für alle 4 A4-PDF-Dokumente.
 * Links komplett in Kupfer (#a85c43 hell / #e0937a dunkel).
 */
export const PrintFooter: React.FC<PrintFooterProps> = ({
  page,
  total,
  variant = 'onLight',
}) => {
  const isDark = variant === 'onDark';
  const leftColor = isDark
    ? BRAND_COLORS.copperOnDark
    : BRAND_COLORS.copperOnLight;
  const midColor = isDark
    ? BRAND_COLORS.footerMutedOnDark
    : BRAND_COLORS.inkFooter;
  const rightColor = isDark
    ? BRAND_COLORS.ivoryText
    : BRAND_COLORS.inkPrimary;
  const borderColor = isDark
    ? 'rgba(201, 122, 96, 0.35)'
    : BRAND_COLORS.hairline;

  return (
    <footer
      className={`yc-print-footer ${isDark ? 'yc-print-footer--dark' : ''}`}
      style={{
        marginTop: 'auto',
        paddingTop: '2.8mm',
        borderTop: `0.6pt solid ${borderColor}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '3mm',
        fontFamily: FONT_SANS_STACK,
        fontSize: '5.8pt',
        lineHeight: 1,
        whiteSpace: 'nowrap',
        fontVariantNumeric: 'lining-nums tabular-nums',
        flexShrink: 0,
      }}
    >
      <span
        style={{
          letterSpacing: '0.06em',
          color: leftColor,
          fontWeight: 600,
          whiteSpace: 'nowrap',
        }}
      >
        YAGIBASAN CAPITAL · WERTE FÜR GENERATIONEN
      </span>
      <span
        style={{
          color: midColor,
          fontWeight: 400,
          whiteSpace: 'nowrap',
        }}
      >
        yagibasan-capital.de · Allgemeine Finanzbildung – keine Anlage-, Rechts- oder Steuerberatung
      </span>
      <span
        style={{
          color: rightColor,
          fontWeight: 600,
          whiteSpace: 'nowrap',
          fontVariantNumeric: 'lining-nums tabular-nums',
        }}
      >
        Seite {page} von {total}
      </span>
    </footer>
  );
};
