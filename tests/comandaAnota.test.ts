import { describe, expect, it } from 'vitest';
import { montarLinhasAnota, parsearItemComanda } from '@/lib/impressaoNavegador';
import type { Venda } from '@/lib/schemas';

const baseVenda = (extra: Partial<Venda>): Venda =>
  ({
    id: 'OS-979',
    criadoEm: '2026-12-07T21:38:00.000Z',
    clienteNome: 'Ysabella',
    clienteTelefone: '(19) 98946-0193',
    modalidade: 'entrega',
    pagamento: 'PIX',
    endereco: 'Rua Francisco Orlando Stocco, 422',
    bairro: 'Ouro Verde',
    loja: 'Loja 2',
    status: 'preparando',
    total: 65.99,
    taxaEntrega: 6,
    subtotal: 59.99,
    itens: [{ produtoId: 76, nome: '76 - Mussarela', qtd: 1, precoUnit: 59.99, observacao: '' }],
    ...extra
  }) as Venda;

describe('Comanda estilo Anota AI', () => {
  it('le pizza inteira, meio a meio com obs, borda e itens simples', () => {
    const inteira = parsearItemComanda('76 - Mussarela + BORDA CATUPIRY', 'sem azeitona');
    expect(inteira.titulo).toBe('Pizza Grande 1 Sabor');
    expect(inteira.sabores).toEqual([{ texto: '76-Mussarela', obs: 'sem azeitona' }]);
    expect(inteira.extras).toEqual(['BORDA CATUPIRY']);

    const meio = parsearItemComanda(
      '1/2 23 - Frango (Obs: sem milho) + 1/2 32 - Portuguesa + BORDA FALSA'
    );
    expect(meio.titulo).toBe('Pizza Grande 2 Sabores');
    expect(meio.sabores).toEqual([
      { texto: '23-Frango', obs: 'sem milho' },
      { texto: '32-Portuguesa', obs: '' }
    ]);
    expect(meio.extras).toEqual(['BORDA FALSA']);

    const broto = parsearItemComanda('Broto 53 - Sonho de Valsa');
    expect(broto.titulo).toBe('Pizza Broto 1 Sabor');
    expect(broto.sabores[0].texto).toBe('53-Sonho de Valsa');

    const bebida = parsearItemComanda('Água com Gás', 'gelada');
    expect(bebida.pizza).toBe(false);
    expect(bebida.titulo).toBe('Água com Gás');
    expect(bebida.obsItem).toBe('gelada');
  });

  it('monta o recibo de entrega com cliente, pagamento e totais', () => {
    const linhas = montarLinhasAnota(baseVenda({}), 'Bella Pizza', { tempoPreparoMin: 40 });
    const texto = linhas.join('\n');
    expect(texto).toContain('PARA ENTREGA');
    expect(texto).toContain('07/12/2026 18:38');
    expect(texto).toContain('Entrega prevista: 19:18');
    expect(texto).toContain('Pedido OS-979');
    expect(texto).toContain('(1) Pizza Grande 1 Sabor');
    expect(texto).toContain('(1) 76-Mussarela');
    expect(texto).toContain('Nome: Ysabella');
    expect(texto).toContain('Telefone: (19) 98946-0193');
    expect(texto).toContain('Entrega: Rua Francisco Orlando Stocco, 422 - Bairro: Ouro Verde');
    expect(texto).toContain('Forma de Pagamento: PIX');
    expect(texto).toContain('Taxa de entrega:');
    expect(texto).toContain('R$ 65,99');
    expect(texto).not.toContain('Não cobrar do cliente');
    for (const l of linhas) {
      for (const parte of l.split('\n')) {
        if (parte.includes('R$')) expect(parte.length).toBeLessThanOrEqual(30);
      }
    }
  });

  it('marca pagamento online como ja realizado e nao repete o bairro se ja estiver no endereco', () => {
    const texto = montarLinhasAnota(
      baseVenda({
        pagamento: 'Pago Online (Anota AI)',
        endereco: 'Rua A, 10, Ouro Verde',
        bairro: 'OURO VERDE'
      })
    ).join('\n');
    expect(texto).toContain('Pagamento já realizado');
    expect(texto).toContain('* Não cobrar do cliente *');
    expect(texto).toContain('Entrega: Rua A, 10, Ouro Verde');
    expect(texto).not.toContain('Bairro: OURO VERDE');
  });

  it('retirada e balcao nao mostram endereco de entrega', () => {
    const retirada = montarLinhasAnota(baseVenda({ modalidade: 'retirada' })).join('\n');
    expect(retirada).toContain('PARA RETIRADA');
    expect(retirada).toContain('Retirada no balcão');
    expect(retirada).not.toContain('Entrega:');

    const balcao = montarLinhasAnota(baseVenda({ modalidade: 'balcao', taxaEntrega: 0 })).join('\n');
    expect(balcao).toContain('PARA BALCÃO');
    expect(balcao).not.toContain('prevista');
  });
});
