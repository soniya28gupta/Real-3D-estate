import React from 'react';

interface AmbientPrism3DProps {
  size?: number;
  tone?: 'light' | 'dark';
  className?: string;
}

/**
 * Lightweight zero-WebGL CSS preserve-3d rotating architectural wireframe prism.
 * Adds genuine 3D geometric depth across editorial sections without consuming
 * additional WebGL contexts.
 */
export const AmbientPrism3D: React.FC<AmbientPrism3DProps> = ({
  size = 140,
  tone = 'light',
  className = '',
}) => {
  const half = size / 2;
  const inner = Math.round(size * 0.56);
  const innerHalf = inner / 2;
  const borderClass =
    tone === 'dark' ? 'border-[#D4B47C]/30' : 'border-[#8C6526]/28';
  const innerBorderClass =
    tone === 'dark' ? 'border-[#F2E4CA]/25 bg-[#D4B47C]/6' : 'border-[#8C6526]/32 bg-[#8C6526]/5';

  const faces = [
    `translateZ(${half}px)`,
    `rotateY(180deg) translateZ(${half}px)`,
    `rotateY(90deg) translateZ(${half}px)`,
    `rotateY(-90deg) translateZ(${half}px)`,
    `rotateX(90deg) translateZ(${half}px)`,
    `rotateX(-90deg) translateZ(${half}px)`,
  ];

  const innerFaces = [
    `translateZ(${innerHalf}px)`,
    `rotateY(180deg) translateZ(${innerHalf}px)`,
    `rotateY(90deg) translateZ(${innerHalf}px)`,
    `rotateY(-90deg) translateZ(${innerHalf}px)`,
    `rotateX(90deg) translateZ(${innerHalf}px)`,
    `rotateX(-90deg) translateZ(${innerHalf}px)`,
  ];

  return (
    <div
      aria-hidden="true"
      className={`ev-prism-stage pointer-events-none select-none ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
    >
      <div className="ev-prism-outer">
        {faces.map((transform, i) => (
          <span
            key={`o-${i}`}
            className={`ev-prism-face border ${borderClass}`}
            style={{ width: `${size}px`, height: `${size}px`, transform }}
          />
        ))}
      </div>

      <div
        className="ev-prism-inner"
        style={{
          width: `${inner}px`,
          height: `${inner}px`,
          marginLeft: `${-innerHalf}px`,
          marginTop: `${-innerHalf}px`,
        }}
      >
        {innerFaces.map((transform, i) => (
          <span
            key={`i-${i}`}
            className={`ev-prism-face border ${innerBorderClass}`}
            style={{ width: `${inner}px`, height: `${inner}px`, transform }}
          />
        ))}
      </div>
    </div>
  );
};
