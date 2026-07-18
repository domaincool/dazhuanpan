export type WheelEventName =
  | 'wheel_spin'
  | 'wheel_edit'
  | 'wheel_share'
  | 'shared_wheel_spin'
  | 'remove_and_continue';

type WheelEventParams = Record<string, string | number>;

declare global {
  interface Window {
    gtag?: (command: 'event', name: string, params: WheelEventParams) => void;
  }
}

export function trackWheelEvent(name: WheelEventName, params: WheelEventParams): void {
  if (typeof window !== 'undefined') {
    window.gtag?.('event', name, params);
  }
}
