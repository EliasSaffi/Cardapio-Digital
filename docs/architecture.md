# Arquitetura e operação

## Componentes

O mesmo projeto fornece o cliente React, o painel e a API. Vinext compila para um Worker Cloudflare; D1 guarda estabelecimentos, membros, categorias, produtos, mesas, chamados, pedidos e auditoria. R2 guarda fotos enviadas. As imagens geradas de demonstração são assets estáticos locais. O manifesto `.openai/hosting.json` declara `DB` e `BUCKET`; o provedor provisiona os recursos na publicação.

Todas as consultas administrativas e alterações carregam o estabelecimento e validam a identidade fornecida pelo gateway. O ID da identidade é o vínculo persistente; convites de equipe são associados ao ID no primeiro login com o e-mail verificado. Um atendente pode alterar disponibilidade e atender solicitações; administradores editam o cardápio; somente o responsável gerencia acessos. O gateway deve remover cabeçalhos de identidade enviados pelo visitante e injetar os seus, como faz a hospedagem Sites. Não exponha o Worker por uma origem alternativa sem esse gateway.

## Atualização e offline

Cardápio e painel consultam a API a cada 10 segundos enquanto a aba está visível. O retorno contém a revisão do estabelecimento. Não há recarga da página ao navegar. Alterações de disponibilidade, preços e pedidos são verificadas novamente no servidor antes de aceitar um pedido. Não existe WebSocket nesta versão.

O service worker preserva assets e a página do cardápio; não armazena APIs administrativas ou páginas de autenticação. A cópia pública do catálogo fica no localStorage, por estabelecimento e token de mesa. Os 12 exemplos são pré-carregados no cache; fotos enviadas são armazenadas conforme acessadas. O cache reduz interrupções depois do primeiro carregamento online. A indicação de offline é explícita e não permite registrar um chamado ou pedido que ainda não chegou ao servidor. Vozes e fontes externas dependem do dispositivo e podem usar fallback.

## Pedidos e mesas

Valores são centavos inteiros. O servidor busca produtos atuais, valida variantes/adicionais, desconto, categoria ativa, horário e disponibilidade, calcula o total e salva uma fotografia textual dos itens. Alterações posteriores no produto não reescrevem pedidos antigos. Uma chave UUID por tentativa torna a repetição segura depois de uma falha de conexão. O fluxo é novo → em preparo → pronto → entregue, com cancelamento antes da entrega. Não há confirmação de pagamento nem integração de caixa.

O token do QR identifica a mesa e pode ser usado por quem possui o link. Não prova presença física no restaurante. Há limites por mesa para solicitações e pedidos; não há rastreamento de localização. Chamados pendentes do mesmo tipo/mesa são únicos no banco. Desativar a mesa invalida seus chamados/pedidos futuros sem apagar o histórico.

## Operação

Ative o responsável enquanto a hospedagem está privada. Revise os dados fictícios antes de abrir o cardápio ao público. A liberação na política de acesso do Sites e a inclusão na equipe do aplicativo são camadas diferentes. Adicionar um membro no painel não altera a audiência da hospedagem.

Os bancos local e hospedado são independentes. Para backup local, pare os processos e copie `.wrangler/state/`, incluindo o estado R2, para um destino seguro escolhido pelo operador. Para a hospedagem, utilize o backup/exportação de D1 e R2 disponível no provedor; não há rotina automática de backup configurada por esta entrega. Nunca guarde tokens ou senhas no Git.

Novas migrações devem acrescentar alterações em `drizzle/`; não edite uma migração que já foi aplicada. Os arquivos de seed não substituem um catálogo já existente: alterar `lib/seed.ts` muda apenas instalações novas. Produtos existentes são editados pelo painel. Originais PNG são preservados em `outputs/source-images/` e podem ser usados para futuras versões.

## Recursos opcionais e evolução

A primeira versão entrega consulta, gestão, acessibilidade, sincronização, chamadas e pedidos básicos. Usa a infraestrutura hospedada Sites, sem PostgreSQL, Docker Compose ou Nginx próprios. A exportação para um servidor local autônomo exigiria adaptador de banco/arquivos e um provedor real de autenticação; o login simulado de loopback serve apenas ao desenvolvimento. Modo quiosque é configurado no sistema do tablet.

Traduções de nomes, ingredientes e alergênicos dos 12 exemplos foram fornecidas e podem ser revisadas no editor. Textos auxiliares de carrinho, atendimento e acessibilidade ainda têm conteúdo em português. O painel é em português. Regras alimentares e conformidade da receita devem ser confirmadas por alguém do estabelecimento, inclusive nas traduções.
