import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { View } from 'react-native';

import { ScratchHint } from './ScratchHint';
import type { ScratchRevealProps } from './ScratchReveal';
import { brushSize, REVEAL_AT, ScratchGrid } from './scratch-grid';

export type { ScratchRevealProps } from './ScratchReveal';

const FADE_MS = 300;
const FROST = 'rgba(28,28,34,0.45)';

/**
 * Web version: the cover is painted on a canvas and the finger's path is erased from
 * it. `touch-action: none` keeps Safari from scrolling or paging while rubbing, and
 * each finger is tracked by its own pointer (PRIV-09, PRIV-10). No haptics on web.
 */
export function ScratchReveal({
  coverUri,
  width,
  height,
  subtitle,
  accessibilityLabel,
  onStart,
  onRevealed,
}: ScratchRevealProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const brush = brushSize(width, height);
  const grid = useMemo(() => new ScratchGrid(width, height, brush / 2), [width, height, brush]);
  const last = useRef(new Map<number, { x: number; y: number }>());
  const [started, setStarted] = useState(false);
  const [fading, setFading] = useState(false);
  const revealing = useRef(false);

  // Paint the frosted cover: the blur image stretched to fill, then a dark frost.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0 || height === 0) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const paintFrost = () => {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = FROST;
      ctx.fillRect(0, 0, width, height);
    };

    ctx.fillStyle = '#26262E';
    ctx.fillRect(0, 0, width, height);
    paintFrost();

    if (!coverUri) return;
    let cancelled = false;
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled || revealing.current || last.current.size > 0 || started) return;
      // Cover the canvas like `object-fit: cover`.
      const scale = Math.max(width / img.width, height / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
      paintFrost();
    };
    img.src = coverUri;
    return () => {
      cancelled = true;
    };
    // Repainting after rubbing has begun would bring the cover back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coverUri, width, height]);

  const reveal = () => {
    if (revealing.current) return;
    revealing.current = true;
    setFading(true);
    setTimeout(onRevealed, FADE_MS);
  };

  const erase = (x0: number, y0: number, x1: number, y1: number) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brush;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1 + 0.01, y1);
    ctx.stroke();
    if (grid.addSegment(x0, y0, x1, y1) >= REVEAL_AT) reveal();
  };

  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (revealing.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    if (!started) {
      setStarted(true);
      onStart();
    }
    const p = point(e);
    last.current.set(e.pointerId, p);
    erase(p.x, p.y, p.x, p.y);
  };

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const prev = last.current.get(e.pointerId);
    if (!prev || revealing.current) return;
    e.preventDefault();
    const p = point(e);
    erase(prev.x, prev.y, p.x, p.y);
    last.current.set(e.pointerId, p);
  };

  const onPointerEnd = (e: PointerEvent<HTMLCanvasElement>) => {
    last.current.delete(e.pointerId);
  };

  return (
    <View
      className="absolute inset-0"
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Rub to reveal"
      accessibilityActions={[{ name: 'activate', label: 'Reveal' }]}
      onAccessibilityAction={() => {
        if (!started) {
          setStarted(true);
          onStart();
        }
        reveal();
      }}
      style={
        {
          opacity: fading ? 0 : 1,
          transitionProperty: 'opacity',
          transitionDuration: `${FADE_MS}ms`,
        } as object
      }
    >
      <canvas
        ref={canvasRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          width,
          height,
          display: 'block',
          touchAction: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          WebkitTouchCallout: 'none',
          cursor: 'grab',
        }}
      />
      {!started ? (
        <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
          <ScratchHint subtitle={subtitle} />
        </View>
      ) : null}
    </View>
  );
}
