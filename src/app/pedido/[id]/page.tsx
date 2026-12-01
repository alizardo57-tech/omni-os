'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Bike, CheckCircle2, Clock, Flame, PackageCheck, RefreshCw, UtensilsCrossed } from 'lucide-react';

interface PedidoPublico {
  id: string;
  empresaNome: string;
  clienteNome: string;
  status: string;
  modalidade: 'balcao' | 'entrega' | 'retirada';
  motoboy: string | null;
  bairro: string | null;
  pagamento: string;
  criadoEm: string;
  tempoPreparoMin: number;
  total: number;
  itens: { nome: string; qtd: number; observacao: string }[];
}

function indiceEtapa(status: string, modalidade: string): number {
  if (status === 'entregue') return 4;
  if (status === 'saiu_entrega') return 3;
  if (status === 'pronto') return modalidade === 'entrega' ? 2 : 3;
  if (status === 'forno') return 1;
  return 0;
}

export default function AcompanharPedidoPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id || '';
  const [pedido, setPedido] = useState<PedidoPublico | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [agora, setAgora] = useState(Date.now());

  const buscar = useCallback(async () => {
    if (!id) return;
    try {
      const res = await fetch(`/api/pedido/${encodeURIComponent(id)}`, { cache: 'no-store' });
      const d = await res.json();
      if (d.ok) {
        setPedido(d.pedido);
        setErro(null);
      } else {
        setErro(d.erro || 'Pedido não encontrado.');
      }
    } catch {
      setErro('Sem conexão no momento. Tentando novamente...');
    } finally {
      setCarregando(false);
    }
  }, [id]);

  useEffect(() => {
    buscar();
    const tFetch = setInterval(buscar, 4000);
    const tRelogio = setInterval(() => setAgora(Date.now()), 10000);
    return () => {
      clearInterval(tFetch);
      clearInterval(tRelogio);
    };
  }, [buscar]);

  if (carregando) {
    return (
      <div className="min-h-screen bg-[#0B0B0B] text-white flex items-center justify-center p-6 text-sm font-bold">
        Carregando acompanhamento ao vivo...
      </div>
    );
  }

  if (erro || !pedido) {
    return (
      <div className="min-h-screen bg-[#0B0B0B] text-white flex flex-col items-center justify-center p-6 text-center space-y-3">
        <UtensilsCrossed className="w-10 h-10 text-rose-400" />
        <div className="text-lg font-black">{erro || 'Pedido não encontrado'}</div>
        <a href="/cardapio" className="px-4 py-2 rounded-xl bg-[#8B0029] text-white text-xs font-bold">
          Voltar ao Cardápio
        </a>
      </div>
    );
  }

  const etapaAtual = indiceEtapa(pedido.status, pedido.modalidade);
  const minDecorridos = Math.max(0, Math.floor((agora - new Date(pedido.criadoEm).getTime()) / 60000));
  const minRestantes = Math.max(0, pedido.tempoPreparoMin - minDecorridos);

  const etapas =
    pedido.modalidade === 'entrega'
      ? [
          { titulo: 'Pedido Recebido', desc: 'Confirmado no caixa da pizzaria', icon: Clock },
          { titulo: 'No Forno', desc: 'Sua pizza está sendo preparada', icon: Flame },
          { titulo: 'Pronto na Expedição', desc: 'Embalado e aguardando saída', icon: PackageCheck },
          {
            titulo: 'Saiu para Entrega',
            desc: pedido.motoboy ? `Entregador: ${pedido.motoboy}` : 'Motoboy a caminho do seu endereço',
            icon: Bike
          },
          { titulo: 'Entregue!', desc: 'Bom apetite!', icon: CheckCircle2 }
        ]
      : [
          { titulo: 'Pedido Recebido', desc: 'Confirmado no caixa da pizzaria', icon: Clock },
          { titulo: 'No Forno', desc: 'Sua pizza está sendo preparada', icon: Flame },
          { titulo: 'Pronto!', desc: 'Pode retirar no balcão', icon: PackageCheck },
          { titulo: 'Pronto para Retirada', desc: 'Aguardando você no balcão', icon: PackageCheck },
          { titulo: 'Entregue!', desc: 'Bom apetite!', icon: CheckCircle2 }
        ];

  const etapaInfo = etapas[Math.min(etapaAtual, etapas.length - 1)];
  const progressoPct = Math.round(((etapaAtual + 1) / etapas.length) * 100);

  return (
    <div className="min-h-screen bg-[#0B0F17] text-zinc-100 p-4 sm:p-6">
      <div className="max-w-xl mx-auto space-y-4">
        <div className="bg-[#131924] border border-zinc-800 rounded-2xl p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-rose-400 uppercase tracking-wider">{pedido.empresaNome}</div>
            <h1 className="text-xl font-black text-white mt-0.5">
              Olá, {pedido.clienteNome}! • Pedido #{pedido.id}
            </h1>
            <div className="text-xs text-zinc-400 mt-1 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-emerald-400 font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Ao vivo
              </span>
              <span>•</span>
              <span>{pedido.modalidade === 'entrega' ? 'Delivery' : pedido.modalidade === 'retirada' ? 'Retirada' : 'Balcão'}</span>
              {pedido.bairro && <span>• {pedido.bairro}</span>}
            </div>
          </div>
          <button
            type="button"
            onClick={buscar}
            className="p-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition"
            title="Atualizar agora"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-[#131924] border border-zinc-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs text-zinc-400 font-semibold">Status atual</div>
              <div className="text-2xl font-black text-white">{etapaInfo.titulo}</div>
              <div className="text-sm text-emerald-400 font-bold mt-0.5">{etapaInfo.desc}</div>
            </div>
            {etapaAtual < 4 && (
              <div className="text-right bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2">
                <div className="text-[11px] text-zinc-400">Previsão</div>
                <div className="text-lg font-black text-white">
                  {minRestantes > 0 ? `~${minRestantes} min` : 'Quase lá!'}
                </div>
              </div>
            )}
          </div>

          <div className="w-full h-2.5 bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#8B0029] via-rose-500 to-emerald-400 transition-all duration-500"
              style={{ width: `${progressoPct}%` }}
            />
          </div>

          <div className="space-y-2.5 pt-1">
            {etapas.map((et, idx) => {
              const Icon = et.icon;
              const concluida = idx < etapaAtual;
              const atual = idx === etapaAtual;
              return (
                <div
                  key={et.titulo}
                  className={`flex items-center gap-3 p-3 rounded-xl border transition ${
                    atual
                      ? 'bg-rose-500/15 border-rose-500/50 text-white'
                      : concluida
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                        : 'bg-zinc-900/60 border-zinc-800 text-zinc-500'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                      atual
                        ? 'bg-[#8B0029] text-white'
                        : concluida
                          ? 'bg-emerald-600 text-white'
                          : 'bg-zinc-800 text-zinc-500'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black leading-tight">{et.titulo}</div>
                    <div className="text-xs opacity-80">{et.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-[#131924] border border-zinc-800 rounded-2xl p-5 space-y-3">
          <div className="text-xs font-black text-zinc-400 uppercase">Resumo do Pedido</div>
          <div className="space-y-1.5 text-sm">
            {pedido.itens.map((item, i) => (
              <div key={i} className="flex justify-between gap-2 text-zinc-200">
                <span>
                  <strong className="text-white">{item.qtd}x</strong> {item.nome}
                  {item.observacao ? <span className="text-xs text-amber-300"> ({item.observacao})</span> : ''}
                </span>
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-zinc-800 flex items-center justify-between text-sm">
            <span className="text-zinc-400">Pagamento: <strong className="text-zinc-200">{pedido.pagamento}</strong></span>
            <span className="text-lg font-black text-rose-400">Total: R$ {pedido.total.toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
