import { create } from 'zustand';
import {
  api,
  ApiError,
  clearSession,
  currentSession,
  loadSession,
  Quota,
  saveSession,
  SessionUser,
  setOnSessionLost,
  SubscriptionStatus,
  Verification,
} from '../api/client';

/**
 * Estado global do app (Zustand).
 *
 * Guarda só o que mais de uma tela precisa: sessão, cota, assinatura e o
 * histórico. O resultado de uma verificação específica é buscado pela própria
 * tela de resultado, que faz o polling enquanto a fila processa.
 */
interface AppState {
  status: 'loading' | 'signed-out' | 'signed-in';
  user: SessionUser | null;
  quota: Quota | null;
  subscription: SubscriptionStatus | null;
  history: Verification[];
  historyLoading: boolean;
  error: string | null;

  bootstrap: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, name: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshQuota: () => Promise<void>;
  refreshHistory: () => Promise<void>;
  refreshSubscription: () => Promise<void>;
  startTrial: () => Promise<void>;
  cancelSubscription: () => Promise<void>;
  clearError: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  status: 'loading',
  user: null,
  quota: null,
  subscription: null,
  history: [],
  historyLoading: false,
  error: null,

  bootstrap: async () => {
    setOnSessionLost(() => {
      set({ status: 'signed-out', user: null, quota: null, history: [], subscription: null });
    });

    const stored = await loadSession();
    if (!stored) {
      set({ status: 'signed-out' });
      return;
    }

    try {
      const user = await api.me();
      set({ status: 'signed-in', user });
      await Promise.all([get().refreshQuota(), get().refreshHistory(), get().refreshSubscription()]);
    } catch {
      await clearSession();
      set({ status: 'signed-out', user: null });
    }
  },

  signIn: async (email, password) => {
    set({ error: null });
    try {
      const response = await api.login(email.trim(), password);
      await saveSession(response);
      set({ status: 'signed-in', user: response.user });
      await Promise.all([get().refreshQuota(), get().refreshHistory(), get().refreshSubscription()]);
    } catch (error) {
      set({ error: error instanceof ApiError ? error.message : 'Não foi possível entrar.' });
      throw error;
    }
  },

  signUp: async (email, name, password) => {
    set({ error: null });
    try {
      const response = await api.register(email.trim(), name.trim(), password);
      await saveSession(response);
      set({ status: 'signed-in', user: response.user });
      await Promise.all([get().refreshQuota(), get().refreshHistory(), get().refreshSubscription()]);
    } catch (error) {
      set({ error: error instanceof ApiError ? error.message : 'Não foi possível criar a conta.' });
      throw error;
    }
  },

  signOut: async () => {
    await clearSession();
    set({ status: 'signed-out', user: null, quota: null, history: [], subscription: null });
  },

  refreshQuota: async () => {
    if (!currentSession()) return;
    try {
      set({ quota: await api.quota() });
    } catch {
      /* silencioso: a cota reaparece na próxima atualização */
    }
  },

  refreshHistory: async () => {
    if (!currentSession()) return;
    set({ historyLoading: true });
    try {
      const { items } = await api.history();
      set({ history: items });
    } catch {
      /* mantém o histórico anterior em caso de falha de rede */
    } finally {
      set({ historyLoading: false });
    }
  },

  refreshSubscription: async () => {
    if (!currentSession()) return;
    try {
      const subscription = await api.subscription();
      set({ subscription });
      const user = get().user;
      if (user && user.plan !== subscription.plan) set({ user: { ...user, plan: subscription.plan } });
    } catch {
      /* silencioso */
    }
  },

  startTrial: async () => {
    const subscription = await api.startTrial();
    const user = get().user;
    set({ subscription, user: user ? { ...user, plan: subscription.plan } : user });
    await get().refreshQuota();
  },

  cancelSubscription: async () => {
    const subscription = await api.cancelSubscription();
    const user = get().user;
    set({ subscription, user: user ? { ...user, plan: subscription.plan } : user });
    await get().refreshQuota();
  },

  clearError: () => set({ error: null }),
}));
