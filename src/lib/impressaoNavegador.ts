import type { Venda } from './schemas';

function escHtml(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function imprimirTextoNoNavegador(linhas: string[], titulo = 'Comanda Omni-OS'): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const texto = escHtml(linhas.join('\n'));
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<title>${escHtml(titulo)}</title>
<style>
  @page { size: 80mm auto; margin: 1mm; }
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
<body><pre>${texto}</pre></body>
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

export function imprimirComandaNoNavegador(venda: Venda, nomeEmpresa = 'BELLA PIZZA'): void {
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

  imprimirTextoNoNavegador(linhas, `Comanda ${venda.id}`);
}
