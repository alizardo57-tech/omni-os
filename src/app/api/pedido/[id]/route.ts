import { NextResponse } from 'next/server';
import { lerOmniDb } from '@/lib/store';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const alvo = decodeURIComponent(id).trim().toLowerCase();
  const db = lerOmniDb();

  const todas = [...db.vendas, ...(db.historicoVendas || [])];
  const venda = todas.find(v => v.id.toLowerCase() === alvo);

  if (!venda) {
    return NextResponse.json({ ok: false, erro: 'Pedido não encontrado.' }, { status: 404 });
  }

  const primeiroNome = (venda.clienteNome || 'Cliente').trim().split(/\s+/)[0];

  return NextResponse.json({
    ok: true,
    pedido: {
      id: venda.id,
      empresaNome: db.empresa.nome || 'Bella Pizza',
      clienteNome: primeiroNome,
      status: venda.status,
      modalidade: venda.modalidade,
      motoboy: venda.motoboy || null,
      bairro: venda.bairro || null,
      pagamento: venda.pagamento,
      criadoEm: venda.criadoEm,
      tempoPreparoMin: db.empresa.tempoPreparoMin || 35,
      total: venda.total,
      itens: venda.itens.map(i => ({
        nome: i.nome,
        qtd: i.qtd,
        observacao: i.observacao || ''
      }))
    }
  });
}
