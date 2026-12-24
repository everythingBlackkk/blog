import { useEffect, useRef } from 'react';
import { mount } from 'ascii.rest';
import greenStorm, { meta } from './greenStormPiece';

const piece = { default: greenStorm, meta };

export default function GreenStormHero() {
  const canvasRef = useRef(null);
  const triggerRef = useRef({ token: 0, xFrac: 0.5 });

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return undefined;
    return mount(el, piece, { triggerRef });
  }, []);

  const handleClick = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const xFrac = (event.clientX - rect.left) / Math.max(1, rect.width);
    triggerRef.current = { token: triggerRef.current.token + 1, xFrac };
  };

  return (
    <div className="green-storm-hero" onClick={handleClick}>
      <canvas
        ref={canvasRef}
        className="green-storm-canvas"
        role="img"
        aria-label="Animated halftone thunderstorm at sea with forked emerald-white lightning over dark swells"
      />
      <div className="green-storm-fade" aria-hidden="true" />
    </div>
  );
}
