import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pressionavel as Pressable } from './Pressionavel';
import { formatarDuracao, uriDoArquivo } from '../store/biblioteca';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { Midia } from '@telinha/core/types';
import { LARGURA_POSTER, LINHAS_NOME } from '../tamanhos';
import { usePreviaAoPassar } from './PreviaFlutuante';

type Props = {
  midia: Midia;
  onPress: (midia: Midia) => void;
  onLongPress?: (midia: Midia) => void;
  /** 'grade' na Biblioteca; 'carrossel' na Início, em pé (2:3) como os pôsteres. */
  variante?: 'grade' | 'carrossel';
  /** Largura fixa no formato em pé (ex.: grade da busca). */
  largura?: number;
};

/** Miniatura, duração e barra de progresso de um vídeo ou áudio da biblioteca. */
export const MidiaCard = memo(function MidiaCard({ midia, onPress, onLongPress, variante = 'grade', largura }: Props) {
  useTemaAtual();
  const progresso = midia.duracao > 0 ? Math.min(1, midia.posicao / midia.duracao) : 0;
  const restante = midia.duracao > 0 && midia.posicao > 0 ? midia.duracao - midia.posicao : 0;
  const abrir = () => onPress(midia);
  const previa = usePreviaAoPassar(
    () => ({
      titulo: midia.nome,
      imagem: midia.miniatura ? uriDoArquivo(midia.miniatura) : undefined,
      imagemLarga: midia.miniatura ? uriDoArquivo(midia.miniatura) : undefined,
      detalhes: [midia.tipo === 'audio' ? 'Áudio' : 'Vídeo', midia.duracao ? formatarDuracao(midia.duracao) : ''].filter(Boolean),
      progresso: progresso || undefined,
      legendaProgresso: restante ? `Faltam ${formatarDuracao(restante)}` : undefined,
      acoes: [{ texto: restante ? 'Continuar' : 'Abrir', icone: 'play', destaque: true, acao: abrir }],
    }),
    abrir,
    onLongPress ? () => onLongPress(midia) : undefined,
  );

  return (
    <Pressable
      {...previa}
      onPress={abrir}
      onLongPress={onLongPress ? () => onLongPress(midia) : undefined}
      delayLongPress={350}
      style={({ pressed }) => [
        styles.cartao,
        variante === 'carrossel' && styles.carrossel,
        variante === 'carrossel' && largura ? { width: largura } : null,
        pressed && { opacity: 0.6 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${midia.nome}, ${midia.tipo === 'audio' ? 'áudio' : 'vídeo'}${
        midia.duracao ? `, ${formatarDuracao(midia.duracao)}` : ''
      }${restante ? `, faltam ${formatarDuracao(restante)}` : ''}`}
      accessibilityHint={onLongPress ? 'Toque para abrir. Toque e segure para renomear ou excluir.' : 'Toque para abrir.'}
    >
      <View style={[styles.capa, variante === 'carrossel' && styles.capaEmPe]}>
        {midia.miniatura ? (
          <Image source={{ uri: uriDoArquivo(midia.miniatura) }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <Ionicons
            name={midia.tipo === 'audio' ? 'musical-notes' : 'film'}
            size={36}
            color={midia.tipo === 'audio' ? cores.favorito : cores.textoSecundario}
          />
        )}
        {midia.duracao > 0 ? (
          <View style={styles.duracao}>
            <Text style={styles.duracaoTexto}>{formatarDuracao(midia.duracao)}</Text>
          </View>
        ) : null}
        {progresso > 0 ? (
          <View style={styles.barra}>
            <View style={[styles.barraCheia, { width: `${progresso * 100}%` }]} />
          </View>
        ) : null}
      </View>
      <Text style={styles.nome} numberOfLines={LINHAS_NOME}>{midia.nome}</Text>
      {restante > 0 ? <Text style={styles.detalhe}>Faltam {formatarDuracao(restante)}</Text> : null}
    </Pressable>
  );
});

const styles = criarEstilos((cores) => ({
  cartao: { flex: 1, gap: 6 },
  carrossel: { flex: 0, width: LARGURA_POSTER },
  capaEmPe: { aspectRatio: 2 / 3 },
  capa: {
    aspectRatio: 16 / 9,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  duracao: {
    position: 'absolute',
    right: 6,
    bottom: 8,
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  duracaoTexto: { color: '#fff', fontSize: 11, fontWeight: '600', fontVariant: ['tabular-nums'] },
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
  barraCheia: { height: 3, backgroundColor: cores.erro },
  nome: { color: cores.texto, fontSize: 13, fontWeight: '500' },
  detalhe: { color: cores.textoSecundario, fontSize: 11, marginTop: -3 },
}));
