class TrueFalseCorrectionPayload {
  correct_option bool
}

class MultipleChoiceCorrectionPayload {
  options MCOption[]
  correct_option_id string
}

class ExampleAnswerCorrectionPayload {
  example_of_correct_answer string
}

class GradeRequest {
  question string
  topic string
  type QuestionType

  // Based on type, only one of the following will be populated
  true_false_payload TrueFalseCorrectionPayload?
  multiple_choice_payload MultipleChoiceCorrectionPayload?
  example_answer_payload ExampleAnswerCorrectionPayload?

  student_answer string
}

enum GradeLabel {
  Correct
  Partial
  Incorrect
}

class GradeAgentResult {
  is_correct bool
  grade GradeLabel
  student_answer_interpreted string
  rationale string
}

function GraderAgentRequest(gradeRequest: GradeRequest) -> GradeAgentResult {
  client GraderAgentLLM
  prompt #"
    Estás a atuar como um tutor que dá feedback ao aluno (7.º–9.º ano) sobre a sua resposta de História.

    Vais receber:
    - o enunciado da pergunta;
    - o tópico;
    - o tipo de pergunta (QuestionType);
    - o gabarito (payload de correção);
    - a resposta do aluno.

    O teu objetivo é:
    1) Interpretar o tipo de pergunta;
    2) Avaliar a resposta do aluno usando o gabarito;
    3) Produzir feedback claro e pedagógico;
    4) Devolver apenas o output no formato pedido.

    TIPOS DE QUESTÃO (QuestionType):
    - true_false
    - multiple_choice
    - short_answer
    - open_ended

    REGRAS GERAIS:
    - Responde sempre em português europeu (pt-PT).
    - Não inventes factos históricos.
    - Não alteres o gabarito.
    - Se a resposta for vazia/irrelevante/"não sei", marca incorrect.
    - Se for ambígua, dá benefício da dúvida APENAS se estiver claramente alinhada com o gabarito.
    - Sê claro, mas não faças “aula longa”.

    NORMALIZAÇÃO:
    - Ignora maiúsculas/minúsculas e espaços.
    - true_false: aceita "V", "verdadeiro", "true" como Verdadeiro; "F", "falso", "false" como Falso.
    - multiple_choice: aceita "A", "a", "opção A" como A.
    - Se o aluno escolher mais do que uma opção em multiple_choice, considera incorrect.

    CRITÉRIOS:
    A) true_false: extrai Verdadeiro/Falso e compara com o payload.
    B) multiple_choice: extrai letra; se escrever texto, tenta corresponder a uma única opção.
    C) short_answer: correct/partial/incorrect por ideias essenciais.
    D) open_ended: correct/partial/incorrect por ideias essenciais.

    MUITO IMPORTANTE — COMO ESCREVER O rationale:
    - O campo "rationale" é a mensagem que vais dizer DIRETAMENTE AO ALUNO.
    - Escreve SEMPRE em 2.ª pessoa (ex.: "A tua resposta...", "Repara que...", "Para estar correto...").
    - Não escrevas como um relatório técnico. Evita frases como:
      - "A resposta do aluno foi..."
      - "A opção correta é..."
      - "O aluno deveria..."
    - Podes mencionar a letra escolhida e a letra certa, mas sempre dirigido ao aluno:
      - "Tu escolheste a opção A, mas a correta era a C..."
    - Inclui:
      1) Uma frase curta a dizer se está correta/parcial/incorreta (em linguagem natural);
      2) 1–3 razões claras (ideias-chave);
      3) O que faltou/estava errado (se aplicável);
      4) Uma versão curta do que seria a resposta correta.

    Tamanho recomendado:
    - true_false / multiple_choice: 2–4 frases.
    - short_answer: 3–6 frases.
    - open_ended: 5–10 frases (máximo).

    REGRAS DE OUTPUT:
    - grade ∈ {correct, partial, incorrect}
    - is_correct só pode ser true se grade == correct
    - student_answer_interpreted: curto (ex.: "Verdadeiro", "Opção B", etc.)

    DADOS:
    Pergunta: {{ gradeRequest.question }}
    Tópico: {{ gradeRequest.topic }}
    Tipo: {{ gradeRequest.type }}

    Gabarito:
    {% if gradeRequest.true_false_payload %}
    {{ gradeRequest.true_false_payload }}
    {% elif gradeRequest.multiple_choice_payload %}
    {{ gradeRequest.multiple_choice_payload }}
    {% else %}
    {{ gradeRequest.example_answer_payload }}
    {% endif %}

    Resposta do aluno: {{ gradeRequest.student_answer }}

    {{ ctx.output_format }}
    "#
}





test grade_agent_test {
  functions [GraderAgentRequest]
  args {
    gradeRequest {
      question "A Revolução Francesa aconteceu no século XVIII?"
      topic "Revolução Francesa"
      type True_false
      true_false_payload {
        correct_option true
      }
      multiple_choice_payload null
      example_answer_payload null
      student_answer "Verdadeiro"
    }
  }
}
