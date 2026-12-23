import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ContainerReport, TrackInfo } from './container-inspector';

const execFileAsync = promisify(execFile);

/**
 * Enriquecimento opcional com FFprobe.
 *
 * O inspetor de container já funciona sozinho. Quando existe um FFprobe na
 * máquina (ou em FFPROBE_PATH), usamos os dados dele para aumentar a cobertura
 * da análise — e, com isso, a confiança do laudo. Se não existir, seguimos sem.
 */

interface FfprobeStream {
  codec_type?: string;
  codec_name?: string;
  duration?: string;
  bit_rate?: string;
  tags?: Record<string, string>;
}

interface FfprobeOutput {
  streams?: FfprobeStream[];
  format?: {
    duration?: string;
    bit_rate?: string;
    format_name?: string;
    tags?: Record<string, string>;
  };
}

let cachedBinary: string | null | undefined;

export async function resolveFfprobe(configuredPath: string | null): Promise<string | null> {
  if (cachedBinary !== undefined && !configuredPath) return cachedBinary;
  const candidates = [configuredPath, 'ffprobe'].filter(Boolean) as string[];
  for (const candidate of candidates) {
    try {
      await execFileAsync(candidate, ['-version'], { timeout: 5000 });
      cachedBinary = candidate;
      return candidate;
    } catch {
      /* tenta o próximo */
    }
  }
  cachedBinary = null;
  return null;
}

export async function enrichWithFfprobe(
  report: ContainerReport,
  filePath: string,
  configuredPath: string | null,
): Promise<ContainerReport> {
  const binary = await resolveFfprobe(configuredPath);
  if (!binary) return report;

  let parsed: FfprobeOutput;
  try {
    const { stdout } = await execFileAsync(
      binary,
      ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
      { timeout: 20000, maxBuffer: 4 * 1024 * 1024 },
    );
    parsed = JSON.parse(stdout) as FfprobeOutput;
  } catch {
    return report;
  }

  const streams = parsed.streams ?? [];
  const tracks: TrackInfo[] = streams.map((s) => ({
    type: s.codec_type === 'video' ? 'video' : s.codec_type === 'audio' ? 'audio' : 'other',
    codec: s.codec_name,
  }));

  const formatTags = parsed.format?.tags ?? {};
  const streamTags = streams.flatMap((s) => Object.entries(s.tags ?? {}));
  const allTags = [...Object.entries(formatTags), ...streamTags];

  const encoderTag = allTags.find(([k]) => /encoder|writing|muxing|software|handler_name/i.test(k))?.[1];
  const deviceTag = allTags
    .filter(([k]) => /make|model|com\.apple|com\.android|device/i.test(k))
    .map(([k, v]) => `${k}=${v}`);

  const creationTag = formatTags['creation_time'];
  const creationTime = creationTag && !Number.isNaN(Date.parse(creationTag)) ? new Date(creationTag) : report.creationTime;

  const duration = Number.parseFloat(parsed.format?.duration ?? '');

  return {
    ...report,
    tracks: tracks.length ? tracks : report.tracks,
    kind: tracks.some((t) => t.type === 'video') ? 'video' : tracks.some((t) => t.type === 'audio') ? 'audio' : report.kind,
    durationSec: Number.isFinite(duration) && duration > 0 ? duration : report.durationSec,
    creationTime,
    encoder: report.encoder ?? encoderTag ?? null,
    deviceTags: report.deviceTags.length ? report.deviceTags : deviceTag,
    notes: [...report.notes, 'Relatório enriquecido com FFprobe.'],
  };
}
