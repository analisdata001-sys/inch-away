// Each key names one factory in models/<id>.ts. Keep this module DOM-free
// so the build can validate the same registry that the game reads.
/** @satisfies {Record<string, {name: string, category: string, keywords?: string}>} */
export const registry = {
  'valley-oak': {
    name: '虬枝古木',
    category: 'Flora & Jamur',
    keywords: '古树 树根 板根 树干 根颈 苔藓 奇幻森林 ancients.ts roots.ts',
  },
  'ancient-arch': {
    name: '古树拱门',
    category: 'Landmark',
    keywords: '树拱门 树拱 古木 拱顶 板根 树根 苔藓 奇幻森林 ancients.ts',
  },
  'cottage-trunk': { name: '树屋主干', category: 'Flora & Jamur', keywords: '树干 树皮 苔藓 cottage.ts' },
  'cottage-crown': {
    name: '树屋枝叶',
    category: 'Flora & Jamur',
    keywords: '树冠 树枝 树叶 cottage.ts canopy.ts',
  },
  'cottage-roots': { name: '树屋板根', category: 'Flora & Jamur', keywords: '树根 根系 树屋根部 cottage.ts' },
  'overlook-bench': { name: '观景长椅', category: 'Fasilitas' },
  'ridge-post': { name: '山脊护桩', category: 'Fasilitas' },
};
