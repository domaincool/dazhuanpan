import { getScenario, toWheelState } from './scenarios';
import type { WheelState } from './wheel-state';

export const MAX_SHARE_OPTIONS = 15;
export const MAX_WHEEL_OPTIONS = 30;
export const MAX_OPTION_LENGTH = 20;
export const MIN_SPIN_OPTIONS = 2;

const mealScenario = getScenario('what-to-eat');

if (!mealScenario) {
  throw new Error('The what-to-eat scenario is required.');
}

export const DEFAULT_WHEEL_STATE: WheelState = {
  ...toWheelState(mealScenario),
  title: '今天吃什么？',
};
