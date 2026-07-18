import type { WheelState } from './wheel-state';

export const MAX_SHARE_OPTIONS = 15;
export const MAX_WHEEL_OPTIONS = 30;
export const MAX_OPTION_LENGTH = 20;
export const MIN_SPIN_OPTIONS = 2;

export const DEFAULT_WHEEL_STATE: WheelState = {
  title: '今天吃什么？',
  options: ['沙县小吃', '麦当劳', '轻食沙拉', '隆江猪脚饭', '麻辣烫', '自己煮'],
  mode: 'retain',
};
