import { Image, type ImageSource } from 'expo-image';

/**
 * A logo that ships with the app. It must never be saved in the phone's image cache: Android finds built-in pictures by a number,
 * those numbers move when a build adds a picture, and the cache would then show the logo that had the number before.
 */
export const LogoImage = ({ source }: { source: number | ImageSource }) => <Image source={source} cachePolicy="memory" style={{ flex: 1 }} contentFit="cover" />;
