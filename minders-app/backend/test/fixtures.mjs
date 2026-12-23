/**
 * Gera arquivos de mídia reais para os testes.
 *
 * Não são vídeos tocáveis — são containers válidos no que importa para a
 * análise: átomos MP4 corretos, chunks RIFF corretos e amostras PCM de verdade.
 * Assim o motor é testado contra bytes reais, não contra objetos simulados.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const TMP_DIR = join(here, 'tmp');

/* ---------------- MP4 ---------------- */

function atom(type, payload) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(8 + payload.length, 0);
  header.write(type, 4, 'latin1');
  return Buffer.concat([header, payload]);
}

function ftyp(major, compatible) {
  const payload = Buffer.alloc(8 + compatible.length * 4);
  payload.write(major, 0, 'latin1');
  payload.writeUInt32BE(512, 4);
  compatible.forEach((brand, i) => payload.write(brand, 8 + i * 4, 'latin1'));
  return atom('ftyp', payload);
}

/** creationDate = null grava creation_time zerado, como faz um reencode. */
function mvhd(creationDate, durationSec) {
  const payload = Buffer.alloc(100);
  const timescale = 1000;
  const seconds = creationDate ? Math.floor((creationDate.getTime() - Date.UTC(1904, 0, 1)) / 1000) : 0;
  payload.writeUInt32BE(0, 0);              // version 0 + flags
  payload.writeUInt32BE(seconds, 4);        // creation_time
  payload.writeUInt32BE(seconds, 8);        // modification_time
  payload.writeUInt32BE(timescale, 12);
  payload.writeUInt32BE(Math.round(durationSec * timescale), 16);
  payload.writeUInt32BE(0x00010000, 20);    // rate 1.0
  payload.writeUInt16BE(0x0100, 24);        // volume 1.0
  payload.writeUInt32BE(1, 96);             // next_track_id
  return atom('mvhd', payload);
}

function hdlr(handlerType, name) {
  const nameBuf = Buffer.from(`${name}\0`, 'latin1');
  const payload = Buffer.concat([Buffer.alloc(24), nameBuf]);
  payload.write(handlerType, 8, 'latin1');
  return atom('hdlr', payload);
}

function stsd(format) {
  const entry = Buffer.alloc(16);
  entry.writeUInt32BE(16, 0);
  entry.write(format, 4, 'latin1');
  const payload = Buffer.concat([Buffer.alloc(8), entry]);
  payload.writeUInt32BE(1, 4); // entry_count
  return atom('stsd', payload);
}

function trak(handlerType, name, codec) {
  const stbl = atom('stbl', stsd(codec));
  const minf = atom('minf', stbl);
  const mdia = atom('mdia', Buffer.concat([hdlr(handlerType, name), minf]));
  return atom('trak', mdia);
}

function udta(strings) {
  return atom('udta', Buffer.from(strings.join('\0') + '\0', 'latin1'));
}

function mdat(sizeBytes) {
  const payload = Buffer.alloc(sizeBytes);
  for (let i = 0; i < sizeBytes; i++) payload[i] = (i * 31 + 7) % 251; // dados não uniformes
  return atom('mdat', payload);
}

/** Arquivo como sai de um celular: metadados intactos, moov depois do mdat. */
export function cameraOriginalMp4() {
  const moov = atom(
    'moov',
    Buffer.concat([
      mvhd(new Date('2026-03-14T18:22:05Z'), 12.5),
      trak('vide', 'Core Media Video', 'avc1'),
      trak('soun', 'Core Media Audio', 'mp4a'),
      udta(['com.apple.quicktime.make=Apple', 'com.apple.quicktime.model=iPhone 13', 'com.apple.quicktime.software=17.2']),
    ]),
  );
  return Buffer.concat([ftyp('mp42', ['mp42', 'isom', 'qt  ']), mdat(4096), moov]);
}

/** Arquivo reprocessado por pipeline automatizado: sem data, faststart, sem áudio. */
export function reencodedMp4() {
  const moov = atom(
    'moov',
    Buffer.concat([
      mvhd(null, 9.0),
      trak('vide', 'VideoHandler', 'avc1'),
      udta(['Lavf60.16.100']),
    ]),
  );
  return Buffer.concat([ftyp('isom', ['isom', 'iso2', 'avc1', 'mp41']), moov, mdat(4096)]);
}

/* ---------------- WAV ---------------- */

function wav(samples, sampleRate, softwareTag) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(s))), i * 2));

  const fmt = Buffer.alloc(16);
  fmt.writeUInt16LE(1, 0);            // PCM
  fmt.writeUInt16LE(1, 2);            // mono
  fmt.writeUInt32LE(sampleRate, 4);
  fmt.writeUInt32LE(sampleRate * 2, 8);
  fmt.writeUInt16LE(2, 12);
  fmt.writeUInt16LE(16, 14);

  const chunks = [chunk('fmt ', fmt)];
  if (softwareTag) {
    const isft = chunk('ISFT', Buffer.from(`${softwareTag}\0`, 'latin1'));
    chunks.push(chunk('LIST', Buffer.concat([Buffer.from('INFO', 'latin1'), isft])));
  }
  chunks.push(chunk('data', data));

  const body = Buffer.concat([Buffer.from('WAVE', 'latin1'), ...chunks]);
  const header = Buffer.alloc(8);
  header.write('RIFF', 0, 'latin1');
  header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}

function chunk(id, payload) {
  const header = Buffer.alloc(8);
  header.write(id, 0, 'latin1');
  header.writeUInt32LE(payload.length, 4);
  const padding = payload.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0);
  return Buffer.concat([header, payload, padding]);
}

/** Voz sintetizada: fala limpa, pausas em silêncio digital absoluto, sem offset DC. */
export function syntheticVoiceWav() {
  const rate = 16000;
  const total = rate * 4;
  const samples = new Array(total);
  for (let i = 0; i < total; i++) {
    const second = Math.floor(i / rate);
    const speaking = second % 2 === 0; // 1s falando, 1s em silêncio perfeito
    samples[i] = speaking ? Math.sin((2 * Math.PI * 180 * i) / rate) * 9000 : 0;
  }
  return wav(samples, rate, 'Lavf60.16.100');
}

/** Gravação real: mesma fala, com ruído de ambiente e leve desvio DC. */
export function realRecordingWav() {
  const rate = 16000;
  const total = rate * 4;
  const samples = new Array(total);
  let seed = 12345;
  const random = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff - 0.5;
  };
  for (let i = 0; i < total; i++) {
    const second = Math.floor(i / rate);
    const speaking = second % 2 === 0;
    const voice = speaking ? Math.sin((2 * Math.PI * 180 * i) / rate) * 9000 : 0;
    const roomNoise = random() * 220;   // ~-45 dBFS
    samples[i] = voice + roomNoise + 65; // offset DC de microfone real
  }
  return wav(samples, rate, null);
}

/* ---------------- escrita ---------------- */

export function writeFixtures() {
  mkdirSync(TMP_DIR, { recursive: true });
  const files = {
    cameraOriginal: join(TMP_DIR, 'gravacao-celular.mp4'),
    reencoded: join(TMP_DIR, 'video-reprocessado.mp4'),
    syntheticVoice: join(TMP_DIR, 'voz-sintetica.wav'),
    realRecording: join(TMP_DIR, 'audio-gravado.wav'),
  };
  writeFileSync(files.cameraOriginal, cameraOriginalMp4());
  writeFileSync(files.reencoded, reencodedMp4());
  writeFileSync(files.syntheticVoice, syntheticVoiceWav());
  writeFileSync(files.realRecording, realRecordingWav());
  return files;
}

if (process.argv[1] && process.argv[1].endsWith('fixtures.mjs')) {
  const files = writeFixtures();
  console.log('Fixtures gerados:');
  for (const [name, path] of Object.entries(files)) console.log(` - ${name}: ${path}`);
}
