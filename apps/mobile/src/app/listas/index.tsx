import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { perguntar } from '../../components/Dialogo';
import { EmptyState } from '../../components/EmptyState';
import { JanelaCentral } from '../../components/JanelaCentral';
import { temMouse } from '../../tamanhos';
import { usePlaylists } from '../../store/playlists';
import { useStatus } from '../../store/status';
import { tempoRelativo } from '@telinha/core/tempo';
import { CHAVE_NO_COMPUTADOR, cores, criarEstilos, useTemaAtual } from '../../theme';
import { Playlist } from '@telinha/core/types';

const ROTULO_TIPO: Record<Playlist['tipo'], string> = {
  padrao: 'Lista padrão',
  url: 'Link',
  arquivo: 'Arquivo',
  avulso: 'Canais avulsos',
};

export default function MinhasListas() {
  useTemaAtual();
  const playlists = usePlaylists((s) => s.playlists);

  // No cabeçalho da tela (celular) ou da janela (computador).
  const adicionar = (
    <Pressable onPress={() => router.push('/listas/adicionar')} hitSlop={12} accessibilityLabel="Adicionar lista" style={{ paddingHorizontal: 4 }}>
      <Ionicons name="add" size={28} color={cores.destaque} />
    </Pressable>
  );

  return (
    <JanelaCentral titulo="Minhas listas" acoes={adicionar}>
      <Stack.Screen options={{ headerRight: () => adicionar }} />
      <FlatList
        data={playlists}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.container}
        renderItem={({ item }) => <CartaoLista playlist={item} />}
        ListEmptyComponent={
          <EmptyState
            icone="list-outline"
            titulo="Nenhuma lista"
            texto="Adicione uma lista IPTV por link, arquivo ou um canal avulso."
            acao={{ rotulo: 'Adicionar lista', onPress: () => router.push('/listas/adicionar') }}
          />
        }
      />
    </JanelaCentral>
  );
}

function CartaoLista({ playlist }: { playlist: Playlist }) {
  useTemaAtual();
  const canais = usePlaylists((s) => s.canaisPorLista[playlist.id]);
  const atualizando = usePlaylists((s) => s.atualizando.includes(playlist.id));
  const { atualizarLista, renomear, alternarAtiva, excluir } = usePlaylists.getState();
  const registros = useStatus((s) => s.registros);
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState(playlist.nome);

  const noAr = canais?.filter((c) => registros[c.id]?.s === 'no-ar').length;
  const verificados = canais?.filter((c) => registros[c.id]).length ?? 0;

  function salvarNome() {
    setEditando(false);
    if (nome.trim() && nome.trim() !== playlist.nome) renomear(playlist.id, nome);
    else setNome(playlist.nome);
  }

  function confirmarExclusao() {
    perguntar({
      titulo: 'Excluir lista?',
      mensagem: `"${playlist.nome}" e os ${playlist.totalCanais} canais dela vão sair do app.`,
      confirmar: 'Excluir',
      perigo: true,
      acao: () => excluir(playlist.id),
    });
  }

  function verificarAgora() {
    if (canais?.length) useStatus.getState().verificar(canais, { forcar: true });
  }

  return (
    // Deslizar para a esquerda revela o botão de excluir.
    <ReanimatedSwipeable
      // Com mouse, arrastar o cartão não é natural: lá fica só o botão Excluir.
      enabled={!temMouse}
      friction={2}
      rightThreshold={60}
      overshootRight={false}
      containerStyle={styles.swipe}
      renderRightActions={(_p, _t, metodos) => (
        <Pressable
          style={styles.excluirDeslizando}
          onPress={() => {
            metodos.close();
            confirmarExclusao();
          }}
          accessibilityLabel={`Excluir ${playlist.nome}`}
        >
          <Ionicons name="trash" size={22} color="#fff" />
          <Text style={styles.excluirTexto}>Excluir</Text>
        </Pressable>
      )}
    >
      <View style={[styles.cartao, !playlist.ativa && { opacity: 0.6 }]}>
        <View style={styles.topo}>
          <View style={{ flex: 1, gap: 2 }}>
            {editando ? (
              <TextInput
                value={nome}
                onChangeText={setNome}
                onBlur={salvarNome}
                onSubmitEditing={salvarNome}
                autoFocus
                style={styles.inputNome}
                returnKeyType="done"
                selectTextOnFocus
              />
            ) : (
              <Text style={styles.nome} numberOfLines={1}>{playlist.nome}</Text>
            )}
            <Text style={styles.tipo}>{ROTULO_TIPO[playlist.tipo]}</Text>
          </View>
          <Switch
            value={playlist.ativa}
            onValueChange={() => alternarAtiva(playlist.id)}
            trackColor={{ true: cores.destaque, false: cores.borda }}
            {...CHAVE_NO_COMPUTADOR}
            accessibilityLabel={playlist.ativa ? 'Desativar lista' : 'Ativar lista'}
          />
        </View>

        <View style={styles.numeros}>
          <Numero valor={playlist.totalCanais} rotulo="canais" />
          <Numero
            valor={noAr ?? '—'}
            rotulo={verificados < (canais?.length ?? 0) ? `no ar (${verificados}/${canais?.length})` : 'no ar'}
            cor={cores.noAr}
          />
          <Numero valor={tempoRelativo(playlist.atualizadaEm)} rotulo="atualizada" pequeno />
        </View>

        <View style={styles.acoes}>
          {playlist.url ? (
            <Acao
              icone="refresh"
              rotulo="Atualizar"
              onPress={() => atualizarLista(playlist.id)}
              carregando={atualizando}
            />
          ) : null}
          <Acao icone="pulse" rotulo="Verificar" onPress={verificarAgora} desativado={!canais?.length} />
          <Acao icone="pencil" rotulo="Renomear" onPress={() => setEditando(true)} />
          <Acao icone="trash" rotulo="Excluir" onPress={confirmarExclusao} perigo />
        </View>
      </View>
    </ReanimatedSwipeable>
  );
}

function Numero({ valor, rotulo, cor, pequeno }: { valor: number | string; rotulo: string; cor?: string; pequeno?: boolean }) {
  useTemaAtual();
  return (
    <View style={{ flex: 1 }}>
      <Text style={[styles.numero, pequeno && { fontSize: 14 }, cor ? { color: cor } : null]} numberOfLines={1}>
        {valor}
      </Text>
      <Text style={styles.numeroRotulo} numberOfLines={1}>{rotulo}</Text>
    </View>
  );
}

type AcaoProps = {
  icone: React.ComponentProps<typeof Ionicons>['name'];
  rotulo: string;
  onPress: () => void;
  carregando?: boolean;
  desativado?: boolean;
  perigo?: boolean;
};

function Acao({ icone, rotulo, onPress, carregando, desativado, perigo }: AcaoProps) {
  useTemaAtual();
  const cor = perigo ? cores.erro : cores.texto;
  return (
    <Pressable
      onPress={onPress}
      disabled={carregando || desativado}
      style={({ pressed }) => [styles.acao, (pressed || desativado) && { opacity: 0.5 }]}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
    >
      {carregando ? <ActivityIndicator size="small" color={cor} /> : <Ionicons name={icone} size={18} color={cor} />}
      <Text style={[styles.acaoTexto, { color: cor }]}>{rotulo}</Text>
    </Pressable>
  );
}

const styles = criarEstilos((cores) => ({
  // No computador a lista não estica na janela toda.
  container: { padding: 16, gap: 12, flexGrow: 1, width: '100%', maxWidth: 760, alignSelf: 'center' },
  cartao: {
    padding: 14,
    gap: 14,
    borderRadius: 14,
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  swipe: { borderRadius: 14 },
  excluirDeslizando: {
    width: 96,
    marginLeft: 10,
    borderRadius: 14,
    backgroundColor: cores.erro,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  excluirTexto: { color: '#fff', fontWeight: '600', fontSize: 13 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nome: { color: cores.texto, fontSize: 17, fontWeight: '700' },
  inputNome: {
    color: cores.texto,
    fontSize: 17,
    fontWeight: '700',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: cores.destaque,
  },
  tipo: { color: cores.textoSecundario, fontSize: 12 },
  numeros: { flexDirection: 'row', gap: 8 },
  numero: { color: cores.texto, fontSize: 20, fontWeight: '700' },
  numeroRotulo: { color: cores.textoSecundario, fontSize: 12 },
  acoes: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cores.borda, paddingTop: 10 },
  acao: { alignItems: 'center', gap: 4, paddingHorizontal: 6, minWidth: 64 },
  acaoTexto: { fontSize: 12, fontWeight: '500' },
}));
