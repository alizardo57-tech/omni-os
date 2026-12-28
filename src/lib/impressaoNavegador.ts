import type { Venda } from './schemas';

function escHtml(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function imprimirTextoNoNavegador(linhas: string[], titulo = 'Comanda Omni-OS', vias = 1): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const totalVias = Math.max(1, Math.min(3, Math.floor(vias || 1)));
  const texto = escHtml(linhas.join('\n'));
  const blocos = Array.from({ length: totalVias }, (_, idx) => {
    const cabecalhoVia = idx > 0 ? `--- ${idx + 1}a VIA ---\n` : '';
    const cls = idx > 0 ? ' class="omni-via-break"' : '';
    return `<pre${cls}>${cabecalhoVia}${texto}</pre>`;
  }).join('');
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<title>${escHtml(titulo)}</title>
<style>
  @page { size: 80mm auto; margin: 1mm; }
  @media print {
    .omni-via-break { page-break-before: always; break-before: page; }
  }
  html, body {
    margin: 0;
    padding: 0;
    background: #fff;
    color: #000 !important;
    font-family: "Courier New", Consolas, monospace;
    font-size: 16px;
    font-weight: 900;
    line-height: 1.3;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  pre {
    margin: 0;
    padding: 1mm;
    white-space: pre-wrap;
    word-break: break-word;
    width: 76mm;
    color: #000 !important;
    font-family: "Courier New", Consolas, monospace;
    font-size: 16px;
    font-weight: 900;
    line-height: 1.3;
    text-shadow: 0.4px 0 0 #000;
  }
</style>
</head>
<body>${blocos}</body>
</html>`;

  let iframe = document.getElementById('omni-print-frame') as HTMLIFrameElement | null;
  if (!iframe) {
    iframe = document.createElement('iframe');
    iframe.id = 'omni-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
  }

  const doc = iframe.contentWindow?.document;
  if (!doc) return;
  doc.open();
  doc.write(html);
  doc.close();

  const frameRef = iframe;
  setTimeout(() => {
    try {
      frameRef.contentWindow?.focus();
      frameRef.contentWindow?.print();
    } catch {
      // fallback se bloqueado
    }
  }, 150);
}

export function montarLinhasClassico(venda: Venda, nomeEmpresa = 'BELLA PIZZA'): string[] {
  const linhas: string[] = [
    '============================',
    `    ${(nomeEmpresa || 'BELLA PIZZA').toUpperCase()}`,
    '     COMANDA DE PEDIDO',
    '============================',
    `PEDIDO: #${venda.id}`,
    `DATA:   ${new Date(venda.criadoEm).toLocaleString('pt-BR')}`,
    `CLIENTE: ${venda.clienteNome}`,
    `FONE:    ${venda.clienteTelefone || 'Nao informado'}`,
    `TIPO:    ${venda.modalidade.toUpperCase()}`,
    `PAGTO:   ${venda.pagamento}`
  ];
  if (venda.loja) linhas.push(`LOJA:    ${venda.loja}`);
  if (venda.motoboy) linhas.push(`MOTOBOY: ${venda.motoboy}`);
  if (venda.bairro) linhas.push(`BAIRRO:  ${venda.bairro}`);
  if (venda.endereco) linhas.push(`END: ${venda.endereco}`);
  linhas.push('----------------------------', 'ITENS:');

  venda.itens.forEach((it, idx) => {
    if (idx > 0) linhas.push('............................');
    const partes = it.nome.split(/\s+\+\s+/);
    linhas.push(`${it.qtd}x ${partes[0]}`);
    for (let i = 1; i < partes.length; i++) {
      linhas.push(` + ${partes[i]}`);
    }
    if (it.observacao?.trim()) {
      linhas.push(` OBS: ${it.observacao.trim()}`);
    }
    linhas.push(`  R$ ${(it.qtd * it.precoUnit).toFixed(2)}`);
  });

  if (venda.observacao?.trim()) {
    linhas.push('----------------------------', `OBS PEDIDO: ${venda.observacao.trim()}`);
  }
  const taxa = venda.taxaEntrega ?? 0;
  const desconto = venda.desconto ?? 0;
  const subtotal = venda.subtotal ?? Math.max(0, venda.total - taxa + desconto);
  linhas.push('----------------------------');
  if (taxa > 0 || desconto > 0) {
    linhas.push(`SUBTOTAL: R$ ${subtotal.toFixed(2)}`);
    if (taxa > 0) linhas.push(`TAXA ENT: R$ ${taxa.toFixed(2)}`);
    if (desconto > 0) linhas.push(`DESCONTO: -R$ ${desconto.toFixed(2)}`);
  }
  linhas.push(`TOTAL:    R$ ${venda.total.toFixed(2)}`);
  if ((venda.valorPago ?? 0) > 0) {
    linhas.push(`PAGO:     R$ ${venda.valorPago!.toFixed(2)}`);
    linhas.push(`TROCO:    R$ ${(venda.troco ?? 0).toFixed(2)}`);
  }
  linhas.push('============================', '', '');

  return linhas;
}

export type ModeloComanda = 'classico' | 'anota';

export type OpcoesImpressao = {
  modelo?: ModeloComanda;
  tempoPreparoMin?: number;
};

const LARGURA_ANOTA = 30;
const FUSO_BR = 'America/Sao_Paulo';

function fmtBRL(v: number): string {
  return `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`;
}

function centralizar(texto: string): string {
  const pad = Math.max(0, Math.floor((LARGURA_ANOTA - texto.length) / 2));
  return ' '.repeat(pad) + texto;
}

function linhaValor(rotulo: string, valor: string): string {
  if (rotulo.length + valor.length + 1 > LARGURA_ANOTA) {
    return `${rotulo}\n${' '.repeat(Math.max(0, LARGURA_ANOTA - valor.length))}${valor}`;
  }
  return rotulo + ' '.repeat(LARGURA_ANOTA - rotulo.length - valor.length) + valor;
}

function dataHoraBR(d: Date): string {
  const opts = {
    timeZone: FUSO_BR,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  } as Intl.DateTimeFormatOptions;
  return new Intl.DateTimeFormat('pt-BR', opts).format(d).replace(',', '');
}

function horaBR(d: Date): string {
  const opts = { timeZone: FUSO_BR, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as Intl.DateTimeFormatOptions;
  return new Intl.DateTimeFormat('pt-BR', opts).format(d);
}

function semAcento(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export type ItemComandaParseado = {
  titulo: string;
  pizza: boolean;
  sabores: { texto: string; obs: string }[];
  extras: string[];
  obsItem: string;
};

function limparSabor(txt: string): string {
  return txt.replace(/^broto\s+/i, '').replace(/^(\d+)\s*-\s*/, '$1-').trim();
}

/**
 * Le o nome gravado no item (ex.: "1/2 42 - Abobrinha (Obs: sem cebola) + 1/2 43 - Alho + BORDA CATUPIRY")
 * e separa titulo, sabores, borda/adicionais e observacoes para imprimir no estilo Anota AI.
 */
export function parsearItemComanda(nome: string, observacao = ''): ItemComandaParseado {
  const partes = (nome || '')
    .split(/\s+\+\s+/)
    .map(p => p.trim())
    .filter(Boolean);
  const metades = partes.filter(p => /^1\/2\s/.test(p));
  const outros = partes.filter(p => !/^1\/2\s/.test(p));

  if (metades.length >= 2) {
    const sabores = metades.map(p => {
      const semPrefixo = p.replace(/^1\/2\s+/, '');
      const m = semPrefixo.match(/^(.*?)\s*\(Obs:\s*(.*)\)\s*$/i);
      return { texto: limparSabor(m ? m[1] : semPrefixo), obs: m ? m[2].trim() : '' };
    });
    const broto = /^broto\s/i.test(metades[0].replace(/^1\/2\s+/, ''));
    return {
      titulo: `Pizza ${broto ? 'Broto' : 'Grande'} ${sabores.length} Sabores`,
      pizza: true,
      sabores,
      extras: outros,
      obsItem: observacao.trim()
    };
  }

  const principal = outros[0] || nome || '';
  const extras = outros.slice(1);
  if (/^(broto\s+)?\d+\s*-\s*\S/i.test(principal)) {
    const broto = /^broto\s/i.test(principal);
    return {
      titulo: `Pizza ${broto ? 'Broto' : 'Grande'} 1 Sabor`,
      pizza: true,
      sabores: [{ texto: limparSabor(principal), obs: observacao.trim() }],
      extras,
      obsItem: ''
    };
  }
  return { titulo: principal, pizza: false, sabores: [], extras, obsItem: observacao.trim() };
}

/** Comanda no estilo do recibo da Anota AI (80mm, 30 colunas). */
export function montarLinhasAnota(venda: Venda, nomeEmpresa = 'Bella Pizza', opcoes: OpcoesImpressao = {}): string[] {
  const SEP = '-'.repeat(LARGURA_ANOTA);
  const IGUAL = '='.repeat(LARGURA_ANOTA);
  const criado = new Date(venda.criadoEm);
  const preparo = Math.max(5, opcoes.tempoPreparoMin || 35);
  const previsto = new Date(criado.getTime() + preparo * 60000);
  const tipo =
    venda.modalidade === 'entrega' ? 'PARA ENTREGA' : venda.modalidade === 'retirada' ? 'PARA RETIRADA' : 'PARA BALCÃO';

  const linhas: string[] = [IGUAL, centralizar(tipo), IGUAL, centralizar(dataHoraBR(criado))];
  if (venda.modalidade !== 'balcao') {
    linhas.push(
      centralizar(`${venda.modalidade === 'entrega' ? 'Entrega' : 'Retirada'} prevista: ${horaBR(previsto)}`)
    );
  }
  linhas.push(centralizar(nomeEmpresa));
  if (venda.loja) linhas.push(centralizar(venda.loja));
  linhas.push(SEP, centralizar(`Pedido ${venda.id}`), SEP, 'Itens', '');

  venda.itens.forEach((it, idx) => {
    if (idx > 0) linhas.push('');
    const p = parsearItemComanda(it.nome, it.observacao || '');
    linhas.push(linhaValor(`(${it.qtd}) ${p.titulo}`, fmtBRL(it.qtd * it.precoUnit)));
    p.sabores.forEach(s => {
      linhas.push(`   (1) ${s.texto}`);
      if (s.obs) linhas.push(`      Obs: ${s.obs}`);
    });
    p.extras.forEach(e => linhas.push(`   + ${e}`));
    if (p.obsItem) linhas.push(`   Obs: ${p.obsItem}`);
  });

  if (venda.observacao?.trim()) {
    linhas.push(SEP, 'Observação:', venda.observacao.trim());
  }

  linhas.push(SEP, 'Cliente', '', `Nome: ${venda.clienteNome}`);
  if (venda.clienteTelefone) linhas.push(`Telefone: ${venda.clienteTelefone}`);
  if (venda.modalidade === 'entrega') {
    const end = (venda.endereco || '').trim();
    const bairro = (venda.bairro || '').trim();
    const bairroNoEndereco = bairro !== '' && semAcento(end).includes(semAcento(bairro));
    linhas.push(`Entrega: ${end || 'não informado'}${bairro && !bairroNoEndereco ? ` - Bairro: ${bairro}` : ''}`);
    if (venda.motoboy) linhas.push(`Motoboy: ${venda.motoboy}`);
  } else if (venda.modalidade === 'retirada') {
    linhas.push('Retirada no balcão');
  }

  linhas.push(SEP, 'Pagamento', '', `Forma de Pagamento: ${venda.pagamento}`);
  if (/^pago/i.test(venda.pagamento || '')) {
    linhas.push('Pagamento já realizado', '', '* Não cobrar do cliente *');
  } else if ((venda.valorPago ?? 0) > 0) {
    linhas.push(linhaValor('Valor pago:', fmtBRL(venda.valorPago ?? 0)), linhaValor('Troco:', fmtBRL(venda.troco ?? 0)));
  }

  const taxa = venda.taxaEntrega ?? 0;
  const desconto = venda.desconto ?? 0;
  const subtotal = venda.subtotal ?? Math.max(0, venda.total - taxa + desconto);
  linhas.push(SEP, linhaValor('Subtotal:', fmtBRL(subtotal)));
  if (taxa > 0) linhas.push(linhaValor('Taxa de entrega:', fmtBRL(taxa)));
  if (desconto > 0) linhas.push(linhaValor('Desconto:', `-${fmtBRL(desconto)}`));
  linhas.push(linhaValor('Total:', fmtBRL(venda.total)), IGUAL, '', '');
  return linhas;
}

export function imprimirComandaNoNavegador(
  venda: Venda,
  nomeEmpresa = 'BELLA PIZZA',
  vias = 1,
  opcoes: OpcoesImpressao = {}
): void {
  const linhas =
    opcoes.modelo === 'anota'
      ? montarLinhasAnota(venda, nomeEmpresa, opcoes)
      : montarLinhasClassico(venda, nomeEmpresa);
  imprimirTextoNoNavegador(linhas, `Comanda ${venda.id}`, vias);
}
