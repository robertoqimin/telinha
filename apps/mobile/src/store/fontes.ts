import { create } from 'zustand';
import { apagarSegredo, gravarSegredo, lerSegredo } from '../cofre';
import { sair, ServidorJellyfin } from '@telinha/core/sources/jellyfin';
import { AddonStremio, atualizarManifesto, mesmoAddon } from '@telinha/core/sources/stremio';
import { useContinuar } from './continuar';
import { gravar, ler } from './persistido';

const CHAVE_SERVIDORES = 'fontes:jellyfin:v1';
const CHAVE_APARELHO = 'fontes:aparelho:v1';
const CHAVE_ATUAL = 'fontes:atual:v1';
const CHAVE_ADDONS = 'fontes:stremio:v1';

/** 'local' são os arquivos do celular; o resto é o id de um servidor ou de um add-on. */
export const FONTE_LOCAL = 'local';

type Estado = {
  servidores: ServidorJellyfin[];
  /** Add-ons do Stremio, na ordem em que foram instalados. */
  addons: AddonStremio[];
  /** Identifica este celular para o servidor (fica igual entre aberturas). */
  deviceId: string;
  /** Fonte aberta na Biblioteca. */
  atual: string;
  carregado: boolean;
  carregar: () => Promise<void>;
  adicionar: (s: ServidorJellyfin) => void;
  renomear: (id: string, nome: string) => void;
  remover: (id: string) => void;
  selecionar: (id: string) => void;
  instalarAddon: (a: AddonStremio) => void;
  renomearAddon: (id: string, nome: string) => void;
  removerAddon: (id: string) => void;
  /** Baixa de novo os manifestos (catálogos novos aparecem sem reinstalar). */
  atualizarAddons: () => Promise<void>;
};

// O token de login do Jellyfin fica no cofre do sistema (Keystore no Android, Keychain no iPhone).
// No AsyncStorage, que não é criptografado, a lista de servidores é gravada com o token vazio.
const chaveToken = (id: string) => `jellyfin_token_${id.replace(/[^A-Za-z0-9._-]/g, '_')}`;

function salvarServidores(servidores: ServidorJellyfin[]) {
  gravar(
    CHAVE_SERVIDORES,
    servidores.map((s) => ({ ...s, token: '' })),
  );
}

async function guardarToken(id: string, token: string) {
  await gravarSegredo(chaveToken(id), token).catch(() => {});
}

function novoDeviceId() {
  return `telinha-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export const useFontes = create<Estado>((set, get) => ({
  servidores: [],
  addons: [],
  deviceId: '',
  atual: FONTE_LOCAL,
  carregado: false,

  carregar: async () => {
    const [salvos, addons, salvo, atual] = await Promise.all([
      ler<ServidorJellyfin[]>(CHAVE_SERVIDORES, []),
      ler<AddonStremio[]>(CHAVE_ADDONS, []),
      ler<string>(CHAVE_APARELHO, ''),
      ler<string>(CHAVE_ATUAL, FONTE_LOCAL),
    ]);
    // Versões antigas guardavam o token junto: ele vai para o cofre e sai do AsyncStorage.
    let migrou = false;
    const servidores = await Promise.all(
      salvos.map(async (s) => {
        if (s.token) {
          migrou = true;
          await guardarToken(s.id, s.token);
          return s;
        }
        const token = await lerSegredo(chaveToken(s.id)).catch(() => null);
        return { ...s, token: token ?? '' };
      }),
    );
    if (migrou) salvarServidores(servidores);
    const deviceId = salvo || novoDeviceId();
    if (!salvo) gravar(CHAVE_APARELHO, deviceId);
    const existe = servidores.some((s) => s.id === atual) || addons.some((a) => a.id === atual);
    set({ servidores, addons, deviceId, atual: existe ? atual : FONTE_LOCAL, carregado: true });
    get().atualizarAddons();
  },

  adicionar: (novo) => {
    // Entrar de novo no mesmo servidor com o mesmo usuário troca o token.
    const servidores = [...get().servidores.filter((s) => s.id !== novo.id), novo];
    set({ servidores, atual: novo.id });
    guardarToken(novo.id, novo.token);
    salvarServidores(servidores);
    gravar(CHAVE_ATUAL, novo.id);
  },

  renomear: (id, nome) => {
    const servidores = get().servidores.map((s) => (s.id === id ? { ...s, nome: nome.trim() || s.nome } : s));
    set({ servidores });
    salvarServidores(servidores);
  },

  remover: (id) => {
    const alvo = get().servidores.find((s) => s.id === id);
    if (alvo) sair(alvo, get().deviceId);
    useContinuar.getState().removerFonte(id);
    const servidores = get().servidores.filter((s) => s.id !== id);
    const atual = get().atual === id ? FONTE_LOCAL : get().atual;
    set({ servidores, atual });
    salvarServidores(servidores);
    apagarSegredo(chaveToken(id)).catch(() => {});
    gravar(CHAVE_ATUAL, atual);
  },

  selecionar: (id) => {
    set({ atual: id });
    gravar(CHAVE_ATUAL, id);
  },

  instalarAddon: (novo) => {
    const addons = [...get().addons.filter((a) => a.id !== novo.id), novo];
    // Add-ons só de links (sem catálogo) não viram chip: a Biblioteca continua onde estava.
    const atual = novo.manifesto.catalogs?.length ? novo.id : get().atual;
    set({ addons, atual });
    gravar(CHAVE_ADDONS, addons);
    gravar(CHAVE_ATUAL, atual);
  },

  renomearAddon: (id, nome) => {
    const addons = get().addons.map((a) => (a.id === id ? { ...a, nome: nome.trim() || undefined } : a));
    set({ addons });
    gravar(CHAVE_ADDONS, addons);
  },

  removerAddon: (id) => {
    useContinuar.getState().removerFonte(id);
    const addons = get().addons.filter((a) => a.id !== id);
    const atual = get().atual === id ? FONTE_LOCAL : get().atual;
    set({ addons, atual });
    gravar(CHAVE_ADDONS, addons);
    gravar(CHAVE_ATUAL, atual);
  },

  atualizarAddons: async () => {
    const novos = await Promise.all(get().addons.map((a) => atualizarManifesto(a).catch(() => a)));
    // Mantém o que mudou enquanto baixava (ex.: add-on removido).
    const porId = new Map(novos.map((a) => [a.id, a]));
    const addons = get().addons.map((a) => ({ ...(porId.get(a.id) ?? a), nome: a.nome }));
    set({ addons });
    gravar(CHAVE_ADDONS, addons);
  },
}));

export function useAddon(id?: string) {
  return useFontes((s) => s.addons.find((x) => mesmoAddon(x.id, id)));
}

export function useServidor(id?: string) {
  return useFontes((s) => s.servidores.find((x) => x.id === id));
}
