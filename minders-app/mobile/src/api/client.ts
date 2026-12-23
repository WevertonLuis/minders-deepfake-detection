import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/**
 * Cliente HTTP da API do Minders.
 *
 * Guarda a sessão no AsyncStorage, injeta o token de acesso e, quando ele
 * expira, usa o refresh token uma única vez para renovar e repetir a chamada.
 * Se o refresh também falhar, a sessão é derrubada e o app volta para o login.
 */

const STORAGE_KEY = 'minders.session.v1';

/**
 * Endereço da API.
 *
 * - Emulador Android alcança a máquina host em 10.0.2.2.
 * - Celular físico precisa do IP da máquina na mesma rede Wi-Fi:
 *   defina EXPO_PUBLIC_API_URL=http://192.168.0.10:3333 antes de `npm start`.
 */
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === 'android' ? 'http://10.0.2.2:3333' : 'http://localhost:3333');

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  plan: 'free' | 'premium';
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: SessionUser;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let session: Session | null = null;
let onSessionLost: (() => void) | null = null;

export function setOnSessionLost(handler: () => void): void {
  onSessionLost = handler;
}

export function currentSession(): Session | null {
  return session;
}

export async function loadSession(): Promise<Session | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  session = raw ? (JSON.parse(raw) as Session) : null;
  return session;
}

export async function saveSession(next: Session): Promise<void> {
  session = next;
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export async function clearSession(): Promise<void> {
  session = null;
  await AsyncStorage.removeItem(STORAGE_KEY);
}

function messageFrom(payload: unknown, fallback: string): string {
  if (typeof payload === 'string' && payload) return payload;
  if (payload && typeof payload === 'object') {
    const message = (payload as { message?: string | string[] }).message;
    if (Array.isArray(message)) return message.join(' ');
    if (typeof message === 'string') return message;
  }
  return fallback;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  form?: FormData;
  auth?: boolean;
  retryOn401?: boolean;
}

async function raw<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, form, auth = true, retryOn401 = true } = options;

  const headers: Record<string, string> = {};
  if (auth && session?.accessToken) headers.authorization = `Bearer ${session.accessToken}`;
  if (body) headers['content-type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: form ?? (body ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError(
      `Não foi possível falar com o servidor (${API_URL}). Confira se a API está rodando e se o celular está na mesma rede.`,
      0,
    );
  }

  if (response.status === 401 && auth && retryOn401 && session?.refreshToken) {
    const renewed = await tryRefresh();
    if (renewed) return raw<T>(path, { ...options, retryOn401: false });
    await clearSession();
    onSessionLost?.();
  }

  const text = await response.text();
  const payload = text ? safeJson(text) : null;

  if (!response.ok) {
    const code = (payload as { error?: string } | null)?.error;
    throw new ApiError(messageFrom(payload, `Erro ${response.status}`), response.status, code);
  }

  return payload as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function tryRefresh(): Promise<boolean> {
  if (!session?.refreshToken) return false;
  try {
    const renewed = await raw<{ accessToken: string; refreshToken: string; user: SessionUser }>('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: session.refreshToken },
      auth: false,
      retryOn401: false,
    });
    await saveSession({
      accessToken: renewed.accessToken,
      refreshToken: renewed.refreshToken,
      user: renewed.user,
    });
    return true;
  } catch {
    return false;
  }
}

/* ---------------- tipos da API ---------------- */

export interface Signal {
  id: string;
  label: string;
  technical: string;
  value: string;
  weight: number;
  suspicion: number;
  evaluated: boolean;
}

export interface VerificationResult {
  verdict: 'AUTHENTIC' | 'INCONCLUSIVE' | 'SYNTHETIC_DETECTED';
  score: number;
  confidence: number;
  summary: string;
  risk: { label: string; text: string } | null;
  engine: string;
  engineVersion: string;
  durationMs: number;
  trainedModel: boolean;
  disclaimer: string | null;
  media: {
    format: string;
    kind: string;
    durationSec: number | null;
    sizeBytes: number;
    sha256: string;
    tracks: string[];
  } | null;
  signals: Signal[] | null;
  premiumLocked: boolean;
}

export interface Verification {
  id: string;
  title: string;
  kind: 'video' | 'audio';
  status: 'queued' | 'processing' | 'done' | 'failed';
  createdAt: string;
  finishedAt: string | null;
  error: string | null;
  result: VerificationResult | null;
}

export interface Quota {
  plan: 'free' | 'premium';
  limit: number | null;
  used: number;
  remaining: number | null;
}

export interface SubscriptionStatus {
  plan: 'free' | 'premium';
  status: string | null;
  provider: string | null;
  currentPeriodEnd: string | null;
  priceBRL: number;
}

/* ---------------- rotas ---------------- */

export const api = {
  health: () => raw<{ status: string; detection: { provider: string; trainedModel: boolean } }>('/health', { auth: false }),

  register: (email: string, name: string, password: string) =>
    raw<{ accessToken: string; refreshToken: string; user: SessionUser }>('/auth/register', {
      method: 'POST',
      body: { email, name, password },
      auth: false,
    }),

  login: (email: string, password: string) =>
    raw<{ accessToken: string; refreshToken: string; user: SessionUser }>('/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    }),

  me: () => raw<SessionUser>('/auth/me'),

  quota: () => raw<Quota>('/verifications/quota'),

  history: (limit = 30) => raw<{ items: Verification[] }>(`/verifications?limit=${limit}`),

  verification: (id: string) => raw<Verification>(`/verifications/${id}`),

  verifyLink: (url: string) =>
    raw<{ id: string; status: string }>('/verifications/link', { method: 'POST', body: { url } }),

  verifyFile: (file: { uri: string; name: string; mimeType: string }) => {
    const form = new FormData();
    // No React Native o FormData aceita este formato de arquivo local.
    form.append('file', {
      uri: file.uri,
      name: file.name,
      type: file.mimeType,
    } as unknown as Blob);
    return raw<{ id: string; status: string }>('/verifications', { method: 'POST', form });
  },

  subscription: () => raw<SubscriptionStatus>('/subscriptions/me'),

  startTrial: () => raw<SubscriptionStatus>('/subscriptions/trial', { method: 'POST' }),

  cancelSubscription: () => raw<SubscriptionStatus>('/subscriptions/cancel', { method: 'POST' }),
};
