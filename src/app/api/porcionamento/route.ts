import { NextResponse } from 'next/server';
import { z } from 'zod';
import { FichaItemSchema, InsumoSchema } from '@/lib/schemas';
import { lerOmniDb, salvarOmniDb } from '@/lib/store';

const SalvarInsumoSchema = z.object({
  acao: z.literal('salvar_insumo'),
  id: z.string().optional(),
  nome: z.string().min(1),
  unidade: z.enum(['g', 'ml', 'un']).default('g'),
  estoqueAtual: z.number().nonnegative().default(0),
  estoqueMinimo: z.number().nonnegative().default(0),
  custoPorUnidade: z.number().nonnegative().default(0),
  porcaoPadrao: z.number().nonnegative().default(0),
  porcoesProntas: z.number().nonnegative().default(0)
});

const ExcluirInsumoSchema = z.object({
  acao: z.literal('excluir_insumo'),
  id: z.string().min(1)
});

const RegistrarPorcionamentoSchema = z.object({
  acao: z.literal('registrar_porcionamento'),
  insumoId: z.string().min(1),
  pesoBruto: z.number().positive(),
  porcoesGeradas: z.number().int().positive()
});

const SalvarFichaSchema = z.object({
  acao: z.literal('salvar_ficha'),
  produtoId: z.number().int().positive(),
  itens: z.array(FichaItemSchema)
});

export async function GET() {
  const db = lerOmniDb();
  return NextResponse.json({
    ok: true,
    insumos: db.insumos || [],
    fichasTecnicas: db.fichasTecnicas || [],
    porcionamentos: db.porcionamentos || []
  });
}

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const db = lerOmniDb();
    db.insumos = db.insumos || [];
    db.fichasTecnicas = db.fichasTecnicas || [];
    db.porcionamentos = db.porcionamentos || [];

    if (raw?.acao === 'salvar_insumo') {
      const data = SalvarInsumoSchema.parse(raw);
      const id = data.id?.trim() || `ins-${Date.now()}`;
      const novo = InsumoSchema.parse({
        id,
        nome: data.nome.trim(),
        unidade: data.unidade,
        estoqueAtual: Number(data.estoqueAtual.toFixed(2)),
        estoqueMinimo: Number(data.estoqueMinimo.toFixed(2)),
        custoPorUnidade: Number(data.custoPorUnidade.toFixed(4)),
        porcaoPadrao: Number(data.porcaoPadrao.toFixed(2)),
        porcoesProntas: Number(data.porcoesProntas.toFixed(2))
      });
      const idx = db.insumos.findIndex(x => x.id === id);
      if (idx >= 0) db.insumos[idx] = novo;
      else db.insumos.unshift(novo);
      salvarOmniDb(db);
      return NextResponse.json({ ok: true, insumo: novo });
    }

    if (raw?.acao === 'excluir_insumo') {
      const data = ExcluirInsumoSchema.parse(raw);
      db.insumos = db.insumos.filter(x => x.id !== data.id);
      db.fichasTecnicas = db.fichasTecnicas.map(f => ({
        ...f,
        itens: f.itens.filter(i => i.insumoId !== data.id)
      }));
      salvarOmniDb(db);
      return NextResponse.json({ ok: true });
    }

    if (raw?.acao === 'registrar_porcionamento') {
      const data = RegistrarPorcionamentoSchema.parse(raw);
      const ins = db.insumos.find(x => x.id === data.insumoId);
      if (!ins) {
        return NextResponse.json({ ok: false, erro: 'Insumo não encontrado.' }, { status: 404 });
      }
      const porcaoPadrao = ins.porcaoPadrao > 0 ? ins.porcaoPadrao : data.pesoBruto / data.porcoesGeradas;
      const pesoPorcionado = Number((data.porcoesGeradas * porcaoPadrao).toFixed(2));
      const quebra = Number((data.pesoBruto - pesoPorcionado).toFixed(2));

      ins.estoqueAtual = Math.max(0, Number((ins.estoqueAtual - data.pesoBruto).toFixed(2)));
      ins.porcoesProntas = Number((ins.porcoesProntas + data.porcoesGeradas).toFixed(2));

      const reg = {
        id: `porc-${Date.now()}`,
        insumoId: ins.id,
        insumoNome: ins.nome,
        pesoBruto: Number(data.pesoBruto.toFixed(2)),
        porcoesGeradas: data.porcoesGeradas,
        porcaoPadrao: Number(porcaoPadrao.toFixed(2)),
        quebra,
        criadoEm: new Date().toISOString()
      };
      db.porcionamentos.unshift(reg);
      db.porcionamentos = db.porcionamentos.slice(0, 200);
      salvarOmniDb(db);
      return NextResponse.json({ ok: true, registro: reg, insumo: ins });
    }

    if (raw?.acao === 'salvar_ficha') {
      const data = SalvarFichaSchema.parse(raw);
      const idx = db.fichasTecnicas.findIndex(f => f.produtoId === data.produtoId);
      const ficha = { produtoId: data.produtoId, itens: data.itens };
      if (idx >= 0) db.fichasTecnicas[idx] = ficha;
      else db.fichasTecnicas.push(ficha);
      salvarOmniDb(db);
      return NextResponse.json({ ok: true, ficha });
    }

    return NextResponse.json({ ok: false, erro: 'Ação inválida.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, erro: err instanceof Error ? err.message : 'Erro ao salvar porcionamento.' },
      { status: 400 }
    );
  }
}
