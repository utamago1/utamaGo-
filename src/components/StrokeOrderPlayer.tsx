import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Hash,
  Loader2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { vibrateTap } from '../utils/haptics';
import {
  getCachedStrokeData,
  loadCharacterStrokeData,
  type CharacterStrokeData,
} from '../utils/strokeOrder';

interface StrokeOrderPlayerProps {
  /** Single Kanji or Kana character to animate */
  character: string;
  /** Optional fallback stroke count from metadata while SVG loads */
  expectedStrokes?: number;
  /** Automatically play the kakijun animation whenever character or playNonce changes */
  autoPlay?: boolean;
  /** Increment to force replaying the animation even if character stayed the same */
  playNonce?: number;
}

type PlaybackSpeed = 'normal' | 'slow';

const SPEED_CONFIG: Record<
  PlaybackSpeed,
  { strokeMs: number; pauseMs: number; label: string }
> = {
  normal: { strokeMs: 560, pauseMs: 170, label: '1x Normal' },
  slow: { strokeMs: 920, pauseMs: 260, label: '0.6x Lambat' },
};

export function StrokeOrderPlayer({
  character,
  expectedStrokes,
  autoPlay = true,
  playNonce = 0,
}: StrokeOrderPlayerProps) {
  const char = character.trim().slice(0, 1);

  const [strokeData, setStrokeData] = useState<CharacterStrokeData | null>(
    () => getCachedStrokeData(char) ?? null,
  );
  const [loading, setLoading] = useState<boolean>(
    () => Boolean(char) && getCachedStrokeData(char) === undefined,
  );
  const [loadFailed, setLoadFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>('normal');
  const [showNumbers, setShowNumbers] = useState(true);

  /**
   * `activeStrokeIdx`: 0-based index of stroke currently animating (when playing)
   * or currently highlighted (when stepping manually).
   * `completedCount`: number of strokes fully drawn (0..total).
   * `strokeProgress`: 0..1 progress of `activeStrokeIdx`.
   */
  const [completedCount, setCompletedCount] = useState(0);
  const [activeStrokeIdx, setActiveStrokeIdx] = useState<number>(-1);
  const [strokeProgress, setStrokeProgress] = useState(0);
  const [brushTip, setBrushTip] = useState<{ x: number; y: number } | null>(
    null,
  );

  const animRafRef = useRef<number | null>(null);
  const activePathRef = useRef<SVGPathElement | null>(null);
  const speedRef = useRef<PlaybackSpeed>(speed);
  speedRef.current = speed;

  const stopAnimationFrame = useCallback(() => {
    if (animRafRef.current !== null) {
      window.cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
  }, []);

  const startPlayback = useCallback(
    (data: CharacterStrokeData, fromStrokeIdx = 0) => {
      stopAnimationFrame();
      const total = data.strokes.length;
      if (total === 0) return;

      const startIdx = Math.max(0, Math.min(fromStrokeIdx, total - 1));
      const { strokeMs, pauseMs } = SPEED_CONFIG[speedRef.current];
      const stepTotalMs = strokeMs + pauseMs;
      const startedAt = performance.now();

      setIsPlaying(true);
      setCompletedCount(startIdx);
      setActiveStrokeIdx(startIdx);
      setStrokeProgress(0);

      const tick = (now: number) => {
        const elapsed = now - startedAt;
        const stepOffset = Math.floor(elapsed / stepTotalMs);
        const currentIdx = startIdx + stepOffset;

        if (currentIdx >= total) {
          animRafRef.current = null;
          setIsPlaying(false);
          setCompletedCount(total);
          setActiveStrokeIdx(-1);
          setStrokeProgress(0);
          setBrushTip(null);
          return;
        }

        const withinStep = elapsed - stepOffset * stepTotalMs;
        const rawProgress = Math.min(1, withinStep / strokeMs);
        // Smooth brush easing (starts brisk, settles naturally at stroke end)
        const eased = 1 - Math.pow(1 - rawProgress, 2.15);

        setCompletedCount(currentIdx);
        setActiveStrokeIdx(currentIdx);
        setStrokeProgress(eased);

        animRafRef.current = window.requestAnimationFrame(tick);
      };

      animRafRef.current = window.requestAnimationFrame(tick);
    },
    [stopAnimationFrame],
  );

  // Load KanjiVG stroke data whenever character changes
  useEffect(() => {
    stopAnimationFrame();
    setIsPlaying(false);
    setActiveStrokeIdx(-1);
    setStrokeProgress(0);
    setBrushTip(null);

    if (!char) {
      setStrokeData(null);
      setLoading(false);
      setLoadFailed(false);
      return;
    }

    const cached = getCachedStrokeData(char);
    if (cached) {
      setStrokeData(cached);
      setLoading(false);
      setLoadFailed(false);
      setCompletedCount(cached.strokes.length);
      return;
    }

    let cancelled = false;
    setStrokeData(null);
    setLoading(true);
    setLoadFailed(false);
    setCompletedCount(0);

    void loadCharacterStrokeData(char).then((data) => {
      if (cancelled) return;
      setLoading(false);
      if (data && data.strokes.length > 0) {
        setStrokeData(data);
        setLoadFailed(false);
        setCompletedCount(data.strokes.length);
      } else {
        setStrokeData(null);
        setLoadFailed(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [char, retryCount, stopAnimationFrame]);

  // Auto-play kakijun animation when strokeData loads or playNonce increments
  useEffect(() => {
    if (!autoPlay || !strokeData || strokeData.strokes.length === 0) return;
    startPlayback(strokeData, 0);
    return () => {
      stopAnimationFrame();
    };
  }, [autoPlay, strokeData, playNonce, startPlayback, stopAnimationFrame]);

  // Keep live crimson brush-tip marker synced with active SVG path
  useEffect(() => {
    if (!isPlaying || activeStrokeIdx < 0) {
      setBrushTip(null);
      return;
    }
    const pathEl = activePathRef.current;
    if (!pathEl) return;
    try {
      const totalLen = pathEl.getTotalLength();
      const pt = pathEl.getPointAtLength(totalLen * strokeProgress);
      setBrushTip({ x: pt.x, y: pt.y });
    } catch {
      setBrushTip(null);
    }
  }, [isPlaying, activeStrokeIdx, strokeProgress]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopAnimationFrame();
    };
  }, [stopAnimationFrame]);

  const totalStrokes = strokeData?.strokeCount ?? expectedStrokes ?? 0;

  const handleTogglePlay = () => {
    if (!strokeData) return;
    vibrateTap();
    if (isPlaying) {
      stopAnimationFrame();
      setIsPlaying(false);
      // Keep current stroke completed so paused frame looks clean
      const pausedCount =
        activeStrokeIdx >= 0
          ? Math.min(strokeData.strokes.length, activeStrokeIdx + 1)
          : completedCount;
      setCompletedCount(pausedCount);
      setActiveStrokeIdx(pausedCount > 0 ? pausedCount - 1 : -1);
      setStrokeProgress(1);
      setBrushTip(null);
      return;
    }
    const resumeFrom =
      completedCount > 0 && completedCount < strokeData.strokes.length
        ? completedCount
        : 0;
    startPlayback(strokeData, resumeFrom);
  };

  const handleReplay = () => {
    if (!strokeData) return;
    vibrateTap();
    startPlayback(strokeData, 0);
  };

  const handleStep = (delta: -1 | 1) => {
    if (!strokeData || strokeData.strokes.length === 0) return;
    vibrateTap();
    stopAnimationFrame();
    setIsPlaying(false);
    setBrushTip(null);

    const total = strokeData.strokes.length;
    const baseCount =
      activeStrokeIdx >= 0 && isPlaying ? activeStrokeIdx + 1 : completedCount;
    const nextCount = Math.max(1, Math.min(total, baseCount + delta));
    setCompletedCount(nextCount);
    setActiveStrokeIdx(nextCount - 1);
    setStrokeProgress(1);
  };

  const handleCycleSpeed = () => {
    vibrateTap();
    const nextSpeed: PlaybackSpeed = speed === 'normal' ? 'slow' : 'normal';
    setSpeed(nextSpeed);
    speedRef.current = nextSpeed;
    if (strokeData && isPlaying) {
      const fromIdx = activeStrokeIdx >= 0 ? activeStrokeIdx : 0;
      startPlayback(strokeData, fromIdx);
    }
  };

  const currentStepDisplay = isPlaying
    ? Math.min(totalStrokes, activeStrokeIdx + 1)
    : completedCount;

  const activeStroke =
    strokeData && activeStrokeIdx >= 0
      ? strokeData.strokes[activeStrokeIdx] ?? null
      : null;

  return (
    <div className="flex w-full flex-col items-center">
      {/* Interactive Kanji Kakijun Stage */}
      <button
        type="button"
        onClick={() => {
          if (strokeData) {
            handleReplay();
          } else if (loadFailed) {
            vibrateTap();
            setRetryCount((n) => n + 1);
          }
        }}
        aria-label={
          strokeData
            ? `Putar ulang animasi urutan goresan kanji ${char}`
            : `Kanji ${char}`
        }
        className="group relative flex h-[176px] w-[176px] items-center justify-center overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low text-on-surface shadow-2xs transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:h-[188px] sm:w-[188px]"
      >
        {/* Subtle Japanese practice paper crosshairs (genkouyoushi guide) */}
        <svg
          viewBox="0 0 109 109"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <g
            stroke="currentColor"
            strokeOpacity="0.1"
            strokeWidth="0.7"
            strokeDasharray="2.5 2.5"
          >
            <line x1="54.5" y1="4" x2="54.5" y2="105" />
            <line x1="4" y1="54.5" x2="105" y2="54.5" />
          </g>
        </svg>

        {strokeData ? (
          <svg
            viewBox="0 0 109 109"
            role="img"
            aria-label={`Animasi urutan goresan ${char}, ${strokeData.strokeCount} goresan`}
            className="relative z-10 h-[156px] w-[156px] sm:h-[168px] sm:w-[168px]"
          >
            {/* 1. Ghost outline of all strokes so shape stays clear */}
            <g
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.14"
              strokeWidth="4.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {strokeData.strokes.map((st) => (
                <path key={`ghost-${st.number}`} d={st.d} />
              ))}
            </g>

            {/* 2. Completed strokes drawn in crisp ink */}
            <g
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.92"
              strokeWidth="4.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {strokeData.strokes.map((st, idx) => {
                // Skip currently highlighted/animating stroke so it renders in red layer above
                if (idx === activeStrokeIdx && (isPlaying || completedCount < strokeData.strokes.length)) {
                  return null;
                }
                if (idx >= completedCount) return null;
                return <path key={`done-${st.number}`} d={st.d} />;
              })}
            </g>

            {/* 3. Active animating (or manually stepped) stroke in primary crimson */}
            {activeStroke &&
              (isPlaying || completedCount < strokeData.strokes.length) && (
                <g
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path
                    ref={activePathRef}
                    d={activeStroke.d}
                    pathLength={1}
                    stroke="#dc2626"
                    strokeWidth="5.4"
                    strokeDasharray="1"
                    strokeDashoffset={
                      isPlaying ? Math.max(0, 1 - strokeProgress) : 0
                    }
                  />
                  {isPlaying && brushTip && (
                    <circle
                      cx={brushTip.x}
                      cy={brushTip.y}
                      r="3.4"
                      fill="#dc2626"
                      stroke="#ffffff"
                      strokeWidth="1.2"
                    />
                  )}
                </g>
              )}

            {/* 4. Stroke-order numbers (kakijun badges) */}
            {showNumbers && (
              <g>
                {strokeData.strokes.map((st, idx) => {
                  const isActive = idx === activeStrokeIdx;
                  const isVisible = isPlaying
                    ? idx <= activeStrokeIdx
                    : idx < completedCount || completedCount === strokeData.strokes.length;
                  if (!isVisible) return null;

                  return (
                    <g
                      key={`num-${st.number}`}
                      transform={`translate(${st.labelX}, ${st.labelY})`}
                    >
                      <circle
                        r={isActive ? 4.4 : 3.6}
                        fill={isActive ? '#dc2626' : '#ffffff'}
                        fillOpacity={isActive ? 1 : 0.92}
                        stroke={isActive ? '#ffffff' : '#71717a'}
                        strokeWidth={isActive ? 0.9 : 0.6}
                      />
                      <text
                        y="0.3"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={isActive ? '#ffffff' : '#27272a'}
                        fontSize={isActive ? '4.8' : '4.3'}
                        fontWeight="700"
                        fontFamily="ui-monospace, SFMono-Regular, monospace"
                      >
                        {st.number}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}
          </svg>
        ) : (
          <div
            lang="ja"
            className="relative z-10 font-kanji text-[104px] leading-none font-normal text-on-surface select-text"
          >
            {char}
          </div>
        )}
      </button>

      {/* Status caption or Controls */}
      {loading ? (
        <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-on-surface-variant">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
          <span>Memuat animasi urutan goresan (kakijun)...</span>
        </p>
      ) : loadFailed ? (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-on-surface-variant">
          <span>Urutan goresan butuh koneksi internet saat pertama dibuka.</span>
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              setRetryCount((n) => n + 1);
            }}
            className="font-semibold text-primary hover:underline"
          >
            Coba Muat
          </button>
        </div>
      ) : strokeData ? (
        <div className="mt-3 flex w-full max-w-xs flex-col items-center gap-2">
          {/* Primary compact playback bar */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="m3-tactile inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary-container px-3.5 py-1.5 text-xs font-bold text-on-primary-container transition-colors hover:opacity-90"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Jeda</span>
                </>
              ) : completedCount > 0 && completedCount < strokeData.strokeCount ? (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Lanjut</span>
                </>
              ) : (
                <>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Putar Ulang</span>
                </>
              )}
            </button>

            <div
              role="group"
              aria-label="Langkah urutan goresan"
              className="inline-flex items-center overflow-hidden rounded-xl border border-outline-variant bg-surface-container-low"
            >
              <button
                type="button"
                onClick={() => handleStep(-1)}
                disabled={completedCount <= 1 && !isPlaying}
                aria-label="Goresan sebelumnya"
                className="inline-flex h-10 w-10 items-center justify-center text-on-surface transition-colors hover:bg-surface-container disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-[42px] border-x border-outline-variant px-1.5 text-center font-mono text-[11px] font-bold tabular-nums text-on-surface-variant">
                {currentStepDisplay}/{strokeData.strokeCount}
              </span>
              <button
                type="button"
                onClick={() => handleStep(1)}
                disabled={completedCount >= strokeData.strokeCount && !isPlaying}
                aria-label="Goresan berikutnya"
                className="inline-flex h-10 w-10 items-center justify-center text-on-surface transition-colors hover:bg-surface-container disabled:opacity-35"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Secondary subtle toggles: Speed & Stroke Numbers */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={handleCycleSpeed}
              aria-label="Ubah kecepatan animasi goresan"
              className={`m3-tactile inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                speed === 'slow'
                  ? 'border-primary/40 bg-primary-container/70 text-primary'
                  : 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span>Kecepatan: {SPEED_CONFIG[speed].label}</span>
            </button>

            <button
              type="button"
              aria-pressed={showNumbers}
              onClick={() => {
                vibrateTap();
                setShowNumbers((prev) => !prev);
              }}
              className={`m3-tactile inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                showNumbers
                  ? 'border-outline bg-surface-container-low text-on-surface'
                  : 'border-outline-variant bg-surface text-on-surface-variant'
              }`}
            >
              <Hash className="h-3 w-3" aria-hidden="true" />
              <span>Nomor: {showNumbers ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
