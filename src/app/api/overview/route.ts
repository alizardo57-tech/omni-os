import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { lerTokenSessao } from '@/lib/auth';
import type { LojaId } from '@/lib/bairrosLimeira';
import { lerOmniDb, salvarOmniDb } from '@/lib/store';
import { ordenarProdutosAlfabeticamente } from '@/lib/ordenacao';
import { gerarBackupExterno } from '@/lib/backup';
import { gerarAlertasDos7AgentesPizza } from '@/lib/agentesPizza';

const COOKIE_NAME = 'omni_session';

function parseLojaFiltro(valor?: string | null): LojaId | null {
  if (valor === 'Loja 1' || valor === 'Loja 2') return valor;
  return null;
}

export async function GET(req: Request) {
  const db = lerOmniDb();
  const url = new URL(req.url);
  const lojaParam = parseLojaFiltro(url.searchParams.get('loja'));

  // Se houver funcionario logado, trava estritamente na unidade dele (Loja 1 ou Loja 2)
  let lojaEfetiva: LojaId | null = lojaParam;
  try {
    const cookieStore = await cookies();
    const uid = lerTokenSessao(cookieStore.get(COOKIE_NAME)?.value);
    const usuario = uid ? (db.usuarios || []).find(u => u.id === uid) : undefined;
    if (usuario && usuario.perfil !== 'admin') {
      lojaEfetiva = usuario.lojaPadrao;
    }
  } catch {
    // Em chamadas fora de contexto de cookies (ex: testes), usa apenas lojaParam
  }

  const filtrarPorLoja = <T extends { loja?: LojaId }>(lista: T[]): T[] => {
    if (!lojaEfetiva) return lista;
    return lista.filter(item => (item.loja || 'Loja 1') === lojaEfetiva);
  };

  const vendasFiltradas = filtrarPorLoja(db.vendas);
  const historicoVendasFiltrado = filtrarPorLoja(db.historicoVendas || []);
  const fantasmasFiltradas = filtrarPorLoja(db.comandasFantasmas || []);
  const movimentacoesFiltradas = filtrarPorLoja(db.movimentacoesFinanceiras || []);

  const caixaAbertura = lojaEfetiva
    ? db.caixaAberturaPorLoja?.[lojaEfetiva] ?? (lojaEfetiva === 'Loja 1' ? db.caixaAbertura || null : null)
    : db.caixaAbertura || null;

  const resumoDiaAnterior = lojaEfetiva
    ? db.resumoDiaAnteriorPorLoja?.[lojaEfetiva] ?? (lojaEfetiva === 'Loja 1' ? db.resumoDiaAnterior || null : null)
    : db.resumoDiaAnterior || null;

  const historicoDiario = lojaEfetiva
    ? db.historicoDiarioPorLoja?.[lojaEfetiva] ?? (lojaEfetiva === 'Loja 1' ? db.historicoDiario || [] : [])
    : db.historicoDiario || [];

  const receitaVendas = vendasFiltradas.reduce((acc, v) => acc + Number(v.total || 0), 0);
  const totalEstoque = db.produtos.reduce((acc, p) => acc + Number(p.estoque || 0), 0);
  const alertasAgentes = gerarAlertasDos7AgentesPizza({
    lojaAtiva: lojaEfetiva || 'Todas',
    tempoPreparoMin: db.empresa.tempoPreparoMin || 35,
    vendas: vendasFiltradas,
    historicoVendas: historicoVendasFiltrado,
    produtos: db.produtos,
    clientes: db.clientes,
    movimentacoes: movimentacoesFiltradas,
    comandasFantasmas: fantasmasFiltradas,
    caixaAbertura,
    resumoDiaAnterior,
    bairrosLoja: db.bairrosLoja || {},
    insumos: db.insumos || []
  });

  return NextResponse.json({
    ok: true,
    lojaAtiva: lojaEfetiva || 'Todas',
    empresa: db.empresa,
    produtos: ordenarProdutosAlfabeticamente(db.produtos),
    clientes: db.clientes,
    vendas: vendasFiltradas,
    historicoVendas: historicoVendasFiltrado,
    comandasFantasmas: fantasmasFiltradas,
    resumoDiaAnterior,
    historicoDiario,
    motoboys: db.motoboys || ['Motoboy 1', 'Motoboy 2', 'Motoboy 3'],
    caixaAbertura,
    movimentacoesFinanceiras: movimentacoesFiltradas,
    bairrosLoja: db.bairrosLoja || {},
    alertasAgentes,
    kpis: {
      vendasMes: receitaVendas,
      produtosEstoque: totalEstoque,
      receitaTotal: receitaVendas,
      clientesAtivos: db.clientes.length
    }
  });
}

const ConfigOverviewSchema = z.object({
  tempoPreparoMin: z.number().int().min(5).max(180).optional(),
  empresaNome: z.string().min(1).optional(),
  operador: z.string().min(1).optional(),
  cargo: z.string().min(1).optional(),
  whatsappDono: z.string().optional(),
  camilaWebhookUrl: z.string().optional(),
  bairrosLoja: z.record(z.string(), z.enum(['Loja 1', 'Loja 2'])).optional(),
  motoboys: z.array(z.string().min(1)).optional(),
  fundoTroco: z.number().nonnegative().optional(),
  loja: z.enum(['Loja 1', 'Loja 2']).optional(),
  zerarValoresTeste: z.boolean().optional()
});

export async function PATCH(req: Request) {
  const parsed = ConfigOverviewSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const db = lerOmniDb();
  const lojaAlvo: LojaId | undefined = parsed.data.loja;

  if (parsed.data.zerarValoresTeste) {
    gerarBackupExterno('antes-zerar-teste');
    if (lojaAlvo) {
      db.vendas = db.vendas.filter(v => (v.loja || 'Loja 1') !== lojaAlvo);
      db.comandasFantasmas = (db.comandasFantasmas || []).filter(f => (f.loja || 'Loja 1') !== lojaAlvo);
      db.movimentacoesFinanceiras = (db.movimentacoesFinanceiras || []).filter(m => (m.loja || 'Loja 1') !== lojaAlvo);
      db.caixaAberturaPorLoja = { ...(db.caixaAberturaPorLoja || {}), [lojaAlvo]: null };
      if (lojaAlvo === 'Loja 1') db.caixaAbertura = null;
    } else {
      db.vendas = [];
      db.comandasFantasmas = [];
      db.movimentacoesFinanceiras = [];
      db.caixaAbertura = null;
      db.caixaAberturaPorLoja = { 'Loja 1': null, 'Loja 2': null };
    }
  }
  if (parsed.data.motoboys !== undefined) {
    db.motoboys = parsed.data.motoboys.map(m => m.trim()).filter(Boolean);
  }
  if (parsed.data.fundoTroco !== undefined) {
    const agora = new Date();
    const hoje = [
      agora.getFullYear(),
      String(agora.getMonth() + 1).padStart(2, '0'),
      String(agora.getDate()).padStart(2, '0')
    ].join('-');
    const abertura = {
      data: hoje,
      fundoTroco: Number(parsed.data.fundoTroco.toFixed(2)),
      abertoPor: db.empresa.operador || 'Operador',
      abertoEm: agora.toISOString()
    };
    const lojaCaixa: LojaId = lojaAlvo || 'Loja 1';
    db.caixaAberturaPorLoja = { ...(db.caixaAberturaPorLoja || {}), [lojaCaixa]: abertura };
    if (lojaCaixa === 'Loja 1') {
      db.caixaAbertura = abertura;
    }
  }
  if (parsed.data.tempoPreparoMin !== undefined) {
    db.empresa.tempoPreparoMin = parsed.data.tempoPreparoMin;
  }
  if (parsed.data.empresaNome !== undefined) {
    db.empresa.nome = parsed.data.empresaNome.trim();
  }
  if (parsed.data.operador !== undefined) {
    db.empresa.operador = parsed.data.operador.trim();
  }
  if (parsed.data.cargo !== undefined) {
    db.empresa.cargo = parsed.data.cargo.trim();
  }
  if (parsed.data.whatsappDono !== undefined) {
    db.empresa.whatsappDono = parsed.data.whatsappDono.replace(/\D/g, '');
  }
  if (parsed.data.camilaWebhookUrl !== undefined) {
    db.empresa.camilaWebhookUrl = parsed.data.camilaWebhookUrl.trim();
  }
  if (parsed.data.bairrosLoja !== undefined) {
    db.bairrosLoja = parsed.data.bairrosLoja;
  }
  salvarOmniDb(db);
  return NextResponse.json({
    ok: true,
    tempoPreparoMin: db.empresa.tempoPreparoMin,
    empresa: db.empresa,
    bairrosLoja: db.bairrosLoja
  });
}
