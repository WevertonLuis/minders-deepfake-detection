import { Inject, Injectable } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { AppConfig, CONFIG } from '../../config/configuration';
import { Signal, Verdict } from '../signals';
import { DetectionInput, DetectionProvider, DetectionResult } from './types';

/**
 * Provedor Sensity AI.
 *
 * Mesmo contrato do HiveProvider: inativo sem SENSITY_API_KEY. O endpoint é
 * configurável porque a Sensity libera rotas diferentes por contrato — o padrão
 * abaixo segue a rota de análise síncrona de arquivo.
 */
@Injectable()
export class SensityProvider implements DetectionProvider {
  readonly name = 'sensity';
  readonly version = 'api-v1';
  private readonly endpoint = process.env.SENSITY_ENDPOINT ?? 'https://api.sensity.ai/v1/deepfake-detection';

  constructor(@Inject(CONFIG) private readonly config: AppConfig) {}

  isAvailable(): boolean {
    return Boolean(this.config.detection.sensityApiKey);
  }

  async analyze(input: DetectionInput): Promise<DetectionResult> {
    const startedAt = Date.now();
    const buffer = await readFile(input.filePath);

    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(buffer)], { type: input.mimeType }), input.originalName);

    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.config.detection.sensityApiKey}` },
      body: form,
      signal: AbortSignal.timeout(180000),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`Sensity respondeu ${response.status}: ${text.slice(0, 300)}`);
    }

    const payload = (await response.json()) as any;
    const raw = Number(payload?.score ?? payload?.result?.score ?? payload?.probability ?? 0);
    const score = Math.round((raw > 1 ? raw : raw * 100));
    const verdict: Verdict = score >= 65 ? 'SYNTHETIC_DETECTED' : score >= 35 ? 'INCONCLUSIVE' : 'AUTHENTIC';
    const kind = input.mimeType.startsWith('audio') ? 'audio' : 'video';

    const signals: Signal[] = [
      {
        id: 'sensity_score',
        label: 'Pontuação do modelo de detecção',
        technical: 'Probabilidade de manipulação devolvida pela API da Sensity AI.',
        value: String(score),
        weight: 100,
        suspicion: score / 100,
        evaluated: true,
      },
    ];

    return {
      engine: this.name,
      engineVersion: this.version,
      verdict,
      score,
      confidence: 90,
      summary:
        verdict === 'SYNTHETIC_DETECTED'
          ? 'O modelo de detecção identificou manipulação sintética neste conteúdo.'
          : verdict === 'INCONCLUSIVE'
            ? 'O modelo encontrou indícios parciais. O resultado não é conclusivo.'
            : 'O modelo não encontrou indícios de manipulação sintética.',
      risk:
        verdict === 'SYNTHETIC_DETECTED'
          ? {
              label: kind === 'audio' ? 'Clonagem de voz' : 'Uso indevido de imagem',
              text: 'Confirme a origem por um canal direto antes de agir ou compartilhar.',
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
      disclaimer: 'Veredito produzido por modelo treinado de terceiros (Sensity AI).',
      durationMs: Date.now() - startedAt,
    };
  }
}
