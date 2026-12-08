// O pouco do React Native que a lógica testada usa (textos.ts escolhe as palavras pela plataforma).
export const Platform = { OS: 'android', select: (o) => o.android ?? o.native ?? o.default };
