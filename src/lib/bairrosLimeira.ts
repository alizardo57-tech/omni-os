export type LojaId = 'Loja 1' | 'Loja 2';

export const BAIRROS_LIMEIRA_PADRAO: Record<string, LojaId> = {
  // === LOJA 1 (Loja do Alvorada — lista oficial enviada) ===
  'Anavec': 'Loja 1',
  'Jardim Brasil': 'Loja 1',
  'Jardim Santo André': 'Loja 1',
  'Vila Paulista': 'Loja 1',
  'Vila Fascina': 'Loja 1',
  'Vila Rosana': 'Loja 1',
  'Jardim Boa Vista': 'Loja 1',
  'Jardim Santa Catarina': 'Loja 1',
  'Vila Eliza Fumagalli': 'Loja 1',
  'Jardim Granja Machado': 'Loja 1',
  'Jardim Canaã': 'Loja 1',
  'Vila Queiroz': 'Loja 1',
  'Jardim Porto Real': 'Loja 1',
  'Jardim Rossi': 'Loja 1',
  'Jardim Nova Suíça': 'Loja 1',
  'Jardim Cavinatto': 'Loja 1',
  'Vila Pizza': 'Loja 1',
  'Parque Hipólito': 'Loja 1',
  'Jardim Montezuma': 'Loja 1',
  'Vila Conceição': 'Loja 1',
  'Jardim São Luiz': 'Loja 1',
  'Vila São Luiz': 'Loja 1',
  'Jardim Colinas de São João': 'Loja 1',
  'Jardim Santa Bárbara': 'Loja 1',
  'Jardim Novo Horizonte': 'Loja 1',
  'Jardim Glória': 'Loja 1',
  'Jardim Residencial Campo Belo': 'Loja 1',
  'Jardim Residencial Campo Novo': 'Loja 1',
  'Jardim Campo Verde': 'Loja 1',
  'Jardim José Cortez': 'Loja 1',
  'Jardim Pompeu': 'Loja 1',
  'Jardim Marajoara': 'Loja 1',
  'Jardim Manoel Francisco': 'Loja 1',
  'Condomínio Industrial Duas Barras': 'Loja 1',
  'Vila Glória': 'Loja 1',
  'Jardim Olga Veroni': 'Loja 1',
  'Jardim Orestes Veroni': 'Loja 1',
  'Jardim Anhanguera': 'Loja 1',
  'Nova Limeira': 'Loja 1',
  'Jardim Bela Vista': 'Loja 1',
  'Jardim Bandeirantes': 'Loja 1',
  'Jardim Vista Alegre': 'Loja 1',
  'Vila Labaki': 'Loja 1',
  'Alto dos Laranjais': 'Loja 1',
  'Jardim Laranjeiras': 'Loja 1',
  'Santina 2': 'Loja 1',

  // === LOJA 2 (Demais bairros) ===
  'Centro': 'Loja 2',
  'Vila Cidade Jardim': 'Loja 2',
  'Vila Claudia': 'Loja 2',
  'Vila Cristovam': 'Loja 2',
  'Jardim Paulista': 'Loja 2',
  'Jardim São Paulo': 'Loja 2',
  'Jardim Piratininga': 'Loja 2',
  'Jardim Nova Itália': 'Loja 2',
  'Jardim Mercedes': 'Loja 2',
  'Jardim Elite': 'Loja 2',
  'Jardim Primavera': 'Loja 2',
  'Jardim Morro Azul': 'Loja 2',
  'Jardim Esteves': 'Loja 2',
  'Jardim São Manoel': 'Loja 2',
  'Jardim Ipiranga': 'Loja 2',
  'Jardim Santa Eulália': 'Loja 2',
  'Jardim Nossa Senhora das Dores': 'Loja 2',
  'Parque Abílio Pedro': 'Loja 2',
  'Jardim Ernesto Kuhl': 'Loja 2',
  'Jardim Lagoa Nova': 'Loja 2',
  'Jardim Residencial Graminha': 'Loja 2',
  'Parque das Nações': 'Loja 2',
  'Jardim Aeroporto': 'Loja 2',
  'Parque Egisto Ragazzo': 'Loja 2',
  'Jardim Manacás': 'Loja 2',
  'Residencial Belinha Ometto': 'Loja 2',
  'Residencial Roland': 'Loja 2',
  'Jardim Morro Branco': 'Loja 2',
  'Jardim Alvorada': 'Loja 2',
  'Jardim Planalto': 'Loja 2',
  'Parque Novo Mundo': 'Loja 2',
  'Jardim Caieiras': 'Loja 2'
};

function normalizarTexto(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\bjd\.?\s+/g, 'jardim ')
    .replace(/\bpq\.?\s+/g, 'parque ')
    .replace(/\bres\.?\s+/g, 'residencial ')
    .trim();
}

/**
 * Tenta identificar automaticamente um bairro de Limeira dentro do texto do endereço.
 */
export function detectarBairroNoEndereco(
  endereco: string,
  bairrosLoja: Record<string, LojaId>
): string | null {
  if (!endereco.trim()) return null;
  const normEnd = normalizarTexto(endereco);
  const nomes = Object.keys(bairrosLoja).sort((a, b) => b.length - a.length);
  for (const bairro of nomes) {
    if (normEnd.includes(normalizarTexto(bairro))) {
      return bairro;
    }
  }
  return null;
}

/**
 * Resolve a loja responsavel (Loja 1 ou Loja 2) a partir do bairro informado
 * ou detectado no endereco, ignorando acentos e maiusculas/minusculas.
 */
export function resolverLojaPorBairro(
  bairro: string | undefined,
  endereco: string | undefined,
  bairrosLoja: Record<string, LojaId>,
  fallback: LojaId = 'Loja 1'
): { loja: LojaId; bairroDetectado: string } {
  const mapa = bairrosLoja || {};
  if (bairro && bairro.trim()) {
    if (mapa[bairro.trim()]) {
      return { loja: mapa[bairro.trim()], bairroDetectado: bairro.trim() };
    }
    const normAlvo = normalizarTexto(bairro);
    for (const [nome, loja] of Object.entries(mapa)) {
      if (normalizarTexto(nome) === normAlvo) {
        return { loja, bairroDetectado: nome };
      }
    }
    const parcial = detectarBairroNoEndereco(bairro, mapa);
    if (parcial && mapa[parcial]) {
      return { loja: mapa[parcial], bairroDetectado: parcial };
    }
  }
  if (endereco && endereco.trim()) {
    const detectado = detectarBairroNoEndereco(endereco, mapa);
    if (detectado && mapa[detectado]) {
      return { loja: mapa[detectado], bairroDetectado: detectado };
    }
  }
  return { loja: fallback, bairroDetectado: (bairro || '').trim() };
}
