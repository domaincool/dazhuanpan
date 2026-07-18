'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import LuckyWheel, { type LuckyWheelHandle } from './LuckyWheel';
import { initAudio, playDing, playTick } from '@/lib/audio';
import { MAX_OPTION_LENGTH, MAX_SHARE_OPTIONS, MIN_SPIN_OPTIONS } from '@/lib/presets';
import { encodeWheelState, normalizeOption, sanitizeTitle } from '@/lib/url-codec';
import type { WheelState } from '@/lib/wheel-state';

type WheelAppProps = {
  initialState: WheelState;
};

function getResultText(title: string, option: string): string {
  if (title === '今天吃什么？') {
    return `今天就吃 🍗 ${option}！`;
  }

  if (title === '今晚看什么？') {
    return `今晚就看 🎬 ${option}！`;
  }

  return `就选它：${option}`;
}

function getShareUrl(state: WheelState): string {
  const url = new URL(window.location.href);
  const encoded = encodeWheelState(state);

  if (encoded) {
    url.searchParams.set('d', encoded);
  }

  return url.toString();
}

export default function WheelApp({ initialState }: WheelAppProps) {
  const wheelRef = useRef<LuckyWheelHandle>(null);
  const [title, setTitle] = useState(initialState.title);
  const [options, setOptions] = useState(initialState.options);
  const [input, setInput] = useState('');
  const [result, setResult] = useState('');
  const [spinning, setSpinning] = useState(false);
  const [toast, setToast] = useState('');
  const [lastResult, setLastResult] = useState('');
  const mode = initialState.mode;
  const shareable = options.length <= MAX_SHARE_OPTIONS;
  const canSpin = options.length >= MIN_SPIN_OPTIONS && !spinning;

  const wheelState = useMemo<WheelState>(
    () => ({
      title: sanitizeTitle(title),
      options,
      mode,
    }),
    [mode, options, title],
  );

  const resultText = result ? getResultText(title, result) : '';

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2000);
  }, []);

  useEffect(() => {
    if (!shareable) {
      return;
    }

    const nextUrl = getShareUrl(wheelState);
    window.history.replaceState(null, '', nextUrl);
  }, [shareable, wheelState]);

  const addOption = useCallback(() => {
    const option = normalizeOption(input);

    if (!option) {
      return;
    }

    setOptions((current) => {
      if (current.includes(option)) {
        return current;
      }

      return [...current, option];
    });
    setInput('');
  }, [input]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    addOption();
  };

  const removeOption = (option: string) => {
    if (spinning) {
      return;
    }

    setOptions((current) => current.filter((item) => item !== option));
    if (result === option) {
      setResult('');
    }
  };

  const spin = async (excludeOption?: string) => {
    if (!canSpin) {
      return;
    }

    initAudio();
    setResult('');
    const selected = await wheelRef.current?.spin(excludeOption);

    if (selected) {
      setResult(selected);
      setLastResult(selected);
    }
  };

  const copyShareUrl = async () => {
    if (!shareable || spinning) {
      return;
    }

    try {
      const url = getShareUrl(wheelState);
      await navigator.clipboard.writeText(url);
      showToast('已复制');
    } catch {
      showToast('复制失败，请手动复制地址栏链接');
    }
  };

  return (
    <main className="min-h-dvh bg-cream px-4 py-[calc(1rem+env(safe-area-inset-top))] text-ink dark:bg-[#1a1a1a] dark:text-[#F5F5F5] sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100dvh-2rem)] w-full max-w-md flex-col gap-6 md:max-w-2xl lg:grid lg:max-w-5xl lg:grid-cols-[minmax(0,1.08fr)_minmax(22rem,0.92fr)] lg:items-center lg:gap-10">
        <section className="flex flex-col items-center gap-5 lg:gap-7">
          <div className="w-full text-center lg:hidden">
            <input
              aria-label="转盘标题"
              className="w-full bg-transparent text-center text-4xl font-black tracking-normal outline-none transition focus:text-flame dark:focus:text-[#FF8A5C] md:text-5xl"
              disabled={spinning}
              maxLength={24}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>

          <div
            aria-live="polite"
            className="min-h-[3rem] text-center text-2xl font-extrabold text-flame transition-all duration-300 dark:text-[#FF8A5C] md:text-3xl"
          >
            {resultText ? <span className="inline-block animate-result-pop">{resultText}</span> : null}
          </div>

          <LuckyWheel
            ref={wheelRef}
            disabled={!canSpin}
            options={options}
            onSpinStart={() => setSpinning(true)}
            onSpinEnd={() => {
              setSpinning(false);
              playDing();
            }}
            onTick={playTick}
          />

          <button
            className="min-h-11 w-full rounded-full bg-flame px-6 py-3 text-lg font-bold text-white shadow-lg shadow-[#ff6b35]/25 transition active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#D8CEC2] disabled:text-[#8A8178] disabled:shadow-none dark:disabled:bg-[#3a3a3a] dark:disabled:text-[#8d8d8d] md:max-w-sm"
            disabled={!canSpin}
            type="button"
            onClick={() => void spin()}
          >
            {spinning ? '命运抉择中...' : options.length < MIN_SPIN_OPTIONS ? '至少添加 2 个选项' : '开始旋转'}
          </button>
        </section>

        <section className="flex flex-col gap-5 border-t border-[#E8D9C8] pt-5 dark:border-white/10 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <div className="hidden lg:block">
            <input
              aria-label="转盘标题"
              className="w-full bg-transparent text-5xl font-black tracking-normal outline-none transition focus:text-flame dark:focus:text-[#FF8A5C]"
              disabled={spinning}
              maxLength={24}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>

          <form className="flex gap-2" onSubmit={handleSubmit}>
            <input
              className="min-h-11 min-w-0 flex-1 rounded-full border border-[#E8D9C8] bg-white px-4 text-base outline-none transition placeholder:text-[#9A8F84] focus:border-flame focus:ring-4 focus:ring-[#ff6b35]/15 disabled:opacity-60 dark:border-white/10 dark:bg-white/10 dark:placeholder:text-white/38"
              disabled={spinning}
              enterKeyHint="done"
              inputMode="text"
              maxLength={MAX_OPTION_LENGTH}
              placeholder="添加一个选项"
              value={input}
              onChange={(event) => setInput(event.target.value)}
            />
            <button
              className="min-h-11 rounded-full bg-ink px-5 font-bold text-white transition active:scale-[0.98] disabled:opacity-45 dark:bg-[#F5F5F5] dark:text-[#1a1a1a]"
              disabled={spinning || !normalizeOption(input)}
              type="submit"
            >
              添加
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {options.map((option) => (
              <span
                className="inline-flex min-h-11 items-center rounded-full bg-[#FFF3DE] pl-4 text-sm font-bold text-[#4A3B31] shadow-sm dark:bg-white/10 dark:text-[#F5F5F5]"
                key={option}
              >
                {option}
                <button
                  aria-label={`删除 ${option}`}
                  className="ml-1 flex min-h-11 min-w-11 items-center justify-center rounded-full text-lg text-[#8A5A44] transition hover:bg-[#ff6b35]/10 disabled:opacity-40 dark:text-white/70"
                  disabled={spinning}
                  type="button"
                  onClick={() => removeOption(option)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>

          {result ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                className="min-h-11 rounded-full border border-[#E8D9C8] px-4 font-bold transition active:scale-[0.98] dark:border-white/12"
                disabled={spinning}
                type="button"
                onClick={() => setResult('')}
              >
                认命了
              </button>
              <button
                className="min-h-11 rounded-full border border-flame px-4 font-bold text-flame transition active:scale-[0.98] disabled:opacity-50 dark:border-[#FF8A5C] dark:text-[#FF8A5C]"
                disabled={!canSpin}
                type="button"
                onClick={() => void spin(lastResult)}
              >
                不服，再转一次
              </button>
            </div>
          ) : null}

          <div className="space-y-2">
            <button
              className="min-h-11 w-full rounded-full bg-[#2F2A26] px-5 font-bold text-white transition active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#D8CEC2] disabled:text-[#8A8178] dark:bg-white dark:text-[#1a1a1a] dark:disabled:bg-[#3a3a3a] dark:disabled:text-[#8d8d8d]"
              disabled={!shareable || spinning}
              type="button"
              onClick={() => void copyShareUrl()}
            >
              {shareable ? '复制链接分享' : '选项过多，无法分享'}
            </button>
            <p className="min-h-6 text-center text-sm font-medium text-flame dark:text-[#FF8A5C]" role="status">
              {toast}
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
