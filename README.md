# Radar de produtos
 
Para consultar ofertas, consulte [Ativar a Shopee](SHOPEE.md). A consulta diária opcional requer configuração separada.

Painel para celular. Seleciona até cinco produtos e planeja um clipe do Flow e três roteiros de edição por produto. O total de 20 é uma meta de ideias. A criação no Flow, a conferência dos indicadores de concorrência e a publicação na Shopee continuam manuais. Revise o saldo e as regras das plataformas antes de produzir.

## Testar sem conta

Use Node.js 24, npm e Python 3. Na raiz do projeto, execute

```sh
npm ci
npm test
npm run build
python3 -m http.server 8080 --directory dist --bind 127.0.0.1
```

Abra http://127.0.0.1:8080 e toque em Testar com exemplos fictícios. Sem variáveis de ambiente, a versão local grava no navegador. Os testes usam PostgreSQL local via PGlite, com usuários simulados. O modo local não envia dados ao Supabase nem transfere cadastros do antigo HTML.

## Preparar o Supabase

1. Escolha um projeto. Confira se public.radar_pautas ainda não existe. No SQL Editor, execute uma única vez o arquivo supabase/migrations/202612210001_radar.sql. A migração cria uma tabela separada com RLS e acesso por proprietário.
2. Confira se a Data API está habilitada e se public está exposto. Habilite o provedor de e-mail e crie a conta da usuária em Authentication → Users, com e-mail confirmado. Não existe cadastro na tela do Radar. Em projeto dedicado, desative inscrições abertas se desejar restringir o acesso. Em projeto compartilhado, qualquer usuário autenticado pode manter sua própria pauta.
3. Copie a URL do projeto e a chave publicável sb_publishable_… em Connect ou Settings → API Keys. Nunca use chaves secretas, service_role ou senha do banco no cliente.

## Publicar pelo GitHub Pages

1. Envie o conteúdo da pasta radar para a raiz do repositório, incluindo a pasta oculta .github. Use uma origem confiável, sem outros scripts de terceiros no mesmo domínio. A página e a configuração pública ficam acessíveis pela web. Os dados de cada conta são protegidos no Supabase.
2. Em Settings → Pages, escolha GitHub Actions. Verifique a disponibilidade de Pages no plano e na visibilidade do repositório.
3. Em Settings → Secrets and variables → Actions → Variables, defina SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY. Use o formato https://ID-DO-PROJETO.supabase.co e a chave publicável.
4. Em Actions → Radar → Run workflow, selecione o branch de implantação. Com as duas variáveis vazias, o painel abre em modo demonstração e guarda dados apenas no navegador. Com as duas configuradas, o painel usa o Supabase. Repita para publicar atualizações.
5. Abra o endereço HTTPS gerado no celular, entre e adicione à tela inicial pelo menu do navegador. No iPhone use Compartilhar no Safari. A versão hospedada requer internet.

## Conferir o funcionamento

Cadastre um produto, aguarde “Salvo no Supabase” no topo, recarregue e confira o registro. Use outra conta para confirmar o isolamento. Os exemplos também são salvos quando adicionados, mas não contam como publicações. Remova-os antes de formar a pauta real.

O painel carrega ao entrar e salva as edições automaticamente. Evite editar simultaneamente em dois dispositivos. Se houver conflito de revisão, a versão no servidor é preservada. Baixe os roteiros em TXT e anote mudanças pendentes antes de recarregar. O TXT não é um backup integral. Cada conta tem uma pauta atual de até 2 MB, sem histórico completo. O progresso depende dos produtos mantidos e da data local. Remover um produto também remove sua contribuição à contagem. O app não armazena vídeos.

## Seleção diária na nuvem e iPhone

Após a migração inicial, execute uma vez `supabase/migrations/202612220001_selecao.sql` no SQL Editor. Para quem já instalou o primeiro Radar, basta aplicar a segunda migração e atualizar os arquivos do app. Habilite [Cron](https://supabase.com/docs/guides/cron/quickstart) no projeto escolhido. Cadastre pelo menos um produto real pelo painel, aguarde o salvamento e execute `supabase/agendar.sql` como administrador. Esse arquivo executa a primeira análise e configura o trabalho diário às 10h UTC, atualmente 7h em Brasília, considerando o agendador em UTC. Verifique o histórico do trabalho radar-selecao-diaria no painel do Cron. Para desativar o trabalho, use o painel de Cron.

No iPhone, abra o endereço do GitHub Pages no Safari e use Compartilhar → Adicionar à Tela de Início. Entre no Radar e toque em Atualizar para buscar a última análise. A seleção roda no banco com o aparelho desligado. Apenas a leitura do resultado requer o celular conectado.

A rotina mantém uma única seleção por usuário, com até cinco produtos, sem enviar mensagens nem publicar. Ela prioriza menos afiliados e menos vídeos, usando a maior comissão como desempate após o filtro mínimo. Exclui exemplos e dados ausentes. Produtos sem alterações podem se repetir. A data de cadastro reflete a última edição, sem verificação automática na Shopee. O resultado pode continuar visível após remover um produto, até a próxima execução. A rotina não acessa o aplicativo, não consulta a Shopee, não gera vídeos e não gasta créditos do Flow.

## Antes de automatizar a publicação

Confirme com o suporte da Shopee Brasil se afiliados podem publicar vídeos por API ou parceiro autorizado, vincular um produto com atribuição de comissão e consultar o status da publicação. Solicite a documentação dos indicadores de afiliados que promoveram o item e de vídeos da seção Aprenda com outros criadores. A aprovação da API de ofertas, por si só, não confirma esses recursos. Não cadastre senha ou cookies da Shopee no Radar.

