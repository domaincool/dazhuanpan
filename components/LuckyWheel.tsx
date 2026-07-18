'use client';

import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';

export type LuckyWheelHandle = {
  spin: (excludeOption?: string) => Promise<string>;
};

type LuckyWheelProps = {
  options: string[];
  disabled?: boolean;
  onSpinStart?: () => void;
  onSpinEnd?: (result: string) => void;
  onTick?: () => void;
};

const CENTER = 100;
const RADIUS = 96;
const LIGHT_COLORS = ['#FFF9C4', '#FFCCBC', '#C8E6C9', '#BBDEFB', '#E1BEE7'];
const DARK_COLORS = ['#5A3A2E', '#4A314D', '#2F4A3A', '#2E405A', '#4D3F2F'];

function normalizeDegrees(value: number): number {
  return ((value % 360) + 360) % 360;
}

function polarToCartesian(angle: number, radius = RADIUS) {
  const radians = (angle * Math.PI) / 180;

  return {
    x: Number((CENTER + radius * Math.cos(radians)).toFixed(6)),
    y: Number((CENTER + radius * Math.sin(radians)).toFixed(6)),
  };
}

function describeSector(startAngle: number, endAngle: number): string {
  const start = polarToCartesian(startAngle);
  const end = polarToCartesian(endAngle);
  const largeArcFlag = endAngle - startAngle > 180 ? 1 : 0;

  return [
    `M ${CENTER} ${CENTER}`,
    `L ${start.x} ${start.y}`,
    `A ${RADIUS} ${RADIUS} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`,
    'Z',
  ].join(' ');
}

function cubicBezierY(t: number): number {
  const y1 = 0.1;
  const y2 = 1;
  const inverse = 1 - t;

  return 3 * inverse * inverse * t * y1 + 3 * inverse * t * t * y2 + t * t * t;
}

function getOptionFontSize(option: string, count: number): number {
  const base = count > 10 ? 7 : count > 7 ? 8 : 9;

  return Math.max(5.6, Math.min(base, 72 / Math.max(option.length, 4)));
}

const LuckyWheel = forwardRef<LuckyWheelHandle, LuckyWheelProps>(function LuckyWheel(
  { options, disabled = false, onSpinStart, onSpinEnd, onTick },
  ref,
) {
  const [rotation, setRotation] = useState(0);
  const rotationRef = useRef(0);
  const spinningRef = useRef(false);
  const frameRef = useRef<number | null>(null);
  const optionsRef = useRef(options);

  optionsRef.current = options;

  const sliceAngle = options.length > 0 ? 360 / options.length : 360;

  const segments = useMemo(
    () =>
      options.map((option, index) => {
        const startAngle = index * sliceAngle - 90;
        const endAngle = startAngle + sliceAngle;
        const midAngle = startAngle + sliceAngle / 2;
        const labelPoint = polarToCartesian(midAngle, 62);

        return {
          option,
          index,
          path: describeSector(startAngle, endAngle),
          labelPoint,
          labelRotation: midAngle,
          fontSize: getOptionFontSize(option, options.length),
        };
      }),
    [options, sliceAngle],
  );

  const stopFrame = useCallback(() => {
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  const spin = useCallback(
    (excludeOption?: string) => {
      const currentOptions = optionsRef.current;

      if (disabled || spinningRef.current || currentOptions.length < 2) {
        return Promise.resolve('');
      }

      const indexedOptions = currentOptions.map((option, index) => ({ option, index }));
      const filteredPool = indexedOptions.filter(({ option }) => option !== excludeOption);
      const pool = filteredPool.length > 0 ? filteredPool : indexedOptions;
      const target = pool[Math.floor(Math.random() * pool.length)];
      const current = rotationRef.current;
      const currentSlice = 360 / currentOptions.length;
      const targetBaseRotation = -(target.index + 0.5) * currentSlice;
      const distanceToTarget = normalizeDegrees(targetBaseRotation - current);
      const finalRotation = current + 360 * (5 + Math.floor(Math.random() * 3)) + distanceToTarget;
      const overshootRotation = finalRotation + 3.5;
      const startTime = performance.now();
      const duration = 4200;
      let lastBoundary = Math.floor(normalizeDegrees(-current) / currentSlice);

      spinningRef.current = true;
      onSpinStart?.();
      stopFrame();

      return new Promise<string>((resolve) => {
        const animate = (now: number) => {
          const elapsed = now - startTime;
          const progress = Math.min(1, elapsed / duration);
          const eased = cubicBezierY(progress);
          const nextRotation = current + (overshootRotation - current) * eased;
          const nextBoundary = Math.floor(normalizeDegrees(-nextRotation) / currentSlice);

          if (nextBoundary !== lastBoundary) {
            lastBoundary = nextBoundary;
            onTick?.();
          }

          rotationRef.current = nextRotation;
          setRotation(nextRotation);

          if (progress < 1) {
            frameRef.current = window.requestAnimationFrame(animate);
            return;
          }

          const settleStart = performance.now();
          const settleDuration = 260;

          const settle = (settleNow: number) => {
            const settleProgress = Math.min(1, (settleNow - settleStart) / settleDuration);
            const easedSettle = 1 - Math.pow(1 - settleProgress, 3);
            const settledRotation = overshootRotation + (finalRotation - overshootRotation) * easedSettle;

            rotationRef.current = settledRotation;
            setRotation(settledRotation);

            if (settleProgress < 1) {
              frameRef.current = window.requestAnimationFrame(settle);
              return;
            }

            rotationRef.current = finalRotation;
            setRotation(finalRotation);
            spinningRef.current = false;
            frameRef.current = null;
            onSpinEnd?.(target.option);
            resolve(target.option);
          };

          frameRef.current = window.requestAnimationFrame(settle);
        };

        frameRef.current = window.requestAnimationFrame(animate);
      });
    },
    [disabled, onSpinEnd, onSpinStart, onTick, stopFrame],
  );

  useImperativeHandle(ref, () => ({ spin }), [spin]);

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[21rem] md:max-w-[30rem] lg:max-w-[34rem]">
      <svg
        aria-label="随机选择大转盘"
        className="h-full w-full overflow-visible drop-shadow-[0_18px_34px_rgba(47,42,38,0.16)] dark:drop-shadow-[0_20px_44px_rgba(0,0,0,0.45)]"
        viewBox="0 0 200 200"
        role="img"
      >
        <defs>
          <filter id="labelShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1" stdDeviation="0.8" floodColor="#FFFFFF" floodOpacity="0.58" />
          </filter>
          <radialGradient id="wheelShade" cx="50%" cy="48%" r="55%">
            <stop offset="72%" stopColor="transparent" />
            <stop offset="100%" stopColor="rgba(47, 42, 38, 0.18)" />
          </radialGradient>
        </defs>

        <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="#FFFBF0" className="dark:fill-[#262626]" />
        <g
          style={{
            transform: `rotate(${rotation}deg)`,
            transformOrigin: `${CENTER}px ${CENTER}px`,
          }}
        >
          {segments.map((segment) => (
            <g key={`${segment.option}-${segment.index}`}>
              <path
                d={segment.path}
                fill={LIGHT_COLORS[segment.index % LIGHT_COLORS.length]}
                className="dark:hidden"
              />
              <path
                d={segment.path}
                fill={DARK_COLORS[segment.index % DARK_COLORS.length]}
                className="hidden dark:block"
              />
              <text
                x={segment.labelPoint.x}
                y={segment.labelPoint.y}
                fill="#424242"
                className="select-none dark:fill-[#F5F5F5]"
                dominantBaseline="middle"
                filter="url(#labelShadow)"
                fontSize={segment.fontSize}
                fontWeight="700"
                textAnchor="middle"
                transform={`rotate(${segment.labelRotation} ${segment.labelPoint.x} ${segment.labelPoint.y})`}
              >
                {segment.option}
              </text>
            </g>
          ))}
        </g>
        <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="url(#wheelShade)" pointerEvents="none" />
        <circle cx={CENTER} cy={CENTER} r="14" fill="#FF6B35" />
        <circle cx={CENTER} cy={CENTER} r="5" fill="#FFFBF0" className="dark:fill-[#1a1a1a]" />
        <path d="M 100 1 L 89 25 L 111 25 Z" fill="#E53935" stroke="#FFFBF0" strokeWidth="3" />
      </svg>
    </div>
  );
});

export default LuckyWheel;
