'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import LuckyWheel, { type LuckyWheelHandle } from './LuckyWheel';
import QuickScenarioLinks from './QuickScenarioLinks';
import { trackWheelEvent } from '@/lib/analytics';
import { initAudio, playDing, playTick } from '@/lib/audio';
import {
  MAX_OPTION_LENGTH,
  MAX_SHARE_OPTIONS,
  MAX_WHEEL_OPTIONS,
  MIN_SPIN_OPTIONS,
} from '@/lib/presets';
import { isScenarioBaseline } from '@/lib/share-state';
import { getTerminalOption, removeSelectedOption } from '@/lib/wheel-session';
import { normalizeOption, sanitizeOptions, sanitizeTitle } from '@/lib/url-codec';
import type { WheelState } from '@/lib/wheel-state';

type WheelAppProps = {
  initialState: WheelState;
  scenarioSlug?: string;
  isShared?: boolean;
  showQuickScenarios?: boolean;
};

function getResultText(title: string, option: string): string {
  if (title === '今天吃什么？') {
    return `今天就吃 🍗 ${option}！`;
  }

  return `就选它：${option}`;
}

export default function WheelApp({
  initialState,
  scenarioSlug = 'custom',
  isShared = false,
  showQuickScenarios = false,
}: WheelAppProps) {
  const wheelRef = useRef<LuckyWheelHandle>(null);
  const toolRef = useRef<HTMLElement>(null);
  const baselineRef = useRef(initialState);
  const sharedSpinTrackedRef = useRef(false);
  const [title, setTitle] = useState(initialState.title);
  const [options, setOptions] = useState(initialState.options);
  const [mode, setMode] = useState(initialState.mode);
  const [input, setInput] = useState('');
  const [batchInput, setBatchInput] = useState('');
  const [batchOpen, setBatchOpen] = useState(false);
  const [result, setResult] = useState('');
  const [spinning, setSpinning] = useState(false);
  const [toast, setToast] = useState('');
  const [lastResult, setLastResult] = useState('');
  const [sharing, setSharing] = useState(false);
  const shareable = options.length >= MIN_SPIN_OPTIONS && options.length <= MAX_SHARE_OPTIONS;
  const terminalOption = mode === 'remove' ? getTerminalOption(options) : null;
  const canSpin = options.length >= MIN_SPIN_OPTIONS && !spinning && !terminalOption;

  const wheelState = useMemo<WheelState>(
    () => ({ title: sanitizeTitle(title), options, mode }),
    [mode, options, title],
  );

  const resultText = result ? getResultText(title, result) : '';

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2000);
  }, []);

  const resetWheel = useCallback(() => {
    const baseline = baselineRef.current;

    setTitle(baseline.title);
    setOptions([...baseline.options]);
    setMode(baseline.mode);
    setInput('');
    setBatchInput('');
    setBatchOpen(false);
    setResult('');
    setLastResult('');
  }, []);

  const openBatchEditor = useCallback(() => {
    if (spinning) {
      return;
    }

    setBatchInput(options.join('\n'));
    setBatchOpen(true);
  }, [options, spinning]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await toolRef.current?.requestFullscreen();
      }
    } catch {
      showToast('当前浏览器无法切换全屏');
    }
  }, [showToast]);

  const spin = useCallback(async (excludeOption?: string) => {
    if (!canSpin) {
      return;
    }

    initAudio();
    setResult('');
    const selected = await wheelRef.current?.spin(excludeOption);

    if (selected) {
      setResult(selected);
      setLastResult(selected);

      trackWheelEvent('wheel_spin', {
        scenario_slug: scenarioSlug,
        mode,
        option_count: options.length,
      });

      if (isShared && !sharedSpinTrackedRef.current) {
        trackWheelEvent('shared_wheel_spin', { scenario_slug: scenarioSlug, mode });
        sharedSpinTrackedRef.current = true;
      }
    }
  }, [canSpin, isShared, mode, options.length, scenarioSlug]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (target?.matches('input, textarea, [contenteditable="true"]')) {
        return;
      }

      if (event.code === 'Space' && canSpin) {
        event.preventDefault();
        void spin();
        return;
      }

      const key = event.key.toLowerCase();

      if (key === 'r' && !spinning) {
        resetWheel();
      } else if (key === 'f') {
        void toggleFullscreen();
      } else if (key === 'e' && !spinning) {
        openBatchEditor();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canSpin, openBatchEditor, resetWheel, spin, spinning, toggleFullscreen]);

  const addOption = useCallback(() => {
    const option = normalizeOption(input);

    if (!option || spinning) {
      return;
    }

    if (options.length >= MAX_WHEEL_OPTIONS) {
      showToast('最多添加 30 个选项');
      return;
    }

    if (options.includes(option)) {
      return;
    }

    setOptions([...options, option]);
    setInput('');
    trackWheelEvent('wheel_edit', {
      scenario_slug: scenarioSlug,
      mode,
      option_count: options.length + 1,
      edit_method: 'single',
    });
  }, [input, mode, options, scenarioSlug, showToast, spinning]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    addOption();
  };

  const saveBatch = () => {
    const nextOptions = sanitizeOptions(batchInput.split(/\r?\n/), MAX_WHEEL_OPTIONS);

    if (nextOptions.length < MIN_SPIN_OPTIONS) {
      showToast('至少保留 2 个选项');
      return;
    }

    setOptions(nextOptions);
    setResult('');
    setLastResult('');
    setBatchOpen(false);
    trackWheelEvent('wheel_edit', {
      scenario_slug: scenarioSlug,
      mode,
      option_count: nextOptions.length,
      edit_method: 'batch',
    });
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

  const continueWithoutRepeat = () => {
    if (!result) {
      return;
    }

    const nextOptions = removeSelectedOption(options, result);
    setOptions(nextOptions);
    setResult('');
    setLastResult('');
    trackWheelEvent('remove_and_continue', {
      scenario_slug: scenarioSlug,
      mode,
      remaining_count: nextOptions.length,
    });
  };

  const changeMode = (nextMode: WheelState['mode']) => {
    if (spinning) {
      return;
    }

    setMode(nextMode);
    setResult('');
    setLastResult('');
  };

  const deliverShare = async (url: string) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: wheelState.title,
          text: '打开这个随机转盘，一起做出选择。',
          url,
        });
        return true;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return false;
      }
    }

    await navigator.clipboard.writeText(url);
    showToast('短链接已复制');
    return true;
  };

  const shareWheel = async () => {
    if (!shareable || spinning || sharing) return;

    setSharing(true);
    try {
      let url: string;

      if (isScenarioBaseline(wheelState, scenarioSlug)) {
        url = new URL(`/wheel/${scenarioSlug}`, window.location.origin).toString();
      } else {
        const response = await fetch('/api/shares', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ scenarioSlug, state: wheelState }),
        });
        const body: unknown = await response.json();
        if (!response.ok
          || !body
          || typeof body !== 'object'
          || !('path' in body)
          || typeof body.path !== 'string') {
          throw new Error('share request failed');
        }
        url = new URL(body.path, window.location.origin).toString();
      }

      if (await deliverShare(url)) {
        trackWheelEvent('wheel_share', {
          scenario_slug: scenarioSlug,
          mode,
          option_count: options.length,
        });
      }
    } catch {
      showToast('生成失败，请稍后重试');
    } finally {
      setSharing(false);
    }
  };

  return (
    <section
      className="wheel-tool min-h-dvh overflow-y-auto bg-cream px-4 py-[calc(1rem+env(safe-area-inset-top))] text-ink dark:bg-[#1a1a1a] dark:text-[#F5F5F5] sm:px-6 lg:px-8"
      ref={toolRef}
    >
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
            className="flex min-h-[3rem] items-center text-center text-2xl font-extrabold text-flame transition-all duration-300 dark:text-[#FF8A5C] md:text-3xl"
          >
            {terminalOption ? (
              <span>最后一个：{terminalOption}</span>
            ) : resultText ? (
              <span className="inline-block animate-result-pop">{resultText}</span>
            ) : null}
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

          {terminalOption ? (
            <button
              className="min-h-11 w-full rounded-full bg-flame px-6 py-3 text-lg font-bold text-white shadow-lg shadow-[#ff6b35]/25 transition active:scale-[0.98] md:max-w-sm"
              type="button"
              onClick={resetWheel}
            >
              重新开始
            </button>
          ) : (
            <button
              className="min-h-11 w-full rounded-full bg-flame px-6 py-3 text-lg font-bold text-white shadow-lg shadow-[#ff6b35]/25 transition active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#D8CEC2] disabled:text-[#8A8178] disabled:shadow-none dark:disabled:bg-[#3a3a3a] dark:disabled:text-[#8d8d8d] md:max-w-sm"
              disabled={!canSpin}
              type="button"
              onClick={() => void spin()}
            >
              {spinning ? '命运抉择中...' : options.length < MIN_SPIN_OPTIONS ? '至少添加 2 个选项' : '开始旋转'}
            </button>
          )}
          {showQuickScenarios ? <QuickScenarioLinks /> : null}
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

          <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
            <div className="inline-grid min-h-11 grid-cols-2 rounded-lg border border-[#E8D9C8] p-1 dark:border-white/12" aria-label="抽取模式">
              <button
                aria-pressed={mode === 'retain'}
                className={`rounded-md px-3 py-2 text-sm font-bold transition ${mode === 'retain' ? 'bg-ink text-white dark:bg-white dark:text-[#1a1a1a]' : ''}`}
                disabled={spinning}
                type="button"
                onClick={() => changeMode('retain')}
              >
                保留模式
              </button>
              <button
                aria-pressed={mode === 'remove'}
                className={`rounded-md px-3 py-2 text-sm font-bold transition ${mode === 'remove' ? 'bg-ink text-white dark:bg-white dark:text-[#1a1a1a]' : ''}`}
                disabled={spinning}
                type="button"
                onClick={() => changeMode('remove')}
              >
                不重复模式
              </button>
            </div>
            <div className="flex min-h-11 gap-2">
              <button
                className="min-h-11 rounded-lg border border-[#E8D9C8] px-3 text-sm font-bold transition active:scale-[0.98] dark:border-white/12"
                disabled={spinning}
                type="button"
                onClick={resetWheel}
              >
                重置
              </button>
              <button
                className="min-h-11 rounded-lg border border-[#E8D9C8] px-3 text-sm font-bold transition active:scale-[0.98] dark:border-white/12"
                type="button"
                onClick={() => void toggleFullscreen()}
              >
                全屏切换
              </button>
            </div>
          </div>

          <p className="min-h-6 text-sm font-medium text-[#76695F] dark:text-white/58">
            当前模式：{mode === 'retain' ? '保留选项' : '抽中后移除'}
          </p>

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

          <div className="flex min-h-11 items-center justify-between gap-3">
            <span className="text-sm font-medium text-[#76695F] dark:text-white/58">{options.length}/{MAX_WHEEL_OPTIONS}</span>
            <button
              className="min-h-11 rounded-lg border border-[#E8D9C8] px-4 text-sm font-bold transition active:scale-[0.98] dark:border-white/12"
              disabled={spinning}
              type="button"
              onClick={openBatchEditor}
            >
              批量编辑
            </button>
          </div>

          {batchOpen ? (
            <div className="space-y-2">
              <textarea
                aria-label="批量编辑选项"
                className="min-h-44 w-full resize-y rounded-lg border border-[#E8D9C8] bg-white p-3 text-base leading-7 outline-none focus:border-flame focus:ring-4 focus:ring-[#ff6b35]/15 dark:border-white/10 dark:bg-white/10"
                disabled={spinning}
                maxLength={(MAX_OPTION_LENGTH + 2) * MAX_WHEEL_OPTIONS}
                value={batchInput}
                onChange={(event) => setBatchInput(event.target.value)}
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  className="min-h-11 rounded-lg border border-[#E8D9C8] px-4 font-bold dark:border-white/12"
                  disabled={spinning}
                  type="button"
                  onClick={() => setBatchOpen(false)}
                >
                  取消
                </button>
                <button
                  className="min-h-11 rounded-lg bg-ink px-4 font-bold text-white dark:bg-white dark:text-[#1a1a1a]"
                  disabled={spinning}
                  type="button"
                  onClick={saveBatch}
                >
                  保存
                </button>
              </div>
            </div>
          ) : null}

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
                确认
              </button>
              {mode === 'retain' ? (
                <button
                  className="min-h-11 rounded-full border border-flame px-4 font-bold text-flame transition active:scale-[0.98] disabled:opacity-50 dark:border-[#FF8A5C] dark:text-[#FF8A5C]"
                  disabled={!canSpin}
                  type="button"
                  onClick={() => void spin(lastResult)}
                >
                  再转一次
                </button>
              ) : (
                <button
                  className="min-h-11 rounded-full border border-flame px-4 font-bold text-flame transition active:scale-[0.98] dark:border-[#FF8A5C] dark:text-[#FF8A5C]"
                  disabled={spinning}
                  type="button"
                  onClick={continueWithoutRepeat}
                >
                  移除并继续
                </button>
              )}
            </div>
          ) : null}

          <div className="space-y-2">
            <button
              className="min-h-11 w-full rounded-full bg-[#2F2A26] px-5 font-bold text-white transition active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#D8CEC2] disabled:text-[#8A8178] dark:bg-white dark:text-[#1a1a1a] dark:disabled:bg-[#3a3a3a] dark:disabled:text-[#8d8d8d]"
              disabled={!shareable || spinning || sharing}
              type="button"
              onClick={() => void shareWheel()}
            >
              {sharing ? '生成中...' : shareable ? '分享转盘' : '选项过多，无法分享'}
            </button>
            <p className="min-h-6 text-center text-sm font-medium text-flame dark:text-[#FF8A5C]" role="status">
              {toast}
            </p>
          </div>
        </section>
      </div>
    </section>
  );
}
