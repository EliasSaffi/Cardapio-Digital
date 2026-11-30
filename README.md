# Casa & Café — Cardápio digital
## Início rápido
Requer Node.js 22.13+ (24 recomendado). Os comandos devem ser executados dentro da pasta que contém o `package.json`. Se o terminal estiver em `C:\PROJETOS\Cardápio Digital`, entre primeiro em `cardapio`:
```powershell
cd cardapio
npm ci
npm run build
npm run db:local
npm run dev -- --hostname 127.0.0.1
```
Depois abra no navegador:
- Cardápio: http://127.0.0.1:5173/
- Administração: http://127.0.0.1:5173/admin?s=casa

Mantenha o terminal aberto enquanto usar o projeto. No Windows, `Iniciar.cmd` faz tudo isso com um duplo clique.

Aplicação funcional para tablets e celulares, com React 19, TypeScript, Vinext/Vite, API no servidor, banco SQL Cloudflare D1 e fotografias no R2. A implantação usa Sites/Cloudflare Workers. O planejamento original sugeria tecnologias; esta implementação usa D1/SQLite em vez de PostgreSQL e sincronização a cada 10 segundos em vez de WebSocket. Dados e permissões são verificados no servidor.

## Executar localmente

Requer Node.js 22.13+ (24 recomendado). Na pasta deste arquivo:

No Windows, você também pode abrir `Iniciar.cmd`, que prepara o banco e inicia a prévia local em uma janela de terminal. Os comandos equivalentes são:

```powershell
npm ci
npm run build
npm run db:local
npm run dev -- --hostname 127.0.0.1
```

Abra `http://127.0.0.1:5173/`. Administração: `http://127.0.0.1:5173/admin?s=casa`.

O login **local de desenvolvimento** simula a identidade `seedy@sites.test` apenas em conexões de loopback, por meio do plugin do starter. Na primeira entrada, ative a administração da demonstração. Isso não cria senha nem conta de produção. Na hospedagem, a autenticação real é fornecida pelo ChatGPT/Sites e a simulação fica ausente do build. Não exponha o servidor de desenvolvimento como servidor de produção na rede.

`npm start` executa o Worker compilado localmente na porta informada pelo Wrangler; esse modo não simula login. As tabelas, uploads e preferências de desenvolvimento não são enviados para a hospedagem. O banco e os arquivos locais ficam em `.wrangler/` e estão fora do Git.

## O que está implementado

- Cardápio com Bebidas, Doces, Lanches e Veganos; 25 subdivisões configuráveis e 12 produtos de exemplo com fotos geradas por IA.
- Ingredientes e alergênicos visíveis nos cards; volumes, porções, variações de preço, promoções, disponibilidade e exibição por horário.
- Busca, favoritos locais, filtros alimentares, início sempre acessível e navegação por toque/teclado.
- Fonte de 100% a 140%, alto contraste, leitura por voz quando suportada, foco contido nos diálogos e respeito à preferência de movimento reduzido.
- Administração de produtos, fotos, categorias, subdivisões, preços, adicionais, destaques, mesas e identidade visual.
- Múltiplos estabelecimentos com dados separados por `tenant_id`; permissões de responsável, administrador e atendente; histórico de alterações.
- QR Codes e links por mesa, impressão e desativação de mesas. Chamados de atendimento e pedidos de conta chegam ao painel.
- Módulo opcional de carrinho, quantidades, adicionais, observações, envio de pedido, preparo, pronto e entregue; o servidor calcula preços e evita repetição do mesmo pedido.
- Sugestões de acompanhamentos e modo de apresentação opcionais, retorno automático por inatividade.
- Interface principal e produtos de exemplo em português, inglês e espanhol; editor de traduções dos produtos. Alguns textos auxiliares de acessibilidade, atendimento e carrinho permanecem em português.
- PWA com cache do aplicativo e das fotos acessadas, cópia local do catálogo e reconexão automática. Chamados e pedidos exigem conexão e não são enfileirados offline.

Combos podem ser cadastrados como produtos com composição e preços próprios. Não há controle de estoque por ingrediente, integração fiscal, pagamento online ou impressora de cozinha; esses itens não fazem parte do fluxo inicial proposto.

## Preparar para uso no estabelecimento

1. Entre em `/admin?s=casa` com sua conta e ative a administração. Faça isso enquanto o Site ainda estiver privado: a primeira conta autorizada a acessar o Site pode assumir a demonstração.
2. Em **Produtos**, revise receitas, preços, fotos, quantidades e os alergênicos. As classificações alimentares são informadas pela equipe, nunca inferidas automaticamente.
3. Em **Personalização**, ajuste nome, logotipo, cores, fuso e módulos. Desative o aviso de demonstração somente depois da revisão. O carrinho começa desativado para manter a consulta simples.
4. Em **Mesas e QR Codes**, abra o link correspondente no tablet ou imprima o QR. A instalação da PWA usa um manifesto específico que conserva a identificação da mesa.
5. Em **Equipe**, configure o e-mail da conta ChatGPT e a permissão. Nenhuma notificação é enviada automaticamente; compartilhe o endereço do painel com a pessoa. A política de acesso do próprio Site também precisa permitir a entrada dessa pessoa.

A versão publicada começa **privada**, acessível ao proprietário. A liberação para clientes e funcionários na política do Sites é uma ação posterior do proprietário. O aplicativo não exige cadastro próprio do cliente; enquanto o Site estiver privado, a hospedagem exigirá o login do proprietário também para a visualização do cardápio. Para uso público, ative primeiro o responsável e depois solicite a mudança de audiência.

Para um novo estabelecimento, entre no painel, abra “Criar outro estabelecimento”, escolha nome e endereço curto. Ele recebe as categorias iniciais, sem produtos fictícios. O parâmetro `s` seleciona seu cardápio, por exemplo `/?s=cafe-da-esquina`. Cada estabelecimento administra suas próprias mesas e equipe.

O modo quiosque deve ser ativado no Android/iPadOS ou por gestão de dispositivos. Uma página web/PWA não pode bloquear por conta própria as configurações e outros aplicativos do tablet. HTTPS é necessário para instalação e service workers fora de localhost. Fontes de voz dependem do navegador/sistema.

## Verificação

```powershell
npm run check
npm test
npm run build
```

Testes em SQLite isolado verificam autenticação, origem das gravações, isolamento por estabelecimento, permissões de atendentes, valores, disponibilidade, chamados, transições de pedidos e idempotência. O teste visual do painel autenticado local depende da ativação explícita da conta de demonstração. O cardápio, navegação, volumes e acessibilidade foram conferidos no navegador em desktop e celular.

## Código, imagens e manutenção

- `components/menu-app.tsx`: experiência do cliente.
- `components/admin-app.tsx`: painel e formulários administrativos.
- `lib/api.ts`: validações, autorização, gravações e API REST.
- `db/schema.ts` e `drizzle/`: modelo e migrações SQL versionadas.
- `public/images/*.webp`: 12 imagens otimizadas (~1,6 MB no total).
- `docs/image-prompts.json`: prompts finais e origem ImageGen built-in.
- `outputs/source-images/*.png`: originais locais, fora do Git e do pacote publicado.
- `docs/architecture.md`: operação, limites e manutenção.

As migrações publicadas são imutáveis. Após mudar o schema, use `npm run db:generate`, revise o SQL, compile e execute `npm run db:local` para aplicar apenas as novas migrações locais. Sites aplica as migrações hospedadas na publicação. Nunca apague `.wrangler/` em um ambiente que contenha dados que você queira preservar.
