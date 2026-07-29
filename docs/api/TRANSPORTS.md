# API transports — REST vs SOAP (ADR-NX-007)

## REST (primário)

| Método | Path | Auth |
|--------|------|------|
| POST | `/api/v1/auth/token` | — |
| POST | `/api/v1/auth/logout` | Sanctum |
| POST | `/api/v1/auth/forgot-password` | — |
| POST | `/api/v1/auth/reset-password` | — |
| GET | `/api/v1/me` | Sanctum + tenant |
| GET | `/api/v1/analytics/overview` | **analytics :8008** · SSO Bearer + tenant |


JSON + `JsonResource` (`AuthTokenResource`). Tipagem via FormRequest + enums.

## SOAP (skeleton)

| Método | Path | Notas |
|--------|------|-------|
| GET | `/soap/auth?wsdl` | WSDL mínimo (contrato real = futuro) |
| POST | `/soap/auth` | Body JSON tipado no skeleton; chama `IssueAuthTokenAction` |

RN só em Application Actions. Adapter: `App\Transport\Soap\AuthSoapHandler`.
