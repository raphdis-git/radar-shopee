# Radar Shopee

Abra o painel, digite o nome de um produto e toque no resultado para abrir o anúncio na Shopee. O painel pesquisa nos produtos da última atualização do catálogo.

O GitHub Actions atualiza o catálogo diariamente e publica no GitHub Pages. A coleta usa `SHOPEE_APP_ID` e `SHOPEE_APP_SECRET` dos Secrets do repositório. Apenas os nomes e os identificadores dos anúncios são enviados ao site. A atualização pode ser executada manualmente em **Actions → Radar → Run workflow**.

O catálogo examina até 20 páginas da listagem geral de ofertas. A data da coleta aparece no painel.

