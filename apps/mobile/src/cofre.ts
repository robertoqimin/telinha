// Cofre para segredos (tokens de login). No celular é o Keystore/Keychain, via expo-secure-store.
// A versão web/desktop fica em cofre.web.ts.
import * as SecureStore from 'expo-secure-store';

export const lerSegredo = (chave: string) => SecureStore.getItemAsync(chave);
export const gravarSegredo = (chave: string, valor: string) => SecureStore.setItemAsync(chave, valor);
export const apagarSegredo = (chave: string) => SecureStore.deleteItemAsync(chave);
