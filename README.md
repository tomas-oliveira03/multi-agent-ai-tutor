<div align="center">

# Multi-Agent System for Adaptive Tutoring

**with Contextual Retrieval and Persistent Memory**

An intelligent tutor for Portuguese History that explains, asks, corrects and remembers.

![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-BullMQ-DC382D?logo=redis&logoColor=white)
![Qdrant](https://img.shields.io/badge/Qdrant-vectors-DC244C)

**[Read the thesis](Thesis.pdf)** · **[Backend](backend/README.md)** · **[Frontend](frontend/README.md)** · **[Quick start](#quick-start)**

<img src="assets/interface-chat.png" alt="TutorApp conversation in which the tutor explains who D. Afonso Henriques was" width="900">

</div>

## About

This repository contains the software and evaluation data of the MSc thesis *Multi-Agent System for Adaptive Tutoring with Contextual Retrieval and Persistent Memory*, by **Tomás Barbosa Oliveira**, University of Minho.

A single general-purpose chatbot can answer questions, but tutoring also requires choosing exercises, grading, giving hints and following a learner over time. This project divides that work between specialised agents coordinated by an orchestrator. The thesis asks:

> How can a multi-agent architecture integrating contextual information retrieval mechanisms and LLMs support the development of an ITS capable of providing adaptive, personalized, and grounded pedagogical support?

The prototype targets **Portuguese History in the 7th, 8th and 9th grades** and follows the Design Science Research methodology.

## Contents

- [What it does](#what-it-does)
- [Architecture](#architecture)
- [The agents](#the-agents)
- [Choosing the right question](#choosing-the-right-question)
- [Memory](#memory)
- [Results](#results)
- [Quick start](#quick-start)
- [Repository structure](#repository-structure)
- [Limitations and future work](#limitations-and-future-work)
- [Thesis and citation](#thesis-and-citation)

## What it does

- **Explains** topics using curricular content, at the learner's level and in their preferred style.
- **Asks questions** from a curated bank, chosen according to level, weak topics and history.
- **Grades answers** as correct, partial or incorrect, with feedback.
- **Gives hints** without revealing the solution.
- **Models the learner** and updates that profile as they study.
- **Remembers** goals, difficulties and preferences across conversations.

<table>
<tr>
<td width="50%"><img src="assets/interface-chat-2.png" alt="The tutor asks a multiple-choice question and grades the answer"><br><sub>A question, an answer and immediate feedback</sub></td>
<td width="50%"><img src="assets/statistics.png" alt="Statistics page with strengths, difficulties, level and confidence over time"><br><sub>Learner statistics, shown with simulated history</sub></td>
</tr>
</table>

## Architecture

<p align="center"><img src="assets/architecture.png" alt="System architecture: client, API server, asynchronous worker, PostgreSQL, Redis, Qdrant and external AI services" width="900"></p>

| Component | Role |
| --- | --- |
| **React client** | Conversations, statistics and account |
| **Express API** | Authentication, validation, persistence and WebSockets |
| **Worker** | Runs the agents outside the HTTP request |
| **PostgreSQL** | Source of truth for users, chats, profiles, questions and memories |
| **Redis and BullMQ** | Job queues and revoked tokens |
| **Qdrant** | Vector search over curricular content and learner memories |
| **LLM services** | Agent models, called through typed BAML functions |

Replies can take several seconds, so messages are processed asynchronously. The API saves the message and answers immediately, and the reply is pushed over a WebSocket when it is ready.

<p align="center"><img src="assets/architecture-flow.png" alt="Message flow from client to API, queue, worker, tutoring workflow and WebSocket notification" width="900"></p>

## The agents

<p align="center"><img src="assets/multiagent.png" alt="The Orchestrator routes requests to specialised agents, with background and offline agents shown separately" width="900"></p>

| Agent | What it does | Model |
| --- | --- | --- |
| **Orchestrator** | Identifies the intent and chooses the route | `ministral-3:14b` |
| **Explanation** | Explains and rephrases content | `gpt-4o` |
| **Question Selector** | Interprets the requested topic and type | `gpt-4o` |
| **Question** | Presents the selected question | `gpt-4o` |
| **Grader** | Evaluates answers and gives feedback | `gpt-4o` |
| **Hint** | Guides without giving the answer | `gpt-4o` |
| **Social** | Handles greetings and small talk | `gpt-4o` |
| **Preview** | Titles the conversation | `gpt-4.1-nano` |
| **Profiling** | Updates the learner profile every 10 messages | `gpt-4o` |
| **Memory Distiller** | Extracts long-term memories | `gpt-4o` |
| **Question Analyzer** | Labels difficulty and Bloom level offline | `gpt-4o` |

Four principles coordinate them: routing is centralised, agents communicate through shared state, each agent receives only the context it needs, and slow learning tasks run separately from the conversation.

<details>
<summary><strong>See inside each agent</strong></summary>
<br>

| | |
| --- | --- |
| <img src="assets/agent-orchestrator.png" alt="Orchestrator Agent inputs, steps and outputs"> | <img src="assets/agent-explanation.png" alt="Explanation Agent inputs, steps and outputs"> |
| <img src="assets/agent-question-selector.png" alt="Question Selector Agent inputs, steps and outputs"> | <img src="assets/agent-question.png" alt="Question Agent inputs, steps and outputs"> |
| <img src="assets/agent-grader.png" alt="Grader Agent inputs, steps and outputs"> | <img src="assets/agent-hint.png" alt="Hint Agent inputs, steps and outputs"> |
| <img src="assets/agent-social.png" alt="Social Agent inputs, steps and outputs"> | <img src="assets/agent-preview.png" alt="Preview Agent inputs, steps and outputs"> |
| <img src="assets/agent-profiling.png" alt="Profiling Agent inputs, steps and outputs"> | <img src="assets/agent-memory-distiller.png" alt="Memory Distiller Agent inputs, steps and outputs"> |
| <img src="assets/agent-question-analyzer.png" alt="Question Analyzer Agent inputs, steps and outputs"> | |

</details>

## Choosing the right question

The tutor does not invent exercises. An agent interprets the request, and a deterministic algorithm then ranks the stored questions. It favours unseen questions and weak topics, matches difficulty to level, spaces out repetition, and draws from the five best candidates.

<p align="center"><img src="assets/agent-question-algorithm.png" alt="Question selection algorithm in eight steps, from filters to weighted random choice" width="760"></p>

The scoring rules are in the [backend documentation](backend/README.md#question-selection).

## Memory

The tutor combines four kinds of context: recent messages, the state of the current question, the learner profile and long-term memory.

<p align="center"><img src="assets/memory-context.png" alt="Short-term context, active interaction state, learner profile and long-term memory" width="760"></p>

Long-term memory has its own life cycle. Conversations are distilled into episodes and durable facts, the most useful ones are retrieved for each request, and memories that stop being useful fade and are archived.

<details>
<summary><strong>How memories are stored</strong></summary>
<p align="center"><img src="assets/memory-storage.png" alt="Memory storage workflow" width="760"></p>
</details>

<details>
<summary><strong>How memories are retrieved</strong></summary>
<p align="center"><img src="assets/memory-retrieval.png" alt="Memory retrieval and ranking workflow" width="760"></p>
</details>

<details>
<summary><strong>How memories are reinforced, weakened and archived</strong></summary>
<p align="center"><img src="assets/memory-retention.png" alt="Memory retention and review workflow" width="760"></p>
</details>

## Results

Seven models were compared as candidates for the agents. The Orchestrator was tested on 140 scenarios and the other agents on 20 each. Open-ended replies were scored from 1 to 5 by two LLM judges, `gpt-5.4` and `claude-sonnet-4-6`.

| Agent | Selected model | Quality | Mean latency |
| --- | --- | --- | ---: |
| Orchestrator | `ministral-3:14b` | 97.14% accuracy | 0.33 s |
| Explanation | `gpt-4o` | 4.42 / 5 | 4.46 s |
| Question Selector | `gpt-4o` | 95% exact match | 1.18 s |
| Question | `gpt-4o` | 4.50 / 5 | 1.86 s |
| Grader | `gpt-4o` | 95% accuracy, 4.85 / 5 feedback | 2.36 s |
| Hint | `gpt-4o` | 3.65 / 5 | 1.81 s |
| Social | `gpt-4o` | 4.60 / 5 | 2.63 s |
| Preview | `gpt-4.1-nano` | 3.78 / 5 | 1.30 s |
| Profiling | `gpt-4o` | 4.05 / 5 | 3.21 s |
| Memory Distiller | `gpt-4o` | 4.60 / 5 | 3.57 s |
| Question Analyzer | `gpt-4o` | 55% joint match | 1.53 s |

**Routing.** `ministral-3:14b` matched the accuracy of `gpt-4o` at about a tenth of the latency.

**Memory retrieval.** Across 55 synthetic scenarios, the reranking placed a relevant memory first far more often than vector similarity alone: Precision@1 was 0.941 against 0.176.

**Effect of memory.** In 28 scenarios, `gpt-4o` explanations scored 4.54 with full memory and 4.14 without it, an improvement of about 9.7%.

**Integration.** All 20 workflow scenarios passed, using controlled substitutes for the agents.

<table>
<tr>
<td width="50%"><img src="assets/test-orchestrator.png" alt="Orchestrator confusion matrix, with 136 of 140 requests on the diagonal"><br><sub>Orchestrator: 136 of 140 requests routed correctly</sub></td>
<td width="50%"><img src="assets/test-memory-ranked.png" alt="Precision, recall and MRR for reranking, pure vector and recency"><br><br><img src="assets/test-memory-ablation.png" alt="Explanation scores with full, weak and no memory for five models"><br><sub>Memory retrieval (top) and effect of memory on explanations (bottom)</sub></td>
</tr>
</table>

<details>
<summary><strong>More evaluation charts</strong></summary>
<br>

| | |
| --- | --- |
| **Explanation**<br><img src="assets/test-explanation.png" alt="Explanation scores by model and judge"> | **Question**<br><img src="assets/test-question.png" alt="Question scores by model and judge"> |
| **Grader feedback**<br><img src="assets/test-grader.png" alt="Grader feedback scores by model and judge"> | **Grader labels**<br><img src="assets/test-grader-2.png" alt="Grader confusion matrix"> |
| **Hint**<br><img src="assets/test-hint.png" alt="Hint scores by model and judge"> | **Social**<br><img src="assets/test-social.png" alt="Social scores by model and judge"> |
| **Profiling**<br><img src="assets/test-profiling.png" alt="Profiling scores by model and judge"> | **Memory Distiller**<br><img src="assets/test-memory-distiller.png" alt="Memory Distiller scores by model and judge"> |
| **Preview**<br><img src="assets/test-preview.png" alt="Preview scores by model and judge"> | **Question Selector**<br><img src="assets/test-question-selector-accuracy.png" alt="Question Selector accuracy by model"> |

</details>

These are controlled technical tests. They do not measure learning gains.

## Quick start

You need Node.js 22.12+, Docker with Compose, an OpenAI API key, and an OpenAI-compatible endpoint serving `ministral-3:14b`.

**1. Clone and start the databases**

```bash
git clone https://github.com/tomas-oliveira03/Thesis-Backend.git && cd Thesis-Backend/backend
```

```bash
npm install && docker compose up -d
```

**2. Create `backend/.env`**

```dotenv
OPENAI_API_KEY=your-openai-key
LLM_BASE_URL=https://your-openai-compatible-endpoint/v1
LLM_API_KEY=your-endpoint-key
JWT_SECRET=a-long-random-string
INTERNAL_WEBHOOK_SECRET=another-long-random-string
```

**3. Prepare a new, empty database and load the content**

```bash
npm run typeorm -- schema:sync && npm run typeorm -- migration:run --fake
```

```bash
npm run hydrate:collection && npx ts-node -r tsconfig-paths/register src/scripts/questionsHydration.ts
```

**4. Start the three processes, each in its own terminal from the repository root**

```bash
cd backend && npm run dev:server
```

```bash
cd backend && npm run dev:worker
```

```bash
cd frontend && npm install && npm run dev
```

Open **http://localhost:5173**. The API documentation is at http://localhost:3001/api/docs.

The [backend guide](backend/README.md#getting-started) explains each step and every setting.

## Repository structure

```text
.
├── backend/      API, worker, agents, datasets and evaluation suites
├── frontend/     React web application
├── assets/       Diagrams, screenshots and result charts
├── Thesis.pdf    Full dissertation
├── LICENSE.md    Source code licence
├── LICENSE-CC-BY-NC-SA-4.0.txt    Thesis and image licence
└── README.md
```

| Document | Read it for |
| --- | --- |
| [Backend README](backend/README.md) | Setup, configuration, API, agents, algorithms, data model and evaluations |
| [Frontend README](frontend/README.md) | Setup, pages, real-time flow and structure |
| [Thesis](Thesis.pdf) | Background, design decisions, full evaluation and discussion |

## Limitations and future work

- The system has not been tested with real learners, so its effect on learning is unknown.
- Evaluation sets are small and controlled, and cover one subject.
- The educational dataset has not been independently validated, and the scoring weights are heuristic.
- The software is a local research prototype. See the [known limitations](backend/README.md#known-limitations) before deploying it.

Next steps are studies with learners, dataset validation, other subjects, better handling of conflicting memories, sensitivity analysis and scale tests.

## Thesis and citation

| | |
| --- | --- |
| **Title** | Multi-Agent System for Adaptive Tutoring with Contextual Retrieval and Persistent Memory |
| **Author** | Tomás Barbosa Oliveira |
| **Degree** | MSc in Informatics Engineering |
| **Institution** | School of Engineering, University of Minho |
| **Supervisors** | Paulo Jorge Freitas de Oliveira Novais and Francisco Supino Marcondes |
| **Date** | October 2026 |
| **Document** | [Thesis.pdf](Thesis.pdf) |

```bibtex
@mastersthesis{oliveira2026multiagent,
  author = {Oliveira, Tom{\'a}s Barbosa},
  title  = {Multi-Agent System for Adaptive Tutoring with Contextual Retrieval and Persistent Memory},
  school = {University of Minho, School of Engineering},
  year   = {2026},
  month  = oct
}
```

**Related publication:** *A Multi-Agent Architecture for Distributed Pedagogical Planning: The Design Science Case of Afonsinho*, accepted at DCAI 2026.

### Acknowledgements

Developed at ISLab, University of Minho, with the support of the AMALIA project (measure RE-C05-i08) under the Portuguese Recovery and Resilience Plan (PRR).

### Licence

Copyright © 2026 Tomás Barbosa Oliveira. The author's work in this repository may be used and adapted for non-commercial purposes, under two licences:

| Content | Licence |
| --- | --- |
| Source code in `backend/` and `frontend/` | [PolyForm Noncommercial 1.0.0](LICENSE.md) |
| `Thesis.pdf`, the images in `assets/` and the README files | [CC BY-NC-SA 4.0](LICENSE-CC-BY-NC-SA-4.0.txt) |

The curricular texts and questions in `backend/docs/` come from third-party educational sources and remain subject to their owners' terms. For commercial use, contact the author.
