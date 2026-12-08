import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  FileDown,
  ImageDown,
  Loader2,
  User,
  X,
} from 'lucide-react';
import { BRAND_ASSETS } from '../data/utamagoContent';
import { vibrateSuccess, vibrateTap } from '../utils/haptics';
import {
  buildCertificateFilename,
  normalizeCertificateName,
  renderTryOutCertificateCanvas,
  downloadTryOutCertificatePdf,
  downloadTryOutCertificatePng,
  type TryOutCertificateData,
} from '../utils/tryOutCertificate';

interface TryOutCertificateModalProps {
  open: boolean;
  certificateData: TryOutCertificateData | null;
  onClose: () => void;
}

export function TryOutCertificateModal({
  open,
  certificateData,
  onClose,
}: TryOutCertificateModalProps) {
  const [customName, setCustomName] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [rendering, setRendering] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState<string>('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (open && certificateData) {
      setCustomName(certificateData.participantName);
      setDownloadSuccess('');
    }
  }, [open, certificateData]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const effectiveData = useMemo<TryOutCertificateData | null>(() => {
    if (!certificateData) return null;
    return {
      ...certificateData,
      participantName: normalizeCertificateName(customName),
    };
  }, [certificateData, customName]);

  useEffect(() => {
    if (!open || !effectiveData) return;
    let cancelled = false;
    setRendering(true);

    const timer = window.setTimeout(() => {
      void renderTryOutCertificateCanvas(effectiveData, BRAND_ASSETS.logoPath)
        .then((canvas) => {
          if (cancelled) return;
          canvasRef.current = canvas;
          setPreviewUrl(canvas.toDataURL('image/jpeg', 0.88));
          setRendering(false);
        })
        .catch(() => {
          if (!cancelled) {
            setRendering(false);
          }
        });
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, effectiveData]);

  if (!open || !effectiveData) return null;

  const handleDownloadPdf = async () => {
    vibrateTap();
    setDownloadingPdf(true);
    setDownloadSuccess('');
    try {
      const canvas =
        canvasRef.current ??
        (await renderTryOutCertificateCanvas(
          effectiveData,
          BRAND_ASSETS.logoPath,
        ));
      canvasRef.current = canvas;
      const filename = buildCertificateFilename(effectiveData, 'pdf');
      await downloadTryOutCertificatePdf(canvas, filename);
      vibrateSuccess();
      setDownloadSuccess(`PDF tersimpan: ${filename}`);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadPng = async () => {
    vibrateTap();
    setDownloadSuccess('');
    const canvas =
      canvasRef.current ??
      (await renderTryOutCertificateCanvas(
        effectiveData,
        BRAND_ASSETS.logoPath,
      ));
    canvasRef.current = canvas;
    const filename = buildCertificateFilename(effectiveData, 'png');
    downloadTryOutCertificatePng(canvas, filename);
    vibrateSuccess();
    setDownloadSuccess(`Gambar tersimpan: ${filename}`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tryout-certificate-modal-title"
      className="fixed inset-0 z-[72] flex items-end justify-center bg-zinc-950/65 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-outline-variant bg-surface text-on-surface shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-outline-variant bg-surface-container-low px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-primary" aria-hidden="true" />
              <span className="font-display text-xs font-bold tracking-wide text-primary">
                {effectiveData.isSample
                  ? 'Pratinjau Contoh Sertifikat'
                  : `Sertifikat Try Out JLPT ${effectiveData.level}`}
              </span>
            </div>
            <h2
              id="tryout-certificate-modal-title"
              className="mt-0.5 font-display text-lg font-extrabold text-on-surface"
            >
              Sertifikat Simulasi UtamaGo! (PDF)
            </h2>
            <p className="text-xs text-on-surface-variant">
              Format A4 siap cetak &amp; bagikan · Paket {effectiveData.level}{' '}
              {effectiveData.packetCode}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onClose();
            }}
            aria-label="Tutup jendela sertifikat"
            className="m3-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-container text-on-surface hover:bg-surface-container-high"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Editable Name Input */}
          <div className="space-y-1.5">
            <label
              htmlFor="certificate-participant-name"
              className="flex items-center gap-1.5 text-xs font-semibold text-on-surface"
            >
              <User className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Nama Peserta di Sertifikat</span>
            </label>
            <input
              id="certificate-participant-name"
              type="text"
              maxLength={48}
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Masukkan nama lengkapmu..."
              className="min-h-[44px] w-full rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2 text-sm font-medium text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
            />
          </div>

          {/* Live A4 Preview */}
          <div className="relative overflow-hidden rounded-2xl border border-outline-variant bg-[#efece4] p-2.5 sm:p-4">
            <div className="relative mx-auto aspect-[210/297] w-full max-w-[440px] overflow-hidden rounded-lg bg-[#faf8f2] shadow-md ring-1 ring-black/10">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`Pratinjau Sertifikat Try Out UtamaGo! ${effectiveData.level} untuk ${effectiveData.participantName}`}
                  className={`h-full w-full object-contain transition-opacity duration-150 ${
                    rendering ? 'opacity-65' : 'opacity-100'
                  }`}
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs text-zinc-600">
                  <Loader2
                    className="h-6 w-6 animate-spin text-primary"
                    aria-hidden="true"
                  />
                  <span>Menyiapkan pratinjau sertifikat A4...</span>
                </div>
              )}

              {rendering && previewUrl && (
                <div className="absolute top-2 right-2 inline-flex items-center gap-1.5 rounded-full bg-zinc-900/75 px-2.5 py-1 text-[11px] font-medium text-white">
                  <Loader2
                    className="h-3 w-3 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Memperbarui...</span>
                </div>
              )}
            </div>
          </div>

          {downloadSuccess && (
            <p
              role="status"
              className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-container px-3.5 py-2.5 text-xs font-semibold text-on-success-container"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{downloadSuccess}</span>
            </p>
          )}

          <p className="text-[11px] leading-relaxed text-on-surface-variant">
            Catatan: Sertifikat ini adalah bukti hasil simulasi latihan mandiri
            dari UtamaGo!, bukan sertifikat resmi JLPT dari The Japan Foundation
            maupun JEES.
          </p>
        </div>

        {/* Footer Actions */}
        <div className="grid grid-cols-1 gap-2.5 border-t border-outline-variant bg-surface-container-low px-5 py-3.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={downloadingPdf || rendering}
            onClick={() => void handleDownloadPdf()}
            className="m3-tactile inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
          >
            {downloadingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {downloadingPdf ? 'Membuat PDF...' : 'Unduh Sertifikat PDF'}
            </span>
          </button>

          <button
            type="button"
            disabled={rendering}
            onClick={() => void handleDownloadPng()}
            className="m3-tactile inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface px-4 py-2.5 text-sm font-semibold text-on-surface transition-colors hover:border-outline disabled:opacity-60"
          >
            <ImageDown className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>Simpan Gambar (PNG)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
