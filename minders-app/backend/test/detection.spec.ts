import { describe, expect, it } from 'vitest';
import { detectFormat, inspectContainer } from '../src/detection/media/container-inspector';
import { analyzeReport, scoreSignals } from '../src/detection/signals';
// @ts-expect-error fixtures são JS puro, sem tipos
import { cameraOriginalMp4, realRecordingWav, reencodedMp4, syntheticVoiceWav } from './fixtures.mjs';

describe('inspetor de container', () => {
  it('reconhece os formatos pelos bytes iniciais', () => {
    expect(detectFormat(cameraOriginalMp4())).toBe('mp4');
    expect(detectFormat(syntheticVoiceWav())).toBe('wav');
    expect(detectFormat(Buffer.from('nada disso'))).toBe('unknown');
  });

  it('lê data, faixas e marcas de aparelho de um arquivo de celular', () => {
    const report = inspectContainer(cameraOriginalMp4());

    expect(report.kind).toBe('video');
    expect(report.creationTime?.getUTCFullYear()).toBe(2026);
    expect(report.tracks.map((t) => t.type).sort()).toEqual(['audio', 'video']);
    expect(report.deviceTags.length).toBeGreaterThan(0);
    expect(report.faststart).toBe(false); // moov depois do mdat
    expect(report.durationSec).toBeCloseTo(12.5, 1);
  });

  it('percebe quando a data foi zerada e o arquivo virou faststart', () => {
    const report = inspectContainer(reencodedMp4());

    expect(report.creationTime).toBeNull();
    expect(report.faststart).toBe(true);
    expect(report.encoder).toContain('Lavf');
    expect(report.tracks.some((t) => t.type === 'audio')).toBe(false);
  });

  it('calcula estatística de PCM a partir das amostras do WAV', () => {
    const sintetico = inspectContainer(syntheticVoiceWav());
    const real = inspectContainer(realRecordingWav());

    expect(sintetico.pcm).not.toBeNull();
    expect(real.pcm).not.toBeNull();

    // silêncio digital absoluto só existe no arquivo gerado
    expect(sintetico.pcm!.digitalSilenceRatio).toBeGreaterThan(0.3);
    expect(real.pcm!.digitalSilenceRatio).toBe(0);

    // a gravação real tem piso de ruído mensurável e desvio DC
    expect(real.pcm!.noiseFloorDb).toBeGreaterThan(-60);
    expect(sintetico.pcm!.noiseFloorDb).toBeLessThan(-100);
    expect(Math.abs(real.pcm!.dcOffset)).toBeGreaterThan(0.0005);
  });
});

describe('motor de pontuação', () => {
  it('aprova um arquivo com procedência intacta', () => {
    const analysis = analyzeReport(inspectContainer(cameraOriginalMp4()));

    expect(analysis.verdict).toBe('AUTHENTIC');
    expect(analysis.score).toBeLessThan(30);
    expect(analysis.risk).toBeNull();
  });

  it('aponta vídeo reprocessado por software', () => {
    const analysis = analyzeReport(inspectContainer(reencodedMp4()));

    expect(analysis.verdict).toBe('SYNTHETIC_DETECTED');
    expect(analysis.score).toBeGreaterThanOrEqual(60);
    expect(analysis.risk?.label).toBe('Uso indevido de imagem');
  });

  it('separa voz sintetizada de gravação real', () => {
    const sintetico = analyzeReport(inspectContainer(syntheticVoiceWav()));
    const real = analyzeReport(inspectContainer(realRecordingWav()));

    expect(sintetico.verdict).toBe('SYNTHETIC_DETECTED');
    expect(sintetico.risk?.label).toBe('Clonagem de voz');
    expect(real.verdict).toBe('AUTHENTIC');
    expect(sintetico.score).toBeGreaterThan(real.score + 30);
  });

  it('não inventa evidência quando não consegue medir nada', () => {
    const analysis = analyzeReport(inspectContainer(Buffer.from('arquivo irreconhecível')));

    // sem sinais avaliáveis, a nota fica neutra e a confiança despenca
    expect(analysis.confidence).toBeLessThan(45);
    expect(analysis.verdict).not.toBe('SYNTHETIC_DETECTED');
  });

  it('reduz a confiança conforme cai a cobertura dos sinais', () => {
    const completo = scoreSignals([
      { id: 'a', label: '', technical: '', value: '', weight: 50, suspicion: 0.2, evaluated: true },
      { id: 'b', label: '', technical: '', value: '', weight: 50, suspicion: 0.2, evaluated: true },
    ]);
    const parcial = scoreSignals([
      { id: 'a', label: '', technical: '', value: '', weight: 50, suspicion: 0.2, evaluated: true },
      { id: 'b', label: '', technical: '', value: '', weight: 50, suspicion: 0, evaluated: false },
    ]);

    expect(completo.score).toBe(parcial.score); // a nota olha só o que foi medido
    expect(completo.confidence).toBeGreaterThan(parcial.confidence);
  });
});
