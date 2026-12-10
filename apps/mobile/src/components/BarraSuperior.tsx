import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { adicionarQualquerCoisa } from '../adicionar';
import { ABA_BUSCA_GERAL, DICA_BUSCA_GERAL, useBusca } from '../store/busca';
import { cores, criarEstilos, useTemaAtual } from '../theme';

const ICONE = require('../../assets/icon.png');

type Emcima = { hovered?: boolean };

/** Aba que fica no canto direito, como engrenagem, longe das abas de conteúdo. */
const ABA_AJUSTES = 'ajustes';

/**
 * Barra no topo do computador, no lugar das abas de baixo: logo, abas em pílula,
 * a busca, o botão "Adicionar" e, no canto, a engrenagem dos Ajustes. A busca é uma só e procura na aba aberta (canais em Canais,
 * a fonte escolhida na Biblioteca); nas outras abas é a busca geral, com resultados na Início.
 */
export function BarraSuperior({ state, descriptors, navigateToTab }: BottomTabBarProps) {
  useTemaAtual();
  const abaAtual = state.routes[state.index]?.name;
  // Aba com busca própria registrada (dica) busca nela mesma; senão, busca geral.
  const dicaDaAba = useBusca((s) => (abaAtual ? s.dicas[abaAtual] : undefined));
  const escopo = dicaDaAba && abaAtual ? abaAtual : ABA_BUSCA_GERAL;
  const dica = dicaDaAba ?? DICA_BUSCA_GERAL;
  const texto = useBusca((s) => s.textos[escopo] ?? '');
  const definir = useBusca((s) => s.definir);
  // No tablet a barra fica embaixo da barra de status (e do recorte da câmera, deitado).
  const margens = useSafeAreaInsets();

  const chaveDaInicio = state.routes.find((r) => r.name === 'inicio')?.key;
  const ajustes = state.routes.find((r) => r.name === ABA_AJUSTES);
  const naAbaAjustes = abaAtual === ABA_AJUSTES;
  const irParaInicio = () => chaveDaInicio && navigateToTab(chaveDaInicio);

  function buscar(novo: string) {
    definir(escopo, novo);
    // A busca geral mostra os resultados na Início.
    if (escopo === ABA_BUSCA_GERAL && novo.trim() && abaAtual !== ABA_BUSCA_GERAL) irParaInicio();
  }

  return (
    <View
      style={[
        styles.barra,
        { height: 60 + margens.top, paddingTop: margens.top, paddingLeft: 20 + margens.left, paddingRight: 20 + margens.right },
      ]}
    >
      <Pressable onPress={irParaInicio} style={styles.marca} accessibilityRole="link" accessibilityLabel="Telinha, ir para a Início">
        <Image source={ICONE} style={styles.logo} />
        <Text style={styles.nomeApp}>Telinha</Text>
      </Pressable>

      <View style={styles.abas} accessibilityRole="tablist">
        {state.routes.map((rota, i) => {
          if (rota.name === ABA_AJUSTES) return null;
          const ativa = i === state.index;
          const titulo = descriptors[rota.key]?.options.title ?? rota.name;
          return (
            <Pressable
              key={rota.key}
              onPress={() => navigateToTab(rota.key)}
              style={({ hovered }: Emcima) => [styles.aba, ativa ? styles.abaAtiva : hovered && styles.abaEmCima]}
              accessibilityRole="tab"
              accessibilityState={{ selected: ativa }}
            >
              <Text style={[styles.abaTexto, ativa && styles.abaTextoAtivo]}>{titulo}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flex: 1 }} />

      <View style={styles.busca}>
        <Ionicons name="search" size={16} color={cores.textoSecundario} />
        <TextInput
          value={texto}
          onChangeText={buscar}
          placeholder={dica}
          placeholderTextColor={cores.textoSecundario}
          style={styles.buscaTexto}
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => buscar(texto)}
          accessibilityLabel={dica}
        />
        {texto ? (
          <Pressable onPress={() => definir(escopo, '')} hitSlop={10} accessibilityLabel="Limpar busca">
            <Ionicons name="close-circle" size={16} color={cores.textoSecundario} />
          </Pressable>
        ) : null}
      </View>

      <Pressable
        onPress={adicionarQualquerCoisa}
        style={({ hovered }: Emcima) => [styles.adicionar, hovered && { opacity: 0.85 }]}
        accessibilityRole="button"
        accessibilityLabel="Adicionar lista, vídeo, servidor ou add-on"
      >
        <Ionicons name="add" size={18} color="#fff" />
        <Text style={styles.adicionarTexto}>Adicionar</Text>
      </Pressable>

      {ajustes ? (
        <Pressable
          onPress={() => navigateToTab(ajustes.key)}
          style={({ hovered }: Emcima) => [styles.engrenagem, naAbaAjustes ? styles.abaAtiva : hovered && styles.abaEmCima]}
          accessibilityRole="tab"
          accessibilityState={{ selected: naAbaAjustes }}
          accessibilityLabel="Ajustes"
        >
          <Ionicons
            name={naAbaAjustes ? 'settings' : 'settings-outline'}
            size={20}
            color={naAbaAjustes ? cores.texto : cores.textoSecundario}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 60,
    paddingHorizontal: 20,
    backgroundColor: cores.fundo,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
  },
  marca: { flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: 12 },
  logo: { width: 28, height: 28, borderRadius: 7 },
  nomeApp: { color: cores.texto, fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  abas: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  aba: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  abaAtiva: { backgroundColor: cores.superficie },
  abaEmCima: { backgroundColor: cores.superficie, opacity: 0.7 },
  abaTexto: { color: cores.textoSecundario, fontSize: 15, fontWeight: '600' },
  abaTextoAtivo: { color: cores.texto },
  busca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    // Encolhe em janelas estreitas para a engrenagem dos Ajustes caber no canto.
    flexBasis: 300,
    flexShrink: 1,
    minWidth: 180,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 19,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  // Sem o contorno de foco do navegador (no celular essa propriedade não existe).
  buscaTexto: { flex: 1, color: cores.texto, fontSize: 14, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) } as object,
  adicionar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: cores.destaque,
  },
  adicionarTexto: { color: '#fff', fontSize: 15, fontWeight: '700' },
  engrenagem: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
}));
