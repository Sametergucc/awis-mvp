import type { CSSProperties, ReactNode } from 'react';

/**
 * Shared SVG refraction filter definitions for Apple iOS 26-style Liquid Glass.
 * Rendered once inside the app shell; Chromium uses backdrop-filter: url(#awis-liquid-refract)
 * while Safari/Firefox gracefully fall back to frosted backdrop blur + multi-rim specular shadows.
 */
export function LiquidGlassDefs() {
  return (
    <svg className="liquid-svg-defs" aria-hidden="true" focusable="false">
      <defs>
        <filter id="awis-liquid-refract" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.014"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feGaussianBlur in="noise" stdDeviation="1.8" result="softNoise" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="softNoise"
            scale="14"
            xChannelSelector="R"
            yChannelSelector="G"
            result="refracted"
          />
        </filter>
      </defs>
    </svg>
  );
}

export function LiquidGlass({
  children,
  className = '',
  as = 'div',
  elevated = false,
  style,
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article' | 'aside' | 'nav';
  elevated?: boolean;
  style?: CSSProperties;
}) {
  const Tag = as;
  return (
    <Tag
      className={`lg-surface${elevated ? ' lg-elevated' : ''}${className ? ` ${className}` : ''}`}
      style={style}
    >
      {children}
    </Tag>
  );
}
