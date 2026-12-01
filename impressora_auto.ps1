param(
    [ValidateSet("Loja 1", "Loja 2")]
    [string]$Loja = "Loja 2",
    [string]$BaseUrl = "http://omni-os:3005"
)

Add-Type -AssemblyName System.Drawing
$Host.UI.RawUI.WindowTitle = "Impressora Automatica Omni-OS ($Loja)"

$seenFile = Join-Path $env:LOCALAPPDATA "OmniOS-Atalho\impressos_$($Loja -replace ' ','_').txt"
$seenDir = Split-Path $seenFile
if (-not (Test-Path $seenDir)) { New-Item -ItemType Directory -Force -Path $seenDir | Out-Null }

$impressos = [System.Collections.Generic.HashSet[string]]::new()
if (Test-Path $seenFile) {
    Get-Content $seenFile | ForEach-Object { if ($_) { [void]$impressos.Add($_) } }
}

function Print-Comanda([object]$v, [string]$empresa) {
    $linhas = @(
        "================================",
        "         $($empresa.ToUpper())",
        "       VIA COZINHA / CAIXA",
        "================================",
        "PEDIDO: #$($v.id)",
        "LOJA:   $($v.loja)",
        "DATA:   $(Get-Date -Format 'dd/MM/yyyy HH:mm')",
        "CLIENTE: $($v.clienteNome)",
        "FONE:    $($v.clienteTelefone)",
        "TIPO:    $($v.modalidade.ToString().ToUpper())",
        "PAGTO:   $($v.pagamento)"
    )
    if ($v.bairro)   { $linhas += "BAIRRO:  $($v.bairro)" }
    if ($v.endereco) { $linhas += "END:     $($v.endereco)" }
    $linhas += "--------------------------------"
    $linhas += "ITENS:"
    foreach ($it in $v.itens) {
        $linhas += "$($it.qtd)x $($it.nome)"
        if ($it.observacao) { $linhas += "  OBS: $($it.observacao)" }
        $linhas += ("   R$ {0:N2}" -f ([double]$it.qtd * [double]$it.precoUnit))
    }
    if ($v.observacao) {
        $linhas += "--------------------------------"
        $linhas += "OBS PEDIDO: $($v.observacao)"
    }
    $linhas += "--------------------------------"
    $linhas += ("TOTAL:   R$ {0:N2}" -f [double]$v.total)
    if ([double]$v.troco -gt 0) { $linhas += ("TROCO:   R$ {0:N2}" -f [double]$v.troco) }
    $linhas += "================================"
    $linhas += ""
    $linhas += ""

    $texto = ($linhas -join "`r`n")
    $pd = New-Object System.Drawing.Printing.PrintDocument
    $termica = [System.Drawing.Printing.PrinterSettings]::InstalledPrinters |
        Where-Object { $_ -match 'Bematech|MP-|POS|Thermal|EPSON|ELGIN' } |
        Select-Object -First 1
    if ($termica) { $pd.PrinterSettings.PrinterName = $termica }
    $font = New-Object System.Drawing.Font('Consolas', 10, [System.Drawing.FontStyle]::Bold)
    $pd.add_PrintPage({
        param($sender, $ev)
        $ev.Graphics.DrawString($texto, $font, [System.Drawing.Brushes]::Black, 0, 0)
        $ev.HasMorePages = $false
    })
    $pd.Print()
    $pd.Dispose()
    $font.Dispose()
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  IMPRESSORA AUTOMATICA OMNI-OS — $Loja" -ForegroundColor Cyan
Write-Host "  Monitorando: $BaseUrl (a cada 5s)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# Primeira leitura apenas marca pedidos ja existentes para nao reimprimir pedidos antigos
try {
    $init = Invoke-RestMethod -Uri "$BaseUrl/api/overview?loja=$([uri]::EscapeDataString($Loja))" -TimeoutSec 8
    foreach ($v in ($init.vendas | Where-Object { $_ })) { [void]$impressos.Add([string]$v.id) }
    Write-Host "[OK] Conectado na VPS! Aguardando novos pedidos da $Loja..." -ForegroundColor Green
} catch {
    Write-Host "[AVISO] Aguardando conexao com $BaseUrl..." -ForegroundColor Yellow
}

while ($true) {
    try {
        $ov = Invoke-RestMethod -Uri "$BaseUrl/api/overview?loja=$([uri]::EscapeDataString($Loja))" -TimeoutSec 8
        $emp = if ($ov.empresa.nome) { $ov.empresa.nome } else { "BELLA PIZZA" }
        foreach ($v in ($ov.vendas | Where-Object { $_ })) {
            $id = [string]$v.id
            if (-not $impressos.Contains($id)) {
                Write-Host "[NOVO PEDIDO] #$id - $($v.clienteNome) - R$ $($v.total) -> Imprimindo..." -ForegroundColor Green
                try {
                    Print-Comanda -v $v -empresa $emp
                    [void]$impressos.Add($id)
                    Add-Content -Path $seenFile -Value $id
                } catch {
                    Write-Host "[ERRO IMPRESSAO] #$id : $($_.Exception.Message)" -ForegroundColor Red
                }
            }
        }
    } catch {
        Write-Host "[AGUARDANDO VPS] $($_.Exception.Message)" -ForegroundColor DarkYellow
    }
    Start-Sleep -Seconds 5
}
