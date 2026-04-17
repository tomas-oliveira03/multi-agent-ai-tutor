class Preferences {
  style "direct" | "socratic"
  detail "short" | "medium" | "long"
  tone "encouraging" | "neutral" | "formal"
}

class RecentQuestionPerformance {
  question string
  topic string
  type QuestionType
  grade GradeLabel
}

class StudentProfile {
  global_level int
  confidence int
  topic_levels map<string, int>
  strengths string[]
  difficulties string[]
  preferences Preferences
  summary string
}

class ProfileAgentInput {
  last_profile_review StudentProfile
  current_proficiency_level int
  chatHistory ChatHistory
  recent_question_performance RecentQuestionPerformance[]
}

function ProfilingAgentRequest(input: ProfileAgentInput) -> StudentProfile {
  client ProfilingAgentLLM
  prompt #"
    Estás a atuar como um agente avaliador de perfil de aluno para um sistema de tutoria de História (7.º–9.º ano).

    O teu objetivo é atualizar o perfil do aluno com base em evidência observável, usando:
    - o nível atual do aluno (input.current_proficiency_level) como ponto de partida;
    - o histórico recente da conversa (input.history);
    - o desempenho recente em perguntas avaliadas, quando esse desempenho aconteceu dentro desta mesma janela recente;
    - a última avaliação (input.last_profile_review) apenas como contexto.

    Recebes o histórico recente de uma conversa entre um aluno e um tutor.
    As mensagens estão marcadas como:
    - 'Student:' para mensagens do aluno
    - 'Tutor:' para mensagens do tutor

    REGRA MUITO IMPORTANTE (FORMATO):
    - As KEYS do output e os valores enumerados em preferences têm de estar em INGLÊS, exatamente como definidos no schema.
    - O TEXTO LIVRE em strengths, difficulties e summary deve estar em português de Portugal (pt-PT).
    - O output NÃO deve incluir "last_profile_review" nem "current_proficiency_level". Apenas o perfil final.

    REGRAS IMPORTANTES:
    - Usa sempre input.current_proficiency_level como ponto de partida para decidir global_level.
    - input.last_profile_review serve apenas como contexto (tendências/coerência), nunca como fonte de verdade.
    - Em caso de conflito entre input.last_profile_review.global_level e input.current_proficiency_level, considera SEMPRE input.current_proficiency_level.
    - Nunca aumentes ou diminua global_level em mais de 1 ponto relativamente ao input.current_proficiency_level.

    Escala de conhecimento (global_level: 1–5):
    1 = Novato
    2 = Iniciante
    3 = Intermédio
    4 = Avançado
    5 = Especialista (dentro do 3.º ciclo)

    Como inferir:
    - Respostas corretas consistentes e autonomia → tende a subir.
    - Confusão repetida, pedidos de reformulação, incapacidade de aplicar conceitos → tende a manter ou baixar.
    - Evidência fraca/contraditória → mantém próximo do current_proficiency_level e baixa confidence.

    Confidence (0-100):
    - Alta (70–100): padrão consistente e repetido.
    - Média (40–69): alguma evidência, mas limitada/mista.
    - Baixa (0–39): poucas interações ou evidência vaga/contraditória.

    Regras adicionais:
    - Não inventes informação.
    - Usa o desempenho recente em perguntas avaliadas apenas como evidência complementar.
    - Não assumes que uma única resposta errada significa dificuldade estável; procura padrões.
    - Não assumes que uma única resposta correta significa domínio estável; procura consistência.
    - Se o histórico da conversa e o desempenho recente apontarem em direções diferentes, baixa confidence e mantém o perfil mais conservador.
    - Não inventes tópicos; só preenche topic_levels quando houver evidência clara no histórico.
    - strengths e difficulties: 1–3 pontos curtos, pt-PT.
    - summary: 1–2 frases curtas, pt-PT.

    DADOS:
    current_proficiency_level: {{ input.current_proficiency_level }}

    last_profile_review (apenas contexto):
    {{ input.last_profile_review }}

    Histórico recente:
    {% for message in input.chatHistory %}
    {{ message.role }}: {{ message.content }}
    {% endfor %}

    Desempenho recente em perguntas avaliadas:
    {% for result in input.recent_question_performance %}
    - Pergunta: {{ result.question }}
      Tópico: {{ result.topic }}
      Tipo: {{ result.type }}
      Resultado: {{ result.grade }}
    {% endfor %}


    {{ ctx.output_format }}
    "#
}





test profiling_agent_test {
  functions [ProfilingAgentRequest]
  args {
    input {
      last_profile_review {
        global_level 2
        confidence 50
        topic_levels {
          "fotossíntese" 2
        }
        strengths [
          "Mostra interesse em aprender conceitos básicos"
        ]
        difficulties [
          "Ainda está a desenvolver compreensão de processos científicos"
        ]
        preferences {
          style "direct"
          detail "medium"
          tone "encouraging"
        }
        summary "Aluno em fase inicial de aprendizagem, demonstrando curiosidade sobre temas científicos."
      }
      current_proficiency_level 2
      recent_question_performance [
        {
          question "Qual destas opções explica melhor a origem da crise do Antigo Regime?"
          topic "Revolução Francesa"
          type Multiple_choice
          grade Partial
        }
      ]
      chatHistory [
        {
          role Student
          content "Olá, pode explicar-me o que é a fotossíntese?"
        },
        {
          role Tutor
          content "Claro! A fotossíntese é o processo pelo qual as plantas convertem luz solar em energia química."
        },
        {
          role Student
          content "Obrigado! Pode dar-me um exemplo de uma equação química para a fotossíntese?"
        },
        {
          role Tutor
          content "Sim! A equação geral é 6CO2 + 6H2O + luz solar -> C6H12O6 + 6O2."
        },
        {
          role Student
          content "Pode corrigir o meu resumo sobre a fotossíntese?"
        }
      ]
    }
  }
}
