# Thesis-Backend

Este README documenta o sistema de memória e profiling do backend.

Distinção importante:

- `memory` aqui significa memória aplicacional sobre o aluno e conversas anteriores.
- Não significa RAM do Node.js, heap profiling, nem memória de baixo nível do processo.

## Overview

O sistema tem duas camadas de personalização:

1. Short-term working memory
   - As mensagens recentes do chat são obtidas por agente com janelas pequenas e fixas.
   - Isto é usado pelos agentes de orchestrator, explanation, hint, social e profiling.

2. Long-term memory
   - Segmentos de conversa são destilados em:
     - `MemoryEpisode`: um resumo comprimido de um segmento de chat.
     - `MemoryItem`: factos semânticos duráveis, como preferências, objetivos, dificuldades, misconceptions ou callbacks.
   - Episodes e items são embebidos e guardados em Qdrant para recuperação semântica.
   - Uma retention policy enfraquece ou arquiva memórias antigas ao longo do tempo.

O profiling é separado da long-term memory:

- Atualiza o `Profile` estruturado do aluno.
- Também acrescenta snapshots a `ProfileHistory`.
- Esse profile é depois consumido pelos agentes de tutoria para personalização.

## Main Flows

### 1. Chat Request Flow

Quando um aluno envia uma mensagem:

1. A API guarda a mensagem do aluno e incrementa `chat.messageCount`.
2. É criado um job `chat-message` na queue.
3. O worker executa o orchestrator e o agente de tutoria selecionado.
4. A resposta do tutor é guardada e `chat.messageCount` é novamente incrementado.
5. Corre pós-processamento:
   - verificação do trigger de profiling
   - enqueue de memory consolidation
   - refresh opcional do preview do chat

Relevant files:

- `src/server/routers/chat.ts`
- `src/queues/tasks/chat-message/send-chat-message.ts`
- `src/server/services/TaskDispatcher.ts`

### 2. Short-Term Working Memory Flow

`MemoryService` é o fornecedor da janela de contexto recente. Não é memória semântica.

Limites de histórico por agente:

- explanation: 8 mensagens
- orchestrator: 10 mensagens
- social: 5 mensagens
- hint: 5 mensagens
- profiling: 10 mensagens

Isto mantém os prompts pequenos e dá a cada agente uma janela recente ajustada ao seu propósito.

Relevant file:

- `src/server/services/MemoryService.ts`

### 3. Memory Consolidation Flow

Depois de cada resposta do tutor, é feito enqueue de um job `memory-consolidation`.

O que faz:

1. Carrega o checkpoint do chat.
2. Lê apenas as mensagens após o checkpoint.
3. Usa no máximo 8 mensagens novas.
4. Se existirem menos de 4 mensagens pendentes, não faz nada.
5. Envia o segmento para o prompt `MemoryDistiller`.
6. Cria um `MemoryEpisode`.
7. Cria ou reforça `MemoryItem`s extraídos desse segmento.
8. Avança o checkpoint.
9. Faz embed e upsert do episode e dos items em Qdrant.

Porque é que o checkpoint existe:

- Impede reprocessar as mesmas mensagens.
- Existe um checkpoint por chat.

Relevant files:

- `src/queues/tasks/memory/send-memory-consolidation.ts`
- `src/server/services/MemoryConsolidationService.ts`
- `src/db/entities/MemoryCheckpoint.ts`
- `src/db/entities/MemoryEpisode.ts`
- `src/db/entities/MemoryItem.ts`

## Data Model

### MemoryEpisode

Um episode é um resumo compacto de um segmento de conversa.

Campos guardados incluem:

- `summaryShort`
- `summaryLong`
- `themeKey`
- `themeLabel`
- `importance`
- `confidence`
- `sourceMessageCount`

Podes pensar nisto como: "O que aconteceu neste pequeno bloco de conversa?"

### MemoryItem

Um memory item é um facto reutilizável sobre o aluno ou sobre um tópico ainda por resolver.

Kinds:

- `preference`
- `goal`
- `misconception`
- `strength`
- `difficulty`
- `topic_interest`
- `conversation_callback`

Campos de ciclo de vida:

- `reinforcementCount`
- `retrievalCount`
- `lastSeenAt`
- `lastRetrievedAt`
- `lastReviewedAt`
- `nextReviewAt`
- `state`
- `archivedAt`
- `forgetReason`

Podes pensar nisto como: "O que deve o tutor lembrar-se mais tarde?"

## Memory Distillation Logic

O prompt do distiller pede ao modelo para comprimir um pequeno segmento cronológico em:

- um resumo de episode
- zero a quatro semantic memory items duráveis

O prompt é deliberadamente conservador:

- apenas evidência explícita
- sem inventar traços
- sem detalhes instáveis de uma só ocorrência
- sem memory items redundantes

Se um segmento for social ou tiver pouco sinal, deve produzir:

- um tema simples
- baixa importance
- muitas vezes zero memory items

Relevant file:

- `src/baml/baml_src/memory_distiller.baml`

## Dedupe and Reinforcement

Os memory items não são acrescentados cegamente.

Antes do insert, cada item candidato é normalizado:

- `kind` tem de ser um dos valores permitidos do enum
- `content` é limpo e compactado
- conteúdo demasiado curto é descartado

Depois é construída uma `dedupeKey` a partir de:

- `kind`
- `themeKey`
- conteúdo normalizado

Essa `dedupeKey` é hashed com SHA-1.

Efeito:

- a mesma memória durável, quando volta a ser encontrada, é reforçada em vez de duplicada

Em caso de reforço:

- `reinforcementCount += 1`
- `confidence = max(old, new)`
- `salience = max(old, new)`
- `lastSeenAt` é atualizado
- o item é reativado se tiver enfraquecido/sido arquivado

Este é um dos principais "algos estranhos", mas na prática é simples:

- a deteção de duplicados é feita por normalização semântica baseada em texto, não por vector clustering
- menções repetidas tornam a memória mais forte e mais duradoura

## Vector Storage and Retrieval

Tanto episodes como memory items usam embeddings com `text-embedding-3-small` e são guardados na mesma coleção de Qdrant.

Texto usado para embedding:

- embeddings de episodes usam tema mais resumos curto/longo
- embeddings de memory items usam kind label, tema e conteúdo

Cada point recebe um ID determinístico derivado de:

- tipo de entidade
- ID da base de dados

Isto significa que re-upserts substituem o mesmo vector point em vez de criarem duplicados.

Relevant files:

- `src/lib/openaiEmbeddings.ts`
- `src/lib/qdrant.ts`
- `src/server/services/MemoryVectorIndexService.ts`
- `src/server/services/memoryVectorMapper.ts`

## Memory Retrieval Flow

O fluxo de explanation é o principal consumidor da long-term memory.

Quando o explanation agent corre:

1. Carrega o profile atual.
2. Carrega o histórico recente da janela de explanation.
3. Usa a última mensagem do aluno como query de retrieval.
4. Recupera os principais memory items a partir de Qdrant.
5. Recupera os principais memory episodes a partir de Qdrant.
6. Recupera chunks de RAG da coleção da disciplina.
7. Gera a resposta usando:
   - profile
   - mensagens recentes
   - relevant memory items
   - relevant memory episodes
   - subject chunks
8. Marca os memory items usados como retrieved.

Relevant file:

- `src/agents/ExplanationAgent.ts`

## Retrieval Ranking Algorithm

Este é o segundo grande "algo estranho".

O retrieval não é pura similaridade vetorial. O sistema faz reranking dos candidatos.

### Episode ranking

O score final começa na vector similarity e depois soma:

- `+0.08` se o episode vier do mesmo chat
- `importance / 700`
- `confidence / 900`
- `retentionScore * 0.18`

Onde:

- `retentionScore = exp(-ageDays / effectiveHalfLifeDays)`

Half-life do episode:

- 30 dias se importance/confidence for alta
- 21 dias se for média
- 14 dias caso contrário

Depois esse half-life é esticado por:

- importance
- confidence

Significado:

- episodes relevantes, importantes, confiantes e mais recentes ganham

### Memory item ranking

O score final começa na vector similarity e depois soma:

- `salience / 900`
- `confidence / 900`
- `retentionScore * 0.24`
- boosts por kind
- ajuste por state

Kind boosts priorizam factos mais úteis para tutoria:

- misconception: `+0.08`
- difficulty: `+0.06`
- conversation callback: `+0.05`
- goal: `+0.03`
- topic interest: `+0.02`

Ajuste por state:

- active: `+0.03`
- weak: `-0.05`
- archived: `-1`

Significado:

- o sistema prefere memórias que não são apenas semanticamente parecidas, mas também fortes, recentes e pedagogicamente úteis

Relevant file:

- `src/server/services/MemoryRetrievalService.ts`

## Retention and Forgetting Flow

Existe um background job horário chamado `memory-review`.

Ele revê os memory items em dívida e decide se cada item deve:

- permanecer `active`
- passar a `weak`
- passar a `archived`

Relevant files:

- `src/queues/background/memory-review.ts`
- `src/server/services/MemoryReviewService.ts`
- `src/server/services/MemoryRetentionPolicy.ts`

## Retention Algorithm

Este é o terceiro grande "algo estranho".

Cada memory item recebe três subscores:

1. `retentionScore`
   - decai exponencialmente com a idade desde `lastSeenAt`
   - o half-life depende do tipo de memória
   - o half-life é estendido por reinforcement, salience e confidence

2. `evidenceScore`
   - baseado em:
     - reinforcement count
     - confidence
     - salience

3. `usageScore`
   - baseado em:
     - número de vezes que a memória foi recuperada
     - quão recentemente foi recuperada

Depois:

`healthScore = retention*0.42 + evidence*0.33 + usage*0.25`

Thresholds de state:

- `< 0.20` => archive
- `< 0.45` => weak
- caso contrário => active

Forget reason:

- construída a partir das duas dimensões mais fracas entre:
  - `stale`
  - `low_evidence`
  - `unused`

Assim, uma razão de arquivo pode parecer:

- `stale+unused`
- `low_evidence+unused`

## Review Scheduling

Cada item também recebe `nextReviewAt`.

O timing da review depende de:

- base half-life por kind
- stability multiplier
- state atual
- evidence score
- usage score

Items `weak` são revistos muito mais cedo do que items `active`.

Exemplos:

- `conversation_callback` é de curta duração
- `preference` é de longa duração
- `goal` é de duração média/longa
- `misconception` e `difficulty` são importantes, mas continuam a ser revistos regularmente

Isto faz com que o sistema de retenção funcione como uma espécie de spaced repetition leve para a validade da memória.

## Retrieval Feedback Loop

Quando a explanation usa memory items, esses items são marcados como retrieved.

Isso atualiza:

- `lastRetrievedAt`
- `retrievalCount`
- `nextReviewAt`

Efeito:

- memórias úteis sobrevivem mais tempo
- memórias não usadas degradam-se mais depressa

Portanto, o retrieval não é apenas leitura. Também alimenta a saúde da memória.

## Profiling Flow

O profiling é ativado a cada 10 mensagens de chat de um dado chat.

Fluxo:

1. Depois de uma resposta do tutor, verifica `chat.messageCount`.
2. Se `messageCount % 10 === 0`, faz enqueue de um job `profiling`.
3. Carrega o `Profile` atual.
4. Carrega as últimas 10 mensagens do chat.
5. Recolhe o desempenho em perguntas avaliadas que aconteceu dentro dessa mesma janela recente.
6. Pede ao modelo de profiling um profile atualizado do aluno.
7. Se a confidence devolvida for inferior a 50, descarta a atualização.
8. Limita alterações de global level a no máximo 1 nível.
9. Atualiza `Profile`.
10. Insere um snapshot em `ProfileHistory`.

Relevant files:

- `src/server/services/TaskDispatcher.ts`
- `src/queues/tasks/profiling/send-profiling.ts`
- `src/agents/ProfilingAgent.ts`
- `src/baml/baml_src/profiling_agent.baml`
- `src/db/entities/Profile.ts`
- `src/db/entities/ProfileHistory.ts`

## Profiling Algorithm

O profiling é maioritariamente orientado pelo LLM, mas há rails de segurança rígidos no código e no prompt.

Restrições do prompt:

- usar o nível atual como baseline
- nunca saltar mais de 1 nível
- preferir atualizações conservadoras quando há incerteza
- usar perguntas avaliadas apenas como evidência de apoio
- só preencher topic levels quando a evidência é clara
- evitar tratar uma única resposta como padrão estável

Restrições no código:

- rejeitar atualizações com `confidence < 50`
- rejeitar global levels inválidos fora de `1..5`
- limitar qualquer alteração superior a 1 nível

Significado:

- o LLM propõe
- o código impõe estabilidade

## Profile History Flow

`ProfileHistory` guarda snapshots ao longo do tempo.

Existem duas formas de criar snapshots:

1. Registo do utilizador
   - é inserido um profile inicial por defeito
   - o mesmo estado inicial é inserido no history

2. Atualizações de profiling
   - cada atualização aceite do profile é acrescentada ao history

A API expõe:

- `GET /profile/user/:userId/history`

Relevant files:

- `src/server/routers/auth.ts`
- `src/server/routers/profile.ts`

## How Personalization Is Consumed

O profile é usado diretamente por vários agentes:

- `QuestionAgent`
- `ExplanationAgent`
- `GraderAgent`
- `HintAgent`
- `SocialAgent`

A long-term semantic memory é atualmente usada de forma mais explícita por:

- `ExplanationAgent`

Assim, a arquitetura separa:

- profile = modelo estruturado do aluno
- memory = factos não estruturados, mas duráveis, derivados da conversa

## Maintenance Flow

Existe também um script de backfill para reconstruir o índice vetorial de memory.

O que faz:

- garantir que a coleção de memory em Qdrant existe
- paginar todos os `MemoryEpisode`
- fazer embed e upsert deles
- paginar todos os `MemoryItem`
- fazer embed e upsert deles

Casos de uso:

- recriação da coleção
- migração
- recuperação de corrupção do índice

Relevant file:

- `src/scripts/memoryBackfill.ts`

## Mental Model

Se quiseres a forma mais simples de pensar neste subsistema:

- recent messages = working memory
- memory episodes = blocos comprimidos de conversa
- memory items = factos duráveis que vale a pena reutilizar mais tarde
- retention policy = lógica de esquecimento e revisão
- profile = modelo estruturado do aluno
- profile history = série temporal de snapshots do profile

## Summary

A stack de personalização funciona assim:

1. O chat acontece.
2. Uma janela de contexto recente é usada imediatamente.
3. As conversas são destiladas em long-term memory.
4. A long-term memory é embebida e guardada.
5. A explanation recupera e faz reranking da memória usando similaridade semântica mais heurísticas.
6. As memórias recuperadas são reforçadas pelo uso.
7. Um job horário de review enfraquece ou arquiva memórias antigas.
8. A cada 10 mensagens, o profiling atualiza o modelo estruturado do aluno e guarda um snapshot no history.
