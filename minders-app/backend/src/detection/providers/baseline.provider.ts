import { Inject, Injectable } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { AppConfig, CONFIG } from '../../config/configuration';
import { inspectContainer } from '../media/container-inspector';
import { enrichWithFfprobe } from '../media/ffprobe';
import { analyzeReport } from '../signals';
import { DetectionInput, DetectionProvider, DetectionResult } from './types';

export const BASELINE_DISCLAIMER =
  'Análise de baseline: examina metadados, estrutura do container e, quando o áudio permite, estatística do sinal. ' +
  'Não é um modelo treinado de detecção de deepfake — é uma verificação de procedência. ' +
  'Para veredito forense, configure um provedor treinado (DETECTION_PROVIDER=hive|sensity) ou o microsserviço de modelo próprio.';

/**
 * Provedor padrão do Minders.
 *
 * Roda em qualquer máquina, sem chave de API, sem GPU e sem FFmpeg obrigatório.
 * O que ele entrega é verificação de PROCEDÊNCIA: o arquivo saiu de uma câmera
 * ou foi produzido/reprocessado por software? Essa pergunta cobre a maior parte
 * dos casos reais de golpe, e o resultado sempre vem acompanhado do aviso acima.
 */
@Injectable()
export class BaselineProvider implements DetectionProvider {
  readonly name = 'baseline';
  readonly version = '1.0.0';

  constructor(@Inject(CONFIG) private readonly config: AppConfig) {}

  isAvailable(): boolean {
    return true;
  }

  async analyze(input: DetectionInput): Promise<DetectionResult> {
    const startedAt = Date.now();
    const buffer = await readFile(input.filePath);

    let report = inspectContainer(buffer);
    report = await enrichWithFfprobe(report, input.filePath, this.config.detection.ffprobePath);

    const analysis = analyzeReport(report);

    return {
      engine: this.name,
      engineVersion: this.version,
      verdict: analysis.verdict,
      score: analysis.score,
      confidence: analysis.confidence,
      summary: analysis.summary,
      risk: analysis.risk,
      signals: analysis.signals,
      media: {
        format: report.format,
        kind: report.kind,
        durationSec: report.durationSec,
        sizeBytes: report.sizeBytes,
        sha256: input.sha256,
        tracks: report.tracks.map((t) => `${t.type}${t.codec ? `:${t.codec}` : ''}`),
      },
      trainedModel: false,
      disclaimer: BASELINE_DISCLAIMER,
      durationMs: Date.now() - startedAt,
    };
  }
}
