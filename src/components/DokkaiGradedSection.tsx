import type { JlptLevel } from '../data/utamagoContent';
import { LiveJapaneseNewsReader } from './LiveJapaneseNewsReader';

interface DokkaiGradedSectionProps {
  selectedLevel: JlptLevel;
  userId?: string;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
}

export function DokkaiGradedSection({
  selectedLevel,
  userId,
  onAwardPracticeXp,
}: DokkaiGradedSectionProps) {
  return (
    <LiveJapaneseNewsReader
      selectedLevel={selectedLevel}
      userId={userId}
      onAwardPracticeXp={onAwardPracticeXp}
    />
  );
}
