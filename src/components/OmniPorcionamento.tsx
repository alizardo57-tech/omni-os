'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, BookOpen, CheckCircle2, Package, Plus, Scale, Trash2 } from 'lucide-react';
import type { FichaTecnica, Insumo, PorcionamentoRegistro, Produto } from '@/lib/schemas';

export function OmniPorcionamento({ produtos }: { produtos: Produto[] }) {
  const [subAba, setSubAba] = useState<'insumos' | 'porcionar' | 'ficha'>('insumos');
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [fichas, setFichas] = useState<FichaTecnica[]>([]);
  const [porcionamentos, setPorcionamentos] = useState<PorcionamentoRegistro[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  // Form Insumo
  const [editId, setEditId] = useState('');
  const [nome, setNome] = useState('');
  const [unidade, setUnidade] = useState<'g' | 'ml' | 'un'>('g');
  const [estoqueAtual, setEstoqueAtual] = useState('');
  const [estoqueMinimo, setEstoqueMinimo] = useState('');
  const [precoCompraTotal, setPrecoCompraTotal] = useState('');
  const [pesoCompraTotal, setPesoCompraTotal] = useState('1000');
  const [porcaoPadrao, setPorcaoPadrao] = useState('');
  const [porcoesProntas, setPorcoesProntas] = useState('0');

  // Form Porcionamento (Cozinha)
  const [porcInsumoId, setPorcInsumoId] = useState('');
  const [pesoBruto, setPesoBruto] = useState('');
  const [porcoesGeradas, setPorcoesGeradas] = useState('');

  // Form Ficha Técnica
  const [buscaProduto, setBuscaProduto] = useState('');
  const [produtoIdSel, setProdutoIdSel] = useState<number>(produtos[0]?.id || 1);
  const [itensFicha, setItensFicha] = useState<{ insumoId: string; quantidade: number }[]>([]);
  const [addInsumoId, setAddInsumoId] = useState('');
  const [addQtd, setAddQtd] = useState('');

  const carregar = useCallback(async () => {
    const res = await fetch('/api/porcionamento', { cache: 'no-store' });
    const d = await res.json();
    if (d.ok) {
      setInsumos(d.insumos || []);
      setFichas(d.fichasTecnicas || []);
      setPorcionamentos(d.porcionamentos || []);
      if (!porcInsumoId && d.insumos?.[0]?.id) setPorcInsumoId(d.insumos[0].id);
      if (!addInsumoId && d.insumos?.[0]?.id) setAddInsumoId(d.insumos[0].id);
    }
  }, [porcInsumoId, addInsumoId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  useEffect(() => {
    const f = fichas.find(x => x.produtoId === produtoIdSel);
    setItensFicha(f ? f.itens.map(i => ({ ...i })) : []);
  }, [produtoIdSel, fichas]);

  const custoPorUnidadeCalculado = (() => {
    const preco = Number(precoCompraTotal.replace(',', '.')) || 0;
    const peso = Number(pesoCompraTotal.replace(',', '.')) || 1;
    return peso > 0 ? preco / peso : 0;
  })();

  const salvarInsumo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;
    const res = await fetch('/api/porcionamento', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        acao: 'salvar_insumo',
        id: editId || undefined,
        nome: nome.trim(),
        unidade,
        estoqueAtual: Number(estoqueAtual.replace(',', '.')) || 0,
        estoqueMinimo: Number(estoqueMinimo.replace(',', '.')) || 0,
        custoPorUnidade: custoPorUnidadeCalculado,
        porcaoPadrao: Number(porcaoPadrao.replace(',', '.')) || 0,
        porcoesProntas: Number(porcoesProntas.replace(',', '.')) || 0
      })
    });
    const d = await res.json();
    if (d.ok) {
      setMsg(`Insumo "${d.insumo.nome}" salvo!`);
      setEditId('');
      setNome('');
      setEstoqueAtual('');
      setEstoqueMinimo('');
      setPrecoCompraTotal('');
      setPesoCompraTotal('1000');
      setPorcaoPadrao('');
      setPorcoesProntas('0');
      carregar();
    }
  };

  const editarInsumo = (ins: Insumo) => {
    setEditId(ins.id);
    setNome(ins.nome);
    setUnidade(ins.unidade);
    setEstoqueAtual(String(ins.estoqueAtual));
    setEstoqueMinimo(String(ins.estoqueMinimo));
    const base = ins.unidade === 'un' ? 1 : 1000;
    setPesoCompraTotal(String(base));
    setPrecoCompraTotal((ins.custoPorUnidade * base).toFixed(2));
    setPorcaoPadrao(String(ins.porcaoPadrao));
    setPorcoesProntas(String(ins.porcoesProntas));
  };

  const excluirInsumo = async (id: string) => {
    await fetch('/api/porcionamento', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acao: 'excluir_insumo', id })
    });
    carregar();
  };

  const registrarPorcionamento = async (e: React.FormEvent) => {
    e.preventDefault();
    const pb = Number(pesoBruto.replace(',', '.')) || 0;
    const pg = Math.round(Number(porcoesGeradas) || 0);
    if (!porcInsumoId || pb <= 0 || pg <= 0) return;

    const res = await fetch('/api/porcionamento', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        acao: 'registrar_porcionamento',
        insumoId: porcInsumoId,
        pesoBruto: pb,
        porcoesGeradas: pg
      })
    });
    const d = await res.json();
    if (d.ok) {
      setMsg(
        `Porcionamento registrado: ${d.registro.porcoesGeradas} porções de ${d.registro.insumoNome} (Quebra: ${d.registro.quebra} ${insumos.find(x => x.id === porcInsumoId)?.unidade || 'g'}).`
      );
      setPesoBruto('');
      setPorcoesGeradas('');
      carregar();
    }
  };

  const adicionarItemFicha = () => {
    const qtd = Number(addQtd.replace(',', '.')) || 0;
    if (!addInsumoId || qtd <= 0) return;
    setItensFicha(prev => {
      const existe = prev.find(i => i.insumoId === addInsumoId);
      if (existe) {
        return prev.map(i => (i.insumoId === addInsumoId ? { ...i, quantidade: qtd } : i));
      }
      return [...prev, { insumoId: addInsumoId, quantidade: qtd }];
    });
    setAddQtd('');
  };

  const salvarFicha = async () => {
    const res = await fetch('/api/porcionamento', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        acao: 'salvar_ficha',
        produtoId: produtoIdSel,
        itens: itensFicha
      })
    });
    const d = await res.json();
    if (d.ok) {
      setMsg('Ficha técnica salva! As vendas deste item agora dão baixa automática nos insumos.');
      carregar();
    }
  };

  const produtoAtivo = produtos.find(p => p.id === produtoIdSel) || produtos[0];
  const custoFicha = itensFicha.reduce((s, item) => {
    const ins = insumos.find(x => x.id === item.insumoId);
    return s + (ins ? ins.custoPorUnidade * item.quantidade : 0);
  }, 0);
  const lucroFicha = produtoAtivo ? produtoAtivo.preco - custoFicha : 0;
  const margemPct = produtoAtivo && produtoAtivo.preco > 0 ? (lucroFicha / produtoAtivo.preco) * 100 : 0;

  const insumoPorcAtivo = insumos.find(x => x.id === porcInsumoId);
  const quebraPreview = (() => {
    if (!insumoPorcAtivo) return 0;
    const pb = Number(pesoBruto.replace(',', '.')) || 0;
    const pg = Number(porcoesGeradas) || 0;
    const padrao = insumoPorcAtivo.porcaoPadrao > 0 ? insumoPorcAtivo.porcaoPadrao : pg > 0 ? pb / pg : 0;
    return Number((pb - pg * padrao).toFixed(2));
  })();

  const produtosFiltrados = produtos.filter(p =>
    `${p.nome} ${p.categoria}`.toLowerCase().includes(buscaProduto.trim().toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-zinc-900 flex items-center gap-2">
            <Scale className="w-5 h-5 text-[#8B0029]" /> Porcionamento & Ficha Técnica
          </h2>
          <p className="text-xs text-zinc-500">
            Controle porções embaladas (g/ml/un), quebra na cozinha, custo real por pizza e baixa automática nas vendas.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setSubAba('insumos')}
            className={`px-3.5 py-2 rounded-xl transition inline-flex items-center gap-1.5 ${
              subAba === 'insumos' ? 'bg-[#8B0029] text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            <Package className="w-3.5 h-3.5" /> 1. Insumos & Estoque
          </button>
          <button
            type="button"
            onClick={() => setSubAba('porcionar')}
            className={`px-3.5 py-2 rounded-xl transition inline-flex items-center gap-1.5 ${
              subAba === 'porcionar' ? 'bg-[#8B0029] text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            <Scale className="w-3.5 h-3.5" /> 2. Bater Porcionamento
          </button>
          <button
            type="button"
            onClick={() => setSubAba('ficha')}
            className={`px-3.5 py-2 rounded-xl transition inline-flex items-center gap-1.5 ${
              subAba === 'ficha' ? 'bg-[#8B0029] text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> 3. Ficha Técnica ({fichas.length})
          </button>
        </div>
      </div>

      {msg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-2.5 text-xs font-bold flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> {msg}
          </span>
          <button type="button" onClick={() => setMsg(null)} className="underline">
            Fechar
          </button>
        </div>
      )}

      {subAba === 'insumos' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form onSubmit={salvarInsumo} className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-3 text-xs">
            <h3 className="text-sm font-black text-zinc-900">
              {editId ? 'Editar Insumo' : '+ Cadastrar Insumo / Matéria-Prima'}
            </h3>
            <div>
              <label className="font-bold text-zinc-700">Nome do insumo</label>
              <input
                value={nome}
                onChange={e => setNome(e.target.value)}
                placeholder="Ex: Muçarela, Calabresa, Massa Grande..."
                className="w-full mt-1 border border-zinc-300 rounded-xl px-3 py-2"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-bold text-zinc-700">Unidade</label>
                <select
                  value={unidade}
                  onChange={e => {
                    const u = e.target.value as 'g' | 'ml' | 'un';
                    setUnidade(u);
                    setPesoCompraTotal(u === 'un' ? '1' : '1000');
                  }}
                  className="w-full mt-1 border border-zinc-300 rounded-xl px-3 py-2"
                >
                  <option value="g">Gramas (g)</option>
                  <option value="ml">Mililitros (ml)</option>
                  <option value="un">Unidade (un)</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-zinc-700">Porção padrão ({unidade})</label>
                <input
                  value={porcaoPadrao}
                  onChange={e => setPorcaoPadrao(e.target.value)}
                  placeholder={unidade === 'un' ? '1' : '300'}
                  className="w-full mt-1 border border-zinc-300 rounded-xl px-3 py-2"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-bold text-zinc-700">Preço pago (R$)</label>
                <input
                  value={precoCompraTotal}
                  onChange={e => setPrecoCompraTotal(e.target.value)}
                  placeholder="Ex: 38.00"
                  className="w-full mt-1 border border-zinc-300 rounded-xl px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-700">Para quantos {unidade}?</label>
                <input
                  value={pesoCompraTotal}
                  onChange={e => setPesoCompraTotal(e.target.value)}
                  placeholder="1000"
                  className="w-full mt-1 border border-zinc-300 rounded-xl px-3 py-2"
                />
              </div>
            </div>
            <div className="text-[11px] bg-zinc-50 border border-zinc-200 rounded-lg px-3 py-1.5 text-zinc-600">
              Custo calculado: <strong className="text-zinc-900">R$ {custoPorUnidadeCalculado.toFixed(4)}</strong> / {unidade}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="font-bold text-zinc-700">Estoque ({unidade})</label>
                <input
                  value={estoqueAtual}
                  onChange={e => setEstoqueAtual(e.target.value)}
                  placeholder="4000"
                  className="w-full mt-1 border border-zinc-300 rounded-xl px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-700">Mínimo ({unidade})</label>
                <input
                  value={estoqueMinimo}
                  onChange={e => setEstoqueMinimo(e.target.value)}
                  placeholder="1000"
                  className="w-full mt-1 border border-zinc-300 rounded-xl px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-700">Porções prontas</label>
                <input
                  value={porcoesProntas}
                  onChange={e => setPorcoesProntas(e.target.value)}
                  placeholder="10"
                  className="w-full mt-1 border border-zinc-300 rounded-xl px-3 py-2"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#8B0029] hover:bg-[#A50034] text-white font-black transition"
              >
                {editId ? 'Salvar Alterações' : 'Cadastrar Insumo'}
              </button>
              {editId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditId('');
                    setNome('');
                  }}
                  className="px-3 py-2.5 rounded-xl bg-zinc-100 font-bold"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs overflow-x-auto">
            <h3 className="text-sm font-black text-zinc-900 mb-3">Estoque de Insumos & Porções Prontas ({insumos.length})</h3>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500">
                  <th className="py-2 pr-3">Insumo</th>
                  <th className="py-2 pr-3">Estoque Bruto</th>
                  <th className="py-2 pr-3">Porção Padrão</th>
                  <th className="py-2 pr-3">Porções Prontas</th>
                  <th className="py-2 pr-3">Custo</th>
                  <th className="py-2 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {insumos.map(ins => {
                  const baixo = ins.estoqueAtual <= ins.estoqueMinimo;
                  return (
                    <tr key={ins.id} className="hover:bg-zinc-50">
                      <td className="py-2.5 pr-3 font-bold text-zinc-900">
                        {ins.nome}
                        {baixo && (
                          <span className="ml-2 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px]">
                            <AlertTriangle className="w-3 h-3" /> Baixo
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-bold">
                        {ins.estoqueAtual} {ins.unidade}
                      </td>
                      <td className="py-2.5 pr-3">
                        {ins.porcaoPadrao > 0 ? `${ins.porcaoPadrao} ${ins.unidade}` : '—'}
                      </td>
                      <td className="py-2.5 pr-3 font-black text-emerald-700">{ins.porcoesProntas} un</td>
                      <td className="py-2.5 pr-3">
                        R$ {(ins.custoPorUnidade * (ins.unidade === 'un' ? 1 : 1000)).toFixed(2)}/{ins.unidade === 'un' ? 'un' : ins.unidade === 'g' ? 'kg' : 'L'}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                        <button type="button" onClick={() => editarInsumo(ins)} className="text-sky-700 font-bold hover:underline">
                          Editar
                        </button>
                        <button type="button" onClick={() => excluirInsumo(ins.id)} className="text-rose-600 hover:text-rose-800">
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subAba === 'porcionar' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form onSubmit={registrarPorcionamento} className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-3 text-xs">
            <h3 className="text-sm font-black text-zinc-900">Bater Porcionamento na Cozinha</h3>
            <p className="text-[11px] text-zinc-500">
              Ex.: Abriu uma peça de 4.000g de Muçarela e embalou 13 saquinhos de 300g → calcula a quebra de 100g automaticamente.
            </p>
            <div>
              <label className="font-bold text-zinc-700">Insumo aberto</label>
              <select
                value={porcInsumoId}
                onChange={e => setPorcInsumoId(e.target.value)}
                className="w-full mt-1 border border-zinc-300 rounded-xl px-3 py-2 font-semibold"
              >
                {insumos.map(i => (
                  <option key={i.id} value={i.id}>
                    {i.nome} (Padrão: {i.porcaoPadrao || '—'} {i.unidade})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-bold text-zinc-700">Peso / Qtd bruta usada ({insumoPorcAtivo?.unidade || 'g'})</label>
              <input
                value={pesoBruto}
                onChange={e => setPesoBruto(e.target.value)}
                placeholder="Ex: 4000"
                className="w-full mt-1 border border-zinc-300 rounded-xl px-3 py-2"
                required
              />
            </div>
            <div>
              <label className="font-bold text-zinc-700">Quantas porções renderam?</label>
              <input
                value={porcoesGeradas}
                onChange={e => setPorcoesGeradas(e.target.value)}
                placeholder="Ex: 13"
                className="w-full mt-1 border border-zinc-300 rounded-xl px-3 py-2"
                required
              />
            </div>
            {pesoBruto && porcoesGeradas && (
              <div className={`p-3 rounded-xl border font-bold ${quebraPreview > 0 ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
                Quebra / Sobra estimada: {quebraPreview} {insumoPorcAtivo?.unidade || 'g'}
              </div>
            )}
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#8B0029] hover:bg-[#A50034] text-white font-black transition">
              Registrar Porcionamento
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs overflow-x-auto">
            <h3 className="text-sm font-black text-zinc-900 mb-3">Histórico de Porcionamentos ({porcionamentos.length})</h3>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500">
                  <th className="py-2 pr-3">Data</th>
                  <th className="py-2 pr-3">Insumo</th>
                  <th className="py-2 pr-3">Peso Bruto</th>
                  <th className="py-2 pr-3">Porções Geradas</th>
                  <th className="py-2">Quebra / Sobra</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {porcionamentos.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-zinc-500">
                      Nenhum porcionamento registrado ainda.
                    </td>
                  </tr>
                ) : (
                  porcionamentos.map(p => (
                    <tr key={p.id}>
                      <td className="py-2 pr-3 text-zinc-500">{new Date(p.criadoEm).toLocaleString('pt-BR')}</td>
                      <td className="py-2 pr-3 font-bold text-zinc-900">{p.insumoNome}</td>
                      <td className="py-2 pr-3">{p.pesoBruto}</td>
                      <td className="py-2 pr-3 font-black text-emerald-700">{p.porcoesGeradas}x ({p.porcaoPadrao})</td>
                      <td className={`py-2 font-bold ${p.quebra > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>{p.quebra}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subAba === 'ficha' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-3 text-xs">
            <h3 className="text-sm font-black text-zinc-900">1. Escolha a Pizza / Produto</h3>
            <input
              value={buscaProduto}
              onChange={e => setBuscaProduto(e.target.value)}
              placeholder="Buscar pizza ou produto..."
              className="w-full border border-zinc-300 rounded-xl px-3 py-2"
            />
            <div className="max-h-96 overflow-y-auto space-y-1 pr-1">
              {produtosFiltrados.map(p => {
                const temFicha = fichas.some(f => f.produtoId === p.id && f.itens.length > 0);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setProdutoIdSel(p.id)}
                    className={`w-full text-left px-3 py-2 rounded-xl border transition flex items-center justify-between gap-2 ${
                      produtoIdSel === p.id ? 'border-[#8B0029] bg-rose-50 font-black' : 'border-zinc-200 hover:bg-zinc-50'
                    }`}
                  >
                    <span className="truncate">{p.nome}</span>
                    {temFicha && <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">Ficha OK</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-zinc-200 p-5 shadow-xs space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-zinc-900">{produtoAtivo?.nome || 'Selecione um produto'}</h3>
                <div className="text-zinc-500">Preço de venda: R$ {produtoAtivo?.preco.toFixed(2)}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="px-3 py-2 rounded-xl bg-zinc-100">
                  <div className="text-[10px] text-zinc-500 font-bold">Custo Produção</div>
                  <div className="text-sm font-black text-zinc-900">R$ {custoFicha.toFixed(2)}</div>
                </div>
                <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[10px] text-emerald-700 font-bold">Lucro Bruto / Margem</div>
                  <div className="text-sm font-black text-emerald-800">
                    R$ {lucroFicha.toFixed(2)} ({margemPct.toFixed(0)}%)
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 items-end bg-zinc-50 p-3 rounded-xl border border-zinc-200">
              <div className="flex-1 min-w-44">
                <label className="font-bold text-zinc-700">Insumo da receita</label>
                <select
                  value={addInsumoId}
                  onChange={e => setAddInsumoId(e.target.value)}
                  className="w-full mt-1 border border-zinc-300 rounded-xl px-3 py-2"
                >
                  {insumos.map(i => (
                    <option key={i.id} value={i.id}>
                      {i.nome} ({i.unidade}) {i.porcaoPadrao > 0 ? `• Porção: ${i.porcaoPadrao}${i.unidade}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="w-36">
                <label className="font-bold text-zinc-700">Quantidade ({insumos.find(x => x.id === addInsumoId)?.unidade || 'g'})</label>
                <input
                  value={addQtd}
                  onChange={e => setAddQtd(e.target.value)}
                  placeholder="Ex: 300"
                  className="w-full mt-1 border border-zinc-300 rounded-xl px-3 py-2"
                />
              </div>
              <button
                type="button"
                onClick={adicionarItemFicha}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-black inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Adicionar
              </button>
            </div>

            <div className="space-y-1.5">
              {itensFicha.length === 0 ? (
                <div className="text-zinc-500 py-4 text-center">Nenhum insumo adicionado nesta ficha técnica ainda.</div>
              ) : (
                itensFicha.map(item => {
                  const ins = insumos.find(x => x.id === item.insumoId);
                  if (!ins) return null;
                  const custoItem = ins.custoPorUnidade * item.quantidade;
                  return (
                    <div key={item.insumoId} className="flex items-center justify-between px-3 py-2 rounded-xl border border-zinc-200">
                      <div>
                        <span className="font-black text-zinc-900">{ins.nome}</span>
                        <span className="text-zinc-500 ml-2">
                          {item.quantidade} {ins.unidade}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-zinc-700">R$ {custoItem.toFixed(2)}</span>
                        <button
                          type="button"
                          onClick={() => setItensFicha(prev => prev.filter(x => x.insumoId !== item.insumoId))}
                          className="text-rose-600 hover:text-rose-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <button
              type="button"
              onClick={salvarFicha}
              className="w-full py-3 rounded-xl bg-[#8B0029] hover:bg-[#A50034] text-white font-black text-sm transition"
            >
              Salvar Ficha Técnica de {produtoAtivo?.nome}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
