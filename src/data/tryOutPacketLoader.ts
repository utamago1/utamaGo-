import type { TryOutPacketPartId } from '../utils/tryOutPacket';
import type {
  ChoukaiTranscriptSection,
  ParsedVerifiedTryOutPacket,
} from '../utils/tryOutVerifiedParser';
import type { TryOutFormPage } from './tryOutN2Data';

export type VerifiedTryOutLevel = 'N3' | 'N2' | 'N1';

const EMPTY_FORMS: Record<TryOutPacketPartId, TryOutFormPage[]> = {
  'moji-bunpou': [],
  dokkai: [],
  choukai: [],
};

const loadedLevelPackets = new Map<
  VerifiedTryOutLevel,
  Record<string, ParsedVerifiedTryOutPacket>
>();
const inFlightLevelLoads = new Map<
  VerifiedTryOutLevel,
  Promise<Record<string, ParsedVerifiedTryOutPacket>>
>();
const N3_PARTITIONED_FORMS_CACHE = new Map<
  string,
  Record<TryOutPacketPartId, TryOutFormPage[]>
>();

function isN3BunpouPage(page: TryOutFormPage): boolean {
  return /-mb-page-[678]$/.test(page.id) || /文法|bunpou/i.test(page.title);
}

function buildPartitionedN3Forms(
  packet: ParsedVerifiedTryOutPacket,
): Record<TryOutPacketPartId, TryOutFormPage[]> {
  const cached = N3_PARTITIONED_FORMS_CACHE.get(packet.packetId);
  if (cached) return cached;

  const rawMojiBunpou = packet.forms['moji-bunpou'] ?? [];
  const rawDokkai = packet.forms.dokkai ?? [];
  const rawChoukai = packet.forms.choukai ?? [];

  const mojiPages: TryOutFormPage[] = [];
  const bunpouPages: TryOutFormPage[] = [];

  const choukaiCount = rawChoukai.reduce(
    (sum, pg) => sum + pg.items.filter((it) => it.kind === 'choice').length,
    0,
  );

  for (const page of rawMojiBunpou) {
    if (isN3BunpouPage(page)) {
      bunpouPages.push(page);
    } else if (/-mb-page-0$/.test(page.id)) {
      mojiPages.push({
        ...page,
        items: page.items.map((item) =>
          item.kind === 'notice'
            ? {
                ...item,
                bullets: [
                  `Pembagian Sesi Resmi JLPT N3 (140 menit): Bagian 01 Moji-Goi (35 soal · 30 mnt), Bagian 02 Bunpou & Dokkai (23 + 16 = 39 soal · 70 mnt), dan Bagian 03 Choukai (${choukaiCount} soal · 40 mnt).`,
                  'Rumus Skor Resmi JLPT N3: Bahasa/言語知識 (Moji-Goi 35 + Bunpou 23 = 58 poin → ÷58×60), Dokkai (60 poin → ÷60×60), Choukai (56 poin → ÷56×60). Lulus jika total ≥ 95/180 dan tiap bagian ≥ 19/60.',
                  'Kunci Jawaban & Pembahasan: Skor otomatis, pembahasan soal salah, serta transkrip lengkap Choukai (聴力原文) terbuka otomatis setelah bagian dikumpulkan.',
                ],
              }
            : item,
        ),
      });
    } else {
      mojiPages.push(page);
    }
  }

  const partitioned: Record<TryOutPacketPartId, TryOutFormPage[]> = {
    'moji-bunpou': mojiPages,
    dokkai: [...bunpouPages, ...rawDokkai],
    choukai: rawChoukai,
  };

  N3_PARTITIONED_FORMS_CACHE.set(packet.packetId, partitioned);
  return partitioned;
}

export function inferVerifiedTryOutLevel(
  packetId: string,
): VerifiedTryOutLevel | null {
  if (packetId.startsWith('n3-')) return 'N3';
  if (packetId.startsWith('n2-')) return 'N2';
  if (packetId.startsWith('n1-')) return 'N1';
  return null;
}

export function isTryOutLevelLoaded(level: VerifiedTryOutLevel): boolean {
  return loadedLevelPackets.has(level);
}

/**
 * Dynamically loads ONLY the requested JLPT level's Try Out JSON chunk (N3, N2, or N1)
 * instead of downloading all ~1.7 MB of verified packets at once.
 */
export async function loadTryOutLevelPackets(
  level: VerifiedTryOutLevel,
): Promise<Record<string, ParsedVerifiedTryOutPacket>> {
  const existing = loadedLevelPackets.get(level);
  if (existing) return existing;

  const inflight = inFlightLevelLoads.get(level);
  if (inflight) return inflight;

  const loader = (async () => {
    const mod =
      level === 'N3'
        ? await import('./tryOutN3VerifiedPackets.json')
        : level === 'N2'
          ? await import('./tryOutN2VerifiedPackets.json')
          : await import('./tryOutN1VerifiedPackets.json');
    const data = mod.default as unknown as Record<
      string,
      ParsedVerifiedTryOutPacket
    >;
    loadedLevelPackets.set(level, data);
    return data;
  })().finally(() => {
    inFlightLevelLoads.delete(level);
  });

  inFlightLevelLoads.set(level, loader);
  return loader;
}

export async function loadTryOutLevelsForPacketIds(
  packetIds: readonly string[],
): Promise<void> {
  const levels = new Set<VerifiedTryOutLevel>();
  for (const id of packetIds) {
    const lvl = inferVerifiedTryOutLevel(id);
    if (lvl) levels.add(lvl);
  }
  await Promise.all(Array.from(levels).map((lvl) => loadTryOutLevelPackets(lvl)));
}

function getCachedPacket(packetId: string): ParsedVerifiedTryOutPacket | null {
  const lvl = inferVerifiedTryOutLevel(packetId);
  if (!lvl) return null;
  return loadedLevelPackets.get(lvl)?.[packetId] ?? null;
}

export function getCachedTryOutPacketForms(
  packetId: string,
): Record<TryOutPacketPartId, TryOutFormPage[]> {
  const verified = getCachedPacket(packetId);
  if (!verified) return EMPTY_FORMS;
  if (packetId.startsWith('n3-')) {
    return buildPartitionedN3Forms(verified);
  }
  return verified.forms;
}

export function getCachedTryOutChoukaiTranscript(
  packetId: string,
): ChoukaiTranscriptSection[] {
  return getCachedPacket(packetId)?.choukaiTranscript ?? [];
}
