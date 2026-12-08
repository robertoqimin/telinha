import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { selecionarCanais, usePlaylists } from '../store/playlists';
import { useFavoritos } from '../store/favoritos';
import { useHistorico } from '../store/historico';
import { useStatus } from '../store/status';
import { Channel } from '@telinha/core/types';

/** Verifica em segundo plano (com o app aberto) os canais ainda sem status recente. */
export function useVerificacaoAutomatica() {
  const canais = useCanais();
  const iniciado = usePlaylists((s) => s.iniciado);
  const carregando = usePlaylists((s) => s.carregando);
  const statusCarregado = useStatus((s) => s.carregado);
  useEffect(() => {
    if (!iniciado || carregando || !statusCarregado || !canais.length) return;
    useStatus.getState().verificar(paraVerificarSozinho(canais));
    // Ao voltar para o app (ex.: a internet voltou), confere os canais vencidos ou pendentes.
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active' && !useStatus.getState().verificando) useStatus.getState().verificar(paraVerificarSozinho(canais));
    });
    return () => sub.remove();
  }, [canais, iniciado, carregando, statusCarregado]);
}

/**
 * Quantos canais a verificação automática testa (a cada 6 horas). Listas grandes têm milhares de canais:
 * testar todos gastaria dados móveis e bateria. O resto fica cinza ("ainda não verificado") e pode ser
 * conferido em Ajustes → Verificar canais agora, ou ao abrir o canal.
 */
export const LIMITE_VERIFICACAO_AUTOMATICA = 1000;

/** Os canais que a verificação automática testa: favoritos e histórico primeiro, até o limite. */
function paraVerificarSozinho(canais: Channel[]) {
  return comPrioridade(canais).slice(0, LIMITE_VERIFICACAO_AUTOMATICA);
}

/** Favoritos e "Continuar assistindo" primeiro, para os canais mais usados ficarem verdes logo. */
function comPrioridade(canais: Channel[]): Channel[] {
  const primeiro = new Set([
    ...useFavoritos.getState().ids,
    ...useHistorico.getState().itens.filter((i) => i.tipo === 'canal').map((i) => i.refId),
  ]);
  if (!primeiro.size) return canais;
  return [...canais.filter((c) => primeiro.has(c.id)), ...canais.filter((c) => !primeiro.has(c.id))];
}

/**
 * Canais visíveis na aba Canais: esconde os fora do ar (a não ser que o usuário peça)
 * e aplica o filtro de lista.
 */
export function useCanaisVisiveis(listaId: string | null): Channel[] {
  const canais = useCanais();
  const registros = useStatus((s) => s.registros);
  const mostrarForaDoAr = useStatus((s) => s.mostrarForaDoAr);
  return useMemo(
    () =>
      canais.filter(
        (c) =>
          (!listaId || c.playlistId === listaId) &&
          (mostrarForaDoAr || registros[c.id]?.s !== 'fora-do-ar'),
      ),
    [canais, registros, mostrarForaDoAr, listaId],
  );
}

/** Canais das listas ativas. Memoizado para não recriar o array a cada render. */
export function useCanais(): Channel[] {
  const playlists = usePlaylists((s) => s.playlists);
  const canaisPorLista = usePlaylists((s) => s.canaisPorLista);
  return useMemo(() => selecionarCanais({ playlists, canaisPorLista }), [playlists, canaisPorLista]);
}

/** Categorias ordenadas pela quantidade de canais. */
export function useCategorias(canais: Channel[]): { nome: string; total: number }[] {
  return useMemo(() => {
    const contagem = new Map<string, number>();
    for (const c of canais) for (const cat of c.categorias) contagem.set(cat, (contagem.get(cat) ?? 0) + 1);
    return [...contagem]
      .map(([nome, total]) => ({ nome, total }))
      .sort((a, b) => (a.nome === 'Outros' ? 1 : b.nome === 'Outros' ? -1 : b.total - a.total));
  }, [canais]);
}

const idBase = (c: Pick<Channel, 'epgId'>) => c.epgId?.replace(/@.*$/, '').toLowerCase();
const nomeBase = (c: Pick<Channel, 'nome'>) => normalizar(c.nome).replace(/[^a-z0-9]/g, '');

/**
 * "O mesmo canal" em outra lista ou feed: mesmo tvg-id (sem o feed, ex.: "Band.br")
 * ou mesmo nome normalizado (ex.: um canal avulso chamado "Band").
 */
export function mesmoCanal(a: Pick<Channel, 'epgId' | 'nome'>, b: Pick<Channel, 'epgId' | 'nome'>): boolean {
  const ia = idBase(a);
  if (ia && ia === idBase(b)) return true;
  const na = nomeBase(a);
  return na.length > 1 && na === nomeBase(b);
}

/** Outros links do mesmo canal, os que estão no ar primeiro. Fora do ar ficam de fora. */
export function useReservas(canal: Channel | undefined): Channel[] {
  const canais = useCanais();
  const registros = useStatus((s) => s.registros);
  return useMemo(() => {
    if (!canal) return [];
    const peso = (c: Channel) => (registros[c.id]?.s === 'no-ar' ? 0 : 1);
    return canais
      .filter((c) => c.id !== canal.id && c.url !== canal.url && mesmoCanal(canal, c) && registros[c.id]?.s !== 'fora-do-ar')
      .sort((a, b) => peso(a) - peso(b));
    // Os status mudam durante a reprodução; a lista de reservas é calculada ao abrir o canal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canal, canais]);
}

const nomesNormalizados = new WeakMap<Channel, string>();

/** Nome do canal sem acentos e em minúsculas, calculado uma vez por canal (usado na busca). */
export function nomeParaBusca(canal: Channel): string {
  let nome = nomesNormalizados.get(canal);
  if (nome === undefined) {
    nome = normalizar(canal.nome);
    nomesNormalizados.set(canal, nome);
  }
  return nome;
}

export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
