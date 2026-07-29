# TRACEABILITY — Nexus One

```
RF/RNF/RN → ADR → TASK → Commit → Teste → Doc/Summary
```

| RF/RNF/RN | ADR | Task | Commit | Status |
|-----------|-----|------|--------|--------|
| RF-NX-001 | ADR-NX-001..005 | TASK-NX-001 | `c59668e` | scaffolding docs |
| RF-NX-002 | ADR-NX-006 | TASK-NX-002 | `46cce9d` | aceito (Reverb :8080 ok) |
| RF-NX-003 | ADR-NX-006 | TASK-NX-006 | _(após commit)_ | Echo Bearer + broadcasting auth |
| RF-NX-004 | ADR-NX-002 | TASK-NX-005/006 | _(após commit)_ | membership + Sanctum token |
| RN-BILL-001 | ADR-NX-001 | — | — | vigente |
| RN-AUTH-001 | ADR-NX-002 | TASK-NX-006 | _(após commit)_ | Sanctum API tokens |
| RN-SEC-001 | ADR-NX-003 | — | — | vigente |
| RN-AI-002 | ADR-NX-005 | — | — | vigente |
| RN-RT-001 | ADR-NX-006 | — | `46cce9d` | vigente (channels stub) |
| RN-RT-002 | ADR-NX-002 | TASK-NX-005/006 | _(após commit)_ | membership + auth:sanctum rooms |
| RN-CORE-005 | ADR-NX-002 | TASK-NX-005 | _(após commit)_ | membership em API /me |
| RN-BILL-001 | ADR-NX-001 | TASK-NX-004 | `c1ad0bc` | Money VO + testes |
| RN-SEC-001 | ADR-NX-003 | TASK-NX-004 | `c1ad0bc` | DataClassification enum |
| RNF-NX-001 | ADR-NX-004 | TASK-NX-004 | `c1ad0bc` | EnsureTenantContext + /api/v1/context |

