# Falhas de vuln suite — anotações (limite 3 tentativas)

| Data | Serviço | Caso | Tentativas | Status | Nota |
|------|---------|------|------------|--------|------|
| 2026-08-01 | all | security-vuln-suite expandida (AIG/CX/KI/WF/chat) | 1 | OK | 43 Playwright security passed; containers Node uid≠0 |
| 2026-07-29 | web | npm audit high (postcss/sharp via next@16.2.12) | 3 | GAP | `npm audit fix --force` proponha next@9 (break). Já em next latest. Aguardar patch upstream Next/sharp. |
| — | IoT / Mobile / Física | categorias 9–11 | — | N/A | Fora do stack Nexus One portfólio. |
| — | Rede | ARP/DNS poison, Wi-Fi, DDoS real | — | N/A | Lab local; sem pentest de rede. |
