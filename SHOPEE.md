# Ativar a consulta da Shopee Brasil

A integração foi testada com respostas simuladas. A documentação do portal brasileiro ficou inacessível nesta sessão. Confira o contrato vigente de productOfferV2 e a primeira resposta da conta antes de ativar o agendamento. Nenhum vídeo é gerado ou publicado por esta função.

## Testar a busca real no GitHub Actions

1. No repositório, abra **Settings → Secrets and variables → Actions → Secrets**. Crie `SHOPEE_APP_ID` e `SHOPEE_APP_SECRET` com os valores de **Meu API** no portal de afiliados.
2. Abra **Actions → Testar busca real da Shopee → Run workflow** e informe uma palavra-chave genérica, como `tapete`. Em um repositório público, trate as entradas e os logs da execução como públicos.
3. Abra a etapa **Consultar a API de Afiliados**. Ela examina até 10 páginas da listagem geral da Shopee e registra quantas ofertas correspondem ao filtro aplicado pelo Radar.

Este teste usa a mesma função de consulta do Radar e pode ser executado antes de configurar o Supabase.

## 1. Acesso privado

Use o projeto Supabase escolhido para o Radar. Para instalação nova siga o README, execute as migrações em ordem de nome uma única vez e crie a conta da usuária no Supabase Auth. Para atualizar a versão com seleção diária, execute só a nova migração `supabase/migrations/202612280001_ofertas.sql`. A consulta manual funciona sem essa tabela. A tabela é usada para o resultado da busca agendada.

Em **Edge Functions → Secrets**, configure no projeto de destino os valores abaixo. Mantenha o segredo da Shopee fora do GitHub, do navegador, do SQL, dos logs e do chat.

| Nome | Valor |
|---|---|
| SHOPEE_APP_ID | AppID da Open API de Afiliados da Shopee Brasil |
| SHOPEE_APP_SECRET | Segredo de API indicado como Senha em Meu API. Nunca use a senha de login da Shopee |
| RADAR_OWNER_ID | UUID da usuária em Supabase → Authentication → Users, diferente do AppID |

Essa versão atende uma conta de afiliada e uma usuária autorizada. Os segredos das Edge Functions são compartilhados entre as funções do mesmo projeto. Use um projeto com funções confiáveis. Os dados públicos de configuração do frontend continuam iguais.

## 2. Publicação da função

Na raiz do projeto, com a CLI do Supabase autenticada e o valor de PROJECT_REF definido para o projeto escolhido, execute

```sh
supabase functions deploy shopee-ofertas --project-ref "$PROJECT_REF"
```

O arquivo supabase/config.toml delega a autenticação à própria função. A rota do painel exige um token validado pelo serviço Auth e verifica o UUID. O agendamento usa um token separado e só permite repetir a busca predefinida. Verifique se a função foi implantada com essa configuração. Ela não aceita consultas GraphQL arbitrárias. A assinatura SHA256 é calculada no servidor sobre o corpo exato enviado ao endereço https://open-api.affiliate.shopee.com.br/graphql.

Atualize o frontend pelo fluxo Radar no GitHub Actions conforme o README. O painel local sem configuração da nuvem não mostra a busca.

## 3. Primeiro teste com a conta

1. Entre no Radar com a conta indicada em RADAR_OWNER_ID.
2. Em Ofertas da Shopee, pesquise um item conhecido. Comece por uma palavra simples como organizador.
3. Compare nome, preço mínimo, vendas e comissão com o mesmo anúncio no portal. O código interpreta commissionRate como fração decimal, convertendo 0,15 em 15%. O Radar filtra os nomes na página de até 10 itens da listagem geral. Use **Próxima página** para procurar correspondências em mais ofertas. Os links são para consulta do anúncio, sem atribuição de afiliado.
4. Toque em Importar e confira os dados de concorrência na Shopee. A consulta atual não traz as contagens de afiliados e vídeos. Com campos em branco, o produto fica pendente. Importar outra vez pelo mesmo identificador abre o cadastro correspondente.
5. Se houver recusa de autenticação, confira o AppID, o segredo da API e a região. Em erro de consulta, confira os campos e permissões do productOfferV2 no guia da conta. Não compartilhe cabeçalhos assinados.

## 4. Busca diária opcional, com o iPhone desligado

Ative Cron e pg_net no Supabase. Crie um token aleatório exclusivo para esta rotina, por exemplo com `openssl rand -hex 32`. Salve-o em Edge Functions → Secrets como RADAR_CRON_TOKEN. Em Vault, salve o mesmo token como radar_cron_token e o endereço do projeto (https://ID-DO-PROJETO.supabase.co, sem barra final) como radar_project_url. O pg_net pode guardar os cabeçalhos temporariamente na fila, por isso o token deve servir exclusivamente a esta rotina. Nunca use o segredo da Shopee como token. Em Edge Functions → Secrets, RADAR_KEYWORD é opcional e fixa uma palavra-chave de até 80 caracteres. Sem ela a consulta não especifica termo.

Execute supabase/agendar-ofertas.sql no SQL Editor administrativo. O horário sugerido é 09h45 UTC (06h45 de Brasília). O botão Última busca diária lê a primeira página da última execução bem-sucedida. Confira a data apresentada. Uma falha mantém o resultado anterior. Para pausar, desative radar-ofertas-shopee em Cron. O status do Cron confirma o envio à fila. Confira também o retorno HTTP da função e a data na tabela.

A busca diária cria uma lista de sugestões e não altera automaticamente os produtos salvos. A seleção das 7h continua operando sobre os cadastros completos, sem atualizar suas comissões automaticamente. Geração no Flow, publicação no Shopee Vídeo e vínculo do produto dependem de integrações distintas.

