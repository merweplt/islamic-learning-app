import { initialDevotionPractice } from '@/types/devotions';
import { learningStore, useLearning } from './use-learning';

export function useDevotionPractice() {
  const snapshot = useLearning();
  return { ...snapshot, practice: snapshot.data.devotions ?? initialDevotionPractice };
}
export const rememberDevotion = (id: string) => learningStore.update(data => ({
  ...data, devotions: { ...(data.devotions ?? initialDevotionPractice), lastContentId: id },
}));
export const updateDevotionCounter = (id: string, action: 'increment' | 'reset' | 'target', target: number | null = null) => learningStore.update(data => {
  const practice = data.devotions ?? initialDevotionPractice;
  const previous = practice.counters[id] ?? { count: 0, personalTarget: null };
  const next = action === 'increment' ? { ...previous, count: Math.min(999999, previous.count + 1) }
    : action === 'reset' ? { ...previous, count: 0 } : { ...previous, personalTarget: target };
  return { ...data, devotions: { ...practice, counters: { ...practice.counters, [id]: next } } };
});
export const setDevotionHaptics = (haptics: boolean) => learningStore.update(data => ({
  ...data, devotions: { ...(data.devotions ?? initialDevotionPractice), haptics },
}));
