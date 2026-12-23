/**
 * Teste de ponta a ponta da API do Minders.
 *
 * Sobe o servidor compilado de verdade (banco, fila, storage e motor de
 * detecção reais), fala com ele por HTTP e confere o fluxo completo:
 * cadastro -> envio de mídia -> fila -> laudo -> histórico -> cota -> Premium.
 *
 * Uso: npm run build && node test/e2e.mjs
 */
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFixtures } from './fixtures.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const PORT = 3999;
const BASE = `http://127.0.0.1:${PORT}`;

let passed = 0;
let failed = 0;

function check(description, condition, detail = '') {
  if (condition) {
    passed++;
    console.log(`  ok   ${description}`);
  } else {
    failed++;
    console.log(`  FALHOU ${description}${detail ? ` -> ${detail}` : ''}`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

async function api(path, { method = 'GET', token, body, form } = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (body) headers['content-type'] = 'application/json';

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: form ?? (body ? JSON.stringify(body) : undefined),
  });

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data };
}

async function uploadFile(token, filePath, fileName, mimeType) {
  const form = new FormData();
  form.append('file', new Blob([readFileSync(filePath)], { type: mimeType }), fileName);
  return api('/verifications', { method: 'POST', token, form });
}

async function waitForResult(token, id, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const { data } = await api(`/verifications/${id}`, { token });
    if (data?.status === 'done' || data?.status === 'failed') return data;
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(`Tempo esgotado esperando a verificação ${id}`);
}

async function waitForServer(timeoutMs = 40000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BASE}/health`);
      if (response.ok) return await response.json();
    } catch {
      /* ainda subindo */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('O servidor não respondeu a tempo.');
}

/* ------------------------------------------------------------------ */

const dataDir = join(here, 'tmp', 'e2e');
rmSync(dataDir, { recursive: true, force: true });

const files = writeFixtures();

const server = spawn(process.execPath, [join(root, 'dist', 'main.js')], {
  cwd: root,
  env: {
    ...process.env,
    NODE_ENV: 'test',
    PORT: String(PORT),
    PGLITE_DIR: join(dataDir, 'pgdata'),
    STORAGE_DIR: join(dataDir, 'uploads'),
    FREE_MONTHLY_LIMIT: '3',
    JWT_ACCESS_SECRET: 'e2e-access',
    JWT_REFRESH_SECRET: 'e2e-refresh',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

const serverLog = [];
server.stdout.on('data', (chunk) => serverLog.push(chunk.toString()));
server.stderr.on('data', (chunk) => serverLog.push(chunk.toString()));

let exitCode = 0;
try {
  const health = await waitForServer();

  section('Saúde da API');
  check('responde /health com status ok', health.status === 'ok', JSON.stringify(health));
  check('banco conectado', health.database.status === 'up', health.database.driver);
  check('fila ativa', Boolean(health.queue.driver), JSON.stringify(health.queue));
  check('motor de detecção carregado', health.detection.provider === 'baseline');

  section('Cadastro e autenticação');
  const email = `banca+${Date.now()}@minders.app`;
  const registered = await api('/auth/register', {
    method: 'POST',
    body: { email, name: 'Banca Avaliadora', password: 'senha-forte-123' },
  });
  check('cadastro devolve 201', registered.status === 201, JSON.stringify(registered.data).slice(0, 200));
  const token = registered.data?.accessToken;
  check('recebeu token de acesso', typeof token === 'string' && token.length > 20);
  check('recebeu refresh token', typeof registered.data?.refreshToken === 'string');
  check('usuário começa no plano gratuito', registered.data?.user?.plan === 'free');

  const wrongLogin = await api('/auth/login', { method: 'POST', body: { email, password: 'senha-errada' } });
  check('senha errada é recusada com 401', wrongLogin.status === 401);

  const refreshed = await api('/auth/refresh', {
    method: 'POST',
    body: { refreshToken: registered.data.refreshToken },
  });
  check('refresh emite novo par de tokens', refreshed.status === 200 && Boolean(refreshed.data?.accessToken));

  const reuse = await api('/auth/refresh', {
    method: 'POST',
    body: { refreshToken: registered.data.refreshToken },
  });
  check('refresh token usado não vale de novo (rotação)', reuse.status === 401);

  const semToken = await api('/verifications');
  check('rota protegida recusa acesso sem token', semToken.status === 401);

  section('Cota mensal do plano gratuito');
  const quota = await api('/verifications/quota', { token });
  check('cota inicial é 3 de 3', quota.data?.remaining === 3 && quota.data?.limit === 3, JSON.stringify(quota.data));

  section('Verificação 1: vídeo reprocessado por software');
  const up1 = await uploadFile(token, files.reencoded, 'video-reprocessado.mp4', 'video/mp4');
  check('upload aceito com 202 (processamento assíncrono)', up1.status === 202, JSON.stringify(up1.data));
  check('devolveu id para consulta', typeof up1.data?.id === 'string');

  const result1 = await waitForResult(token, up1.data.id);
  check('análise concluiu', result1.status === 'done', result1.error ?? '');
  check(
    'veredito: conteúdo sintético detectado',
    result1.result?.verdict === 'SYNTHETIC_DETECTED',
    `${result1.result?.verdict} score=${result1.result?.score}`,
  );
  check('trouxe risco associado', Boolean(result1.result?.risk?.label), result1.result?.risk?.label);
  check('resumo em linguagem simples', (result1.result?.summary ?? '').length > 40);
  check('laudo técnico bloqueado no plano gratuito', result1.result?.signals === null && result1.result?.premiumLocked === true);
  check('deixa claro que não é modelo treinado', result1.result?.trainedModel === false);
  check('traz o aviso sobre o alcance da análise', (result1.result?.disclaimer ?? '').includes('baseline'));

  section('Verificação 2: gravação original de celular');
  const up2 = await uploadFile(token, files.cameraOriginal, 'gravacao-celular.mp4', 'video/mp4');
  const result2 = await waitForResult(token, up2.data.id);
  check(
    'veredito: conteúdo autêntico',
    result2.result?.verdict === 'AUTHENTIC',
    `${result2.result?.verdict} score=${result2.result?.score}`,
  );
  check('não aponta risco em arquivo íntegro', result2.result?.risk === null);

  section('Verificação 3: áudio de voz sintetizada');
  const up3 = await uploadFile(token, files.syntheticVoice, 'voz-sintetica.wav', 'audio/wav');
  const result3 = await waitForResult(token, up3.data.id);
  check('veredito: conteúdo sintético detectado', result3.result?.verdict === 'SYNTHETIC_DETECTED', String(result3.result?.score));
  check('classificado como áudio', result3.kind === 'audio');
  check('risco de clonagem de voz', result3.result?.risk?.label === 'Clonagem de voz');

  section('Limite do plano gratuito');
  const quotaDepois = await api('/verifications/quota', { token });
  check('cota do mes zerada apos 3 verificacoes', quotaDepois.data?.remaining === 0, JSON.stringify(quotaDepois.data));

  const bloqueado = await uploadFile(token, files.realRecording, 'audio-gravado.wav', 'audio/wav');
  check('4ª verificação é barrada com 403', bloqueado.status === 403, JSON.stringify(bloqueado.data).slice(0, 160));
  check('erro identifica o limite de cota', bloqueado.data?.error === 'QUOTA_EXCEEDED');

  section('Histórico');
  const historico = await api('/verifications?limit=10', { token });
  check('lista as 3 verificações', historico.data?.items?.length === 3, String(historico.data?.items?.length));
  check('ordem cronológica inversa', historico.data?.items?.[0]?.id === up3.data.id);
  check('cada item traz veredito e título', Boolean(historico.data?.items?.[0]?.result?.verdict && historico.data?.items?.[0]?.title));

  const deOutro = await api('/verifications/00000000-0000-0000-0000-000000000000', { token });
  check('não entrega verificação de outra conta', deOutro.status === 404);

  section('Links');
  const social = await api('/verifications/link', {
    method: 'POST',
    token,
    body: { url: 'https://www.instagram.com/reel/CxT9d21/' },
  });
  check('explica que link de rede social não é o arquivo', social.status === 403 || social.status === 400, JSON.stringify(social.data).slice(0, 160));

  const interno = await api('/verifications/link', {
    method: 'POST',
    token,
    body: { url: 'http://127.0.0.1:3999/health' },
  });
  check('bloqueia endereço interno (proteção SSRF)', interno.status === 403 || interno.status === 400, JSON.stringify(interno.data).slice(0, 160));

  section('Premium');
  const trial = await api('/subscriptions/trial', { method: 'POST', token });
  check('teste grátis de 7 dias ativado', trial.status === 201 && trial.data?.plan === 'premium', JSON.stringify(trial.data));

  const premiumQuota = await api('/verifications/quota', { token });
  check('premium fica sem limite mensal', premiumQuota.data?.remaining === null && premiumQuota.data?.limit === null);

  const laudo = await api(`/verifications/${up1.data.id}`, { token });
  check('laudo técnico liberado', Array.isArray(laudo.data?.result?.signals) && laudo.data.result.signals.length > 0);
  check('laudo não fica mais marcado como bloqueado', laudo.data?.result?.premiumLocked === false);
  const sinal = laudo.data?.result?.signals?.[0];
  check('cada sinal traz peso, valor e explicação técnica', Boolean(sinal?.id && sinal?.technical && sinal?.value !== undefined && typeof sinal?.weight === 'number'));

  const depoisDoTrial = await uploadFile(token, files.realRecording, 'audio-gravado.wav', 'audio/wav');
  check('premium volta a poder verificar', depoisDoTrial.status === 202, JSON.stringify(depoisDoTrial.data).slice(0, 160));
  const result4 = await waitForResult(token, depoisDoTrial.data.id);
  check('gravação real de áudio é classificada como autêntica', result4.result?.verdict === 'AUTHENTIC', String(result4.result?.score));

  section('Resumo dos vereditos');
  for (const [nome, r] of [
    ['vídeo reprocessado', result1],
    ['gravação de celular', result2],
    ['voz sintetizada', result3],
    ['áudio gravado', result4],
  ]) {
    console.log(
      `  ${nome.padEnd(22)} ${String(r.result?.verdict).padEnd(20)} nota=${String(r.result?.score).padStart(3)}  confiança=${String(r.result?.confidence).padStart(3)}  ${r.result?.durationMs}ms`,
    );
  }
} catch (error) {
  failed++;
  console.error('\nErro durante o teste:', error.message);
  console.error(serverLog.join('').slice(-2000));
} finally {
  server.kill();
}

console.log(`\n${passed} verificações passaram, ${failed} falharam.`);
if (failed > 0) {
  console.log('\n--- log do servidor ---');
  console.log(serverLog.join('').slice(-3000));
  exitCode = 1;
}
process.exit(exitCode);
