import { BadRequestException } from '@nestjs/common';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export interface DownloadedMedia {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
  finalUrl: string;
}

/**
 * Baixa mídia a partir de um link informado pelo usuário.
 *
 * Duas preocupações comandam este arquivo:
 *
 * 1. SSRF. O usuário escolhe a URL, então o servidor não pode ser usado para
 *    alcançar a rede interna. Cada salto de redirecionamento é resolvido por DNS
 *    e rejeitado se apontar para faixa privada, loopback ou link-local.
 *
 * 2. Honestidade sobre o que dá para baixar. Links de Instagram, TikTok ou
 *    YouTube devolvem uma página HTML, não o arquivo. Em vez de fingir que
 *    analisou, a API responde explicando que aquele link precisa do arquivo.
 */

const PRIVATE_V4 = [
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^0\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
];

const SOCIAL_HOSTS = [
  'instagram.com', 'facebook.com', 'fb.watch', 'tiktok.com', 'youtube.com',
  'youtu.be', 'x.com', 'twitter.com', 'kwai.com', 'threads.net',
];

function isPrivateAddress(address: string): boolean {
  if (isIP(address) === 6) {
    const normalized = address.toLowerCase();
    if (normalized === '::1' || normalized.startsWith('fc') || normalized.startsWith('fd') || normalized.startsWith('fe80')) {
      return true;
    }
    // IPv6 que encapsula IPv4 (::ffff:10.0.0.1)
    const mapped = normalized.split(':').pop();
    if (mapped && isIP(mapped) === 4) return PRIVATE_V4.some((re) => re.test(mapped));
    return false;
  }
  return PRIVATE_V4.some((re) => re.test(address));
}

async function assertPublicHost(url: URL): Promise<void> {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new BadRequestException('Só aceitamos links http ou https.');
  }
  const host = url.hostname;
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new BadRequestException('Este endereço não pode ser acessado.');
  }

  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []);
  if (!addresses.length) throw new BadRequestException('Não conseguimos encontrar esse endereço.');
  if (addresses.some((a) => isPrivateAddress(a.address))) {
    throw new BadRequestException('Este endereço não pode ser acessado.');
  }
}

function fileNameFrom(url: URL, mimeType: string): string {
  const fromPath = url.pathname.split('/').filter(Boolean).pop();
  if (fromPath && /\.[a-z0-9]{2,5}$/i.test(fromPath)) return decodeURIComponent(fromPath);
  const extension = mimeType.includes('audio') ? 'm4a' : 'mp4';
  return `${url.hostname.replace(/^www\./, '')}-midia.${extension}`;
}

export async function downloadMedia(rawUrl: string, maxBytes: number): Promise<DownloadedMedia> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new BadRequestException('Link inválido.');
  }

  const bareHost = url.hostname.replace(/^www\./, '');
  if (SOCIAL_HOSTS.some((h) => bareHost === h || bareHost.endsWith(`.${h}`))) {
    throw new BadRequestException(
      'Links de redes sociais abrem uma página, não o arquivo de mídia. Baixe o vídeo ou áudio e envie o arquivo pelo botão de upload.',
    );
  }

  let currentUrl = url;
  for (let redirects = 0; redirects <= 3; redirects++) {
    await assertPublicHost(currentUrl);

    const response = await fetch(currentUrl, {
      redirect: 'manual',
      headers: { 'user-agent': 'MindersBot/1.0 (+verificacao-de-midia)' },
      signal: AbortSignal.timeout(30000),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) throw new BadRequestException('O link redireciona para lugar nenhum.');
      currentUrl = new URL(location, currentUrl);
      continue;
    }

    if (!response.ok) {
      throw new BadRequestException(`Não conseguimos baixar esse link (HTTP ${response.status}).`);
    }

    const mimeType = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (!mimeType.startsWith('video/') && !mimeType.startsWith('audio/') && mimeType !== 'application/octet-stream') {
      throw new BadRequestException(
        'Esse link não aponta para um arquivo de vídeo ou áudio. Envie o arquivo direto pelo botão de upload.',
      );
    }

    const declaredLength = Number(response.headers.get('content-length') ?? '0');
    if (declaredLength > maxBytes) {
      throw new BadRequestException(`O arquivo passa do limite de ${Math.round(maxBytes / 1048576)} MB.`);
    }

    const chunks: Buffer[] = [];
    let total = 0;
    const reader = response.body?.getReader();
    if (!reader) throw new BadRequestException('O link não devolveu conteúdo.');

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new BadRequestException(`O arquivo passa do limite de ${Math.round(maxBytes / 1048576)} MB.`);
      }
      chunks.push(Buffer.from(value));
    }

    return {
      buffer: Buffer.concat(chunks),
      mimeType: mimeType === 'application/octet-stream' ? 'video/mp4' : mimeType,
      fileName: fileNameFrom(currentUrl, mimeType),
      finalUrl: currentUrl.toString(),
    };
  }

  throw new BadRequestException('O link tem redirecionamentos demais.');
}
