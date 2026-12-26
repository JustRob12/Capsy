import { router } from 'expo-router';

export type Bank = { name: string; /** Typed by hand instead of picked from the list. */ own: boolean };
let done: ((bank?: Bank) => void) | undefined;

/** Opens the same list as when a wallet is added, and waits for the choice. Closing it gives nothing back. */
export const askBank = (now: string, credit: boolean) =>
  new Promise<Bank | undefined>((resolve) => {
    done?.();
    done = resolve;
    router.push({ pathname: '/wallet/choose', params: { now, ...(credit && { credit: '1' }) } });
  });
export const answerBank = (bank?: Bank) => {
  done?.(bank);
  done = undefined;
};
