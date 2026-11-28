// Backup em arquivo: exporta as configurações e listas para um .json e restaura depois.
// Lê e grava as mesmas chaves do AsyncStorage que as telas usam (ver src/store).
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ErroAmigavel } from './sources/erro';

const APP = 'telinha';
const VERSAO = 1;
const PREFIXO_CANAIS = 'canais:v1:';

/**
 * O que vai no backup. Fica de fora: status no ar e programação (o app refaz sozinho),
 * o identificador deste aparelho e os vídeos do celular (os arquivos podem ter vários GB).
 */
const CHAVES = {
  playlists: 'playlists:v1',
  favoritos: 'favoritos:v1',
  historico: 'historico:v1',
  continuar: 'continuar:v1',
  progressoStremio: 'stremio:progresso:v1',
  servidores: 'fontes:jellyfin:v1',
  addons: 'fontes:stremio:v1',
  fonteAtual: 'fontes:atual:v1',
  tema: 'tema:v1',
  legendas: 'player:preferencias:v1',
  mostrarForaDoAr: 'status:mostrarForaDoAr:v1',
  programacaoAtiva: 'epg:v1:ativo',
} as const;

/** Chaves cujo valor é uma preferência simples: ao juntar, vale a deste celular. */
const PREFERENCIAS = new Set<string>([CHAVES.fonteAtual, CHAVES.tema, CHAVES.legendas, CHAVES.mostrarForaDoAr, CHAVES.programacaoAtiva]);

export type ArquivoBackup = {
  app: typeof APP;
  versao: number;
  criadoEm: number;
  versaoApp?: string;
  /** Chave do AsyncStorage → valor já lido do JSON. */
  dados: Record<string, unknown>;
};

export type ResumoBackup = {
  criadoEm: number;
  listas: number;
  canais: number;
  favoritos: number;
  servidores: number;
  addons: number;
};

export class ErroBackup extends ErroAmigavel {}

function lerJson(texto: string | null): unknown {
  if (texto == null) return undefined;
  try {
    return JSON.parse(texto);
  } catch {
    return texto;
  }
}

const lista = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);

/** Monta o conteúdo do backup a partir do que está salvo no celular. */
export async function montarBackup(): Promise<ArquivoBackup> {
  const todas = await AsyncStorage.getAllKeys();
  const chaves = [...Object.values(CHAVES), ...todas.filter((k) => k.startsWith(PREFIXO_CANAIS))];
  const pares = await AsyncStorage.multiGet(chaves);
  const dados: Record<string, unknown> = {};
  for (const [chave, valor] of pares) {
    if (valor == null) continue;
    dados[chave] = lerJson(valor);
  }
  // O token de login do Jellyfin não sai do celular: ao restaurar, o servidor pede a senha de novo.
  dados[CHAVES.servidores] = lista(dados[CHAVES.servidores]).map((s) => ({ ...s, token: '' }));
  return { app: APP, versao: VERSAO, criadoEm: Date.now(), versaoApp: Constants.expoConfig?.version, dados };
}

/** Grava o backup num arquivo e abre o compartilhar do celular (Drive, WhatsApp, Arquivos…). */
export async function exportarBackup() {
  const backup = await montarBackup();
  const dia = new Date(backup.criadoEm).toISOString().slice(0, 10);
  const arquivo = new File(Paths.cache, `telinha-backup-${dia}.json`);
  if (arquivo.exists) arquivo.delete();
  arquivo.create();
  arquivo.write(JSON.stringify(backup));
  if (!(await Sharing.isAvailableAsync())) throw new ErroBackup('Este celular não deixa compartilhar arquivos.');
  await Sharing.shareAsync(arquivo.uri, { mimeType: 'application/json', dialogTitle: 'Salvar backup do Telinha', UTI: 'public.json' });
  return backup;
}

/** Lê e confere um arquivo de backup. Não grava nada. */
export function lerBackup(texto: string): ArquivoBackup {
  let obj: unknown;
  try {
    obj = JSON.parse(texto);
  } catch {
    throw new ErroBackup('Esse arquivo não é um backup do Telinha.');
  }
  const b = obj as Partial<ArquivoBackup> | null;
  if (!b || b.app !== APP || typeof b.dados !== 'object' || b.dados === null) {
    throw new ErroBackup('Esse arquivo não é um backup do Telinha.');
  }
  if (typeof b.versao !== 'number' || b.versao > VERSAO) {
    throw new ErroBackup('Esse backup foi feito numa versão mais nova do Telinha. Atualize o app e tente de novo.');
  }
  return b as ArquivoBackup;
}

export function resumir(b: ArquivoBackup): ResumoBackup {
  const canais = Object.entries(b.dados)
    .filter(([k]) => k.startsWith(PREFIXO_CANAIS))
    .reduce((n, [, v]) => n + lista(v).length, 0);
  return {
    criadoEm: b.criadoEm,
    listas: lista(b.dados[CHAVES.playlists]).length,
    canais,
    favoritos: Array.isArray(b.dados[CHAVES.favoritos]) ? (b.dados[CHAVES.favoritos] as unknown[]).length : 0,
    servidores: lista(b.dados[CHAVES.servidores]).length,
    addons: lista(b.dados[CHAVES.addons]).length,
  };
}

/** Junta duas listas pelo campo-chave; quando os dois têm o mesmo item, vale o do `preferido`. */
function juntarPor(chave: string, preferido: unknown, outro: unknown) {
  const vistos = new Set(lista(preferido).map((i) => i[chave]));
  return [...lista(preferido), ...lista(outro).filter((i) => !vistos.has(i[chave]))];
}

/** Itens com data: fica o mais recente de cada um, do mais novo para o mais velho. */
function juntarPorData(chave: string, campoData: string, a: unknown, b: unknown) {
  const porChave = new Map<unknown, Record<string, unknown>>();
  for (const i of [...lista(a), ...lista(b)]) {
    const antes = porChave.get(i[chave]);
    if (!antes || Number(i[campoData] ?? 0) > Number(antes[campoData] ?? 0)) porChave.set(i[chave], i);
  }
  return [...porChave.values()].sort((x, y) => Number(y[campoData] ?? 0) - Number(x[campoData] ?? 0));
}

/**
 * Restaura o backup.
 * - substituir: o celular fica igual ao backup (listas e canais que não estão nele são apagados).
 * - juntar: soma o que falta; no que existe nos dois, ficam os dados e as preferências deste celular.
 * Depois é preciso recarregar o app para as telas lerem os dados novos.
 */
export async function restaurarBackup(b: ArquivoBackup, modo: 'substituir' | 'juntar') {
  const dados = b.dados;
  const lidas = await AsyncStorage.multiGet([
    ...Object.values(CHAVES),
    ...(await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIXO_CANAIS)),
  ]);
  // Só o que existe de verdade neste celular (chave sem valor conta como "não tem").
  const atuais = new Map(lidas.filter(([, v]) => v != null).map(([k, v]) => [k, lerJson(v)] as const));
  const gravar: [string, string][] = [];
  // Tudo é gravado em JSON, como as telas gravam (o valor de "mostrar fora do ar" vira true/false, que também é JSON).
  const set = (k: string, v: unknown) => gravar.push([k, JSON.stringify(v)]);

  if (modo === 'substituir') {
    // Canais de listas que não estão no backup saem junto.
    const apagar = [...atuais.keys()].filter((k) => k.startsWith(PREFIXO_CANAIS) && !(k in dados));
    if (apagar.length) await AsyncStorage.multiRemove(apagar);
    for (const [k, v] of Object.entries(dados)) {
      // Servidor já logado neste celular continua logado (o backup não traz token).
      if (k === CHAVES.servidores) set(k, juntarPor('id', lista(atuais.get(k)).filter((s) => lista(v).some((n) => n.id === s.id)), v));
      else set(k, v);
    }
  } else {
    set(CHAVES.playlists, juntarPor('id', atuais.get(CHAVES.playlists), dados[CHAVES.playlists]));
    for (const [k, v] of Object.entries(dados)) {
      if (k.startsWith(PREFIXO_CANAIS) && !atuais.has(k)) set(k, v);
    }
    const favoritos = [...new Set([...((atuais.get(CHAVES.favoritos) as string[]) ?? []), ...((dados[CHAVES.favoritos] as string[]) ?? [])])];
    set(CHAVES.favoritos, favoritos);
    set(CHAVES.historico, juntarPorData('refId', 'assistidoEm', atuais.get(CHAVES.historico), dados[CHAVES.historico]).slice(0, 20));
    set(CHAVES.continuar, juntarPorData('chave', 'atualizadoEm', atuais.get(CHAVES.continuar), dados[CHAVES.continuar]).slice(0, 60));
    set(CHAVES.progressoStremio, {
      ...((dados[CHAVES.progressoStremio] as object) ?? {}),
      ...((atuais.get(CHAVES.progressoStremio) as object) ?? {}),
    });
    set(CHAVES.servidores, juntarPor('id', atuais.get(CHAVES.servidores), dados[CHAVES.servidores]));
    set(CHAVES.addons, juntarPor('id', atuais.get(CHAVES.addons), dados[CHAVES.addons]));
    // Preferências: só preenche as que este celular ainda não tem.
    for (const k of PREFERENCIAS) if (!atuais.has(k) && k in dados) set(k, dados[k]);
  }
  await AsyncStorage.multiSet(gravar);
}
