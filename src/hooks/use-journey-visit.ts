import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { saveJourneyResume } from './use-learning';
import type { JourneyTarget } from '@/services/journey';
export function useJourneyVisit(target: JourneyTarget | undefined) {
  const kind = target?.kind; const id = target?.id; const position = target?.position;
  useFocusEffect(useCallback(() => { if (kind && id) void saveJourneyResume({ kind, id, ...(position ? { position } : {}) }).catch(() => {}); }, [kind, id, position]));
}
