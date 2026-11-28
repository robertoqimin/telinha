import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Botao, Campo, MensagemErro } from '../../components/Form';
import { entrar, ErroJellyfin } from '../../sources/jellyfin';
import { useFontes } from '../../store/fontes';
import { criarEstilos, useTemaAtual } from '../../theme';

/** Adiciona um servidor Jellyfin como fonte da Biblioteca. */
export default function AdicionarFonte() {
  useTemaAtual();
  // Vem preenchido quando o acesso expirou e a pessoa precisa entrar de novo.
  const inicial = useLocalSearchParams<{ endereco?: string; usuario?: string }>();
  const [endereco, setEndereco] = useState(inicial.endereco ?? '');
  const [usuario, setUsuario] = useState(inicial.usuario ?? '');
  const [senha, setSenha] = useState('');
  const [entrando, setEntrando] = useState(false);
  const [erro, setErro] = useState<string>();

  async function confirmar() {
    setErro(undefined);
    setEntrando(true);
    try {
      const servidor = await entrar(endereco, usuario, senha, useFontes.getState().deviceId);
      useFontes.getState().adicionar(servidor);
      router.back();
    } catch (e) {
      setErro(e instanceof ErroJellyfin ? e.message : 'Algo deu errado. Tente de novo.');
      setEntrando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.topo}>
          <View style={styles.icone}>
            <Ionicons name="server" size={24} color="#fff" />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.titulo}>Servidor Jellyfin</Text>
            <Text style={styles.ajuda}>Séries e filmes do seu servidor aparecem na Biblioteca.</Text>
          </View>
        </View>

        <Campo
          rotulo="Endereço do servidor"
          value={endereco}
          onChangeText={setEndereco}
          placeholder="http://192.168.0.10:8096"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          textContentType="URL"
          returnKeyType="next"
        />
        <Campo
          rotulo="Usuário"
          value={usuario}
          onChangeText={setUsuario}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="username"
          autoComplete="username"
          returnKeyType="next"
        />
        <Campo
          rotulo="Senha"
          value={senha}
          onChangeText={setSenha}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          autoComplete="password"
          returnKeyType="go"
          onSubmitEditing={confirmar}
        />
        <Text style={styles.ajuda}>
          A senha só é usada para entrar e não fica salva no celular. Use um servidor seu ou um em que você tenha conta.
        </Text>

        <MensagemErro texto={erro} />

        <Botao
          rotulo="Entrar"
          icone="log-in"
          onPress={confirmar}
          carregando={entrando}
          desativado={!endereco.trim() || !usuario.trim()}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = criarEstilos((cores) => ({
  container: { padding: 16, gap: 16 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icone: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#7B3FE4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: { color: cores.texto, fontSize: 17, fontWeight: '700' },
  ajuda: { color: cores.textoSecundario, fontSize: 13 },
}));
