client<llm> OrchestratorAgentLLM {
  provider openai-responses
  options {
    base_url "http://afonsinho.di.uminho.pt:11434/v1"
    api_key "ollama"       
    model "ministral-3:14b"
    temperature 0
  }
}

client<llm> QuestionAnalyzerAgentLLM {
  provider openai-responses
  options {
    model "gpt-4o"
    api_key env.OPENAI_API_KEY
    temperature 0
  }
}


client<llm> QuestionAgentLLM {
  provider openai-responses
  options {
    model "gpt-4o"
    api_key env.OPENAI_API_KEY
    temperature 0.2
  }
}


client<llm> GraderAgentLLM {
  provider openai-responses
  options {
    model "gpt-4o"
    api_key env.OPENAI_API_KEY
    temperature 0
  }
}

client<llm> HintAgentLLM {
  provider openai-responses
  options {
    model "gpt-4o"
    api_key env.OPENAI_API_KEY
    temperature 0.3
  }
}


client<llm> ProfilingAgentLLM {
  provider openai-responses
  options {
    model "gpt-4o"
    api_key env.OPENAI_API_KEY
    temperature 0
  }
}


client<llm> ExplanationAgentLLM {
  provider openai-responses
  options {
    model "gpt-4o"
    api_key env.OPENAI_API_KEY
    temperature 0.3
  }
}


client<llm> PreviewAgentLLM {
  provider openai-responses
  options {
    model "gpt-4.1-nano"
    api_key env.OPENAI_API_KEY
    temperature 0
  }
}

client<llm> QuestionSelectorAgentLLM {
  provider openai-responses
  options {
    model "gpt-4o"
    api_key env.OPENAI_API_KEY
    temperature 0
  }
}

client<llm> SocialAgentLLM {
  provider openai-responses
  options {
    model "gpt-4.1-nano"
    api_key env.OPENAI_API_KEY
    temperature 0.4
  }
}
