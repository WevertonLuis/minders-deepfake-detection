import { Inject, Injectable, Logger } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { AppConfig, CONFIG } from '../../config/configuration';
import { Signal, Verdict } from '../signals';
import { DetectionInput, DetectionProvider, DetectionResult } from './types';

/**
 * Provedor Hive Moderation (Deepfake / AI-Generated Content Detection).
 *
 * Fica inativo enquanto HIVE_API_KEY não existir — nesse caso o DetectionService
 * usa o baseline. Com a chave configurada, o veredito passa a vir de um modelo
 * treinado e `trainedModel` vira true na resposta da API.
 *
 * O contrato de resposta da Hive evolui; os nomes de classe abaixo seguem o
 * padrão publicado ("deepfake", "ai_generated", "not_deepfake"). Se a conta usar
 * outro modelo, ajuste HIVE_POSITIVE_CLASSES no .env.
 */
@Injectable()
export class HiveProvider implements DetectionProvider {
  readonly name = 'hive';
  readonly version = 'api-v2';
  private readonly logger = new Logger(HiveProvider.name);
  private readonly endpoint = process.env.HIVE_ENDPOINT ?? 'https://api.thehive.ai/api/v2/task/sync';
  private readonly positiveClasses = (process.env.HIVE_POSITIVE_CLASSES ?? 'deepfake,ai_generated,synthetic')
    .split(',')
    .map((s) => s.trim().toLowerCase());

  constructor(@Inject(CONFIG) private readonly config: AppConfig) {}

  isAvailable(): boolean {
    return Boolean(this.config.detection.hiveApiKey);
  }

  async analyze(input: DetectionInput): Promise<DetectionResult> {
    const startedAt = Date.now();
    const buffer = await readFile(input.filePath);

    const form = new FormData();
    form.append('media', new Blob([new Uint8Array(buffer)], { type: input.mimeType }), input.originalName);

    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: { authorization: `token ${this.config.detection.hiveApiKey}` },
      body: form,
      signal: AbortSignal.timeout(120000),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`Hive respondeu ${response.status}: ${text.slice(0, 300)}`);
    }

    const payload = (await response.json()) as any;
    const classes: Array<{ class: string; score: number }> =
      payload?.status?.[0]?.response?.output?.[0]?.classes ?? [];

    if (!classes.length) {
      this.logger.warn('Resposta da Hive sem classes; verifique o modelo contratado.');
    }

    const positive = classes
      .filter((c) => this.positiveClasses.includes(String(c.class).toLowerCase()))
      .reduce((max, c) => Math.max(max, Number(c.score) || 0), 0);

    const score = Math.round(positive * 100);
    const verdict: Verdict = score >= 65 ? 'SYNTHETIC_DETECTED' : score >= 35 ? 'INCONCLUSIVE' : 'AUTHENTIC';

    const signals: Signal[] = classes.map((c) => ({
      id: `hive_${String(c.class).toLowerCase()}`,
      label: `Classe "${c.class}" avaliada pelo modelo`,
      technical: 'Pontuação bruta devolvida pelo modelo da Hive Moderation.',
      value: (Number(c.score) || 0).toFixed(4),
      weight: 100,
      suspicion: this.positiveClasses.includes(String(c.class).toLowerCase()) ? Number(c.score) || 0 : 0,
      evaluated: true,
    }));

    const kind = input.mimeType.startsWith('audio') ? 'audio' : 'video';

    return {
      engine: this.name,
      engineVersion: this.version,
      verdict,
      score,
      confidence: 90,
      summary:
        verdict === 'SYNTHETIC_DETECTED'
          ? 'O modelo de detecção identificou marcas de geração por inteligência artificial neste conteúdo.'
          : verdict === 'INCONCLUSIVE'
            ? 'O modelo encontrou indícios parciais de geração por IA. O resultado não é conclusivo.'
            : 'O modelo não encontrou marcas de geração por inteligência artificial.',
      risk:
        verdict === 'SYNTHETIC_DETECTED'
          ? {
              label: kind === 'audio' ? 'Clonagem de voz' : 'Uso indevido de imagem',
              text: 'Conteúdo sintético é usado em golpes de personificação. Confirme a origem por um canal direto antes de agir ou compartilhar.',
            }
          : null,
      signals,
      media: {
        format: input.mimeType,
        kind,
        durationSec: null,
        sizeBytes: input.sizeBytes,
        sha256: input.sha256,
        tracks: [],
      },
      trainedModel: true,
      disclaimer: 'Veredito produzido por modelo treinado de terceiros (Hive Moderation).',
      durationMs: Date.now() - startedAt,
    };
  }
}
