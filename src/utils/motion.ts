import type React from 'react';

/**
 * Updates CSS custom properties for smooth 3D perspective tilt and cursor-following
 * radial spotlight with zero React state re-renders.
 */
export function applyCardTiltAndSpotlight(
  e: React.MouseEvent<HTMLElement>,
  maxRotateX = 5,
  maxRotateY = 6
) {
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const x = (e.clientX - rect.left) / rect.width;
  const y = (e.clientY - rect.top) / rect.height;
  el.style.setProperty('--rx', `${((0.5 - y) * maxRotateX).toFixed(2)}deg`);
  el.style.setProperty('--ry', `${((x - 0.5) * maxRotateY).toFixed(2)}deg`);
  el.style.setProperty('--sx', `${(x * 100).toFixed(1)}%`);
  el.style.setProperty('--sy', `${(y * 100).toFixed(1)}%`);
}

export function resetCardTilt(e: React.MouseEvent<HTMLElement>) {
  const el = e.currentTarget;
  el.style.setProperty('--rx', '0deg');
  el.style.setProperty('--ry', '0deg');
}

export function applySpotlight(e: React.MouseEvent<HTMLElement>) {
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const x = ((e.clientX - rect.left) / rect.width) * 100;
  const y = ((e.clientY - rect.top) / rect.height) * 100;
  el.style.setProperty('--sx', `${x.toFixed(1)}%`);
  el.style.setProperty('--sy', `${y.toFixed(1)}%`);
}

export function applyMagnetic(
  e: React.MouseEvent<HTMLElement>,
  strengthX = 9,
  strengthY = 6
) {
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const dx = ((e.clientX - rect.left) / rect.width - 0.5) * strengthX;
  const dy = ((e.clientY - rect.top) / rect.height - 0.5) * strengthY;
  el.style.setProperty('--bx', `${dx.toFixed(2)}px`);
  el.style.setProperty('--by', `${dy.toFixed(2)}px`);
}

export function resetMagnetic(e: React.MouseEvent<HTMLElement>) {
  const el = e.currentTarget;
  el.style.setProperty('--bx', '0px');
  el.style.setProperty('--by', '0px');
}
