import Ionicons from '@expo/vector-icons/Ionicons';
import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useCarregar } from '../hooks/useCarregar';
import { abrirCatalogoStremio, abrirMetaStremio, continuarAssistindo } from '../navegacao';
import * as st from '../sources/stremio';
import { useContinuar } from '../store/continuar';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { CartaoContinuar } from './CartaoContinuar';
import { EmptyState } from './EmptyState';
import { PosterStremio } from './PosterStremio';

const LARGURA = 116;

const nomeDoTipo: Record<string, string> = { movie: 'Filmes', series: 'Séries', channel: 'Canais', tv: 'TV' };

function tituloDoCatalogo(c: st.Catalogo) {
  const tipo = nomeDoTipo[c.type] ?? c.type;
  return c.name ? `${c.name} · ${tipo}` : tipo;
}

/** Página de um add-on do Stremio na Biblioteca: busca, "Continuar" e uma faixa por catálogo. */
export function InicioAddon({ addon }: { addon: st.AddonStremio }) {
  useTemaAtual();
  const [rodada, setRodada] = useState(0);
  const [texto, setTexto] = useState('');
  const [busca, setBusca] = useState('');
  const todosContinuar = useContinuar((s) => s.itens);
  const continuar = useMemo(() => todosContinuar.filter((c) => c.fonteId === addon.id), [todosContinuar, addon.id]);
  const vitrine = st.catalogosDeVitrine(addon);
  const deBusca = st.catalogosDeBusca(addon);
  const abrir = useCallback((m: st.MetaPrevia) => abrirMetaStremio(addon.id, m), [addon.id]);

  // Busca espera a pessoa parar de digitar.
  useEffect(() => {
    const t = setTimeout(() => setBusca(texto.trim()), 400);
    return () => clearTimeout(t);
  }, [texto]);

  const catalogos = busca ? deBusca : vitrine;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={false} onRefresh={() => setRodada((r) => r + 1)} tintColor={cores.textoSecundario} />}
    >
      {deBusca.length ? (
        <View style={styles.busca}>
          <Ionicons name="search" size={18} color={cores.textoSecundario} />
          <TextInput
            value={texto}
            onChangeText={setTexto}
            placeholder={`Buscar em ${st.nomeDoAddon(addon)}`}
            placeholderTextColor={cores.textoSecundario}
            style={styles.buscaTexto}
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
            onSubmitEditing={() => setBusca(texto.trim())}
          />
        </View>
      ) : null}

      {!busca && continuar.length ? (
        <Faixa titulo="Continuar assistindo">
          <FlatList
            horizontal
            data={continuar}
            keyExtractor={(c) => c.chave}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carrossel}
            renderItem={({ item }) => <CartaoContinuar item={item} formato="poster" onPress={continuarAssistindo} />}
          />
        </Faixa>
      ) : null}

      {catalogos.map((c) => (
        <FaixaCatalogo
          key={`${c.type}/${c.id}/${busca}/${rodada}`}
          addon={addon}
          catalogo={c}
          busca={busca || undefined}
          onAbrir={abrir}
        />
      ))}

      {!catalogos.length ? (
        <EmptyState
          icone="extension-puzzle-outline"
          titulo={busca ? 'Esse add-on não busca' : 'Sem catálogos para mostrar'}
          texto={busca ? undefined : 'Os catálogos deste add-on precisam de busca para aparecer.'}
        />
      ) : null}

      <Text style={styles.rodape}>{st.nomeDoAddon(addon)} · toque e segure o chip acima para renomear ou remover</Text>
    </ScrollView>
  );
}

function FaixaCatalogo({
  addon,
  catalogo,
  busca,
  onAbrir,
}: {
  addon: st.AddonStremio;
  catalogo: st.Catalogo;
  busca?: string;
  onAbrir: (m: st.MetaPrevia) => void;
}) {
  const { dados, carregando, erro } = useCarregar(() => st.catalogo(addon, catalogo, { search: busca }), [addon, catalogo, busca]);
  if (!carregando && !dados?.length) {
    // Sem resultado na busca: some. Na vitrine, mostra o erro para não sumir calado.
    if (busca || !erro) return null;
  }
  return (
    <Faixa titulo={tituloDoCatalogo(catalogo)} onVerTudo={busca ? undefined : () => abrirCatalogoStremio(addon.id, catalogo)}>
      {dados?.length ? (
        <FlatList
          horizontal
          data={dados}
          keyExtractor={(m) => m.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carrossel}
          renderItem={({ item }) => (
            <PosterStremio
              meta={item}
              onPress={onAbrir}
              largura={item.posterShape === 'landscape' ? 200 : item.posterShape === 'square' ? 140 : LARGURA}
            />
          )}
        />
      ) : erro ? (
        <Text style={[styles.rodape, { textAlign: 'left', paddingHorizontal: 16 }]}>{erro}</Text>
      ) : (
        <View style={styles.esqueleto}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={styles.esqueletoCapa} />
          ))}
        </View>
      )}
    </Faixa>
  );
}

function Faixa({ titulo, onVerTudo, children }: { titulo: string; onVerTudo?: () => void; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.cabecalho}>
        <Text style={styles.titulo} numberOfLines={1}>{titulo}</Text>
        {onVerTudo ? (
          <Pressable onPress={onVerTudo} hitSlop={10} style={styles.verTudo} accessibilityRole="link">
            <Text style={styles.verTudoTexto}>Ver tudo</Text>
            <Ionicons name="chevron-forward" size={16} color={cores.destaque} />
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  container: { paddingVertical: 12, gap: 22 },
  carrossel: { paddingHorizontal: 16, gap: 12 },
  busca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  buscaTexto: { flex: 1, color: cores.texto, fontSize: 16, paddingVertical: 10 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, gap: 12 },
  titulo: { color: cores.texto, fontSize: 17, fontWeight: '700', flex: 1 },
  verTudo: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  verTudoTexto: { color: cores.destaque, fontSize: 14, fontWeight: '600' },
  esqueleto: { flexDirection: 'row', gap: 12, paddingHorizontal: 16 },
  esqueletoCapa: { width: LARGURA, aspectRatio: 2 / 3, borderRadius: 10, backgroundColor: cores.superficie },
  rodape: { color: cores.textoSecundario, fontSize: 12, textAlign: 'center', paddingHorizontal: 24 },
}));
