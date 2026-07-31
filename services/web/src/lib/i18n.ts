import type { Locale } from "@/lib/prefs";

export type Messages = {
  loginKicker: string;
  loginTitle: string;
  loginLede: string;
  userLabel: string;
  emailLabel: string;
  emailPlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  showPassword: string;
  hidePassword: string;
  continue: string;
  signingIn: string;
  forgotPassword: string;
  networkAuthFail: string;
  rateLimited: string;
  brandCopy: string;
  brandFoot: string;
  forgotTitle: string;
  forgotLede: string;
  forgotSubmit: string;
  forgotSending: string;
  forgotBack: string;
  forgotDoneTitle: string;
  forgotDoneBody: string;
  forgotDebugLink: string;
  forgotNetworkFail: string;
  resetTitle: string;
  resetLede: string;
  resetSubmit: string;
  resetSubmitting: string;
  resetDoneTitle: string;
  resetDoneBody: string;
  resetMissingParams: string;
  resetConfirmLabel: string;
  resetNetworkFail: string;
  resetInvalidToken: string;
  navDashboard: string;
  navSession: string;
  navServices: string;
  navAccounts: string;
  navTickets: string;
  navTeam: string;
  navBilling: string;
  navKnowledge: string;
  navWorkflows: string;
  navNotifications: string;
  navAccount: string;
  navDiagnostics: string;
  leave: string;
  tenantLabel: string;
  tenantSwitchHint: string;
  roomOnline: string;
  roomIdle: string;
  roomReverbMissing: string;
  roomConnecting: string;
  roomPresent: string;
  roomFail: string;
  workspaceLoadFail: string;
  workspaceTitle: string;
  workspaceLede: string;
  loadingContext: string;
  copy: string;
  copied: string;
  dashboardTitle: string;
  dashboardLede: string;
  personaHqBadge: string;
  personaHqLede: string;
  personaAgentBadge: string;
  personaAgentLede: string;
  accountsReadOnlyNote: string;
  teamPassword: string;
  teamPasswordConfirm: string;
  ticketsStatusFail: string;
  ticketsAiSuggest: string;
  ticketsAiSuggesting: string;
  ticketsAiFail: string;
  ticketsAiStubNote: string;
  filterPeriod: string;
  filterSegment: string;
  filterChannel: string;
  period7: string;
  period30: string;
  period90: string;
  segmentAll: string;
  segmentEnterprise: string;
  segmentSmb: string;
  channelAll: string;
  channelDirect: string;
  channelPartner: string;
  kpiRevenue: string;
  kpiAccounts: string;
  kpiNps: string;
  kpiChurn: string;
  chartRevenue: string;
  chartActivity: string;
  tableTitle: string;
  colAccount: string;
  colSegment: string;
  colChannel: string;
  colMrr: string;
  colHealth: string;
  colOwner: string;
  searchPlaceholder: string;
  downloadCsv: string;
  emailReport: string;
  emailModalTitle: string;
  emailModalLede: string;
  emailSend: string;
  emailCancel: string;
  emailOpened: string;
  demoBadge: string;
  dashboardLoadFail: string;
  dashboardLoadHint: string;
  dashboardRetry: string;
  localeLabel: string;
  currencyLabel: string;
  themeLabel: string;
  themeLight: string;
  themeDark: string;
  themeMixed: string;
  themePreviewHint: string;
  healthHealthy: string;
  healthWatch: string;
  healthRisk: string;
  filterHealth: string;
  healthAll: string;
  filterStatus: string;
  statusAll: string;
  statusOpen: string;
  statusSlaBreached: string;
  statusClosed: string;
  themeAll: string;
  resultsCount: string;
  ticketsSearchLabel: string;
  ticketsSearchPlaceholder: string;
  privacyRegion: string;
  privacyBannerBody: string;
  privacyLink: string;
  termsLink: string;
  privacyAccept: string;
  privacyTitle: string;
  privacyBody: string;
  termsTitle: string;
  termsBody: string;
  legalClose: string;
  footerTagline: string;
  footerNavLabel: string;
  accountsTitle: string;
  accountsLede: string;
  accountsScopeNote: string;
  accountsEmpty: string;
  accountsExport: string;
  accountsSearchLabel: string;
  accountsLoadFail: string;
  accountsSaveFail: string;
  accountsCreateTitle: string;
  accountsEditTitle: string;
  accountsCreate: string;
  accountsUpdate: string;
  accountsSaving: string;
  accountsCancel: string;
  accountsEdit: string;
  accountsDelete: string;
  accountsDeleteConfirm: string;
  accountsTouches: string;
  accountsContactEmail: string;
  ticketsTitle: string;
  ticketsLede: string;
  ticketsScopeNote: string;
  ticketsEmpty: string;
  ticketsLoadFail: string;
  ticketsSubject: string;
  ticketsSubjectPlaceholder: string;
  ticketsDescription: string;
  ticketsDescriptionPlaceholder: string;
  ticketsNoDescription: string;
  ticketsTheme: string;
  ticketThemeGeneral: string;
  ticketThemeBilling: string;
  ticketThemeTechnical: string;
  ticketThemeOnboarding: string;
  ticketThemeOther: string;
  ticketsComposeTitle: string;
  ticketsCreate: string;
  ticketsCreating: string;
  ticketsCreateFail: string;
  ticketsSlaBreach: string;
  ticketsSlaFail: string;
  ticketsColNumber: string;
  ticketsColSubject: string;
  ticketsColStatus: string;
  ticketsColSla: string;
  ticketsColActions: string;
  ticketsOpen: string;
  ticketsExport: string;
  ticketsDetailHint: string;
  ticketsProperties: string;
  ticketsConversation: string;
  ticketsPriority: string;
  ticketsAssignee: string;
  ticketsAssigneePlaceholder: string;
  priorityLow: string;
  priorityNormal: string;
  priorityHigh: string;
  priorityUrgent: string;
  ticketsThread: string;
  ticketsThreadEmpty: string;
  ticketsReply: string;
  ticketsReplyPlaceholder: string;
  ticketsReplySend: string;
  ticketsReplying: string;
  ticketsReplyFail: string;
  ticketsRealtimeNote: string;
  ticketsPresence: string;
  ticketsPresenceOffline: string;
  ticketsPresenceCount: string;
  teamTitle: string;
  teamLede: string;
  teamInvite: string;
  teamInviting: string;
  teamEmail: string;
  teamRole: string;
  teamStatus: string;
  teamRemove: string;
  teamLoadFail: string;
  teamForbidden: string;
  billingTitle: string;
  billingLede: string;
  billingCurrent: string;
  billingNone: string;
  billingSubscribe: string;
  billingPlans: string;
  billingLoadFail: string;
  billingForbidden: string;
  knowledgeTitle: string;
  knowledgeLede: string;
  knowledgeSearch: string;
  knowledgeSearchPlaceholder: string;
  knowledgeSearchFail: string;
  knowledgeEmpty: string;
  knowledgeIngestTitle: string;
  knowledgeDocTitle: string;
  knowledgeDocBody: string;
  knowledgeIngest: string;
  knowledgeIngestOk: string;
  knowledgeIngestFail: string;
  knowledgeReadonly: string;
  workflowsTitle: string;
  workflowsLede: string;
  workflowsRules: string;
  workflowsExecutions: string;
  workflowsRun: string;
  workflowsRunning: string;
  workflowsRunOk: string;
  workflowsRunFail: string;
  workflowsLoadFail: string;
  workflowsEmpty: string;
  notificationsTitle: string;
  notificationsLede: string;
  notificationsRabbit: string;
  notificationsEnqueue: string;
  notificationsEnqueuePending: string;
  notificationsEnqueueOk: string;
  notificationsEnqueueFail: string;
  notificationsChannel: string;
  notificationsTemplate: string;
  notificationsOutbox: string;
  notificationsEmpty: string;
  notificationsLoadFail: string;
  accountTitle: string;
  accountLede: string;
  accountScopeNote: string;
  accountEmailHint: string;
  accountTeamHint: string;
  accountSave: string;
  accountSaving: string;
  accountSaved: string;
  accountPasswordTitle: string;
  accountPasswordCurrent: string;
  accountPasswordNew: string;
  accountPasswordConfirm: string;
  accountPasswordSave: string;
  accountPasswordSaving: string;
  accountPasswordSaved: string;
  accountPasswordFail: string;
  accountAdvanced: string;
  kpiSubscription: string;
  servicesBadge: string;
  servicesTitle: string;
  servicesLede: string;
  servicesRefresh: string;
  servicesProbing: string;
  servicesHealth: string;
  servicesSample: string;
  servicesHealthOk: string;
  servicesHealthFail: string;
  servicesSampleOk: string;
  servicesSampleFail: string;
  servicesSampleSkip: string;
};

const ptBR: Messages = {
  loginKicker: "Acesso à plataforma",
  loginTitle: "Entrar no workspace",
  loginLede:
    "Use o email da equipe. O tenant ativo vem da membership — sem ULID para preencher.",
  userLabel: "Usuário",
  emailLabel: "Email de trabalho",
  emailPlaceholder: "voce@empresa.com",
  passwordLabel: "Senha",
  passwordPlaceholder: "Sua senha",
  showPassword: "Mostrar senha",
  hidePassword: "Ocultar senha",
  continue: "Continuar",
  signingIn: "Entrando…",
  forgotPassword: "Esqueci a senha",
  networkAuthFail: "Falha de rede ao autenticar.",
  rateLimited: "Muitas tentativas. Aguarde um minuto e tente de novo.",
  brandCopy:
    "Customer success, CRM e rooms ao vivo — com autorização no Core e zero regra de negócio no browser.",
  brandFoot: "Core Platform · membership-aware · rooms",
  forgotTitle: "Redefinir senha",
  forgotLede:
    "Informe o email da conta. Se existir membership ativa, enviaremos o link de redefinição.",
  forgotSubmit: "Enviar link",
  forgotSending: "Enviando…",
  forgotBack: "Voltar ao login",
  forgotDoneTitle: "Verifique seu email",
  forgotDoneBody:
    "Se a conta existir, o link chega em instantes. Em ambiente local o link também pode aparecer abaixo (mailer log).",
  forgotDebugLink: "Abrir link de reset (local)",
  forgotNetworkFail: "Falha de rede ao solicitar redefinição.",
  resetTitle: "Nova senha",
  resetLede: "Defina uma senha nova para voltar ao workspace.",
  resetSubmit: "Salvar senha",
  resetSubmitting: "Salvando…",
  resetDoneTitle: "Senha atualizada",
  resetDoneBody: "Agora você pode entrar com a nova senha.",
  resetMissingParams: "Link incompleto. Solicite um novo reset.",
  resetConfirmLabel: "Confirmar senha",
  resetNetworkFail: "Falha de rede ao redefinir a senha.",
  resetInvalidToken: "Link de redefinição inválido ou expirado. Solicite outro.",
  navDashboard: "Dashboard",
  navSession: "Conta",
  navServices: "Diagnóstico",
  navAccounts: "Contas",
  navTickets: "Tickets",
  navTeam: "Equipe",
  navBilling: "Assinatura",
  navKnowledge: "Knowledge",
  navWorkflows: "Workflows",
  navNotifications: "Notificações",
  navAccount: "Conta",
  navDiagnostics: "Diagnóstico",
  leave: "Sair",
  tenantLabel: "Tenant",
  tenantSwitchHint: "Trocar organização",
  roomOnline: "Room online",
  roomIdle: "Room —",
  roomReverbMissing: "API ok · chave Reverb ausente",
  roomConnecting: "conectando…",
  roomPresent: "presente",
  roomFail: "falha: {detail}",
  workspaceLoadFail: "Falha ao carregar workspace.",
  workspaceTitle: "Conta",
  workspaceLede:
    "Seu perfil e contexto do tenant ativo. Preferências de idioma e tema ficam na topbar.",
  loadingContext: "Carregando contexto…",
  copy: "Copiar",
  copied: "Copiado",
  dashboardTitle: "Dashboard",
  dashboardLede:
    "Receita, saúde de contas e atividade do tenant ativo. Troque a organização na topbar para ver outro portfólio.",
  personaHqBadge: "HQ · master",
  personaHqLede:
    "Você está no Nexus Demo (operador master): CRM completo, equipe com senha, assinatura, diagnóstico e sugestão de resposta por IA (stub).",
  personaAgentBadge: "Parceiro · agente",
  personaAgentLede:
    "Você está no Nexus Partner (agente comum): filas de tickets e contas em leitura. Equipe, billing e IA ficam no HQ.",
  accountsReadOnlyNote: "Neste tenant você só consulta contas — mutações são do HQ.",
  teamPassword: "Senha",
  teamPasswordConfirm: "Confirmar senha",
  ticketsStatusFail: "Falha ao atualizar status do ticket.",
  ticketsAiSuggest: "Sugerir resposta (IA)",
  ticketsAiSuggesting: "Gerando…",
  ticketsAiFail: "Falha ao pedir sugestão à IA.",
  ticketsAiStubNote: "Resposta gerada pelo AI Gateway em modo stub (sem provider externo).",
  filterPeriod: "Período",
  filterSegment: "Segmento",
  filterChannel: "Canal",
  period7: "7 dias",
  period30: "30 dias",
  period90: "90 dias",
  segmentAll: "Todos",
  segmentEnterprise: "Enterprise",
  segmentSmb: "SMB",
  channelAll: "Todos",
  channelDirect: "Direto",
  channelPartner: "Parceiro",
  kpiRevenue: "Receita no período",
  kpiAccounts: "Contas ativas",
  kpiNps: "NPS médio",
  kpiChurn: "Risco de churn",
  chartRevenue: "Receita por semana",
  chartActivity: "Atividade (touches)",
  tableTitle: "Contas",
  colAccount: "Conta",
  colSegment: "Segmento",
  colChannel: "Canal",
  colMrr: "MRR",
  colHealth: "Saúde",
  colOwner: "Owner",
  searchPlaceholder: "Filtrar por conta ou owner…",
  downloadCsv: "Baixar CSV",
  emailReport: "Enviar por email",
  emailModalTitle: "Enviar relatório",
  emailModalLede:
    "Abre o cliente de email com resumo e CSV em anexo textual. Sem servidor de mail no Core ainda.",
  emailSend: "Abrir email",
  emailCancel: "Cancelar",
  emailOpened: "Cliente de email aberto.",
  demoBadge: "Dados demo",
  dashboardLoadFail: "Falha ao carregar analytics.",
  dashboardLoadHint:
    "O usuário demo já tem acesso (owner/admin nos tenants). Se falhar no browser, costuma ser CORS ou Analytics fora do ar — tente de novo.",
  dashboardRetry: "Tentar de novo",
  localeLabel: "Idioma",
  currencyLabel: "Moeda",
  themeLabel: "Tema",
  themeLight: "Claro",
  themeDark: "Escuro",
  themeMixed: "Misto",
  themePreviewHint: "Passe o mouse para pré-visualizar",
  healthHealthy: "Saudável",
  healthWatch: "Atenção",
  healthRisk: "Risco",
  filterHealth: "Health",
  healthAll: "Todos",
  filterStatus: "Status",
  statusAll: "Todos",
  statusOpen: "Aberto",
  statusSlaBreached: "SLA estourado",
  statusClosed: "Fechado",
  themeAll: "Todos",
  resultsCount: "{n} resultados",
  ticketsSearchLabel: "Busca",
  ticketsSearchPlaceholder: "Nº, assunto ou descrição…",
  privacyRegion: "Aviso de captura de dados e privacidade",
  privacyBannerBody:
    "Usamos dados técnicos de sessão (token, preferências) para autenticar e operar o workspace. Sem marketing third-party.",
  privacyLink: "Política de privacidade",
  termsLink: "Termos de uso",
  privacyAccept: "Aceito",
  privacyTitle: "Política de privacidade",
  privacyBody:
    "O Nexus One processa email, membership e preferências de UI para prestar o serviço. Dados sensíveis no Core seguem classificação (RN-SEC-001) e criptografia quando aplicável. Contato do controlador: privacidade@nexus.local (demo).",
  termsTitle: "Termos de uso",
  termsBody:
    "Ambiente demo do Portfólio. Uso sujeito a membership ativa no tenant, ABAC deny-by-default (RN-AUTH-001) e ausência de regra de negócio no browser (RN-FE-001).",
  legalClose: "Fechar",
  footerTagline: "Customer success platform",
  footerNavLabel: "Legal e políticas",
  accountsTitle: "Contas",
  accountsLede: "CRM do tenant ativo — cadastre, edite e filtre contas persistidas no CX.",
  accountsScopeNote:
    "Health score calculado no servidor (RN-CX-001). Contatos completos / timeline / lead score versionado: fases seguintes.",
  accountsEmpty: "Nenhuma conta neste filtro. Ajuste filtros ou cadastre uma nova.",
  accountsExport: "Exportar CSV",
  accountsSearchLabel: "Busca",
  accountsLoadFail: "Falha ao carregar contas do CX.",
  accountsSaveFail: "Falha ao salvar conta.",
  accountsCreateTitle: "Nova conta",
  accountsEditTitle: "Editar conta",
  accountsCreate: "Cadastrar conta",
  accountsUpdate: "Salvar alterações",
  accountsSaving: "Salvando…",
  accountsCancel: "Cancelar",
  accountsEdit: "Editar",
  accountsDelete: "Excluir",
  accountsDeleteConfirm: "Excluir esta conta do tenant?",
  accountsTouches: "Touches",
  accountsContactEmail: "Contato (email)",
  ticketsTitle: "Tickets",
  ticketsLede:
    "Mesa operacional do tenant: abrir chamado, responder na thread e exportar a fila.",
  ticketsScopeNote:
    "Fora deste MVP: chat ao vivo, upload de documentos e assistente de IA.",
  ticketsEmpty: "Nenhum ticket neste filtro. Ajuste filtros ou abra um chamado.",
  ticketsLoadFail: "Falha ao carregar tickets.",
  ticketsSubject: "Assunto",
  ticketsSubjectPlaceholder: "Ex.: POS fora do ar",
  ticketsDescription: "Descrição",
  ticketsDescriptionPlaceholder: "Contexto, impacto e passos já tentados…",
  ticketsNoDescription: "Sem descrição.",
  ticketsTheme: "Tema",
  ticketThemeGeneral: "Geral",
  ticketThemeBilling: "Billing",
  ticketThemeTechnical: "Técnico",
  ticketThemeOnboarding: "Onboarding",
  ticketThemeOther: "Outro",
  ticketsComposeTitle: "Abrir chamado",
  ticketsCreate: "Abrir ticket",
  ticketsCreating: "Abrindo…",
  ticketsCreateFail: "Falha ao criar ticket.",
  ticketsSlaBreach: "Marcar SLA breach",
  ticketsSlaFail: "Falha ao marcar SLA breach.",
  ticketsColNumber: "Nº",
  ticketsColSubject: "Assunto",
  ticketsColStatus: "Status",
  ticketsColSla: "SLA até",
  ticketsColActions: "Ações",
  ticketsOpen: "Abrir",
  ticketsExport: "Exportar CSV",
  ticketsDetailHint: "Selecione um ticket na lista para ver descrição e responder.",
  ticketsProperties: "Propriedades",
  ticketsConversation: "Conversa",
  ticketsPriority: "Prioridade",
  ticketsAssignee: "Responsável (user id)",
  ticketsAssigneePlaceholder: "ex.: 1",
  priorityLow: "Baixa",
  priorityNormal: "Normal",
  priorityHigh: "Alta",
  priorityUrgent: "Urgente",
  ticketsThread: "Respostas",
  ticketsThreadEmpty: "Ainda não há respostas neste chamado.",
  ticketsReply: "Responder",
  ticketsReplyPlaceholder: "Escreva a atualização para o cliente/equipe…",
  ticketsReplySend: "Enviar resposta",
  ticketsReplying: "Enviando…",
  ticketsReplyFail: "Falha ao enviar resposta.",
  ticketsRealtimeNote:
    "Lista/respostas não são push completo; presence do ticket e eventos SLA usam Reverb.",
  ticketsPresence: "Presence",
  ticketsPresenceOffline: "Reverb ausente / offline",
  ticketsPresenceCount: "{count} na room",
  teamTitle: "Equipe",
  teamLede: "Memberships deste ambiente. Owner e admin convidam e alteram papéis.",
  teamInvite: "Convidar",
  teamInviting: "Convidando…",
  teamEmail: "Email",
  teamRole: "Papel",
  teamStatus: "Status",
  teamRemove: "Remover",
  teamLoadFail: "Falha ao carregar a equipe.",
  teamForbidden: "Sem permissão para gerenciar a equipe neste tenant.",
  billingTitle: "Assinatura",
  billingLede: "Planos disponíveis e assinatura do tenant ativo.",
  billingCurrent: "Plano atual",
  billingNone: "Nenhuma assinatura ativa.",
  billingSubscribe: "Assinar",
  billingPlans: "Planos",
  billingLoadFail: "Falha ao carregar billing.",
  billingForbidden: "Só owner/admin alteram a assinatura.",
  knowledgeTitle: "Base de conhecimento",
  knowledgeLede: "Busca e ingestão no Knowledge Intelligence (Postgres).",
  knowledgeSearch: "Buscar",
  knowledgeSearchPlaceholder: "ex.: boleto, SLA, onboarding",
  knowledgeSearchFail: "Falha ao buscar no Knowledge.",
  knowledgeEmpty: "Nenhum documento aprovado para esta busca.",
  knowledgeIngestTitle: "Ingerir documento",
  knowledgeDocTitle: "Título",
  knowledgeDocBody: "Corpo",
  knowledgeIngest: "Indexar",
  knowledgeIngestOk: "Documento indexado.",
  knowledgeIngestFail: "Falha ao indexar documento.",
  knowledgeReadonly: "Neste tenant você só consulta a base (sem ingestão).",
  workflowsTitle: "Workflows",
  workflowsLede: "Regras do Workflow Engine — execute e audite no tenant.",
  workflowsRules: "Regras",
  workflowsExecutions: "Execuções recentes",
  workflowsRun: "Executar",
  workflowsRunning: "Executando…",
  workflowsRunOk: "Execução {id} concluída.",
  workflowsRunFail: "Falha ao executar workflow.",
  workflowsLoadFail: "Falha ao carregar workflows.",
  workflowsEmpty: "Nenhuma execução ainda.",
  notificationsTitle: "Notificações",
  notificationsLede: "Outbox do serviço Notification (enqueue → Rabbit quando disponível).",
  notificationsRabbit: "RabbitMQ",
  notificationsEnqueue: "Enfileirar",
  notificationsEnqueuePending: "Enfileirando…",
  notificationsEnqueueOk: "Outbox {id} · {status}",
  notificationsEnqueueFail: "Falha ao enfileirar notificação.",
  notificationsChannel: "Canal",
  notificationsTemplate: "Template",
  notificationsOutbox: "Outbox recente",
  notificationsEmpty: "Outbox vazio.",
  notificationsLoadFail: "Falha ao carregar outbox.",
  accountTitle: "Conta",
  accountLede: "Seu perfil neste workspace. Preferências de idioma/tema ficam na topbar.",
  accountScopeNote:
    "Aqui você edita só o nome. Email é fixo. Novos usuários: aba Equipe (convidar membership).",
  accountEmailHint: "Email não é editável nesta tela.",
  accountTeamHint: "Para cadastrar colegas, use Equipe (owner/admin).",
  accountSave: "Salvar nome",
  accountSaving: "Salvando…",
  accountSaved: "Nome atualizado.",
  accountPasswordTitle: "Trocar senha",
  accountPasswordCurrent: "Senha atual",
  accountPasswordNew: "Nova senha",
  accountPasswordConfirm: "Confirmar nova senha",
  accountPasswordSave: "Atualizar senha",
  accountPasswordSaving: "Atualizando…",
  accountPasswordSaved: "Senha atualizada.",
  accountPasswordFail: "Não foi possível atualizar a senha.",
  accountAdvanced: "Avançado",
  kpiSubscription: "Assinatura",
  servicesBadge: "Diagnóstico SSO",
  servicesTitle: "Diagnóstico",
  servicesLede:
    "Health e amostra autenticada dos satélites (owner/admin). Troque o tenant na topbar e atualize.",
  servicesRefresh: "Testar de novo",
  servicesProbing: "Testando…",
  servicesHealth: "Health",
  servicesSample: "Amostra SSO",
  servicesHealthOk: "ok",
  servicesHealthFail: "falha",
  servicesSampleOk: "ok",
  servicesSampleFail: "falha",
  servicesSampleSkip: "sem amostra",
};

const en: Messages = {
  loginKicker: "Platform access",
  loginTitle: "Sign in to workspace",
  loginLede:
    "Use your work email. Active tenant comes from membership — no ULID to type.",
  userLabel: "User",
  emailLabel: "Work email",
  emailPlaceholder: "you@company.com",
  passwordLabel: "Password",
  passwordPlaceholder: "Your password",
  showPassword: "Show password",
  hidePassword: "Hide password",
  continue: "Continue",
  signingIn: "Signing in…",
  forgotPassword: "Forgot password",
  networkAuthFail: "Network error while signing in.",
  rateLimited: "Too many attempts. Wait a minute and try again.",
  brandCopy:
    "Customer success, CRM and live rooms — authorization in Core, zero business rules in the browser.",
  brandFoot: "Core Platform · membership-aware · rooms",
  forgotTitle: "Reset password",
  forgotLede:
    "Enter the account email. If an active membership exists, we will send a reset link.",
  forgotSubmit: "Send link",
  forgotSending: "Sending…",
  forgotBack: "Back to sign in",
  forgotDoneTitle: "Check your email",
  forgotDoneBody:
    "If the account exists, the link arrives shortly. In local setups the link may also appear below (log mailer).",
  forgotDebugLink: "Open reset link (local)",
  forgotNetworkFail: "Network error while requesting a reset.",
  resetTitle: "New password",
  resetLede: "Choose a new password to get back into the workspace.",
  resetSubmit: "Save password",
  resetSubmitting: "Saving…",
  resetDoneTitle: "Password updated",
  resetDoneBody: "You can now sign in with the new password.",
  resetMissingParams: "Incomplete link. Request a new reset.",
  resetConfirmLabel: "Confirm password",
  resetNetworkFail: "Network error while resetting the password.",
  resetInvalidToken: "This reset link is invalid or expired. Request a new one.",
  navDashboard: "Dashboard",
  navSession: "Account",
  navServices: "Diagnostics",
  navAccounts: "Accounts",
  navTickets: "Tickets",
  navTeam: "Team",
  navBilling: "Subscription",
  navKnowledge: "Knowledge",
  navWorkflows: "Workflows",
  navNotifications: "Notifications",
  navAccount: "Account",
  navDiagnostics: "Diagnostics",
  leave: "Sign out",
  tenantLabel: "Tenant",
  tenantSwitchHint: "Switch organization",
  roomOnline: "Room online",
  roomIdle: "Room —",
  roomReverbMissing: "API ok · Reverb key missing",
  roomConnecting: "connecting…",
  roomPresent: "present",
  roomFail: "fail: {detail}",
  workspaceLoadFail: "Failed to load workspace.",
  workspaceTitle: "Account",
  workspaceLede:
    "Your profile and active tenant context. Locale and theme prefs stay in the topbar.",
  loadingContext: "Loading context…",
  copy: "Copy",
  copied: "Copied",
  dashboardTitle: "Dashboard",
  dashboardLede:
    "Revenue, account health and activity for the active tenant. Switch organization in the topbar to see another portfolio.",
  personaHqBadge: "HQ · master",
  personaHqLede:
    "You are on Nexus Demo (master operator): full CRM, team with password, billing, diagnostics and AI reply suggest (stub).",
  personaAgentBadge: "Partner · agent",
  personaAgentLede:
    "You are on Nexus Partner (common agent): ticket queues and read-only accounts. Team, billing and AI live in HQ.",
  accountsReadOnlyNote: "On this tenant you can only view accounts — mutations belong to HQ.",
  teamPassword: "Password",
  teamPasswordConfirm: "Confirm password",
  ticketsStatusFail: "Failed to update ticket status.",
  ticketsAiSuggest: "Suggest reply (AI)",
  ticketsAiSuggesting: "Generating…",
  ticketsAiFail: "Failed to request AI suggestion.",
  ticketsAiStubNote: "Answer from AI Gateway in stub mode (no external provider).",
  filterPeriod: "Period",
  filterSegment: "Segment",
  filterChannel: "Channel",
  period7: "7 days",
  period30: "30 days",
  period90: "90 days",
  segmentAll: "All",
  segmentEnterprise: "Enterprise",
  segmentSmb: "SMB",
  channelAll: "All",
  channelDirect: "Direct",
  channelPartner: "Partner",
  kpiRevenue: "Period revenue",
  kpiAccounts: "Active accounts",
  kpiNps: "Avg NPS",
  kpiChurn: "Churn risk",
  chartRevenue: "Revenue by week",
  chartActivity: "Activity (touches)",
  tableTitle: "Accounts",
  colAccount: "Account",
  colSegment: "Segment",
  colChannel: "Channel",
  colMrr: "MRR",
  colHealth: "Health",
  colOwner: "Owner",
  searchPlaceholder: "Filter by account or owner…",
  downloadCsv: "Download CSV",
  emailReport: "Send by email",
  emailModalTitle: "Send report",
  emailModalLede:
    "Opens your mail client with a summary and CSV body. No Core mail server yet.",
  emailSend: "Open email",
  emailCancel: "Cancel",
  emailOpened: "Mail client opened.",
  demoBadge: "Demo data",
  dashboardLoadFail: "Failed to load analytics.",
  dashboardLoadHint:
    "The demo user already has access (owner/admin on tenants). Browser failures are usually CORS or Analytics down — retry.",
  dashboardRetry: "Try again",
  localeLabel: "Language",
  currencyLabel: "Currency",
  themeLabel: "Theme",
  themeLight: "Light",
  themeDark: "Dark",
  themeMixed: "Mixed",
  themePreviewHint: "Hover to preview",
  healthHealthy: "Healthy",
  healthWatch: "Watch",
  healthRisk: "Risk",
  filterHealth: "Health",
  healthAll: "All",
  filterStatus: "Status",
  statusAll: "All",
  statusOpen: "Open",
  statusSlaBreached: "SLA breached",
  statusClosed: "Closed",
  themeAll: "All",
  resultsCount: "{n} results",
  ticketsSearchLabel: "Search",
  ticketsSearchPlaceholder: "No., subject or description…",
  privacyRegion: "Data capture and privacy notice",
  privacyBannerBody:
    "We use technical session data (token, preferences) to authenticate and run the workspace. No third-party marketing.",
  privacyLink: "Privacy policy",
  termsLink: "Terms of use",
  privacyAccept: "Accept",
  privacyTitle: "Privacy policy",
  privacyBody:
    "Nexus One processes email, membership and UI preferences to provide the service. Sensitive Core data follows classification (RN-SEC-001) and encryption where applicable. Controller contact: privacy@nexus.local (demo).",
  termsTitle: "Terms of use",
  termsBody:
    "Portfolio demo environment. Use requires active tenant membership, ABAC deny-by-default (RN-AUTH-001) and no domain business rules in the browser (RN-FE-001).",
  legalClose: "Close",
  footerTagline: "Customer success platform",
  footerNavLabel: "Legal & policies",
  accountsTitle: "Accounts",
  accountsLede: "CRM for the active tenant — create, edit and filter accounts persisted in CX.",
  accountsScopeNote:
    "Health score is computed on the server (RN-CX-001). Full contacts / timeline / versioned lead score: later phases.",
  accountsEmpty: "No accounts for this filter. Adjust filters or create a new one.",
  accountsExport: "Export CSV",
  accountsSearchLabel: "Search",
  accountsLoadFail: "Failed to load CX accounts.",
  accountsSaveFail: "Failed to save account.",
  accountsCreateTitle: "New account",
  accountsEditTitle: "Edit account",
  accountsCreate: "Create account",
  accountsUpdate: "Save changes",
  accountsSaving: "Saving…",
  accountsCancel: "Cancel",
  accountsEdit: "Edit",
  accountsDelete: "Delete",
  accountsDeleteConfirm: "Delete this account from the tenant?",
  accountsTouches: "Touches",
  accountsContactEmail: "Contact (email)",
  ticketsTitle: "Tickets",
  ticketsLede:
    "Operational desk for the tenant: open tickets, reply on the thread, export the queue.",
  ticketsScopeNote:
    "Out of this MVP: live chat, document upload, and AI assistant.",
  ticketsEmpty: "No tickets for this filter. Adjust filters or open a ticket.",
  ticketsLoadFail: "Failed to load tickets.",
  ticketsSubject: "Subject",
  ticketsSubjectPlaceholder: "E.g. POS offline",
  ticketsDescription: "Description",
  ticketsDescriptionPlaceholder: "Context, impact, and steps already tried…",
  ticketsNoDescription: "No description.",
  ticketsTheme: "Theme",
  ticketThemeGeneral: "General",
  ticketThemeBilling: "Billing",
  ticketThemeTechnical: "Technical",
  ticketThemeOnboarding: "Onboarding",
  ticketThemeOther: "Other",
  ticketsComposeTitle: "Open ticket",
  ticketsCreate: "Open ticket",
  ticketsCreating: "Opening…",
  ticketsCreateFail: "Failed to create ticket.",
  ticketsSlaBreach: "Mark SLA breach",
  ticketsSlaFail: "Failed to mark SLA breach.",
  ticketsColNumber: "No.",
  ticketsColSubject: "Subject",
  ticketsColStatus: "Status",
  ticketsColSla: "SLA due",
  ticketsColActions: "Actions",
  ticketsOpen: "Open",
  ticketsExport: "Export CSV",
  ticketsDetailHint: "Select a ticket in the list to view description and reply.",
  ticketsProperties: "Properties",
  ticketsConversation: "Conversation",
  ticketsPriority: "Priority",
  ticketsAssignee: "Assignee (user id)",
  ticketsAssigneePlaceholder: "e.g. 1",
  priorityLow: "Low",
  priorityNormal: "Normal",
  priorityHigh: "High",
  priorityUrgent: "Urgent",
  ticketsThread: "Replies",
  ticketsThreadEmpty: "No replies on this ticket yet.",
  ticketsReply: "Reply",
  ticketsReplyPlaceholder: "Write an update for the customer/team…",
  ticketsReplySend: "Send reply",
  ticketsReplying: "Sending…",
  ticketsReplyFail: "Failed to send reply.",
  ticketsRealtimeNote:
    "List/replies are not full push; ticket presence and SLA events use Reverb.",
  ticketsPresence: "Presence",
  ticketsPresenceOffline: "Reverb missing / offline",
  ticketsPresenceCount: "{count} in room",
  teamTitle: "Team",
  teamLede: "Memberships for this environment. Owners and admins invite and change roles.",
  teamInvite: "Invite",
  teamInviting: "Inviting…",
  teamEmail: "Email",
  teamRole: "Role",
  teamStatus: "Status",
  teamRemove: "Remove",
  teamLoadFail: "Failed to load the team.",
  teamForbidden: "You cannot manage the team in this tenant.",
  billingTitle: "Subscription",
  billingLede: "Available plans and the active tenant subscription.",
  billingCurrent: "Current plan",
  billingNone: "No active subscription.",
  billingSubscribe: "Subscribe",
  billingPlans: "Plans",
  billingLoadFail: "Failed to load billing.",
  billingForbidden: "Only owners/admins can change the subscription.",
  knowledgeTitle: "Knowledge base",
  knowledgeLede: "Search and ingest via Knowledge Intelligence (Postgres).",
  knowledgeSearch: "Search",
  knowledgeSearchPlaceholder: "e.g. boleto, SLA, onboarding",
  knowledgeSearchFail: "Knowledge search failed.",
  knowledgeEmpty: "No approved documents for this query.",
  knowledgeIngestTitle: "Ingest document",
  knowledgeDocTitle: "Title",
  knowledgeDocBody: "Body",
  knowledgeIngest: "Index",
  knowledgeIngestOk: "Document indexed.",
  knowledgeIngestFail: "Failed to index document.",
  knowledgeReadonly: "This tenant can search only (no ingest).",
  workflowsTitle: "Workflows",
  workflowsLede: "Workflow Engine rules — run and audit in the tenant.",
  workflowsRules: "Rules",
  workflowsExecutions: "Recent executions",
  workflowsRun: "Run",
  workflowsRunning: "Running…",
  workflowsRunOk: "Execution {id} completed.",
  workflowsRunFail: "Failed to run workflow.",
  workflowsLoadFail: "Failed to load workflows.",
  workflowsEmpty: "No executions yet.",
  notificationsTitle: "Notifications",
  notificationsLede: "Notification service outbox (enqueue → Rabbit when available).",
  notificationsRabbit: "RabbitMQ",
  notificationsEnqueue: "Enqueue",
  notificationsEnqueuePending: "Enqueueing…",
  notificationsEnqueueOk: "Outbox {id} · {status}",
  notificationsEnqueueFail: "Failed to enqueue notification.",
  notificationsChannel: "Channel",
  notificationsTemplate: "Template",
  notificationsOutbox: "Recent outbox",
  notificationsEmpty: "Outbox empty.",
  notificationsLoadFail: "Failed to load outbox.",
  accountTitle: "Account",
  accountLede: "Your profile in this workspace. Locale/theme prefs stay in the topbar.",
  accountScopeNote:
    "You can edit the name only. Email is fixed. New users: Team tab (invite membership).",
  accountEmailHint: "Email cannot be edited on this screen.",
  accountTeamHint: "To add teammates, use Team (owner/admin).",
  accountSave: "Save name",
  accountSaving: "Saving…",
  accountSaved: "Name updated.",
  accountPasswordTitle: "Change password",
  accountPasswordCurrent: "Current password",
  accountPasswordNew: "New password",
  accountPasswordConfirm: "Confirm new password",
  accountPasswordSave: "Update password",
  accountPasswordSaving: "Updating…",
  accountPasswordSaved: "Password updated.",
  accountPasswordFail: "Could not update password.",
  accountAdvanced: "Advanced",
  kpiSubscription: "Subscription",
  servicesBadge: "SSO diagnostics",
  servicesTitle: "Diagnostics",
  servicesLede:
    "Authenticated health samples for satellites (owner/admin). Switch tenant in the topbar and refresh.",
  servicesRefresh: "Test again",
  servicesProbing: "Testing…",
  servicesHealth: "Health",
  servicesSample: "SSO sample",
  servicesHealthOk: "ok",
  servicesHealthFail: "fail",
  servicesSampleOk: "ok",
  servicesSampleFail: "fail",
  servicesSampleSkip: "no sample",
};

const es: Messages = {
  loginKicker: "Acceso a la plataforma",
  loginTitle: "Entrar al workspace",
  loginLede:
    "Usa el email del equipo. El tenant activo viene de la membership — sin ULID que completar.",
  userLabel: "Usuario",
  emailLabel: "Email de trabajo",
  emailPlaceholder: "tu@empresa.com",
  passwordLabel: "Contraseña",
  passwordPlaceholder: "Tu contraseña",
  showPassword: "Mostrar contraseña",
  hidePassword: "Ocultar contraseña",
  continue: "Continuar",
  signingIn: "Entrando…",
  forgotPassword: "Olvidé la contraseña",
  networkAuthFail: "Fallo de red al autenticar.",
  rateLimited: "Demasiados intentos. Espere un minuto e inténtelo de nuevo.",
  brandCopy:
    "Customer success, CRM y rooms en vivo — autorización en Core y cero reglas de negocio en el browser.",
  brandFoot: "Core Platform · membership-aware · rooms",
  forgotTitle: "Restablecer contraseña",
  forgotLede:
    "Indica el email de la cuenta. Si hay membership activa, enviaremos el enlace.",
  forgotSubmit: "Enviar enlace",
  forgotSending: "Enviando…",
  forgotBack: "Volver al login",
  forgotDoneTitle: "Revisa tu email",
  forgotDoneBody:
    "Si la cuenta existe, el enlace llega en breve. En local el enlace también puede aparecer abajo (mailer log).",
  forgotDebugLink: "Abrir enlace de reset (local)",
  forgotNetworkFail: "Fallo de red al solicitar el restablecimiento.",
  resetTitle: "Nueva contraseña",
  resetLede: "Elige una contraseña nueva para volver al workspace.",
  resetSubmit: "Guardar contraseña",
  resetSubmitting: "Guardando…",
  resetDoneTitle: "Contraseña actualizada",
  resetDoneBody: "Ya puedes entrar con la nueva contraseña.",
  resetMissingParams: "Enlace incompleto. Solicita un nuevo reset.",
  resetConfirmLabel: "Confirmar contraseña",
  resetNetworkFail: "Fallo de red al restablecer la contraseña.",
  resetInvalidToken: "El enlace de restablecimiento no es válido o expiró. Solicite otro.",
  navDashboard: "Dashboard",
  navSession: "Cuenta",
  navServices: "Diagnóstico",
  navAccounts: "Cuentas",
  navTickets: "Tickets",
  navTeam: "Equipo",
  navBilling: "Suscripción",
  navKnowledge: "Knowledge",
  navWorkflows: "Workflows",
  navNotifications: "Notificaciones",
  navAccount: "Cuenta",
  navDiagnostics: "Diagnóstico",
  leave: "Salir",
  tenantLabel: "Tenant",
  tenantSwitchHint: "Cambiar organización",
  roomOnline: "Room online",
  roomIdle: "Room —",
  roomReverbMissing: "API ok · clave Reverb ausente",
  roomConnecting: "conectando…",
  roomPresent: "presente",
  roomFail: "fallo: {detail}",
  workspaceLoadFail: "Error al cargar el workspace.",
  workspaceTitle: "Cuenta",
  workspaceLede:
    "Tu perfil y el contexto del tenant activo. Preferencias de idioma y tema quedan en la topbar.",
  loadingContext: "Cargando contexto…",
  copy: "Copiar",
  copied: "Copiado",
  dashboardTitle: "Dashboard",
  dashboardLede:
    "Ingresos, salud de cuentas y actividad del tenant activo. Cambia la organización en la topbar para ver otro portafolio.",
  personaHqBadge: "HQ · master",
  personaHqLede:
    "Estás en Nexus Demo (operador master): CRM completo, equipo con contraseña, billing, diagnóstico y sugerencia IA (stub).",
  personaAgentBadge: "Partner · agente",
  personaAgentLede:
    "Estás en Nexus Partner (agente común): colas de tickets y cuentas en lectura. Equipo, billing e IA viven en el HQ.",
  accountsReadOnlyNote: "En este tenant solo consultas cuentas — las mutaciones son del HQ.",
  teamPassword: "Contraseña",
  teamPasswordConfirm: "Confirmar contraseña",
  ticketsStatusFail: "Error al actualizar el estado del ticket.",
  ticketsAiSuggest: "Sugerir respuesta (IA)",
  ticketsAiSuggesting: "Generando…",
  ticketsAiFail: "Error al pedir sugerencia a la IA.",
  ticketsAiStubNote: "Respuesta del AI Gateway en modo stub (sin provider externo).",
  filterPeriod: "Periodo",
  filterSegment: "Segmento",
  filterChannel: "Canal",
  period7: "7 días",
  period30: "30 días",
  period90: "90 días",
  segmentAll: "Todos",
  segmentEnterprise: "Enterprise",
  segmentSmb: "SMB",
  channelAll: "Todos",
  channelDirect: "Directo",
  channelPartner: "Partner",
  kpiRevenue: "Ingresos del periodo",
  kpiAccounts: "Cuentas activas",
  kpiNps: "NPS medio",
  kpiChurn: "Riesgo de churn",
  chartRevenue: "Ingresos por semana",
  chartActivity: "Actividad (touches)",
  tableTitle: "Cuentas",
  colAccount: "Cuenta",
  colSegment: "Segmento",
  colChannel: "Canal",
  colMrr: "MRR",
  colHealth: "Salud",
  colOwner: "Owner",
  searchPlaceholder: "Filtrar por cuenta u owner…",
  downloadCsv: "Descargar CSV",
  emailReport: "Enviar por email",
  emailModalTitle: "Enviar informe",
  emailModalLede:
    "Abre el cliente de email con resumen y CSV en el cuerpo. Sin servidor de mail en Core aún.",
  emailSend: "Abrir email",
  emailCancel: "Cancelar",
  emailOpened: "Cliente de email abierto.",
  demoBadge: "Datos demo",
  dashboardLoadFail: "Error al cargar analytics.",
  dashboardLoadHint:
    "El usuario demo ya tiene acceso (owner/admin). Si falla en el navegador, suele ser CORS o Analytics caído — reintenta.",
  dashboardRetry: "Reintentar",
  localeLabel: "Idioma",
  currencyLabel: "Moneda",
  themeLabel: "Tema",
  themeLight: "Claro",
  themeDark: "Oscuro",
  themeMixed: "Mixto",
  themePreviewHint: "Pasa el ratón para previsualizar",
  healthHealthy: "Saludable",
  healthWatch: "Atención",
  healthRisk: "Riesgo",
  filterHealth: "Health",
  healthAll: "Todos",
  filterStatus: "Estado",
  statusAll: "Todos",
  statusOpen: "Abierto",
  statusSlaBreached: "SLA incumplido",
  statusClosed: "Cerrado",
  themeAll: "Todos",
  resultsCount: "{n} resultados",
  ticketsSearchLabel: "Búsqueda",
  ticketsSearchPlaceholder: "Nº, asunto o descripción…",
  privacyRegion: "Aviso de captura de datos y privacidad",
  privacyBannerBody:
    "Usamos datos técnicos de sesión (token, preferencias) para autenticar y operar el workspace. Sin marketing de terceros.",
  privacyLink: "Política de privacidad",
  termsLink: "Términos de uso",
  privacyAccept: "Acepto",
  privacyTitle: "Política de privacidad",
  privacyBody:
    "Nexus One procesa email, membership y preferencias de UI para prestar el servicio. Datos sensibles en Core siguen clasificación (RN-SEC-001) y cifrado cuando aplica. Contacto: privacy@nexus.local (demo).",
  termsTitle: "Términos de uso",
  termsBody:
    "Entorno demo del Portafolio. El uso exige membership activa, ABAC deny-by-default (RN-AUTH-001) y cero reglas de negocio en el browser (RN-FE-001).",
  legalClose: "Cerrar",
  footerTagline: "Customer success platform",
  footerNavLabel: "Legal y políticas",
  accountsTitle: "Cuentas",
  accountsLede: "CRM del tenant activo — crea, edita y filtra cuentas persistidas en CX.",
  accountsScopeNote:
    "Health score calculado en servidor (RN-CX-001). Contactos completos / timeline / lead score versionado: fases siguientes.",
  accountsEmpty: "Ninguna cuenta en este filtro. Ajusta filtros o crea una nueva.",
  accountsExport: "Exportar CSV",
  accountsSearchLabel: "Búsqueda",
  accountsLoadFail: "Error al cargar cuentas de CX.",
  accountsSaveFail: "Error al guardar cuenta.",
  accountsCreateTitle: "Nueva cuenta",
  accountsEditTitle: "Editar cuenta",
  accountsCreate: "Crear cuenta",
  accountsUpdate: "Guardar cambios",
  accountsSaving: "Guardando…",
  accountsCancel: "Cancelar",
  accountsEdit: "Editar",
  accountsDelete: "Eliminar",
  accountsDeleteConfirm: "¿Eliminar esta cuenta del tenant?",
  accountsTouches: "Touches",
  accountsContactEmail: "Contacto (email)",
  ticketsTitle: "Tickets",
  ticketsLede:
    "Mesa operativa del tenant: abrir ticket, responder en el hilo y exportar la cola.",
  ticketsScopeNote:
    "Fuera de este MVP: chat en vivo, subida de documentos y asistente de IA.",
  ticketsEmpty: "Ningún ticket en este filtro. Ajusta filtros o abre un ticket.",
  ticketsLoadFail: "Error al cargar tickets.",
  ticketsSubject: "Asunto",
  ticketsSubjectPlaceholder: "Ej.: POS fuera de línea",
  ticketsDescription: "Descripción",
  ticketsDescriptionPlaceholder: "Contexto, impacto y pasos ya intentados…",
  ticketsNoDescription: "Sin descripción.",
  ticketsTheme: "Tema",
  ticketThemeGeneral: "General",
  ticketThemeBilling: "Billing",
  ticketThemeTechnical: "Técnico",
  ticketThemeOnboarding: "Onboarding",
  ticketThemeOther: "Otro",
  ticketsComposeTitle: "Abrir ticket",
  ticketsCreate: "Abrir ticket",
  ticketsCreating: "Abriendo…",
  ticketsCreateFail: "Error al crear ticket.",
  ticketsSlaBreach: "Marcar SLA breach",
  ticketsSlaFail: "Error al marcar SLA breach.",
  ticketsColNumber: "Nº",
  ticketsColSubject: "Asunto",
  ticketsColStatus: "Estado",
  ticketsColSla: "SLA hasta",
  ticketsColActions: "Acciones",
  ticketsOpen: "Abrir",
  ticketsExport: "Exportar CSV",
  ticketsDetailHint: "Selecciona un ticket de la lista para ver descripción y responder.",
  ticketsProperties: "Propiedades",
  ticketsConversation: "Conversación",
  ticketsPriority: "Prioridad",
  ticketsAssignee: "Responsable (user id)",
  ticketsAssigneePlaceholder: "ej.: 1",
  priorityLow: "Baja",
  priorityNormal: "Normal",
  priorityHigh: "Alta",
  priorityUrgent: "Urgente",
  ticketsThread: "Respuestas",
  ticketsThreadEmpty: "Aún no hay respuestas en este ticket.",
  ticketsReply: "Responder",
  ticketsReplyPlaceholder: "Escribe una actualización para el cliente/equipo…",
  ticketsReplySend: "Enviar respuesta",
  ticketsReplying: "Enviando…",
  ticketsReplyFail: "Error al enviar respuesta.",
  ticketsRealtimeNote:
    "Lista/respuestas no son push completo; presence del ticket y eventos SLA usan Reverb.",
  ticketsPresence: "Presence",
  ticketsPresenceOffline: "Reverb ausente / offline",
  ticketsPresenceCount: "{count} en la room",
  teamTitle: "Equipo",
  teamLede: "Memberships de este entorno. Owner y admin invitan y cambian roles.",
  teamInvite: "Invitar",
  teamInviting: "Invitando…",
  teamEmail: "Email",
  teamRole: "Rol",
  teamStatus: "Estado",
  teamRemove: "Quitar",
  teamLoadFail: "Error al cargar el equipo.",
  teamForbidden: "Sin permiso para gestionar el equipo en este tenant.",
  billingTitle: "Suscripción",
  billingLede: "Planes disponibles y suscripción del tenant activo.",
  billingCurrent: "Plan actual",
  billingNone: "Sin suscripción activa.",
  billingSubscribe: "Suscribirse",
  billingPlans: "Planes",
  billingLoadFail: "Error al cargar billing.",
  billingForbidden: "Solo owner/admin cambian la suscripción.",
  knowledgeTitle: "Base de conocimiento",
  knowledgeLede: "Búsqueda e ingesta en Knowledge Intelligence (Postgres).",
  knowledgeSearch: "Buscar",
  knowledgeSearchPlaceholder: "ej.: boleto, SLA, onboarding",
  knowledgeSearchFail: "Error al buscar en Knowledge.",
  knowledgeEmpty: "No hay documentos aprobados para esta búsqueda.",
  knowledgeIngestTitle: "Ingerir documento",
  knowledgeDocTitle: "Título",
  knowledgeDocBody: "Cuerpo",
  knowledgeIngest: "Indexar",
  knowledgeIngestOk: "Documento indexado.",
  knowledgeIngestFail: "Error al indexar documento.",
  knowledgeReadonly: "En este tenant solo consultas (sin ingesta).",
  workflowsTitle: "Workflows",
  workflowsLede: "Reglas del Workflow Engine — ejecuta y audita en el tenant.",
  workflowsRules: "Reglas",
  workflowsExecutions: "Ejecuciones recientes",
  workflowsRun: "Ejecutar",
  workflowsRunning: "Ejecutando…",
  workflowsRunOk: "Ejecución {id} completada.",
  workflowsRunFail: "Error al ejecutar workflow.",
  workflowsLoadFail: "Error al cargar workflows.",
  workflowsEmpty: "Aún no hay ejecuciones.",
  notificationsTitle: "Notificaciones",
  notificationsLede: "Outbox del servicio Notification (enqueue → Rabbit si está disponible).",
  notificationsRabbit: "RabbitMQ",
  notificationsEnqueue: "Encolar",
  notificationsEnqueuePending: "Encolando…",
  notificationsEnqueueOk: "Outbox {id} · {status}",
  notificationsEnqueueFail: "Error al encolar notificación.",
  notificationsChannel: "Canal",
  notificationsTemplate: "Template",
  notificationsOutbox: "Outbox reciente",
  notificationsEmpty: "Outbox vacío.",
  notificationsLoadFail: "Error al cargar outbox.",
  accountTitle: "Cuenta",
  accountLede: "Tu perfil en este workspace. Preferencias de idioma/tema quedan en la topbar.",
  accountScopeNote:
    "Aquí solo editas el nombre. El email es fijo. Nuevos usuarios: pestaña Equipo (invitar).",
  accountEmailHint: "El email no se edita en esta pantalla.",
  accountTeamHint: "Para dar de alta colegas, usa Equipo (owner/admin).",
  accountSave: "Guardar nombre",
  accountSaving: "Guardando…",
  accountSaved: "Nombre actualizado.",
  accountPasswordTitle: "Cambiar contraseña",
  accountPasswordCurrent: "Contraseña actual",
  accountPasswordNew: "Nueva contraseña",
  accountPasswordConfirm: "Confirmar nueva contraseña",
  accountPasswordSave: "Actualizar contraseña",
  accountPasswordSaving: "Actualizando…",
  accountPasswordSaved: "Contraseña actualizada.",
  accountPasswordFail: "No se pudo actualizar la contraseña.",
  accountAdvanced: "Avanzado",
  kpiSubscription: "Suscripción",
  servicesBadge: "Diagnóstico SSO",
  servicesTitle: "Diagnóstico",
  servicesLede:
    "Health y muestra autenticada de satélites (owner/admin). Cambia el tenant en la topbar y actualiza.",
  servicesRefresh: "Probar de nuevo",
  servicesProbing: "Probando…",
  servicesHealth: "Health",
  servicesSample: "Muestra SSO",
  servicesHealthOk: "ok",
  servicesHealthFail: "fallo",
  servicesSampleOk: "ok",
  servicesSampleFail: "fallo",
  servicesSampleSkip: "sin muestra",
};

export const dictionaries: Record<Locale, Messages> = {
  "pt-BR": ptBR,
  en,
  es,
};
