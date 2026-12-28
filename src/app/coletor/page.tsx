'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Camera, CheckCircle2, Minus, Package, Plus, RefreshCw, ScanBarcode, Search, WifiOff } from 'lucide-react';
import type { Produto } from '@/lib/schemas';

type ModoColetor = 'inventario' | 'entrada' | 'saida';

type PendenciaOffline = {
  id: number;
  nome: string;
  novoEstoque: number;
  modo: ModoColetor;
  criadoEm: string;
};

const STORAGE_KEY = 'omni_coletor_fila_pizza';

function tocarBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1040, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch {
    // ignore audio errors
  }
}

export default function ColetorPizzaPage() {
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [busca, setBusca] = useState('');
  const [modo, setModo] = useState<ModoColetor>('inventario');
  const [selecionado, setSelecionado] = useState<Produto | null>(null);
  const [qtdInput, setQtdInput] = useState('1');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [cameraAtiva, setCameraAtiva] = useState(false);
  const [filaOffline, setFilaOffline] = useState<PendenciaOffline[]>([]);
  const [salvando, setSalvando] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const carregarProdutos = async () => {
    try {
      const res = await fetch('/api/produtos', { cache: 'no-store' });
      const data = await res.json();
      if (data.ok && Array.isArray(data.produtos)) {
        setProdutos(data.produtos);
      }
    } catch {
      setStatusMsg('Sem conexão no momento — usando modo offline.');
    }
  };

  useEffect(() => {
    carregarProdutos();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setFilaOffline(JSON.parse(raw));
    } catch {
      // ignore storage errors
    }
    return () => pararCamera();
  }, []);

  const salvarFila = (novaFila: PendenciaOffline[]) => {
    setFilaOffline(novaFila);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(novaFila));
    } catch {
      // ignore storage errors
    }
  };

  const pararCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setCameraAtiva(false);
  };

  const iniciarCamera = async () => {
    if (cameraAtiva) {
      pararCamera();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      setCameraAtiva(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 100);

      const BarcodeDetectorCtor = (window as unknown as {
        BarcodeDetector?: new (opts?: { formats: string[] }) => { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
      }).BarcodeDetector;

      if (BarcodeDetectorCtor) {
        const detector = new BarcodeDetectorCtor({
          formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'qr_code', 'upc_a']
        });
        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              tocarBeep();
              selecionarPorCodigo(codes[0].rawValue);
              pararCamera();
              return;
            }
          } catch {
            // ignore frame error
          }
          if (streamRef.current) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      } else {
        setStatusMsg('Câmera aberta. Se seu Android não suportar leitura automática, use o campo de busca ou leitor laser.');
      }
    } catch {
      setStatusMsg('Não foi possível acessar a câmera (verifique permissão HTTPS/navegador).');
    }
  };

  const selecionarPorCodigo = (codigo: string) => {
    const q = codigo.trim().toLowerCase();
    setBusca(codigo);
    const exato = produtos.find(
      p => String(p.id) === q || p.nome.toLowerCase() === q || p.nome.toLowerCase().includes(q)
    );
    if (exato) {
      setSelecionado(exato);
      setQtdInput(modo === 'inventario' ? String(exato.estoque) : '1');
      tocarBeep();
      setStatusMsg(`Produto selecionado: ${exato.nome}`);
    } else {
      setStatusMsg(`Nenhum item encontrado para "${codigo}".`);
    }
  };

  const aplicarMovimento = async () => {
    if (!selecionado) return;
    const qtd = Math.max(0, Math.floor(Number(qtdInput || 0)));
    const novoEstoque =
      modo === 'inventario'
        ? qtd
        : modo === 'entrada'
          ? selecionado.estoque + qtd
          : Math.max(0, selecionado.estoque - qtd);

    setSalvando(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/produtos/${selecionado.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estoque: novoEstoque })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error('Falha ao atualizar');

      setProdutos(prev => prev.map(p => (p.id === selecionado.id ? { ...p, estoque: novoEstoque } : p)));
      setSelecionado(prev => (prev ? { ...prev, estoque: novoEstoque } : null));
      tocarBeep();
      setStatusMsg(`✅ ${selecionado.nome} atualizado para ${novoEstoque} un.`);
    } catch {
      const pendente: PendenciaOffline = {
        id: selecionado.id,
        nome: selecionado.nome,
        novoEstoque,
        modo,
        criadoEm: new Date().toISOString()
      };
      salvarFila([pendente, ...filaOffline]);
      setProdutos(prev => prev.map(p => (p.id === selecionado.id ? { ...p, estoque: novoEstoque } : p)));
      setSelecionado(prev => (prev ? { ...prev, estoque: novoEstoque } : null));
      setStatusMsg(`⚠️ Sem internet: salvo na fila offline (${selecionado.nome} → ${novoEstoque}).`);
    } finally {
      setSalvando(false);
      inputRef.current?.focus();
    }
  };

  const sincronizarFila = async () => {
    if (filaOffline.length === 0) return;
    setSalvando(true);
    const restantes: PendenciaOffline[] = [];
    let sincronizados = 0;

    for (const item of [...filaOffline].reverse()) {
      try {
        const res = await fetch(`/api/produtos/${item.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ estoque: item.novoEstoque })
        });
        if (res.ok) {
          sincronizados += 1;
        } else {
          restantes.push(item);
        }
      } catch {
        restantes.push(item);
      }
    }

    salvarFila(restantes);
    await carregarProdutos();
    setSalvando(false);
    setStatusMsg(`🔄 ${sincronizados} item(ns) sincronizado(s)! Restantes na fila: ${restantes.length}.`);
  };

  const filtrados = produtos
    .filter(p => {
      const q = busca.trim().toLowerCase();
      if (!q) return true;
      return p.nome.toLowerCase().includes(q) || String(p.id).includes(q) || p.categoria.toLowerCase().includes(q);
    })
    .slice(0, 30);

  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white p-3 sm:p-5 max-w-2xl mx-auto space-y-4">
      <header className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2.5">
          <Link href="/" className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-base font-black text-[#F5E6CC] flex items-center gap-1.5">
              <ScanBarcode className="w-4 h-4 text-[#D00032]" /> Coletor Android • Bella Pizza
            </h1>
            <p className="text-[11px] text-zinc-400">Inventário, entrada e baixa rápida pelo celular</p>
          </div>
        </div>
        <button
          type="button"
          onClick={carregarProdutos}
          className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300"
          title="Recarregar produtos"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </header>

      {filaOffline.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-200 font-bold">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>{filaOffline.length} alteração(ões) na fila offline</span>
          </div>
          <button
            type="button"
            disabled={salvando}
            onClick={sincronizarFila}
            className="px-3 py-1.5 rounded-lg bg-amber-500 text-black font-black text-xs"
          >
            Sincronizar
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        {([
          { id: 'inventario', label: 'Inventário' },
          { id: 'entrada', label: '+ Entrada' },
          { id: 'saida', label: '- Saída' }
        ] as const).map(m => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setModo(m.id);
              if (selecionado) setQtdInput(m.id === 'inventario' ? String(selecionado.estoque) : '1');
            }}
            className={`py-2.5 rounded-xl text-xs font-black border transition ${
              modo === m.id
                ? 'bg-[#8B0029] border-[#D00032] text-white'
                : 'bg-[#15151A] border-zinc-800 text-zinc-400'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            ref={inputRef}
            value={busca}
            onChange={e => setBusca(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                selecionarPorCodigo(busca);
              }
            }}
            placeholder="Bipar código, ID ou nome..."
            className="w-full bg-[#15151A] border border-zinc-700 focus:border-[#D00032] rounded-xl pl-9 pr-3 py-3 text-sm text-white outline-none"
          />
        </div>
        <button
          type="button"
          onClick={iniciarCamera}
          className={`px-4 rounded-xl font-black text-xs inline-flex items-center gap-1.5 border ${
            cameraAtiva
              ? 'bg-[#D00032] border-rose-400 text-white'
              : 'bg-[#15151A] border-zinc-700 text-[#F5E6CC]'
          }`}
        >
          <Camera className="w-4 h-4" /> {cameraAtiva ? 'Fechar' : 'Câmera'}
        </button>
      </div>

      {cameraAtiva && (
        <div className="rounded-2xl overflow-hidden border border-[#D00032] bg-black">
          <video ref={videoRef} className="w-full max-h-56 object-cover" muted playsInline />
        </div>
      )}

      {statusMsg && (
        <div className="p-3 rounded-xl bg-[#15151A] border border-[#8B0029] text-xs font-bold text-[#F5E6CC]">
          {statusMsg}
        </div>
      )}

      {selecionado && (
        <div className="p-4 rounded-2xl bg-[#15151A] border border-[#D00032]/60 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-rose-400">ID #{selecionado.id} • {selecionado.categoria}</div>
              <div className="text-base font-black text-[#F5E6CC]">{selecionado.nome}</div>
              <div className="text-xs text-zinc-400 mt-0.5">
                Estoque atual: <strong className="text-white">{selecionado.estoque} un</strong> • Preço: R$ {selecionado.preco.toFixed(2)}
              </div>
            </div>
            <Package className="w-5 h-5 text-[#D00032] shrink-0" />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQtdInput(String(Math.max(0, Number(qtdInput || 0) - 1)))}
              className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-700 flex items-center justify-center"
            >
              <Minus className="w-5 h-5" />
            </button>
            <input
              type="number"
              min="0"
              value={qtdInput}
              onChange={e => setQtdInput(e.target.value)}
              className="flex-1 h-12 text-center text-xl font-black bg-[#0B0B0B] border border-zinc-700 rounded-xl text-white outline-none"
            />
            <button
              type="button"
              onClick={() => setQtdInput(String(Math.max(0, Number(qtdInput || 0) + 1)))}
              className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-700 flex items-center justify-center"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            disabled={salvando}
            onClick={aplicarMovimento}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#8B0029] to-[#D00032] text-white font-black text-sm inline-flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            {modo === 'inventario'
              ? 'Confirmar Contagem'
              : modo === 'entrada'
                ? 'Confirmar Entrada'
                : 'Confirmar Baixa'}
          </button>
        </div>
      )}

      <div className="space-y-2">
        <div className="text-xs font-bold text-zinc-400">Itens ({filtrados.length})</div>
        <div className="space-y-2">
          {filtrados.map(p => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setSelecionado(p);
                setQtdInput(modo === 'inventario' ? String(p.estoque) : '1');
              }}
              className={`w-full text-left p-3 rounded-xl border transition flex items-center justify-between gap-2 ${
                selecionado?.id === p.id
                  ? 'bg-[#8B0029]/20 border-[#D00032]'
                  : 'bg-[#15151A] border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <div className="min-w-0">
                <div className="font-bold text-sm text-white truncate">{p.nome}</div>
                <div className="text-[11px] text-zinc-400">#{p.id} • {p.categoria}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="px-2.5 py-0.5 rounded-md bg-[#8B0029] text-white text-xs font-black">
                  {p.estoque} un
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">R$ {p.preco.toFixed(2)}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
