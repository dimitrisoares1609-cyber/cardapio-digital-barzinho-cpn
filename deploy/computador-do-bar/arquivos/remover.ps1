# Remove o atalho do painel do bar (Área de Trabalho e inicialização do Windows).
# Não apaga nada do sistema: os pedidos e o cardápio ficam no servidor (barcpn.tech).

$nome = 'Painel Bar CPN'
foreach ($pasta in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Startup'))) {
  $arquivo = Join-Path $pasta "$nome.lnk"
  if (Test-Path $arquivo) { Remove-Item -Force $arquivo }
}
Write-Host ''
Write-Host '  Atalho do painel removido. O painel nao abre mais sozinho quando o computador liga.' -ForegroundColor Green
Write-Host '  (A impressora padrao e a energia ficaram como estavam.)'
Write-Host ''
