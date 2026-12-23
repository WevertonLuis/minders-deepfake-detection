# Minders

**Verificação de procedência de vídeo e áudio.** O usuário envia um arquivo ou um link,
a análise roda de forma assíncrona e o app devolve a *Etiqueta de Procedência* — um selo
de autenticidade com o nível de confiança da análise.

Trabalho de conclusão de curso · Global Solutions, 1º semestre de 2026 · 4SIS · FIAP

---

## O problema

A criação de mídia sintética hiper-realista deixou de exigir estúdio: hoje exige um
aplicativo gratuito e trinta segundos. Em pesquisa de campo com 70 respondentes:

| | |
|---|---|
| **98,6%** | já duvidaram da veracidade de um vídeo que assistiram |
| **82,9%** | gastam horas checando uma informação antes de compartilhar |
| **72,9%** | já receberam conteúdo manipulado |
| **22,8%** | conhecem alguém que caiu em golpe com mídia falsa |

A checagem manual é lenta e depende de quem não tem ferramenta técnica. O Minders troca
horas de pesquisa por segundos de análise.

---

## O que tem neste repositório

```
minders-app/      Aplicação funcional — API NestJS + app React Native (Expo)
minders/          Protótipo navegável — HTML, CSS e JavaScript puro
minders-pitch/    Material de apresentação — roteiro do pitch e especificação do deck
```

### `minders-app` — a aplicação funcional

Roda de ponta a ponta: cadastro, upload, fila de processamento, análise, laudo, histórico
e assinatura. Pré-requisito: **Node 20+**. Nada mais — sem Python, sem Docker, sem Redis,
sem banco instalado.

```bash
cd minders-app/backend && npm install && npm run start:dev   # API em :3333
cd minders-app/mobile  && npm install && npm start           # Expo Go via QR Code
```

Testes:

```bash
cd minders-app/backend
npm test          # 9 testes do motor, contra arquivos de mídia reais
npm run test:e2e  # sobe a API de verdade e roda 43 verificações por HTTP
```

Documentação completa em [minders-app/README.md](minders-app/README.md) e o plano de
evolução técnica em [minders-app/docs/EVOLUCAO.md](minders-app/docs/EVOLUCAO.md).

### `minders` — o protótipo navegável

Versão de demonstração das cinco telas, sem servidor. Abra
[minders/dist/index.html](minders/dist/index.html) direto no navegador, ou sirva a versão
de três arquivos:

```bash
cd minders && node servir.js    # http://localhost:5500
```

---

## Arquitetura

| Camada | Escolha | Por quê |
|---|---|---|
| App | Expo (React Native) + React Navigation + Zustand | Um código para Android e iOS |
| API | NestJS + TypeScript | Mesma linguagem do app |
| Banco | PostgreSQL — PGlite local, Supabase/Railway em produção | Mesmo SQL nos dois |
| Fila | Em memória; BullMQ quando há `REDIS_URL` | Análise não bloqueia a requisição |
| Storage | Disco local, retenção de 24h | O laudo fica, o arquivo some |
| Detecção | Camada de provedores: `baseline`, `hive`, `sensity` | Trocar o motor não toca no resto |

Fluxo de uma verificação:

```
app --POST /verifications--> API --> cota --> storage --> fila --> motor --> banco
                                 '--> 202 { id }                              |
app --GET /verifications/:id (polling) ---------------------------------------'
```

---

## O motor de detecção

O provedor padrão é o **baseline**, escrito do zero neste repositório, sem nenhuma
dependência externa. Ele lê os bytes do arquivo e responde a uma pergunta objetiva:
*este arquivo saiu de uma câmera ou foi produzido por software?*

- **MP4/MOV** — percorre os átomos ISO-BMFF: `creation_time` do `mvhd`, marcas do `ftyp`,
  faixas de cada `trak`, posição do `moov` em relação ao `mdat`, e as assinaturas de
  software e de aparelho gravadas no `udta`
- **Ogg/Opus** — *vendor string* do `OpusTags`
- **WAV** — decodifica as amostras PCM e mede piso de ruído, silêncio digital absoluto,
  clipping e offset DC
- **MP3/WebM** — assinaturas de encoder nas tags

Cada achado vira um **sinal** com peso e grau de suspeita. A nota final é a média
ponderada apenas dos sinais que puderam ser medidos; o que não deu para medir derruba a
*confiança* em vez de inventar evidência. Por isso o laudo traz dois números separados:
indício de manipulação e confiança da análise.

### O que este motor não é

Ele **não é um modelo treinado de detecção de deepfake**. Não analisa pixels de rosto,
não faz lip-sync, não roda rede neural. Um deepfake bem exportado, com metadados
forjados, passa por ele. Toda resposta da API diz isso explicitamente
(`trainedModel: false` e o campo `disclaimer`), e o app exibe o aviso na tela de
resultado.

Para ligar um modelo treinado, basta configuração — sem mudar código:

```bash
DETECTION_PROVIDER=hive
HIVE_API_KEY=sua-chave
```

O caminho do modelo próprio (FaceForensics++ / EfficientNet para vídeo, ASVspoof /
RawNet2 para áudio) está descrito em
[minders-app/docs/EVOLUCAO.md](minders-app/docs/EVOLUCAO.md).

---

## Modelo de negócio

**Freemium.** Plano gratuito com 3 verificações por mês; Premium a R$ 39,90/mês com
verificações ilimitadas e relatório forense completo. O limite e o bloqueio do laudo são
aplicados **no servidor** — usuário gratuito recebe `signals: null` e `premiumLocked: true`.

**B2B.** Licenciamento da API de detecção para portais e plataformas de mídia.

---

## Equipe

| RM | Nome | Responsabilidade |
|---|---|---|
| 552233 | Beatriz Maria dos Santos | Gestão geral, inteligência de negócios e estruturação comercial |
| 552323 | Heloisa Vital de Melo | Marketing, aquisição de usuários e performance digital |
| 98730 | Weverton Luis Santana de Sá | Desenvolvimento técnico, infraestrutura e engenharia de IA |
