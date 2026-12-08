import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentProps, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEpg, useProgramacao } from '../store/epg';
import { useEhFavorito, useFavoritos } from '../store/favoritos';
import { useHistorico } from '../store/historico';
import { useMenuCanal } from '../store/menuCanal';
import { usePlaylists } from '../store/playlists';
import { useStatus } from '../store/status';
import { Programa } from '@telinha/core/sources/xmltv';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { Channel, StatusCanal } from '@telinha/core/types';
import { ChannelLogo } from './ChannelLogo';
import { FOLHA_CENTRAL, useFolhaCentral } from './folhaCentral';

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

/** "Amanhã", "Sábado, 29/11"… para separar os dias na programação. */
function nomeDoDia(ms: number) {
  const dia = new Date(ms);
  const amanha = new Date();
  amanha.setDate(amanha.getDate() + 1);
  if (dia.toDateString() === amanha.toDateString()) return 'Amanhã';
  const semana = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][dia.getDay()];
  return `${semana}, ${String(dia.getDate()).padStart(2, '0')}/${String(dia.getMonth() + 1).padStart(2, '0')}`;
}

const TEXTO_STATUS: Record<StatusCanal, string> = {
  'no-ar': 'No ar',
  'fora-do-ar': 'Fora do ar',
  desconhecido: 'Ainda não verificado',
};

/** Menu das listas: aparece por cima de tudo quando um canal recebe um toque longo. */
export function MenuCanal() {
  useTemaAtual();
  const canal = useMenuCanal((s) => s.canal);
  const fechar = useMenuCanal((s) => s.fechar);
  const assistir = useMenuCanal((s) => s.assistir);
  return (
    <Modal
      visible={!!canal}
      transparent
      animationType="fade"
      onRequestClose={fechar}
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
    >
      {canal ? <Folha canal={canal} fechar={fechar} assistir={assistir} /> : null}
    </Modal>
  );
}

function Folha({ canal, fechar, assistir }: { canal: Channel; fechar: () => void; assistir?: () => void }) {
  useTemaAtual();
  const margens = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const paisagem = width > height;
  const central = useFolhaCentral();
  return (
    <View style={[styles.fundo, paisagem && { alignItems: 'center' }, central && FOLHA_CENTRAL.fundo]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={fechar} accessibilityLabel="Fechar" />
      <View
        style={[
          styles.folha,
          { paddingBottom: 16 + margens.bottom, maxHeight: height * (paisagem ? 0.92 : 0.85) },
          paisagem && { width: Math.min(560, width - margens.left - margens.right - 32) },
          central && FOLHA_CENTRAL.folha,
        ]}
        accessibilityViewIsModal
      >
        {central ? null : <View style={styles.alca} />}
        <InfoCanal canal={canal} fechar={fechar} assistir={assistir} />
      </View>
    </View>
  );
}

/**
 * Informações, programação e ações do canal.
 * Usado no menu das listas e no painel do player (deslizar para cima no vídeo).
 */
export function InfoCanal({
  canal,
  fechar,
  assistir,
}: {
  canal: Channel;
  fechar: () => void;
  /** Sem ele (ex.: dentro do player), o botão Assistir não aparece. */
  assistir?: () => void;
}) {
  useTemaAtual();
  const favorito = useEhFavorito(canal.id);
  const registro = useStatus((s) => s.registros[canal.id]);
  const status: StatusCanal = registro?.s ?? 'desconhecido';
  const lista = usePlaylists((s) => s.playlists.find((p) => p.id === canal.playlistId)?.nome);
  const programacao = useProgramacao(canal);
  const minuto = useEpg((s) => s.minuto);
  const noContinuar = useHistorico((s) => s.itens.some((i) => i.refId === canal.id));

  const agora = minuto * 60_000;
  const atual = programacao[0] && programacao[0].inicio <= agora ? programacao[0] : undefined;
  const seguintes = atual ? programacao.slice(1) : programacao;
  const progresso = atual ? Math.min(1, Math.max(0, (agora - atual.inicio) / (atual.fim - atual.inicio))) : 0;
  const corStatus = status === 'no-ar' ? cores.noAr : status === 'fora-do-ar' ? cores.erro : cores.textoSecundario;

  function alternarFavorito() {
    useFavoritos.getState().alternar(canal.id);
    // Na lista, fecha o menu; no player, o painel continua aberto mostrando a estrela.
    if (assistir) fechar();
  }

  // No computador não há a folha de compartilhar do celular: copia o link do canal.
  const computador = Platform.OS === 'web';
  const [copiado, setCopiado] = useState(false);
  function compartilhar() {
    if (computador) {
      navigator.clipboard.writeText(canal.url).then(() => setCopiado(true), () => {});
      return;
    }
    Share.share({ message: `${canal.nome}\n${canal.url}` }).catch(() => {});
  }

  return (
    <View style={styles.info}>
      <View style={styles.cabecalho}>
        <ChannelLogo uri={canal.logo} tamanho={52} />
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
        <Pressable onPress={fechar} hitSlop={12} accessibilityLabel="Fechar">
          <Ionicons name="close-circle" size={28} color={cores.textoSecundario} />
        </Pressable>
      </View>

      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 16 }} showsVerticalScrollIndicator={false}>
        {atual ? (
          <View style={styles.caixa}>
            <Text style={styles.rotulo}>
              <Text style={{ color: cores.noAr }}>Agora</Text> · {hora(atual.inicio)}–{hora(atual.fim)}
            </Text>
            <Text style={styles.programa} numberOfLines={2}>{atual.titulo}</Text>
            <View style={styles.barra}>
              <View style={[styles.barraCheia, { width: `${progresso * 100}%` }]} />
            </View>
          </View>
        ) : null}

        {seguintes.length ? (
          <View>
            <Text style={styles.secao}>Programação</Text>
            <Grade programas={seguintes} />
          </View>
        ) : (
          <View style={styles.semGuia}>
            <Ionicons name="calendar-outline" size={18} color={cores.textoSecundario} />
            <Text style={[styles.detalhe, { flex: 1 }]}>
              {atual ? 'Sem mais programas no guia por enquanto.' : 'Este canal não tem programação no guia.'}
            </Text>
          </View>
        )}

        <View style={styles.dados}>
          {lista ? <Info icone="list" texto={`Lista: ${lista}`} /> : null}
          {canal.categorias.length ? <Info icone="pricetag-outline" texto={canal.categorias.join(' · ')} /> : null}
          <Info icone="link-outline" texto={canal.url} pequeno />
        </View>
      </ScrollView>

      <View style={styles.acoes}>
        {/* Assistir e, ao lado, tirar do "Continuar assistindo" (quando o canal está lá). */}
        {assistir || noContinuar ? (
          <View style={styles.acoesLinha}>
            {assistir ? (
              <Acao
                icone="play"
                texto="Assistir"
                destaque
                onPress={() => {
                  fechar();
                  assistir();
                }}
              />
            ) : null}
            {noContinuar ? (
              <Acao
                icone="close-circle-outline"
                texto="Remover"
                rotulo="Tirar do Continuar assistindo"
                onPress={() => {
                  useHistorico.getState().remover(canal.id);
                  fechar();
                }}
              />
            ) : null}
          </View>
        ) : null}
        <View style={styles.acoesLinha}>
          <Acao
            icone={favorito ? 'star' : 'star-outline'}
            texto={favorito ? 'Desfavoritar' : 'Favoritar'}
            onPress={alternarFavorito}
          />
          <Acao
            icone={computador ? (copiado ? 'checkmark' : 'copy-outline') : 'share-outline'}
            texto={computador ? (copiado ? 'Link copiado' : 'Copiar link') : 'Compartilhar'}
            onPress={compartilhar}
          />
        </View>
      </View>
    </View>
  );
}

/** Próximos programas, com o nome do dia quando passa da meia-noite. */
function Grade({ programas }: { programas: Programa[] }) {
  const hoje = new Date().toDateString();
  const dias = programas.map((p) => new Date(p.inicio).toDateString());
  return (
    <View>
      {programas.map((p, i) => {
        const novoDia = dias[i] !== (i ? dias[i - 1] : hoje);
        return (
          <View key={`${p.inicio}-${p.titulo}`}>
            {novoDia ? <Text style={styles.dia}>{nomeDoDia(p.inicio)}</Text> : null}
            <View style={styles.linhaPrograma} accessible accessibilityLabel={`${hora(p.inicio)}, ${p.titulo}`}>
              <Text style={styles.horaPrograma}>{hora(p.inicio)}</Text>
              <Text style={styles.tituloPrograma} numberOfLines={2}>{p.titulo}</Text>
            </View>
          </View>
        );
      })}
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

function Acao({
  icone,
  texto,
  rotulo,
  onPress,
  destaque,
}: {
  icone: Icone;
  texto: string;
  /** Nome lido pelo leitor de tela, quando o texto do botão é curto demais. */
  rotulo?: string;
  onPress: () => void;
  destaque?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.acao, destaque && styles.acaoDestaque, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={rotulo ?? texto}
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
    gap: 14,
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
  secao: { color: cores.texto, fontSize: 15, fontWeight: '700', marginBottom: 4 },
  dia: { color: cores.destaque, fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 2, textTransform: 'uppercase' },
  linhaPrograma: {
    flexDirection: 'row',
    gap: 14,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: cores.borda,
  },
  horaPrograma: { color: cores.textoSecundario, fontSize: 14, fontWeight: '600', width: 44, fontVariant: ['tabular-nums'] },
  tituloPrograma: { color: cores.texto, fontSize: 14, flex: 1 },
  semGuia: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  info: { flexShrink: 1, gap: 14 },
  dados: { gap: 8 },
  linhaInfo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  acoes: { gap: 8 },
  acoesLinha: { flexDirection: 'row', gap: 8 },
  acao: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: cores.fundo,
  },
  acaoDestaque: { backgroundColor: cores.destaque, flex: 2 },
  acaoTexto: { color: cores.texto, fontSize: 15, fontWeight: '600' },
}));
