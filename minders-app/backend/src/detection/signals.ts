import { ContainerReport } from './media/container-inspector';

/**
 * Motor de pontuação do provedor baseline.
 *
 * Cada sinal é um fato observável no arquivo, com um peso e um grau de suspeita
 * entre 0 e 1. A nota final é a soma ponderada apenas dos sinais que puderam ser
 * avaliados — o que não deu para medir reduz a CONFIANÇA em vez de inventar
 * evidência. Essa separação entre "nota" e "confiança" é o que mantém o laudo
 * honesto quando o arquivo não entrega informação suficiente.
 */

export type Verdict = 'AUTHENTIC' | 'INCONCLUSIVE' | 'SYNTHETIC_DETECTED';

export interface Signal {
  id: string;
  /** descrição em linguagem simples, exibida ao usuário comum */
  label: string;
  /** detalhe técnico, exibido no relatório Premium */
  technical: string;
  /** valor observado no arquivo */
  value: string;
  weight: number;
  /** 0 = nada suspeito, 1 = fortemente suspeito */
  suspicion: number;
  evaluated: boolean;
}

export interface BaselineAnalysis {
  score: number;
  confidence: number;
  verdict: Verdict;
  signals: Signal[];
  summary: string;
  risk: { label: string; text: string } | null;
}

/** Ferramentas de síntese/geração: presença é evidência forte de mídia criada por IA. */
const SYNTHESIS_TOOLS = [
  'ElevenLabs', 'Coqui', 'Bark', 'Tacotron', 'RVC', 'so-vits',
  'HeyGen', 'Synthesia', 'D-ID', 'Runway', 'Pika', 'Sora',
];
/** Bibliotecas de reencode: aparecem em quase todo pipeline automatizado. */
const REENCODERS = ['Lavf', 'libavformat', 'Lavc', 'FFmpeg', 'ffmpeg', 'MoviePy', 'moviepy', 'HandBrake', 'GStreamer', 'VLC'];
/** Editores de consumo: indicam pós-produção humana, não necessariamente IA. */
const EDITORS = ['CapCut', 'InShot', 'Kinemaster', 'FilmoraGo', 'Canva', 'Adobe', 'Premiere', 'After Effects', 'DaVinci', 'Shotcut', 'OpenShot', 'Vegas'];
/** Assinaturas nativas de aparelho: indicam arquivo original de câmera. */
const NATIVE_DEVICES = ['iPhone', 'iPad', 'Android', 'GoPro', 'Canon', 'NIKON', 'SONY', 'samsung', 'com.apple', 'com.android'];

function matches(haystack: string | null, needles: string[]): boolean {
  if (!haystack) return false;
  return needles.some((n) => haystack.includes(n));
}

function signal(
  id: string,
  label: string,
  technical: string,
  value: string,
  weight: number,
  suspicion: number,
  evaluated = true,
): Signal {
  return { id, label, technical, value, weight, suspicion, evaluated };
}

export function buildSignals(report: ContainerReport): Signal[] {
  const signals: Signal[] = [];
  const isMp4 = report.format === 'mp4' || report.format === 'mov';

  /* 1. Data de criação no container ------------------------------------ */
  if (isMp4) {
    const has = report.creationTime !== null;
    signals.push(
      signal(
        'metadata_creation',
        has ? 'O arquivo guarda a data em que foi gravado' : 'A data de gravação foi apagada do arquivo',
        'Átomo mvhd: campo creation_time. Zerado ou fora de faixa indica container reescrito por ferramenta de edição ou de geração.',
        has ? report.creationTime!.toISOString() : 'ausente/zerada',
        18,
        has ? 0.05 : 0.9,
      ),
    );
  } else {
    signals.push(
      signal(
        'metadata_creation',
        'Data de gravação não se aplica a este formato',
        'Containers Ogg, WAV e MP3 não carregam creation_time padronizado.',
        'não aplicável',
        18,
        0,
        false,
      ),
    );
  }

  /* 2. Assinatura do software que escreveu o arquivo -------------------- */
  const encoder = report.encoder;
  let encoderSuspicion: number;
  let encoderNote: string;
  if (matches(encoder, SYNTHESIS_TOOLS)) {
    encoderSuspicion = 1;
    encoderNote = 'Assinatura de ferramenta de geração de mídia sintética.';
  } else if (matches(encoder, REENCODERS)) {
    encoderSuspicion = 0.65;
    encoderNote = 'Biblioteca de reencode automatizado: o arquivo não saiu direto de uma câmera.';
  } else if (matches(encoder, EDITORS)) {
    encoderSuspicion = 0.5;
    encoderNote = 'Editor de vídeo de consumo: houve pós-produção.';
  } else if (matches(encoder, NATIVE_DEVICES)) {
    encoderSuspicion = 0.05;
    encoderNote = 'Assinatura nativa de aparelho de captura.';
  } else {
    encoderSuspicion = 0.35;
    encoderNote = 'Nenhuma assinatura de software reconhecida no container.';
  }
  signals.push(
    signal(
      'encoder_signature',
      encoderSuspicion >= 0.65
        ? 'O arquivo foi gerado ou reprocessado por software'
        : encoderSuspicion <= 0.1
          ? 'O arquivo tem assinatura de aparelho de captura'
          : 'A origem do arquivo não pôde ser confirmada',
      encoderNote,
      encoder ?? 'não informado',
      22,
      encoderSuspicion,
      // sem container reconhecido não há metadado confiável para interpretar:
      // varrer strings soltas do arquivo não é evidência de nada
      report.format !== 'unknown',
    ),
  );

  /* 3. Marcas de aparelho ---------------------------------------------- */
  // Só containers de vídeo carregam tags de fabricante. Cobrar isso de um WAV
  // ou MP3 seria contar como suspeita algo que o formato nunca teve.
  const deviceTagsApply = isMp4 || report.format === 'webm';
  const hasDevice = report.deviceTags.length > 0;
  signals.push(
    signal(
      'device_signature',
      !deviceTagsApply
        ? 'Marcas de aparelho não se aplicam a este formato'
        : hasDevice
          ? 'O arquivo mantém as marcas do aparelho que gravou'
          : 'O arquivo não traz marcas do aparelho de origem',
      'Tags de fabricante (com.apple.quicktime.*, com.android.*) são preservadas na captura e removidas na maioria dos reencodes. Containers de áudio puro não carregam esse tipo de tag.',
      !deviceTagsApply ? 'não aplicável' : hasDevice ? report.deviceTags.join(', ') : 'nenhuma',
      12,
      hasDevice ? 0.05 : 0.6,
      deviceTagsApply,
    ),
  );

  /* 4. Layout do container --------------------------------------------- */
  if (report.faststart !== null) {
    signals.push(
      signal(
        'container_layout',
        report.faststart ? 'O arquivo foi preparado para tocar na web' : 'O arquivo tem a organização típica de gravação original',
        'Posição do átomo moov em relação ao mdat. moov antes do mdat (faststart) é resultado de exportação/remux, não de captura.',
        report.faststart ? 'moov antes do mdat (faststart)' : 'moov depois do mdat',
        8,
        report.faststart ? 0.55 : 0.1,
      ),
    );
  } else {
    signals.push(
      signal('container_layout', 'Organização interna não avaliada', 'Layout moov/mdat só existe em containers ISO-BMFF.', 'não aplicável', 8, 0, false),
    );
  }

  /* 5. Composição de faixas -------------------------------------------- */
  const hasVideo = report.tracks.some((t) => t.type === 'video');
  const hasAudio = report.tracks.some((t) => t.type === 'audio');
  if (report.tracks.length > 0) {
    let suspicion = 0.15;
    let label = 'A combinação de imagem e som é a esperada';
    if (hasVideo && !hasAudio) {
      suspicion = 0.6;
      label = 'O vídeo não tem faixa de áudio';
    } else if (!hasVideo && hasAudio && (report.format === 'mp4' || report.format === 'mov')) {
      suspicion = 0.3;
      label = 'Container de vídeo carregando só áudio';
    }
    signals.push(
      signal(
        'track_shape',
        label,
        'Exportações de troca de rosto frequentemente descartam a faixa de áudio original.',
        report.tracks.map((t) => `${t.type}${t.codec ? `:${t.codec}` : ''}`).join(' + ') || 'nenhuma',
        10,
        suspicion,
      ),
    );
  } else {
    signals.push(signal('track_shape', 'Faixas não identificadas', 'Não foi possível enumerar as faixas do container.', 'desconhecido', 10, 0, false));
  }

  /* 6-8. Sinais de áudio (somente PCM legível) -------------------------- */
  const pcm = report.pcm;
  if (pcm) {
    const nf = pcm.noiseFloorDb;
    const noiseSuspicion = nf < -75 ? 0.9 : nf < -60 ? 0.5 : 0.1;
    signals.push(
      signal(
        'audio_noise_floor',
        noiseSuspicion >= 0.9
          ? 'O áudio não tem ruído de ambiente'
          : noiseSuspicion >= 0.5
            ? 'O áudio tem pouco ruído de ambiente'
            : 'O áudio tem ruído de ambiente compatível com gravação real',
        'Piso de ruído medido como média RMS das janelas mais silenciosas. Captação real raramente fica abaixo de -70 dBFS; voz sintetizada costuma nascer em silêncio digital absoluto.',
        `${nf} dBFS`,
        30,
        noiseSuspicion,
      ),
    );

    const digital = pcm.digitalSilenceRatio;
    signals.push(
      signal(
        'audio_absolute_silence',
        digital > 0.05
          ? 'Há trechos de silêncio absoluto, que não existem em gravação real'
          : 'As pausas do áudio têm o ruído de uma gravação real',
        'Fração de janelas com RMS exatamente zero. Microfone real sempre capta algo; silêncio matematicamente perfeito aparece quando o áudio é montado ou sintetizado.',
        `${(digital * 100).toFixed(1)}% das janelas`,
        18,
        digital > 0.05 ? 0.9 : digital > 0.005 ? 0.45 : 0.05,
      ),
    );

    const dc = Math.abs(pcm.dcOffset);
    signals.push(
      signal(
        'audio_dc_offset',
        dc < 0.00005 ? 'O áudio está perfeitamente centrado' : 'O áudio tem o leve desvio de uma captação real',
        'Offset DC médio. Microfones reais introduzem pequeno desvio do zero; sinal gerado costuma sair matematicamente centrado.',
        dc.toFixed(6),
        8,
        dc < 0.00005 ? 0.7 : 0.15,
      ),
    );

    signals.push(
      signal(
        'audio_clipping',
        pcm.clippingRatio > 0.01 ? 'O áudio passou por normalização forte' : 'O nível do áudio está dentro do esperado',
        'Fração de amostras no teto da escala. Exportações automatizadas costumam normalizar o volume ao máximo.',
        `${(pcm.clippingRatio * 100).toFixed(3)}%`,
        6,
        pcm.clippingRatio > 0.01 ? 0.4 : 0.1,
      ),
    );
  } else {
    signals.push(
      signal(
        'audio_noise_floor',
        'O som não pôde ser medido neste formato',
        'Estatística de PCM exige áudio não comprimido (WAV) ou FFmpeg instalado para decodificar.',
        'não medido',
        30,
        0,
        false,
      ),
    );
    signals.push(
      signal(
        'audio_absolute_silence',
        'As pausas do áudio não puderam ser medidas',
        'Exige acesso às amostras PCM.',
        'não medido',
        18,
        0,
        false,
      ),
    );
  }

  return signals;
}

export function scoreSignals(signals: Signal[]): { score: number; confidence: number } {
  const evaluated = signals.filter((s) => s.evaluated);
  const totalWeight = signals.reduce((acc, s) => acc + s.weight, 0);
  const evaluatedWeight = evaluated.reduce((acc, s) => acc + s.weight, 0);

  if (evaluatedWeight === 0) return { score: 50, confidence: 10 };

  const weighted = evaluated.reduce((acc, s) => acc + s.weight * s.suspicion, 0);
  const score = Math.round((weighted / evaluatedWeight) * 100);
  const coverage = evaluatedWeight / totalWeight;
  const confidence = Math.round(35 + 60 * coverage);

  return { score: Math.min(100, Math.max(0, score)), confidence: Math.min(95, confidence) };
}

export function verdictFor(score: number): Verdict {
  if (score >= 60) return 'SYNTHETIC_DETECTED';
  if (score >= 30) return 'INCONCLUSIVE';
  return 'AUTHENTIC';
}

export function summarize(verdict: Verdict, signals: Signal[], kind: 'video' | 'audio' | 'unknown'): string {
  const top = [...signals]
    .filter((s) => s.evaluated && s.suspicion >= 0.5)
    .sort((a, b) => b.weight * b.suspicion - a.weight * a.suspicion)
    .slice(0, 2)
    .map((s) => s.label.toLowerCase());

  if (verdict === 'SYNTHETIC_DETECTED') {
    const motivo = top.length ? ` Os sinais mais fortes: ${top.join('; ')}.` : '';
    return `Este ${kind === 'audio' ? 'áudio' : 'arquivo'} tem marcas de geração ou reprocessamento por software.${motivo} Trate com desconfiança e confirme a origem antes de compartilhar.`;
  }
  if (verdict === 'INCONCLUSIVE') {
    const motivo = top.length ? ` Chamaram atenção: ${top.join('; ')}.` : '';
    return `A análise encontrou sinais mistos.${motivo} Não dá para afirmar que houve manipulação, mas também não dá para garantir que o arquivo é original.`;
  }
  return 'Não foram encontrados sinais de manipulação: os metadados estão íntegros e a estrutura do arquivo é compatível com uma gravação original.';
}

export function riskFor(verdict: Verdict, kind: 'video' | 'audio' | 'unknown'): { label: string; text: string } | null {
  if (verdict !== 'SYNTHETIC_DETECTED') return null;
  if (kind === 'audio') {
    return {
      label: 'Clonagem de voz',
      text: 'Áudio com marcas de geração por software é o formato mais usado no golpe do "número novo", em que a voz de um familiar pede uma transferência urgente. Ligue para o número antigo antes de enviar qualquer valor.',
    };
  }
  return {
    label: 'Uso indevido de imagem',
    text: 'Vídeos reprocessados por software são usados para colocar o rosto de pessoas conhecidas anunciando investimentos ou promoções que não existem. Confirme na fonte oficial antes de acreditar ou repassar.',
  };
}

export function analyzeReport(report: ContainerReport): BaselineAnalysis {
  const signals = buildSignals(report);
  const { score, confidence } = scoreSignals(signals);
  const verdict = verdictFor(score);
  return {
    score,
    confidence,
    verdict,
    signals,
    summary: summarize(verdict, signals, report.kind),
    risk: riskFor(verdict, report.kind),
  };
}
