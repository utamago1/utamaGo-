import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Layers,
  Loader2,
  Plus,
  Volume2,
  X,
} from 'lucide-react';
import type { JlptLevel } from '../data/utamagoContent';
import { useLanguage } from '../i18n/LanguageContext';
import { vibrateSuccess, vibrateTap } from '../utils/haptics';
import { speakJapanese } from '../utils/japaneseSpeech';
import type { AnkiDeckId } from '../utils/ankiParser';
import type { ReadingVocabEntry } from '../utils/readingVocabMatcher';

const ANKI_VOCAB_DECKS: readonly JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export interface SelectedReadingVocab {
  entry: ReadingVocabEntry;
  contextSentence: string;
}

interface ReadingVocabDialogProps {
  selected: SelectedReadingVocab | null;
  defaultDeckId: JlptLevel;
  isLookingUp: boolean;
  lookupError: string | null;
  isAlreadyInDeck: (deckId: AnkiDeckId, word: string) => boolean;
  onAddToAnki: (payload: {
    deckId: AnkiDeckId;
    word: string;
    reading: string;
    meaning: string;
    partOfSpeech: string;
    exampleJp: string;
  }) => void;
  onClose: () => void;
}

export function ReadingVocabDialog({
  selected,
  defaultDeckId,
  isLookingUp,
  lookupError,
  isAlreadyInDeck,
  onAddToAnki,
  onClose,
}: ReadingVocabDialogProps) {
  const { t } = useLanguage();
  const titleId = useId();

  const [targetDeck, setTargetDeck] = useState<JlptLevel>(defaultDeckId);
  const [justAddedDeck, setJustAddedDeck] = useState<JlptLevel | null>(null);

  useEffect(() => {
    if (!selected) return;
    setTargetDeck(selected.entry.jlptLevel ?? defaultDeckId);
    setJustAddedDeck(null);
  }, [selected, defaultDeckId]);

  useEffect(() => {
    if (!selected) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selected, onClose]);

  useEffect(() => {
    if (!selected || typeof document === 'undefined') return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [selected]);

  if (!selected) return null;

  const { entry, contextSentence } = selected;
  const alreadySaved =
    isAlreadyInDeck(targetDeck, entry.word) || justAddedDeck === targetDeck;
  const canAdd = Boolean(entry.word.trim() && entry.meaning.trim() && !isLookingUp);

  const sourceLabel =
    entry.source === 'key_vocab'
      ? t('Kosakata Penting', 'Key Vocabulary')
      : entry.source === 'outlier'
        ? t('Kosakata Sulit', 'Challenging Word')
        : entry.jlptLevel
          ? `JLPT ${entry.jlptLevel}`
          : t('Kosakata Bacaan', 'Reading Vocabulary');

  const handleAdd = () => {
    if (!canAdd || alreadySaved) return;
    vibrateSuccess();
    onAddToAnki({
      deckId: targetDeck,
      word: entry.word,
      reading: entry.reading,
      meaning: entry.meaning,
      partOfSpeech: entry.partOfSpeech || 'Kata benda',
      exampleJp: contextSentence,
    });
    setJustAddedDeck(targetDeck);
  };

  const dialogNode = (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          vibrateTap();
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="utamago-dialog-pop max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-outline-variant bg-surface p-5 shadow-2xl sm:p-6"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md bg-primary-container px-2 py-0.5 text-[11px] font-bold text-on-primary-container">
                {sourceLabel}
              </span>
              {entry.partOfSpeech && (
                <span className="text-xs font-medium text-on-surface-variant">
                  {entry.partOfSpeech}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-baseline gap-2.5 pt-0.5">
              <h3
                id={titleId}
                className="font-kanji text-2xl font-extrabold text-on-surface"
              >
                {entry.word}
              </h3>
              {entry.reading && entry.reading !== entry.word && (
                <span className="font-kanji text-sm font-semibold text-primary">
                  {entry.reading}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label={t(`Dengarkan ${entry.word}`, `Listen to ${entry.word}`)}
              onClick={() => {
                vibrateTap();
                void speakJapanese(entry.word);
              }}
              className="m3-tactile inline-flex h-11 w-11 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low text-on-surface-variant transition-colors hover:border-outline hover:text-primary"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={t('Tutup detail kosakata', 'Close vocabulary details')}
              onClick={() => {
                vibrateTap();
                onClose();
              }}
              className="m3-tactile inline-flex h-11 w-11 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Meaning Body */}
        <div className="mt-4 space-y-3 border-t border-outline-variant pt-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
              {t('Arti', 'Meaning')}
            </p>
            {isLookingUp ? (
              <div className="mt-1.5 flex items-center gap-2 text-sm text-on-surface-variant">
                <Loader2
                  className="h-4 w-4 animate-spin text-primary"
                  aria-hidden="true"
                />
                <span>{t('Mencari arti kosakata…', 'Looking up meaning…')}</span>
              </div>
            ) : entry.meaning ? (
              <p className="mt-1 text-base font-semibold leading-relaxed text-on-surface">
                {entry.meaning}
              </p>
            ) : (
              <p className="mt-1 text-sm text-on-surface-variant">
                {lookupError ||
                  t(
                    'Arti untuk kosakata ini belum ditemukan.',
                    'Meaning for this word is currently unavailable.',
                  )}
              </p>
            )}
          </div>

          {contextSentence && (
            <div className="max-h-36 overflow-y-auto rounded-xl bg-surface-container-low p-3">
              <p className="text-[11px] font-bold text-on-surface-variant">
                {t('Kalimat di Bacaan', 'Context Sentence')}
              </p>
              <p className="mt-1 font-kanji text-sm leading-relaxed text-on-surface">
                {contextSentence}
              </p>
            </div>
          )}
        </div>

        {/* Add to Anki Controls */}
        <div className="mt-5 space-y-3 border-t border-outline-variant pt-4">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="reading-vocab-anki-deck"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-on-surface-variant"
            >
              <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{t('Pilih Deck Anki', 'Target Anki Deck')}</span>
            </label>

            <select
              id="reading-vocab-anki-deck"
              value={targetDeck}
              onChange={(e) => setTargetDeck(e.target.value as JlptLevel)}
              className="min-h-[36px] rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1 text-xs font-bold text-on-surface focus-visible:outline-2 focus-visible:outline-primary"
            >
              {ANKI_VOCAB_DECKS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {t(`Kosakata JLPT ${lvl}`, `JLPT ${lvl} Vocab`)}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={!canAdd || alreadySaved}
            onClick={handleAdd}
            className={`m3-tactile flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
              alreadySaved
                ? 'border border-success bg-success-container text-on-success-container'
                : 'bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-50'
            }`}
          >
            {alreadySaved ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>
                  {t(
                    `Sudah ditambahkan ke Anki (${targetDeck})`,
                    `Added to Anki (${targetDeck})`,
                  )}
                </span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>
                  {t(
                    `Tambahkan ke Anki (${targetDeck})`,
                    `Add to Anki (${targetDeck})`,
                  )}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') {
    return dialogNode;
  }

  return createPortal(dialogNode, document.body);
}
