# ADR-NX-001 — Dinheiro como inteiro + currency

## Status

Aceito — 2026-07-28

## Contexto

Float/decimal binário causa erro em cobrança, tokens monetizados e tributação.

## Decisão

No domínio: `amount: int` (menor unidade) + `currency: string` (ISO). UI formata (ex.: 125990 BRL → R$ 1.259,90). Nunca decimal no domínio.

## Consequências

Money VO compartilhado; testes de arredondamento só na borda de formatação; APIs expõem amount inteiro.
