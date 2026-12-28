# Radar Shopee

Abra o painel, digite o nome de um produto e toque no resultado para abrir o anúncio na Shopee. O painel pesquisa nos produtos da última atualização do catálogo.

O GitHub Actions atualiza o catálogo e publica no GitHub Pages ao executar **Actions → Radar → Run workflow**. A coleta usa `SHOPEE_APP_ID` e `SHOPEE_APP_SECRET` dos Secrets do repositório. O site recebe nomes, identificadores e a comissão máxima informada para cada oferta. As contagens de afiliados e de vídeos aparecem como indisponíveis.

O catálogo examina até 20 páginas da listagem geral de ofertas. A data da coleta aparece no painel.

