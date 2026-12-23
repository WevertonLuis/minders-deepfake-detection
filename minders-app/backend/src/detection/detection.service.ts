import { Inject, Injectable, Logger } from '@nestjs/common';
import { AppConfig, CONFIG } from '../config/configuration';
import { BaselineProvider } from './providers/baseline.provider';
import { HiveProvider } from './providers/hive.provider';
import { SensityProvider } from './providers/sensity.provider';
import { DetectionInput, DetectionProvider, DetectionResult } from './providers/types';

/**
 * Seleciona o provedor de detecção e garante que sempre exista resposta.
 *
 * Ordem: o provedor pedido em DETECTION_PROVIDER, se estiver disponível;
 * caso contrário, o baseline. Se o provedor externo falhar no meio da análise,
 * cai para o baseline e registra o motivo — a verificação nunca morre por
 * indisponibilidade de terceiro.
 */
@Injectable()
export class DetectionService {
  private readonly logger = new Logger(DetectionService.name);
  private readonly providers: Record<string, DetectionProvider>;

  constructor(
    @Inject(CONFIG) private readonly config: AppConfig,
    private readonly baseline: BaselineProvider,
    private readonly hive: HiveProvider,
    private readonly sensity: SensityProvider,
  ) {
    this.providers = {
      baseline: this.baseline,
      hive: this.hive,
      sensity: this.sensity,
    };
  }

  activeProvider(): DetectionProvider {
    const requested = this.providers[this.config.detection.provider];
    if (requested?.isAvailable()) return requested;
    if (requested && requested !== this.baseline) {
      this.logger.warn(
        `Provedor "${this.config.detection.provider}" pedido mas sem chave configurada. Usando o baseline.`,
      );
    }
    return this.baseline;
  }

  async analyze(input: DetectionInput): Promise<DetectionResult> {
    const provider = this.activeProvider();
    try {
      return await provider.analyze(input);
    } catch (error) {
      if (provider === this.baseline) throw error;
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Provedor ${provider.name} falhou (${message}). Caindo para o baseline.`);
      const result = await this.baseline.analyze(input);
      return {
        ...result,
        disclaimer: `${result.disclaimer} O provedor ${provider.name} não respondeu nesta análise.`,
      };
    }
  }
}
