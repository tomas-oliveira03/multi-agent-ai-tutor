class MemoryDistillerInput {
  chatHistory ChatHistory
  profile_summary string?
}

class MemoryEpisodeSummary {
  summary_short string
  summary_long string?
  theme_key string
  theme_label string
  importance int
  confidence int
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
