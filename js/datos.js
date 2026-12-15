export const categories = {
  todas: 'Todas las estructuras',
  vasos: 'Arterias y venas',
  mas: 'Músculos masticatorios',
  fac: 'Músculos faciales y cervicales',
  ner: 'Nervios',
  for: 'Forámenes',
  hue: 'Reparos óseos y espacios'
};
export const groupLabels = {
  art: 'Arteria', ven: 'Vena o seno venoso', mas: 'Músculo masticatorio', fac: 'Cara y cuello',
  ner: 'Sistema nervioso', for: 'Abertura craneal', hue: 'Reparo anatómico'
};
export const categoryOf = (group) => ['art','ven'].includes(group) ? 'vasos' : group;

export const normalize = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export async function loadData() {
  async function read(path, method = 'json') {
    const response = await fetch(`./data/${path}`);
    if (!response.ok) throw new Error(`Archivo de datos inaccesible (${path})`);
    return response[method]();
  }
  const [catalog, meshes, sources, relations, plates, maps, bank] = await Promise.all([
    read('catalogo.txt', 'text'), read('mallas.json'), read('fuentes.json'), read('relaciones.json'),
    read('laminas.json'), read('mapas.json'), read('preguntas.json')
  ]);
  const items = catalog.split(/\r?\n/).filter((line) => line && !line.startsWith('#')).map((line) => {
    const [id, group, name, pages, aliases, description, refs] = line.split('|');
    return {
      id, group, category: categoryOf(group), name, pages: pages ? pages.split(',') : [],
      aliases: aliases ? aliases.split('~') : [], description, refs: refs.split(','),
      meshes: meshes[id] || [], search: normalize([name, aliases, groupLabels[group]].join(' '))
    };
  });
  return { items, byId: Object.fromEntries(items.map((item) => [item.id, item])),
    sources, relations, plates, maps, bank, byQuestion: Object.fromEntries(bank.map((q) => [q.id,q])) };
}
