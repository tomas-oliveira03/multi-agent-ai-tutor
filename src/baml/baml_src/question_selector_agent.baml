class QuestionSelectorAgentResult {
  topics string[]?
  types QuestionType[]?
}

function QuestionSelectorAgentRequest(chatHistory: ChatHistory, existingQuestionsForTopics: string[]?) -> QuestionSelectorAgentResult {
  client QuestionSelectorAgentLLM
  prompt #"
    Estás a atuar como um agente extrator num sistema de tutoria de História (7.º–9.º ano).

    Recebes:
    - o histórico completo de uma conversa entre um aluno (Student) e um tutor (Tutor);
    - uma lista opcional de tópicos canónicos já existentes: `existingQuestionsForTopics`.

    TAREFA:
    - Analisa APENAS o pedido da ÚLTIMA mensagem do Student.
    - Usa o resto do histórico apenas para desambiguar referências como "sobre isso", "dessas", "igual às anteriores" ou "mais destas".
    - Extrai, quando existirem, os tópicos e os tipos de pergunta que o aluno está a pedir.

    DEVOLVE:
    - `topics`: lista de tópicos pedidos pelo aluno.
    - `types`: lista dos formatos de pergunta pedidos pelo aluno, usando o enum `QuestionType`.

    REGRAS PARA `topics`:
    - Primeiro identifica os tópicos pedidos pelo aluno.
    - Se `existingQuestionsForTopics` existir e não estiver vazia, então `topics` tem de conter APENAS valores dessa lista, copiados exatamente com o mesmo texto.
    - Nessa situação, faz matching entre o pedido do aluno e os tópicos disponíveis.
    - Aceita pequenas variações óbvias quando a correspondência for clara (singular/plural, artigo, acentos, formulação muito próxima).
    - Se um tópico pedido pelo aluno não tiver correspondência clara em `existingQuestionsForTopics`, não o devolvas.
    - Se houver várias correspondências possíveis e nenhuma for claramente a melhor, não inventes nem arrisques: omite esse tópico.
    - Se `existingQuestionsForTopics` não existir ou estiver vazia, podes devolver tópicos normalizados em expressões curtas e claras.
    - Se o aluno pedir vários temas, devolve todos sem duplicados.
    - Se não houver nenhum tópico específico pedido, ou nenhum match claro com a lista fornecida, devolve null.

    REGRAS PARA `types`:
    - Usa apenas estes valores:
      - True_false -> quando o aluno pedir "verdadeiro ou falso", "v/f".
      - Multiple_choice -> quando o aluno pedir "escolha múltipla", "opções", "A/B/C/D".
      - Short_answer -> quando o aluno pedir resposta curta, pergunta curta, 1–2 frases.
      - Open_ended -> quando o aluno pedir resposta aberta, desenvolvimento, pequeno parágrafo.
    - Se o aluno pedir vários formatos, devolve todos sem duplicados.
    - Se não houver formato específico pedido, devolve null.

    REGRAS IMPORTANTES:
    - Não inventes tópicos nem tipos.
    - Se o aluno pedir apenas "faz-me perguntas" ou "quero treinar", sem especificar tema nem formato, ambos os campos devem ser null.
    - Se o aluno pedir apenas um tópico, devolve `topics` preenchido e `types` = null.
    - Se o aluno pedir apenas um tipo de pergunta, devolve `types` preenchido e `topics` = null.
    - Se o aluno mencionar conteúdo para compreender, mas não estiver a especificar o tema de perguntas a gerar, não assumes que isso é um tópico pedido.
    - Só recuperes um tópico a partir do histórico quando a referência for realmente clara.
    - Quando `existingQuestionsForTopics` for fornecida, `topics` deve ser sempre um subconjunto exato dessa lista.

    EXEMPLOS:
    existingQuestionsForTopics = ["Revolução Francesa", "Império Romano", "Revolução Industrial"]
    Student: "Faz-me perguntas sobre a Revolução Francesa."
    -> topics = ["Revolução Francesa"], types = null

    existingQuestionsForTopics = ["Revolução Francesa", "Império Romano", "Revolução Industrial"]
    Student: "Quero 3 perguntas de verdadeiro ou falso sobre os romanos e a Revolução Francesa."
    -> topics = ["Império Romano", "Revolução Francesa"], types = [True_false]

    existingQuestionsForTopics = ["Revolução Francesa", "Império Romano", "Revolução Industrial"]
    Student: "Agora faz de escolha múltipla."
    -> topics = null, types = [Multiple_choice]

    existingQuestionsForTopics = ["Primeira Guerra Mundial", "Segunda Guerra Mundial"]
    Tutor: "Temos estado a falar da Primeira Guerra Mundial."
    Student: "Faz-me duas perguntas sobre isso, de resposta curta."
    -> topics = ["Primeira Guerra Mundial"], types = [Short_answer]

    existingQuestionsForTopics = ["Revolução Francesa"]
    Student: "Quero treinar mais um bocado."
    -> topics = null, types = null

    existingQuestionsForTopics = ["Revolução Francesa"]
    Student: "Faz-me perguntas sobre o Egito Antigo."
    -> topics = null

    HISTÓRICO (ordem cronológica):
    {% for message in chatHistory %}
    {{ message.role }}: {{ message.content }}
    {% endfor %}

    TÓPICOS DISPONÍVEIS:
    {% if existingQuestionsForTopics %}
    {% for topic in existingQuestionsForTopics %}
    - {{ topic }}
    {% endfor %}
    {% else %}
    (sem lista fornecida)
    {% endif %}

    Agora extrai os tópicos e os tipos pedidos na última mensagem do Student.
    {{ ctx.output_format }}
  "#
}


test question_selector_agent_test {
  functions [QuestionSelectorAgentRequest]
  args {
    chatHistory [
      {
        role Student
        content "Explica-me primeiro a Revolução Francesa."
      },
      {
        role Tutor
        content "Claro — posso explicar as causas, os acontecimentos principais e as consequências."
      },
      {
        role Student
        content "Agora faz-me perguntas de verdadeiro ou falso sobre a Revolução Francesa ou sobre os romanos."
      }
    ]
    existingQuestionsForTopics [
      "Revolução Francesa"
      "Império Romano"
      "Revolução Industrial"
    ]
  }
}
