# Minders — aplicação funcional

Plataforma de verificação de procedência de vídeo e áudio. O usuário envia um
arquivo (ou um link direto de mídia), a análise roda de forma assíncrona e o app
devolve a **Etiqueta de Procedência** com o nível de confiança da análise.

Este repositório tem duas partes que funcionam de ponta a ponta:

```
minders-app/
  backend/   API NestJS + TypeScript  — auth, fila, storage, motor de detecção
  mobile/    App Expo (React Native)  — Home, Histórico, Onde checar, Premium
```

---

## Como rodar

Pré-requisito: **Node 20+** (testado no Node 24). Nada além disso — sem Python,
sem Docker, sem Redis, sem banco instalado.

### 1. API

```bash
cd backend
npm install
npm run start:dev
```

Sobe em `http://localhost:3333`. Confira com `curl http://localhost:3333/health`.

Na primeira execução o banco é criado sozinho em `backend/data/pgdata`.

### 2. App

```bash
cd mobile
npm install
npm start
```

Leia o QR Code com o **Expo Go** no celular. Para o celular alcançar a API da sua
máquina, informe o IP da máquina na mesma rede Wi-Fi:

```bash
# Windows: veja o IPv4 com "ipconfig"
set EXPO_PUBLIC_API_URL=http://192.168.0.10:3333 && npm start
```

No emulador Android o padrão `http://10.0.2.2:3333` já funciona. Para abrir no
navegador, `npm run web`.

---

## Testes

```bash
cd backend
npm test           # 9 testes do motor de detecção, com arquivos de mídia reais
npm run test:e2e   # sobe a API de verdade e roda 43 verificações por HTTP
```

O `test:e2e` cobre o caminho completo: cadastro, rotação de refresh token, envio
de mídia, fila, laudo, histórico, limite do plano gratuito, bloqueio de SSRF,
ativação do Premium e liberação do relatório técnico.

---

## Arquitetura

| Camada | Escolha | Por quê |
|---|---|---|
| App | Expo (React Native) + React Navigation + Zustand | Um código para Android e iOS, build por EAS sem precisar de Mac |
| API | NestJS + TypeScript | Mesma linguagem do app; roda com o Node que o Expo já exige |
| Banco | PostgreSQL — PGlite local, Supabase/Railway em produção | Mesmo SQL nos dois; migrar é trocar uma variável de ambiente |
| Fila | Em memória, BullMQ quando há `REDIS_URL` | Análise não pode bloquear a requisição HTTP |
| Storage | Disco local, com retenção de 24h | Custo e privacidade: o laudo fica, o arquivo some |
| Detecção | Camada de provedores: `baseline`, `hive`, `sensity` | Trocar o motor não toca no resto da aplicação |

### Fluxo de uma verificação

```
app --POST /verifications (multipart)--> API
                                          |-- valida cota do plano
                                          |-- grava no storage + media_files
                                          |-- cria verifications (status=queued)
                                          '-- responde 202 { id }
                                                 |
                                       fila (memória | BullMQ)
                                                 |
                                       DetectionService.analyze()
                                                 |
                                       verifications (status=done, laudo)
                                                 |
app --GET /verifications/:id (polling)-----------'
```

Se o processo cair no meio, os jobs em `queued`/`processing` voltam para a fila
na próxima subida — o estado do job vive no banco, não só na memória.

---

## O motor de detecção

O provedor ativo por padrão é o **baseline**, escrito do zero neste repositório.
Ele responde a uma pergunta objetiva: *este arquivo saiu de uma câmera ou foi
produzido/reprocessado por software?*

Para isso ele lê os bytes do arquivo — sem FFmpeg, sem GPU, sem serviço externo:

- **MP4/MOV**: percorre os átomos ISO-BMFF. Lê `creation_time` do `mvhd`, as
  marcas do `ftyp`, as faixas de vídeo/áudio em cada `trak`, a posição do `moov`
  em relação ao `mdat` (faststart indica exportação, não captura) e as strings de
  software e de aparelho gravadas no `udta`.
- **Ogg/Opus**: extrai o *vendor string* do `OpusTags`.
- **WAV**: decodifica as amostras PCM e mede piso de ruído, silêncio absoluto,
  clipping e offset DC.
- **MP3/WebM**: assinaturas de encoder nas tags.

Cada achado vira um **sinal** com peso e grau de suspeita. A nota final é a média
ponderada **apenas dos sinais que puderam ser medidos**; o que não deu para medir
derruba a *confiança*, em vez de inventar evidência. Por isso o app mostra dois
números separados: indício de manipulação e confiança da análise.

Sinais avaliados hoje (peso entre parênteses):

| Sinal | O que observa |
|---|---|
| `metadata_creation` (18) | Data de gravação apagada do container |
| `encoder_signature` (22) | Software que escreveu o arquivo: síntese, reencode, editor ou aparelho |
| `device_signature` (12) | Tags de fabricante preservadas (só em container de vídeo) |
| `container_layout` (8) | `moov` antes do `mdat`: layout de exportação |
| `track_shape` (10) | Vídeo sem faixa de áudio |
| `audio_noise_floor` (30) | Piso de ruído: captação real raramente fica abaixo de -70 dBFS |
| `audio_absolute_silence` (18) | Silêncio digital perfeito, que microfone nenhum produz |
| `audio_dc_offset` (8) | Sinal centrado demais para ter vindo de microfone |
| `audio_clipping` (6) | Normalização agressiva de exportação |

Limiares: **≥60** conteúdo sintético detectado · **30–59** inconclusivo · **<30** autêntico.

### O que este motor não é

Ele **não é um modelo treinado de detecção de deepfake**. Não olha pixels de
rosto, não faz análise de lip-sync, não roda rede neural. Um deepfake bem
exportado, com metadados forjados, passa por ele. A resposta da API diz isso
explicitamente em todo laudo (`trainedModel: false` e o campo `disclaimer`), e o
app exibe esse aviso na tela de resultado.

### Ligando um modelo treinado

A troca é por variável de ambiente, sem mudar código:

```bash
DETECTION_PROVIDER=hive
HIVE_API_KEY=sua-chave
```

O `DetectionService` só usa o provedor externo se a chave existir, e cai de volta
para o baseline se a API de terceiro falhar no meio da análise — a verificação
nunca morre por indisponibilidade de fornecedor. O caminho do modelo próprio
(FaceForensics++ / EfficientNet) está descrito em [docs/EVOLUCAO.md](docs/EVOLUCAO.md).

---

## API

Todas as rotas autenticadas usam `Authorization: Bearer <accessToken>`.

| Método | Rota | O que faz |
|---|---|---|
| `GET` | `/health` | Estado de banco, fila, storage e provedor ativo |
| `POST` | `/auth/register` | Cria conta e devolve o par de tokens |
| `POST` | `/auth/login` | Autentica |
| `POST` | `/auth/refresh` | Rotaciona o refresh token (o antigo é revogado) |
| `POST` | `/auth/logout` | Revoga todos os refresh tokens da conta |
| `GET` | `/auth/me` | Dados e plano do usuário |
| `POST` | `/verifications` | Upload multipart (`file`) → `202 { id }` |
| `POST` | `/verifications/link` | Link direto de mídia → `202 { id }` |
| `GET` | `/verifications/:id` | Status e laudo |
| `GET` | `/verifications` | Histórico paginado |
| `GET` | `/verifications/quota` | Cota do dia |
| `GET` | `/subscriptions/me` | Status da assinatura |
| `POST` | `/subscriptions/trial` | Ativa o teste grátis de 7 dias |
| `POST` | `/subscriptions/cancel` | Volta ao plano gratuito |

### Freemium no servidor

O limite do plano gratuito (3 verificações por mês) e o bloqueio do laudo técnico
são aplicados **na API**, não no app. Usuário gratuito recebe `signals: null` e
`premiumLocked: true`; com o Premium ativo, o mesmo endpoint passa a devolver a
lista completa de sinais. Mexer no app não destrava nada.

### Segurança

- Senha derivada com **scrypt** (módulo `crypto` do Node), sem dependência nativa.
- Refresh token guardado apenas como hash, com rotação a cada uso.
- Verificação por link protegida contra **SSRF**: cada salto de redirecionamento é
  resolvido por DNS e recusado se apontar para faixa privada, loopback ou
  link-local. Links de rede social são recusados com explicação — eles devolvem
  uma página HTML, não o arquivo.
- Upload limitado por tamanho e por tipo MIME (`video/*`, `audio/*`).
- Retenção de 24h: o arquivo é apagado do disco por uma rotina agendada, e o
  registro é marcado como `purged_at`.

---

## Limitações conhecidas

1. **O baseline não substitui um modelo treinado.** Ver a seção acima.
2. **Link só funciona com mídia direta.** Instagram, TikTok e YouTube entregam
   uma página, não o arquivo; baixar de lá exige `yt-dlp` e esbarra nos termos de
   uso de cada plataforma. O app orienta o usuário a enviar o arquivo.
3. **Pagamento não está integrado.** O teste grátis de 7 dias é ativado sem
   cobrança. A tabela `subscriptions` já tem `provider`, `provider_reference`,
   `status` e `current_period_end`: o webhook do Mercado Pago atualiza essas
   colunas e nada mais muda, porque quem decide acesso é `effectivePlan()`.
4. **Feed de notícias é uma curadoria fixa**, não um agregador RSS. A aba leva às
   agências parceiras de checagem — é o "repositório de links de verificação" do
   MVP. O job de cron com RSS ficou fora deste corte.
5. **Fila em memória atende uma instância.** Com mais de uma, configure `REDIS_URL`
   e a fila passa a BullMQ sem mudar código.

---

## Publicação

**API (Railway):** conecte o repositório, aponte a raiz para `backend/`, use
`npm run build` e `npm run start:prod`, e defina `DATABASE_URL` (Postgres do
próprio Railway ou Supabase) mais os dois segredos JWT. O storage local vira
efêmero no Railway — para produção real, troque o driver por S3/R2/Supabase
Storage, que é a única peça da camada de storage a reescrever.

**App (EAS):** `npm i -g eas-cli`, `eas login`, `eas build -p android --profile preview`
gera o APK para a banca instalar. Defina `EXPO_PUBLIC_API_URL` com a URL pública
da API antes do build.

---

Global Solutions 2026 · 4SIS — Beatriz Santos, Heloisa Vital, Weverton Luis.
