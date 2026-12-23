import { Signal, Verdict } from '../signals';

export interface DetectionInput {
  filePath: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
}

export interface DetectionMedia {
  format: string;
  kind: 'video' | 'audio' | 'unknown';
  durationSec: number | null;
  sizeBytes: number;
  sha256: string;
  tracks: string[];
}

export interface DetectionResult {
  engine: string;
  engineVersion: string;
  verdict: Verdict;
  /** 0..100 = probabilidade de manipulação */
  score: number;
  /** 0..100 = o quanto a própria análise se sustenta */
  confidence: number;
  summary: string;
  risk: { label: string; text: string } | null;
  signals: Signal[];
  media: DetectionMedia;
  /** true apenas quando o veredito vem de um modelo treinado de deepfake */
  trainedModel: boolean;
  disclaimer: string;
  durationMs: number;
}

export interface DetectionProvider {
  readonly name: string;
  readonly version: string;
  /** false quando falta chave/configuração; o serviço cai para o baseline */
  isAvailable(): boolean;
  analyze(input: DetectionInput): Promise<DetectionResult>;
}
