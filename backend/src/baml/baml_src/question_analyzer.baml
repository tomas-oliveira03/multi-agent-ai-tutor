enum BloomLevel {
    REMEMBER
    UNDERSTAND
    APPLY
    ANALYZE
    EVALUATE
    CREATE
}

class QuestionData {
  question string
  topic string
  type QuestionType

  // Based on type, only one of the following will be populated
  true_false_payload TrueFalseCorrectionPayload?
  multiple_choice_payload MultipleChoiceCorrectionPayload?
  example_answer_payload ExampleAnswerCorrectionPayload?
}


class QuestionAnalyzerResult {
    predicted_bloom_level BloomLevel
    difficulty_level int
}



function QuestionAnalyzerRequest(input: QuestionData) -> QuestionAnalyzerResult {
    client QuestionAnalyzerAgentLLM
    prompt #"
    Atua como um professor universitário especialista em avaliação pedagógica, com profundo conhecimento na Taxonomia de Bloom.
    A tua tarefa é analisar uma pergunta de avaliação e determinar dois valores independentes: o seu Nível de Bloom e o seu Nível de Dificuldade.

    ## TAREFA

    Analisa a pergunta fornecida e devolve:
    1. **Nível de Bloom** — o nível cognitivo que a pergunta exige do estudante.
    2. **Nível de Dificuldade** — quão difícil é a pergunta para um estudante médio da área, numa escala de 0 a 5.

    ---

    ## CRITÉRIOS — NÍVEL DE BLOOM

    Classifica a pergunta num dos seguintes níveis, com base no que a pergunta efetivamente exige ao estudante:

    - **REMEMBER**: Recordar factos, definições ou informações memorizadas. (ex.: «O que é X?», «Qual o ano de Y?»)
    - **UNDERSTAND**: Explicar, resumir ou interpretar um conceito com as próprias palavras. (ex.: «Descreve o funcionamento de X.», «Qual o significado de Y?»)
    - **APPLY**: Usar um conceito ou procedimento numa situação concreta. (ex.: «Calcula X dado Y.», «Aplica a lei Z a este caso.»)
    - **ANALYZE**: Decompor informação, identificar relações, causas ou padrões. (ex.: «Por que razão X acontece?», «Compara X e Y.»)
    - **EVALUATE**: Emitir um juízo crítico fundamentado, defender uma posição ou avaliar a validade de algo. (ex.: «Justifica se X é correto.», «Qual a melhor abordagem e porquê?»)
    - **CREATE**: Construir algo novo — um plano, hipótese ou solução original. (ex.: «Propõe um modelo para X.», «Desenha uma solução para Y.»)

    ---

    ## CRITÉRIOS — NÍVEL DE DIFICULDADE (0–5)

    Avalia a dificuldade considerando: complexidade do raciocínio exigido, especificidade do conhecimento necessário e, no caso de escolha múltipla, o grau de plausibilidade das opções incorretas.

    - **0** — Trivial; qualquer estudante com noções básicas responde corretamente.
    - **1** — Fácil; requer conhecimento elementar da matéria.
    - **2** — Médio-fácil; requer compreensão sólida dos conceitos fundamentais.
    - **3** — Médio; requer aplicação ou análise moderada; algumas opções são plausíveis.
    - **4** — Difícil; requer raciocínio aprofundado ou conhecimento específico; distinções subtis entre opções.
    - **5** — Muito difícil; exige síntese ou avaliação crítica de alto nível; elevado risco de confusão mesmo para estudantes preparados.

    ---

    ## DADOS DA PERGUNTA

    Pergunta: {{ input.question }}
    Tópico: {{ input.topic }}
    Tipo: {{ input.type }}

    Gabarito:
    {% if input.true_false_payload %}
    {{ input.true_false_payload }}
    {% elif input.multiple_choice_payload %}
    {{ input.multiple_choice_payload }}
    {% else %}
    {{ input.example_answer_payload }}
    {% endif %}

    {{ctx.output_format}}
    "#
}

test TestQuestionAnalyzer {
    functions [QuestionAnalyzerRequest]
    args {
        input {
            question: "Quais foram as principais causas da Revolução Francesa?"
            topic: "História"
            type: Multiple_choice
            multiple_choice_payload: {
                options: [
                    { id: "A", text: "Causas econômicas e sociais" },
                    { id: "B", text: "Influência do Iluminismo" },
                    { id: "C", text: "Guerras napoleônicas" },
                    { id: "D", text: "Revolução industrial" }
                ]
                correct_option_id: "A"
            }
        }
    }
}