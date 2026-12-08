import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ReactNode, useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useCarregar } from '../hooks/useCarregar';
import { abrirBibliotecaJellyfin, abrirItemJellyfin, continuarAssistindo } from '../navegacao';
import * as jf from '@telinha/core/sources/jellyfin';
import { useFontes } from '../store/fontes';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { Continuar } from '../store/continuar';
import { CartaoContinuar } from './CartaoContinuar';
import { EmptyState } from './EmptyState';
import { PosterJellyfin } from './PosterJellyfin';
import { SEGURAR } from '../textos';

const POR_CARROSSEL = 16;

/** Página inicial de um servidor Jellyfin na Biblioteca: "Continuar" e uma faixa por biblioteca. */
export function InicioServidor({ servidor }: { servidor: jf.ServidorJellyfin }) {
  useTemaAtual();
  const deviceId = useFontes((s) => s.deviceId);
  // Muda ao puxar para atualizar: cada faixa recarrega junto.
  const [rodada, setRodada] = useState(0);
  // Busca no servidor todo; espera a pessoa parar de digitar.
  const [texto, setTexto] = useState('');
  const [busca, setBusca] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setBusca(texto.trim()), 400);
    return () => clearTimeout(t);
  }, [texto]);

  const { dados, erro, carregando, recarregar } = useCarregar(
    () => Promise.all([jf.bibliotecas(servidor, deviceId), jf.continuarAssistindo(servidor, deviceId).catch(() => [])]),
    [servidor, deviceId, rodada],
  );
  const atualizar = useCallback(() => setRodada((r) => r + 1), []);
  const abrir = useCallback((i: jf.ItemJellyfin) => abrirItemJellyfin(servidor.id, i), [servidor.id]);

  if (!dados) {
    if (carregando) return <ActivityIndicator style={{ flex: 1 }} size="large" color={cores.destaque} />;
    const expirou = erro?.includes('Entre de novo');
    return (
      <EmptyState
        icone={expirou ? 'key-outline' : 'cloud-offline-outline'}
        titulo={expirou ? 'Entre de novo no servidor' : `Não consegui abrir ${servidor.nome}`}
        texto={erro}
        acao={
          expirou
            ? {
                rotulo: 'Entrar',
                onPress: () => router.push({ pathname: '/fontes/adicionar', params: { endereco: servidor.url, usuario: servidor.usuario } }),
              }
            : { rotulo: 'Tentar de novo', onPress: recarregar }
        }
      />
    );
  }

  const [bibliotecas, emAndamento] = dados;
  // O servidor devolve episódios; aqui aparece a série, uma vez, com o episódio mais recente.
  const continuar: Continuar[] = [];
  const vistos = new Set<string>();
  for (const i of emAndamento) {
    const c = jf.paraContinuar(servidor, i, jf.ticksParaSegundos(i.UserData?.PlaybackPositionTicks), jf.ticksParaSegundos(i.RunTimeTicks));
    if (vistos.has(c.metaId)) continue;
    vistos.add(c.metaId);
    continuar.push({ ...c, chave: `${c.fonteId}|${c.metaId}`, atualizadoEm: 0 });
  }
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={carregando} onRefresh={atualizar} tintColor={cores.textoSecundario} />}
    >
      <View style={styles.busca}>
        <Ionicons name="search" size={18} color={cores.textoSecundario} />
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder={`Buscar em ${servidor.nome}`}
          placeholderTextColor={cores.textoSecundario}
          style={styles.buscaTexto}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          onSubmitEditing={() => setBusca(texto.trim())}
        />
      </View>

      {busca ? (
        <ResultadosServidor servidor={servidor} deviceId={deviceId} termo={busca} onAbrir={abrir} />
      ) : (
        <>
        {continuar.length ? (
          <Faixa titulo="Continuar assistindo">
            <FlatList
              horizontal
              data={continuar}
              keyExtractor={(c) => c.chave}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.carrossel}
              renderItem={({ item }) => <CartaoContinuar item={item} formato="poster" removivel={false} onPress={continuarAssistindo} />}
            />
          </Faixa>
        ) : null}

        {bibliotecas.map((b) => (
          <FaixaBiblioteca key={`${b.Id}-${rodada}`} servidor={servidor} deviceId={deviceId} biblioteca={b} onAbrir={abrir} />
        ))}

        {!bibliotecas.length ? (
          <EmptyState icone="film-outline" titulo="Nenhuma biblioteca de vídeo" texto="Esse usuário não tem séries nem filmes no servidor." />
        ) : null}
        </>
      )}

      <Text style={styles.rodape}>
        {servidor.nome} · {servidor.usuario} · {SEGURAR} o nome do servidor acima para renomear ou sair
      </Text>
    </ScrollView>
  );
}

/** Resultados da busca no servidor, em grade de pôsteres. */
function ResultadosServidor({
  servidor,
  deviceId,
  termo,
  onAbrir,
}: {
  servidor: jf.ServidorJellyfin;
  deviceId: string;
  termo: string;
  onAbrir: (i: jf.ItemJellyfin) => void;
}) {
  const { width } = useWindowDimensions();
  const { dados, carregando, erro } = useCarregar(() => jf.buscar(servidor, deviceId, termo, 60), [servidor, deviceId, termo]);
  const colunas = Math.max(3, Math.floor((width - 32 + 12) / (116 + 12)));
  const largura = Math.floor((width - 32 - 12 * (colunas - 1)) / colunas);
  if (carregando && !dados) return <ActivityIndicator style={{ marginTop: 24 }} color={cores.destaque} />;
  if (!dados?.length) {
    return <EmptyState icone="search-outline" titulo="Nada encontrado" texto={erro ?? `Nada com "${termo}" em ${servidor.nome}.`} />;
  }
  return (
    <View style={styles.grade}>
      {dados.map((i) => (
        <PosterJellyfin key={i.Id} servidor={servidor} item={i} onPress={onAbrir} largura={largura} />
      ))}
    </View>
  );
}

function FaixaBiblioteca({
  servidor,
  deviceId,
  biblioteca,
  onAbrir,
}: {
  servidor: jf.ServidorJellyfin;
  deviceId: string;
  biblioteca: jf.ItemJellyfin;
  onAbrir: (i: jf.ItemJellyfin) => void;
}) {
  const { dados, carregando } = useCarregar(
    () => jf.itensDaBiblioteca(servidor, deviceId, biblioteca, { recentes: true, limite: POR_CARROSSEL }),
    [servidor, deviceId, biblioteca.Id],
  );
  if (!carregando && !dados?.Items.length) return null;
  return (
    <Faixa
      titulo={biblioteca.Name}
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
          renderItem={({ item }) => <PosterJellyfin servidor={servidor} item={item} onPress={onAbrir} largura={116} />}
        />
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

function Faixa({ titulo, total, onVerTudo, children }: { titulo: string; total?: number; onVerTudo?: () => void; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.cabecalho}>
        <Text style={styles.titulo} numberOfLines={1}>{titulo}</Text>
        {onVerTudo ? (
          <Pressable onPress={onVerTudo} hitSlop={10} style={styles.verTudo} accessibilityRole="link">
            <Text style={styles.verTudoTexto}>{total ? `Ver tudo (${total})` : 'Ver tudo'}</Text>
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
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, gap: 12 },
  titulo: { color: cores.texto, fontSize: 17, fontWeight: '700', flex: 1 },
  verTudo: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  verTudoTexto: { color: cores.destaque, fontSize: 14, fontWeight: '600' },
  esqueleto: { flexDirection: 'row', gap: 12, paddingHorizontal: 16 },
  esqueletoCapa: { width: 116, aspectRatio: 2 / 3, borderRadius: 10, backgroundColor: cores.superficie },
  rodape: { color: cores.textoSecundario, fontSize: 12, textAlign: 'center', paddingHorizontal: 24 },
  busca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  buscaTexto: { flex: 1, color: cores.texto, fontSize: 16, paddingVertical: 10 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: 16, alignItems: 'flex-start' },
}));
