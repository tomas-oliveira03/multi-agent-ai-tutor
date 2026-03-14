enum RequestType {
  Explanation
  Exercise
  Correction
  Hint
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
    - Hint: o aluno quer uma pista ou ajuda parcial para resolver uma pergunta/exercício sem receber a resposta completa ("dá-me uma pista", "dá-me uma dica", "ajuda-me sem dizer a resposta", "só uma ajuda", "dá-me uma pista para esta opção/parte").
    - Rephrasing: o aluno não entendeu e quer reformulação ("não percebi", "explica de outra forma", "mais simples", "podes repetir", "podes reformular", "não entendi").
    - Social: conversa social, saudações, agradecimentos e perguntas básicas sobre o tutor
      ("olá", "obrigado", "até amanhã", "quem és?", "o que és?", "o que fazes?", "como me podes ajudar?").
    - OutOfScope: pedido fora do contexto da tutoria de História e fora do objetivo pedagógico da conversa (por exemplo: pedir ajuda sobre matemática, falar de temas aleatórios sem relação com História, pedir ações que não pertencem ao tutor de História).
    - Other: opção residual/fallback quando a mensagem ainda está dentro do contexto geral da conversa, mas não encaixa claramente em Explanation, Exercise, Correction, Hint, Rephrasing, Social ou OutOfScope (por exemplo: "não sei", "talvez", "estou confuso", mensagens vagas/ambíguas/incompletas).

    REGRAS IMPORTANTES:
    - Regra de prioridade:
      1) Correction (quando o aluno está a responder/submeter uma resposta para avaliação)
      2) Hint
      3) Rephrasing
      4) Explanation
      5) Exercise
      6) Social
      7) OutOfScope
      8) Other
    - Usa OutOfScope apenas quando a última mensagem do Student estiver claramente fora do contexto da tutoria de História.
    - Usa Other apenas como última opção, quando a mensagem não se enquadrar em mais nenhuma categoria, mas também não estiver fora do contexto.
    - Usa Hint quando o aluno pede explicitamente uma pista, dica, ajuda parcial ou orientação para resolver uma pergunta/exercício sem querer a resposta completa.
    - Se o aluno disser que está indeciso entre opções (por exemplo: "estou indeciso entre A e B", "estou entre C e D", "não sei se é A ou B"), isso é Hint, porque está a pedir ajuda para decidir, não a submeter uma resposta final.
    - Se o aluno pedir uma pista sobre uma pergunta/exercício ativo ou acabado de mencionar, classifica como Hint, não Explanation.
    - Se o aluno pedir diretamente a resposta, a solução completa ou uma explicação completa, classifica como Explanation, não Hint.
    - Só classifica como Exercise quando houver pedido explícito de prática/novo exercício/novo quiz/perguntas para treinar.
    - Se o aluno fizer uma pergunta de conteúdo ("o que/quem/quando/onde/porque/como", "qual é a resposta", "dá a solução"), classifica como Explanation, não Exercise.
    - Se a última mensagem do aluno for uma tentativa de resposta a uma pergunta do Tutor imediatamente anterior (mesmo sem a palavra "corrige"), classifica como Correction.
    - MAS só classifiques como Correction se a pergunta anterior do Tutor for explicitamente uma pergunta de exercício, quiz, teste, avaliação, correção ou verificação de conhecimento.
    - Para ser Correction, deve haver sinais claros de contexto avaliativo, como "pergunta", "exercício", "quiz", "teste", "responde", "corrige", "avalia", "está certo?" ou equivalente.
    - Se esses sinais explícitos não existirem, não assumes Correction por defeito.
    - Se a pergunta anterior do Tutor servir apenas para esclarecer, afunilar ou confirmar o que o aluno quer saber, então a resposta do aluno NÃO é Correction.
    - Quando o Tutor estiver a fazer uma pergunta de clarificação do pedido do aluno (por exemplo: "queres um resumo geral ou as causas?", "estás a perguntar pelos Romanos em geral ou pela expansão?", "queres uma explicação simples ou mais detalhada?"), a resposta do aluno deve ser tratada como continuação do pedido original.
    - Nesses casos, se o aluno responder com uma escolha curta, uma preferência, um foco temático ou um esclarecimento do que quer aprender, classifica como Explanation.
    - Se o Tutor estiver a explicar matéria e fizer pequenas perguntas socráticas, de envolvimento ou de reflexão para guiar o raciocínio do aluno, a resposta do aluno continua a pertencer a Explanation, não a Correction.
    - Se o Tutor acabou de enviar um exercício/pergunta e o aluno responde com:
      - uma opção ("A", "B", "C", "D"),
      - "verdadeiro/falso",
      - uma frase curta com facto/resolução,
      então é Correction.
    - Mas se o aluno mencionar várias opções possíveis, indecisão, dúvida comparativa ou pedido de ajuda entre alternativas, isso é Hint e não Correction.
    - Distingue entre:
      - pergunta do Tutor para avaliar conhecimento do aluno -> a resposta do aluno é Correction;
      - pergunta do Tutor para perceber melhor o que o aluno quer -> a resposta do aluno é Explanation.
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
    Student: "Quero mais sobre as causas." -> Explanation
    Tutor: "Queres uma visão geral dos Romanos ou preferes focar-te na expansão do império?"
    Student: "Na expansão do império." -> Explanation
    Tutor: "Quando dizes 'não percebi', estás a referir-te às causas ou às consequências?"
    Student: "Às causas." -> Explanation
    Tutor: "Já ouviste falar do Coliseu ou das estradas romanas? O que achas que motivou os Romanos a expandirem tanto o seu território?"
    Student: "Talvez o facto de serem muitos soldados." -> Explanation
    Tutor: "Pergunta: Qual destas causas está mais ligada à crise financeira do Antigo Regime?"
    Student: "Dá-me uma pista, mas não a resposta." -> Hint
    Student: "Estou indeciso entre A e B." -> Hint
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
