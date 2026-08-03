# Notification outbox / chat (e2e: notification-outbox.spec.ts)

Feature: Outbox de notificação e chat
  Como membro do tenant
  Quero enfileirar e consumir mensagens via outbox
  Para dual-write confiável no lab

  Scenario: Fluxo outbox visível no workspace
    Given a stack de notification está acessível
    When executo o caminho coberto por notification-outbox.spec.ts
    Then a mensagem é registrada no outbox sem perda silenciosa
