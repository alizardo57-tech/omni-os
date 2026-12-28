'use client';

import { useEffect, useState } from 'react';
import { Calculator, MessageCircle, Plus, Printer, RotateCcw, Settings2, Trash2, X } from 'lucide-react';
import type { MovimentacaoFinanceira, Venda } from '@/lib/schemas';

import type { CaixaAbertura } from '@/lib/store';
import { imprimirTextoNoNavegador } from '@/lib/impressaoNavegador';

export function OmniFechamentoCaixa({
  vendas,
  movimentacoes = [],
  whatsappDonoInicial = '',
  camilaWebhookInicial = '',
  caixaAbertura = null,
  lojaAtiva = 'Loja 1',
  onAtualizar
}: {
  vendas: Venda[];
  movimentacoes?: MovimentacaoFinanceira[];
  whatsappDonoInicial?: string;
  camilaWebhookInicial?: string;
  caixaAbertura?: CaixaAbertura | null;
  lojaAtiva?: 'Loja 1' | 'Loja 2';
  onAtualizar: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [abaCaixa, setAbaCaixa] = useState<'fechamento' | 'movimentos'>('fechamento');
  const [processando, setProcessando] = useState(false);
  const [lojaFiltro, setLojaFiltro] = useState<'Todas' | 'Loja 1' | 'Loja 2'>('Todas');
  const [movTipo, setMovTipo] = useState<'saida' | 'entrada'>('saida');
  const [movDesc, setMovDesc] = useState('');
  const [movCat, setMovCat] = useState('Combustível');
  const [movValor, setMovValor] = useState('');
  const [movPagto, setMovPagto] = useState('Dinheiro');
  const [whatsappDono, setWhatsappDono] = useState(whatsappDonoInicial);
  const [camilaWebhookUrl, setCamilaWebhookUrl] = useState(camilaWebhookInicial);
  const [configCamilaAberta, setConfigCamilaAberta] = useState(false);
  const [fundoTrocoInput, setFundoTrocoInput] = useState(caixaAbertura ? String(caixaAbertura.fundoTroco) : '');
  const [valorContadoInput, setValorContadoInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmandoZerar, setConfirmandoZerar] = useState(false);
  const [senhaUsuario, setSenhaUsuario] = useState('');
  const [erroSenha, setErroSenha] = useState<string | null>(null);

  useEffect(() => {
    setFundoTrocoInput(caixaAbertura ? String(caixaAbertura.fundoTroco) : '');
  }, [caixaAbertura]);

  useEffect(() => {
    setWhatsappDono(whatsappDonoInicial);
  }, [whatsappDonoInicial]);

  useEffect(() => {
    setCamilaWebhookUrl(camilaWebhookInicial);
  }, [camilaWebhookInicial]);

  const vendasFiltradas =
    lojaFiltro === 'Todas' ? vendas : vendas.filter(v => (v.loja || 'Loja 1') === lojaFiltro);

  const porPagamento: Record<string, number> = {};
  let totalGeral = 0;
  for (const v of vendasFiltradas) {
    const forma = v.pagamento || 'Outros';
    porPagamento[forma] = Number(((porPagamento[forma] || 0) + v.total).toFixed(2));
    totalGeral = Number((totalGeral + v.total).toFixed(2));
  }

  const movsFiltradas =
    lojaFiltro === 'Todas'
      ? movimentacoes
      : movimentacoes.filter(m => (m.loja || 'Loja 1') === lojaFiltro);

  const entradasDinheiro = movsFiltradas
    .filter(m => m.tipo === 'entrada' && (m.pagamento || 'Dinheiro') === 'Dinheiro')
    .reduce((s, m) => s + Number(m.valor || 0), 0);
  const saidasDinheiro = movsFiltradas
    .filter(m => m.tipo === 'saida' && (m.pagamento || 'Dinheiro') === 'Dinheiro')
    .reduce((s, m) => s + Number(m.valor || 0), 0);
  const totalSaidas = movsFiltradas
    .filter(m => m.tipo === 'saida')
    .reduce((s, m) => s + Number(m.valor || 0), 0);
  const totalEntradasAvulsas = movsFiltradas
    .filter(m => m.tipo === 'entrada')
    .reduce((s, m) => s + Number(m.valor || 0), 0);

  const fundoTrocoAtual = Number(caixaAbertura?.fundoTroco || 0);
  const vendasDinheiro = porPagamento['Dinheiro'] || 0;
  const dinheiroEsperado = Number((fundoTrocoAtual + vendasDinheiro + entradasDinheiro - saidasDinheiro).toFixed(2));
  const valorContadoNum = valorContadoInput.trim() !== '' ? Number(valorContadoInput.replace(',', '.')) : undefined;
  const diferencaGaveta =
    valorContadoNum !== undefined && !Number.isNaN(valorContadoNum)
      ? Number((valorContadoNum - dinheiroEsperado).toFixed(2))
      : null;

  const lancarMovimentacao = async () => {
    const val = Math.max(0, Number(movValor.replace(',', '.') || 0));
    if (!movDesc.trim() || val <= 0) {
      setFeedback('Informe descrição e valor maior que zero.');
      return;
    }
    setProcessando(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/financeiro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: movTipo,
          descricao: movDesc.trim(),
          categoria: movCat.trim() || 'Operacional',
          valor: val,
          loja: lojaFiltro === 'Loja 2' ? 'Loja 2' : 'Loja 1',
          pagamento: movPagto
        })
      });
      if (res.ok) {
        setMovDesc('');
        setMovValor('');
        setFeedback(`✅ ${movTipo === 'saida' ? 'Saída/Retirada' : 'Entrada'} de R$ ${val.toFixed(2)} lançada no caixa!`);
        onAtualizar();
      }
    } finally {
      setProcessando(false);
    }
  };

  const excluirMovimentacao = async (id: string) => {
    setProcessando(true);
    try {
      await fetch(`/api/financeiro?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      onAtualizar();
    } finally {
      setProcessando(false);
    }
  };

  const salvarFundoTroco = async () => {
    const val = Math.max(0, Number(fundoTrocoInput.replace(',', '.') || 0));
    setProcessando(true);
    try {
      await fetch('/api/overview', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fundoTroco: val,
          loja: lojaFiltro === 'Loja 2' ? 'Loja 2' : 'Loja 1'
        })
      });
      setFeedback(`✅ Fundo de troco de R$ ${val.toFixed(2)} registrado para hoje!`);
      onAtualizar();
    } finally {
      setProcessando(false);
    }
  };

  const executarFechamento = async (zerarTurno: boolean, enviarWhatsapp = false) => {
    setProcessando(true);
    setFeedback(null);
    setErroSenha(null);
    try {
      const res = await fetch('/api/vendas/fechamento', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imprimir: true,
          zerarTurno,
          loja: lojaFiltro,
          enviarWhatsapp,
          whatsappDono,
          camilaWebhookUrl,
          ...(zerarTurno ? { senhaUsuario } : {}),
          ...(valorContadoNum !== undefined && !Number.isNaN(valorContadoNum)
            ? { valorContadoGaveta: valorContadoNum }
            : {})
        })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (zerarTurno) {
          setErroSenha(data.error || 'Senha de usuário incorreta.');
        } else {
          setFeedback(data.error || 'Erro ao gerar fechamento.');
        }
        return;
      }
      if (data.ok) {
        if (data.mensagemWhatsapp) {
          imprimirTextoNoNavegador(
            String(data.mensagemWhatsapp).replace(/\*/g, '').split('\n'),
            'Fechamento de Caixa'
          );
        }
        const avisoBackup = data.backupCaminho ? ` | Backup salvo em ${data.backupPasta}` : '';
        if (enviarWhatsapp) {
          if (data.camilaEnviado) {
            setFeedback(`✅ Fechamento enviado pela Camila no WhatsApp do dono!${avisoBackup}`);
          } else if (data.whatsappUrl) {
            window.open(data.whatsappUrl, '_blank');
            setFeedback(
              data.camilaErro
                ? `Webhook da Camila (${data.camilaErro}) — WhatsApp aberto.${avisoBackup}`
                : `✅ Resumo aberto no WhatsApp do dono!${avisoBackup}`
            );
          } else {
            setFeedback(`Informe o WhatsApp do dono acima para enviar pela Camila.${avisoBackup}`);
          }
        } else if (data.backupCaminho) {
          setFeedback(`✅ Resumo impresso e backup salvo fora do sistema (${data.backupPasta}).`);
        }
      }
      if (zerarTurno) {
        setConfirmandoZerar(false);
        setSenhaUsuario('');
        setAberto(false);
      }
      onAtualizar();
    } finally {
      setProcessando(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setAbaCaixa('fechamento');
          setAberto(true);
        }}
        className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 transition"
        title="Informar fundo de troco (abertura do caixa)"
      >
        💵 Abrir Caixa
      </button>
      <button
        type="button"
        onClick={() => {
          setAbaCaixa('movimentos');
          setAberto(true);
        }}
        className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white inline-flex items-center gap-1 transition"
        title="Registrar retirada de dinheiro (combustível, motoboy, despesas)"
      >
        💸 Retirada / Saída
      </button>
      <button
        type="button"
        onClick={() => {
          setAbaCaixa('fechamento');
          setAberto(true);
        }}
        className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#8B0029] hover:bg-[#A50034] text-white inline-flex items-center gap-1.5 transition"
      >
        <Calculator className="w-3.5 h-3.5" /> Fechar Caixa
      </button>

      {aberto && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-xl space-y-3.5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h3 className="text-base font-black text-zinc-900 flex items-center gap-2">
                <Calculator className="w-4 h-4 text-[#8B0029]" /> Caixa • Abertura, Saídas e Fechamento
              </h3>
              <button onClick={() => setAberto(false)} className="p-1 rounded-lg hover:bg-zinc-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setAbaCaixa('fechamento')}
                className={`py-2 rounded-lg border transition ${
                  abaCaixa === 'fechamento' ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                }`}
              >
                Abertura & Fechamento
              </button>
              <button
                type="button"
                onClick={() => setAbaCaixa('movimentos')}
                className={`py-2 rounded-lg border transition ${
                  abaCaixa === 'movimentos' ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                }`}
              >
                Saídas / Combustível / Motoboy ({movsFiltradas.length})
              </button>
            </div>

            <div className="flex gap-1.5 text-xs font-bold">
              {(['Todas', 'Loja 1', 'Loja 2'] as const).map(l => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLojaFiltro(l)}
                  className={`flex-1 py-1.5 rounded-lg border transition ${
                    lojaFiltro === l ? 'bg-[#8B0029] text-white border-[#8B0029]' : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                  }`}
                >
                  {l === 'Todas' ? 'Todas Lojas' : l}
                </button>
              ))}
            </div>

            {abaCaixa === 'movimentos' ? (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: '⛽ Combustível', tipo: 'saida' as const, cat: 'Combustível', desc: 'Combustível entrega' },
                    { label: '🛵 Motoboy', tipo: 'saida' as const, cat: 'Motoboy', desc: 'Pagamento motoboy' },
                    { label: '🧾 Outra Despesa', tipo: 'saida' as const, cat: 'Despesa Caixa', desc: '' },
                    { label: '💵 Reforço / Entrada', tipo: 'entrada' as const, cat: 'Reforço Caixa', desc: 'Reforço de troco' }
                  ].map(p => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setMovTipo(p.tipo);
                        setMovCat(p.cat);
                        if (p.desc) setMovDesc(p.desc);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-bold border border-zinc-200"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="p-3 rounded-xl border border-zinc-200 bg-zinc-50 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={movTipo}
                      onChange={e => setMovTipo(e.target.value as 'saida' | 'entrada')}
                      className="border border-zinc-300 rounded-lg px-2 py-1.5 font-bold bg-white"
                    >
                      <option value="saida">Saída / Retirada (-)</option>
                      <option value="entrada">Entrada / Reforço (+)</option>
                    </select>
                    <select
                      value={movPagto}
                      onChange={e => setMovPagto(e.target.value)}
                      className="border border-zinc-300 rounded-lg px-2 py-1.5 font-semibold bg-white"
                    >
                      <option value="Dinheiro">Dinheiro (Gaveta)</option>
                      <option value="PIX">PIX</option>
                      <option value="Cartão Débito">Cartão Débito</option>
                    </select>
                  </div>
                  <input
                    value={movDesc}
                    onChange={e => setMovDesc(e.target.value)}
                    placeholder="Descrição (ex: Gasolina motoboy João, Diária...)"
                    className="w-full border border-zinc-300 rounded-lg px-2.5 py-1.5 bg-white"
                  />
                  <div className="flex gap-2">
                    <input
                      value={movValor}
                      onChange={e => setMovValor(e.target.value)}
                      placeholder="Valor R$ (ex: 50.00)"
                      className="flex-1 border border-zinc-300 rounded-lg px-2.5 py-1.5 font-bold bg-white"
                    />
                    <button
                      type="button"
                      disabled={processando}
                      onClick={lancarMovimentacao}
                      className="px-3 py-1.5 rounded-lg bg-[#8B0029] hover:bg-[#A50034] text-white font-black inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Lançar
                    </button>
                  </div>
                  {feedback && <p className="text-[11px] font-bold text-emerald-700">{feedback}</p>}
                </div>

                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {movsFiltradas.length === 0 ? (
                    <p className="text-zinc-400">Nenhuma retirada ou entrada lançada neste turno.</p>
                  ) : (
                    movsFiltradas.map(m => (
                      <div key={m.id} className="flex items-center justify-between p-2 rounded-lg border border-zinc-200 bg-white">
                        <div className="min-w-0">
                          <div className="font-bold text-zinc-900 truncate">{m.descricao}</div>
                          <div className="text-[10px] text-zinc-500">
                            {m.categoria} • {m.pagamento} • {m.loja || 'Loja 1'}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`font-black ${m.tipo === 'saida' ? 'text-rose-600' : 'text-emerald-700'}`}>
                            {m.tipo === 'saida' ? '-' : '+'} R$ {Number(m.valor).toFixed(2)}
                          </span>
                          <button
                            type="button"
                            onClick={() => excluirMovimentacao(m.id)}
                            className="p-1 text-zinc-400 hover:text-rose-600"
                            title="Remover lançamento"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between font-bold text-zinc-600">
                <span>Pedidos no turno:</span>
                <span className="text-zinc-900">{vendasFiltradas.length}</span>
              </div>
              <div className="border-t border-zinc-100 pt-2 space-y-1.5">
                {Object.keys(porPagamento).length === 0 ? (
                  <p className="text-zinc-400">Nenhuma venda lançada neste turno.</p>
                ) : (
                  Object.entries(porPagamento).map(([forma, valor]) => (
                    <div key={forma} className="flex justify-between font-bold">
                      <span className="text-zinc-700">{forma}</span>
                      <span className="text-zinc-900">R$ {valor.toFixed(2)}</span>
                    </div>
                  ))
                )}
              </div>
              {(totalSaidas > 0 || totalEntradasAvulsas > 0) && (
                <div className="border-t border-zinc-100 pt-1.5 space-y-1 text-[11px]">
                  {totalEntradasAvulsas > 0 && (
                    <div className="flex justify-between font-bold text-emerald-700">
                      <span>Entradas Avulsas (+)</span>
                      <span>+ R$ {totalEntradasAvulsas.toFixed(2)}</span>
                    </div>
                  )}
                  {totalSaidas > 0 && (
                    <div className="flex justify-between font-bold text-rose-700">
                      <span>Saídas / Combustível / Motoboy (-)</span>
                      <span>- R$ {totalSaidas.toFixed(2)}</span>
                    </div>
                  )}
                </div>
              )}
              <div className="border-t border-zinc-200 pt-2.5 flex justify-between text-base font-black">
                <span>TOTAL DO CAIXA</span>
                <span className="text-[#8B0029]">R$ {totalGeral.toFixed(2)}</span>
              </div>
            </div>

            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-zinc-800">Fundo de Troco (Abertura):</span>
                <div className="flex items-center gap-1.5">
                  <input
                    value={fundoTrocoInput}
                    onChange={e => setFundoTrocoInput(e.target.value)}
                    placeholder="Ex: 150.00"
                    className="w-24 bg-white border border-zinc-300 rounded-lg px-2 py-1 text-xs font-bold outline-none"
                  />
                  <button
                    type="button"
                    disabled={processando}
                    onClick={salvarFundoTroco}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 text-white font-bold hover:bg-zinc-700"
                  >
                    Salvar
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-zinc-700">Dinheiro contado na gaveta:</span>
                <input
                  value={valorContadoInput}
                  onChange={e => setValorContadoInput(e.target.value)}
                  placeholder={`Esp: ${dinheiroEsperado.toFixed(2)}`}
                  className="w-32 bg-white border border-zinc-300 rounded-lg px-2 py-1 text-xs font-bold outline-none"
                />
              </div>
              {diferencaGaveta !== null && (
                <div className={`flex justify-between font-black ${diferencaGaveta === 0 ? 'text-emerald-700' : diferencaGaveta > 0 ? 'text-blue-700' : 'text-rose-700'}`}>
                  <span>Diferença de gaveta:</span>
                  <span>{diferencaGaveta >= 0 ? '+' : ''}R$ {diferencaGaveta.toFixed(2)}</span>
                </div>
              )}
            </div>

            <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-zinc-700">WhatsApp do Dono (envio pela Camila)</span>
                <button
                  type="button"
                  onClick={() => setConfigCamilaAberta(!configCamilaAberta)}
                  className="text-[11px] font-bold text-[#8B0029] inline-flex items-center gap-1"
                >
                  <Settings2 className="w-3 h-3" /> Webhook Camila
                </button>
              </div>
              <input
                value={whatsappDono}
                onChange={e => setWhatsappDono(e.target.value)}
                placeholder="Ex: 19999999999 (com DDD)"
                className="w-full bg-white border border-zinc-300 rounded-lg px-2.5 py-1.5 text-xs outline-none"
              />
              {configCamilaAberta && (
                <input
                  value={camilaWebhookUrl}
                  onChange={e => setCamilaWebhookUrl(e.target.value)}
                  placeholder="URL Webhook Camila / n8n (opcional)"
                  className="w-full bg-white border border-zinc-300 rounded-lg px-2.5 py-1.5 text-[11px] outline-none"
                />
              )}
              {feedback && <p className="text-[11px] font-bold text-emerald-700">{feedback}</p>}
            </div>

            <div className="space-y-2 pt-1">
              <button
                disabled={processando}
                onClick={() => executarFechamento(false, true)}
                className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 transition"
              >
                <MessageCircle className="w-4 h-4" /> Enviar Fechamento p/ Dono (Camila / WhatsApp)
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={processando}
                  onClick={() => executarFechamento(false, false)}
                  className="py-2.5 px-3 rounded-xl bg-[#0B0B0B] hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" /> Imprimir Resumo
                </button>
                <button
                  disabled={processando}
                  onClick={() => {
                    setErroSenha(null);
                    setConfirmandoZerar(true);
                  }}
                  className="py-2.5 px-3 rounded-xl bg-[#8B0029] hover:bg-[#A50034] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Encerrar & Enviar
                </button>
              </div>
              {confirmandoZerar && (
                <div className="p-3 rounded-xl bg-rose-50 border border-[#8B0029]/40 space-y-2">
                  <div className="text-[11px] font-black text-[#8B0029]">
                    Digite sua senha de usuário para encerrar e zerar o turno:
                  </div>
                  <input
                    type="password"
                    value={senhaUsuario}
                    onChange={e => setSenhaUsuario(e.target.value)}
                    placeholder="Sua senha de acesso..."
                    autoFocus
                    className="w-full bg-white border border-zinc-300 rounded-lg px-2.5 py-1.5 text-xs outline-none"
                  />
                  {erroSenha && <p className="text-[11px] font-bold text-rose-600">{erroSenha}</p>}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={processando || !senhaUsuario.trim()}
                      onClick={() => executarFechamento(true, true)}
                      className="flex-1 py-1.5 rounded-lg bg-[#8B0029] hover:bg-[#A50034] disabled:opacity-50 text-white text-xs font-black"
                    >
                      Confirmar Encerramento
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmandoZerar(false);
                        setSenhaUsuario('');
                        setErroSenha(null);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-zinc-200 text-zinc-800 text-xs font-bold"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
