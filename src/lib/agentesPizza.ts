import type { LojaId } from './bairrosLimeira';
import type {
  Cliente,
  ComandaFantasma,
  Insumo,
  MovimentacaoFinanceira,
  Produto,
  Venda
} from './schemas';
import type { CaixaAbertura, ResumoDiaAnterior } from './store';

export interface AlertaAgentePizza {
  agenteId: string;
  agenteNome: string;
  nivel: 'ok' | 'atencao' | 'critico';
  titulo: string;
  detalhe: string;
  metrica?: string;
}

export function gerarAlertasDos7AgentesPizza({
  lojaAtiva,
  tempoPreparoMin,
  vendas,
  historicoVendas,
  produtos,
  clientes,
  movimentacoes,
  comandasFantasmas,
  caixaAbertura,
  resumoDiaAnterior,
  bairrosLoja,
  insumos = []
}: {
  lojaAtiva: LojaId | 'Todas';
  tempoPreparoMin: number;
  vendas: Venda[];
  historicoVendas: Venda[];
  produtos: Produto[];
  clientes: Cliente[];
  movimentacoes: MovimentacaoFinanceira[];
  comandasFantasmas: ComandaFantasma[];
  caixaAbertura: CaixaAbertura | null;
  resumoDiaAnterior: ResumoDiaAnterior | null;
  bairrosLoja: Record<string, LojaId>;
  insumos?: Insumo[];
}): AlertaAgentePizza[] {
  const alertas: AlertaAgentePizza[] = [];
  const unidadeLabel = lojaAtiva === 'Todas' ? 'Rede (Loja 1 + Loja 2)' : lojaAtiva;

  // 1. Agente Executivo (Dono)
  const totalVendas = vendas.reduce((s, v) => s + Number(v.total || 0), 0);
  const ticketMedio = vendas.length > 0 ? totalVendas / vendas.length : 0;
  const totalOntem = resumoDiaAnterior?.totalVendas || 0;
  const compOntem =
    totalOntem > 0
      ? `Dia anterior: R$ ${totalOntem.toFixed(2)} (${resumoDiaAnterior?.qtdPedidos || 0} pedidos).`
      : `Histórico acumulado na unidade: ${historicoVendas.length} pedidos.`;

  alertas.push({
    agenteId: 'executivo_pizza',
    agenteNome: 'Agente Executivo (Dono)',
    nivel: 'ok',
    titulo: `${unidadeLabel}: R$ ${totalVendas.toFixed(2)} (${vendas.length} pedido(s))`,
    detalhe: `Ticket médio R$ ${ticketMedio.toFixed(2)} • ${compOntem}`,
    metrica: `R$ ${totalVendas.toFixed(2)}`
  });

  // 2. Agente Cozinha & Tempo de Entrega (SLA)
  const abertos = vendas.filter(v => v.status !== 'entregue');
  const agoraMs = Date.now();
  const limiteMin = Math.max(15, tempoPreparoMin || 35);
  const atrasados = abertos.filter(v => {
    const criadoMs = new Date(v.criadoEm).getTime();
    if (!Number.isFinite(criadoMs)) return false;
    return (agoraMs - criadoMs) / 60000 > limiteMin;
  });

  alertas.push({
    agenteId: 'cozinha_sla',
    agenteNome: 'Agente Cozinha & SLA',
    nivel: atrasados.length > 0 ? 'critico' : abertos.length >= 8 ? 'atencao' : 'ok',
    titulo:
      atrasados.length > 0
        ? `${atrasados.length} pedido(s) acima de ${limiteMin} min!`
        : abertos.length > 0
          ? `${abertos.length} pedido(s) em andamento dentro do prazo`
          : 'Fila da cozinha zerada',
    detalhe:
      atrasados.length > 0
        ? `Priorizar: ${atrasados.slice(0, 3).map(a => `${a.id} (${a.clienteNome})`).join(', ')}`
        : `SLA configurado: ${limiteMin} min de preparo/entrega.`,
    metrica: `${abertos.length} na fila`
  });

  // 3. Agente Caixa & Financeiro
  const entradas = movimentacoes.filter(m => m.tipo === 'entrada').reduce((s, m) => s + Number(m.valor || 0), 0);
  const saidas = movimentacoes.filter(m => m.tipo === 'saida').reduce((s, m) => s + Number(m.valor || 0), 0);
  const saldoLiquido = totalVendas + entradas - saidas;
  const porPag: Record<string, number> = {};
  for (const v of vendas) {
    const f = v.pagamento || 'Outros';
    porPag[f] = Number(((porPag[f] || 0) + Number(v.total || 0)).toFixed(2));
  }
  const resumoPag =
    Object.entries(porPag)
      .slice(0, 3)
      .map(([k, val]) => `${k}: R$ ${val.toFixed(2)}`)
      .join(' | ') || 'Sem vendas lançadas no turno ainda';

  alertas.push({
    agenteId: 'caixa_financeiro',
    agenteNome: 'Agente Caixa & Financeiro',
    nivel: saldoLiquido < 0 ? 'critico' : !caixaAbertura && vendas.length > 0 ? 'atencao' : 'ok',
    titulo: `Saldo líquido do turno: R$ ${saldoLiquido.toFixed(2)}`,
    detalhe: `${resumoPag} • Fundo troco: R$ ${(caixaAbertura?.fundoTroco || 0).toFixed(2)} • Saídas: R$ ${saidas.toFixed(2)}.`,
    metrica: `R$ ${saldoLiquido.toFixed(2)}`
  });

  // 4. Agente Auditoria (Comandas Fantasmas)
  const totalFantasmas = comandasFantasmas.reduce((s, f) => s + Number(f.total || 0), 0);
  alertas.push({
    agenteId: 'auditoria_fantasmas',
    agenteNome: 'Agente Auditoria (Fantasmas)',
    nivel: comandasFantasmas.length >= 2 ? 'critico' : comandasFantasmas.length === 1 ? 'atencao' : 'ok',
    titulo:
      comandasFantasmas.length > 0
        ? `${comandasFantasmas.length} comanda(s) excluída(s) — R$ ${totalFantasmas.toFixed(2)}`
        : 'Nenhuma comanda excluída no turno',
    detalhe:
      comandasFantasmas.length > 0
        ? `Conferir: ${comandasFantasmas
            .slice(0, 2)
            .map(f => `${f.id} (${f.clienteNome}, R$ ${Number(f.total || 0).toFixed(2)}, por ${f.excluidoPor})`)
            .join('; ')}`
        : 'Monitoramento ativo contra cancelamentos indevidos pós-lançamento.',
    metrica: `${comandasFantasmas.length} exclusões`
  });

  // 5. Agente Estoque & Porcionamento
  const zerados = produtos.filter(p => Number(p.estoque || 0) <= 0);
  const baixos = produtos.filter(p => Number(p.estoque || 0) > 0 && Number(p.estoque || 0) <= 5);
  const insumosBaixos = insumos.filter(i => Number(i.estoqueAtual || 0) <= Number(i.estoqueMinimo || 0));

  alertas.push({
    agenteId: 'estoque_porcionamento',
    agenteNome: 'Agente Estoque & Insumos',
    nivel: zerados.length > 0 || insumosBaixos.length > 0 ? 'atencao' : 'ok',
    titulo:
      zerados.length > 0 || insumosBaixos.length > 0
        ? `${zerados.length} zerado(s), ${baixos.length} baixo(s), ${insumosBaixos.length} insumo(s) crítico(s)`
        : `${produtos.length} itens do cardápio com estoque ok`,
    detalhe:
      zerados.length > 0
        ? `Repor: ${zerados.slice(0, 3).map(p => p.nome).join(', ')}`
        : insumosBaixos.length > 0
          ? `Insumos no mínimo: ${insumosBaixos.slice(0, 3).map(i => i.nome).join(', ')}`
          : 'Monitorando estoque de bebidas, embalagens e porções da cozinha.',
    metrica: `${zerados.length + insumosBaixos.length} alertas`
  });

  // 6. Agente Delivery & Bairros
  const entregas = vendas.filter(v => v.modalidade === 'entrega');
  const bairrosDaLoja =
    lojaAtiva === 'Todas'
      ? Object.keys(bairrosLoja).length
      : Object.values(bairrosLoja).filter(l => l === lojaAtiva).length;
  const semMotoboy = entregas.filter(v => v.status !== 'entregue' && !v.motoboy?.trim());

  alertas.push({
    agenteId: 'delivery_bairros',
    agenteNome: 'Agente Delivery & Bairros',
    nivel: semMotoboy.length > 0 ? 'atencao' : 'ok',
    titulo: `${entregas.length} entrega(s) hoje • ${bairrosDaLoja} bairros roteados`,
    detalhe:
      semMotoboy.length > 0
        ? `${semMotoboy.length} entrega(s) ainda sem motoboy atribuído (${semMotoboy.slice(0, 2).map(e => e.id).join(', ')}).`
        : 'Roteamento automático da Loja Online (/cardapio) por bairro ativo.',
    metrica: `${entregas.length} entregas`
  });

  // 7. Agente Clientes & Fidelização
  const comCashback = clientes.filter(c => Number(c.cashback || 0) > 0).length;
  const recorrentes = clientes.filter(c => Number(c.totalPedidos || 0) >= 2).length;
  alertas.push({
    agenteId: 'clientes_fidelizacao',
    agenteNome: 'Agente Clientes & Fidelização',
    nivel: 'ok',
    titulo: `${clientes.length.toLocaleString('pt-BR')} clientes na base`,
    detalhe: `${recorrentes} recorrentes (2+ pedidos) • ${comCashback} com cashback disponível para recompra.`,
    metrica: `${clientes.length} clientes`
  });

  return alertas;
}
