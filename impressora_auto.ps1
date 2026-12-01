param(
    [ValidateSet("Loja 1", "Loja 2")]
    [string]$Loja = "Loja 1",
    [string]$BaseUrl = "http://omni-os:3005",
    [switch]$ImprimirTeste
)

Add-Type -AssemblyName System.Drawing
$Host.UI.RawUI.WindowTitle = "Impressora Automatica Omni-OS ($Loja)"

$baseDir = Join-Path $env:LOCALAPPDATA "OmniOS-Atalho"
if (-not (Test-Path $baseDir)) { New-Item -ItemType Directory -Force -Path $baseDir | Out-Null }
$seenFile = Join-Path $baseDir "impressos_$($Loja -replace ' ','_').txt"

$impressos = [System.Collections.Generic.HashSet[string]]::new()
if (Test-Path $seenFile) {
    Get-Content $seenFile | ForEach-Object { if ($_) { [void]$impressos.Add($_) } }
}

function Quebrar-Linha32([string]$texto, [int]$max = 32) {
    $limpo = ($texto + "").Trim()
    if ($limpo.Length -le $max) { return @($limpo) }
    $palavras = $limpo -split '\s+'
    $saida = @()
    $atual = ""
    foreach ($p in $palavras) {
        if (-not $atual) {
            $atual = if ($p.Length -gt $max) { $p.Substring(0, $max) } else { $p }
        } elseif (($atual.Length + 1 + $p.Length) -le $max) {
            $atual = "$atual $p"
        } else {
            $saida += $atual
            $atual = if ($p.Length -gt $max) { $p.Substring(0, $max) } else { $p }
        }
    }
    if ($atual) { $saida += $atual }
    return $saida
}

function Enviar-Impressora([string[]]$linhas) {
    $script:omniTxt = ($linhas -join "`r`n")
    $script:omniFont = New-Object System.Drawing.Font('Consolas', 10, [System.Drawing.FontStyle]::Bold)
    $pd = New-Object System.Drawing.Printing.PrintDocument
    $termica = [System.Drawing.Printing.PrinterSettings]::InstalledPrinters |
        Where-Object { $_ -match 'Bematech|MP-|POS|Thermal|EPSON|ELGIN|Generic' } |
        Select-Object -First 1
    if ($termica) {
        $pd.PrinterSettings.PrinterName = $termica
    }
    $nomeImp = $pd.PrinterSettings.PrinterName
    $pd.add_PrintPage({
        param($sender, $e)
        $rect = New-Object System.Drawing.RectangleF(2, 2, 276, 4000)
        $e.Graphics.DrawString($script:omniTxt, $script:omniFont, [System.Drawing.Brushes]::Black, $rect)
        $e.HasMorePages = $false
    })
    $pd.Print()
    $pd.Dispose()
    $script:omniFont.Dispose()
    return $nomeImp
}

function Print-Comanda([object]$v, [string]$empresa) {
    $linhas = @(
        "================================",
        "         $($empresa.ToUpper())",
        "       COMANDA DE PEDIDO        ",
        "================================",
        "PEDIDO: #$($v.id)",
        "DATA:   $(Get-Date -Format 'dd/MM/yyyy HH:mm')"
    )
    $linhas += (Quebrar-Linha32 "CLIENTE: $($v.clienteNome)")
    $linhas += "FONE:    $(if ($v.clienteTelefone) { $v.clienteTelefone } else { 'Nao informado' })"
    $linhas += "TIPO:    $($v.modalidade.ToString().ToUpper())"
    $linhas += "PAGTO:   $($v.pagamento)"
    if ($v.loja)     { $linhas += "LOJA:    $($v.loja)" }
    if ($v.motoboy)  { $linhas += (Quebrar-Linha32 "MOTOBOY: $($v.motoboy)") }
    if ($v.bairro)   { $linhas += (Quebrar-Linha32 "BAIRRO:  $($v.bairro)") }
    if ($v.endereco) { $linhas += (Quebrar-Linha32 "END: $($v.endereco)") }
    $linhas += "--------------------------------"
    $linhas += "ITENS:"
    $idx = 0
    foreach ($it in $v.itens) {
        if ($idx -gt 0) {
            $linhas += ""
            $linhas += "................................"
            $linhas += ""
        }
        $idx++
        $partes = ($it.nome -split '\s+\+\s+')
        $linhas += (Quebrar-Linha32 "$($it.qtd)x $($partes[0])")
        for ($i = 1; $i -lt $partes.Count; $i++) {
            $linhas += (Quebrar-Linha32 "  + $($partes[$i])")
        }
        if ($it.observacao) { $linhas += (Quebrar-Linha32 "  OBS: $($it.observacao)") }
        $linhas += ("   R$ {0:N2}" -f ([double]$it.qtd * [double]$it.precoUnit))
    }
    if ($v.observacao) {
        $linhas += "--------------------------------"
        $linhas += (Quebrar-Linha32 "OBS PEDIDO: $($v.observacao)")
    }
    $linhas += "--------------------------------"
    if ([double]$v.taxaEntrega -gt 0) { $linhas += ("TAXA ENT: R$ {0:N2}" -f [double]$v.taxaEntrega) }
    if ([double]$v.desconto -gt 0)    { $linhas += ("DESCONTO: -R$ {0:N2}" -f [double]$v.desconto) }
    $linhas += ("TOTAL:    R$ {0:N2}" -f [double]$v.total)
    if ([double]$v.valorPago -gt 0)   { $linhas += ("PAGO:     R$ {0:N2}" -f [double]$v.valorPago) }
    if ([double]$v.troco -gt 0)       { $linhas += ("TROCO:    R$ {0:N2}" -f [double]$v.troco) }
    $linhas += "================================"
    $linhas += ""
    $linhas += ""

    return (Enviar-Impressora -linhas $linhas)
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  IMPRESSORA AUTOMATICA OMNI-OS - $Loja" -ForegroundColor Cyan
Write-Host "  VPS: $BaseUrl (verificacao a cada 2s)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$impDetectada = [System.Drawing.Printing.PrinterSettings]::InstalledPrinters |
    Where-Object { $_ -match 'Bematech|MP-|POS|Thermal|EPSON|ELGIN|Generic' } |
    Select-Object -First 1
if (-not $impDetectada) {
    $tmpPd = New-Object System.Drawing.Printing.PrintDocument
    $impDetectada = $tmpPd.PrinterSettings.PrinterName
    $tmpPd.Dispose()
}
Write-Host "[IMPRESSORA] Usando: $impDetectada" -ForegroundColor Yellow

if ($ImprimirTeste) {
    try {
        $imp = Enviar-Impressora -linhas @(
            "================================",
            "       OMNI-OS BELLA PIZZA      ",
            "  IMPRESSORA $Loja CONECTADA!   ",
            "================================",
            "DATA: $(Get-Date -Format 'dd/MM/yyyy HH:mm:ss')",
            "VPS:  $BaseUrl",
            "STATUS: PRONTA PARA IMPRIMIR",
            "================================",
            "", ""
        )
        Write-Host "[TESTE OK] Cupom de teste enviado para: $imp" -ForegroundColor Green
    } catch {
        Write-Host "[ERRO TESTE] $($_.Exception.Message)" -ForegroundColor Red
    }
}

# Marca pedidos ja existentes apenas se ainda nao existir historico local
try {
    $init = Invoke-RestMethod -Uri "$BaseUrl/api/overview?loja=$([uri]::EscapeDataString($Loja))" -TimeoutSec 8
    foreach ($v in ($init.vendas | Where-Object { $_ })) {
        $id = [string]$v.id
        if (-not $impressos.Contains($id)) {
            [void]$impressos.Add($id)
            Add-Content -Path $seenFile -Value $id
        }
    }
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
                    $impUsada = Print-Comanda -v $v -empresa $emp
                    [void]$impressos.Add($id)
                    Add-Content -Path $seenFile -Value $id
                    Write-Host "[IMPRESSO OK] #$id enviado para $impUsada!" -ForegroundColor Cyan
                } catch {
                    Write-Host "[ERRO IMPRESSAO] #$id : $($_.Exception.Message)" -ForegroundColor Red
                }
            }
        }
    } catch {
        Write-Host "[AGUARDANDO VPS] $($_.Exception.Message)" -ForegroundColor DarkYellow
    }
    Start-Sleep -Seconds 2
}
