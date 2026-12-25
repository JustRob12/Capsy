import { Easing } from 'react-native-reanimated';

/**
 * Every spring in the app. Each one has exactly enough damping to stop at its end without passing it:
 * damping = 2 × √(stiffness × mass). Always give the mass, because Reanimated's own is 4, which makes a light damping bounce.
 */
const settle = (stiffness: number) => ({ stiffness, damping: Math.ceil(2 * Math.sqrt(stiffness)), mass: 1 });
/** Under the finger. */
export const QUICK = settle(500);
/** Things that move or appear after a tap. */
export const SPRING = settle(280);
/** Bars, amounts and sheets that travel further. */
export const SOFT = settle(130);
/** The liquid in the capsule. */
export const SLOW = settle(40);

type Springy<B> = { springify: () => { damping: (n: number) => { stiffness: (n: number) => { mass: (n: number) => B } } } };
/** Gives an entering or layout animation the same calm spring. */
export const calm = <B,>(builder: Springy<B>, { damping, stiffness, mass } = SPRING) => builder.springify().damping(damping).stiffness(stiffness).mass(mass);

/** One small hop, up and down again, without a second bounce. */
export const HOP = { up: { duration: 190, easing: Easing.out(Easing.sin) }, down: { duration: 260, easing: Easing.inOut(Easing.sin) } };
