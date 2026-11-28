import { useMemo } from 'react';
import { FlatList, Text, View } from 'react-native';
import { nomeParaBusca, normalizar, useCanaisVisiveis } from '../hooks/useCanais';
import { useCarregar } from '../hooks/useCarregar';
import { abrirCanal, abrirItemJellyfin, abrirMetaStremio, abrirMidia } from '../navegacao';
import * as jf from '../sources/jellyfin';
import * as st from '../sources/stremio';
import { useBiblioteca } from '../store/biblioteca';
import { useFontes } from '../store/fontes';
import { criarEstilos, useTemaAtual } from '../theme';
import { ChannelCard } from './ChannelCard';
import { EmptyState } from './EmptyState';
import { Faixa } from './Faixa';
import { MidiaCard } from './MidiaCard';
import { PosterJellyfin } from './PosterJellyfin';
import { PosterStremio } from './PosterStremio';

const LARGURA = 116;
const MAXIMO = 30;
const nomeDoTipo: Record<string, string> = { movie: 'Filmes', series: 'Séries', channel: 'Canais', tv: 'TV' };

/**
 * Resultados da busca da Início, em faixas: canais, arquivos do celular e cada servidor
 * ou add-on que aceita busca. Faixas sem resultado somem.
 */
export function BuscaInicio({ termo }: { termo: string }) {
  useTemaAtual();
  const canais = useCanaisVisiveis(null);
  const midias = useBiblioteca((s) => s.midias);
  const servidores = useFontes((s) => s.servidores);
  const addons = useFontes((s) => s.addons);
  const chave = normalizar(termo);

  const canaisAchados = useMemo(() => canais.filter((c) => nomeParaBusca(c).includes(chave)), [canais, chave]);
  const midiasAchadas = useMemo(() => midias.filter((m) => normalizar(m.nome).includes(chave)), [midias, chave]);
  const buscaveis = addons.flatMap((a) => st.catalogosDeBusca(a).map((c) => ({ addon: a, catalogo: c })));
  const semFontes = !servidores.length && !buscaveis.length;

  if (semFontes && !canaisAchados.length && !midiasAchadas.length) {
    return <EmptyState icone="search-outline" titulo="Nada encontrado" texto={`Nenhum canal ou vídeo com "${termo}".`} />;
  }

  return (
    <View style={styles.lista}>
      {canaisAchados.length ? (
        <Faixa titulo="Canais" total={canaisAchados.length}>
          <FlatList
            horizontal
            data={canaisAchados.slice(0, MAXIMO)}
            keyExtractor={(c) => c.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carrossel}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => <ChannelCard canal={item} onPress={(c) => abrirCanal(c, canaisAchados)} />}
          />
        </Faixa>
      ) : null}

      {midiasAchadas.length ? (
        <Faixa titulo="No celular" total={midiasAchadas.length}>
          <FlatList
            horizontal
            data={midiasAchadas}
            keyExtractor={(m) => m.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.carrossel, { alignItems: 'flex-start' }]}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => <MidiaCard midia={item} onPress={abrirMidia} variante="carrossel" />}
          />
        </Faixa>
      ) : null}

      {servidores.map((s) => (
        <ResultadoJellyfin key={s.id} servidor={s} termo={termo} />
      ))}

      {buscaveis.map(({ addon, catalogo }) => (
        <ResultadoStremio key={`${addon.id}/${catalogo.type}/${catalogo.id}`} addon={addon} catalogo={catalogo} termo={termo} />
      ))}

      {!canaisAchados.length && !midiasAchadas.length ? (
        <Text style={styles.aviso}>Nenhum canal ou vídeo do celular com &quot;{termo}&quot;.</Text>
      ) : null}
    </View>
  );
}

function ResultadoJellyfin({ servidor, termo }: { servidor: jf.ServidorJellyfin; termo: string }) {
  const deviceId = useFontes((s) => s.deviceId);
  const { dados } = useCarregar(() => jf.buscar(servidor, deviceId, termo), [servidor, deviceId, termo]);
  if (!dados?.length) return null;
  return (
    <Faixa origem="Jellyfin" titulo={servidor.nome} total={dados.length}>
      <FlatList
        horizontal
        data={dados}
        keyExtractor={(i) => i.Id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.carrossel}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <PosterJellyfin servidor={servidor} item={item} onPress={(i) => abrirItemJellyfin(servidor.id, i)} largura={LARGURA} />
        )}
      />
    </Faixa>
  );
}

function ResultadoStremio({ addon, catalogo, termo }: { addon: st.AddonStremio; catalogo: st.Catalogo; termo: string }) {
  const { dados } = useCarregar(() => st.catalogo(addon, catalogo, { search: termo }), [addon, catalogo, termo]);
  if (!dados?.length) return null;
  const tipo = nomeDoTipo[catalogo.type] ?? catalogo.type;
  return (
    <Faixa origem={st.nomeDoAddon(addon)} titulo={catalogo.name ? `${catalogo.name} · ${tipo}` : tipo} total={dados.length}>
      <FlatList
        horizontal
        data={dados.slice(0, MAXIMO)}
        keyExtractor={(m) => m.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.carrossel}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <PosterStremio
            meta={item}
            onPress={(m) => abrirMetaStremio(addon.id, m)}
            largura={item.posterShape === 'landscape' ? 200 : item.posterShape === 'square' ? 140 : LARGURA}
          />
        )}
      />
    </Faixa>
  );
}

const styles = criarEstilos((cores) => ({
  lista: { gap: 22 },
  carrossel: { paddingHorizontal: 16, gap: 12 },
  aviso: { color: cores.textoSecundario, fontSize: 13, paddingHorizontal: 16 },
}));
