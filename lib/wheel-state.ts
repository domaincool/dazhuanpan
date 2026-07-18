export const WHEEL_MODES = ['retain', 'remove'] as const;

export type WheelMode = (typeof WHEEL_MODES)[number];

export type WheelState = {
  title: string;
  options: string[];
  mode: WheelMode;
};
