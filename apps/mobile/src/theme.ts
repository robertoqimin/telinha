import { useEffect } from 'react';
import { Appearance, Platform, StyleSheet, useColorScheme } from 'react-native';
import { create } from 'zustand';
import { gravar, ler } from './store/persistido';

export type Cores = {
  fundo: string;
  superficie: string;
  borda: string;
  texto: string;
  textoSecundario: string;
  destaque: string;
  noAr: string;
  erro: string;
  favorito: string;
  /** Fundos de faixas de aviso, erro e sucesso. */
  avisoFundo: string;
  avisoTexto: string;
  erroFundo: string;
  sucessoFundo: string;
  /** Fundo atrás de modais. */
  veu: string;
};

export const escuro: Cores = {
  fundo: '#0E1116',
  superficie: '#181C23',
  borda: '#262B34',
  texto: '#F2F4F7',
  textoSecundario: '#9AA3AF',
  destaque: '#3B82F6',
  noAr: '#22C55E',
  erro: '#EF4444',
  favorito: '#FACC15',
  avisoFundo: '#3A2A12',
  avisoTexto: '#FCD34D',
  erroFundo: '#3A1517',
  sucessoFundo: '#12301F',
  veu: 'rgba(0,0,0,0.6)',
};

export const claro: Cores = {
  fundo: '#F4F6F9',
  superficie: '#FFFFFF',
  borda: '#DCE1E8',
  texto: '#11151C',
  textoSecundario: '#5B6472',
  destaque: '#2563EB',
  noAr: '#16A34A',
  erro: '#DC2626',
  // Amarelo mais escuro para a estrela aparecer no fundo branco.
  favorito: '#EAB308',
  avisoFundo: '#FEF3C7',
  avisoTexto: '#92400E',
  erroFundo: '#FEE2E2',
  sucessoFundo: '#DCFCE7',
  veu: 'rgba(0,0,0,0.4)',
};

export type Esquema = 'claro' | 'escuro';
export type PreferenciaTema = 'sistema' | Esquema;

/**
 * Cores do tema atual. O objeto é sempre o mesmo e tem os valores trocados quando o tema muda,
 * por isso pode ser lido direto no JSX (os componentes se redesenham via useTemaAtual).
 */
export const cores: Cores = { ...escuro };
let versao = 0;

function aplicar(esquema: Esquema) {
  const alvo = esquema === 'claro' ? claro : escuro;
  if (cores.fundo === alvo.fundo) return;
  Object.assign(cores, alvo);
  versao += 1;
}

const CHAVE = 'tema:v1';

type EstadoTema = {
  preferencia: PreferenciaTema;
  esquema: Esquema;
  carregar: () => Promise<void>;
  definir: (preferencia: PreferenciaTema) => void;
  /** Chamado pela raiz com o tema do sistema (claro/escuro do celular). */
  sincronizarSistema: (sistema: Esquema) => void;
};

// Começa já no tema do celular, para não piscar o tema errado na abertura.
let esquemaDoSistema: Esquema = Appearance.getColorScheme() === 'light' ? 'claro' : 'escuro';
aplicar(esquemaDoSistema);

function resolver(preferencia: PreferenciaTema): Esquema {
  return preferencia === 'sistema' ? esquemaDoSistema : preferencia;
}

export const useTema = create<EstadoTema>((set, get) => ({
  preferencia: 'sistema',
  esquema: esquemaDoSistema,

  carregar: async () => {
    const preferencia = await ler<PreferenciaTema>(CHAVE, 'sistema');
    const esquema = resolver(preferencia);
    aplicar(esquema);
    set({ preferencia, esquema });
  },

  definir: (preferencia) => {
    gravar(CHAVE, preferencia);
    const esquema = resolver(preferencia);
    aplicar(esquema);
    set({ preferencia, esquema });
  },

  sincronizarSistema: (sistema) => {
    esquemaDoSistema = sistema;
    const esquema = resolver(get().preferencia);
    if (esquema === get().esquema) return;
    aplicar(esquema);
    set({ esquema });
  },
}));

/** Redesenha o componente quando o tema muda. Devolve as cores atuais. */
export function useTemaAtual(): Cores {
  useTema((s) => s.esquema);
  return cores;
}

/** Lê o claro/escuro do celular e repassa para o tema. Usado só na raiz. */
export function useTemaDoSistema() {
  const sistema = useColorScheme();
  useEffect(() => {
    if (sistema) useTema.getState().sincronizarSistema(sistema === 'light' ? 'claro' : 'escuro');
  }, [sistema]);
}

/**
 * Como StyleSheet.create, mas recria os estilos quando o tema muda.
 * Uso: const styles = criarEstilos((cores) => ({ ... }));
 */
export function criarEstilos<T extends Parameters<typeof StyleSheet.create>[0]>(fabrica: (c: Cores) => T): T {
  let cache: T | undefined;
  let versaoDoCache = -1;
  return new Proxy({} as T, {
    get(_alvo, chave) {
      if (!cache || versaoDoCache !== versao) {
        cache = StyleSheet.create(fabrica(cores)) as T;
        versaoDoCache = versao;
      }
      return cache[chave as keyof T];
    },
  });
}

/**
 * Props extras dos interruptores (Switch). No computador (react-native-web) a bolinha ligada
 * vem verde-água por padrão; fica branca, como no celular.
 */
export const CHAVE_NO_COMPUTADOR = Platform.OS === 'web' ? { activeThumbColor: '#fff' } : {};
