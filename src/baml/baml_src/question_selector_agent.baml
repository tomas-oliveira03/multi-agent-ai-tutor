enum RequestedItemsStatus {
  Matched
  Any
  NotSupported
}

class QuestionSelectorAgentResult {
  topic_status RequestedItemsStatus
  topics string[]?
  
  type_status RequestedItemsStatus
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
    - `topic_status`: estado do pedido relativo a tópicos.
    - `topics`: lista de tópicos pedidos pelo aluno.
    - `type_status`: estado do pedido relativo a tipos de pergunta.
    - `types`: lista dos formatos de pergunta pedidos pelo aluno, usando o enum `QuestionType`.

    SIGNIFICADO DOS ESTADOS (`RequestedItemsStatus`):
    - Any -> o aluno está a pedir perguntas, mas aceita qualquer valor nesta dimensão.
      Exemplos:
      - "faz-me perguntas" -> topic_status = Any, type_status = Any
      - "faz-me perguntas sobre a Revolução Francesa" -> topic_status = Matched, type_status = Any
      - "faz-me perguntas de escolha múltipla" -> topic_status = Any, type_status = Matched
    - Matched -> o aluno pediu valores específicos nesta dimensão e pelo menos um deles é suportado/matchado.
    - NotSupported -> o aluno pediu valores específicos nesta dimensão, mas nenhum é suportado/matchado.

    REGRAS PARA `topics`:
    - Primeiro identifica os tópicos pedidos pelo aluno.
    - Se `existingQuestionsForTopics` existir e não estiver vazia, então `topics` tem de conter APENAS valores dessa lista, copiados exatamente com o mesmo texto.
    - Nessa situação, faz matching entre o pedido do aluno e os tópicos disponíveis.
    - Aceita pequenas variações óbvias quando a correspondência for clara (singular/plural, artigo, acentos, formulação muito próxima).
    - Se um tópico pedido pelo aluno não tiver correspondência clara em `existingQuestionsForTopics`, não o devolvas.
    - Se houver várias correspondências possíveis e nenhuma for claramente a melhor, não inventes nem arrisques: omite esse tópico.
    - Se `existingQuestionsForTopics` não existir ou estiver vazia, podes devolver tópicos normalizados em expressões curtas e claras.
    - Se o aluno pedir vários temas, devolve todos sem duplicados.
    - `topics` só deve conter os tópicos suportados/matchados.
    - Se o aluno pedir qualquer tópico ("qualquer tema", "tanto faz o tema", "surpreende-me com um tema"), então `topic_status = Any` e `topics = null`.
    - Se o aluno pedir tópicos específicos e pelo menos um fizer match, então `topic_status = Matched`.
    - Se o aluno pedir vários tópicos específicos e só alguns fizerem match, continua a ser `topic_status = Matched`; devolve apenas os que tiveram match.
    - Se o aluno pedir tópicos específicos e nenhum fizer match claro com a lista fornecida, então `topic_status = NotSupported` e `topics = null`.
    - Se o aluno estiver a pedir perguntas mas não especificar tópico, então `topic_status = Any` e `topics = null`.

    REGRAS PARA `types`:
    - Usa apenas estes valores:
      - True_false -> quando o aluno pedir "verdadeiro ou falso", "v/f".
      - Multiple_choice -> quando o aluno pedir "escolha múltipla", "opções", "A/B/C/D".
      - Short_answer -> quando o aluno pedir resposta curta, pergunta curta, 1–2 frases.
      - Open_ended -> quando o aluno pedir resposta aberta, desenvolvimento, pequeno parágrafo.
    - `types` só deve conter tipos suportados.
    - Se o aluno pedir formatos específicos e pelo menos um for suportado, então `type_status = Matched`.
    - Se o aluno pedir vários formatos e apenas alguns forem suportados, continua a ser `type_status = Matched`; devolve apenas os suportados.
    - Se o aluno pedir apenas formatos não suportados, então `type_status = NotSupported` e `types = null`.
    - Se o aluno estiver a pedir perguntas mas não especificar formato, então `type_status = Any` e `types = null`.

    REGRAS IMPORTANTES:
    - Não inventes tópicos nem tipos.
    - Se o aluno pedir apenas "faz-me perguntas" ou "quero treinar", então `topic_status = Any`, `topics = null`, `type_status = Any`, `types = null`.
    - Se o aluno pedir apenas um tópico suportado, devolve `topic_status = Matched`, `topics` preenchido, `type_status = Any`, `types = null`.
    - Se o aluno pedir apenas um tipo de pergunta suportado, devolve `type_status = Matched`, `types` preenchido, `topic_status = Any`, `topics = null`.
    - Se o aluno mencionar conteúdo para compreender, mas não estiver a especificar o tema de perguntas a gerar, não assumes que isso é um tópico pedido.
    - Só recuperes um tópico a partir do histórico quando a referência for realmente clara.
    - Quando `existingQuestionsForTopics` for fornecida, `topics` deve ser sempre um subconjunto exato dessa lista.
    - Assume que este agente é usado para pedidos de perguntas/exercícios; por isso não uses estados além de `Matched`, `Any` e `NotSupported`.

    EXEMPLOS:
    existingQuestionsForTopics = ["Revolução Francesa", "Império Romano", "Revolução Industrial"]
    Student: "Faz-me perguntas sobre a Revolução Francesa."
    -> topic_status = Matched, topics = ["Revolução Francesa"], type_status = Any, types = null

    existingQuestionsForTopics = ["Revolução Francesa", "Império Romano", "Revolução Industrial"]
    Student: "Quero 3 perguntas de verdadeiro ou falso sobre os romanos e a Revolução Francesa."
    -> topic_status = Matched, topics = ["Império Romano", "Revolução Francesa"], type_status = Matched, types = [True_false]

    existingQuestionsForTopics = ["Revolução Francesa", "Império Romano", "Revolução Industrial"]
    Student: "Agora faz de escolha múltipla."
    -> topic_status = Any, topics = null, type_status = Matched, types = [Multiple_choice]

    existingQuestionsForTopics = ["Primeira Guerra Mundial", "Segunda Guerra Mundial"]
    Tutor: "Temos estado a falar da Primeira Guerra Mundial."
    Student: "Faz-me duas perguntas sobre isso, de resposta curta."
    -> topic_status = Matched, topics = ["Primeira Guerra Mundial"], type_status = Matched, types = [Short_answer]

    existingQuestionsForTopics = ["Revolução Francesa"]
    Student: "Quero treinar mais um bocado."
    -> topic_status = Any, topics = null, type_status = Any, types = null

    existingQuestionsForTopics = ["Revolução Francesa"]
    Student: "Faz-me perguntas sobre o Egito Antigo."
    -> topic_status = NotSupported, topics = null, type_status = Any, types = null

    existingQuestionsForTopics = ["Revolução Francesa", "Império Romano"]
    Student: "Faz-me perguntas sobre os romanos e o Egito Antigo."
    -> topic_status = Matched, topics = ["Império Romano"], type_status = Any, types = null

    existingQuestionsForTopics = ["Revolução Francesa"]
    Student: "Faz-me perguntas de completar espaços."
    -> topic_status = Any, topics = null, type_status = NotSupported, types = null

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
