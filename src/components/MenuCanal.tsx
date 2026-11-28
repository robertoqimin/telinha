import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentProps } from 'react';
import { Modal, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAgoraPassando, useEpg } from '../store/epg';
import { useEhFavorito, useFavoritos } from '../store/favoritos';
import { useMenuCanal } from '../store/menuCanal';
import { usePlaylists } from '../store/playlists';
import { useStatus } from '../store/status';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { Channel, StatusCanal } from '../types';
import { ChannelLogo } from './ChannelLogo';

function hora(ms: number) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function haQuanto(ms: number) {
  const min = Math.round((Date.now() - ms) / 60_000);
  if (min < 1) return 'agora mesmo';
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  return `há ${h} ${h === 1 ? 'hora' : 'horas'}`;
}

const TEXTO_STATUS: Record<StatusCanal, string> = {
  'no-ar': 'No ar',
  'fora-do-ar': 'Fora do ar',
  desconhecido: 'Ainda não verificado',
};

/** Fica no layout raiz; aparece quando algum canal recebe um toque longo. */
export function MenuCanal() {
  useTemaAtual();
  const canal = useMenuCanal((s) => s.canal);
  const fechar = useMenuCanal((s) => s.fechar);
  return (
    <Modal visible={!!canal} transparent animationType="fade" onRequestClose={fechar} statusBarTranslucent>
      {canal ? <Conteudo canal={canal} fechar={fechar} /> : null}
    </Modal>
  );
}

function Conteudo({ canal, fechar }: { canal: Channel; fechar: () => void }) {
  useTemaAtual();
  const baixo = useSafeAreaInsets().bottom;
  const favorito = useEhFavorito(canal.id);
  const registro = useStatus((s) => s.registros[canal.id]);
  const status: StatusCanal = registro?.s ?? 'desconhecido';
  const lista = usePlaylists((s) => s.playlists.find((p) => p.id === canal.playlistId)?.nome);
  const { atual, proximo } = useAgoraPassando(canal);
  const minuto = useEpg((s) => s.minuto);
  const assistir = useMenuCanal((s) => s.assistir);

  const progresso = atual ? Math.min(1, Math.max(0, (minuto * 60_000 - atual.inicio) / (atual.fim - atual.inicio))) : 0;
  const corStatus = status === 'no-ar' ? cores.noAr : status === 'fora-do-ar' ? cores.erro : cores.textoSecundario;

  function alternarFavorito() {
    useFavoritos.getState().alternar(canal.id);
    fechar();
  }

  function compartilhar() {
    Share.share({ message: `${canal.nome}\n${canal.url}` }).catch(() => {});
  }

  return (
    <View style={styles.fundo}>
      <Pressable style={StyleSheet.absoluteFill} onPress={fechar} accessibilityLabel="Fechar" />
      <View style={[styles.folha, { paddingBottom: 16 + baixo }]} accessibilityViewIsModal>
        <View style={styles.alca} />

        <View style={styles.cabecalho}>
          <ChannelLogo uri={canal.logo} tamanho={56} />
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.linhaNome}>
              <Text style={styles.nome} numberOfLines={2}>{canal.nome}</Text>
              {favorito ? <Ionicons name="star" size={16} color={cores.favorito} /> : null}
            </View>
            <View style={styles.linhaStatus}>
              <View style={[styles.ponto, { backgroundColor: corStatus }]} />
              <Text style={styles.detalhe}>
                {TEXTO_STATUS[status]}
                {registro ? ` · verificado ${haQuanto(registro.t)}` : ''}
              </Text>
            </View>
          </View>
        </View>

        {atual || proximo ? (
          <View style={styles.caixa}>
            {atual ? (
              <>
                <Text style={styles.rotulo}>
                  <Text style={{ color: cores.noAr }}>Agora</Text> · {hora(atual.inicio)}–{hora(atual.fim)}
                </Text>
                <Text style={styles.programa} numberOfLines={2}>{atual.titulo}</Text>
                <View style={styles.barra}>
                  <View style={[styles.barraCheia, { width: `${progresso * 100}%` }]} />
                </View>
              </>
            ) : null}
            {proximo ? (
              <Text style={styles.depois} numberOfLines={1}>
                Depois, às {hora(proximo.inicio)}: {proximo.titulo}
              </Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.info}>
          {lista ? <Info icone="list" texto={`Lista: ${lista}`} /> : null}
          {canal.categorias.length ? <Info icone="pricetag-outline" texto={canal.categorias.join(' · ')} /> : null}
          <Info icone="link-outline" texto={canal.url} pequeno />
        </View>

        <View style={styles.acoes}>
          <Acao
            icone="play"
            texto="Assistir"
            destaque
            onPress={() => {
              fechar();
              assistir?.();
            }}
          />
          <Acao
            icone={favorito ? 'star' : 'star-outline'}
            texto={favorito ? 'Remover dos favoritos' : 'Favoritar'}
            onPress={alternarFavorito}
          />
          <Acao icone="share-outline" texto="Compartilhar link" onPress={compartilhar} />
        </View>
      </View>
    </View>
  );
}

type Icone = ComponentProps<typeof Ionicons>['name'];

function Info({ icone, texto, pequeno }: { icone: Icone; texto: string; pequeno?: boolean }) {
  return (
    <View style={styles.linhaInfo}>
      <Ionicons name={icone} size={15} color={cores.textoSecundario} />
      <Text style={[styles.detalhe, { flex: 1 }, pequeno && { fontSize: 12 }]} numberOfLines={pequeno ? 1 : 2} selectable>
        {texto}
      </Text>
    </View>
  );
}

function Acao({ icone, texto, onPress, destaque }: { icone: Icone; texto: string; onPress: () => void; destaque?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.acao, destaque && styles.acaoDestaque, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
    >
      <Ionicons name={icone} size={20} color={destaque ? '#fff' : icone.startsWith('star') ? cores.favorito : cores.texto} />
      <Text style={[styles.acaoTexto, destaque && { color: '#fff' }]}>{texto}</Text>
    </Pressable>
  );
}

const styles = criarEstilos((cores) => ({
  fundo: { flex: 1, backgroundColor: cores.veu, justifyContent: 'flex-end' },
  folha: {
    backgroundColor: cores.superficie,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 16,
  },
  alca: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: cores.borda },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  linhaNome: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nome: { color: cores.texto, fontSize: 19, fontWeight: '700', flexShrink: 1 },
  linhaStatus: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ponto: { width: 8, height: 8, borderRadius: 4 },
  detalhe: { color: cores.textoSecundario, fontSize: 13 },
  caixa: { backgroundColor: cores.fundo, borderRadius: 12, padding: 14, gap: 6 },
  rotulo: { color: cores.textoSecundario, fontSize: 12, fontWeight: '600' },
  programa: { color: cores.texto, fontSize: 16, fontWeight: '600' },
  barra: { height: 4, borderRadius: 2, backgroundColor: cores.borda, overflow: 'hidden', marginTop: 2 },
  barraCheia: { height: 4, backgroundColor: cores.noAr },
  depois: { color: cores.textoSecundario, fontSize: 13, marginTop: 4 },
  info: { gap: 8 },
  linhaInfo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  acoes: { gap: 8 },
  acao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: cores.fundo,
  },
  acaoDestaque: { backgroundColor: cores.destaque, justifyContent: 'center' },
  acaoTexto: { color: cores.texto, fontSize: 16, fontWeight: '600' },
}));
