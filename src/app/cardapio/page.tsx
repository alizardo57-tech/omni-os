'use client';

import { useEffect, useState } from 'react';
import { Bike, CheckCircle2, Minus, Plus, ShoppingBag, Store, UtensilsCrossed, X } from 'lucide-react';
import type { Produto } from '@/lib/schemas';
import { ordenarProdutosAlfabeticamente } from '@/lib/ordenacao';
import { BAIRROS_LIMEIRA_PADRAO, resolverLojaPorBairro, type LojaId } from '@/lib/bairrosLimeira';

export default function CardapioDigitalPage() {
  const [nomeEmpresa, setNomeEmpresa] = useState('Bella Pizza');
  const [bairrosLoja, setBairrosLoja] = useState<Record<string, LojaId>>(BAIRROS_LIMEIRA_PADRAO);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [categoria, setCategoria] = useState('Todas');
  const [busca, setBusca] = useState('');
  const [modalidade, setModalidade] = useState<'entrega' | 'retirada' | 'balcao'>('entrega');
  const [mesaOuNome, setMesaOuNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [bairro, setBairro] = useState('');
  const [endereco, setEndereco] = useState('');
  const [observacaoGeral, setObservacaoGeral] = useState('');
  const [pagamento, setPagamento] = useState('PIX');
  const [trocoPara, setTrocoPara] = useState('');
  const [checkoutAberto, setCheckoutAberto] = useState(false);
  const [erroCheckout, setErroCheckout] = useState<string | null>(null);
  const [carrinho, setCarrinho] = useState<Record<number, number>>({});
  const [observacoes, setObservacoes] = useState<Record<number, string>>({});
  const [pizzasMontadas, setPizzasMontadas] = useState<
    { produtoId: number; nome: string; precoUnit: number; qtd: number; observacao: string }[]
  >([]);
  const [tamanhoPizza, setTamanhoPizza] = useState<'Grande' | 'Broto'>('Grande');
  const [sabor1Id, setSabor1Id] = useState<number>(0);
  const [sabor2Id, setSabor2Id] = useState<number>(0);
  const [bordaId, setBordaId] = useState<number>(0);
  const [obs1, setObs1] = useState('');
  const [obs2, setObs2] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [pedidoOk, setPedidoOk] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/produtos')
      .then(r => r.json())
      .then(d => {
        if (d.ok) setProdutos(ordenarProdutosAlfabeticamente(d.produtos || []));
      });
    fetch('/api/overview')
      .then(r => r.json())
      .then(d => {
        if (d.ok) {
          if (d.empresa?.nome) setNomeEmpresa(d.empresa.nome);
          if (d.bairrosLoja) setBairrosLoja(d.bairrosLoja);
        }
      })
      .catch(() => {});
  }, []);

  const saboresPizza = ordenarProdutosAlfabeticamente(
    produtos.filter(p =>
      tamanhoPizza === 'Broto'
        ? p.categoria === 'Broto'
        : p.categoria === 'Pizzas Salgadas' || p.categoria === 'Pizzas Doces'
    )
  );
  const bordas = ordenarProdutosAlfabeticamente(produtos.filter(p => p.categoria === 'Bordas Recheadas'));

  const adicionarPizzaPersonalizada = () => {
    const p1 = produtos.find(p => p.id === (sabor1Id || saboresPizza[0]?.id)) || saboresPizza[0];
    if (!p1) return;
    const p2 = sabor2Id > 0 ? produtos.find(p => p.id === sabor2Id) : null;
    let nome = p1.nome;
    let preco = p1.preco;
    let obsFinal = obs1.trim();
    if (p2 && p2.id !== p1.id) {
      const m1 = `1/2 ${p1.nome}${obs1.trim() ? ` (Obs: ${obs1.trim()})` : ''}`;
      const m2 = `1/2 ${p2.nome}${obs2.trim() ? ` (Obs: ${obs2.trim()})` : ''}`;
      nome = `${m1} + ${m2}`;
      preco = Math.max(p1.preco, p2.preco);
      obsFinal = '';
    }
    if (bordaId > 0) {
      const b = bordas.find(x => x.id === bordaId);
      if (b) {
        nome = `${nome} + ${b.nome}`;
        preco = Number((preco + b.preco).toFixed(2));
      }
    } else if (bordaId === -1) {
      nome = `${nome} + SEM BORDA`;
    }
    setPizzasMontadas(prev => [...prev, { produtoId: p1.id, nome, precoUnit: preco, qtd: 1, observacao: obsFinal }]);
    setObs1('');
    setObs2('');
    setBordaId(0);
  };

  const isPizzaDoce = (p: Produto) =>
    p.categoria === 'Pizzas Doces' ||
    (p.categoria === 'Broto' &&
      /nutel|morango|chocolate|banana|ouro branco|prest[ií]gio|brigadeiro|romeu|doce|confete|m&m|pa[cç]oca|sensa[cç][aã]o|beijinho|dois amores|ovomaltine|churros/i.test(
        `${p.nome} ${p.descricao || ''}`
      ));

  const categorias = ['Todas', ...Array.from(new Set(produtos.map(p => p.categoria)))];
  const filtrados = ordenarProdutosAlfabeticamente(
    produtos.filter(p => {
      const matchCat =
        categoria === 'Todas' ||
        p.categoria === categoria ||
        (categoria === 'Pizzas Doces' && isPizzaDoce(p));
      return matchCat && p.nome.toLowerCase().includes(busca.toLowerCase());
    })
  );

  const alterarQtd = (id: number, delta: number) => {
    setCarrinho(prev => {
      const atual = prev[id] || 0;
      const prox = Math.max(0, atual + delta);
      if (prox === 0) {
        const copia = { ...prev };
        delete copia[id];
        return copia;
      }
      return { ...prev, [id]: prox };
    });
  };

  const itensSelecionados = Object.entries(carrinho)
    .map(([id, qtd]) => {
      const produto = produtos.find(p => p.id === Number(id));
      return produto ? { produto, qtd } : null;
    })
    .filter((x): x is { produto: Produto; qtd: number } => Boolean(x));

  const taxaEntrega = modalidade === 'entrega' ? 7 : 0;
  const subtotal =
    itensSelecionados.reduce((s, i) => s + i.produto.preco * i.qtd, 0) +
    pizzasMontadas.reduce((s, i) => s + i.precoUnit * i.qtd, 0);
  const total = subtotal + taxaEntrega;
  const totalQtd =
    itensSelecionados.reduce((s, i) => s + i.qtd, 0) + pizzasMontadas.reduce((s, i) => s + i.qtd, 0);

  const enviarParaCaixa = async () => {
    if (itensSelecionados.length === 0 && pizzasMontadas.length === 0) return;
    if (!mesaOuNome.trim()) {
      setErroCheckout('Informe seu nome ou número da mesa.');
      return;
    }
    if (modalidade === 'entrega' && (!telefone.trim() || !bairro.trim() || !endereco.trim())) {
      setErroCheckout('Para entrega, informe seu WhatsApp, selecione o bairro e preencha o endereço completo.');
      return;
    }
    setErroCheckout(null);
    setEnviando(true);
    const { loja: lojaRoteada, bairroDetectado } = resolverLojaPorBairro(bairro, endereco, bairrosLoja, 'Loja 1');
    const valorPagoNum = pagamento === 'Dinheiro' ? Number(trocoPara.replace(',', '.')) || 0 : 0;
    try {
      const res = await fetch('/api/vendas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clienteNome: mesaOuNome.trim(),
          clienteTelefone: telefone.trim(),
          modalidade,
          pagamento,
          endereco: modalidade === 'entrega' ? endereco.trim() : '',
          bairro: modalidade === 'entrega' ? (bairroDetectado || bairro.trim()) : '',
          loja: lojaRoteada,
          observacao: observacaoGeral.trim(),
          taxaEntrega,
          valorPago: valorPagoNum,
          itens: [
            ...pizzasMontadas,
            ...itensSelecionados.map(i => ({
              produtoId: i.produto.id,
              nome: i.produto.nome,
              qtd: i.qtd,
              precoUnit: i.produto.preco,
              observacao: observacoes[i.produto.id] || ''
            }))
          ]
        })
      });
      const data = await res.json();
      if (data.ok) {
        const unidadeConfirmada = data.lojaRoteada || data.venda?.loja || lojaRoteada;
        setPedidoOk(`${data.venda.id} (${unidadeConfirmada})`);
        setCarrinho({});
        setObservacoes({});
        setPizzasMontadas([]);
        setObservacaoGeral('');
        setTrocoPara('');
        setCheckoutAberto(false);
      } else {
        setErroCheckout('Não foi possível enviar o pedido. Tente novamente.');
      }
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] pb-28">
      <header className="bg-[#0B0B0B] text-white px-4 py-4 sticky top-0 z-20 border-b border-[#8B0029]">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/brand/omni-os-icon.png" alt="Omni-OS" className="w-10 h-10 rounded-xl object-cover" />
            <div>
              <h1 className="text-base font-black tracking-tight flex items-center gap-1.5">
                <UtensilsCrossed className="w-4 h-4 text-rose-400" /> {nomeEmpresa} • Loja Online
              </h1>
              <p className="text-[11px] text-zinc-400">Peça online com acompanhamento em tempo real estilo Uber</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setModalidade('entrega')}
              className={`px-3 py-1.5 rounded-xl inline-flex items-center gap-1 transition ${
                modalidade === 'entrega' ? 'bg-[#8B0029] text-white' : 'bg-zinc-900 text-zinc-300 border border-zinc-700'
              }`}
            >
              <Bike className="w-3.5 h-3.5" /> Entrega
            </button>
            <button
              type="button"
              onClick={() => setModalidade('retirada')}
              className={`px-3 py-1.5 rounded-xl inline-flex items-center gap-1 transition ${
                modalidade === 'retirada' ? 'bg-[#8B0029] text-white' : 'bg-zinc-900 text-zinc-300 border border-zinc-700'
              }`}
            >
              <Store className="w-3.5 h-3.5" /> Retirar
            </button>
            <button
              type="button"
              onClick={() => setModalidade('balcao')}
              className={`px-3 py-1.5 rounded-xl transition ${
                modalidade === 'balcao' ? 'bg-[#8B0029] text-white' : 'bg-zinc-900 text-zinc-300 border border-zinc-700'
              }`}
            >
              Mesa
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 space-y-4">
        {pedidoOk && (
          <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm font-bold">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              Pedido <span className="font-black">{pedidoOk}</span> enviado direto para o Caixa!
            </div>
            <div className="flex items-center gap-3">
              <a
                href={`/pedido/${encodeURIComponent(pedidoOk)}`}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition"
              >
                🛵 Acompanhar em Tempo Real
              </a>
              <button onClick={() => setPedidoOk(null)} className="text-xs font-bold underline">Fechar</button>
            </div>
          </div>
        )}

        {saboresPizza.length > 0 && (
          <div className="bg-white border border-[#8B0029]/25 rounded-2xl p-4 shadow-xs space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-black text-[#8B0029]">🍕 Montar Pizza (Inteira ou 1/2 a 1/2) & Borda</span>
              <div className="flex rounded-lg overflow-hidden border border-[#8B0029]/30 font-bold text-[11px]">
                {(['Grande', 'Broto'] as const).map(tam => (
                  <button
                    key={tam}
                    type="button"
                    onClick={() => {
                      setTamanhoPizza(tam);
                      setSabor1Id(0);
                      setSabor2Id(0);
                    }}
                    className={`px-2.5 py-1 transition ${tamanhoPizza === tam ? 'bg-[#8B0029] text-white' : 'bg-white text-zinc-700'}`}
                  >
                    {tam}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select
                value={sabor1Id || saboresPizza[0]?.id || 0}
                onChange={e => setSabor1Id(Number(e.target.value))}
                className="bg-zinc-50 border border-zinc-200 rounded-xl px-2.5 py-2 font-semibold"
              >
                {saboresPizza.map(p => (
                  <option key={p.id} value={p.id}>
                    {sabor2Id > 0 ? `1/2 ${p.nome}` : p.nome} (R$ {p.preco.toFixed(2)})
                  </option>
                ))}
              </select>
              <select
                value={sabor2Id}
                onChange={e => setSabor2Id(Number(e.target.value))}
                className="bg-zinc-50 border border-zinc-200 rounded-xl px-2.5 py-2 font-semibold"
              >
                <option value={0}>Pizza Inteira (1 sabor)</option>
                {saboresPizza.map(p => (
                  <option key={p.id} value={p.id}>
                    1/2 {p.nome} (R$ {p.preco.toFixed(2)})
                  </option>
                ))}
              </select>
              <select
                value={bordaId}
                onChange={e => setBordaId(Number(e.target.value))}
                className="bg-zinc-50 border border-zinc-200 rounded-xl px-2.5 py-2 font-semibold"
              >
                <option value={0}>Borda Grátis</option>
                <option value={-1}>Sem Borda</option>
                {bordas.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.nome} (+R$ {b.preco.toFixed(2)})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={adicionarPizzaPersonalizada}
                className="bg-[#8B0029] hover:bg-[#A50034] text-white font-bold rounded-xl py-2 px-3 transition"
              >
                + Adicionar Pizza
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={obs1}
                onChange={e => setObs1(e.target.value)}
                placeholder={sabor2Id > 0 ? 'Obs. 1/2 Sabor 1 (ex: sem cebola)' : 'Obs. da pizza (ex: sem cebola)'}
                className="bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-1.5 outline-none"
              />
              {sabor2Id > 0 && (
                <input
                  value={obs2}
                  onChange={e => setObs2(e.target.value)}
                  placeholder="Obs. 1/2 Sabor 2 (ex: com cebola)"
                  className="bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-1.5 outline-none"
                />
              )}
            </div>
            {pizzasMontadas.length > 0 && (
              <div className="pt-1 space-y-1">
                {pizzasMontadas.map((pm, idx) => (
                  <div key={idx} className="flex justify-between items-center bg-rose-50 px-2.5 py-1.5 rounded-lg font-bold text-[#8B0029]">
                    <span>{pm.qtd}x {pm.nome} {pm.observacao ? `(Obs: ${pm.observacao})` : ''}</span>
                    <button
                      type="button"
                      onClick={() => setPizzasMontadas(prev => prev.filter((_, k) => k !== idx))}
                      className="text-xs underline ml-2"
                    >
                      Remover
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={busca}
            onChange={e => setBusca(e.target.value)}
            placeholder="Buscar sabor, bebida ou item..."
            className="flex-1 min-w-[200px] bg-white border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-[#8B0029]"
          />
          <div className="flex gap-1.5 overflow-x-auto py-1">
            {categorias.map(cat => (
              <button
                key={cat}
                onClick={() => setCategoria(cat)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                  categoria === cat ? 'bg-[#8B0029] text-white' : 'bg-white border border-zinc-200 text-zinc-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {filtrados.map(p => {
            const qtd = carrinho[p.id] || 0;
            return (
              <div key={p.id} className="bg-white rounded-2xl border border-zinc-200 p-3.5 shadow-xs flex gap-3.5 items-stretch">
                {p.imagem ? (
                  <img
                    src={p.imagem}
                    alt={p.nome}
                    onError={e => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallback) {
                        img.dataset.fallback = '1';
                        img.src =
                          p.categoria === 'Bordas Recheadas'
                            ? '/img/produtos/hd-borda.jpg'
                            : p.categoria === 'Pizzas Doces' || p.categoria === 'Trufas'
                              ? '/img/produtos/hd-doce.jpg'
                              : '/img/produtos/hd-portuguesa.jpg';
                      }
                    }}
                    className="w-24 h-24 rounded-xl object-cover shrink-0 bg-zinc-100 border border-zinc-100"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-400 text-xs shrink-0">
                    Sem foto
                  </div>
                )}

                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8B0029]">{p.categoria}</span>
                    <h3 className="font-extrabold text-zinc-900 text-sm leading-snug">{p.nome}</h3>
                    {p.descricao && (
                      <p className="text-xs text-zinc-500 mt-1 line-clamp-2 leading-relaxed">{p.descricao}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-2.5">
                    <p className="text-base font-black text-zinc-900">R$ {p.preco.toFixed(2)}</p>
                    <div className="flex items-center gap-1.5">
                      {qtd > 0 && (
                        <>
                          <button onClick={() => alterarQtd(p.id, -1)} className="w-8 h-8 rounded-xl bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center font-bold">
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-5 text-center font-black text-sm">{qtd}</span>
                        </>
                      )}
                      <button onClick={() => alterarQtd(p.id, 1)} className="w-8 h-8 rounded-xl bg-[#8B0029] hover:bg-[#A50034] text-white flex items-center justify-center font-bold">
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {qtd > 0 && (
                    <input
                      value={observacoes[p.id] || ''}
                      onChange={e => setObservacoes(prev => ({ ...prev, [p.id]: e.target.value }))}
                      placeholder="Obs. da pizza (ex: sem cebola, bem assada)"
                      className="mt-2 w-full bg-zinc-50 border border-zinc-200 focus:border-[#8B0029] rounded-lg px-2.5 py-1.5 text-xs outline-none"
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {(itensSelecionados.length > 0 || pizzasMontadas.length > 0) && (
        <div className="fixed bottom-0 inset-x-0 bg-[#0B0B0B] text-white border-t border-zinc-800 px-4 py-3 z-30">
          <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#8B0029] flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-zinc-400">
                  {totalQtd} itens • {modalidade === 'entrega' ? 'Delivery (+R$ 7,00)' : modalidade === 'retirada' ? 'Retirada' : 'Mesa'}
                </div>
                <div className="text-lg font-black">R$ {total.toFixed(2)}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCheckoutAberto(true)}
              className="px-5 py-2.5 rounded-xl bg-[#8B0029] hover:bg-[#A50034] font-black text-sm transition"
            >
              Finalizar Pedido →
            </button>
          </div>
        </div>
      )}

      {checkoutAberto && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl p-5 space-y-3 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h2 className="text-base font-black text-zinc-900">Finalizar Pedido • {nomeEmpresa}</h2>
              <button type="button" onClick={() => setCheckoutAberto(false)} className="p-1.5 rounded-lg bg-zinc-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            {erroCheckout && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-xl font-bold">
                {erroCheckout}
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 font-bold">
              {([
                { id: 'entrega', label: '🛵 Entrega' },
                { id: 'retirada', label: '🏪 Retirada' },
                { id: 'balcao', label: '🍽️ Mesa' }
              ] as const).map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModalidade(m.id)}
                  className={`py-2 rounded-xl border transition ${
                    modalidade === m.id ? 'bg-[#8B0029] text-white border-[#8B0029]' : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={mesaOuNome}
                onChange={e => setMesaOuNome(e.target.value)}
                placeholder={modalidade === 'balcao' ? 'Mesa ou Nome *' : 'Seu nome completo *'}
                className="border border-zinc-300 rounded-xl px-3 py-2.5"
              />
              <input
                value={telefone}
                onChange={e => setTelefone(e.target.value)}
                placeholder={modalidade === 'entrega' ? 'WhatsApp *' : 'WhatsApp (opcional)'}
                className="border border-zinc-300 rounded-xl px-3 py-2.5"
              />
            </div>

            {modalidade === 'entrega' && (
              <div className="space-y-2">
                <select
                  value={bairro}
                  onChange={e => setBairro(e.target.value)}
                  className="w-full border border-zinc-300 rounded-xl px-3 py-2.5"
                >
                  <option value="">Selecione seu bairro para entrega *</option>
                  {Object.keys(bairrosLoja).sort().map(b => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
                {bairro && bairrosLoja[bairro] && (
                  <div className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                    Entrega direcionada automaticamente para: {bairrosLoja[bairro]}
                  </div>
                )}
                <input
                  value={endereco}
                  onChange={e => setEndereco(e.target.value)}
                  placeholder="Endereço completo (Rua, número, complemento) *"
                  className="w-full border border-zinc-300 rounded-xl px-3 py-2.5"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={pagamento}
                onChange={e => setPagamento(e.target.value)}
                className="border border-zinc-300 rounded-xl px-3 py-2.5 font-bold"
              >
                <option value="PIX">PIX</option>
                <option value="Cartão">Cartão (Crédito/Débito)</option>
                <option value="Dinheiro">Dinheiro</option>
                <option value="Pago iFood">Pago iFood</option>
                <option value="Pagar no Caixa">Pagar no Caixa</option>
              </select>
              {pagamento === 'Dinheiro' && (
                <input
                  value={trocoPara}
                  onChange={e => setTrocoPara(e.target.value)}
                  placeholder="Troco para quanto? (ex: 100)"
                  className="border border-zinc-300 rounded-xl px-3 py-2.5"
                />
              )}
            </div>

            <input
              value={observacaoGeral}
              onChange={e => setObservacaoGeral(e.target.value)}
              placeholder="Observação geral do pedido (opcional)"
              className="w-full border border-zinc-300 rounded-xl px-3 py-2.5"
            />

            <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-3 space-y-1">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal ({totalQtd} itens)</span>
                <span>R$ {subtotal.toFixed(2)}</span>
              </div>
              {taxaEntrega > 0 && (
                <div className="flex justify-between text-zinc-600">
                  <span>Taxa de entrega</span>
                  <span>R$ {taxaEntrega.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-black text-zinc-900 pt-1 border-t border-zinc-200">
                <span>Total</span>
                <span className="text-[#8B0029]">R$ {total.toFixed(2)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={enviando}
              onClick={enviarParaCaixa}
              className="w-full py-3 rounded-xl bg-[#8B0029] hover:bg-[#A50034] text-white font-black text-sm transition"
            >
              {enviando ? 'Enviando pedido...' : `Confirmar Pedido • R$ ${total.toFixed(2)}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
