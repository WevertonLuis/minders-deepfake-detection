# Arquitetura de evolução

O que está entregue hoje funciona de ponta a ponta. Este documento descreve os
três passos seguintes, na ordem em que fazem sentido — e o que cada um exige.

---

## 1. Modelo próprio de detecção (Opção B)

O provedor baseline responde por procedência. Um modelo treinado responde pela
pergunta seguinte: *este rosto foi trocado? esta voz foi clonada?* Isso exige
rede neural, dataset e GPU.

### Vídeo

- **Modelo**: EfficientNet-B4 ou XceptionNet, pré-treinado em **FaceForensics++**
  (dataset aberto, feito para pesquisa acadêmica — é o mesmo usado na maior parte
  da literatura da área, o que dá base de comparação para a banca).
- **Pipeline**: extrair quadros com FFmpeg → detectar e recortar rostos (MTCNN ou
  RetinaFace) → classificar cada recorte → agregar por média ponderada pela
  confiança da detecção de rosto.
- **Saída**: probabilidade por quadro, o que permite mostrar *em que trecho* o
  vídeo foi manipulado — informação que hoje o baseline não tem.

### Áudio

- **Modelo**: RawNet2 ou AASIST, treinados em **ASVspoof 2019/2021**.
- **Pipeline**: normalizar para 16 kHz mono → janelas de 4s → classificar →
  agregar.

### Como isso entra no sistema atual

Como um microsserviço HTTP separado, em Python (FastAPI + PyTorch), exatamente
onde o `DetectionProvider` já encaixa:

```
POST /analyze   multipart: file
200 { "score": 0.0-1.0, "verdict": "...", "frames": [...], "model": "efficientnet-b4-ff++" }
```

No backend Node, isso é um arquivo novo — `src/detection/providers/own-model.provider.ts`
— implementando a mesma interface de três métodos (`name`, `isAvailable`,
`analyze`) que `hive.provider.ts` já implementa. Nenhuma outra parte da aplicação
muda, e `trainedModel` passa a `true` no laudo.

### Infraestrutura

GPU sob demanda: **Modal.com** ou **RunPod** (cobram por segundo de execução, o
que cabe em orçamento de projeto acadêmico). Google Colab não serve: sessão cai e
não aceita tráfego de produção.

---

## 2. Migração da API para FastAPI

Faz sentido **se e quando** o modelo próprio entrar, para concentrar o stack de ML
em Python. Enquanto o motor for baseline ou API de terceiro, migrar não traz
ganho: o custo de reescrever auth, fila e storage não se paga.

Se for migrar, o mapa é direto:

| Hoje (NestJS) | Equivalente (FastAPI) |
|---|---|
| Controllers + DTOs `class-validator` | Rotas + modelos Pydantic |
| `JwtAuthGuard` | Dependência `Depends(get_current_user)` |
| `QueueService` (BullMQ) | Celery + Redis |
| `DatabaseService` (SQL puro) | SQLAlchemy — **o `db/schema.sql` não muda** |
| `StorageService` | Mesma interface, boto3/supabase-py |
| `RetentionService` (`@Cron`) | APScheduler |

O ponto que facilita a migração: o contrato HTTP já está fechado e coberto por 43
verificações de ponta a ponta no `test/e2e.mjs`. O mesmo arquivo roda contra a
implementação nova e diz se ela está equivalente — o app mobile não precisa saber
qual linguagem está do outro lado.

Alternativa mais barata: manter o NestJS como API de borda (auth, cota, fila,
histórico) e deixar o Python só com o modelo. É a arquitetura que este repositório
já assume.

---

## 3. Itens do escopo que ficaram fora deste corte

### Pagamento (Mercado Pago)

A tabela `subscriptions` já tem as colunas do fluxo completo. Falta:

1. `POST /billing/checkout` — cria a preferência de assinatura e devolve o link.
2. `POST /billing/webhook` — recebe a notificação, valida a assinatura da
   requisição, atualiza `status` e `current_period_end`.
3. No app, abrir o checkout no navegador e voltar por deep link (`minders://`,
   o scheme já está configurado no `app.json`).

O controle de acesso não muda: `UsersService.effectivePlan()` continua sendo o
único lugar que decide se a conta é Premium.

### Feed de notícias com cron

1. Job `@Cron(EVERY_6_HOURS)` puxando os RSS da Agência Lupa e do Aos Fatos.
2. Tabela `news_items` com `title`, `url`, `source`, `published_at`, `hash`.
3. `GET /news` paginado, e a aba do app troca a curadoria fixa por esse feed.

Cuidado jurídico: republicar a matéria inteira não é permitido. O padrão do
mercado é exibir título, fonte e link para o original — que é o que a aba faz hoje.

### Push notification

Substitui o polling da tela de resultado. `expo-notifications` no app, token
guardado em `users`, e um envio pela Expo Push API ao fim do job. O polling
continua como alternativa para quem recusa notificação.

### Observabilidade

Sentry no backend (`@sentry/node`) e no app (`sentry-expo`), mais Uptime Robot
batendo em `/health` — que já devolve o estado de banco, fila e provedor ativo.

---

## Ordem sugerida

1. Pagamento — é o que fecha o modelo de negócio apresentado.
2. Push notification — melhora perceptível para o usuário, custo baixo.
3. Feed com cron.
4. Modelo próprio — maior custo, maior valor técnico, e o único que muda a
   resposta do produto de "procedência" para "detecção de deepfake".
