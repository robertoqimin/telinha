import { useMemo } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { nomeParaBusca, normalizar, useCanaisVisiveis } from '../hooks/useCanais';
import { useCarregar } from '../hooks/useCarregar';
import { abrirCanal, abrirItemJellyfin, abrirMetaStremio, abrirMidia } from '../navegacao';
import * as jf from '@telinha/core/sources/jellyfin';
import * as st from '@telinha/core/sources/stremio';
import { useBiblioteca } from '../store/biblioteca';
import { useFontes } from '../store/fontes';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { Channel, Midia } from '@telinha/core/types';
import { ChannelCard } from './ChannelCard';
import { EmptyState } from './EmptyState';
import { MidiaCard } from './MidiaCard';
import { PosterJellyfin } from './PosterJellyfin';
import { PosterStremio } from './PosterStremio';
import { APARELHO } from '../textos';
import { useLarguraDoConteudo } from '../hooks/useLarguraDoConteudo';
import { LARGURA_POSTER } from '../tamanhos';

const MAXIMO_CANAIS = 40;
const ESPACO = 12;

type Resultado =
  | { tipo: 'canal'; chave: string; nome: string; canal: Channel }
  | { tipo: 'midia'; chave: string; nome: string; midia: Midia }
  | { tipo: 'jellyfin'; chave: string; nome: string; servidor: jf.ServidorJellyfin; item: jf.ItemJellyfin }
  | { tipo: 'stremio'; chave: string; nome: string; addonId: string; meta: st.MetaPrevia };

/** 0: começa com o termo; 1: alguma palavra começa com ele; 2: contém; 3: veio da fonte sem o termo no nome. */
function relevancia(nome: string, termo: string) {
  const n = normalizar(nome);
  if (n.startsWith(termo)) return 0;
  if (n.split(/[^a-z0-9]+/).some((p) => p.startsWith(termo))) return 1;
  if (n.includes(termo)) return 2;
  return 3;
}

/**
 * Busca geral da Início: canais, arquivos do celular, servidores Jellyfin e add-ons do Stremio
 * numa grade só, do resultado mais parecido com o que foi digitado para o menos parecido.
 */
export function BuscaInicio({ termo }: { termo: string }) {
  useTemaAtual();
  const width = useLarguraDoConteudo();
  const canais = useCanaisVisiveis(null);
  const midias = useBiblioteca((s) => s.midias);
  const servidores = useFontes((s) => s.servidores);
  const addons = useFontes((s) => s.addons);
  const deviceId = useFontes((s) => s.deviceId);
  const chave = normalizar(termo);

  // Colunas da largura dos pôsteres, como os pôsteres das faixas.
  const colunas = Math.max(3, Math.floor((width - 32 + ESPACO) / (LARGURA_POSTER + ESPACO)));
  const largura = Math.floor((width - 32 - ESPACO * (colunas - 1)) / colunas);

  const locais = useMemo<Resultado[]>(
    () => [
      ...canais
        .filter((c) => nomeParaBusca(c).includes(chave))
        .slice(0, MAXIMO_CANAIS)
        .map((c): Resultado => ({ tipo: 'canal', chave: `c/${c.id}`, nome: c.nome, canal: c })),
      ...midias
        .filter((m) => normalizar(m.nome).includes(chave))
        .map((m): Resultado => ({ tipo: 'midia', chave: `m/${m.id}`, nome: m.nome, midia: m })),
    ],
    [canais, midias, chave],
  );

  // Todas as fontes de uma vez; uma fonte fora do ar não atrapalha as outras.
  const buscaveis = addons.flatMap((a) => st.catalogosDeBusca(a).map((c) => ({ addon: a, catalogo: c })));
  const temFontes = servidores.length > 0 || buscaveis.length > 0;
  const { dados: remotos, carregando } = useCarregar(
    temFontes
      ? async () => {
          const partes = await Promise.all([
            ...servidores.map((s) =>
              jf
                .buscar(s, deviceId, termo)
                .then((itens) =>
                  itens.map((i): Resultado => ({ tipo: 'jellyfin', chave: `j/${s.id}/${i.Id}`, nome: i.Name, servidor: s, item: i })),
                )
                .catch(() => [] as Resultado[]),
            ),
            ...buscaveis.map(({ addon, catalogo }) =>
              st
                .catalogo(addon, catalogo, { search: termo })
                .then((metas) =>
                  metas.map((m): Resultado => ({ tipo: 'stremio', chave: `s/${addon.id}/${m.type}/${m.id}`, nome: m.name, addonId: addon.id, meta: m })),
                )
                .catch(() => [] as Resultado[]),
            ),
          ]);
          return partes.flat();
        }
      : null,
    [servidores, buscaveis.length, deviceId, termo],
  );

  const resultados = useMemo(() => {
    const vistos = new Set<string>();
    const todos = [...locais, ...(remotos ?? [])].filter((r) => (vistos.has(r.chave) ? false : (vistos.add(r.chave), true)));
    // Ordenação estável: dentro da mesma relevância, mantém a ordem de cada fonte.
    return todos
      .map((r, i) => ({ r, i, p: relevancia(r.nome, chave) }))
      .sort((a, b) => a.p - b.p || a.i - b.i)
      .map((x) => x.r);
  }, [locais, remotos, chave]);

  const procurando = temFontes && carregando;
  if (!resultados.length && !procurando) {
    return <EmptyState icone="search-outline" titulo="Nada encontrado" texto={`Nada com "${termo}" nos canais, no ${APARELHO} ou nas fontes.`} />;
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.resumo}>
        <Text style={styles.resumoTexto}>
          {resultados.length} {resultados.length === 1 ? 'resultado' : 'resultados'}
          {procurando ? ' · procurando nas fontes…' : ''}
        </Text>
        {procurando ? <ActivityIndicator size="small" color={cores.textoSecundario} /> : null}
      </View>
      <View style={styles.grade}>
        {resultados.map((r) => (
          <View key={r.chave} style={{ width: largura }}>
            <Cartao resultado={r} largura={largura} canais={locais} />
          </View>
        ))}
      </View>
    </View>
  );
}

function Cartao({ resultado: r, largura, canais }: { resultado: Resultado; largura: number; canais: Resultado[] }) {
  switch (r.tipo) {
    case 'canal':
      return (
        <ChannelCard
          canal={r.canal}
          largura={largura}
          // Deslizar no player passa pelos outros canais achados.
          onPress={(c) => abrirCanal(c, canais.flatMap((x) => (x.tipo === 'canal' ? [x.canal] : [])))}
        />
      );
    case 'midia':
      return <MidiaCard midia={r.midia} onPress={abrirMidia} variante="carrossel" largura={largura} />;
    case 'jellyfin':
      return <PosterJellyfin servidor={r.servidor} item={r.item} onPress={(i) => abrirItemJellyfin(r.servidor.id, i)} largura={largura} />;
    case 'stremio':
      return <PosterStremio meta={r.meta} onPress={(m) => abrirMetaStremio(r.addonId, m)} largura={largura} />;
  }
}

const styles = criarEstilos((cores) => ({
  resumo: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  resumoTexto: { color: cores.textoSecundario, fontSize: 13 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACO, paddingHorizontal: 16, alignItems: 'flex-start' },
}));
