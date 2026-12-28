'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bell, ChevronDown, LogOut, Maximize2, Menu, Minimize2, Moon, Search, Sun, User, UserPlus } from 'lucide-react';
import { OmniBottomNav, OmniSidebar, type AbaOmni } from '@/components/OmniSidebar';
import { OmniDashboard } from '@/components/OmniDashboard';
import { OmniVendasPdv } from '@/components/OmniVendasPdv';
import { OmniClientes, OmniEstoque } from '@/components/OmniEstoqueClientes';
import { OmniPorcionamento } from '@/components/OmniPorcionamento';
import { OmniFinanceiro } from '@/components/OmniFinanceiro';
import { OmniRelatorios } from '@/components/OmniRelatorios';
import { OmniAgentes } from '@/components/OmniAgentes';
import { OmniLojaOnline } from '@/components/OmniLojaOnline';
import { OmniConfiguracoes } from '@/components/OmniConfiguracoes';
import { OmniSuporte } from '@/components/OmniSuporte';
import { OmniCriarUsuarioModal, OmniLoginScreen } from '@/components/OmniAuthModal';
import type { AlertaAgentePizza } from '@/lib/agentesPizza';
import type { LojaId } from '@/lib/bairrosLimeira';
import type { CaixaAbertura, ResumoDiaAnterior } from '@/lib/store';
import type { Cliente, ComandaFantasma, MovimentacaoFinanceira, Produto, UsuarioPublico, Venda } from '@/lib/schemas';

interface OverviewPayload {
  empresa: {
    nome: string;
    operador: string;
    cargo: string;
    tempoPreparoMin: number;
    whatsappDono?: string;
    camilaWebhookUrl?: string;
  };
  produtos: Produto[];
  clientes: Cliente[];
  vendas: Venda[];
  historicoVendas?: Venda[];
  comandasFantasmas?: ComandaFantasma[];
  resumoDiaAnterior?: ResumoDiaAnterior | null;
  historicoDiario?: ResumoDiaAnterior[];
  motoboys?: string[];
  caixaAbertura?: CaixaAbertura | null;
  movimentacoesFinanceiras?: MovimentacaoFinanceira[];
  bairrosLoja?: Record<string, LojaId>;
  alertasAgentes?: AlertaAgentePizza[];
  kpis: { vendasMes: number; produtosEstoque: number; receitaTotal: number; clientesAtivos: number };
}

export default function OmniOsHomePage() {
  const [aba, setAba] = useState<AbaOmni>('inicio');
  const [modalidadePdv, setModalidadePdv] = useState<'balcao' | 'entrega' | 'retirada'>('balcao');
  const [buscaGlobal, setBuscaGlobal] = useState('');
  const [dados, setDados] = useState<OverviewPayload | null>(null);
  const [telaCheia, setTelaCheia] = useState(false);
  const [usuario, setUsuario] = useState<UsuarioPublico | null>(null);
  const [verificandoAuth, setVerificandoAuth] = useState(true);
  const [menuUsuarioAberto, setMenuUsuarioAberto] = useState(false);
  const [menuDesktopAberto, setMenuDesktopAberto] = useState(true);
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);
  const [modoNoturno, setModoNoturno] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem('omni_tema') === 'dark') {
        setModoNoturno(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function alternarModoNoturno() {
    setModoNoturno(prev => {
      const next = !prev;
      try {
        localStorage.setItem('omni_tema', next ? 'dark' : 'light');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  function selecionarAba(novaAba: AbaOmni) {
    setAba(novaAba);
    if (novaAba === 'vendas') {
      setMenuDesktopAberto(false);
    }
  }
  const [modalNovoUsuario, setModalNovoUsuario] = useState(false);
  const [lojaAtiva, setLojaAtiva] = useState<LojaId>('Loja 1');

  const verificarSessao = useCallback(async () => {
    try {
      const res = await fetch('/api/auth');
      const json = await res.json();
      if (json.ok) {
        const u = json.usuario || null;
        setUsuario(u);
        if (u?.lojaPadrao) setLojaAtiva(u.lojaPadrao);
      }
    } finally {
      setVerificandoAuth(false);
    }
  }, []);

  const sair = async () => {
    await fetch('/api/auth', { method: 'DELETE' });
    setMenuUsuarioAberto(false);
    setAba('inicio');
    setUsuario(null);
  };

  const alternarTelaCheia = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setTelaCheia(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setTelaCheia(false)).catch(() => {});
    }
  };

  const carregar = useCallback(async () => {
    const res = await fetch(`/api/overview?loja=${encodeURIComponent(lojaAtiva)}`);
    const json = await res.json();
    if (json.ok) setDados(json);
  }, [lojaAtiva]);

  useEffect(() => {
    verificarSessao();
  }, [verificarSessao]);

  useEffect(() => {
    if (!usuario) return;
    carregar();
    const timer = setInterval(carregar, 6000);
    return () => clearInterval(timer);
  }, [carregar, usuario]);

  if (verificandoAuth) {
    return (
      <div className="min-h-screen bg-[#0B0B0B] text-white flex items-center justify-center text-sm font-bold">
        Carregando Omni-OS...
      </div>
    );
  }

  if (!usuario) {
    return (
      <OmniLoginScreen
        onAutenticado={u => {
          setUsuario(u);
          if (u?.lojaPadrao) setLojaAtiva(u.lojaPadrao);
        }}
      />
    );
  }

  const produtosFiltrados = (dados?.produtos || []).filter(p =>
    p.nome.toLowerCase().includes(buscaGlobal.toLowerCase())
  );

  return (
    <div className={`min-h-screen md:h-screen md:overflow-hidden flex bg-[#F4F5F7] ${modoNoturno ? 'omni-dark' : ''}`}>
      <OmniSidebar
        abaAtiva={aba}
        perfil={usuario.perfil}
        abertaDesktop={menuDesktopAberto}
        abertaMobile={menuMobileAberto}
        onFecharMobile={() => setMenuMobileAberto(false)}
        onSelecionar={selecionarAba}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen md:h-screen md:overflow-hidden">
        <header className="no-print h-14 sm:h-16 bg-white border-b border-zinc-200 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
          <div className="flex items-center gap-2 sm:gap-4 flex-1 min-w-0 max-w-xl">
            <button
              type="button"
              onClick={() => setMenuMobileAberto(true)}
              aria-label="Abrir menu"
              className="md:hidden p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-700 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setMenuDesktopAberto(v => !v)}
              aria-label={menuDesktopAberto ? 'Recolher menu' : 'Abrir menu'}
              title={menuDesktopAberto ? 'Recolher menu' : 'Abrir menu'}
              className="hidden md:block p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-700 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={buscaGlobal}
                onChange={e => setBuscaGlobal(e.target.value)}
                placeholder="Pesquisar no sistema..."
                className="w-full bg-zinc-100 border border-transparent focus:border-[#8B0029] focus:bg-white rounded-xl pl-10 pr-4 py-2 text-xs text-zinc-800 outline-none transition"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            {usuario.perfil === 'admin' ? (
              <div className="flex items-center bg-zinc-100 rounded-xl p-1 border border-zinc-200 text-xs font-bold">
                {(['Loja 1', 'Loja 2'] as const).map(l => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLojaAtiva(l)}
                    className={`px-2.5 py-1 rounded-lg transition ${
                      lojaAtiva === l ? 'bg-[#8B0029] text-white shadow-xs' : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            ) : (
              <span className="px-2.5 py-1 rounded-lg bg-[#8B0029]/10 text-[#8B0029] text-xs font-black border border-[#8B0029]/20">
                {lojaAtiva}
              </span>
            )}

            <button
              type="button"
              onClick={alternarModoNoturno}
              title={modoNoturno ? 'Modo Claro' : 'Modo Noturno'}
              aria-label={modoNoturno ? 'Modo Claro' : 'Modo Noturno'}
              className="p-2 rounded-xl hover:bg-zinc-100 text-zinc-700"
            >
              {modoNoturno ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
            </button>

            <button
              onClick={alternarTelaCheia}
              title="Tela Cheia"
              className="p-2 rounded-xl hover:bg-zinc-100 text-zinc-700"
            >
              {telaCheia ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
            </button>

            <button className="relative p-2 rounded-xl hover:bg-zinc-100 text-zinc-700">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#8B0029] text-white text-[10px] font-bold flex items-center justify-center">
                {dados?.vendas?.length || 3}
              </span>
            </button>

            <div className="relative pl-4 border-l border-zinc-200">
              <button
                type="button"
                onClick={() => setMenuUsuarioAberto(!menuUsuarioAberto)}
                className="flex items-center gap-2.5 hover:bg-zinc-50 rounded-xl px-2 py-1 transition"
              >
                <div className="w-9 h-9 rounded-full bg-zinc-900 text-white flex items-center justify-center">
                  <User className="w-4 h-4" />
                </div>
                <div className="text-xs leading-tight hidden sm:block text-left">
                  <div className="font-bold text-zinc-900">{usuario.nome}</div>
                  <div className="text-zinc-500">{usuario.cargo} • {usuario.lojaPadrao}</div>
                </div>
                <ChevronDown className="w-4 h-4 text-zinc-400" />
              </button>
              {menuUsuarioAberto && (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-zinc-200 rounded-2xl shadow-xl p-2 z-40 text-xs space-y-1">
                  <div className="px-3 py-2 border-b border-zinc-100">
                    <div className="font-black text-zinc-900">{usuario.nome}</div>
                    <div className="text-zinc-500">@{usuario.login} • {usuario.perfil === 'admin' ? 'Admin' : 'Funcionário'}</div>
                  </div>
                  {usuario.perfil === 'admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuUsuarioAberto(false);
                        setModalNovoUsuario(true);
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-zinc-100 font-bold text-zinc-800 flex items-center gap-2"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-[#8B0029]" /> Criar Novo Usuário
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={sair}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-rose-50 font-bold text-rose-700 flex items-center gap-2"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sair / Trocar Usuário
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-3 sm:p-5 pb-24 md:pb-5 max-w-[1600px] w-full mx-auto">
          {!dados ? (
            <div className="text-sm text-zinc-500 font-medium">Carregando Omni-OS...</div>
          ) : aba === 'inicio' ? (
            <OmniDashboard kpis={dados.kpis} vendas={dados.vendas} onNavegar={selecionarAba} />
          ) : aba === 'vendas' ? (
            <OmniVendasPdv
              produtos={produtosFiltrados}
              vendas={dados.vendas}
              clientes={dados.clientes}
              tempoPreparoMin={dados.empresa.tempoPreparoMin || 35}
              nomeEmpresa={dados.empresa.nome}
              bairrosLoja={dados.bairrosLoja}
              motoboys={dados.motoboys}
              caixaAbertura={dados.caixaAbertura}
              movimentacoes={dados.movimentacoesFinanceiras || []}
              whatsappDono={dados.empresa.whatsappDono}
              camilaWebhookUrl={dados.empresa.camilaWebhookUrl}
              lojaPadrao={lojaAtiva}
              perfil={usuario.perfil}
              modalidadeInicial={modalidadePdv}
              onAtualizar={carregar}
            />
          ) : aba === 'estoque' ? (
            <OmniEstoque
              produtos={produtosFiltrados}
              onAtualizar={carregar}
              onPedidoEntrega={() => {
                setModalidadePdv('entrega');
                selecionarAba('vendas');
              }}
              onCadastrarCliente={() => setAba('clientes')}
            />
          ) : aba === 'clientes' ? (
            <OmniClientes clientes={dados.clientes} onAtualizar={carregar} />
          ) : aba === 'porcionamento' ? (
            <OmniPorcionamento produtos={dados.produtos} />
          ) : aba === 'financeiro' ? (
            <OmniFinanceiro
              vendas={dados.vendas}
              movimentacoes={dados.movimentacoesFinanceiras || []}
              whatsappDono={dados.empresa.whatsappDono}
              camilaWebhookUrl={dados.empresa.camilaWebhookUrl}
              caixaAbertura={dados.caixaAbertura}
              lojaAtiva={lojaAtiva}
              onAtualizar={carregar}
            />
          ) : aba === 'relatorios' ? (
            <OmniRelatorios
              vendas={dados.vendas}
              historicoVendas={dados.historicoVendas || []}
              produtos={dados.produtos}
              comandasFantasmas={dados.comandasFantasmas || []}
              resumoDiaAnterior={dados.resumoDiaAnterior || null}
              historicoDiario={dados.historicoDiario || []}
              perfil={usuario.perfil}
            />
          ) : aba === 'agentes' && usuario.perfil === 'admin' ? (
            <OmniAgentes
              lojaAtiva={lojaAtiva}
              alertas={dados.alertasAgentes || []}
              onAtualizar={carregar}
            />
          ) : aba === 'lojaonline' ? (
            <OmniLojaOnline nomeEmpresa={dados.empresa.nome} totalProdutos={dados.produtos.length} />
          ) : aba === 'configuracoes' ? (
            <OmniConfiguracoes
              empresa={dados.empresa}
              motoboys={dados.motoboys}
              bairrosLoja={dados.bairrosLoja || {}}
              lojaAtiva={lojaAtiva}
              onAtualizar={carregar}
            />
          ) : (
            <OmniSuporte />
          )}
        </main>
      </div>
      <OmniBottomNav
        abaAtiva={aba}
        onSelecionar={setAba}
        onAbrirMenu={() => setMenuMobileAberto(true)}
      />
      <OmniCriarUsuarioModal
        aberto={modalNovoUsuario}
        onFechar={() => setModalNovoUsuario(false)}
        onCriado={carregar}
      />
    </div>
  );
}
