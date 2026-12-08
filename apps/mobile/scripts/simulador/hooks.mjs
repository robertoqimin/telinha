// Troca os módulos nativos do app por versões em memória, para testar a lógica no Node.
const AQUI = new URL('.', import.meta.url).href;
const TROCAS = {
  '@react-native-async-storage/async-storage': 'async-storage.mjs',
  'expo-file-system': 'file-system.mjs',
  'expo-constants': 'expo.mjs',
  'expo-sharing': 'expo.mjs',
  'react-native': 'react-native.mjs',
};
export async function resolve(spec, ctx, next) {
  if (TROCAS[spec]) return { url: AQUI + TROCAS[spec], shortCircuit: true };
  // O código do app importa sem a extensão .ts (o Metro resolve; o Node não).
  if (spec.startsWith('.') && !/\.(m?js|ts)$/.test(spec) && ctx.parentURL?.includes('/src/')) {
    try {
      return await next(`${spec}.ts`, ctx);
    } catch {}
  }
  return next(spec, ctx);
}
