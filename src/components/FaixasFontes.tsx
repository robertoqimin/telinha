import { FlatList, StyleSheet, View } from 'react-native';
import { useCarregar } from '../hooks/useCarregar';
import { abrirBibliotecaJellyfin, abrirCatalogoStremio, abrirItemJellyfin, abrirMetaStremio } from '../navegacao';
import * as jf from '../sources/jellyfin';
import * as st from '../sources/stremio';
import { useFontes } from '../store/fontes';
import { criarEstilos, useTemaAtual } from '../theme';
import { Faixa } from './Faixa';
import { PosterJellyfin } from './PosterJellyfin';
import { PosterStremio } from './PosterStremio';

const LARGURA = 116;
const POR_FAIXA = 16;
/** Quantas faixas cada servidor ou add-on pode colocar na Início. */
const POR_FONTE = 3;

const nomeDoTipo: Record<string, string> = { movie: 'Filmes', series: 'Séries', channel: 'Canais', tv: 'TV' };

/** Uma faixa vinda da Biblioteca: biblioteca de um servidor Jellyfin ou catálogo de um add-on. */
export type FaixaDeFonte =
  | { tipo: 'jellyfin'; chave: string; servidor: jf.ServidorJellyfin; biblioteca: jf.ItemJellyfin }
  | { tipo: 'stremio'; chave: string; addon: st.AddonStremio; catalogo: st.Catalogo };

/**
 * Faixas das fontes para misturar na Início, intercalando servidores e add-ons.
 * Servidor fora do ar simplesmente não contribui.
 */
export function useFaixasDasFontes(rodada: number): FaixaDeFonte[] {
  const servidores = useFontes((s) => s.servidores);
  const addons = useFontes((s) => s.addons);
  const deviceId = useFontes((s) => s.deviceId);

  const { dados: doJellyfin } = useCarregar(
    servidores.length && deviceId
      ? () =>
          Promise.all(
            servidores.map((s) =>
              jf
                .bibliotecas(s, deviceId)
                .then((bs) => bs.slice(0, POR_FONTE).map((b): FaixaDeFonte => ({ tipo: 'jellyfin', chave: `${s.id}/${b.Id}`, servidor: s, biblioteca: b })))
                .catch(() => [] as FaixaDeFonte[]),
            ),
          )
      : null,
    [servidores, deviceId, rodada],
  );

  const doStremio = addons.map((a) =>
    st
      .catalogosDeVitrine(a)
      .slice(0, POR_FONTE)
      .map((c): FaixaDeFonte => ({ tipo: 'stremio', chave: `${a.id}/${c.type}/${c.id}`, addon: a, catalogo: c })),
  );

  // Intercala as fontes: 1ª faixa de cada uma, depois a 2ª de cada uma…
  const grupos = [...(doJellyfin ?? []), ...doStremio];
  const resultado: FaixaDeFonte[] = [];
  for (let i = 0; i < POR_FONTE; i++) for (const g of grupos) if (g[i]) resultado.push(g[i]);
  return resultado;
}

/** Desenha uma faixa de fonte na Início; some se a fonte não trouxer nada. */
export function FaixaFonte({ faixa }: { faixa: FaixaDeFonte }) {
  return faixa.tipo === 'jellyfin' ? <FaixaJellyfin faixa={faixa} /> : <FaixaStremio faixa={faixa} />;
}

function FaixaJellyfin({ faixa }: { faixa: Extract<FaixaDeFonte, { tipo: 'jellyfin' }> }) {
  useTemaAtual();
  const { servidor, biblioteca } = faixa;
  const deviceId = useFontes((s) => s.deviceId);
  const { dados, carregando } = useCarregar(
    () => jf.itensDaBiblioteca(servidor, deviceId, biblioteca, { recentes: true, limite: POR_FAIXA }),
    [servidor, deviceId, biblioteca.Id],
  );
  if (!carregando && !dados?.Items.length) return null;
  return (
    <Faixa
      origem={servidor.nome}
      titulo={`Novos em ${biblioteca.Name}`}
      total={dados?.TotalRecordCount}
      onVerTudo={() => abrirBibliotecaJellyfin(servidor.id, biblioteca)}
    >
      {dados ? (
        <FlatList
          horizontal
          data={dados.Items}
          keyExtractor={(i) => i.Id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carrossel}
          renderItem={({ item }) => (
            <PosterJellyfin servidor={servidor} item={item} onPress={(i) => abrirItemJellyfin(servidor.id, i)} largura={LARGURA} />
          )}
        />
      ) : (
        <Esqueleto />
      )}
    </Faixa>
  );
}

function FaixaStremio({ faixa }: { faixa: Extract<FaixaDeFonte, { tipo: 'stremio' }> }) {
  useTemaAtual();
  const { addon, catalogo } = faixa;
  const { dados, carregando } = useCarregar(() => st.catalogo(addon, catalogo), [addon, catalogo]);
  if (!carregando && !dados?.length) return null;
  const tipo = nomeDoTipo[catalogo.type] ?? catalogo.type;
  return (
    <Faixa
      origem={st.nomeDoAddon(addon)}
      titulo={catalogo.name ? `${catalogo.name} · ${tipo}` : tipo}
      onVerTudo={() => abrirCatalogoStremio(addon.id, catalogo)}
    >
      {dados ? (
        <FlatList
          horizontal
          data={dados.slice(0, POR_FAIXA)}
          keyExtractor={(m) => m.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carrossel}
          renderItem={({ item }) => (
            <PosterStremio
              meta={item}
              onPress={(m) => abrirMetaStremio(addon.id, m)}
              largura={item.posterShape === 'landscape' ? 200 : item.posterShape === 'square' ? 140 : LARGURA}
            />
          )}
        />
      ) : (
        <Esqueleto />
      )}
    </Faixa>
  );
}

function Esqueleto() {
  useTemaAtual();
  return (
    <View style={styles.esqueleto}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={styles.capa} />
      ))}
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  carrossel: { paddingHorizontal: 16, gap: 12 },
  esqueleto: { flexDirection: 'row', gap: 12, paddingHorizontal: 16 },
  capa: {
    width: LARGURA,
    aspectRatio: 2 / 3,
    borderRadius: 10,
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
}));
