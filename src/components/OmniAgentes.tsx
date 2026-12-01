'use client';

import { AlertTriangle, Bot, CheckCircle2, RefreshCw, ShieldAlert } from 'lucide-react';
import type { AlertaAgentePizza } from '@/lib/agentesPizza';
import type { LojaId } from '@/lib/bairrosLimeira';

export function OmniAgentes({
  lojaAtiva,
  alertas = [],
  onAtualizar
}: {
  lojaAtiva: LojaId;
  alertas?: AlertaAgentePizza[];
  onAtualizar: () => void;
}) {
  const criticos = alertas.filter(a => a.nivel === 'critico').length;
  const atencao = alertas.filter(a => a.nivel === 'atencao').length;
  const ok = alertas.filter(a => a.nivel === 'ok').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-zinc-900 flex items-center gap-2">
            <Bot className="w-5 h-5 text-[#8B0029]" /> Agentes Administrativos IA — {lojaAtiva}
          </h2>
          <p className="text-xs text-zinc-500">
            Monitoramento automático em tempo real (visível somente para Admin). Use o seletor Loja 1 | Loja 2 no topo para alternar.
          </p>
        </div>
        <button
          type="button"
          onClick={onAtualizar}
          className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Atualizar Agora
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-zinc-500">Operação Normal</div>
            <div className="text-2xl font-black text-emerald-600">{ok}</div>
          </div>
          <CheckCircle2 className="w-8 h-8 text-emerald-500" />
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-zinc-500">Pontos de Atenção</div>
            <div className="text-2xl font-black text-amber-600">{atencao}</div>
          </div>
          <AlertTriangle className="w-8 h-8 text-amber-500" />
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-zinc-500">Alertas Críticos</div>
            <div className="text-2xl font-black text-rose-600">{criticos}</div>
          </div>
          <ShieldAlert className="w-8 h-8 text-rose-500" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {alertas.map(a => {
          const borderColor =
            a.nivel === 'critico'
              ? 'border-l-rose-600 bg-rose-50/40'
              : a.nivel === 'atencao'
                ? 'border-l-amber-500 bg-amber-50/40'
                : 'border-l-emerald-500 bg-white';
          const badgeClass =
            a.nivel === 'critico'
              ? 'bg-rose-100 text-rose-700'
              : a.nivel === 'atencao'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-100 text-emerald-700';
          const badgeText = a.nivel === 'critico' ? 'CRÍTICO' : a.nivel === 'atencao' ? 'ATENÇÃO' : 'OK';

          return (
            <div
              key={a.agenteId}
              className={`rounded-2xl border border-zinc-200 border-l-4 ${borderColor} p-4 shadow-xs flex flex-col justify-between gap-2`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-zinc-900">{a.agenteNome}</span>
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${badgeClass}`}>
                    {badgeText}
                  </span>
                </div>
                <div className="text-sm font-extrabold text-zinc-900 leading-snug">{a.titulo}</div>
                <p className="text-xs text-zinc-600 leading-relaxed">{a.detalhe}</p>
              </div>
              {a.metrica && (
                <div className="pt-2 border-t border-zinc-200/70 text-[11px] font-bold text-[#8B0029]">
                  Indicador: {a.metrica}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
