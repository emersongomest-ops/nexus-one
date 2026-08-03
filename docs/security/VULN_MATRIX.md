# Matriz de testes de vulnerabilidade — Nexus One (portfólio)

Serviços com runtime: `core` · `ticket-intelligence` · `billing` · `analytics` · `notification` · `web`.  
Scaffold vazio (fora do runtime): CX · KI · AI-GW · WF.

Legenda: **AUTO** = teste automatizado · **N/A** = fora do escopo deste stack · **DOC** = só documentação/processo · **GAP** = conhecido, anotado

| # | Categoria | AUTO | N/A / DOC / GAP |
|---|-----------|------|-----------------|
| 1 | Aplicação (injeção, XSS, CSRF, SSRF, XXE, deser, SSTI, path, upload, race, IDOR, lógica, rate) | `vuln-suite` | Buffer overflow (managed); upload sem endpoint |
| 2 | Rede | smoke portas + HTTP local documentado | ARP/DNS/Wi-Fi/DDoS/firewall prod |
| 3 | SO | `id -u ≠ 0` nos Node containers (web alinhado 2026-08-03 — AUDIT SEC-02) | patches host/kernel |
| 4 | AuthZ/AuthN | 401/403, IDOR, throttle | MFA (fora demo) |
| 5 | Criptografia | grep algos + token ≠ MD5 | TLS prod |
| 6 | Config | headers CSP/XFO, `.env`/`.git` negados, sem Ignition | — |
| 7 | Supply chain | npm/composer audit | **GAP** web: postcss/sharp via Next (ver `VULN_FAILURES.md`) |
| 8 | Cloud / infra local | `.env` HTTP negado | buckets/IAM AWS |
| 9 | IoT | — | **N/A** |
| 10 | Mobile | — | **N/A** |
| 11 | Física | — | **N/A** |
| 12 | Processo | docs `VULN_*` + suite script | IR plan formal |

## Loop de correção

Falha → corrigir → retestar. **Máx. 3 tentativas** no mesmo sintoma; depois anotar em `VULN_FAILURES.md` e parar aquele caso.

## Comandos

```bash
cd projects/nexus-one
bash scripts/security-vuln-suite.sh
```

Última corrida verde: Playwright security **36/36** + `security-vuln-suite: OK` (2026-07-29).
