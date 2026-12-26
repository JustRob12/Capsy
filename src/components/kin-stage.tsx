import { useIsFocused } from 'expo-router/react-navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { refreshNow, useStore, useStreak } from '@/store';
import { Kin } from './kin';
import { KIN_SCALE, pickPlay, useKinPlay } from './kin-play';

/**
 * The capsule on top of the first card of Home. It keeps track of whether Home is in front,
 * so changing tabs redraws only the capsule and not the whole page.
 */
export function KinStage({ over, hidden, today, onFirst, children }: { over: boolean; hidden: boolean; today: string; /** The first entry was just made. */ onFirst: () => void; children: ReactNode }) {
  const focused = useIsFocused();
  const streak = useStreak();
  const streakSeen = useStore((x) => x.settings.streakSeen);
  const [play, setPlay] = useState(() => pickPlay(new Date().getHours()));
  const again = () => setPlay(pickPlay(new Date().getHours()));
  // An empty capsule waits for the first entry, and a worried or hiding one does not play.
  const plays = streak.count > 0 && !over && !hidden;
  const kin = useKinPlay({ play, level: streak.level, count: streak.count, still: !focused || !plays, onTap: again });
  const seen = useRef(false);
  useEffect(() => {
    if (!focused) return;
    // After the page has slid in, so the slide stays smooth.
    const id = setTimeout(() => { refreshNow(); if (seen.current) again(); seen.current = true; }, 400);
    return () => clearTimeout(id);
  }, [focused]);
  const first = focused && streak.count === 1 && streak.today && streakSeen !== today;
  const tell = useRef(onFirst);
  useEffect(() => { tell.current = onFirst; });
  useEffect(() => {
    if (!first) return;
    const id = setTimeout(() => tell.current(), 700);
    return () => clearTimeout(id);
  }, [first]);
  return (
    <>
      {/* These take no room. They sit on the top edge of the card, behind it and in front of it. */}
      {plays && kin.back}
      <View pointerEvents="box-none" style={{ height: 0, zIndex: 1 }}>
        {plays ? kin.front : (
          <Animated.View key={hidden ? 'hide' : 'wait'} entering={FadeIn.duration(300)} style={{ position: 'absolute', right: -2, top: -129 * KIN_SCALE }}>
            <Kin size={142 * KIN_SCALE} onColor pose={hidden ? 'hide' : over ? 'low' : 'wave'} level={streak.level} count={streak.count} still={!focused} />
          </Animated.View>
        )}
      </View>
      {children}
    </>
  );
}
