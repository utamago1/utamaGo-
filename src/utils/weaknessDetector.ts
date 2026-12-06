import { getTryOutPacketForms } from '../data/tryOutN2AllPackets';
import type { JlptLevel } from '../data/utamagoContent';
import type { AnkiCard } from './ankiParser';
import type { AnkiSrsMap } from './ankiSrs';
import type { BunpouN2Item } from './bunpouN2Parser';
import type { StoredTryOutPacketState } from './storage';
import {
  analyzeJlptWeaknessesCore,
  type JlptWeaknessReport,
  type WeaknessActionTarget,
  type WeaknessCategory,
  type WeaknessInsight,
  type WeaknessSeverity,
} from './weaknessDetectorCore';

export type {
  JlptWeaknessReport,
  WeaknessActionTarget,
  WeaknessCategory,
  WeaknessInsight,
  WeaknessSeverity,
};

export function analyzeJlptWeaknesses(params: {
  unlockedLevel: JlptLevel;
  unlockedAnkiCards: readonly AnkiCard[];
  ankiSrs: AnkiSrsMap;
  againIds: readonly string[];
  packetsProgress: Record<string, StoredTryOutPacketState>;
  fallbackFirstPacket?: StoredTryOutPacketState;
  bunpouByLevel: Partial<Record<JlptLevel, readonly BunpouN2Item[]>>;
  reviewedLessonIds: readonly string[];
}): JlptWeaknessReport {
  return analyzeJlptWeaknessesCore({
    ...params,
    getPacketForms: getTryOutPacketForms,
  });
}
