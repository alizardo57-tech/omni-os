import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ClienteCreateSchema } from '@/lib/schemas';
import { lerOmniDb, salvarOmniDb } from '@/lib/store';

export async function GET() {
  const db = lerOmniDb();
  return NextResponse.json({ ok: true, clientes: db.clientes });
}

const ClienteUpsertSchema = ClienteCreateSchema.extend({
  idOriginal: z.string().optional()
});

export async function POST(req: Request) {
  const parsed = ClienteUpsertSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, erro: parsed.error.flatten() }, { status: 400 });
  }
  const tel = parsed.data.telefone.replace(/\D/g, '');
  const db = lerOmniDb();
  const existente =
    (parsed.data.idOriginal ? db.clientes.find(c => c.id === parsed.data.idOriginal) : undefined) ||
    db.clientes.find(c => c.id === tel || c.telefone.replace(/\D/g, '') === tel);
  if (existente) {
    existente.id = tel;
    existente.nome = parsed.data.nome.trim();
    existente.telefone = tel;
    existente.endereco = (parsed.data.endereco || '').trim();
    salvarOmniDb(db);
    return NextResponse.json({ ok: true, cliente: existente, editado: true });
  }
  const novo = {
    id: tel,
    nome: parsed.data.nome.trim(),
    telefone: tel,
    endereco: (parsed.data.endereco || '').trim(),
    cashback: 0,
    totalPedidos: 0
  };
  db.clientes.unshift(novo);
  salvarOmniDb(db);
  return NextResponse.json({ ok: true, cliente: novo }, { status: 201 });
}

export async function PATCH(req: Request) {
  return POST(req);
}
