# Pipeline de pergunta (IA)

```
Usuário pergunta
  → Classificador
  → Intenção
  → Sentimento
  → Verificação de permissão (ABAC + classificação)
  → Consulta vetorial (KB)
  → Consulta SQL (domínio permitido)
  → Histórico
  → Perfil
  → Prompt Builder
  → LLM (via Router)
  → Guardrails / Moderação / Hallucination / Confidence
  → Resposta + Citations
  → Feedback
  → Aprendizado (quando política permitir)
```

Cada etapa emite telemetria (tokens, latência, modelo, cache, provider, chunks).
