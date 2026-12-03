import type { Product } from '../types';

const PALETTE: Record<Product['category'], string> = {
  비타민: '#f0a020',
  미네랄: '#6d8cff',
  오메가: '#2aa89a',
  눈: '#5aaa4a',
  장: '#e08a3c',
  간: '#7aa33a',
  홍삼: '#e05a6a',
  종합: '#3182f6',
};

export function artOf(product: Product) {
  return PALETTE[product.category];
}

export function ProductArt({ product, variant = 'row' }: { product: Product; variant?: 'mini' | 'row' | 'hero' }) {
  const color = artOf(product);
  return (
    <span className={`art art-${variant}`} style={{ background: color }} aria-hidden="true">
      <ArtGlyph category={product.category} />
    </span>
  );
}

function ArtGlyph({ category }: { category: Product['category'] }) {
  if (category === '오메가') {
    return (
      <svg viewBox="0 0 64 64">
        <path d="M10 36c8-14 18-18 28-10 6 5 12 4 16-2-8 16-20 22-34 18-4-1-8-3-10-6z" />
        <circle cx="40" cy="28" r="2" fill="#fff" />
      </svg>
    );
  }
  if (category === '미네랄') {
    return (
      <svg viewBox="0 0 64 64">
        <path d="M32 12 48 22v14L32 52 16 36V22L32 12z" />
      </svg>
    );
  }
  if (category === '눈') {
    return (
      <svg viewBox="0 0 64 64">
        <path d="M8 32s10-14 24-14 24 14 24 14-10 14-24 14S8 32 8 32z" />
        <circle cx="32" cy="32" r="6" fill="#fff" />
      </svg>
    );
  }
  if (category === '홍삼' || category === '간') {
    return (
      <svg viewBox="0 0 64 64">
        <path d="M32 10c8 8 10 16 8 28-6 2-12 2-16 0 0-12 2-20 8-28z" />
        <path d="M32 38c0 8-8 12-14 14M32 40c2 8 10 12 16 12" />
      </svg>
    );
  }
  if (category === '장') {
    return (
      <svg viewBox="0 0 64 64">
        <circle cx="22" cy="28" r="7" />
        <circle cx="40" cy="26" r="6" />
        <circle cx="33" cy="40" r="7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64">
      <rect x="14" y="24" width="36" height="16" rx="8" transform="rotate(-28 32 32)" />
      <path d="M26 22 40 42" />
    </svg>
  );
}
