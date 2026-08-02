# ADR-NX-017 — Mixed theme = dark chrome + light content

## Status

Aceito — 2026-08-02

## Contexto

Epic D2: `theme=mixed` só mudava tokens de brand; rail/topbar/conteúdo ficavam quase iguais ao light.

## Decisão

1. Tokens `--nx-chrome-*` para rail + topbar.  
2. `mixed`: chrome escuro + paper/surface claros (conteúdo).  
3. `light`/`dark`: chrome alinha ao surface do tema (sem regressão).  
4. Prefs swatch já pré-visualiza via `data-theme`.

## Consequências

- `D-ROAD-D` avança.  
- Cotações / KI UI = D3/D4.
