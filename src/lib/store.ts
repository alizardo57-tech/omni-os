import fs from 'fs';
import path from 'path';
import type {
  Cliente,
  ComandaFantasma,
  FichaTecnica,
  Insumo,
  MovimentacaoFinanceira,
  PorcionamentoRegistro,
  Produto,
  Usuario,
  Venda
} from './schemas';
import { hashSenha } from './auth';
import { gerarBackupExterno } from './backup';
import { BAIRROS_LIMEIRA_PADRAO, type LojaId } from './bairrosLimeira';
import produtosSeed from './produtosSeed.json';
import clientesBellaSeed from './clientesBellaSeed.json';

export interface ResumoDiaAnterior {
  data: string;
  qtdPedidos: number;
  totalVendas: number;
  porPagamento: Record<string, number>;
}

export interface CaixaAbertura {
  data: string;
  fundoTroco: number;
  abertoPor: string;
  abertoEm: string;
}

export interface OmniDb {
  empresa: {
    nome: string;
    operador: string;
    cargo: string;
    tempoPreparoMin: number;
    whatsappDono?: string;
    camilaWebhookUrl?: string;
  };
  produtosVersao?: number;
  produtos: Produto[];
  clientes: Cliente[];
  vendas: Venda[];
  historicoVendas?: Venda[];
  comandasFantasmas?: ComandaFantasma[];
  movimentacoesFinanceiras?: MovimentacaoFinanceira[];
  usuarios?: Usuario[];
  bairrosLoja?: Record<string, LojaId>;
  motoboys?: string[];
  caixaAbertura?: CaixaAbertura | null;
  caixaAberturaPorLoja?: Partial<Record<LojaId, CaixaAbertura | null>>;
  ultimoDiaOperacao?: string;
  resumoDiaAnterior?: ResumoDiaAnterior | null;
  historicoDiario?: ResumoDiaAnterior[];
  resumoDiaAnteriorPorLoja?: Partial<Record<LojaId, ResumoDiaAnterior | null>>;
  historicoDiarioPorLoja?: Partial<Record<LojaId, ResumoDiaAnterior[]>>;
  historicoDiarioSeed16?: boolean;
  insumos?: Insumo[];
  fichasTecnicas?: FichaTecnica[];
  porcionamentos?: PorcionamentoRegistro[];
}

export function dataLocalYYYYMMDD(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
}

export function acumularResumoHistorico(db: OmniDb, resumo: ResumoDiaAnterior): void {
  const atual = db.historicoDiario || [];
  const existente = atual.find(h => h.data === resumo.data);
  let consolidado: ResumoDiaAnterior;
  if (existente) {
    const porPagamento: Record<string, number> = { ...existente.porPagamento };
    for (const [forma, val] of Object.entries(resumo.porPagamento)) {
      porPagamento[forma] = Number(((porPagamento[forma] || 0) + Number(val || 0)).toFixed(2));
    }
    consolidado = {
      data: resumo.data,
      qtdPedidos: existente.qtdPedidos + resumo.qtdPedidos,
      totalVendas: Number((existente.totalVendas + resumo.totalVendas).toFixed(2)),
      porPagamento
    };
  } else {
    consolidado = resumo;
  }
  const outros = atual.filter(h => h.data !== resumo.data);
  db.historicoDiario = [consolidado, ...outros]
    .sort((a, b) => b.data.localeCompare(a.data))
    .slice(0, 365);
}

export function arquivarVendasNoHistorico(db: OmniDb, vendasParaArquivar: Venda[]): void {
  if (!vendasParaArquivar || vendasParaArquivar.length === 0) return;
  const existentes = db.historicoVendas || [];
  const mapa = new Map<string, Venda>();
  for (const v of existentes) mapa.set(v.id, v);
  for (const v of vendasParaArquivar) mapa.set(v.id, v);
  db.historicoVendas = Array.from(mapa.values()).sort((a, b) =>
    String(b.criadoEm).localeCompare(String(a.criadoEm))
  );
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'omni-os.json');

function criarUsuariosPadrao(): Usuario[] {
  const agora = new Date().toISOString();
  return [
    {
      id: 'usr-admin',
      nome: 'Dono (Admin)',
      login: 'admin',
      senhaHash: hashSenha('1234'),
      cargo: 'Dono / Administrador',
      perfil: 'admin',
      lojaPadrao: 'Loja 1',
      criadoEm: agora
    },
    {
      id: 'usr-caixa',
      nome: 'Funcionário Caixa',
      login: 'caixa',
      senhaHash: hashSenha('1234'),
      cargo: 'Caixa & Atendimento',
      perfil: 'funcionario',
      lojaPadrao: 'Loja 1',
      criadoEm: agora
    }
  ];
}

const RESUMO_FECHAMENTO_16_11: ResumoDiaAnterior = {
  data: '2026-11-16',
  qtdPedidos: 42,
  totalVendas: 3171.05,
  porPagamento: {
    PIX: 2635.14,
    Dinheiro: 278.96,
    'Cartão Crédito': 183.97,
    'Cartão Débito': 72.98
  }
};

const SEED_INICIAL: OmniDb = {
  empresa: {
    nome: 'Bella Pizza',
    operador: 'Bella Pizza',
    cargo: 'Caixa & Atendimento',
    tempoPreparoMin: 35,
    whatsappDono: process.env.WHATSAPP_DONO || '',
    camilaWebhookUrl: process.env.CAMILA_WEBHOOK_URL || ''
  },
  produtosVersao: 6,
  produtos: produtosSeed as Produto[],
  clientes: clientesBellaSeed as Cliente[],
  vendas: [],
  historicoVendas: [],
  comandasFantasmas: [],
  movimentacoesFinanceiras: [],
  usuarios: criarUsuariosPadrao(),
  bairrosLoja: { ...BAIRROS_LIMEIRA_PADRAO },
  motoboys: ['Motoboy 1', 'Motoboy 2', 'Motoboy 3'],
  caixaAbertura: null,
  historicoDiario: [RESUMO_FECHAMENTO_16_11],
  historicoDiarioSeed16: true
};

export function lerOmniDb(): OmniDb {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(SEED_INICIAL, null, 2), 'utf8');
    return JSON.parse(JSON.stringify(SEED_INICIAL)) as OmniDb;
  }
  const dados = JSON.parse(fs.readFileSync(DB_PATH, 'utf8')) as OmniDb;
  let alterou = false;
  if (!dados.produtos || (dados.produtosVersao || 1) < 6) {
    dados.produtos = produtosSeed as Produto[];
    dados.produtosVersao = 6;
    alterou = true;
  }
  if (!dados.clientes || dados.clientes.length <= 3) {
    dados.clientes = clientesBellaSeed as Cliente[];
    alterou = true;
  } else {
    let normalizouTel = false;
    dados.clientes = dados.clientes.map(c => {
      let d = String(c.telefone || '').replace(/\D/g, '');
      let mudou = false;
      if (d.length === 8) {
        d = /^[6-9]/.test(d) ? `199${d}` : `19${d}`;
        mudou = true;
      } else if (d.length === 9) {
        d = `19${d}`;
        mudou = true;
      }
      if (mudou) normalizouTel = true;
      return mudou && d ? { ...c, id: d, telefone: d } : c;
    });
    if (normalizouTel) alterou = true;
  }
  if (dados.empresa?.operador === 'Alexandre Lizardo') {
    dados.empresa.nome = 'Bella Pizza';
    dados.empresa.operador = 'Bella Pizza';
    dados.empresa.cargo = 'Caixa & Atendimento';
    alterou = true;
  }
  if (!dados.produtos.some(p => p.categoria === 'Bebidas' && /\bvinho\b/i.test(p.nome))) {
    dados.produtos.push({
      id: 1101,
      nome: 'Vinho',
      categoria: 'Bebidas',
      preco: 17,
      estoque: 50,
      descricao: 'Vinho Tinto Suave.',
      imagem: ''
    });
    alterou = true;
  }
  if (!dados.bairrosLoja || Object.keys(dados.bairrosLoja).length === 0) {
    dados.bairrosLoja = { ...BAIRROS_LIMEIRA_PADRAO };
    alterou = true;
  }
  if (!dados.movimentacoesFinanceiras) {
    dados.movimentacoesFinanceiras = [];
    alterou = true;
  }
  if (!dados.comandasFantasmas) {
    dados.comandasFantasmas = [];
    alterou = true;
  }
  if (!dados.historicoVendas) {
    dados.historicoVendas = [];
    alterou = true;
  }
  if (!dados.motoboys || dados.motoboys.length === 0) {
    dados.motoboys = ['Motoboy 1', 'Motoboy 2', 'Motoboy 3'];
    alterou = true;
  }
  if (!dados.insumos) {
    dados.insumos = [
      { id: 'ins-mucarela', nome: 'Muçarela', unidade: 'g', estoqueAtual: 8000, estoqueMinimo: 2000, custoPorUnidade: 0.038, porcaoPadrao: 300, porcoesProntas: 12 },
      { id: 'ins-calabresa', nome: 'Calabresa Fatiada', unidade: 'g', estoqueAtual: 5000, estoqueMinimo: 1500, custoPorUnidade: 0.026, porcaoPadrao: 200, porcoesProntas: 10 },
      { id: 'ins-massa', nome: 'Massa Fresca Grande', unidade: 'g', estoqueAtual: 14000, estoqueMinimo: 3500, custoPorUnidade: 0.009, porcaoPadrao: 350, porcoesProntas: 20 },
      { id: 'ins-molho', nome: 'Molho de Tomate', unidade: 'g', estoqueAtual: 4000, estoqueMinimo: 1000, custoPorUnidade: 0.012, porcaoPadrao: 80, porcoesProntas: 15 },
      { id: 'ins-catupiry', nome: 'Catupiry Original', unidade: 'g', estoqueAtual: 3000, estoqueMinimo: 800, custoPorUnidade: 0.045, porcaoPadrao: 150, porcoesProntas: 8 },
      { id: 'ins-caixa', nome: 'Caixa Pizza Grande', unidade: 'un', estoqueAtual: 100, estoqueMinimo: 25, custoPorUnidade: 2.35, porcaoPadrao: 1, porcoesProntas: 100 }
    ];
    alterou = true;
  }
  if (!dados.fichasTecnicas) {
    dados.fichasTecnicas = [];
    alterou = true;
  }
  if (!dados.porcionamentos) {
    dados.porcionamentos = [];
    alterou = true;
  }
  if (!dados.historicoDiario) {
    dados.historicoDiario = [];
    alterou = true;
  }
  if (!dados.historicoDiarioSeed16) {
    if (!dados.historicoDiario.some(h => h.data === RESUMO_FECHAMENTO_16_11.data)) {
      acumularResumoHistorico(dados, RESUMO_FECHAMENTO_16_11);
    }
    if (!dados.resumoDiaAnterior) {
      dados.resumoDiaAnterior = RESUMO_FECHAMENTO_16_11;
    }
    dados.historicoDiarioSeed16 = true;
    alterou = true;
  }
  if (!dados.usuarios || dados.usuarios.length === 0) {
    dados.usuarios = criarUsuariosPadrao();
    alterou = true;
  } else if (dados.usuarios.length === 1 && !dados.usuarios.some(u => u.login === 'caixa')) {
    const padrao = criarUsuariosPadrao();
    const caixaPadrao = padrao.find(u => u.login === 'caixa');
    if (caixaPadrao) {
      dados.usuarios.push(caixaPadrao);
      alterou = true;
    }
  }
  if (dados.empresa.whatsappDono === undefined) {
    dados.empresa.whatsappDono = process.env.WHATSAPP_DONO || '';
    alterou = true;
  }
  if (dados.empresa.camilaWebhookUrl === undefined) {
    dados.empresa.camilaWebhookUrl = process.env.CAMILA_WEBHOOK_URL || '';
    alterou = true;
  }

  const hoje = dataLocalYYYYMMDD(new Date());
  const temVendasAntigas = (dados.vendas || []).some(v => dataLocalYYYYMMDD(new Date(v.criadoEm)) < hoje);
  const temMovsAntigas = (dados.movimentacoesFinanceiras || []).some(m => dataLocalYYYYMMDD(new Date(m.criadoEm)) < hoje);

  if (temVendasAntigas || temMovsAntigas) {
    gerarBackupExterno('virada-dia');
    const vendasAntigas = (dados.vendas || []).filter(v => dataLocalYYYYMMDD(new Date(v.criadoEm)) < hoje);
    if (vendasAntigas.length > 0) {
      arquivarVendasNoHistorico(dados, vendasAntigas);
      const porDia: Record<string, Venda[]> = {};
      for (const v of vendasAntigas) {
        const dia = dataLocalYYYYMMDD(new Date(v.criadoEm));
        if (!porDia[dia]) porDia[dia] = [];
        porDia[dia].push(v);
      }
      const diasOrdenados = Object.keys(porDia).sort();
      let ultimoResumo: ResumoDiaAnterior | null = null;
      for (const dia of diasOrdenados) {
        const porPagamento: Record<string, number> = {};
        let totalVendas = 0;
        for (const v of porDia[dia]) {
          const f = v.pagamento || 'Outros';
          porPagamento[f] = Number(((porPagamento[f] || 0) + Number(v.total || 0)).toFixed(2));
          totalVendas = Number((totalVendas + Number(v.total || 0)).toFixed(2));
        }
        const resumo: ResumoDiaAnterior = {
          data: dia,
          qtdPedidos: porDia[dia].length,
          totalVendas,
          porPagamento
        };
        acumularResumoHistorico(dados, resumo);
        ultimoResumo = resumo;
      }
      if (ultimoResumo) dados.resumoDiaAnterior = ultimoResumo;
    }
    if (dados.caixaAbertura && dados.caixaAbertura.data !== hoje) {
      dados.caixaAbertura = null;
    }
    dados.vendas = (dados.vendas || []).filter(v => dataLocalYYYYMMDD(new Date(v.criadoEm)) >= hoje);
    dados.movimentacoesFinanceiras = (dados.movimentacoesFinanceiras || []).filter(
      m => dataLocalYYYYMMDD(new Date(m.criadoEm)) >= hoje
    );
    dados.ultimoDiaOperacao = hoje;
    alterou = true;
  } else if (dados.ultimoDiaOperacao !== hoje) {
    dados.ultimoDiaOperacao = hoje;
    alterou = true;
  }

  if (alterou) fs.writeFileSync(DB_PATH, JSON.stringify(dados, null, 2), 'utf8');
  return dados;
}

export function salvarOmniDb(db: OmniDb): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}
