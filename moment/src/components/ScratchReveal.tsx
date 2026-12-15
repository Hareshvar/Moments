import * as Haptics from 'expo-haptics';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, G, Image as SvgImage, Mask, Path, Rect } from 'react-native-svg';

import { ScratchHint } from './ScratchHint';
import { brushSize, REVEAL_AT, ScratchGrid } from './scratch-grid';

export type ScratchRevealProps = {
  /** The `blur` image: the cover is this photo, frosted. */
  coverUri: string | undefined;
  width: number;
  height: number;
  /** "private moment · 2m ago". */
  subtitle: string;
  /** Read by VoiceOver, e.g. "Private moment from Riya". */
  accessibilityLabel: string;
  /** First touch: the clear photo can start loading underneath (Implementation 4.3, PRIV-01). */
  onStart: () => void;
  /** About half cleared: the cover has faded away and the photo counts as seen. */
  onRevealed: () => void;
};

const FADE_MS = 300;
const HAPTIC_EVERY_MS = 120;
const FROST = 'rgba(28,28,34,0.45)';

type Stroke = { pathIndex: number; x: number; y: number };

/**
 * Device version: the finger's path is drawn into an SVG mask that cuts through the
 * frosted cover. The cover keeps every touch for itself, so rubbing never turns the
 * page or starts the back gesture (PRIV-10). Partly cleared stays partly cleared while
 * the screen is open, and starts over next time (PRIV-08).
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
  const maskId = `scratch-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const brush = brushSize(width, height);
  const grid = useMemo(() => new ScratchGrid(width, height, brush / 2), [width, height, brush]);

  const paths = useRef<string[]>([]);
  const strokes = useRef(new Map<string, Stroke>());
  /** What's drawn: a copy of `paths`, taken once per frame. */
  const [drawn, setDrawn] = useState<string[]>([]);
  const frameRequested = useRef(false);
  const lastHaptic = useRef(0);
  const [started, setStarted] = useState(false);
  const revealing = useRef(false);
  const opacity = useSharedValue(1);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  const redraw = () => {
    if (frameRequested.current) return;
    frameRequested.current = true;
    requestAnimationFrame(() => {
      frameRequested.current = false;
      setDrawn(paths.current.slice());
    });
  };

  const reveal = () => {
    if (revealing.current) return;
    revealing.current = true;
    // Reduce Motion or not, this is a plain fade (PRIV-12).
    opacity.set(withTiming(0, { duration: FADE_MS }));
    setTimeout(onRevealed, FADE_MS);
  };

  useEffect(() => {
    if (!started) return;
    onStart();
    // Only when rubbing first begins.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  const track = (e: GestureResponderEvent) => {
    if (revealing.current) return;
    if (!started) setStarted(true);
    const touches = e.nativeEvent.touches.length > 0 ? e.nativeEvent.touches : [e.nativeEvent];

    // Every finger draws its own stroke (PRIV-09).
    for (const t of touches) {
      const id = String(t.identifier ?? 0);
      const x = t.locationX;
      const y = t.locationY;
      const stroke = strokes.current.get(id);
      if (!stroke) {
        paths.current.push(
          `M${x.toFixed(1)} ${y.toFixed(1)} L${(x + 0.1).toFixed(1)} ${y.toFixed(1)}`,
        );
        strokes.current.set(id, { pathIndex: paths.current.length - 1, x, y });
        grid.addSegment(x, y, x, y);
      } else {
        paths.current[stroke.pathIndex] += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
        grid.addSegment(stroke.x, stroke.y, x, y);
        stroke.x = x;
        stroke.y = y;
      }
    }

    const now = Date.now();
    if (now - lastHaptic.current >= HAPTIC_EVERY_MS) {
      lastHaptic.current = now;
      void Haptics.selectionAsync();
    }

    redraw();
    if (grid.progress >= REVEAL_AT) reveal();
  };

  const endStrokes = () => strokes.current.clear();

  return (
    <View
      className="absolute inset-0"
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Rub to reveal"
      // VoiceOver can't rub, so it gets a reveal action (PRIV-11).
      accessibilityActions={[{ name: 'activate', label: 'Reveal' }]}
      onAccessibilityAction={() => {
        setStarted(true);
        reveal();
      }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onStartShouldSetResponderCapture={() => true}
      onMoveShouldSetResponderCapture={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={track}
      onResponderMove={track}
      onResponderRelease={endStrokes}
      onResponderTerminate={endStrokes}
    >
      <Animated.View className="absolute inset-0" style={fade} pointerEvents="none">
        <Svg width={width} height={height}>
          <Defs>
            <Mask id={maskId} x={0} y={0} width={width} height={height} maskUnits="userSpaceOnUse">
              <Rect x={0} y={0} width={width} height={height} fill="white" />
              {drawn.map((d, i) => (
                <Path
                  key={i}
                  d={d}
                  stroke="black"
                  strokeWidth={brush}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              ))}
            </Mask>
          </Defs>
          <G mask={`url(#${maskId})`}>
            <Rect x={0} y={0} width={width} height={height} fill="#26262E" />
            {coverUri ? (
              <SvgImage
                href={{ uri: coverUri }}
                x={0}
                y={0}
                width={width}
                height={height}
                preserveAspectRatio="xMidYMid slice"
              />
            ) : null}
            <Rect x={0} y={0} width={width} height={height} fill={FROST} />
          </G>
        </Svg>
        {!started ? (
          <View className="absolute inset-0 items-center justify-center">
            <ScratchHint subtitle={subtitle} />
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}
