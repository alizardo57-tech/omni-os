'use client';

import { useState } from 'react';
import { BarChart3, Calendar, Download, Eye, EyeOff, MapPin, Search, ShoppingBag, TrendingUp, X } from 'lucide-react';
import type { ComandaFantasma, Produto, Venda } from '@/lib/schemas';
import type { ResumoDiaAnterior } from '@/lib/store';

export function OmniRelatorios({
  vendas,
  historicoVendas = [],
  produtos,
  comandasFantasmas = [],
  resumoDiaAnterior = null,
  historicoDiario = [],
  perfil = 'admin'
}: {
  vendas: Venda[];
  historicoVendas?: Venda[];
  produtos: Produto[];
  comandasFantasmas?: ComandaFantasma[];
  resumoDiaAnterior?: ResumoDiaAnterior | null;
  historicoDiario?: ResumoDiaAnterior[];
  perfil?: 'admin' | 'funcionario';
}) {
  const [buscaOrdem, setBuscaOrdem] = useState('');
  const [dataCalendario, setDataCalendario] = useState('');
  const [comandaVisualizada, setComandaVisualizada] = useState<Venda | null>(null);

  const dataLocalIso = (iso: string) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date(iso));

  const todasOrdens = (() => {
    const mapa = new Map<string, Venda>();
    for (const v of historicoVendas) mapa.set(v.id, v);
    for (const v of vendas) mapa.set(v.id, v);
    return Array.from(mapa.values()).sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)));
  })();
  const ordensFiltradas = todasOrdens
    .filter(v => {
      if (dataCalendario && dataLocalIso(v.criadoEm) !== dataCalendario) return false;
      const q = buscaOrdem.trim().toLowerCase();
      if (!q) return true;
      const dataBr = new Date(v.criadoEm).toLocaleDateString('pt-BR');
      const dataIso = dataLocalIso(v.criadoEm);
      const itensStr = v.itens.map(i => i.nome).join(' ').toLowerCase();
      return (
        v.id.toLowerCase().includes(q) ||
        v.clienteNome.toLowerCase().includes(q) ||
        (v.clienteTelefone || '').toLowerCase().includes(q) ||
        dataBr.includes(q) ||
        dataIso.includes(q) ||
        itensStr.includes(q)
      );
    })
    .slice(0, dataCalendario ? 500 : 50);
  const totalVendas = vendas.reduce((s, v) => s + Number(v.total || 0), 0);
  const ticketMedio = vendas.length > 0 ? totalVendas / vendas.length : 0;
  const porPagamentoTurno: Record<string, { qtd: number; total: number }> = {};
  for (const v of vendas) {
    const forma = v.pagamento || 'Outros';
    if (!porPagamentoTurno[forma]) porPagamentoTurno[forma] = { qtd: 0, total: 0 };
    porPagamentoTurno[forma].qtd += 1;
    porPagamentoTurno[forma].total = Number((porPagamentoTurno[forma].total + Number(v.total || 0)).toFixed(2));
  }

  const hojeStr = dataLocalIso(new Date().toISOString());
  const mesAtual = hojeStr.slice(0, 7);

  const diasComHoje: ResumoDiaAnterior[] = (() => {
    const mapa: Record<string, ResumoDiaAnterior> = {};
    for (const h of historicoDiario) {
      mapa[h.data] = { ...h, porPagamento: { ...h.porPagamento } };
    }
    if (vendas.length > 0) {
      const pagHoje: Record<string, number> = { ...(mapa[hojeStr]?.porPagamento || {}) };
      let somaHoje = mapa[hojeStr]?.totalVendas || 0;
      let qtdHoje = mapa[hojeStr]?.qtdPedidos || 0;
      for (const v of vendas) {
        const f = v.pagamento || 'Outros';
        pagHoje[f] = Number(((pagHoje[f] || 0) + Number(v.total || 0)).toFixed(2));
        somaHoje = Number((somaHoje + Number(v.total || 0)).toFixed(2));
        qtdHoje += 1;
      }
      mapa[hojeStr] = { data: hojeStr, qtdPedidos: qtdHoje, totalVendas: somaHoje, porPagamento: pagHoje };
    }
    return Object.values(mapa).sort((a, b) => b.data.localeCompare(a.data));
  })();

  const mesesDisponiveis = Array.from(new Set([mesAtual, ...diasComHoje.map(d => d.data.slice(0, 7))])).sort((a, b) =>
    b.localeCompare(a)
  );
  const [mesSelecionado, setMesSelecionado] = useState(mesAtual);
  const diasDoMes = diasComHoje.filter(d => d.data.startsWith(mesSelecionado));
  const mapaDiasDoMes: Record<string, ResumoDiaAnterior> = {};
  for (const d of diasDoMes) mapaDiasDoMes[d.data] = d;

  const resumoDiaSelecionado: ResumoDiaAnterior | null = (() => {
    if (!dataCalendario) return null;
    if (mapaDiasDoMes[dataCalendario]) return mapaDiasDoMes[dataCalendario];
    const ordensDia = todasOrdens.filter(v => dataLocalIso(v.criadoEm) === dataCalendario);
    if (ordensDia.length === 0) return null;
    const porPagamento: Record<string, number> = {};
    let totalVendas = 0;
    for (const v of ordensDia) {
      const f = v.pagamento || 'Outros';
      porPagamento[f] = Number(((porPagamento[f] || 0) + Number(v.total || 0)).toFixed(2));
      totalVendas = Number((totalVendas + Number(v.total || 0)).toFixed(2));
    }
    return { data: dataCalendario, qtdPedidos: ordensDia.length, totalVendas, porPagamento };
  })();

  const celulasCalendario = (() => {
    const [anoStr, mesStr] = mesSelecionado.split('-');
    const ano = Number(anoStr);
    const mesIdx = Number(mesStr) - 1;
    const primeiroDiaSemana = new Date(ano, mesIdx, 1).getDay();
    const totalDias = new Date(ano, mesIdx + 1, 0).getDate();
    const celulas: (null | { dia: number; dataIso: string; resumo?: ResumoDiaAnterior })[] = [];
    for (let i = 0; i < primeiroDiaSemana; i++) celulas.push(null);
    for (let d = 1; d <= totalDias; d++) {
      const dataIso = `${anoStr}-${mesStr}-${String(d).padStart(2, '0')}`;
      celulas.push({ dia: d, dataIso, resumo: mapaDiasDoMes[dataIso] });
    }
    return celulas;
  })();

  const totalMensal = diasDoMes.reduce((s, d) => s + d.totalVendas, 0);
  const pedidosMensal = diasDoMes.reduce((s, d) => s + d.qtdPedidos, 0);
  const pagMensal: Record<string, number> = {};
  for (const d of diasDoMes) {
    for (const [f, val] of Object.entries(d.porPagamento || {})) {
      pagMensal[f] = Number(((pagMensal[f] || 0) + Number(val || 0)).toFixed(2));
    }
  }

  const exportarMensalCsv = () => {
    const cabecalho = 'Data;Pedidos;Total;Pagamentos\n';
    const linhas = diasDoMes
      .map(d => {
        const pags = Object.entries(d.porPagamento || {})
          .map(([f, v]) => `${f}: R$ ${v.toFixed(2)}`)
          .join(' | ');
        return `${d.data};${d.qtdPedidos};${d.totalVendas.toFixed(2)};${pags}`;
      })
      .join('\n');
    const blob = new Blob([cabecalho + linhas], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fechamento-mensal-${mesSelecionado}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const porProduto: Record<string, { qtd: number; valor: number }> = {};
  const porModalidade: Record<string, number> = { balcao: 0, entrega: 0, retirada: 0 };
  const porBairro: Record<string, { qtd: number; valor: number }> = {};
  const porMotoboy: Record<string, { qtd: number; taxas: number; dinheiro: number; total: number }> = {};

  for (const v of vendas) {
    porModalidade[v.modalidade] = (porModalidade[v.modalidade] || 0) + 1;
    if (v.modalidade === 'entrega') {
      const moto = v.motoboy?.trim() || 'Sem motoboy';
      if (!porMotoboy[moto]) porMotoboy[moto] = { qtd: 0, taxas: 0, dinheiro: 0, total: 0 };
      porMotoboy[moto].qtd += 1;
      porMotoboy[moto].taxas += Number(v.taxaEntrega || 0);
      porMotoboy[moto].total += Number(v.total || 0);
      if ((v.pagamento || '').toLowerCase() === 'dinheiro') {
        porMotoboy[moto].dinheiro += Number(v.total || 0);
      }
    }
    if (v.bairro) {
      if (!porBairro[v.bairro]) porBairro[v.bairro] = { qtd: 0, valor: 0 };
      porBairro[v.bairro].qtd += 1;
      porBairro[v.bairro].valor += v.total;
    }
    for (const it of v.itens) {
      if (!porProduto[it.nome]) porProduto[it.nome] = { qtd: 0, valor: 0 };
      porProduto[it.nome].qtd += it.qtd;
      porProduto[it.nome].valor += it.qtd * it.precoUnit;
    }
  }

  const topProdutos = Object.entries(porProduto)
    .sort((a, b) => b[1].qtd - a[1].qtd)
    .slice(0, 10);

  const topBairros = Object.entries(porBairro)
    .sort((a, b) => b[1].qtd - a[1].qtd)
    .slice(0, 10);

  const exportarCsv = () => {
    const cabecalho = 'ID;Data;Cliente;Telefone;Loja;Bairro;Modalidade;Pagamento;Total\n';
    const linhas = vendas
      .map(
        v =>
          `${v.id};${new Date(v.criadoEm).toLocaleString('pt-BR')};${v.clienteNome};${v.clienteTelefone};${v.loja || 'Loja 1'};${v.bairro || ''};${v.modalidade};${v.pagamento};${v.total.toFixed(2)}`
      )
      .join('\n');
    const blob = new Blob([cabecalho + linhas], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-vendas-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-zinc-900">Relatórios & Desempenho</h2>
          <p className="text-xs text-zinc-500">Ranking de sabores, bairros de entrega, ticket médio e exportação CSV</p>
        </div>
        <button
          type="button"
          onClick={exportarCsv}
          disabled={vendas.length === 0}
          className="px-4 py-2 rounded-xl bg-[#8B0029] hover:bg-[#A50034] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
        >
          <Download className="w-4 h-4" /> Exportar Vendas (CSV)
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs">
          <div className="text-xs font-bold text-zinc-500 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-[#8B0029]" /> Ticket Médio
          </div>
          <div className="text-2xl font-black text-zinc-900 mt-1">R$ {ticketMedio.toFixed(2)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs">
          <div className="text-xs font-bold text-zinc-500 flex items-center gap-1.5">
            <ShoppingBag className="w-4 h-4 text-emerald-600" /> Pedidos por Canal
          </div>
          <div className="text-xs font-bold text-zinc-800 mt-2 space-y-0.5">
            <div>Balcão: {porModalidade.balcao} • Entrega: {porModalidade.entrega} • Retirada: {porModalidade.retirada}</div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-xs">
          <div className="text-xs font-bold text-zinc-500 flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-zinc-700" /> Catálogo Ativo
          </div>
          <div className="text-2xl font-black text-zinc-900 mt-1">{produtos.length} itens</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-zinc-900">Conferência do Turno Aberto (Fechamento de Caixa)</h3>
            <p className="text-[11px] text-zinc-500">
              Totais do turno atual ({vendas.length} pedidos) separados por forma de pagamento
            </p>
          </div>
          <div className="text-sm font-black text-[#8B0029]">Total do Turno: R$ {totalVendas.toFixed(2)}</div>
        </div>
        {Object.keys(porPagamentoTurno).length === 0 ? (
          <p className="text-zinc-400">Nenhum pedido aberto no turno atual.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {Object.entries(porPagamentoTurno).map(([forma, info]) => (
              <div key={forma} className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                <div className="text-[11px] font-bold text-zinc-500 truncate">{forma}</div>
                <div className="text-base font-black text-zinc-900 mt-0.5">R$ {info.total.toFixed(2)}</div>
                <div className="text-[10px] text-zinc-500">{info.qtd} pedido(s)</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-zinc-900 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#8B0029]" /> Fechamento Mensal Consolidado
            </h3>
            <p className="text-[11px] text-zinc-500">
              Soma automática de todos os fechamentos diários salvos + vendas abertas de hoje
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={mesSelecionado}
              onChange={e => setMesSelecionado(e.target.value)}
              className="border border-zinc-300 rounded-xl px-2.5 py-1.5 font-bold bg-zinc-50 outline-none"
            >
              {mesesDisponiveis.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={exportarMensalCsv}
              disabled={diasDoMes.length === 0}
              className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-[#8B0029] disabled:opacity-40 text-white font-bold inline-flex items-center gap-1 transition"
            >
              <Download className="w-3.5 h-3.5" /> CSV Mensal
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
            <div className="text-zinc-500 font-bold">Total no Mês ({mesSelecionado})</div>
            <div className="text-xl font-black text-[#8B0029]">R$ {totalMensal.toFixed(2)}</div>
          </div>
          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
            <div className="text-zinc-500 font-bold">Pedidos no Mês</div>
            <div className="text-xl font-black text-zinc-900">{pedidosMensal} pedidos</div>
          </div>
          <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3">
            <div className="text-zinc-500 font-bold">Ticket Médio Mensal</div>
            <div className="text-xl font-black text-zinc-900">
              R$ {(pedidosMensal > 0 ? totalMensal / pedidosMensal : 0).toFixed(2)}
            </div>
          </div>
        </div>
        {Object.keys(pagMensal).length > 0 && (
          <div className="flex flex-wrap gap-2 font-bold text-zinc-700">
            {Object.entries(pagMensal).map(([f, val]) => (
              <span key={f} className="bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1">
                {f}: R$ {val.toFixed(2)}
              </span>
            ))}
          </div>
        )}
        {diasDoMes.length === 0 && (
          <p className="text-zinc-400">
            Nenhum fechamento registrado neste mês ainda. Backups anteriores continuam salvos em Documents\OmniOS-Backups.
          </p>
        )}

        <div className="border-t border-zinc-200 pt-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-zinc-800">
              🗓️ Calendário de Vendas ({mesSelecionado}) — Clique em um dia para puxar todas as vendas
            </span>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={dataCalendario}
                onChange={e => {
                  const val = e.target.value;
                  setDataCalendario(val);
                  if (val) setMesSelecionado(val.slice(0, 7));
                }}
                className="border border-zinc-300 rounded-lg px-2 py-1 text-xs font-bold outline-none focus:border-[#8B0029]"
              />
              {dataCalendario && (
                <button
                  type="button"
                  onClick={() => setDataCalendario('')}
                  className="px-2.5 py-1 rounded-lg bg-zinc-200 hover:bg-zinc-300 text-zinc-800 font-bold"
                >
                  Ver Todos os Dias
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-zinc-500">
            <div>Dom</div><div>Seg</div><div>Ter</div><div>Qua</div><div>Qui</div><div>Sex</div><div>Sáb</div>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {celulasCalendario.map((c, idx) =>
              !c ? (
                <div key={`vazio_${idx}`} className="h-14 rounded-lg bg-zinc-50/50" />
              ) : (
                <button
                  key={c.dataIso}
                  type="button"
                  onClick={() => setDataCalendario(dataCalendario === c.dataIso ? '' : c.dataIso)}
                  className={`h-14 rounded-lg border p-1 flex flex-col items-center justify-between transition ${
                    dataCalendario === c.dataIso
                      ? 'bg-[#8B0029] text-white border-[#8B0029]'
                      : c.resumo
                        ? 'bg-emerald-50 border-emerald-300 hover:border-[#8B0029] text-zinc-900'
                        : 'bg-white border-zinc-200 hover:border-zinc-400 text-zinc-600'
                  }`}
                >
                  <span className="font-black text-[11px]">{c.dia}</span>
                  {c.resumo ? (
                    <span className={`text-[9px] font-black leading-tight ${dataCalendario === c.dataIso ? 'text-white' : 'text-emerald-700'}`}>
                      R$ {c.resumo.totalVendas.toFixed(0)}
                      <br />
                      {c.resumo.qtdPedidos}p
                    </span>
                  ) : (
                    <span className="text-[9px] opacity-40">—</span>
                  )}
                </button>
              )
            )}
          </div>
        </div>

        {dataCalendario && (
          <div className="border-t border-zinc-200 pt-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black text-[#8B0029]">
                📊 Detalhamento do Dia {dataCalendario.split('-').reverse().join('/')}
              </h4>
              {resumoDiaSelecionado ? (
                <span className="font-black text-zinc-900 text-sm">
                  {resumoDiaSelecionado.qtdPedidos} pedidos • Total: R$ {resumoDiaSelecionado.totalVendas.toFixed(2)}
                </span>
              ) : (
                <span className="text-zinc-400 font-bold">Nenhuma venda registrada neste dia</span>
              )}
            </div>
            {resumoDiaSelecionado && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {Object.entries(resumoDiaSelecionado.porPagamento)
                  .sort((a, b) => b[1] - a[1])
                  .map(([forma, valor]) => {
                    const pct =
                      resumoDiaSelecionado.totalVendas > 0
                        ? (valor / resumoDiaSelecionado.totalVendas) * 100
                        : 0;
                    return (
                      <div key={forma} className="bg-rose-50/60 border border-[#8B0029]/25 rounded-xl p-2.5">
                        <div className="text-[11px] font-bold text-zinc-600 truncate">{forma}</div>
                        <div className="text-sm font-black text-[#8B0029]">R$ {valor.toFixed(2)}</div>
                        <div className="text-[10px] font-bold text-zinc-500">{pct.toFixed(1)}% do dia</div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}
      </div>

      {resumoDiaAnterior && (
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-zinc-900">
              📅 Relatório do Dia Anterior ({resumoDiaAnterior.data})
            </h3>
            <span className="font-black text-[#8B0029] text-sm">
              {resumoDiaAnterior.qtdPedidos} pedidos • R$ {resumoDiaAnterior.totalVendas.toFixed(2)}
            </span>
          </div>
          <div className="flex flex-wrap gap-3 text-zinc-600 font-bold">
            {Object.entries(resumoDiaAnterior.porPagamento).map(([f, val]) => (
              <span key={f} className="bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1">
                {f}: R$ {val.toFixed(2)}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-black text-zinc-900">Top 10 Itens / Sabores Mais Vendidos</h3>
          {topProdutos.length === 0 ? (
            <p className="text-xs text-zinc-400">Nenhuma venda lançada ainda.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {topProdutos.map(([nome, info], idx) => (
                <div key={nome} className="flex items-center justify-between bg-zinc-50 rounded-xl px-3 py-2 border border-zinc-100">
                  <span className="font-bold text-zinc-800">
                    {idx + 1}. {nome}
                  </span>
                  <span className="font-black text-[#8B0029]">
                    {info.qtd}x • R$ {info.valor.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-black text-zinc-900 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#8B0029]" /> Top Bairros de Limeira Atendidos
          </h3>
          {topBairros.length === 0 ? (
            <p className="text-xs text-zinc-400">Nenhum pedido com bairro selecionado ainda.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {topBairros.map(([b, info]) => (
                <div key={b} className="flex items-center justify-between bg-zinc-50 rounded-xl px-3 py-2 border border-zinc-100">
                  <span className="font-bold text-zinc-800">{b}</span>
                  <span className="font-black text-zinc-900">
                    {info.qtd} pedidos • R$ {info.valor.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {historicoDiario.length > 0 && (
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-zinc-900">
              📆 Histórico de Faturamento (Últimos {historicoDiario.length} dias)
            </h3>
            <span className="text-xs font-black text-[#8B0029]">
              Total acumulado: R$ {historicoDiario.reduce((s, d) => s + d.totalVendas, 0).toFixed(2)}
            </span>
          </div>
          <div className="max-h-56 overflow-y-auto divide-y divide-zinc-100 border border-zinc-200 rounded-xl text-xs">
            {historicoDiario.map(dia => (
              <div key={dia.data} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-zinc-900">{dia.data}</span>
                <span className="text-zinc-500 font-semibold">
                  {dia.qtdPedidos} pedidos • Ticket R${' '}
                  {(dia.qtdPedidos > 0 ? dia.totalVendas / dia.qtdPedidos : 0).toFixed(2)}
                </span>
                <span className="font-black text-[#8B0029]">R$ {dia.totalVendas.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {Object.keys(porMotoboy).length > 0 && (
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-black text-zinc-900">🛵 Acerto de Motoboys / Entregadores (Turno Atual)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {Object.entries(porMotoboy).map(([moto, info]) => (
              <div key={moto} className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 space-y-1">
                <div className="font-black text-zinc-900 flex justify-between">
                  <span>{moto}</span>
                  <span className="text-[#8B0029]">{info.qtd} entregas</span>
                </div>
                <div className="text-zinc-600 flex justify-between">
                  <span>Taxas de entrega:</span>
                  <strong className="text-zinc-900">R$ {info.taxas.toFixed(2)}</strong>
                </div>
                <div className="text-zinc-600 flex justify-between">
                  <span>Em Dinheiro a prestar:</span>
                  <strong className="text-emerald-700">R$ {info.dinheiro.toFixed(2)}</strong>
                </div>
                <div className="text-zinc-500 flex justify-between border-t border-zinc-200 pt-1">
                  <span>Total pedidos:</span>
                  <span>R$ {info.total.toFixed(2)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-zinc-900 flex items-center gap-1.5">
              <Search className="w-4 h-4 text-[#8B0029]" /> Arquivo Permanente de Ordens / Pedidos ({ordensFiltradas.length} de {todasOrdens.length})
              {dataCalendario && (
                <span className="ml-1 px-2 py-0.5 rounded-full bg-[#8B0029] text-white text-[11px]">
                  Dia {dataCalendario.split('-').reverse().join('/')}
                </span>
              )}
            </h3>
            <p className="text-[11px] text-zinc-500">
              Pesquise qualquer pedido antigo ou de hoje por OS (ex: OS-10473), nome, telefone, sabor ou data (ex: 10/11 ou 2026-11-10)
            </p>
          </div>
          <input
            value={buscaOrdem}
            onChange={e => setBuscaOrdem(e.target.value)}
            placeholder="Buscar OS, cliente, telefone ou data (10/11)..."
            className="w-full sm:w-80 border border-zinc-300 rounded-xl px-3 py-1.5 text-xs outline-none focus:border-[#8B0029]"
          />
        </div>
        {ordensFiltradas.length === 0 ? (
          <p className="text-xs text-zinc-400">Nenhuma ordem encontrada para essa busca.</p>
        ) : (
          <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100 border border-zinc-200 rounded-xl text-xs">
            {ordensFiltradas.map(v => (
              <div key={v.id} className="p-3 space-y-1">
                <div className="flex flex-wrap justify-between items-center gap-2 font-black text-zinc-900">
                  <span>
                    {v.id} • {v.clienteNome} {v.clienteTelefone ? `(${v.clienteTelefone})` : ''} • {v.loja || 'Loja 1'}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[#8B0029]">R$ {v.total.toFixed(2)} • {v.pagamento}</span>
                    <button
                      type="button"
                      onClick={() => setComandaVisualizada(v)}
                      className="px-2 py-0.5 rounded-lg bg-zinc-900 hover:bg-[#8B0029] text-white text-[11px] font-bold inline-flex items-center gap-1 transition"
                    >
                      <Eye className="w-3 h-3" /> Ver Comanda
                    </button>
                  </div>
                </div>
                <div className="text-zinc-600">{v.itens.map(i => `${i.qtd}x ${i.nome}`).join(', ')}</div>
                <div className="text-[11px] text-zinc-500">
                  {new Date(v.criadoEm).toLocaleString('pt-BR')} • {v.modalidade.toUpperCase()}
                  {v.bairro ? ` • ${v.bairro}` : ''}
                  {v.motoboy ? ` • Motoboy: ${v.motoboy}` : ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {comandaVisualizada && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h3 className="text-base font-black text-zinc-900 flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#8B0029]" /> Visualizar Comanda Feita • #{comandaVisualizada.id}
              </h3>
              <button onClick={() => setComandaVisualizada(null)} className="p-1 rounded-lg hover:bg-zinc-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 font-mono text-xs text-zinc-900 space-y-1.5 max-h-[60vh] overflow-y-auto">
              <div className="text-center font-black border-b border-dashed border-zinc-400 pb-2">
                <div>COMANDA DE PEDIDO • #{comandaVisualizada.id}</div>
                <div className="text-[10px] font-normal">{new Date(comandaVisualizada.criadoEm).toLocaleString('pt-BR')}</div>
              </div>
              <div><strong>CLIENTE:</strong> {comandaVisualizada.clienteNome}</div>
              <div><strong>FONE:</strong> {comandaVisualizada.clienteTelefone || 'Não informado'}</div>
              <div><strong>TIPO:</strong> {comandaVisualizada.modalidade.toUpperCase()} • <strong>PAGTO:</strong> {comandaVisualizada.pagamento}</div>
              <div><strong>LOJA:</strong> {comandaVisualizada.loja || 'Loja 1'}{comandaVisualizada.bairro ? ` • BAIRRO: ${comandaVisualizada.bairro}` : ''}</div>
              {comandaVisualizada.motoboy && <div><strong>MOTOBOY:</strong> {comandaVisualizada.motoboy}</div>}
              {comandaVisualizada.endereco && <div><strong>END:</strong> {comandaVisualizada.endereco}</div>}
              <div className="border-t border-dashed border-zinc-400 pt-2 space-y-2">
                <div className="font-black">ITENS:</div>
                {comandaVisualizada.itens.map((it, idx) => (
                  <div
                    key={idx}
                    className={`space-y-0.5 ${idx > 0 ? 'pt-2.5 mt-2.5 border-t border-dotted border-zinc-400' : ''}`}
                  >
                    <div className="flex justify-between font-bold">
                      <span>{it.qtd}x {it.nome}</span>
                      <span className="shrink-0 ml-2">R$ {(it.qtd * it.precoUnit).toFixed(2)}</span>
                    </div>
                    {it.observacao?.trim() && (
                      <div className="text-[11px] font-bold text-[#8B0029] pl-2">OBS: {it.observacao.trim()}</div>
                    )}
                  </div>
                ))}
              </div>
              {comandaVisualizada.observacao?.trim() && (
                <div className="border-t border-dashed border-zinc-400 pt-1.5 font-bold text-[#8B0029]">
                  OBS PEDIDO: {comandaVisualizada.observacao.trim()}
                </div>
              )}
              <div className="border-t border-dashed border-zinc-400 pt-2 space-y-0.5">
                {(comandaVisualizada.taxaEntrega ?? 0) > 0 && (
                  <div className="flex justify-between"><span>TAXA ENT:</span><span>R$ {comandaVisualizada.taxaEntrega!.toFixed(2)}</span></div>
                )}
                {(comandaVisualizada.desconto ?? 0) > 0 && (
                  <div className="flex justify-between"><span>DESCONTO:</span><span>-R$ {comandaVisualizada.desconto!.toFixed(2)}</span></div>
                )}
                <div className="flex justify-between text-sm font-black pt-1">
                  <span>TOTAL:</span><span>R$ {comandaVisualizada.total.toFixed(2)}</span>
                </div>
                {(comandaVisualizada.valorPago ?? 0) > 0 && (
                  <>
                    <div className="flex justify-between"><span>VALOR PAGO:</span><span>R$ {comandaVisualizada.valorPago!.toFixed(2)}</span></div>
                    <div className="flex justify-between text-sm font-black text-emerald-700">
                      <span>TROCO:</span><span>R$ {(comandaVisualizada.troco ?? 0).toFixed(2)}</span>
                    </div>
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setComandaVisualizada(null)}
              className="w-full py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-[#8B0029] text-white text-xs font-bold transition"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {perfil === 'admin' && (
        <div className="bg-white rounded-2xl border border-rose-200 p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-rose-800 flex items-center gap-1.5">
                <EyeOff className="w-4 h-4" /> Comandas Fantasmas • Auditoria de Exclusões (Visível apenas para Admin)
              </h3>
              <p className="text-[11px] text-zinc-500">
                Todo pedido apagado/cancelado no PDV continua salvo aqui para controle do dono e vai no relatório diário pela Camila.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-xs font-black">
              {comandasFantasmas.length} excluídos • R$ {comandasFantasmas.reduce((s, f) => s + Number(f.total || 0), 0).toFixed(2)}
            </span>
          </div>
          {comandasFantasmas.length === 0 ? (
            <p className="text-xs text-zinc-400">Nenhuma comanda foi excluída até o momento.</p>
          ) : (
            <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100 border border-zinc-200 rounded-xl text-xs">
              {comandasFantasmas.map((f, idx) => (
                <div key={`${f.id}_${idx}`} className="p-3 space-y-1 bg-rose-50/30">
                  <div className="flex justify-between font-black text-zinc-900">
                    <span>
                      {f.id} • {f.clienteNome} ({f.loja || 'Loja 1'})
                    </span>
                    <span className="text-rose-700">R$ {f.total.toFixed(2)}</span>
                  </div>
                  <div className="text-zinc-600">{f.itens.map(i => `${i.qtd}x ${i.nome}`).join(', ')}</div>
                  <div className="text-[11px] text-zinc-500">
                    Excluído em {new Date(f.excluidoEm).toLocaleString('pt-BR')} por <strong>{f.excluidoPor}</strong> • Status antes da exclusão:{' '}
                    <strong className="uppercase">{f.statusAntesExclusao}</strong>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
