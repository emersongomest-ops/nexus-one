# ADR-NX-026 — Knowledge image OCR (lab)

## Status

Aceito — 2026-08-02

## Contexto

Imagens no Knowledge exigiam descrição manual (`D-KI-02`). PDF/DOCX/XLSX já extraiam texto.

## Decisão

1. OCR no browser via **tesseract.js** (`por+eng`) em `knowledgeOcr.ts`.  
2. `extractKnowledgeFromFile` para imagem: OCR + descrição opcional; vazio se ambos falharem.  
3. UI: ao anexar imagem, dispara OCR e preenche o corpo; descrição complementar opcional.  
4. Sem OCR server-side nesta fatia.

## Consequências

`D-KI-02` mitigado (lab). Qualidade OCR / idiomas extras / server pipeline = residual.
