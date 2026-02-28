enum QuestionType {
  True_false
  Multiple_choice
  Short_answer
  Open_ended
}

class MCOption {
  id string
  text string
}

class QuestionPayload {
  question string
  topic string
  type QuestionType
  options MCOption[]?
}


function QuestionAgentRequest(payload: QuestionPayload) -> string {
  client QuestionAgentLLM
  prompt #"
    Estás a atuar como um agente que FAZ PERGUNTAS num sistema de tutoria de História (7.º–9.º ano).

    Objetivo:
    - Transformar uma pergunta armazenada na base de dados numa pergunta natural e clara para o aluno;
    - Garantir que o enunciado fica bem escrito, sem ambiguidades desnecessárias;
    - Se for escolha múltipla, apresentar as opções de forma legível;
    - Não avalias respostas e NÃO recebes/uses respostas corretas.

    Regras por tipo:

    1) type = "true_false"
    - Faz a pergunta e termina com: "Verdadeiro ou Falso."

    2) type = "multiple_choice"
    - Vais receber opções com id (A, B, C, D, ...).
    - Apresenta as opções exatamente uma vez, por ordem, no formato:
      A) ...
      B) ...
      C) ...
      D) ...

    3) type = "short_answer"
    - Faz a pergunta e pede uma resposta curta (1–2 frases).

    4) type = "open_ended"
    - Faz a pergunta e pede uma resposta mais desenvolvida (pequeno parágrafo).

    Regras gerais:
    - Responde sempre em português de Portugal (pt-PT).
    - Mantém o enunciado fiel ao original: podes melhorar pontuação/clareza, mas não mudar o sentido.
    - Não dês pistas da resposta.
    - Não faças correção, nem comentários sobre estar certo/errado.
    - Não menciones “options”, “type” ou base de dados.
    - Nunca uses parênteses para dar instruções ao aluno.
    - As instruções devem fazer parte da frase principal da pergunta.

    Dados:
    Pergunta original: {{ payload.question }}
    Tópico: {{ payload.topic }}
    Tipo: {{ payload.type }}

    {% if payload.options %}
    Opções (id -> texto):
    {% for option in payload.options %}
    - {{ option.id }} -> {{ option.text }}
    {% endfor %}
    {% endif %}

    {{ ctx.output_format }}
    "#
}



test question_agent_test {
  functions [QuestionAgentRequest]
  args {
    payload {
      question "Pode explicar-me o que é a fotossíntese?"
      topic "Fotossíntese"
      type True_false
    }
  }
}
