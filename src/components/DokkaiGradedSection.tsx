import type { JlptLevel } from '../data/utamagoContent';
import { LiveJapaneseNewsReader } from './LiveJapaneseNewsReader';

interface DokkaiGradedSectionProps {
  selectedLevel: JlptLevel;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
}

export function DokkaiGradedSection({
  selectedLevel,
  onAwardPracticeXp,
}: DokkaiGradedSectionProps) {
  return (
    <LiveJapaneseNewsReader
      selectedLevel={selectedLevel}
      onAwardPracticeXp={onAwardPracticeXp}
    />
  );
}
