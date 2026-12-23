/**
 * Inspetor de container de mídia.
 *
 * Lê a estrutura real do arquivo (átomos ISO-BMFF do MP4/MOV, páginas Ogg,
 * chunks RIFF/WAV, tags ID3/Xing do MP3, cabeçalho EBML do WebM) e devolve os
 * fatos que o motor de detecção usa como sinais.
 *
 * Tudo aqui é leitura de bytes em Node puro: não depende de FFmpeg, de rede
 * nem de binário externo. Quando o FFprobe está disponível, o relatório é
 * enriquecido depois (ver ffprobe.ts) — mas nunca é obrigatório.
 */

export type MediaFormat = 'mp4' | 'mov' | 'ogg' | 'wav' | 'mp3' | 'webm' | 'unknown';
export type MediaKind = 'video' | 'audio' | 'unknown';

export interface TrackInfo {
  type: 'video' | 'audio' | 'other';
  handler?: string;
  codec?: string;
}

export interface PcmStats {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  /** piso de ruído em dBFS: média RMS das janelas mais silenciosas */
  noiseFloorDb: number;
  /** fração de janelas praticamente mudas (abaixo de -60 dBFS) */
  silenceRatio: number;
  /** fração de janelas com silêncio digital absoluto (RMS exatamente zero) */
  digitalSilenceRatio: number;
  /** fração de amostras no teto da escala (indício de clipping/normalização) */
  clippingRatio: number;
  /** desvio médio do zero; captação real costuma ter leve offset DC */
  dcOffset: number;
  windows: number;
}

export interface ContainerReport {
  format: MediaFormat;
  kind: MediaKind;
  sizeBytes: number;
  durationSec: number | null;
  tracks: TrackInfo[];
  /** data de criação gravada no container (mvhd). null = ausente ou zerada */
  creationTime: Date | null;
  modificationTime: Date | null;
  /** marcas do átomo ftyp: isom, mp42, qt, iso6... */
  brands: string[];
  /** string do software que escreveu o arquivo, quando existe */
  encoder: string | null;
  /** tags de aparelho (Apple/Android) encontradas no container */
  deviceTags: string[];
  /** moov antes do mdat: layout de exportação para web, não de câmera */
  faststart: boolean | null;
  atomOrder: string[];
  pcm: PcmStats | null;
  notes: string[];
}

/** Época do QuickTime/MP4: 1904-01-01T00:00:00Z */
const MP4_EPOCH_OFFSET_MS = Date.UTC(1904, 0, 1);

/** Assinaturas de software que reescrevem o container (pipelines de edição/IA). */
const ENCODER_SIGNATURES = [
  'Lavf', 'libavformat', 'Lavc', 'FFmpeg', 'ffmpeg',
  'HandBrake', 'MoviePy', 'moviepy', 'OpenShot', 'Shotcut',
  'Adobe', 'Premiere', 'After Effects', 'Vegas', 'DaVinci',
  'libopus', 'libmp3lame', 'Xiph', 'GStreamer', 'VLC',
  'CapCut', 'InShot', 'Kinemaster', 'FilmoraGo', 'Canva',
  'ElevenLabs', 'Coqui', 'Bark', 'Tacotron', 'RVC', 'so-vits',
  'HeyGen', 'Synthesia', 'D-ID', 'Runway', 'Pika', 'Sora',
  // nomes de aparelho também entram aqui: quando a string de software é o
  // próprio modelo do celular/câmera, isso é evidência de arquivo original
  'iPhone', 'iPad', 'Android', 'GoPro', 'Canon', 'NIKON', 'SONY', 'samsung',
];

/** Assinaturas de aparelho: presença indica arquivo vindo direto da câmera. */
const DEVICE_SIGNATURES = [
  'com.apple.quicktime.model',
  'com.apple.quicktime.software',
  'com.apple.quicktime.make',
  'com.android.version',
  'com.android.manufacturer',
  'Android',
  'iPhone',
  'iPad',
  'GoPro',
  'Canon',
  'NIKON',
  'SONY',
  'samsung',
];

function readAscii(buf: Buffer, start: number, length: number): string {
  if (start < 0 || start + length > buf.length) return '';
  return buf.toString('latin1', start, start + length);
}

/** Extrai as strings ASCII legíveis de um trecho binário (mín. 4 caracteres). */
function printableStrings(buf: Buffer, maxBytes = 262144): string[] {
  const slice = buf.length > maxBytes ? buf.subarray(0, maxBytes) : buf;
  const out: string[] = [];
  let current = '';
  for (let i = 0; i < slice.length; i++) {
    const byte = slice[i];
    if (byte >= 0x20 && byte <= 0x7e) {
      current += String.fromCharCode(byte);
    } else {
      if (current.length >= 4) out.push(current);
      current = '';
    }
  }
  if (current.length >= 4) out.push(current);
  return out;
}

function findSignature(haystack: string[], signatures: string[]): string | null {
  for (const s of haystack) {
    for (const sig of signatures) {
      if (s.includes(sig)) return s.trim().slice(0, 120);
    }
  }
  return null;
}

function findAllSignatures(haystack: string[], signatures: string[]): string[] {
  const found = new Set<string>();
  for (const s of haystack) {
    for (const sig of signatures) {
      if (s.includes(sig)) found.add(sig);
    }
  }
  return [...found];
}

/* ------------------------------------------------------------------ */
/* MP4 / MOV (ISO Base Media File Format)                              */
/* ------------------------------------------------------------------ */

interface Atom {
  type: string;
  start: number;   // início do átomo
  bodyStart: number;
  end: number;
}

function readAtoms(buf: Buffer, start: number, end: number, limit = 512): Atom[] {
  const atoms: Atom[] = [];
  let offset = start;
  while (offset + 8 <= end && atoms.length < limit) {
    let size = buf.readUInt32BE(offset);
    const type = readAscii(buf, offset + 4, 4);
    let bodyStart = offset + 8;

    if (size === 1) {
      if (offset + 16 > end) break;
      // largesize de 64 bits; usamos só os 32 bits baixos (arquivos < 4 GB)
      const high = buf.readUInt32BE(offset + 8);
      const low = buf.readUInt32BE(offset + 12);
      size = high * 2 ** 32 + low;
      bodyStart = offset + 16;
    } else if (size === 0) {
      size = end - offset;
    }

    if (size < 8 || offset + size > end) {
      // átomo truncado ou inválido: para a varredura neste nível
      atoms.push({ type, start: offset, bodyStart, end });
      break;
    }
    atoms.push({ type, start: offset, bodyStart, end: offset + size });
    offset += size;
  }
  return atoms;
}

function findAtom(buf: Buffer, atoms: Atom[], type: string): Atom | null {
  return atoms.find((a) => a.type === type) ?? null;
}

function parseMvhd(buf: Buffer, atom: Atom): { creation: Date | null; modification: Date | null; duration: number | null } {
  const p = atom.bodyStart;
  if (p + 4 > buf.length) return { creation: null, modification: null, duration: null };
  const version = buf[p];
  let creationRaw = 0;
  let modificationRaw = 0;
  let timescale = 0;
  let durationRaw = 0;

  if (version === 1) {
    if (p + 4 + 28 > buf.length) return { creation: null, modification: null, duration: null };
    creationRaw = Number(buf.readBigUInt64BE(p + 4));
    modificationRaw = Number(buf.readBigUInt64BE(p + 12));
    timescale = buf.readUInt32BE(p + 20);
    durationRaw = Number(buf.readBigUInt64BE(p + 24));
  } else {
    if (p + 4 + 16 > buf.length) return { creation: null, modification: null, duration: null };
    creationRaw = buf.readUInt32BE(p + 4);
    modificationRaw = buf.readUInt32BE(p + 8);
    timescale = buf.readUInt32BE(p + 12);
    durationRaw = buf.readUInt32BE(p + 16);
  }

  const toDate = (raw: number): Date | null => {
    if (!raw) return null; // zerado = metadado removido pelo reencode
    const ms = MP4_EPOCH_OFFSET_MS + raw * 1000;
    const date = new Date(ms);
    const year = date.getUTCFullYear();
    return year >= 1990 && year <= 2100 ? date : null;
  };

  return {
    creation: toDate(creationRaw),
    modification: toDate(modificationRaw),
    duration: timescale > 0 && durationRaw > 0 ? durationRaw / timescale : null,
  };
}

function parseMp4(buf: Buffer): ContainerReport {
  const atoms = readAtoms(buf, 0, buf.length);
  const atomOrder = atoms.map((a) => a.type);
  const notes: string[] = [];

  // ftyp -> marcas
  const brands: string[] = [];
  const ftyp = findAtom(buf, atoms, 'ftyp');
  if (ftyp) {
    const major = readAscii(buf, ftyp.bodyStart, 4).trim();
    if (major) brands.push(major);
    for (let o = ftyp.bodyStart + 8; o + 4 <= ftyp.end; o += 4) {
      const brand = readAscii(buf, o, 4).trim();
      if (brand && !brands.includes(brand)) brands.push(brand);
    }
  } else {
    notes.push('Átomo ftyp ausente: container fora do padrão.');
  }

  const moov = findAtom(buf, atoms, 'moov');
  const mdat = findAtom(buf, atoms, 'mdat');
  const faststart = moov && mdat ? moov.start < mdat.start : null;

  let creationTime: Date | null = null;
  let modificationTime: Date | null = null;
  let durationSec: number | null = null;
  const tracks: TrackInfo[] = [];
  let encoder: string | null = null;
  let deviceTags: string[] = [];

  if (moov) {
    const moovChildren = readAtoms(buf, moov.bodyStart, moov.end);
    const mvhd = findAtom(buf, moovChildren, 'mvhd');
    if (mvhd) {
      const parsed = parseMvhd(buf, mvhd);
      creationTime = parsed.creation;
      modificationTime = parsed.modification;
      durationSec = parsed.duration;
    }

    for (const trak of moovChildren.filter((a) => a.type === 'trak')) {
      const trakChildren = readAtoms(buf, trak.bodyStart, trak.end);
      const mdia = findAtom(buf, trakChildren, 'mdia');
      if (!mdia) continue;
      const mdiaChildren = readAtoms(buf, mdia.bodyStart, mdia.end);
      const hdlr = findAtom(buf, mdiaChildren, 'hdlr');
      let handler = '';
      if (hdlr) handler = readAscii(buf, hdlr.bodyStart + 8, 4).trim();

      let codec: string | undefined;
      const minf = findAtom(buf, mdiaChildren, 'minf');
      if (minf) {
        const stbl = findAtom(buf, readAtoms(buf, minf.bodyStart, minf.end), 'stbl');
        if (stbl) {
          const stsd = findAtom(buf, readAtoms(buf, stbl.bodyStart, stbl.end), 'stsd');
          // stsd: version/flags(4) + entry_count(4) + [size(4) + format(4)]
          if (stsd) codec = readAscii(buf, stsd.bodyStart + 12, 4).trim() || undefined;
        }
      }

      tracks.push({
        type: handler === 'vide' ? 'video' : handler === 'soun' ? 'audio' : 'other',
        handler: handler || undefined,
        codec,
      });
    }

    const moovStrings = printableStrings(buf.subarray(moov.start, Math.min(moov.end, moov.start + 262144)));
    encoder = findSignature(moovStrings, ENCODER_SIGNATURES);
    deviceTags = findAllSignatures(moovStrings, DEVICE_SIGNATURES);
  } else {
    notes.push('Átomo moov ausente: não foi possível ler metadados de tempo e faixas.');
  }

  const hasVideo = tracks.some((t) => t.type === 'video');
  const hasAudio = tracks.some((t) => t.type === 'audio');

  return {
    format: brands.some((b) => b.startsWith('qt')) ? 'mov' : 'mp4',
    kind: hasVideo ? 'video' : hasAudio ? 'audio' : 'unknown',
    sizeBytes: buf.length,
    durationSec,
    tracks,
    creationTime,
    modificationTime,
    brands,
    encoder,
    deviceTags,
    faststart,
    atomOrder,
    pcm: null,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Ogg / Opus / Vorbis                                                 */
/* ------------------------------------------------------------------ */

function parseOgg(buf: Buffer): ContainerReport {
  const notes: string[] = [];
  const strings = printableStrings(buf.subarray(0, 65536));
  let encoder: string | null = null;

  // OpusTags: 'OpusTags' + vendor_length(4 LE) + vendor_string
  const tagsIndex = buf.indexOf('OpusTags', 0, 'latin1');
  if (tagsIndex >= 0 && tagsIndex + 12 <= buf.length) {
    const vendorLength = buf.readUInt32LE(tagsIndex + 8);
    if (vendorLength > 0 && vendorLength < 512) {
      encoder = buf.toString('utf8', tagsIndex + 12, tagsIndex + 12 + vendorLength);
    }
  }
  if (!encoder) {
    const vorbisIndex = buf.indexOf('vorbis', 0, 'latin1');
    if (vorbisIndex >= 0) encoder = findSignature(strings, ENCODER_SIGNATURES);
  }
  if (!encoder) encoder = findSignature(strings, ENCODER_SIGNATURES);

  let channels = 0;
  let sampleRate = 0;
  const headIndex = buf.indexOf('OpusHead', 0, 'latin1');
  if (headIndex >= 0 && headIndex + 16 <= buf.length) {
    channels = buf[headIndex + 9];
    sampleRate = buf.readUInt32LE(headIndex + 12);
    notes.push('Fluxo Opus identificado pelo cabeçalho OpusHead.');
  }

  return {
    format: 'ogg',
    kind: 'audio',
    sizeBytes: buf.length,
    durationSec: null,
    tracks: [{ type: 'audio', codec: headIndex >= 0 ? 'opus' : 'vorbis' }],
    creationTime: null,
    modificationTime: null,
    brands: [],
    encoder,
    deviceTags: findAllSignatures(strings, DEVICE_SIGNATURES),
    faststart: null,
    atomOrder: ['OggS'],
    pcm: sampleRate ? null : null,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* WAV (RIFF) — único formato que permite estatística de PCM sem decoder */
/* ------------------------------------------------------------------ */

function computePcmStats(
  data: Buffer,
  channels: number,
  sampleRate: number,
  bitsPerSample: number,
): PcmStats | null {
  if (bitsPerSample !== 16 || channels < 1) return null;

  const totalSamples = Math.floor(data.length / 2);
  if (totalSamples < 1024) return null;

  const windowSize = Math.max(256, Math.floor(sampleRate / 20)); // ~50 ms
  const rmsValues: number[] = [];
  let clipped = 0;
  let sum = 0;
  let counted = 0;

  for (let start = 0; start + windowSize <= totalSamples; start += windowSize) {
    let acc = 0;
    for (let i = 0; i < windowSize; i++) {
      const sample = data.readInt16LE((start + i) * 2);
      acc += sample * sample;
      sum += sample;
      counted++;
      if (sample >= 32700 || sample <= -32700) clipped++;
    }
    rmsValues.push(Math.sqrt(acc / windowSize));
    if (rmsValues.length > 4000) break; // teto de custo em arquivos longos
  }
  if (!rmsValues.length) return null;

  const sorted = [...rmsValues].sort((a, b) => a - b);
  const quietCount = Math.max(1, Math.floor(sorted.length * 0.1));
  const quietAvg = sorted.slice(0, quietCount).reduce((a, b) => a + b, 0) / quietCount;
  const toDb = (rms: number): number => (rms <= 0 ? -120 : 20 * Math.log10(rms / 32768));

  const silenceThreshold = 32768 * 10 ** (-60 / 20);
  const silentWindows = rmsValues.filter((r) => r < silenceThreshold).length;
  const digitalSilentWindows = rmsValues.filter((r) => r === 0).length;

  return {
    sampleRate,
    channels,
    bitsPerSample,
    noiseFloorDb: Number(toDb(quietAvg).toFixed(2)),
    silenceRatio: Number((silentWindows / rmsValues.length).toFixed(4)),
    digitalSilenceRatio: Number((digitalSilentWindows / rmsValues.length).toFixed(4)),
    clippingRatio: Number((clipped / Math.max(1, counted)).toFixed(6)),
    dcOffset: Number((sum / Math.max(1, counted) / 32768).toFixed(6)),
    windows: rmsValues.length,
  };
}

function parseWav(buf: Buffer): ContainerReport {
  const notes: string[] = [];
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let durationSec: number | null = null;
  let pcm: PcmStats | null = null;

  let offset = 12; // 'RIFF' + size + 'WAVE'
  while (offset + 8 <= buf.length) {
    const chunkId = readAscii(buf, offset, 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    const bodyStart = offset + 8;
    if (chunkSize < 0 || bodyStart + chunkSize > buf.length + 8) break;

    if (chunkId === 'fmt ' && bodyStart + 16 <= buf.length) {
      channels = buf.readUInt16LE(bodyStart + 2);
      sampleRate = buf.readUInt32LE(bodyStart + 4);
      bitsPerSample = buf.readUInt16LE(bodyStart + 14);
    } else if (chunkId === 'data') {
      const dataEnd = Math.min(buf.length, bodyStart + chunkSize);
      const data = buf.subarray(bodyStart, dataEnd);
      if (sampleRate > 0 && channels > 0 && bitsPerSample > 0) {
        durationSec = data.length / (sampleRate * channels * (bitsPerSample / 8));
      }
      pcm = computePcmStats(data, channels, sampleRate, bitsPerSample);
      if (pcm) notes.push('Estatísticas de PCM calculadas diretamente das amostras.');
    }
    offset = bodyStart + chunkSize + (chunkSize % 2); // chunks têm padding par
  }

  const strings = printableStrings(buf.subarray(0, 4096));
  return {
    format: 'wav',
    kind: 'audio',
    sizeBytes: buf.length,
    durationSec,
    tracks: [{ type: 'audio', codec: bitsPerSample ? `pcm_s${bitsPerSample}le` : undefined }],
    creationTime: null,
    modificationTime: null,
    brands: [],
    encoder: findSignature(strings, ENCODER_SIGNATURES),
    deviceTags: findAllSignatures(strings, DEVICE_SIGNATURES),
    faststart: null,
    atomOrder: ['RIFF'],
    pcm,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* MP3 e WebM                                                          */
/* ------------------------------------------------------------------ */

function parseMp3(buf: Buffer): ContainerReport {
  const strings = printableStrings(buf.subarray(0, 32768));
  const tailStrings = printableStrings(buf.subarray(Math.max(0, buf.length - 8192)));
  const encoder =
    findSignature(strings, ENCODER_SIGNATURES) ?? findSignature(tailStrings, ENCODER_SIGNATURES);

  return {
    format: 'mp3',
    kind: 'audio',
    sizeBytes: buf.length,
    durationSec: null,
    tracks: [{ type: 'audio', codec: 'mp3' }],
    creationTime: null,
    modificationTime: null,
    brands: [],
    encoder,
    deviceTags: findAllSignatures(strings, DEVICE_SIGNATURES),
    faststart: null,
    atomOrder: buf.indexOf('ID3', 0, 'latin1') === 0 ? ['ID3'] : ['MPEG'],
    pcm: null,
    notes: [],
  };
}

function parseWebm(buf: Buffer): ContainerReport {
  const strings = printableStrings(buf.subarray(0, 65536));
  const hasVideo = buf.indexOf('V_VP', 0, 'latin1') >= 0 || buf.indexOf('V_AV', 0, 'latin1') >= 0;
  const hasAudio = buf.indexOf('A_OPUS', 0, 'latin1') >= 0 || buf.indexOf('A_VORBIS', 0, 'latin1') >= 0;
  const tracks: TrackInfo[] = [];
  if (hasVideo) tracks.push({ type: 'video', codec: 'vpx/av1' });
  if (hasAudio) tracks.push({ type: 'audio', codec: 'opus/vorbis' });

  return {
    format: 'webm',
    kind: hasVideo ? 'video' : 'audio',
    sizeBytes: buf.length,
    durationSec: null,
    tracks,
    creationTime: null,
    modificationTime: null,
    brands: ['webm'],
    encoder: findSignature(strings, ENCODER_SIGNATURES),
    deviceTags: findAllSignatures(strings, DEVICE_SIGNATURES),
    faststart: null,
    atomOrder: ['EBML'],
    pcm: null,
    notes: [],
  };
}

/* ------------------------------------------------------------------ */

export function detectFormat(buf: Buffer): MediaFormat {
  if (buf.length < 12) return 'unknown';
  const ftyp = readAscii(buf, 4, 4);
  if (ftyp === 'ftyp') {
    const brand = readAscii(buf, 8, 4);
    return brand.startsWith('qt') ? 'mov' : 'mp4';
  }
  if (readAscii(buf, 0, 4) === 'OggS') return 'ogg';
  if (readAscii(buf, 0, 4) === 'RIFF' && readAscii(buf, 8, 4) === 'WAVE') return 'wav';
  if (readAscii(buf, 0, 3) === 'ID3') return 'mp3';
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return 'mp3';
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'webm';
  return 'unknown';
}

export function inspectContainer(buf: Buffer): ContainerReport {
  const format = detectFormat(buf);
  switch (format) {
    case 'mp4':
    case 'mov':
      return parseMp4(buf);
    case 'ogg':
      return parseOgg(buf);
    case 'wav':
      return parseWav(buf);
    case 'mp3':
      return parseMp3(buf);
    case 'webm':
      return parseWebm(buf);
    default:
      return {
        format: 'unknown',
        kind: 'unknown',
        sizeBytes: buf.length,
        durationSec: null,
        tracks: [],
        creationTime: null,
        modificationTime: null,
        brands: [],
        encoder: null,
        deviceTags: [],
        faststart: null,
        atomOrder: [],
        pcm: null,
        notes: ['Formato não reconhecido pelo inspetor de container.'],
      };
  }
}
