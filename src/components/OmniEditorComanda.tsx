'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Produto, Venda } from '@/lib/schemas';
import { ordenarProdutosAlfabeticamente } from '@/lib/ordenacao';

type ItemVendaBruto = Venda['itens'][number];

export type PatchComanda = {
  clienteNome: string;
  clienteTelefone: string;
  modalidade: 'balcao' | 'entrega' | 'retirada';
  pagamento: string;
  endereco: string;
  bairro: string;
  loja?: 'Loja 1' | 'Loja 2';
  motoboy: string;
  observacao: string;
  taxaEntrega: number;
  desconto: number;
  valorPago: number;
  itens: { produtoId: number; nome: string; qtd: number; precoUnit: number; observacao: string }[];
};

type ItemEdit = {
  chave: string;
  tipo: 'pizza' | 'livre';
  produtoId: number;
  qtd: number;
  precoUnit: string;
  baseAtual: number;
  tamanho: 'Grande' | 'Broto';
  meio: boolean;
  sabor1Id: number;
  sabor2Id: number;
  obs1: string;
  obs2: string;
  borda: string; // '0' nenhuma | '-1' SEM BORDA | '-2' BORDA FALSA | id da borda cadastrada
  extras: string;
  nomeLivre: string;
  observacao: string;
};

const FORMAS_PAGAMENTO = ['PIX', 'Dinheiro', 'Cartão Crédito', 'Cartão Débito', 'Pago Online (Anota AI)', 'Pago iFood'];

const isBroto = (p: Produto) =>
  /^broto$/i.test((p.categoria || '').trim()) || /^broto\b/i.test((p.nome || '').trim());

const isPizza = (p: Produto) =>
  isBroto(p) || /^pizzas (salgadas|doces)$/i.test((p.categoria || '').trim()) || /nutel/i.test(p.nome || '');

const num = (s: string) => Math.max(0, Number(String(s).replace(',', '.')) || 0);

function baseDoItem(it: ItemEdit, produtos: Produto[], bordas: Produto[]): number {
  if (it.tipo !== 'pizza') return 0;
  const p1 = produtos.find(p => p.id === it.sabor1Id);
  const p2 = it.meio && it.sabor2Id ? produtos.find(p => p.id === it.sabor2Id) : undefined;
  let base = p1 ? p1.preco : 0;
  if (p2) base = Math.max(base, p2.preco);
  const b = bordas.find(x => String(x.id) === it.borda);
  if (b) base += b.preco;
  return Number(base.toFixed(2));
}

function montarItemEdit(it: ItemVendaBruto, produtos: Produto[], bordas: Produto[], chave: string): ItemEdit {
  const obsItem = it.observacao || '';
  const livre: ItemEdit = {
    chave,
    tipo: 'livre',
    produtoId: it.produtoId,
    qtd: it.qtd,
    precoUnit: Number(it.precoUnit).toFixed(2),
    baseAtual: 0,
    tamanho: 'Grande',
    meio: false,
    sabor1Id: 0,
    sabor2Id: 0,
    obs1: '',
    obs2: '',
    borda: '0',
    extras: '',
    nomeLivre: it.nome,
    observacao: obsItem
  };

  const partes = (it.nome || '')
    .split(/\s+\+\s+/)
    .map(p => p.trim())
    .filter(Boolean);
  const metades = partes.filter(p => /^1\/2\s/.test(p));
  const outros = partes.filter(p => !/^1\/2\s/.test(p));
  const achar = (nome: string) =>
    produtos.find(p => p.nome.trim().toLowerCase() === nome.trim().toLowerCase());

  let sabores: { prod?: Produto; obs: string }[];
  let resto: string[];
  if (metades.length >= 2) {
    sabores = metades.slice(0, 2).map(p => {
      const sem = p.replace(/^1\/2\s+/, '');
      const m = sem.match(/^(.*?)\s*\(Obs:\s*(.*)\)\s*$/i);
      return { prod: achar(m ? m[1] : sem), obs: m ? m[2].trim() : '' };
    });
    resto = outros;
  } else {
    sabores = [{ prod: achar(outros[0] || it.nome), obs: obsItem }];
    resto = outros.slice(1);
  }

  if (!sabores.every(s => s.prod && isPizza(s.prod))) return livre;

  const p1 = sabores[0].prod as Produto;
  const p2 = sabores[1]?.prod;
  let borda = '0';
  const extras: string[] = [];
  for (const r of resto) {
    if (/^sem borda$/i.test(r)) borda = '-1';
    else if (/^borda falsa$/i.test(r)) borda = '-2';
    else {
      const b = bordas.find(x => x.nome.trim().toLowerCase() === r.toLowerCase());
      if (b && borda === '0') borda = String(b.id);
      else extras.push(r);
    }
  }

  const base: ItemEdit = {
    ...livre,
    tipo: 'pizza',
    tamanho: isBroto(p1) ? 'Broto' : 'Grande',
    meio: Boolean(p2),
    sabor1Id: p1.id,
    sabor2Id: p2 ? p2.id : 0,
    obs1: sabores[0].obs,
    obs2: sabores[1]?.obs || '',
    borda,
    extras: extras.join(' + '),
    nomeLivre: '',
    observacao: ''
  };
  base.baseAtual = baseDoItem(base, produtos, bordas);
  return base;
}

export function OmniEditorComanda({
  venda,
  produtos,
  motoboys,
  podeMudarLoja,
  salvando,
  onCancelar,
  onSalvar
}: {
  venda: Venda;
  produtos: Produto[];
  motoboys: string[];
  podeMudarLoja: boolean;
  salvando: boolean;
  onCancelar: () => void;
  onSalvar: (patch: PatchComanda) => void;
}) {
  const bordas = ordenarProdutosAlfabeticamente(produtos.filter(p => p.categoria === 'Bordas Recheadas'));
  const saboresDe = (tam: 'Grande' | 'Broto') =>
    ordenarProdutosAlfabeticamente(produtos.filter(p => isPizza(p) && (tam === 'Broto' ? isBroto(p) : !isBroto(p))));

  const [clienteNome, setClienteNome] = useState(venda.clienteNome || '');
  const [clienteTelefone, setClienteTelefone] = useState(venda.clienteTelefone || '');
  const [modalidade, setModalidade] = useState<'balcao' | 'entrega' | 'retirada'>(venda.modalidade);
  const [pagamento, setPagamento] = useState(venda.pagamento || 'PIX');
  const [endereco, setEndereco] = useState(venda.endereco || '');
  const [bairro, setBairro] = useState(venda.bairro || '');
  const [loja, setLoja] = useState<'Loja 1' | 'Loja 2'>(venda.loja || 'Loja 1');
  const [motoboy, setMotoboy] = useState(venda.motoboy || '');
  const [observacao, setObservacao] = useState(venda.observacao || '');
  const [taxaEntrega, setTaxaEntrega] = useState(venda.taxaEntrega ? String(venda.taxaEntrega) : '');
  const [desconto, setDesconto] = useState(venda.desconto ? String(venda.desconto) : '');
  const [valorPago, setValorPago] = useState(venda.valorPago ? String(venda.valorPago) : '');
  const [itens, setItens] = useState<ItemEdit[]>(() =>
    venda.itens.map((it, i) => montarItemEdit(it, produtos, bordas, `it-${i}`))
  );
  const [novoProdutoId, setNovoProdutoId] = useState(0);

  const formas = FORMAS_PAGAMENTO.includes(pagamento) ? FORMAS_PAGAMENTO : [pagamento, ...FORMAS_PAGAMENTO];

  const alterarItem = (idx: number, mudancas: Partial<ItemEdit>) =>
    setItens(prev => prev.map((it, k) => (k === idx ? { ...it, ...mudancas } : it)));

  // Muda sabor/tamanho/borda e ajusta o preco pela diferenca, sem perder adicionais ja somados.
  const alterarPizza = (idx: number, mudancas: Partial<ItemEdit>) =>
    setItens(prev =>
      prev.map((it, k) => {
        if (k !== idx) return it;
        const novo = { ...it, ...mudancas };
        const novaBase = baseDoItem(novo, produtos, bordas);
        const preco = num(it.precoUnit) + (novaBase - it.baseAtual);
        return { ...novo, baseAtual: novaBase, precoUnit: Math.max(0, preco).toFixed(2) };
      })
    );

  const trocarTamanho = (idx: number, tam: 'Grande' | 'Broto') => {
    const it = itens[idx];
    const lista = saboresDe(tam);
    const equivalente = (id: number) => {
      const atual = produtos.find(p => p.id === id);
      if (!atual) return lista[0]?.id || 0;
      const alvoNome = tam === 'Broto' ? `Broto ${atual.nome}` : atual.nome.replace(/^broto\s+/i, '');
      return lista.find(p => p.nome.trim().toLowerCase() === alvoNome.trim().toLowerCase())?.id || lista[0]?.id || 0;
    };
    alterarPizza(idx, {
      tamanho: tam,
      sabor1Id: equivalente(it.sabor1Id),
      sabor2Id: it.meio && it.sabor2Id ? equivalente(it.sabor2Id) : 0
    });
  };

  const alternarMeio = (idx: number, meio: boolean) => {
    const it = itens[idx];
    const lista = saboresDe(it.tamanho);
    const outro = lista.find(p => p.id !== it.sabor1Id)?.id || 0;
    alterarPizza(idx, { meio, sabor2Id: meio ? outro : 0, obs2: meio ? it.obs2 : '' });
  };

  const adicionarProduto = () => {
    const prod = produtos.find(p => p.id === novoProdutoId);
    if (!prod) return;
    const novo = montarItemEdit(
      { produtoId: prod.id, nome: prod.nome, qtd: 1, precoUnit: prod.preco, observacao: '' },
      produtos,
      bordas,
      `novo-${Date.now()}`
    );
    setItens(prev => [...prev, novo]);
    setNovoProdutoId(0);
  };

  const subtotal = itens.reduce((s, it) => s + it.qtd * num(it.precoUnit), 0);
  const taxaNum = num(taxaEntrega);
  const descNum = num(desconto);
  const total = Math.max(0, subtotal + taxaNum - descNum);
  const pagoNum = num(valorPago);

  const salvar = () => {
    if (itens.length === 0) return;
    const itensFinais = itens.map(it => {
      if (it.tipo === 'livre') {
        return {
          produtoId: it.produtoId,
          nome: it.nomeLivre.trim() || 'Item',
          qtd: Math.max(1, it.qtd),
          precoUnit: num(it.precoUnit),
          observacao: it.observacao.trim()
        };
      }
      const p1 = produtos.find(p => p.id === it.sabor1Id);
      const p2 = it.meio && it.sabor2Id && it.sabor2Id !== it.sabor1Id ? produtos.find(p => p.id === it.sabor2Id) : undefined;
      let produtoId = p1 ? p1.id : it.produtoId;
      const partes: string[] = [];
      if (p1 && p2) {
        partes.push(`1/2 ${p1.nome}${it.obs1.trim() ? ` (Obs: ${it.obs1.trim()})` : ''}`);
        partes.push(`1/2 ${p2.nome}${it.obs2.trim() ? ` (Obs: ${it.obs2.trim()})` : ''}`);
        produtoId = (p1.preco >= p2.preco ? p1 : p2).id;
      } else if (p1) {
        partes.push(p1.nome);
      }
      if (it.borda === '-1') partes.push('SEM BORDA');
      else if (it.borda === '-2') partes.push('BORDA FALSA');
      else {
        const b = bordas.find(x => String(x.id) === it.borda);
        if (b) partes.push(b.nome);
      }
      it.extras
        .split('+')
        .map(e => e.trim())
        .filter(Boolean)
        .forEach(e => partes.push(e));
      return {
        produtoId,
        nome: partes.join(' + '),
        qtd: Math.max(1, it.qtd),
        precoUnit: num(it.precoUnit),
        observacao: p2 ? '' : it.obs1.trim()
      };
    });

    onSalvar({
      clienteNome: clienteNome.trim() || 'Consumidor Balcão',
      clienteTelefone: clienteTelefone.trim(),
      modalidade,
      pagamento,
      endereco: endereco.trim(),
      bairro: bairro.trim(),
      ...(podeMudarLoja ? { loja } : {}),
      motoboy: modalidade === 'entrega' ? motoboy : '',
      observacao: observacao.trim(),
      taxaEntrega: taxaNum,
      desconto: descNum,
      valorPago: pagoNum,
      itens: itensFinais
    });
  };

  const inputCls = 'w-full border border-zinc-300 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-[#8B0029]';
  const rotuloCls = 'font-bold text-zinc-600 block mb-0.5 text-[11px]';

  return (
    <div className="space-y-3 text-xs max-h-[68vh] overflow-y-auto pr-1">
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className={rotuloCls}>Nome do Cliente</span>
          <input value={clienteNome} onChange={e => setClienteNome(e.target.value)} className={`${inputCls} font-bold`} />
        </label>
        <label className="block">
          <span className={rotuloCls}>Telefone / WhatsApp</span>
          <input value={clienteTelefone} onChange={e => setClienteTelefone(e.target.value)} className={inputCls} />
        </label>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {([
          { id: 'balcao', label: 'Balcão' },
          { id: 'entrega', label: 'Delivery' },
          { id: 'retirada', label: 'Retirada' }
        ] as const).map(m => (
          <button
            key={m.id}
            type="button"
            onClick={() => setModalidade(m.id)}
            className={`py-1.5 rounded-lg text-xs font-bold border transition ${
              modalidade === m.id
                ? 'bg-[#8B0029] text-white border-[#D00032]'
                : 'bg-zinc-50 text-zinc-700 border-zinc-300 hover:border-[#8B0029]'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <label className="block">
        <span className={rotuloCls}>Endereço completo</span>
        <input value={endereco} onChange={e => setEndereco(e.target.value)} className={inputCls} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className={rotuloCls}>Bairro</span>
          <input value={bairro} onChange={e => setBairro(e.target.value)} className={inputCls} />
        </label>
        <label className="block">
          <span className={rotuloCls}>Pagamento</span>
          <select value={pagamento} onChange={e => setPagamento(e.target.value)} className={inputCls}>
            {formas.map(f => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {modalidade === 'entrega' && (
          <label className="block">
            <span className={rotuloCls}>Motoboy</span>
            <select value={motoboy} onChange={e => setMotoboy(e.target.value)} className={inputCls}>
              <option value="">Sem motoboy</option>
              {motoboys.map(m => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
        )}
        {podeMudarLoja && (
          <label className="block">
            <span className={rotuloCls}>Loja (somente Admin)</span>
            <select value={loja} onChange={e => setLoja(e.target.value as 'Loja 1' | 'Loja 2')} className={inputCls}>
              <option value="Loja 1">Loja 1</option>
              <option value="Loja 2">Loja 2</option>
            </select>
          </label>
        )}
      </div>

      <div className="space-y-2">
        <span className={`${rotuloCls} text-xs`}>Itens da Comanda</span>
        {itens.map((it, idx) => {
          const lista = saboresDe(it.tamanho);
          return (
            <div key={it.chave} className="p-2.5 rounded-xl border border-zinc-200 bg-zinc-50 space-y-1.5">
              <div className="flex gap-1.5 items-center">
                <input
                  type="number"
                  min="1"
                  value={it.qtd}
                  onChange={e => alterarItem(idx, { qtd: Math.max(1, Number(e.target.value || 1)) })}
                  className="w-14 border border-zinc-300 rounded-lg px-2 py-1 text-center font-black"
                />
                {it.tipo === 'livre' ? (
                  <input
                    value={it.nomeLivre}
                    onChange={e => alterarItem(idx, { nomeLivre: e.target.value })}
                    placeholder="Nome do item"
                    className={`${inputCls} flex-1 font-bold`}
                  />
                ) : (
                  <>
                    <select
                      value={it.tamanho}
                      onChange={e => trocarTamanho(idx, e.target.value as 'Grande' | 'Broto')}
                      className={`${inputCls} w-24 font-bold`}
                    >
                      <option value="Grande">Grande</option>
                      <option value="Broto">Broto</option>
                    </select>
                    <select
                      value={it.meio ? 'meio' : 'inteira'}
                      onChange={e => alternarMeio(idx, e.target.value === 'meio')}
                      className={`${inputCls} flex-1 font-bold`}
                    >
                      <option value="inteira">Pizza Inteira (1 sabor)</option>
                      <option value="meio">Meio a Meio (2 sabores)</option>
                    </select>
                  </>
                )}
                <button
                  type="button"
                  disabled={itens.length === 1}
                  onClick={() => setItens(prev => prev.filter((_, k) => k !== idx))}
                  title="Remover item"
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-30"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {it.tipo === 'pizza' ? (
                <>
                  <div className={`grid gap-1.5 ${it.meio ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    <select
                      value={it.sabor1Id}
                      onChange={e => alterarPizza(idx, { sabor1Id: Number(e.target.value) })}
                      className={`${inputCls} font-semibold`}
                    >
                      {lista.map(p => (
                        <option key={p.id} value={p.id}>
                          {it.meio ? '1/2 ' : ''}
                          {p.nome} (R$ {p.preco.toFixed(2)})
                        </option>
                      ))}
                    </select>
                    {it.meio && (
                      <select
                        value={it.sabor2Id}
                        onChange={e => alterarPizza(idx, { sabor2Id: Number(e.target.value) })}
                        className={`${inputCls} font-semibold`}
                      >
                        {lista.map(p => (
                          <option key={p.id} value={p.id}>
                            1/2 {p.nome} (R$ {p.preco.toFixed(2)})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className={`grid gap-1.5 ${it.meio ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    <input
                      value={it.obs1}
                      onChange={e => alterarItem(idx, { obs1: e.target.value })}
                      placeholder={it.meio ? 'Obs. do 1º sabor (ex: sem cebola)' : 'Obs. da pizza (ex: bem assada)'}
                      className={inputCls}
                    />
                    {it.meio && (
                      <input
                        value={it.obs2}
                        onChange={e => alterarItem(idx, { obs2: e.target.value })}
                        placeholder="Obs. do 2º sabor"
                        className={inputCls}
                      />
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={it.borda}
                      onChange={e => alterarPizza(idx, { borda: e.target.value })}
                      className={inputCls}
                    >
                      <option value="0">Sem borda informada</option>
                      <option value="-1">SEM BORDA</option>
                      <option value="-2">BORDA FALSA</option>
                      {bordas.map(b => (
                        <option key={b.id} value={String(b.id)}>
                          {b.nome} (+R$ {b.preco.toFixed(2)})
                        </option>
                      ))}
                    </select>
                    <input
                      value={it.extras}
                      onChange={e => alterarItem(idx, { extras: e.target.value })}
                      placeholder="Adicionais (ex: Bacon + Cheddar)"
                      className={inputCls}
                    />
                  </div>
                </>
              ) : (
                <input
                  value={it.observacao}
                  onChange={e => alterarItem(idx, { observacao: e.target.value })}
                  placeholder="Observação do item"
                  className={inputCls}
                />
              )}

              <div className="flex items-center justify-end gap-2">
                <span className="text-[11px] font-bold text-zinc-500">Valor unitário R$</span>
                <input
                  value={it.precoUnit}
                  onChange={e => alterarItem(idx, { precoUnit: e.target.value })}
                  className="w-24 border border-zinc-300 rounded-lg px-2 py-1 text-right font-black"
                />
              </div>
            </div>
          );
        })}

        <div className="flex gap-1.5">
          <select
            value={novoProdutoId}
            onChange={e => setNovoProdutoId(Number(e.target.value))}
            className={`${inputCls} flex-1`}
          >
            <option value={0}>+ Adicionar outro item à comanda...</option>
            {ordenarProdutosAlfabeticamente(produtos).map(p => (
              <option key={p.id} value={p.id}>
                {p.nome} (R$ {p.preco.toFixed(2)})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!novoProdutoId}
            onClick={adicionarProduto}
            className="px-3 rounded-lg bg-zinc-900 text-white font-bold disabled:opacity-40 inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>
      </div>

      <label className="block">
        <span className={rotuloCls}>Observação geral do pedido</span>
        <input value={observacao} onChange={e => setObservacao(e.target.value)} className={inputCls} />
      </label>

      <div className="grid grid-cols-3 gap-2">
        <label className="block">
          <span className={rotuloCls}>Taxa Entrega (R$)</span>
          <input value={taxaEntrega} onChange={e => setTaxaEntrega(e.target.value)} placeholder="0,00" className={inputCls} />
        </label>
        <label className="block">
          <span className={rotuloCls}>Desconto (R$)</span>
          <input value={desconto} onChange={e => setDesconto(e.target.value)} placeholder="0,00" className={inputCls} />
        </label>
        <label className="block">
          <span className={rotuloCls}>Valor Pago (R$)</span>
          <input value={valorPago} onChange={e => setValorPago(e.target.value)} placeholder="Troco p/" className={inputCls} />
        </label>
      </div>

      <div className="flex justify-between items-center text-sm font-black px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-[#8B0029]">
        <span>TOTAL DA COMANDA</span>
        <span>
          R$ {total.toFixed(2)}
          {pagoNum > total ? ` • Troco R$ ${(pagoNum - total).toFixed(2)}` : ''}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={onCancelar}
          className="py-2.5 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold"
        >
          Voltar
        </button>
        <button
          type="button"
          disabled={salvando || itens.length === 0}
          onClick={salvar}
          className="py-2.5 px-3 rounded-xl bg-[#8B0029] hover:bg-[#A50034] disabled:opacity-50 text-white text-xs font-black"
        >
          💾 Salvar & Reimprimir
        </button>
      </div>
    </div>
  );
}
