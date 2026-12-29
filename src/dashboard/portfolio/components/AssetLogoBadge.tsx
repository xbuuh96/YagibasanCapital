import React, { useEffect, useMemo, useState } from 'react';
import type {
  AssetKind,
  CatalogAsset,
  PortfolioPosition,
  WealthGroupTarget,
} from '../types';
import {
  getCachedLocalLogoManifest,
  getLocalLogoCandidates,
  getMonogramBadge,
  loadLocalLogoManifest,
} from '../providers/logoProvider';
import type { LogoAssetInput } from '../providers/logoProvider';

const failedLogoPaths = new Set<string>();

const FALLBACK_KIND_BY_GROUP: Record<WealthGroupTarget, AssetKind> = {
  etfs: 'etf_ucits',
  einzelaktien: 'stock_eu',
  krypto: 'crypto',
  edelmetalle: 'metal',
  reserve: 'etf_ucits',
};

export function buildPositionLogoInput(
  pos: PortfolioPosition,
  catalogAsset?: CatalogAsset
): CatalogAsset | LogoAssetInput {
  if (catalogAsset) return catalogAsset;
  return {
    ticker: pos.customTicker,
    isin: pos.customIsin,
    name: pos.customName ?? 'Eigene Position',
    shortName: pos.customName ?? pos.customTicker ?? 'Eigene Position',
    kind: FALLBACK_KIND_BY_GROUP[pos.wealthGroup] ?? 'etf_ucits',
  };
}

export interface AssetLogoBadgeProps {
  asset?: CatalogAsset | LogoAssetInput | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const AssetLogoBadge: React.FC<AssetLogoBadgeProps> = ({
  asset,
  size = 'md',
  className = '',
}) => {
  const [manifest, setManifest] = useState<Set<string> | 'wildcard' | null>(() =>
    getCachedLocalLogoManifest()
  );
  const [candidateIdx, setCandidateIdx] = useState<number>(0);

  useEffect(() => {
    let mounted = true;
    if (manifest === null) {
      loadLocalLogoManifest().then((loaded) => {
        if (mounted) setManifest(loaded);
      });
    }
    return () => {
      mounted = false;
    };
  }, [manifest]);

  const candidates = useMemo(() => {
    if (manifest === null) return [];
    const allLocal = getLocalLogoCandidates(asset);
    return allLocal.filter((path) => {
      if (failedLogoPaths.has(path)) return false;
      if (manifest === 'wildcard') return true;
      const fileName = path.replace(/^\/logos\//, '').toLowerCase();
      return manifest.has(fileName);
    });
  }, [asset, manifest]);

  useEffect(() => {
    setCandidateIdx(0);
  }, [candidates]);

  const badge = useMemo(() => getMonogramBadge(asset), [asset]);

  const sizeClasses =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg'
      : size === 'lg'
        ? 'h-10 w-10 rounded-xl'
        : 'h-9 w-9 rounded-xl';

  const textClasses =
    badge.initials.length >= 3
      ? size === 'sm'
        ? 'text-[9.5px]'
        : 'text-[10.5px]'
      : size === 'sm'
        ? 'text-[11px]'
        : 'text-xs';

  const activeSrc =
    candidateIdx < candidates.length ? candidates[candidateIdx] : null;

  if (activeSrc) {
    return (
      <span
        className={`relative inline-flex ${sizeClasses} shrink-0 items-center justify-center overflow-hidden border border-[#e0937a]/25 bg-[#151312] select-none ${className}`}
      >
        <img
          src={activeSrc}
          alt={asset?.shortName ?? asset?.name ?? badge.initials}
          className="h-5 w-5 object-contain"
          loading="lazy"
          onError={() => {
            failedLogoPaths.add(activeSrc);
            setCandidateIdx((prev) => prev + 1);
          }}
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{
        color: badge.color,
        backgroundColor: `${badge.color}16`,
        borderColor: `${badge.color}42`,
      }}
      className={`inline-flex ${sizeClasses} ${textClasses} shrink-0 items-center justify-center border font-bold tracking-tight tabular-nums select-none ${className}`}
    >
      {badge.initials}
    </span>
  );
};
