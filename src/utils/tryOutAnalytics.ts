import { getTryOutPacketForms } from '../data/tryOutN2AllPackets';
import type { ComputedTryOutReport } from './jlptReport';
import type { StoredTryOutPacketState } from './storage';
import {
  buildTryOutPacketChartSeriesWithForms,
  estimateEquivalentJlptLevelWithForms,
  hasAnySubmittedTryOutPackets,
  mapN1ScoreToEquivalentLevel,
  mapN2ScoreToEquivalentLevel,
  mapN3ScoreToEquivalentLevel,
  type EquivalentJlptEstimate,
  type TryOutFormsResolver,
  type TryOutPacketChartPoint,
} from './tryOutAnalyticsCore';
import type { TryOutLevelOption } from './tryOutPacket';

export {
  hasAnySubmittedTryOutPackets,
  mapN1ScoreToEquivalentLevel,
  mapN2ScoreToEquivalentLevel,
  mapN3ScoreToEquivalentLevel,
  type EquivalentJlptEstimate,
  type TryOutFormsResolver,
  type TryOutPacketChartPoint,
};

export function buildTryOutPacketChartSeries(
  packetsProgress: Record<string, StoredTryOutPacketState>,
  fallbackFirstPacket?: StoredTryOutPacketState,
  levelFilter?: TryOutLevelOption,
): TryOutPacketChartPoint[] {
  return buildTryOutPacketChartSeriesWithForms(
    packetsProgress,
    getTryOutPacketForms,
    fallbackFirstPacket,
    levelFilter,
  );
}

export function estimateEquivalentJlptLevel(params: {
  packetsProgress: Record<string, StoredTryOutPacketState>;
  fallbackFirstPacket?: StoredTryOutPacketState;
  latestReport: ComputedTryOutReport | null;
}): EquivalentJlptEstimate {
  return estimateEquivalentJlptLevelWithForms({
    ...params,
    getPacketForms: getTryOutPacketForms,
  });
}
