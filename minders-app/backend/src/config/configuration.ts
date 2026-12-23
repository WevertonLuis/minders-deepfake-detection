/**
 * Configuração central da API.
 * Tudo vem de variáveis de ambiente, com padrões que permitem rodar
 * `npm run start:dev` sem nenhum serviço externo instalado.
 */
export interface AppConfig {
  port: number;
  nodeEnv: string;
  jwt: {
    accessSecret: string;
    refreshSecret: string;
    accessTtl: string;
    refreshTtlDays: number;
  };
  database: {
    /** postgres://... (Supabase/Railway) ou vazio para usar o PGlite local */
    url: string | null;
    /** diretório de dados quando o driver é o PGlite */
    pgliteDir: string;
  };
  storage: {
    driver: 'local' | 's3';
    localDir: string;
    retentionHours: number;
    maxUploadBytes: number;
  };
  queue: {
    driver: 'memory' | 'bullmq';
    redisUrl: string | null;
    concurrency: number;
  };
  detection: {
    provider: 'baseline' | 'hive' | 'sensity';
    hiveApiKey: string | null;
    sensityApiKey: string | null;
    ffprobePath: string | null;
  };
  quota: {
    /** verificacoes gratuitas por mes: e decisao comercial, nao rate limit */
    freeMonthlyLimit: number;
  };
}

function int(value: string | undefined, fallback: number): number {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
}

export function loadConfig(): AppConfig {
  const redisUrl = process.env.REDIS_URL?.trim() || null;
  const databaseUrl = process.env.DATABASE_URL?.trim() || null;

  return {
    port: int(process.env.PORT, 3333),
    nodeEnv: process.env.NODE_ENV ?? 'development',
    jwt: {
      accessSecret: process.env.JWT_ACCESS_SECRET ?? 'minders-dev-access-secret',
      refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'minders-dev-refresh-secret',
      accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
      refreshTtlDays: int(process.env.JWT_REFRESH_TTL_DAYS, 30),
    },
    database: {
      url: databaseUrl,
      pgliteDir: process.env.PGLITE_DIR ?? './data/pgdata',
    },
    storage: {
      driver: (process.env.STORAGE_DRIVER as 'local' | 's3') ?? 'local',
      localDir: process.env.STORAGE_DIR ?? './storage/uploads',
      retentionHours: int(process.env.STORAGE_RETENTION_HOURS, 24),
      maxUploadBytes: int(process.env.MAX_UPLOAD_MB, 100) * 1024 * 1024,
    },
    queue: {
      driver: redisUrl ? 'bullmq' : 'memory',
      redisUrl,
      concurrency: int(process.env.QUEUE_CONCURRENCY, 2),
    },
    detection: {
      provider: (process.env.DETECTION_PROVIDER as 'baseline' | 'hive' | 'sensity') ?? 'baseline',
      hiveApiKey: process.env.HIVE_API_KEY?.trim() || null,
      sensityApiKey: process.env.SENSITY_API_KEY?.trim() || null,
      ffprobePath: process.env.FFPROBE_PATH?.trim() || null,
    },
    quota: {
      freeMonthlyLimit: int(process.env.FREE_MONTHLY_LIMIT, 3),
    },
  };
}

export const CONFIG = 'APP_CONFIG';
