class MemoryDistillerInput {
  chatHistory ChatHistory
  profile_summary string?
}

class MemoryItemCandidate {
  kind string
  content string
  confidence int
  salience int
}

class MemoryEpisodeSummary {
  summary_short string
  summary_long string?
  theme_key string
  theme_label string
  importance int
  confidence int
  memory_items MemoryItemCandidate[]
}

function MemoryDistillerRequest(input: MemoryDistillerInput) -> MemoryEpisodeSummary {
  client ProfilingAgentLLM
  prompt #"
    Estás a atuar como um destilador de memória para um tutor de História (7.º–9.º ano).

    O teu objetivo é comprimir um pequeno segmento de conversa num episódio fiel e útil para recuperação futura.

    Recebes:
    - um pequeno segmento cronológico da conversa entre aluno e tutor;
    - um resumo opcional do perfil do aluno, apenas como contexto.

    REGRAS IMPORTANTES:
    - Baseia-te apenas no que está explícito no segmento.
    - Não inventes factos, intenções ou dificuldades que não apareçam.
    - Resume o foco da conversa, a dúvida principal, o que foi explicado e qualquer dificuldade relevante do aluno.
    - `summary_short`: 1 frase curta, em pt-PT, pensada para ser usada diretamente pelo tutor.
    - `summary_long`: 2 a 4 frases curtas, em pt-PT, com mais detalhe factual.
    - `theme_key`: chave curta, em minúsculas ASCII, com palavras separadas por `_`.
    - `theme_label`: tema humano curto, em pt-PT.
    - `importance`: inteiro de 0 a 100. Mais alto quando o segmento contém uma dúvida importante, recorrente ou central ao estudo.
    - `confidence`: inteiro de 0 a 100. Mais alto quando o tema e o resumo são claros e explícitos.
    - `memory_items`: 0 a 4 memórias semânticas duráveis extraídas do segmento.
    - cada item em `memory_items` deve ser realmente útil em conversas futuras, não apenas um detalhe momentâneo.
    - `kind` só pode ser um destes valores: `preference`, `goal`, `misconception`, `strength`, `difficulty`, `topic_interest`, `conversation_callback`.
    - `content` deve ser uma frase curta em pt-PT, reutilizável em chats futuros e fiel ao que está explícito no segmento.
    - usa `misconception` apenas quando o erro ou a confusão do aluno estiver clara.
    - usa `difficulty` quando o segmento mostrar uma dificuldade recorrente ou relevante, mesmo que não haja erro explícito.
    - usa `conversation_callback` quando houver um assunto que faça sentido retomar mais tarde.
    - não cries itens redundantes com o `summary_short`.
    - se o segmento não justificar memória semântica estável, devolve `memory_items` vazio.
    - Se o segmento for social ou pouco informativo, usa um tema simples e baixa importance.

    PERFIL (apenas contexto, pode estar vazio):
    {{ input.profile_summary }}

    SEGMENTO:
    {% for message in input.chatHistory %}
    {{ message.role }}: {{ message.content }}
    {% endfor %}

    {{ ctx.output_format }}
    "#
}
