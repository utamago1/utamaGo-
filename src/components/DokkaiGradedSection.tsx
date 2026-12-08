import type { JlptLevel } from '../data/utamagoContent';
import { useLanguage } from '../i18n/LanguageContext';
import { LiveJapaneseNewsReader } from './LiveJapaneseNewsReader';

interface DokkaiGradedSectionProps {
  selectedLevel: JlptLevel;
  onAwardPracticeXp?: (xp: number, category: 'learn' | 'challenge') => void;
}

export function DokkaiGradedSection({
  selectedLevel,
  onAwardPracticeXp,
}: DokkaiGradedSectionProps) {
  const { t } = useLanguage();
  const recommendedSource =
    selectedLevel === 'N5' || selectedLevel === 'N4'
      ? 'Yasashii Asahi'
      : 'Nippon.com · BBC Japan';

  return (
    <section
      aria-label={`${t('Latihan Bacaan Berita Jepang', 'Japanese News Reading Practice')} ${selectedLevel}`}
      className="space-y-5"
    >
      <div className="space-y-1">
        <p className="text-xs font-semibold text-primary">
          {t('Bacaan Berita Internet', 'Live Internet Reading')} · {selectedLevel}{' '}
          · {recommendedSource}
        </p>
        <h3 className="font-display text-lg font-extrabold text-on-surface sm:text-xl">
          {t('Latihan Membaca & Soal Berita', 'News Reading & Comprehension')}
        </h3>
        <p className="text-xs leading-relaxed text-on-surface-variant sm:text-sm">
          {t(
            'Baca artikel berita Jepang asli langsung di dalam aplikasi lalu uji pemahamanmu dengan soal otomatis di setiap berita.',
            'Read real Japanese news articles right inside the app and test your comprehension with generated questions on every story.',
          )}
        </p>
      </div>

      <LiveJapaneseNewsReader
        selectedLevel={selectedLevel}
        onAwardPracticeXp={onAwardPracticeXp}
      />
    </section>
  );
}
