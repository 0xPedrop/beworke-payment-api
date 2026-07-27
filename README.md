# Beworke Payments API

API REST de processamento de pagamentos - desafio técnico para vaga de Backend (Node.js/TypeScript).

## Sumário

- [Tecnologias](#tecnologias)
- [Como instalar](#como-instalar)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Rodando as migrations](#rodando-as-migrations)
- [Executando a aplicação](#executando-a-aplicação)
- [Testando](#testando)
- [Documentação (Swagger)](#documentação-swagger)
- [Arquitetura](#arquitetura)
- [Decisões de design](#decisões-de-design)
- [Diferenciais implementados](#diferenciais-implementados)
- [O que não foi implementado, e por quê](#o-que-não-foi-implementado-e-por-quê)

---

## Tecnologias

- Node.js + TypeScript
- Express 5
- Prisma ORM 7 (com driver adapter `@prisma/adapter-pg`)
- PostgreSQL
- Zod (validação de schemas e env)
- Jest (testes unitários e de integração)
- Swagger (OpenAPI 3.0)
- Pino (logs estruturados)
- Docker / Docker Compose

---

## Como instalar

```bash
pnpm install
```

---

## Variáveis de ambiente

Copie o exemplo e ajuste os valores:

```bash
cp .env.example .env
```

| Variável | Descrição |
|---|---|
| `DATABASE_URL` | Connection string do PostgreSQL |
| `PORT` | Porta em que a API sobe (padrão 3000) |
| `NODE_ENV` | `development`, `test` ou `production` |
| `WEBHOOK_SECRET` | Secret compartilhada usada na verificação HMAC dos webhooks |

**Fail-fast**: a aplicação valida essas variáveis no boot (`src/config/env.ts`). Se alguma estiver ausente ou inválida, o processo encerra imediatamente com uma mensagem clara, evitando falhas silenciosas em produção.

---

## Rodando as migrations

Com o PostgreSQL disponível (local ou via Docker):

```bash
pnpm exec prisma generate
pnpm exec prisma migrate dev
```

---

## Executando a aplicação

Nativamente:

```bash
pnpm run dev
```

Ou via Docker Compose (API + Postgres já configurados juntos, recomendado):

```bash
docker compose up --build
```

---

## Testando

Testes unitários (entidades de domínio, sem banco):

```bash
pnpm test
```

Nota: O projeto conta com 44 testes unitários cobrindo todos os fluxos das entidades e regras de negócio

Testes de integração (fluxo completo do webhook, contra um banco de teste isolado, nunca o de desenvolvimento):

```bash
pnpm run test:integration
```

---

## Documentação (Swagger)

A API é auto-documentada usando OpenAPI 3.0. Toda a especificação dos endpoints, payloads, respostas de erro e exemplos de requisição pode ser visualizada interativamente pelo Swagger UI.

Com o projeto rodando, acesse no navegador:

`http://localhost:3000/api-docs`

---

## Arquitetura

O projeto segue Clean Architecture, com dependências apontando sempre para dentro:

src/  
domain/ - **regras de negócio puras. Não importa Express, Prisma ou detalhes técnicos**  
application/ - **casos de uso, orquestrando o domínio via interfaces (portas)**  
infra/ - **implementações concretas: Express, Prisma, HMAC, etc.**

A camada `application/` depende apenas de interfaces (`application/interfaces/`), nunca de implementações concretas. Isso permite testar os casos de uso com repositórios em memória, e trocar a implementação de qualquer peça (ex: Prisma por outro ORM) sem tocar na lógica de negócio.

---

## Decisões de design

Esta seção documenta as decisões mais relevantes tomadas durante o desenvolvimento. Com o raciocínio por trás delas, não só o resultado.

### Prevenção contra identity spoofing (roubo de identidade)

A API permite checkouts como "convidado", enviando os dados do cliente no payload. Para evitar fraudes onde alguém tenta criar um pedido usando o CPF de um cliente legítimo, o caso de uso verifica se o CPF já existe; se existir, valida se o e-mail ou nome enviados divergem dos cadastrados. Caso divirjam, a requisição é bloqueada imediatamente com `409 Conflict`.

### Cálculo do valor total do pedido

O total nunca é confiado a partir do payload do cliente. O backend busca o preço atual de cada produto no banco, calcula `unitPrice × quantity` por item, e grava esse valor como snapshot em cada `OrderItem`. Isso garante segurança (ninguém consegue forjar um total mais baixo) e integridade histórica (se o produto mudar de preço amanhã, o pedido fechado hoje não muda retroativamente).

### Modelagem `Order` → `Transaction` como 1:N

O relacionamento foi modelado como 1:N refletindo o padrão de mercado (Stripe, Pagar.me), onde um pedido pode gerar múltiplas tentativas de pagamento (retry após recusa). Um modelo 1:1 obrigaria o cliente a recriar o pedido inteiro após uma falha transitória do gateway (timeout, saldo momentâneo), poluindo métricas de conversão.

### Duas máquinas de estado distintas

`OrderStatus` (`PENDING_PAYMENT`, `PAID`, `PAYMENT_DECLINED`, `CANCELED`) e `TransactionStatus` (`PENDING`, `APPROVED`, `DECLINED`) são enums separados. Um pedido é "pago"; uma transação é "aprovada". Reaproveitar um único enum deixaria tecnicamente possível um `Order` com `status: APPROVED`, o que não faz sentido no domínio.

### Transações atômicas (Unit of Work)

O fluxo de criação do pedido depende da geração da transação em paralelo ao gateway. Usei o padrão Unit of Work, abstraindo o `$transaction` do Prisma. Assim, a persistência do pedido, seus itens, o cliente e a transação financeira ocorrem de forma atômica. Tudo é salvo, ou ocorre rollback de tudo.

### Verificação de assinatura HMAC no webhook

A rota do webhook identifica a autenticidade da origem via HMAC-SHA256, comparado com `crypto.timingSafeEqual` (para evitar timing attacks). Como o hash depende do corpo exato da requisição, a rota utiliza `express.raw()` em vez do parser JSON padrão — a validação Zod e o parsing só ocorrem após a assinatura ser confirmada.

### Idempotência do webhook: duas defesas complementares

O processamento do webhook combina:

- **Guard em memória**: valida a transição contra a máquina de estados da entidade, falhando rápido (`InvalidStateError`) se a transição não for permitida.
- **Atualização condicional atômica**: o Prisma faz a query com a cláusula `where: { id, status: 'PENDING' }`. Isso fecha a janela de corrida real, então se dois webhooks chegarem simultaneamente, o banco garante que só um aplica a transição.

### `WebhookEvent` como log de auditoria

Todo webhook recebido gera um registro em `WebhookEvent`, rastreando casos de assinatura inválida (`REJECTED_SIGNATURE`), transação não encontrada (`IGNORED_UNKNOWN_TRANSACTION`) e transição inválida (`IGNORED_INVALID_STATE`). Isso dá rastreabilidade completa sem depender de logs voláteis.

### `ValidationError` (400) vs `InvalidStateError` (409)

Duas classes de erro distintas. `ValidationError` para dados malformados, verificáveis isoladamente (ex: CPF fora do formato, preço negativo). `InvalidStateError` para violações que dependem do estado atual da entidade (ex: transição de estado inválida, pedido já pago).

---

## Diferenciais implementados

-  Docker / Docker Compose
-  Arquitetura em camadas / Clean Architecture
-  Princípios SOLID
-  Transações atômicas (Unit of Work)
-  Idempotência nativa (webhook e `POST /orders`)
-  Prevenção de fraude (identity spoofing)
-  Segurança HMAC (webhooks)
-  Testes automatizados (unitários e de integração com Postgres)
-  Documentação interativa (Swagger / OpenAPI 3.0)
-  Logs estruturados e tratamento centralizado de erros
-  Variáveis de ambiente fail-fast

---

## O que não foi implementado, e por quê

- **Redis / filas de processamento**: cogitado para o endpoint de webhook (recebe rápido → enfileira → worker processa), mas descartado neste escopo por ser o item de maior risco de implementação incompleta para o tempo disponível. O volume de requisições do desafio não justifica a complexidade operacional extra.
- **Autenticação (JWT)**: o desafio não define um fluxo de autenticação (não há conceito de login), já que o cliente é passado inline no payload do pedido. Implementar JWT seria inventar um fluxo que ninguém pediu, embora a arquitetura permita a adição de um middleware de auth no futuro sem alterar os casos de uso.
- **Endpoint de retry de pagamento**: a modelagem (`Order` 1:N `Transaction`) suporta a extensão, mas o fluxo de retry em si não foi implementado, por não fazer parte do cenário descrito no desafio.
