import type { PortfolioPosition } from '../types';
import { getLocalTodayIso } from '../../dateUtils';

export interface FxUsdToEurResult {
  rate: number;
  date: string;
  source: 'fx';
}

export interface PositionQuoteResult {
  positionId: string;
  price: number;
  currency: 'EUR' | 'USD';
  date: string;
  source: 'api' | 'manual';
}

export interface QuoteProvider {
  readonly id: string;
  readonly label: string;
  fetchFxUsdToEur(): Promise<FxUsdToEurResult | null>;
  fetchQuotes?(
    positions: PortfolioPosition[]
  ): Promise<Record<string, PositionQuoteResult>>;
}

const FRANKFURTER_USD_EUR_URL =
  'https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR';

/**
 * Optionaler, DSGVO-freundlicher EZB-Referenzkurs-Abruf (USD -> EUR) ohne API-Key
 * und ohne Übermittlung von Depotpositionen. Fängt Offline-/CORS-/Timeout-Fehler
 * komplett still ab und gibt `null` zurück, sodass der gespeicherte Kurs erhalten bleibt.
 */
export async function fetchUsdToEurFrankfurter(
  timeoutMs = 6000
): Promise<FxUsdToEurResult | null> {
  if (typeof fetch !== 'function') {
    return null;
  }

  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timerId =
    controller !== null
      ? setTimeout(() => {
          controller.abort();
        }, timeoutMs)
      : null;

  try {
    const response = await fetch(FRANKFURTER_USD_EUR_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller ? controller.signal : undefined,
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as {
      date?: unknown;
      rates?: { EUR?: unknown };
    };

    const eurRate = data?.rates?.EUR;
    if (
      typeof eurRate !== 'number' ||
      !Number.isFinite(eurRate) ||
      eurRate <= 0.2 ||
      eurRate >= 5.0
    ) {
      return null;
    }

    const isoDate =
      typeof data.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.date)
        ? data.date
        : getLocalTodayIso();

    return {
      rate: Math.round(eurRate * 10000) / 10000,
      date: isoDate,
      source: 'fx',
    };
  } catch {
    return null;
  } finally {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
  }
}

export const ManualQuoteProvider: QuoteProvider = {
  id: 'manual-zero-cost',
  label: 'Manuell / CSV + EZB-Währungsreferenz (0 €)',
  fetchFxUsdToEur: () => fetchUsdToEurFrankfurter(),
  // Hier später lizenzierten EOD-API-Proxy /api/quotes andocken
};
