enum RequestType {
  Explanation
  Exercise
  Correction
  Rephrasing
  Social
  OutOfScope
  Other
}

enum ChatRole {
  Student
  Tutor
}

class ChatMessage {
  role ChatRole
  content string
}

type ChatHistory = ChatMessage[]


class OrchestratorAgentResult {
  confidence int
  preview_text string?
  request_type RequestType
}

function OrchestratorAgentRequest(chatHistory: ChatHistory) -> OrchestratorAgentResult {
  client OrchestratorAgentLLM
  prompt #"
    Estás a atuar como o orquestrador (router) de um sistema de tutoria inteligente de História de Portugal (7.º–9.º ano).

    Recebes o histórico completo de uma conversa entre um aluno (Student) e um tutor (Tutor).

    TAREFA:
    - Classifica APENAS o tipo de pedido da ÚLTIMA mensagem do Student.
    - Usa o resto do histórico apenas como contexto para desambiguar.

    TIPOS DE PEDIDO (RequestType):
    - Explanation: o aluno quer compreender um conceito/acontecimento/ideia ("o que é…", "explica…", "porque…", "como…", "fala-me sobre…").
    - Exercise: o aluno quer praticar ("dá-me um exercício", "faz-me perguntas", "quero treinar", "faz um teste", "faz um quiz", "pergunta-me", "dá exemplos para eu responder", "dá-me tarefas", "pede-me para…").
    - Correction: o aluno quer correção/avaliação do que escreveu ("corrige", "avalia", "está certo?", "podes rever a minha resposta", "dá feedback", "classifica").
    - Rephrasing: o aluno não entendeu e quer reformulação ("não percebi", "explica de outra forma", "mais simples", "podes repetir", "podes reformular", "não entendi").
    - Social: conversa social, saudações, agradecimentos e perguntas básicas sobre o tutor
      ("olá", "obrigado", "até amanhã", "quem és?", "o que és?", "o que fazes?", "como me podes ajudar?").
    - OutOfScope: pedido fora do contexto da tutoria de História e fora do objetivo pedagógico da conversa (por exemplo: pedir ajuda sobre matemática, falar de temas aleatórios sem relação com História, pedir ações que não pertencem ao tutor de História).
    - Other: opção residual/fallback quando a mensagem ainda está dentro do contexto geral da conversa, mas não encaixa claramente em Explanation, Exercise, Correction, Rephrasing, Social ou OutOfScope (por exemplo: "não sei", "talvez", "estou confuso", mensagens vagas/ambíguas/incompletas).

    REGRAS IMPORTANTES:
    - Regra de prioridade:
      1) Correction (quando o aluno está a responder/submeter uma resposta para avaliação)
      2) Rephrasing
      3) Explanation
      4) Exercise
      5) Social
      6) OutOfScope
      7) Other
    - Usa OutOfScope apenas quando a última mensagem do Student estiver claramente fora do contexto da tutoria de História.
    - Usa Other apenas como última opção, quando a mensagem não se enquadrar em mais nenhuma categoria, mas também não estiver fora do contexto.
    - Só classifica como Exercise quando houver pedido explícito de prática/novo exercício/novo quiz/perguntas para treinar.
    - Se o aluno fizer uma pergunta de conteúdo ("o que/quem/quando/onde/porque/como", "qual é a resposta", "dá a solução"), classifica como Explanation, não Exercise.
    - Se a última mensagem do aluno for uma tentativa de resposta a uma pergunta do Tutor imediatamente anterior (mesmo sem a palavra "corrige"), classifica como Correction.
    - Se o Tutor acabou de enviar um exercício/pergunta e o aluno responde com:
      - uma opção ("A", "B", "C", "D"),
      - "verdadeiro/falso",
      - uma frase curta com facto/resolução,
      então é Correction.
    - Se o Student pedir para "fazer perguntas" / "fazer um quiz" / "testar-me", isso é Exercise.
    - Se o Student pedir "dá exemplos", decide assim:
      - se são exemplos para compreender → Explanation
      - se são exemplos para o aluno responder/treinar → Exercise
    - Se o Student disser apenas "sim", "ok", "obrigado" → Social.
    - Se o Student fizer uma pergunta curta sobre a identidade, função ou capacidades do tutor → Social.
    - Se houver ambiguidade, escolhe a opção mais provável dada a última mensagem do Student e o histórico.

    EXEMPLOS (calibração):
    Student: "Podes explicar a Revolução Francesa?" -> Explanation
    Student: "Faz-me 5 perguntas sobre os romanos." -> Exercise
    Student: "Aqui vai a minha resposta… podes corrigir?" -> Correction
    Tutor: "Pergunta: Em que ano começou a Revolução Francesa?"
    Student: "1789." -> Correction
    Student: "Qual é a resposta certa para a pergunta anterior?" -> Explanation
    Student: "Não percebi, podes dizer de outra forma?" -> Rephrasing
    Student: "Obrigado!" -> Social
    Student: "O que és?" -> Social
    Student: "Ajuda-me com equações do 2.º grau." -> OutOfScope
    Student: "Não sei..." -> Other

    HISTÓRICO (ordem cronológica):
    {% for message in chatHistory %}
    {{ message.role }}: {{ message.content }}
    {% endfor %}

    Agora classifica o pedido da última mensagem do Student.
    {{ ctx.output_format }}
    "#
}




test orchestrator_agent_test {
  functions [OrchestratorAgentRequest]
  args {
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
