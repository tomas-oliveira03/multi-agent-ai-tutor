# How Memory Works

This project uses memory in layers instead of treating a whole chat as one giant transcript.

## 1. Short-term memory

Each agent can read a small window of recent messages from the `Message` table.

That is the immediate conversation context:

- `ExplanationAgent` gets recent chat history
- `OrchestratorAgent` gets recent chat history
- `HintAgent`, `SocialAgent`, and `ProfilingAgent` do the same with their own limits

This is the most exact form of memory because it is just raw messages.

## 2. Profile memory

The project also keeps a persistent `Profile` for each student.

That profile stores things like:

- overall level
- confidence
- topic levels
- strengths
- difficulties
- preferred style, detail, and tone
- a summary of the student

This is updated by `ProfilingAgent`, so the system can adapt future answers to the student instead of always responding in a generic way.

## 3. Episodic and semantic memory

There is also a longer-term memory pipeline that compresses conversations after they happen.

It uses three main tables:

- `memory_checkpoint`
- `memory_episode`
- `memory_item`

### `memory_checkpoint`

This keeps track of how far a chat has already been processed.

So when new messages arrive, the system knows where to continue instead of reprocessing the whole conversation.

### `memory_episode`

This stores summarized chunks of past conversation.

Think of it as:

- what that part of the chat was about
- what was explained
- what the student seemed to struggle with

So instead of replaying old messages, the system can remember past discussion in compressed form.

### `memory_item`

This stores more durable facts extracted from episodes.

Examples of the kind of thing it can store:

- a recurring difficulty
- a misconception
- a preference
- a goal
- an interest in a topic
- something worth returning to later

This is the part that acts most like semantic memory.

## 4. When long-term memory is created

After a student sends a message:

1. the student message is saved
2. the system generates the tutor reply
3. the tutor reply is saved
4. a background memory consolidation job is queued

That background job reads any unprocessed messages for the chat, sends them to the memory distiller, and saves:

- one summarized episode
- zero or more durable memory items
- an updated checkpoint

This means long-term memory is built asynchronously, not during the main reply path.

## 5. How the explanation agent uses memory

When `ExplanationAgent` answers, it combines several sources:

- recent chat history
- the student profile
- relevant semantic memories from `memory_item`
- relevant episodic summaries from `memory_episode`
- RAG/context chunks for factual support

So the explanation agent is not working from the last message alone.

It can use:

- who the student seems to be
- what has happened in previous conversations
- what the student often struggles with
- what was discussed before on similar topics

## 6. Overall idea

In simple terms:

- raw recent messages = short-term memory
- `Profile` = durable student model
- `memory_episode` = compressed past conversation
- `memory_item` = reusable long-term facts

That gives the project a memory system that is already more advanced than a basic chat app.

It is not just storing messages.
It is trying to remember the student in a structured way.
