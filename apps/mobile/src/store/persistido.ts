import AsyncStorage from '@react-native-async-storage/async-storage';

export async function ler<T>(chave: string, padrao: T): Promise<T> {
  try {
    const valor = await AsyncStorage.getItem(chave);
    return valor ? (JSON.parse(valor) as T) : padrao;
  } catch {
    return padrao;
  }
}

export function gravar(chave: string, valor: unknown) {
  AsyncStorage.setItem(chave, JSON.stringify(valor)).catch(() => {});
}
