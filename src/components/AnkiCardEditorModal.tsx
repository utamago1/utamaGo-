import { useEffect, useState } from 'react';
import { RotateCcw, Save, X } from 'lucide-react';
import {
  sanitizeAnkiCardFormInput,
  type AnkiCardFormInput,
} from '../utils/ankiCustomCards';
import type { AnkiCard } from '../utils/ankiParser';
import { vibrateTap } from '../utils/haptics';

const VOCAB_POS_OPTIONS = [
  'Kata benda',
  'Kata kerja',
  'Kata sifat-i',
  'Kata sifat-na',
  'Kata keterangan',
  'Ungkapan',
];

interface AnkiCardEditorModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  deckLabel: string;
  isBunpou: boolean;
  initialCard?: AnkiCard | null;
  canRestoreOriginal?: boolean;
  onSave: (form: AnkiCardFormInput) => void;
  onRestoreOriginal?: () => void;
  onClose: () => void;
}

function buildInitialForm(
  card: AnkiCard | null | undefined,
  isBunpou: boolean,
): AnkiCardFormInput {
  if (!card) {
    return {
      word: '',
      furigana: '',
      meaning: '',
      partOfSpeech: isBunpou ? 'Pola Bunpou' : 'Kata benda',
      formula: '',
      note: '',
      exampleJp: '',
      exampleId: '',
    };
  }
  const firstExample = card.examples[0];
  return {
    word: card.word ?? '',
    furigana: card.furigana ?? '',
    meaning: card.meaning ?? '',
    partOfSpeech: card.partOfSpeech || (isBunpou ? 'Pola Bunpou' : 'Kata benda'),
    formula: card.formula ?? '',
    note: card.note ?? '',
    exampleJp: firstExample?.jp ?? '',
    exampleId: firstExample?.id ?? '',
  };
}

export function AnkiCardEditorModal({
  open,
  mode,
  deckLabel,
  isBunpou,
  initialCard,
  canRestoreOriginal = false,
  onSave,
  onRestoreOriginal,
  onClose,
}: AnkiCardEditorModalProps) {
  const [form, setForm] = useState<AnkiCardFormInput>(() =>
    buildInitialForm(initialCard, isBunpou),
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(buildInitialForm(mode === 'edit' ? initialCard : null, isBunpou));
    setError(null);
  }, [open, mode, initialCard, isBunpou]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = sanitizeAnkiCardFormInput(form, isBunpou);
    if (!res.valid) {
      setError(res.error);
      return;
    }
    vibrateTap();
    setError(null);
    onSave(res.data);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        mode === 'create'
          ? `Tambah Kartu ke ${deckLabel}`
          : `Edit Kartu di ${deckLabel}`
      }
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          vibrateTap();
          onClose();
        }
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-outline-variant bg-surface-container-low shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant px-5 py-4">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-bold text-primary">
              {deckLabel}
            </p>
            <h3 className="font-display text-lg font-extrabold text-on-surface">
              {mode === 'create' ? 'Tambah Kartu Baru' : 'Edit Kartu Hafalan'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onClose();
            }}
            aria-label="Tutup form kartu"
            className="m3-tactile inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-outline-variant bg-surface text-on-surface hover:bg-surface-container"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <form
          id="anki-card-editor-form"
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
        >
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-error/40 bg-error-container px-3.5 py-2.5 text-xs font-semibold text-on-error-container"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="anki-card-word"
              className="block text-xs font-bold text-on-surface"
            >
              {isBunpou ? 'Pola Tata Bahasa (Jepang) *' : 'Kata / Kanji *'}
            </label>
            <input
              id="anki-card-word"
              type="text"
              required
              maxLength={120}
              value={form.word}
              onChange={(e) => setForm({ ...form, word: e.target.value })}
              placeholder={
                isBunpou ? 'Contoh: 〜てみる atau 〜わけにはいかない' : 'Contoh: 図書館 atau 食べる'
              }
              className="min-h-[44px] w-full rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
            />
          </div>

          {!isBunpou && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="anki-card-furigana"
                  className="block text-xs font-bold text-on-surface"
                >
                  Cara Baca (Hiragana / Katakana)
                </label>
                <input
                  id="anki-card-furigana"
                  type="text"
                  maxLength={120}
                  value={form.furigana}
                  onChange={(e) =>
                    setForm({ ...form, furigana: e.target.value })
                  }
                  placeholder="Contoh: としょかん"
                  className="min-h-[44px] w-full rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="anki-card-pos"
                  className="block text-xs font-bold text-on-surface"
                >
                  Jenis Kata
                </label>
                <select
                  id="anki-card-pos"
                  value={
                    VOCAB_POS_OPTIONS.includes(form.partOfSpeech)
                      ? form.partOfSpeech
                      : VOCAB_POS_OPTIONS[0]
                  }
                  onChange={(e) =>
                    setForm({ ...form, partOfSpeech: e.target.value })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-outline bg-surface px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
                >
                  {VOCAB_POS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {isBunpou && (
            <div className="space-y-1.5">
              <label
                htmlFor="anki-card-formula"
                className="block text-xs font-bold text-on-surface"
              >
                Rumus Sambungan (Opsional)
              </label>
              <input
                id="anki-card-formula"
                type="text"
                maxLength={240}
                value={form.formula}
                onChange={(e) => setForm({ ...form, formula: e.target.value })}
                placeholder="Contoh: Kata Kerja bentuk-て + みる"
                className="min-h-[44px] w-full rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="anki-card-meaning"
              className="block text-xs font-bold text-on-surface"
            >
              Arti Bahasa Indonesia *
            </label>
            <input
              id="anki-card-meaning"
              type="text"
              required
              maxLength={300}
              value={form.meaning}
              onChange={(e) => setForm({ ...form, meaning: e.target.value })}
              placeholder={
                isBunpou
                  ? 'Contoh: mencoba melakukan sesuatu'
                  : 'Contoh: perpustakaan'
              }
              className="min-h-[44px] w-full rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
            />
          </div>

          <div className="space-y-3 rounded-2xl border border-outline-variant bg-surface p-3.5">
            <p className="text-xs font-bold text-on-surface-variant">
              Contoh Kalimat (Opsional)
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="anki-card-example-jp"
                className="block text-xs font-semibold text-on-surface"
              >
                Kalimat Jepang
              </label>
              <input
                id="anki-card-example-jp"
                type="text"
                maxLength={260}
                value={form.exampleJp}
                onChange={(e) =>
                  setForm({ ...form, exampleJp: e.target.value })
                }
                placeholder="Contoh: 図書館で日本語を勉強します。"
                className="min-h-[42px] w-full rounded-xl border border-outline bg-surface-container-low px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="anki-card-example-id"
                className="block text-xs font-semibold text-on-surface"
              >
                Terjemahan Indonesia
              </label>
              <input
                id="anki-card-example-id"
                type="text"
                maxLength={260}
                value={form.exampleId}
                onChange={(e) =>
                  setForm({ ...form, exampleId: e.target.value })
                }
                placeholder="Contoh: Saya belajar bahasa Jepang di perpustakaan."
                className="min-h-[42px] w-full rounded-xl border border-outline bg-surface-container-low px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="anki-card-note"
              className="block text-xs font-bold text-on-surface"
            >
              {isBunpou
                ? 'Catatan Pemakaian (Opsional)'
                : 'Catatan Tambahan / Nuansa (Opsional)'}
            </label>
            <textarea
              id="anki-card-note"
              rows={2}
              maxLength={400}
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Tips pemakaian atau perbedaan dengan kata lain..."
              className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
            />
          </div>
        </form>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant bg-surface-container/50 px-5 py-3.5">
          {mode === 'edit' && canRestoreOriginal && onRestoreOriginal ? (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onRestoreOriginal();
              }}
              className="m3-tactile inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-outline bg-surface px-3 py-2 text-xs font-semibold text-on-surface-variant hover:text-on-surface"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kembalikan ke Asli</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                vibrateTap();
                onClose();
              }}
              className="m3-tactile inline-flex min-h-[42px] items-center justify-center rounded-xl border border-outline bg-surface px-4 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container"
            >
              Batal
            </button>
          )}

          <button
            type="submit"
            form="anki-card-editor-form"
            className="m3-tactile inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-on-primary hover:bg-primary-hover"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{mode === 'create' ? 'Simpan Kartu' : 'Simpan Perubahan'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
