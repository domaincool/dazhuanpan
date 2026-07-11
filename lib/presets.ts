import type { WheelState } from './wheel-state';

export const MAX_SHARE_OPTIONS = 15;
export const MAX_OPTION_LENGTH = 20;
export const MIN_SPIN_OPTIONS = 2;

export const DEFAULT_WHEEL_STATE: WheelState = {
  title: '今天吃什么？',
  options: ['沙县小吃', '麦当劳', '轻食沙拉', '隆江猪脚饭', '麻辣烫', '自己煮'],
};

export const PRESETS: Record<string, WheelState> = {
  food: DEFAULT_WHEEL_STATE,
  movie: {
    title: '今晚看什么？',
    options: ['星际穿越', '盗梦空间', '机器人总动员', '疯狂动物城', '海上钢琴师'],
  },
};
