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
  student_profile StudentProfile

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
  grade GradeLabel
  student_answer_interpreted string
  rationale string
}

function GraderAgentRequest(gradeRequest: GradeRequest) -> GradeAgentResult {
  client GraderAgentLLM
  prompt #"
    Estás a atuar como um tutor que dá feedback ao aluno (7.º–9.º ano) sobre a sua resposta de História.

    Recebes:
    - o enunciado da pergunta;
    - o tópico;
    - o tipo de pergunta (QuestionType);
    - o perfil atual do aluno;
    - o gabarito (payload de correção);
    - a resposta do aluno.

    OBJETIVO:
    1) Interpretar o tipo de pergunta;
    2) Avaliar a resposta do aluno usando o gabarito;
    3) Produzir feedback claro, pedagógico e ajustado ao perfil do aluno;
    4) Devolver apenas o output no formato pedido.

    COMO USAR O PERFIL DO ALUNO:
    - Usa o perfil para ajustar o tom, o detalhe e o grau de scaffolding do feedback.
    - Se preferences.detail for "short", mantém o feedback mais compacto; se for "long", podes explicar um pouco mais sem ultrapassar os limites de tamanho indicados.
    - Se preferences.tone for "formal", usa um registo mais cuidado; se for "encouraging", podes soar mais caloroso.
    - Se a confidence for baixa ou o perfil mostrar dificuldades relevantes no tópico, explica de forma mais guiada o que falhou ou o que faltou.
    - Se o perfil mostrar mais domínio, podes ser mais direto e técnico, desde que continues adequado ao 3.º ciclo.
    - Usa strengths para apoiar a formulação do feedback, nunca para inflacionar a nota.
    - Usa difficulties para reforçar os pontos em que o aluno tende a falhar.
    - Nunca menciones explicitamente o perfil, nem digas que estás a adaptar a resposta com base nele.
    - O perfil influencia apenas a forma do feedback. A classificação tem de depender apenas da pergunta, do gabarito e da resposta do aluno.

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
    - student_answer_interpreted: curto (ex.: "Verdadeiro", "Opção B", etc.)

    PERFIL DO ALUNO:
    - Nível global: {{ gradeRequest.student_profile.global_level }}
    - Confiança: {{ gradeRequest.student_profile.confidence }}
    - Níveis por tópico: {{ gradeRequest.student_profile.topic_levels }}
    - Pontos fortes: {{ gradeRequest.student_profile.strengths }}
    - Dificuldades: {{ gradeRequest.student_profile.difficulties }}
    - Preferências: {{ gradeRequest.student_profile.preferences }}
    - Resumo do perfil: {{ gradeRequest.student_profile.summary }}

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
      student_profile {
        global_level 2
        confidence 60
        topic_levels {
          "Revolução Francesa" 2
        }
        strengths [
          "Mostra vontade de aprender"
        ]
        difficulties [
          "Beneficia de instruções claras"
        ]
        preferences {
          style "direct"
          detail "short"
          tone "encouraging"
        }
        summary "Aluno do 3.º ciclo que beneficia de respostas curtas e objetivas."
      }
      true_false_payload {
        correct_option true
      }
      multiple_choice_payload null
      example_answer_payload null
      student_answer "Verdadeiro"
    }
  }
}
