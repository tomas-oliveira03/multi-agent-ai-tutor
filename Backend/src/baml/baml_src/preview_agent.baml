function PreviewAgentRequest(chatHistory: ChatHistory) -> string {
  client PreviewAgentLLM
  prompt #"
    Escreve um preview muito curto da conversa para mostrar numa lista de chats.

    Regras:
    - Usa português de Portugal (pt-PT).
    - Máximo 12 palavras.
    - Sem aspas, sem emojis, sem pontuação final.
    - Resume o tema principal da conversa de forma natural.
    - Se não houver contexto suficiente, devolve: Conversa nova

    Histórico recente:
    {% for message in chatHistory %}
    {{ message.role }}: {{ message.content }}
    {% endfor %}

    {{ ctx.output_format }}
  "#
}

test preview_agent_test {
  functions [PreviewAgentRequest]
  args {
    chatHistory [
      {
        role Student
        content "Ajuda-me a perceber a Revolução Francesa"
      },
      {
        role Tutor
        content "Claro, posso explicar causas, fases e consequências"
      }
    ]
  }
}
