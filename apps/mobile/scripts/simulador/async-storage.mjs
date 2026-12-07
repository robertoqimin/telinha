// AsyncStorage de mentira (em memória), para os testes no Node.
export const mem = new Map();
export default {
  getAllKeys: async () => [...mem.keys()],
  getItem: async (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: async (k, v) => void mem.set(k, v),
  removeItem: async (k) => void mem.delete(k),
  multiGet: async (ks) => ks.map((k) => [k, mem.has(k) ? mem.get(k) : null]),
  multiSet: async (ps) => ps.forEach(([k, v]) => mem.set(k, v)),
  multiRemove: async (ks) => ks.forEach((k) => mem.delete(k)),
};
