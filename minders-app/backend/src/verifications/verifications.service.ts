import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AppConfig, CONFIG } from '../config/configuration';
import { DatabaseService } from '../database/database.service';
import { DetectionService } from '../detection/detection.service';
import { Signal } from '../detection/signals';
import { QueueService } from '../queue/queue.service';
import { StorageService } from '../storage/storage.service';
import { UsersService } from '../users/users.service';
import { downloadMedia } from './link-downloader';

export class QuotaExceededException extends ForbiddenException {
  constructor(limit: number) {
    super({
      statusCode: 403,
      error: 'QUOTA_EXCEEDED',
      message: `Você usou as ${limit} verificações gratuitas deste mês. O plano Premium não tem limite.`,
    });
  }
}

interface VerificationRow {
  id: string;
  user_id: string;
  media_file_id: string | null;
  title: string;
  kind: 'video' | 'audio';
  status: 'queued' | 'processing' | 'done' | 'failed';
  verdict: string | null;
  score: number | null;
  confidence: number | null;
  engine: string | null;
  engine_version: string | null;
  summary: string | null;
  risk_label: string | null;
  risk_text: string | null;
  signals: string | null;
  error: string | null;
  duration_ms: number | null;
  created_at: Date;
  finished_at: Date | null;
}

export interface QuotaStatus {
  plan: 'free' | 'premium';
  limit: number | null;
  used: number;
  remaining: number | null;
}

@Injectable()
export class VerificationsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(VerificationsService.name);

  constructor(
    @Inject(CONFIG) private readonly config: AppConfig,
    private readonly db: DatabaseService,
    private readonly storage: StorageService,
    private readonly detection: DetectionService,
    private readonly queue: QueueService,
    private readonly users: UsersService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.setHandler(async (job) => {
      await this.process(job.verificationId);
    });
    await this.requeueInterrupted();
  }

  /** Jobs que ficaram presos por um reinício do processo voltam para a fila. */
  private async requeueInterrupted(): Promise<void> {
    const { rows } = await this.db.query<{ id: string }>(
      "SELECT id FROM verifications WHERE status IN ('queued', 'processing') ORDER BY created_at ASC LIMIT 100",
    );
    for (const row of rows) {
      await this.queue.enqueue({ verificationId: row.id });
    }
    if (rows.length) this.logger.log(`${rows.length} verificação(ões) interrompida(s) devolvida(s) à fila.`);
  }

  /* ---------------- cota ---------------- */

  async quota(userId: string): Promise<QuotaStatus> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException('Usuário não encontrado.');

    const plan = this.users.effectivePlan(user);
    const row = await this.db.one<{ count: string }>(
      `SELECT COUNT(*)::int AS count FROM verifications
       WHERE user_id = $1 AND created_at >= date_trunc('month', now())`,
      [userId],
    );
    const used = Number(row?.count ?? 0);

    if (plan === 'premium') return { plan, limit: null, used, remaining: null };

    const limit = this.config.quota.freeMonthlyLimit;
    return { plan, limit, used, remaining: Math.max(0, limit - used) };
  }

  private async assertQuota(userId: string): Promise<void> {
    const status = await this.quota(userId);
    if (status.plan === 'free' && status.remaining !== null && status.remaining <= 0) {
      throw new QuotaExceededException(status.limit ?? this.config.quota.freeMonthlyLimit);
    }
  }

  /* ---------------- criação ---------------- */

  private kindFor(mimeType: string, fileName: string): 'video' | 'audio' {
    if (mimeType.startsWith('audio/')) return 'audio';
    if (mimeType.startsWith('video/')) return 'video';
    return /\.(mp3|ogg|opus|wav|m4a|aac|flac)$/i.test(fileName) ? 'audio' : 'video';
  }

  private titleFor(fileName: string): string {
    const clean = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    return clean.slice(0, 120) || 'Mídia enviada';
  }

  async createFromUpload(
    userId: string,
    file: { originalname: string; mimetype: string; buffer: Buffer },
  ): Promise<{ id: string; status: string }> {
    await this.assertQuota(userId);

    const stored = await this.storage.save(userId, file.originalname, file.buffer);
    const mediaId = randomUUID();

    await this.db.query(
      `INSERT INTO media_files (id, user_id, original_name, storage_key, mime_type, size_bytes, sha256)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [mediaId, userId, file.originalname, stored.key, file.mimetype, stored.sizeBytes, stored.sha256],
    );

    return this.createVerification(userId, mediaId, this.titleFor(file.originalname), this.kindFor(file.mimetype, file.originalname));
  }

  async createFromLink(userId: string, url: string): Promise<{ id: string; status: string }> {
    await this.assertQuota(userId);

    const media = await downloadMedia(url, this.config.storage.maxUploadBytes);
    const stored = await this.storage.save(userId, media.fileName, media.buffer);
    const mediaId = randomUUID();

    await this.db.query(
      `INSERT INTO media_files (id, user_id, original_name, storage_key, mime_type, size_bytes, sha256, source_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [mediaId, userId, media.fileName, stored.key, media.mimeType, stored.sizeBytes, stored.sha256, media.finalUrl],
    );

    return this.createVerification(userId, mediaId, this.titleFor(media.fileName), this.kindFor(media.mimeType, media.fileName));
  }

  private async createVerification(
    userId: string,
    mediaId: string,
    title: string,
    kind: 'video' | 'audio',
  ): Promise<{ id: string; status: string }> {
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO verifications (id, user_id, media_file_id, title, kind, status)
       VALUES ($1, $2, $3, $4, $5, 'queued')`,
      [id, userId, mediaId, title, kind],
    );
    await this.queue.enqueue({ verificationId: id });
    return { id, status: 'queued' };
  }

  /* ---------------- processamento ---------------- */

  async process(verificationId: string): Promise<void> {
    const verification = await this.db.one<VerificationRow>('SELECT * FROM verifications WHERE id = $1', [
      verificationId,
    ]);
    if (!verification) return;
    if (verification.status === 'done') return;

    await this.db.query("UPDATE verifications SET status = 'processing' WHERE id = $1", [verificationId]);

    const media = await this.db.one<{
      storage_key: string;
      original_name: string;
      mime_type: string;
      size_bytes: string | number;
      sha256: string;
      purged_at: Date | null;
    }>('SELECT * FROM media_files WHERE id = $1', [verification.media_file_id]);

    if (!media) {
      await this.fail(verificationId, 'Arquivo da verificação não foi encontrado.');
      return;
    }
    if (media.purged_at) {
      await this.fail(verificationId, 'O arquivo já foi apagado pela política de retenção de 24 horas.');
      return;
    }

    try {
      const result = await this.detection.analyze({
        filePath: this.storage.pathFor(media.storage_key),
        originalName: media.original_name,
        mimeType: media.mime_type,
        sizeBytes: Number(media.size_bytes),
        sha256: media.sha256,
      });

      await this.db.query(
        `UPDATE verifications SET
           status = 'done', verdict = $1, score = $2, confidence = $3, engine = $4, engine_version = $5,
           summary = $6, risk_label = $7, risk_text = $8, signals = $9, duration_ms = $10,
           error = NULL, finished_at = now()
         WHERE id = $11`,
        [
          result.verdict,
          result.score,
          result.confidence,
          result.engine,
          result.engineVersion,
          result.summary,
          result.risk?.label ?? null,
          result.risk?.text ?? null,
          JSON.stringify({
            signals: result.signals,
            media: result.media,
            trainedModel: result.trainedModel,
            disclaimer: result.disclaimer,
          }),
          result.durationMs,
          verificationId,
        ],
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.fail(verificationId, message);
    }
  }

  private async fail(verificationId: string, message: string): Promise<void> {
    this.logger.warn(`Verificação ${verificationId} falhou: ${message}`);
    await this.db.query(
      "UPDATE verifications SET status = 'failed', error = $1, finished_at = now() WHERE id = $2",
      [message.slice(0, 500), verificationId],
    );
  }

  /* ---------------- leitura ---------------- */

  private present(row: VerificationRow, plan: 'free' | 'premium') {
    const extra = row.signals ? (JSON.parse(row.signals) as { signals: Signal[]; media: unknown; trainedModel: boolean; disclaimer: string }) : null;

    const base = {
      id: row.id,
      title: row.title,
      kind: row.kind,
      status: row.status,
      createdAt: new Date(row.created_at).toISOString(),
      finishedAt: row.finished_at ? new Date(row.finished_at).toISOString() : null,
      error: row.error,
    };

    if (row.status !== 'done') return { ...base, result: null };

    return {
      ...base,
      result: {
        verdict: row.verdict,
        score: row.score,
        confidence: row.confidence,
        summary: row.summary,
        risk: row.risk_label ? { label: row.risk_label, text: row.risk_text } : null,
        engine: row.engine,
        engineVersion: row.engine_version,
        durationMs: row.duration_ms,
        trainedModel: extra?.trainedModel ?? false,
        disclaimer: extra?.disclaimer ?? null,
        media: extra?.media ?? null,
        /** laudo técnico completo: recurso do plano Premium */
        signals: plan === 'premium' ? (extra?.signals ?? []) : null,
        premiumLocked: plan !== 'premium',
      },
    };
  }

  async findOne(userId: string, id: string) {
    const row = await this.db.one<VerificationRow>('SELECT * FROM verifications WHERE id = $1 AND user_id = $2', [
      id,
      userId,
    ]);
    if (!row) throw new NotFoundException('Verificação não encontrada.');

    const user = await this.users.findById(userId);
    return this.present(row, user ? this.users.effectivePlan(user) : 'free');
  }

  async list(userId: string, limit = 30, offset = 0) {
    const { rows } = await this.db.query<VerificationRow>(
      'SELECT * FROM verifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
      [userId, Math.min(limit, 100), offset],
    );
    const user = await this.users.findById(userId);
    const plan = user ? this.users.effectivePlan(user) : 'free';
    return { items: rows.map((row) => this.present(row, plan)), limit, offset };
  }

  /** Marca no banco os arquivos que a retenção apagou do disco. */
  async markPurged(keys: string[]): Promise<void> {
    if (!keys.length) return;
    await this.db.query('UPDATE media_files SET purged_at = now() WHERE storage_key = ANY($1::text[])', [keys]);
  }
}
