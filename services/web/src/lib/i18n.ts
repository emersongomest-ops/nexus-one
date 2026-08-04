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
  invalidCredentials: string;
  forbiddenGeneric: string;
  serverErrorGeneric: string;
  requestFailedGeneric: string;
  notFoundKicker: string;
  notFoundTitle: string;
  notFoundLede: string;
  notFoundHome: string;
  notFoundWorkspace: string;
  pageErrorKicker: string;
  pageErrorBadge: string;
  pageErrorTitle: string;
  pageErrorLede: string;
  pageErrorDigest: string;
  pageErrorRetry: string;
  chartSeriesSummary: string;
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
  navKanban: string;
  navGmud: string;
  navAgent: string;
  navOpsTeams: string;
  navOpsSectors: string;
  navApproverGroups: string;
  navTeam: string;
  navPermissions: string;
  navBilling: string;
  navKnowledge: string;
  navWorkflows: string;
  navNotifications: string;
  navAudit: string;
  navAi: string;
  navAccount: string;
  navDiagnostics: string;
  navAppLogs: string;
  navTenants: string;
  tenantsTitle: string;
  tenantsLede: string;
  tenantsScopeNote: string;
  tenantsLoadFail: string;
  tenantsSaveFail: string;
  tenantsName: string;
  tenantsSlug: string;
  tenantsStatus: string;
  tenantsPlan: string;
  tenantsSeats: string;
  tenantsActions: string;
  tenantsCreate: string;
  tenantsSuspend: string;
  tenantsActivate: string;
  tenantsArchive: string;
  tenantsArchived: string;
  navMore: string;
  navMoreOps: string;
  navMoreAdmin: string;
  navMoreSystem: string;
  navWorkspace: string;
  leave: string;
  userMenuLabel: string;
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
  teamFullName: string;
  teamCpf: string;
  teamJobTitle: string;
  teamSelectTeam: string;
  teamSelectProfile: string;
  teamNewUserHint: string;
  teamPasswordMismatch: string;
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
  dashboardLoadTimeout: string;
  dashboardLoadHint: string;
  dashboardRetry: string;
  localeLabel: string;
  currencyLabel: string;
  currencyNameBRL: string;
  currencyNameUSD: string;
  currencyNameEUR: string;
  currencyConversionHint: string;
  themeLabel: string;
  themeLight: string;
  themeDark: string;
  themeMixed: string;
  themePreviewHint: string;
  navLayoutLabel: string;
  navLayoutVertical: string;
  navLayoutHorizontal: string;
  userMenuAccount: string;
  userMenuProfile: string;
  healthHealthy: string;
  healthWatch: string;
  healthRisk: string;
  filterHealth: string;
  healthAll: string;
  filterStatus: string;
  statusAll: string;
  statusOpen: string;
  statusGmud: string;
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
  footerFxLabel: string;
  footerFxLab: string;
  footerFxLive: string;
  footerFxAsOf: string;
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
  kanbanTitle: string;
  kanbanLede: string;
  kanbanBoardLabel: string;
  kanbanNewBoard: string;
  kanbanBoardNamePlaceholder: string;
  kanbanNewColumn: string;
  kanbanColumnPlaceholder: string;
  kanbanNewCard: string;
  kanbanCardPlaceholder: string;
  kanbanTargetColumn: string;
  kanbanDeleteColumnTitle: string;
  kanbanDeleteCardTitle: string;
  kanbanDeleteConfirmBody: string;
  kanbanConfirmDelete: string;
  kanbanCancel: string;
  kanbanNoColumnsHint: string;
  kanbanAddMore: string;
  gmudTitle: string;
  gmudLede: string;
  gmudQueueTitle: string;
  gmudQueueEmpty: string;
  gmudBoardTitle: string;
  gmudCreateTitle: string;
  gmudCreateAction: string;
  gmudSectionRequest: string;
  gmudSectionPlanning: string;
  gmudSectionPeople: string;
  gmudSectionLinks: string;
  gmudRequestingArea: string;
  gmudRequestingSector: string;
  gmudSectorPlaceholder: string;
  gmudAreaManualHint: string;
  gmudWhatWhy: string;
  gmudScheduledAt: string;
  gmudRiskLevel: string;
  gmudRiskUnset: string;
  gmudRiskLow: string;
  gmudRiskMedium: string;
  gmudRiskHigh: string;
  gmudImplWindow: string;
  gmudValidationWindow: string;
  gmudRollbackPlan: string;
  gmudPreTests: string;
  gmudImpactedAreas: string;
  gmudUserImpactDuring: string;
  gmudUserImpactAfter: string;
  gmudEndUsersImpacts: string;
  gmudPostVerification: string;
  gmudClosingNotes: string;
  gmudApprovers: string;
  gmudApproversHint: string;
  gmudApproversPlaceholder: string;
  gmudImplTeams: string;
  gmudImplTeamsPlaceholder: string;
  gmudImplUsers: string;
  gmudImplUsersPlaceholder: string;
  gmudStagesTitle: string;
  gmudStageAwaiting: string;
  gmudStageApproved: string;
  gmudStageAnalysis: string;
  gmudStageDevelopment: string;
  gmudStageTesting: string;
  gmudStageClosed: string;
  gmudStageCancelled: string;
  gmudApproverApproved: string;
  gmudApproverPending: string;
  gmudPlanningTitle: string;
  gmudLinkedTickets: string;
  gmudLinkedCards: string;
  gmudLinkTicket: string;
  gmudLinkCard: string;
  gmudLinkTicketPlaceholder: string;
  gmudLinkCardPlaceholder: string;
  gmudApprove: string;
  gmudAdvance: string;
  gmudCancelAction: string;
  gmudValidationAreaApprovers: string;
  gmudMultiPickSearch: string;
  gmudMultiPickEmpty: string;
  gmudNoValue: string;
  agentTitle: string;
  agentLede: string;
  agentScopeNote: string;
  agentStepTicket: string;
  agentStepKb: string;
  agentStepAi: string;
  agentPickTicket: string;
  agentPickPlaceholder: string;
  agentNeedTicket: string;
  agentKbHint: string;
  agentKbAction: string;
  agentKbPending: string;
  agentKbFail: string;
  agentKbEmpty: string;
  agentCitationCount: string;
  agentAiAction: string;
  agentAiLocked: string;
  agentDraftPlaceholder: string;
  agentReplySend: string;
  agentReplySent: string;
  agentThreadCount: string;
  agentEmptyTicketTitle: string;
  agentEmptyTicketHint: string;
  opsTeamsTitle: string;
  opsTeamsLede: string;
  opsTeamsEmpty: string;
  opsTeamsCreate: string;
  opsSectorsTitle: string;
  opsSectorsLede: string;
  opsSectorsEmpty: string;
  opsSectorsCreate: string;
  approverGroupsTitle: string;
  approverGroupsLede: string;
  approverGroupsEmpty: string;
  approverGroupsCreate: string;
  orgGroupName: string;
  orgGroupDescription: string;
  orgGroupMembers: string;
  orgGroupMembersCount: string;
  orgGroupDeleteConfirm: string;
  ticketsDashOpen: string;
  ticketsDashAwaiting: string;
  ticketsDashAtRisk: string;
  ticketsDashBreached: string;
  ticketsDashGmud: string;
  ticketsViewList: string;
  ticketsViewKanban: string;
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
  ticketsTeam: string;
  ticketsArea: string;
  ticketsTeamPlaceholder: string;
  ticketsAreaPlaceholder: string;
  ticketsOpenedBy: string;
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
  roleOwner: string;
  roleAdmin: string;
  roleMember: string;
  roleAgent: string;
  membershipActive: string;
  membershipInvited: string;
  membershipSuspended: string;
  membershipRevoked: string;
  billingTitle: string;
  billingLede: string;
  billingCurrent: string;
  billingNone: string;
  billingSubscribe: string;
  billingPlans: string;
  billingSeats: string;
  billingFeatures: string;
  billingLoadFail: string;
  billingForbidden: string;
  knowledgeTitle: string;
  knowledgeLede: string;
  knowledgeScopeNote: string;
  knowledgeSearch: string;
  knowledgeSearchPlaceholder: string;
  knowledgeSearchFail: string;
  knowledgeEmpty: string;
  knowledgeEmptyHint: string;
  knowledgeCitationsTitle: string;
  knowledgeMode: string;
  knowledgeScore: string;
  knowledgeShowContext: string;
  knowledgeHideContext: string;
  knowledgeDocsTitle: string;
  knowledgeDocsEmpty: string;
  knowledgeDocsFail: string;
  knowledgeDocsApproved: string;
  knowledgeDocsDraft: string;
  knowledgeVisibleToUsers: string;
  knowledgeDocsVersion: string;
  knowledgePublishHint: string;
  knowledgeIngestTitle: string;
  knowledgeDocTitle: string;
  knowledgeDocBody: string;
  knowledgeIngest: string;
  knowledgeIngestOk: string;
  knowledgeIngestFail: string;
  knowledgeReadonly: string;
  knowledgeLimitsHint: string;
  knowledgeFileLabel: string;
  knowledgeFileHint: string;
  knowledgeFileImageDesc: string;
  knowledgeOcrHint: string;
  knowledgeOcrRunning: string;
  knowledgeOcrOk: string;
  knowledgeOcrFail: string;
  knowledgeFileTooLarge: string;
  knowledgeFileUnsupported: string;
  knowledgeFileBadMagic: string;
  knowledgeFileEmpty: string;
  knowledgeFileReadFail: string;
  knowledgeFileLoaded: string;
  knowledgeBodyTooLong: string;
  knowledgePublishScopeLabel: string;
  knowledgePublishScopeTenant: string;
  knowledgePublishScopePlatform: string;
  knowledgePublishTenantsLabel: string;
  knowledgePublishTenantsHint: string;
  knowledgePublishTenantsFail: string;
  knowledgePublishNeedTenants: string;
  knowledgePublishNeedSuper: string;
  knowledgeIngestOkPlatform: string;
  knowledgeOpenAiCta: string;
  knowledgeOpenAiHint: string;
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
  workflowsWhen: string;
  workflowsThen: string;
  workflowsElse: string;
  workflowsSe: string;
  workflowsEntao: string;
  workflowsSenao: string;
  wfOpEq: string;
  wfOpNeq: string;
  wfOpGt: string;
  wfOpGte: string;
  wfOpLt: string;
  wfOpLte: string;
  wfActionNotifyOps: string;
  wfActionRaisePriority: string;
  wfActionEnqueueNotification: string;
  wfActionAudit: string;
  wfActionEscalateSupervisor: string;
  workflowsNotifyOk: string;
  workflowsBuilder: string;
  workflowsCanvas: string;
  workflowsCanvasLede: string;
  workflowsCanvasSelect: string;
  workflowsCanvasDrag: string;
  workflowsName: string;
  workflowsAddCondition: string;
  workflowsAddAction: string;
  workflowsCreate: string;
  workflowsCreating: string;
  workflowsCreateOk: string;
  workflowsCreateFail: string;
  workflowsDelete: string;
  workflowsValue: string;
  workflowsChannel: string;
  workflowsPaletteTitle: string;
  workflowsPaletteLede: string;
  workflowsPaletteCondition: string;
  workflowsPaletteAction: string;
  workflowsTrigger: string;
  workflowsTriggerHint: string;
  workflowsDropHintWhen: string;
  workflowsDropHintThen: string;
  workflowsDropHintElse: string;
  workflowsRemoveNode: string;
  workflowsSave: string;
  workflowsSaving: string;
  workflowsSaveOk: string;
  workflowsSaveFail: string;
  workflowsNewRule: string;
  workflowsEdit: string;
  workflowsEditing: string;
  workflowsNamePlaceholder: string;
  notificationsTitle: string;
  notificationsLede: string;
  ticketsKbSearch: string;
  ticketsKbSearching: string;
  ticketsKbEmpty: string;
  ticketsKbFail: string;
  ticketsCitations: string;
  ticketsCitationSource: string;
  notificationsRabbit: string;
  notificationsEnqueue: string;
  notificationsEnqueuePending: string;
  notificationsEnqueueOk: string;
  notificationsEnqueueFail: string;
  notificationsChannel: string;
  notificationsInAppOnly: string;
  notificationsChannelInApp: string;
  notificationsTemplate: string;
  notificationsTemplateHint: string;
  notificationsTemplateOpsManual: string;
  notificationsTemplateWelcome: string;
  notificationsTemplateAlert: string;
  notificationsTemplatePasswordReset: string;
  notificationsTemplateGeneric: string;
  notificationsTemplateTicketSla: string;
  notificationsOutbox: string;
  notificationsEmpty: string;
  notificationsDelivered: string;
  notificationsDeliveredLede: string;
  notificationsDeliveredEmpty: string;
  notificationsAlertTitle: string;
  notificationsAlertBody: string;
  notificationsAlertClose: string;
  alertsTitle: string;
  alertsLede: string;
  alertsCompose: string;
  alertsComposeTitle: string;
  alertsFieldTitle: string;
  alertsFieldBody: string;
  alertsFieldPriority: string;
  alertsFieldAudience: string;
  alertsAudienceTenant: string;
  alertsAudienceRole: string;
  alertsFieldRole: string;
  alertsFieldSchedule: string;
  alertsScheduleHint: string;
  alertsSend: string;
  alertsSending: string;
  alertsSendOk: string;
  alertsSendFail: string;
  alertsSentTitle: string;
  alertsSentEmpty: string;
  alertsRecipients: string;
  alertsPendingTitle: string;
  alertsPendingAck: string;
  alertsPendingCount: string;
  notificationsLoadFail: string;
  alertsForbidden: string;
  alertsFieldRecipients: string;
  alertsRecipientsAll: string;
  alertsRecipientsRole: string;
  alertsRecipientsPeople: string;
  alertsScheduleNow: string;
  alertsSendPending: string;
  alertsMoreQueued: string;
  alertPriority_low: string;
  alertPriority_normal: string;
  alertPriority_high: string;
  alertPriority_critical: string;
  permissionsTitle: string;
  permissionsLede: string;
  permissionsLoadFail: string;
  permissionsNewProfile: string;
  permissionsFieldName: string;
  permissionsFieldDescription: string;
  permissionsFieldScope: string;
  permissionsScopeTenant: string;
  permissionsScopePlatform: string;
  permissionsFieldCapabilities: string;
  permissionsFieldVisibleToClient: string;
  permissionsFieldGrantsSuper: string;
  permissionsFieldTenants: string;
  permissionsCreate: string;
  permissionsCreatePending: string;
  permissionsCreateOk: string;
  permissionsCreateFail: string;
  permissionsUpdateFail: string;
  permissionsListTitle: string;
  permissionsListEmpty: string;
  permissionsHideFromClient: string;
  permissionsDelete: string;
  permissionsDeleteConfirm: string;
  permissionsDeleteFail: string;
  capabilityTicketsManage: string;
  capabilityTeamManage: string;
  capabilityBillingManage: string;
  capabilityWorkflowsManage: string;
  capabilityAlertsSend: string;
  capabilityKnowledgeManage: string;
  capabilityDiagnosticsView: string;
  capabilityPermissionsManage: string;
  chatTitle: string;
  chatLede: string;
  chatLedeShort: string;
  chatFab: string;
  chatClose: string;
  chatNeedPeer: string;
  chatPeer: string;
  chatMessage: string;
  chatPlaceholder: string;
  chatSend: string;
  chatSending: string;
  chatSendOk: string;
  chatSendFail: string;
  chatLoadFail: string;
  chatEmpty: string;
  chatYou: string;
  chatThem: string;
  chatWidgetHint: string;
  chatInbox: string;
  chatEmptyOffline: string;
  chatBroadcastHint: string;
  chatAudienceDirect: string;
  chatAudienceTenant: string;
  chatAudienceRole: string;
  chatAudienceTag: string;
  chatAudienceSystem: string;
  teamTags: string;
  presenceAvailable: string;
  presenceBusy: string;
  presenceAway: string;
  presenceUnavailable: string;
  presencePickStatus: string;
  accountTitle: string;
  accountLede: string;
  accountSectionProfile: string;
  accountSectionSecurity: string;
  accountSectionPrivacy: string;
  accountSectionActivity: string;
  accountMigrationHint: string;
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
  accountDsarTitle: string;
  accountDsarLede: string;
  accountDsarExport: string;
  accountDsarExportOk: string;
  accountDsarExportFail: string;
  accountDsarErase: string;
  accountDsarEraseConfirm: string;
  accountDsarEraseOk: string;
  accountDsarErasePartial: string;
  accountDsarEraseFail: string;
  accountAdvanced: string;
  accountAvatarTitle: string;
  accountAvatarHint: string;
  accountAvatarUpload: string;
  accountAvatarUploading: string;
  accountAvatarRemove: string;
  accountAvatarSaved: string;
  accountAvatarFail: string;
  accountCpfLabel: string;
  accountCpfHint: string;
  accountCpfInvalid: string;
  accountActivityTitle: string;
  accountActivityLede: string;
  accountActivityEmpty: string;
  accountActivityLoadMore: string;
  accountActivityFail: string;
  activityTypeAuthLogin: string;
  activityTypeAuthLogout: string;
  activityTypeMembershipInvited: string;
  activityTypeMembershipRevoked: string;
  auditTitle: string;
  auditLede: string;
  auditScopeNote: string;
  auditFilterType: string;
  auditFilterAll: string;
  auditRefresh: string;
  auditEmpty: string;
  auditEmptyHint: string;
  auditLoadFail: string;
  auditLoadMore: string;
  auditOpenAppLogs: string;
  appLogsTitle: string;
  appLogsLede: string;
  appLogsScopeNote: string;
  appLogsService: string;
  appLogsContains: string;
  appLogsCorrelation: string;
  appLogsRefresh: string;
  appLogsEmpty: string;
  appLogsEmptyHint: string;
  appLogsLoadFail: string;
  appLogsOpenAudit: string;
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
  servicesOpenProduct: string;
  obsTitle: string;
  obsLede: string;
  obsComposeHint: string;
  obsOpenHub: string;
  obsHubHint: string;
  obsCoreTitle: string;
  obsSupportTitle: string;
  obsNoEmbedNote: string;
  aiTitle: string;
  aiLede: string;
  aiScopeNote: string;
  aiForbidden: string;
  aiPrompts: string;
  aiPromptsEmpty: string;
  aiTry: string;
  aiPromptId: string;
  aiPromptBody: string;
  aiPromptPlaceholder: string;
  aiRun: string;
  aiRunning: string;
  aiAnswer: string;
  aiProvider: string;
  aiNoCitations: string;
  aiLoadFail: string;
  aiRunFail: string;
  aiNewChat: string;
  aiDeleteChat: string;
  aiConversations: string;
  aiConversationsEmpty: string;
  aiUntitled: string;
  aiEmptyTitle: string;
  aiEmptyLede: string;
  aiMode: string;
  aiYou: string;
  aiAssistant: string;
  aiCitationsShow: string;
  aiCitationsHide: string;
  aiEvalMeta: string;
  aiStubBadge: string;
  aiStubBadgeHint: string;
  aiSearch: string;
  aiSearchPlaceholder: string;
  aiSearchEmpty: string;
  aiRename: string;
  aiRenameHint: string;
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
  invalidCredentials: "Email ou senha incorretos. Confira e tente de novo.",
  forbiddenGeneric: "Você não tem permissão para esta ação.",
  serverErrorGeneric: "Algo deu errado no servidor. Tente de novo em instantes.",
  requestFailedGeneric: "Não foi possível concluir o pedido. Tente de novo.",
  notFoundKicker: "Página não encontrada",
  notFoundTitle: "Este caminho não existe",
  notFoundLede: "O endereço pode ter mudado ou o link está incorreto.",
  notFoundHome: "Ir para login",
  notFoundWorkspace: "Abrir workspace",
  pageErrorKicker: "Algo deu errado",
  pageErrorBadge: "Erro",
  pageErrorTitle: "Não foi possível renderizar esta tela",
  pageErrorLede: "Tente de novo. Se o problema continuar, volte ao login.",
  pageErrorDigest: "Ref: {digest}",
  pageErrorRetry: "Tentar novamente",
  chartSeriesSummary: "Série: {points}. Último: {last}.",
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
  navKanban: "Kanban",
  navGmud: "GMUD",
  navAgent: "Agente",
  navOpsTeams: "Times ops",
  navOpsSectors: "Setores",
  navApproverGroups: "Grupos",
  navTeam: "Membros",
  navPermissions: "Permissões",
  navBilling: "Plano",
  navKnowledge: "Base",
  navWorkflows: "Fluxos",
  navNotifications: "Alertas",
  navAudit: "Auditoria",
  navAi: "IA",
  navAccount: "Conta",
  navDiagnostics: "Diagnóstico",
  navAppLogs: "Logs app",
  navTenants: "Ambientes",
  tenantsTitle: "Ambientes (tenants)",
  tenantsLede: "Organizações da plataforma — delete arquiva sem apagar memberships.",
  tenantsScopeNote: "Restrito a platform.super. Delete arquiva (status archived).",
  tenantsLoadFail: "Falha ao carregar ambientes.",
  tenantsSaveFail: "Falha ao salvar ambiente.",
  tenantsName: "Nome",
  tenantsSlug: "Slug",
  tenantsStatus: "Status",
  tenantsPlan: "Plano",
  tenantsSeats: "Assentos",
  tenantsActions: "Ações",
  tenantsCreate: "Criar ambiente",
  tenantsSuspend: "Suspender",
  tenantsActivate: "Reativar",
  tenantsArchive: "Arquivar",
  tenantsArchived: "Arquivado",
  navMore: "Mais",
  navMoreOps: "Operações",
  navMoreAdmin: "Administração",
  navMoreSystem: "Sistema",
  navWorkspace: "Workspace",
  leave: "Sair",
  userMenuLabel: "Menu da conta",
  tenantLabel: "Tenant",
  tenantSwitchHint: "Trocar organização",
  roomOnline: "Room online",
  roomIdle: "Room —",
  roomReverbMissing: "API ok · realtime lab off",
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
  dashboardLede: "KPIs do Analytics no tenant ativo (troque a org na topbar).",
  personaHqBadge: "HQ · master",
  personaHqLede: "HQ master: CRM, membros, billing, diagnóstico e IA.",
  personaAgentBadge: "Parceiro · agente",
  personaAgentLede: "Parceiro: tickets e contas em leitura. Membros, billing e IA ficam no HQ.",
  accountsReadOnlyNote: "Neste tenant você só consulta contas — mutações são do HQ.",
  teamPassword: "Senha",
  teamPasswordConfirm: "Confirmar senha",
  teamFullName: "Nome completo",
  teamCpf: "CPF",
  teamJobTitle: "Cargo",
  teamSelectTeam: "Equipe (ops)",
  teamSelectProfile: "Perfil de permissão",
  teamNewUserHint: "Nome, CPF e senha são obrigatórios para contas novas. Em emails já existentes só cria membership.",
  teamPasswordMismatch: "Senha e confirmação não conferem.",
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
  dashboardLoadTimeout: "Analytics demorou demais (timeout). Tente de novo.",
  dashboardLoadHint:
    "O usuário demo já tem acesso (owner/admin nos tenants). Se falhar no browser, costuma ser CORS ou Analytics fora do ar — tente de novo.",
  dashboardRetry: "Tentar de novo",
  localeLabel: "Idioma",
  currencyLabel: "Moeda",
  currencyNameBRL: "R$",
  currencyNameUSD: "US$",
  currencyNameEUR: "€",
  currencyConversionHint:
    "Salvo em {stored}, convertendo para {display}. Cotação atualizada em {when}.",
  themeLabel: "Tema",
  themeLight: "Claro",
  themeDark: "Escuro",
  themeMixed: "Misto",
  themePreviewHint: "Chrome escuro + área clara",
  navLayoutLabel: "Navegação",
  navLayoutVertical: "Lateral",
  navLayoutHorizontal: "Superior",
  userMenuAccount: "Conta",
  userMenuProfile: "Perfil",
  healthHealthy: "Saudável",
  healthWatch: "Atenção",
  healthRisk: "Risco",
  filterHealth: "Health",
  healthAll: "Todos",
  filterStatus: "Status",
  statusAll: "Todos",
  statusOpen: "Aberto",
  statusGmud: "GMUD",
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
  footerFxLabel: "Cotações",
  footerFxLab: "lab",
  footerFxLive: "live",
  footerFxAsOf: "em {when}",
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
  ticketsLede: "Abrir chamados, responder na thread e exportar a fila.",
  kanbanTitle: "Kanban",
  kanbanLede: "Cards KB-YYYY-NNNN — distinto do status do ticket.",
  kanbanBoardLabel: "Quadro",
  kanbanNewBoard: "Novo quadro",
  kanbanBoardNamePlaceholder: "Nome do quadro",
  kanbanNewColumn: "Nova coluna",
  kanbanColumnPlaceholder: "Ex.: Em progresso",
  kanbanNewCard: "Novo card",
  kanbanCardPlaceholder: "Ex.: POS fora do ar",
  kanbanTargetColumn: "Coluna destino",
  kanbanDeleteColumnTitle: "Excluir coluna",
  kanbanDeleteCardTitle: "Excluir card",
  kanbanDeleteConfirmBody: "Esta ação não pode ser desfeita.",
  kanbanConfirmDelete: "Excluir",
  kanbanCancel: "Cancelar",
  kanbanNoColumnsHint: "Nenhuma coluna. Use «Adicionar…» para criar uma.",
  kanbanAddMore: "Adicionar…",
  gmudTitle: "GMUD",
  gmudLede:
    "Mudanças numeradas GM-YYYY-NNNN com aprovação e estágios sequenciais (ADR-NX-043).",
  gmudQueueTitle: "Fila GMUD",
  gmudQueueEmpty: "Nenhuma GMUD ativa agora.",
  gmudBoardTitle: "Board operacional",
  gmudCreateTitle: "Nova GMUD",
  gmudCreateAction: "Abrir GMUD",
  gmudSectionRequest: "Solicitação",
  gmudSectionPlanning: "Planejamento",
  gmudSectionPeople: "Pessoas e equipes",
  gmudSectionLinks: "Vínculos",
  gmudRequestingArea: "Área solicitante",
  gmudRequestingSector: "Setor (diretório)",
  gmudSectorPlaceholder: "Selecione um setor…",
  gmudAreaManualHint: "Ou digite a área manualmente",
  gmudWhatWhy: "O quê / por quê",
  gmudScheduledAt: "Agendamento",
  gmudRiskLevel: "Nível de risco",
  gmudRiskUnset: "Não informado",
  gmudRiskLow: "Baixo",
  gmudRiskMedium: "Médio",
  gmudRiskHigh: "Alto",
  gmudImplWindow: "Janela de implantação",
  gmudValidationWindow: "Janela de validação",
  gmudRollbackPlan: "Plano de rollback",
  gmudPreTests: "Pré-testes",
  gmudImpactedAreas: "Áreas impactadas",
  gmudUserImpactDuring: "Impacto ao usuário (durante)",
  gmudUserImpactAfter: "Impacto ao usuário (após)",
  gmudEndUsersImpacts: "Impacto a usuários finais",
  gmudPostVerification: "Verificação pós-mudança",
  gmudClosingNotes: "Notas de encerramento",
  gmudApprovers: "Aprovadores",
  gmudApproversHint:
    "Selecione pessoas do diretório e/ou grupos CAB (expandidos no envio).",
  gmudApproversPlaceholder: "Nenhum aprovador selecionado",
  gmudImplTeams: "Equipes de implantação",
  gmudImplTeamsPlaceholder: "Nenhuma equipe selecionada",
  gmudImplUsers: "Responsáveis (usuários)",
  gmudImplUsersPlaceholder: "Nenhum usuário selecionado",
  gmudStagesTitle: "Estágios",
  gmudStageAwaiting: "Aguardando aprovação",
  gmudStageApproved: "Aprovado",
  gmudStageAnalysis: "Análise",
  gmudStageDevelopment: "Desenvolvimento",
  gmudStageTesting: "Testes",
  gmudStageClosed: "Encerrada",
  gmudStageCancelled: "Cancelada",
  gmudApproverApproved: "Aprovado",
  gmudApproverPending: "Pendente",
  gmudPlanningTitle: "Planejamento",
  gmudLinkedTickets: "Tickets vinculados",
  gmudLinkedCards: "Cards vinculados",
  gmudLinkTicket: "Vincular ticket",
  gmudLinkCard: "Vincular card",
  gmudLinkTicketPlaceholder: "TK-… ou id",
  gmudLinkCardPlaceholder: "id do card",
  gmudApprove: "Aprovar",
  gmudAdvance: "Avançar estágio",
  gmudCancelAction: "Cancelar GMUD",
  gmudValidationAreaApprovers:
    "Área solicitante e ≥1 aprovador (pessoa ou grupo) são obrigatórios.",
  gmudMultiPickSearch: "Buscar…",
  gmudMultiPickEmpty: "Nenhum resultado",
  gmudNoValue: "—",
  agentTitle: "Agente de atendimento",
  agentLede:
    "Mesa operacional do ticket: escolher chamado → recuperar na Base → sugerir rascunho com IA → enviar na thread.",
  agentScopeNote:
    "Papel: orquestra Ticket + Base + IA no chamado. Não é a biblioteca de documentos (Base) nem o chat livre (IA).",
  agentStepTicket: "1. Ticket",
  agentStepKb: "2. Base (retrieve)",
  agentStepAi: "3. Rascunho IA e envio",
  agentPickTicket: "Chamado",
  agentPickPlaceholder: "Selecione um ticket…",
  agentNeedTicket: "Selecione um ticket com assunto ou descrição.",
  agentKbHint:
    "Consulta retrieve na Base a partir do ticket — mesmas citations da biblioteca; não abre o chat IA.",
  agentKbAction: "Buscar na base",
  agentKbPending: "Buscando…",
  agentKbFail: "Falha ao consultar a base de conhecimento.",
  agentKbEmpty: "Nenhuma citation para este contexto.",
  agentCitationCount: "{n} citations",
  agentAiAction: "Sugerir com IA",
  agentAiLocked: "Sugestão IA disponível para owner/admin do tenant.",
  agentDraftPlaceholder: "Rascunho da resposta ao cliente…",
  agentReplySend: "Enviar no ticket",
  agentReplySent: "Resposta enviada na thread do ticket.",
  agentThreadCount: "{n} mensagens na thread",
  agentEmptyTicketTitle: "Nenhum chamado selecionado",
  agentEmptyTicketHint:
    "Escolha um ticket aberto acima para buscar contexto na Base e redigir a resposta.",
  opsTeamsTitle: "Equipes",
  opsTeamsLede: "Equipes de implantação (N:N com membros). Usadas em GMUD e ops.",
  opsTeamsEmpty: "Nenhuma equipe ainda.",
  opsTeamsCreate: "Nova equipe",
  opsSectorsTitle: "Setores",
  opsSectorsLede: "Setores organizacionais (N:N com membros). Usados em tickets e GMUD.",
  opsSectorsEmpty: "Nenhum setor ainda.",
  opsSectorsCreate: "Novo setor",
  approverGroupsTitle: "Grupos aprovadores",
  approverGroupsLede: "Grupos CAB/aprovação (N:N). Expandem para usuários na GMUD.",
  approverGroupsEmpty: "Nenhum grupo ainda.",
  approverGroupsCreate: "Novo grupo",
  orgGroupName: "Nome",
  orgGroupDescription: "Descrição",
  orgGroupMembers: "Membros",
  orgGroupMembersCount: "{n} membros",
  orgGroupDeleteConfirm: "Excluir este registro?",
  ticketsScopeNote: "Fila do tenant ativo. IA e Base no workspace.",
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
  ticketsDashOpen: "Abertos",
  ticketsDashAwaiting: "Aguardando 1ª resposta",
  ticketsDashAtRisk: "Em risco",
  ticketsDashBreached: "SLA estourado",
  ticketsDashGmud: "GMUD",
  ticketsViewList: "Lista",
  ticketsViewKanban: "Kanban",
  ticketsDetailHint: "Selecione um ticket para ver detalhes.",
  ticketsProperties: "Propriedades",
  ticketsConversation: "Conversa",
  ticketsPriority: "Prioridade",
  ticketsAssignee: "Responsável (user id)",
  ticketsAssigneePlaceholder: "ex.: 1",
  ticketsTeam: "Equipe",
  ticketsArea: "Área",
  ticketsTeamPlaceholder: "ex.: support",
  ticketsAreaPlaceholder: "ex.: n1",
  ticketsOpenedBy: "Aberto por {who} em {when}",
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
  teamLede: "Membros do ambiente; dono e admin gerenciam papéis.",
  teamInvite: "Incluir",
  teamInviting: "Incluindo…",
  teamEmail: "Email",
  teamRole: "Papel",
  teamStatus: "Status",
  teamRemove: "Remover",
  teamLoadFail: "Falha ao carregar a equipe.",
  teamForbidden: "Sem permissão para gerenciar a equipe neste tenant.",
  roleOwner: "Dono",
  roleAdmin: "Admin",
  roleMember: "Membro",
  roleAgent: "Agente",
  membershipActive: "Ativo",
  // RN request: fluxo é inclusão direta, não convite por email — evitar linguagem de "convite"
  // até no status badge, mesmo esse estado sendo raro na prática (form sempre envia senha).
  membershipInvited: "Pendente",
  membershipSuspended: "Suspenso",
  membershipRevoked: "Revogado",
  billingTitle: "Assinatura",
  billingLede: "Planos disponíveis e assinatura do tenant ativo.",
  billingCurrent: "Plano atual",
  billingNone: "Nenhuma assinatura ativa.",
  billingSubscribe: "Assinar",
  billingPlans: "Planos",
  billingSeats: "Assentos",
  billingFeatures: "Recursos",
  billingLoadFail: "Falha ao carregar billing.",
  billingForbidden: "Só owner/admin alteram a assinatura.",
  knowledgeTitle: "Base de conhecimento",
  knowledgeLede: "Publique documentos e teste busca com citações.",
  knowledgeScopeNote: "Agente e chat IA só consomem o que está publicado aqui.",
  knowledgeSearch: "Buscar na base",
  knowledgeSearchPlaceholder: "ex.: boleto vencido, SLA, onboarding",
  knowledgeSearchFail: "Falha ao consultar a Base de conhecimento.",
  knowledgeEmpty: "Nenhuma citação aprovada para esta pergunta.",
  knowledgeEmptyHint: "Tente outra pergunta ou publique documentos aprovados nesta Base.",
  knowledgeCitationsTitle: "Citações",
  knowledgeMode: "modo",
  knowledgeScore: "score",
  knowledgeShowContext: "Ver context pack",
  knowledgeHideContext: "Ocultar context pack",
  knowledgeDocsTitle: "Documentos indexados",
  knowledgeDocsEmpty: "Nenhum documento publicado neste tenant.",
  knowledgeDocsFail: "Falha ao listar documentos.",
  knowledgeDocsApproved: "aprovado",
  knowledgeDocsDraft: "rascunho",
  knowledgeVisibleToUsers: "Visível para usuários comuns",
  knowledgeDocsVersion: "v{n}",
  knowledgePublishHint:
    "Publicar alimenta o pipeline (chunk → embed → grafo) — não é CRUD de tabela.",
  knowledgeIngestTitle: "Publicar documento",
  knowledgeDocTitle: "Título",
  knowledgeDocBody: "Corpo / texto extraído",
  knowledgeIngest: "Publicar",
  knowledgeIngestOk: "Publicado — entra no retrieve do Agente e nas citações da IA.",
  knowledgeIngestFail: "Falha ao publicar na Base.",
  knowledgeReadonly: "Neste tenant você só consulta (sem publicar).",
  knowledgeLimitsHint:
    "Limites: título ≤200 · corpo ≤20.000 · arquivo ≤512 KB (txt/md/csv/json, PDF, DOCX, XLSX; imagens com OCR tesseract.js + descrição opcional).",
  knowledgeFileLabel: "Anexar arquivo",
  knowledgeFileHint:
    "Aceita txt/md/csv/json, PDF, DOCX, XLSX (≤512 KB). Imagem: OCR automático (por+eng); descrição opcional.",
  knowledgeFileImageDesc: "Descrição da imagem (opcional)",
  knowledgeOcrHint: "OCR preenche o corpo; use a descrição para complementar se o texto falhar.",
  knowledgeOcrRunning: "Extraindo texto da imagem (OCR)…",
  knowledgeOcrOk: "OCR concluído — corpo preenchido ({name}).",
  knowledgeOcrFail: "OCR falhou — descreva a imagem ou tente outro arquivo.",
  knowledgeFileTooLarge: "Arquivo acima de 512 KB.",
  knowledgeFileUnsupported:
    "Formato não suportado. Use txt/md/csv/tsv/json, PDF, DOCX, XLSX ou imagem.",
  knowledgeFileBadMagic:
    "Conteúdo não corresponde à extensão (magic bytes). Renomeie ou use o formato real.",
  knowledgeFileEmpty: "Arquivo vazio — OCR e descrição sem texto.",
  knowledgeFileReadFail: "Não foi possível ler o arquivo.",
  knowledgeFileLoaded: "Arquivo carregado no corpo ({name}).",
  knowledgeBodyTooLong: "Corpo acima de 20.000 caracteres — encurte antes de indexar.",
  knowledgePublishScopeLabel: "Escopo da publicação",
  knowledgePublishScopeTenant: "Só este ambiente",
  knowledgePublishScopePlatform: "Vários ambientes (platform.super)",
  knowledgePublishTenantsLabel: "Ambientes-alvo",
  knowledgePublishTenantsHint:
    "Cria uma cópia isolada por ambiente (mesmo título/corpo; isolamento por tenant_id).",
  knowledgePublishTenantsFail: "Falha ao listar ambientes para publicação.",
  knowledgePublishNeedTenants: "Selecione ao menos um ambiente.",
  knowledgePublishNeedSuper: "Publicação multi-ambiente exige platform.super.",
  knowledgeIngestOkPlatform:
    "Publicado em {n} ambiente(s) — cópias isoladas no retrieve de cada tenant.",
  knowledgeOpenAiCta: "Abrir chat da IA",
  knowledgeOpenAiHint:
    "A IA só cita documentos aprovados desta Base — publique aqui e converse lá.",
  workflowsTitle: "Automações",
  workflowsLede:
    "Builder SE/ENTÃO (ADR-NX-031). Catálogo allowlisted; execute e alimente o outbox quando houver notificação.",
  workflowsRules: "Regras",
  workflowsExecutions: "Execuções recentes",
  workflowsRun: "Executar",
  workflowsRunning: "Executando…",
  workflowsRunOk: "Execução {id} concluída.",
  workflowsRunFail: "Falha ao executar workflow.",
  workflowsLoadFail: "Falha ao carregar workflows.",
  workflowsEmpty: "Nenhuma execução ainda.",
  workflowsWhen: "quando",
  workflowsThen: "então",
  workflowsElse: "senão",
  workflowsSe: "SE",
  workflowsEntao: "ENTÃO",
  workflowsSenao: "SENÃO",
  wfOpEq: "igual a",
  wfOpNeq: "diferente de",
  wfOpGt: "maior que",
  wfOpGte: "maior ou igual",
  wfOpLt: "menor que",
  wfOpLte: "menor ou igual",
  wfActionNotifyOps: "Notificar operações",
  wfActionRaisePriority: "Elevar prioridade",
  wfActionEnqueueNotification: "Enfileirar notificação",
  wfActionAudit: "Auditar",
  wfActionEscalateSupervisor: "Escalar supervisor",
  workflowsNotifyOk: "Notificação enfileirada ({template}) — veja Notificações.",
  workflowsBuilder: "Nova regra (SE / ENTÃO)",
  workflowsCanvas: "Canvas da regra",
  workflowsCanvasLede:
    "Arraste nós SE ou ENTÃO para reordenar; a ordem é salva na regra.",
  workflowsCanvasSelect: "Regra no canvas",
  workflowsCanvasDrag: "Arraste para reordenar",
  workflowsName: "Nome",
  workflowsAddCondition: "Condição",
  workflowsAddAction: "Ação",
  workflowsCreate: "Salvar regra",
  workflowsCreating: "Salvando…",
  workflowsCreateOk: "Regra {id} criada.",
  workflowsCreateFail: "Falha ao criar regra.",
  workflowsDelete: "Excluir",
  workflowsValue: "valor",
  workflowsChannel: "canal",
  workflowsPaletteTitle: "Blocos",
  workflowsPaletteLede: "Clique ou arraste blocos para o canvas (SE / ENTÃO / SENÃO) — várias condições e ações.",
  workflowsPaletteCondition: "Condição",
  workflowsPaletteAction: "Ação",
  workflowsTrigger: "Evento",
  workflowsTriggerHint: "Regra avaliada continuamente",
  workflowsDropHintWhen: "Clique em + Condição ou arraste um bloco aqui",
  workflowsDropHintThen: "Arraste um bloco de Ação aqui (ENTÃO)",
  workflowsDropHintElse: "Arraste um bloco de Ação aqui (SENÃO)",
  workflowsRemoveNode: "Remover bloco",
  workflowsSave: "Salvar regra",
  workflowsSaving: "Salvando…",
  workflowsSaveOk: "Regra salva.",
  workflowsSaveFail: "Não foi possível salvar a regra.",
  workflowsNewRule: "+ Nova regra",
  workflowsEdit: "Editar",
  workflowsEditing: "Editando",
  workflowsNamePlaceholder: "Nome da regra",
  notificationsTitle: "Notificações",
  notificationsLede:
    "Alertas in-app para o time + chat entre membros. E-mail, SMS e push externo ficam fora desta tela por enquanto.",
  ticketsKbSearch: "Buscar na base",
  ticketsKbSearching: "Buscando…",
  ticketsKbEmpty: "Nada na base para este ticket — indexe em Conhecimento.",
  ticketsKbFail: "Falha ao buscar na base de conhecimento.",
  ticketsCitations: "Citações da base",
  ticketsCitationSource: "fonte",
  notificationsRabbit: "RabbitMQ",
  notificationsEnqueue: "Enfileirar",
  notificationsEnqueuePending: "Enfileirando…",
  notificationsEnqueueOk: "Outbox {id} · {status}",
  notificationsEnqueueFail: "Falha ao enfileirar notificação.",
  notificationsChannel: "Canal",
  notificationsInAppOnly: "Só no aplicativo neste momento.",
  notificationsChannelInApp: "No aplicativo",
  notificationsTemplate: "Template",
  notificationsTemplateHint: "Catálogo fixo — texto livre não é aceito por segurança.",
  notificationsTemplateOpsManual: "Manual (lab)",
  notificationsTemplateWelcome: "Boas-vindas",
  notificationsTemplateAlert: "Alerta",
  notificationsTemplatePasswordReset: "Redefinição de senha",
  notificationsTemplateGeneric: "Genérico",
  notificationsTemplateTicketSla: "SLA de ticket estourado",
  notificationsOutbox: "Outbox recente",
  notificationsEmpty: "Outbox vazio.",
  notificationsDelivered: "Entregues (sink)",
  notificationsDeliveredLede:
    "Consumer grava JSONL (e webhook opcional). Modal abre quando a entrega chega após enqueue.",
  notificationsDeliveredEmpty: "Nenhuma entrega registrada ainda.",
  notificationsAlertTitle: "Notificação entregue",
  notificationsAlertBody: "O sink confirmou a entrega deste outbox.",
  notificationsAlertClose: "Fechar",
  alertsTitle: "Alertas",
  alertsLede: "Envie um alerta para o time — com título, texto, prioridade e grupo-alvo.",
  alertsCompose: "Novo alerta",
  alertsComposeTitle: "Compor alerta",
  alertsFieldTitle: "Título",
  alertsFieldBody: "Texto",
  alertsFieldPriority: "Prioridade",
  alertsFieldAudience: "Grupo",
  alertsAudienceTenant: "Todo o time",
  alertsAudienceRole: "Um papel específico",
  alertsFieldRole: "Papel",
  alertsFieldSchedule: "Agendar para (opcional)",
  alertsScheduleHint: "Deixe em branco para enviar agora.",
  alertsSend: "Enviar alerta",
  alertsSending: "Enviando…",
  alertsSendOk: "Alerta enviado.",
  alertsSendFail: "Não foi possível enviar o alerta.",
  alertsSentTitle: "Alertas enviados",
  alertsSentEmpty: "Nenhum alerta enviado ainda.",
  alertsRecipients: "destinatários",
  alertsPendingTitle: "Você tem alertas novos",
  alertsPendingAck: "Ok, entendi",
  alertsPendingCount: "{n} de {total}",
  notificationsLoadFail: "Falha ao carregar outbox.",
  alertsForbidden: "Só owner/admin/super podem enviar alertas.",
  alertsFieldRecipients: "Destinatários",
  alertsRecipientsAll: "Toda a equipe",
  alertsRecipientsRole: "Por papel",
  alertsRecipientsPeople: "Pessoas específicas",
  alertsScheduleNow: "Enviar agora",
  alertsSendPending: "Enviando…",
  alertsMoreQueued: "outro(s) pendente(s)",
  alertPriority_low: "Baixa",
  alertPriority_normal: "Normal",
  alertPriority_high: "Alta",
  alertPriority_critical: "Crítica",
  permissionsTitle: "Permissões",
  permissionsLede:
    "Perfis de permissão e quem pode usá-los; super define escopo plataforma.",
  permissionsLoadFail: "Falha ao carregar permissões.",
  permissionsNewProfile: "Novo perfil",
  permissionsFieldName: "Nome",
  permissionsFieldDescription: "Descrição",
  permissionsFieldScope: "Escopo",
  permissionsScopeTenant: "Este ambiente",
  permissionsScopePlatform: "Múltiplos ambientes (super)",
  permissionsFieldCapabilities: "Capacidades",
  permissionsFieldVisibleToClient: "Visível para o cliente",
  permissionsFieldGrantsSuper: "Concede permissão full do sistema",
  permissionsFieldTenants: "Ambientes",
  permissionsCreate: "Criar perfil",
  permissionsCreatePending: "Criando…",
  permissionsCreateOk: "Perfil criado.",
  permissionsCreateFail: "Falha ao criar perfil.",
  permissionsUpdateFail: "Falha ao atualizar perfil.",
  permissionsListTitle: "Perfis existentes",
  permissionsListEmpty: "Nenhum perfil de permissão ainda.",
  permissionsHideFromClient: "Ocultar do cliente",
  permissionsDelete: "Excluir",
  permissionsDeleteConfirm: "Excluir este perfil de permissão?",
  permissionsDeleteFail: "Falha ao excluir perfil.",
  capabilityTicketsManage: "Gerenciar chamados",
  capabilityTeamManage: "Gerenciar equipe",
  capabilityBillingManage: "Gerenciar assinatura e cobrança",
  capabilityWorkflowsManage: "Gerenciar automações",
  capabilityAlertsSend: "Enviar alertas ao time",
  capabilityKnowledgeManage: "Publicar e indexar conhecimento",
  capabilityDiagnosticsView: "Ver diagnóstico e observabilidade",
  capabilityPermissionsManage: "Gerenciar perfis de permissão",
  chatTitle: "Chat entre usuários",
  chatLede:
    "Envie mensagem a outro membro do tenant: grava o thread e enfileira push `chat_dm` no outbox (teste real do Notification).",
  chatLedeShort: "Push via Notification · tempo real leve",
  chatFab: "Abrir chat",
  chatClose: "Fechar chat",
  chatNeedPeer:
    "Convide outro membro em Equipe (status ativo) para conversar — o demo sozinho não tem peer.",
  chatPeer: "Para",
  chatMessage: "Mensagem",
  chatPlaceholder: "Escreva a mensagem…",
  chatSend: "Enviar + notificar",
  chatSending: "Enviando…",
  chatSendOk: "Mensagem ok · outbox {id} · {status}",
  chatSendFail: "Falha ao enviar chat.",
  chatLoadFail: "Falha ao carregar o thread.",
  chatEmpty: "Nenhuma mensagem ainda — envie a primeira.",
  chatYou: "Você",
  chatThem: "Eles",
  chatWidgetHint:
    "Use o botão flutuante no canto inferior direito (estilo WhatsApp). Cada mensagem gera push `chat_dm` no outbox abaixo — funciona offline.",
  chatInbox: "Conversas",
  chatEmptyOffline: "Nenhuma mensagem ainda. Pode enviar mesmo se a pessoa estiver offline.",
  chatBroadcastHint:
    "Envio em grupo: a mensagem vai para cada destinatário da audiência (ambiente / papel / sistema) e gera push individual no outbox.",
  chatAudienceDirect: "Individual",
  chatAudienceTenant: "Todos do ambiente",
  chatAudienceRole: "Por papel (sistema)",
  chatAudienceTag: "Por tag",
  chatAudienceSystem: "Todos do sistema",
  teamTags: "Tags",
  presenceAvailable: "Disponível",
  presenceBusy: "Ocupado",
  presenceAway: "Ausente",
  presenceUnavailable: "Indisponível",
  presencePickStatus: "Definir status",
  accountTitle: "Conta",
  accountLede: "Perfil, segurança, privacidade e atividade neste workspace.",
  accountSectionProfile: "Perfil",
  accountSectionSecurity: "Segurança",
  accountSectionPrivacy: "Privacidade",
  accountSectionActivity: "Atividade",
  accountMigrationHint:
    "Se avatar, CPF ou atividade falharem, rode as migrations pendentes no Core: 2026_08_02_160000_add_avatar_and_cpf_to_users_table e 2026_08_02_160100_create_user_activity_events_table (php artisan migrate — não use migrate:fresh em ambiente com dados).",
  accountScopeNote:
    "Nome, foto e CPF são editáveis aqui. Email é fixo. Para incluir colegas, use Equipe.",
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
  accountDsarTitle: "Privacidade (LGPD)",
  accountDsarLede:
    "Exporte seus dados ou solicite eliminação (anonimização) desta conta no Core.",
  accountDsarExport: "Baixar meus dados",
  accountDsarExportOk: "Exportação baixada.",
  accountDsarExportFail: "Falha ao exportar dados.",
  accountDsarErase: "Eliminar minha conta",
  accountDsarEraseConfirm:
    "Isso anonimiza seu perfil e suspende memberships. Continuar?",
  accountDsarEraseOk:
    "Conta eliminada e confirmada em todos os serviços. Faça login novamente se necessário.",
  accountDsarErasePartial:
    "Seus dados no Core foram anonimizados, mas um ou mais serviços não confirmaram a eliminação. A equipe de suporte foi registrada para acompanhar. Faça login novamente se necessário.",
  accountDsarEraseFail: "Falha ao eliminar conta.",
  accountAdvanced: "Avançado",
  accountAvatarTitle: "Foto de perfil",
  accountAvatarHint: "PNG, JPEG ou WEBP, até 2MB.",
  accountAvatarUpload: "Enviar foto",
  accountAvatarUploading: "Enviando…",
  accountAvatarRemove: "Remover foto",
  accountAvatarSaved: "Foto de perfil atualizada.",
  accountAvatarFail: "Não foi possível atualizar a foto.",
  accountCpfLabel: "CPF",
  accountCpfHint: "Usado apenas para verificação de identidade. Armazenado criptografado.",
  accountCpfInvalid: "CPF inválido.",
  accountActivityTitle: "Atividade recente",
  accountActivityLede: "Suas últimas ações nesta conta, mais recentes primeiro.",
  accountActivityEmpty: "Nenhuma atividade registrada ainda.",
  accountActivityLoadMore: "Carregar mais",
  accountActivityFail: "Não foi possível carregar a atividade.",
  activityTypeAuthLogin: "Login realizado",
  activityTypeAuthLogout: "Sessão encerrada",
  activityTypeMembershipInvited: "Incluído em um time",
  activityTypeMembershipRevoked: "Removido de um time",
  auditTitle: "Auditoria do tenant",
  auditLede: "Ações dos membros deste tenant.",
  auditScopeNote: "Visão owner/admin; atividade pessoal fica em Conta.",
  auditFilterType: "Tipo",
  auditFilterAll: "Todos",
  auditRefresh: "Atualizar",
  auditEmpty: "Nenhum evento de auditoria neste filtro.",
  auditEmptyHint: "Ações de membership e auth dos membros aparecem aqui.",
  auditLoadFail: "Falha ao carregar auditoria.",
  auditLoadMore: "Carregar mais",
  auditOpenAppLogs: "Ver logs de aplicação (Loki)",
  appLogsTitle: "Logs de aplicação",
  appLogsLede: "Erros e requests dos serviços via Loki (lab).",
  appLogsScopeNote: "Consultas allowlisted; suba compose --profile obs.",
  appLogsService: "Serviço",
  appLogsContains: "Contém",
  appLogsCorrelation: "correlation_id",
  appLogsRefresh: "Consultar",
  appLogsEmpty: "Nenhuma linha no período (1h) para este filtro.",
  appLogsEmptyHint: "Confirme Promtail/Loki e label service; tente outro serviço.",
  appLogsLoadFail: "Falha ao consultar Loki (offline ou filtro inválido).",
  appLogsOpenAudit: "Ir para Auditoria (negócio)",
  kpiSubscription: "Assinatura",
  servicesBadge: "Diagnóstico SSO",
  servicesTitle: "Diagnóstico",
  servicesLede: "Health/SSO dos satélites. Card abre o produto quando existir.",
  servicesRefresh: "Testar de novo",
  servicesProbing: "Testando…",
  servicesHealth: "Health",
  servicesSample: "Amostra SSO",
  servicesHealthOk: "ok",
  servicesHealthFail: "falha",
  servicesSampleOk: "ok",
  servicesSampleFail: "falha",
  servicesSampleSkip: "sem amostra",
  servicesOpenProduct: "Abrir produto",
  obsTitle: "Observabilidade (lab)",
  obsLede:
    "Grafana é o hub. Telescope inspeciona o Core. Demais UIs são profundidade (--profile obs).",
  obsComposeHint:
    "Subir: docker compose -f compose.platform.yaml --env-file .env.platform --profile obs up -d",
  obsOpenHub: "Abrir {tool} (dashboards)",
  obsHubHint: "Use o Grafana como tela principal de métricas/logs/traces do lab.",
  obsCoreTitle: "Core — Telescope",
  obsSupportTitle: "Ferramentas de profundidade",
  obsNoEmbedNote:
    "UIs externas abrem no próprio app (auth/CSP). O hub recomendado é o Grafana; Telescope cobre requests do Core.",
  aiTitle: "Assistente IA",
  aiLede:
    "Chat livre com o AI Gateway: modos do registry, citações da Base e conversas no servidor.",
  aiScopeNote:
    "Papel: conversa genérica. Não fecha ticket (Agente) nem publica documentos (Base) — só lê a Base quando há citations.",
  aiForbidden: "Só owner/admin usam o assistente neste tenant.",
  aiPrompts: "Prompts registrados",
  aiPromptsEmpty: "Nenhum prompt no registry.",
  aiTry: "Experimentar completion",
  aiPromptId: "Prompt",
  aiPromptBody: "Contexto / pergunta",
  aiPromptPlaceholder: "Pergunte qualquer coisa…",
  aiRun: "Enviar",
  aiRunning: "Gerando…",
  aiAnswer: "Resposta",
  aiProvider: "Provider",
  aiNoCitations: "Sem citações na base — indexe em Base (Knowledge).",
  aiLoadFail: "Falha ao carregar prompts.",
  aiRunFail: "Falha ao gerar completion.",
  aiNewChat: "Nova conversa",
  aiDeleteChat: "Excluir conversa",
  aiConversations: "Conversas",
  aiConversationsEmpty: "Nenhuma conversa ainda.",
  aiUntitled: "Nova conversa",
  aiEmptyTitle: "Como posso ajudar?",
  aiEmptyLede:
    "Envie uma mensagem para começar. O histórico fica neste dispositivo.",
  aiMode: "Modo",
  aiYou: "Você",
  aiAssistant: "Assistente",
  aiCitationsShow: "Ver citações",
  aiCitationsHide: "Ocultar citações",
  aiEvalMeta: "Confiança {confidence} · risco alucinação {risk} · tools {tools}",
  aiStubBadge: "Modo stub",
  aiStubBadgeHint: "Resposta gerada em modo stub — sem provider de IA externo configurado neste lab.",
  aiSearch: "Buscar conversas",
  aiSearchPlaceholder: "Buscar conversas…",
  aiSearchEmpty: "Nenhuma conversa encontrada.",
  aiRename: "Renomear conversa",
  aiRenameHint: "Clique duas vezes ou use o lápis para renomear",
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
  invalidCredentials: "Incorrect email or password. Check and try again.",
  forbiddenGeneric: "You do not have permission for this action.",
  serverErrorGeneric: "Something went wrong on the server. Please try again shortly.",
  requestFailedGeneric: "We could not complete that request. Please try again.",
  notFoundKicker: "Page not found",
  notFoundTitle: "This path does not exist",
  notFoundLede: "The address may have changed or the link is wrong.",
  notFoundHome: "Go to login",
  notFoundWorkspace: "Open workspace",
  pageErrorKicker: "Something went wrong",
  pageErrorBadge: "Error",
  pageErrorTitle: "This screen could not be rendered",
  pageErrorLede: "Try again. If it keeps happening, return to login.",
  pageErrorDigest: "Ref: {digest}",
  pageErrorRetry: "Try again",
  chartSeriesSummary: "Series: {points}. Last: {last}.",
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
  navKanban: "Kanban",
  navGmud: "GMUD",
  navAgent: "Agent",
  navOpsTeams: "Ops teams",
  navOpsSectors: "Sectors",
  navApproverGroups: "Approver groups",
  navTeam: "Members",
  navPermissions: "Permissions",
  navBilling: "Plan",
  navKnowledge: "Knowledge",
  navWorkflows: "Flows",
  navNotifications: "Alerts",
  navAudit: "Audit",
  navAi: "AI",
  navAccount: "Account",
  navDiagnostics: "Diagnostics",
  navAppLogs: "App logs",
  navTenants: "Environments",
  tenantsTitle: "Environments (tenants)",
  tenantsLede: "Platform organizations — delete archives without wiping memberships.",
  tenantsScopeNote: "Restricted to platform.super. Delete archives (status archived).",
  tenantsLoadFail: "Failed to load environments.",
  tenantsSaveFail: "Failed to save environment.",
  tenantsName: "Name",
  tenantsSlug: "Slug",
  tenantsStatus: "Status",
  tenantsPlan: "Plan",
  tenantsSeats: "Seats",
  tenantsActions: "Actions",
  tenantsCreate: "Create environment",
  tenantsSuspend: "Suspend",
  tenantsActivate: "Reactivate",
  tenantsArchive: "Archive",
  tenantsArchived: "Archived",
  navMore: "More",
  navMoreOps: "Operations",
  navMoreAdmin: "Administration",
  navMoreSystem: "System",
  navWorkspace: "Workspace",
  leave: "Sign out",
  userMenuLabel: "Account menu",
  tenantLabel: "Tenant",
  tenantSwitchHint: "Switch organization",
  roomOnline: "Room online",
  roomIdle: "Room —",
  roomReverbMissing: "API ok · realtime lab off",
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
  dashboardLede: "Analytics KPIs for the active tenant (switch org in the topbar).",
  personaHqBadge: "HQ · master",
  personaHqLede:
    "Nexus Demo · master: CRM, team, billing, diagnostics and AI suggest.",
  personaAgentBadge: "Partner · agent",
  personaAgentLede:
    "You are on Nexus Partner (common agent): ticket queues and read-only accounts. Team, billing and AI live in HQ.",
  accountsReadOnlyNote: "On this tenant you can only view accounts — mutations belong to HQ.",
  teamPassword: "Password",
  teamPasswordConfirm: "Confirm password",
  teamFullName: "Full name",
  teamCpf: "CPF",
  teamJobTitle: "Job title",
  teamSelectTeam: "Ops team",
  teamSelectProfile: "Permission profile",
  teamNewUserHint: "Name, CPF and password are required for new accounts. Existing emails only create a membership.",
  teamPasswordMismatch: "Password and confirmation do not match.",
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
  dashboardLoadTimeout: "Analytics took too long (timeout). Try again.",
  dashboardLoadHint:
    "The demo user already has access (owner/admin on tenants). Browser failures are usually CORS or Analytics down — retry.",
  dashboardRetry: "Try again",
  localeLabel: "Language",
  currencyLabel: "Currency",
  currencyNameBRL: "R$",
  currencyNameUSD: "US$",
  currencyNameEUR: "€",
  currencyConversionHint:
    "Saved in {stored}, converting to {display}. Rate updated {when}.",
  themeLabel: "Theme",
  themeLight: "Light",
  themeDark: "Dark",
  themeMixed: "Mixed",
  themePreviewHint: "Dark chrome + light workspace",
  navLayoutLabel: "Navigation",
  navLayoutVertical: "Side rail",
  navLayoutHorizontal: "Top bar",
  userMenuAccount: "Account",
  userMenuProfile: "Profile",
  healthHealthy: "Healthy",
  healthWatch: "Watch",
  healthRisk: "Risk",
  filterHealth: "Health",
  healthAll: "All",
  filterStatus: "Status",
  statusAll: "All",
  statusOpen: "Open",
  statusGmud: "GMUD",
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
  footerFxLabel: "FX quotes",
  footerFxLab: "lab",
  footerFxLive: "live",
  footerFxAsOf: "as of {when}",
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
  ticketsLede: "Open tickets, reply on the thread, export the queue.",
  kanbanTitle: "Kanban",
  kanbanLede: "KB-YYYY-NNNN cards — separate from ticket status.",
  kanbanBoardLabel: "Board",
  kanbanNewBoard: "New board",
  kanbanBoardNamePlaceholder: "Board name",
  kanbanNewColumn: "New column",
  kanbanColumnPlaceholder: "e.g. In progress",
  kanbanNewCard: "New card",
  kanbanCardPlaceholder: "e.g. POS outage",
  kanbanTargetColumn: "Target column",
  kanbanDeleteColumnTitle: "Delete column",
  kanbanDeleteCardTitle: "Delete card",
  kanbanDeleteConfirmBody: "This cannot be undone.",
  kanbanConfirmDelete: "Delete",
  kanbanCancel: "Cancel",
  kanbanNoColumnsHint: "No columns yet. Use «Add…» to create one.",
  kanbanAddMore: "Add…",
  gmudTitle: "GMUD",
  gmudLede:
    "Numbered GM-YYYY-NNNN changes with approval and sequential stages (ADR-NX-043).",
  gmudQueueTitle: "GMUD queue",
  gmudQueueEmpty: "No active GMUDs right now.",
  gmudBoardTitle: "Ops board",
  gmudCreateTitle: "New GMUD",
  gmudCreateAction: "Open GMUD",
  gmudSectionRequest: "Request",
  gmudSectionPlanning: "Planning",
  gmudSectionPeople: "People and teams",
  gmudSectionLinks: "Links",
  gmudRequestingArea: "Requesting area",
  gmudRequestingSector: "Sector (directory)",
  gmudSectorPlaceholder: "Select a sector…",
  gmudAreaManualHint: "Or type the area manually",
  gmudWhatWhy: "What / why",
  gmudScheduledAt: "Scheduled at",
  gmudRiskLevel: "Risk level",
  gmudRiskUnset: "Not set",
  gmudRiskLow: "Low",
  gmudRiskMedium: "Medium",
  gmudRiskHigh: "High",
  gmudImplWindow: "Implementation window",
  gmudValidationWindow: "Validation window",
  gmudRollbackPlan: "Rollback plan",
  gmudPreTests: "Pre-tests",
  gmudImpactedAreas: "Impacted areas",
  gmudUserImpactDuring: "User impact (during)",
  gmudUserImpactAfter: "User impact (after)",
  gmudEndUsersImpacts: "End-user impacts",
  gmudPostVerification: "Post-change verification",
  gmudClosingNotes: "Closing notes",
  gmudApprovers: "Approvers",
  gmudApproversHint:
    "Pick directory people and/or CAB groups (expanded on submit).",
  gmudApproversPlaceholder: "No approvers selected",
  gmudImplTeams: "Implementation teams",
  gmudImplTeamsPlaceholder: "No teams selected",
  gmudImplUsers: "Owners (users)",
  gmudImplUsersPlaceholder: "No users selected",
  gmudStagesTitle: "Stages",
  gmudStageAwaiting: "Awaiting approval",
  gmudStageApproved: "Approved",
  gmudStageAnalysis: "Analysis",
  gmudStageDevelopment: "Development",
  gmudStageTesting: "Testing",
  gmudStageClosed: "Closed",
  gmudStageCancelled: "Cancelled",
  gmudApproverApproved: "Approved",
  gmudApproverPending: "Pending",
  gmudPlanningTitle: "Planning",
  gmudLinkedTickets: "Linked tickets",
  gmudLinkedCards: "Linked cards",
  gmudLinkTicket: "Link ticket",
  gmudLinkCard: "Link card",
  gmudLinkTicketPlaceholder: "TK-… or id",
  gmudLinkCardPlaceholder: "card id",
  gmudApprove: "Approve",
  gmudAdvance: "Advance stage",
  gmudCancelAction: "Cancel GMUD",
  gmudValidationAreaApprovers:
    "Requesting area and ≥1 approver (person or group) are required.",
  gmudMultiPickSearch: "Search…",
  gmudMultiPickEmpty: "No results",
  gmudNoValue: "—",
  agentTitle: "Support agent",
  agentLede:
    "Operational ticket desk: pick a ticket → retrieve from the Knowledge base → AI draft → send on the thread.",
  agentScopeNote:
    "Role: orchestrates Ticket + Knowledge base + AI on a case. Not the document library (Knowledge) and not free-form chat (AI).",
  agentStepTicket: "1. Ticket",
  agentStepKb: "2. Knowledge (retrieve)",
  agentStepAi: "3. AI draft and send",
  agentPickTicket: "Ticket",
  agentPickPlaceholder: "Select a ticket…",
  agentNeedTicket: "Select a ticket with a subject or description.",
  agentKbHint:
    "Retrieve from the Knowledge base using the ticket — same citations as the library; does not open AI chat.",
  agentKbAction: "Search knowledge",
  agentKbPending: "Searching…",
  agentKbFail: "Failed to query the knowledge base.",
  agentKbEmpty: "No citations for this context.",
  agentCitationCount: "{n} citations",
  agentAiAction: "Suggest with AI",
  agentAiLocked: "AI suggestions are available to tenant owner/admin.",
  agentDraftPlaceholder: "Draft reply to the customer…",
  agentReplySend: "Send on ticket",
  agentReplySent: "Reply sent on the ticket thread.",
  agentThreadCount: "{n} messages in the thread",
  agentEmptyTicketTitle: "No ticket selected",
  agentEmptyTicketHint:
    "Pick an open ticket above to retrieve Knowledge context and draft a reply.",
  opsTeamsTitle: "Teams",
  opsTeamsLede: "Implementation teams (N:N with members). Used in GMUD and ops.",
  opsTeamsEmpty: "No teams yet.",
  opsTeamsCreate: "New team",
  opsSectorsTitle: "Sectors",
  opsSectorsLede: "Organizational sectors (N:N with members). Used in tickets and GMUD.",
  opsSectorsEmpty: "No sectors yet.",
  opsSectorsCreate: "New sector",
  approverGroupsTitle: "Approver groups",
  approverGroupsLede: "CAB/approver groups (N:N). Expand to users on GMUD.",
  approverGroupsEmpty: "No groups yet.",
  approverGroupsCreate: "New group",
  orgGroupName: "Name",
  orgGroupDescription: "Description",
  orgGroupMembers: "Members",
  orgGroupMembersCount: "{n} members",
  orgGroupDeleteConfirm: "Delete this record?",
  ticketsScopeNote: "Active tenant queue. AI & KB in workspace.",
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
  ticketsDashOpen: "Open",
  ticketsDashAwaiting: "Awaiting 1st response",
  ticketsDashAtRisk: "At risk",
  ticketsDashBreached: "SLA breached",
  ticketsDashGmud: "GMUD",
  ticketsViewList: "List",
  ticketsViewKanban: "Kanban",
  ticketsDetailHint: "Select a ticket to view details.",
  ticketsProperties: "Properties",
  ticketsConversation: "Conversation",
  ticketsPriority: "Priority",
  ticketsAssignee: "Assignee (user id)",
  ticketsAssigneePlaceholder: "e.g. 1",
  ticketsTeam: "Team",
  ticketsArea: "Area",
  ticketsTeamPlaceholder: "e.g. support",
  ticketsAreaPlaceholder: "e.g. n1",
  ticketsOpenedBy: "Opened by {who} on {when}",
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
  teamLede: "Environment members; owners and admins manage roles.",
  teamInvite: "Include",
  teamInviting: "Including…",
  teamEmail: "Email",
  teamRole: "Role",
  teamStatus: "Status",
  teamRemove: "Remove",
  teamLoadFail: "Failed to load the team.",
  teamForbidden: "You cannot manage the team in this tenant.",
  roleOwner: "Owner",
  roleAdmin: "Admin",
  roleMember: "Member",
  roleAgent: "Agent",
  membershipActive: "Active",
  membershipInvited: "Pending",
  membershipSuspended: "Suspended",
  membershipRevoked: "Revoked",
  billingTitle: "Subscription",
  billingLede: "Available plans and the active tenant subscription.",
  billingCurrent: "Current plan",
  billingNone: "No active subscription.",
  billingSubscribe: "Subscribe",
  billingPlans: "Plans",
  billingSeats: "Seats",
  billingFeatures: "Features",
  billingLoadFail: "Failed to load billing.",
  billingForbidden: "Only owners/admins can change the subscription.",
  knowledgeTitle: "Knowledge base",
  knowledgeLede: "Publish documents and test search with citations.",
  knowledgeScopeNote: "Agent and AI chat only consume what's published here.",
  knowledgeSearch: "Search knowledge",
  knowledgeSearchPlaceholder: "e.g. overdue boleto, SLA, onboarding",
  knowledgeSearchFail: "Failed to query the Knowledge base.",
  knowledgeEmpty: "No approved citations for this question.",
  knowledgeEmptyHint: "Try another question or publish approved docs in this Knowledge base.",
  knowledgeCitationsTitle: "Citations",
  knowledgeMode: "mode",
  knowledgeScore: "score",
  knowledgeShowContext: "Show context pack",
  knowledgeHideContext: "Hide context pack",
  knowledgeDocsTitle: "Indexed documents",
  knowledgeDocsEmpty: "No documents published in this tenant.",
  knowledgeDocsFail: "Failed to list documents.",
  knowledgeDocsApproved: "approved",
  knowledgeDocsDraft: "draft",
  knowledgeVisibleToUsers: "Visible to regular users",
  knowledgeDocsVersion: "v{n}",
  knowledgePublishHint:
    "Publishing feeds the pipeline (chunk → embed → graph) — not table CRUD.",
  knowledgeIngestTitle: "Publish document",
  knowledgeDocTitle: "Title",
  knowledgeDocBody: "Body / extracted text",
  knowledgeIngest: "Publish",
  knowledgeIngestOk: "Published — available to the Agent retrieve and AI citations.",
  knowledgeIngestFail: "Failed to publish to the Knowledge base.",
  knowledgeReadonly: "In this tenant you can only search (no publish).",
  knowledgeLimitsHint:
    "Limits: title ≤200 · body ≤20,000 · file ≤512 KB (txt/md/csv/json, PDF, DOCX, XLSX; images with tesseract.js OCR + optional description).",
  knowledgeFileLabel: "Attach file",
  knowledgeFileHint:
    "Accepts txt/md/csv/json, PDF, DOCX, XLSX (≤512 KB). Image: automatic OCR (por+eng); optional description.",
  knowledgeFileImageDesc: "Image description (optional)",
  knowledgeOcrHint: "OCR fills the body; use the description to complement if text is weak.",
  knowledgeOcrRunning: "Extracting text from image (OCR)…",
  knowledgeOcrOk: "OCR done — body filled ({name}).",
  knowledgeOcrFail: "OCR failed — describe the image or try another file.",
  knowledgeFileTooLarge: "File larger than 512 KB.",
  knowledgeFileUnsupported:
    "Unsupported format. Use txt/md/csv/tsv/json, PDF, DOCX, XLSX, or an image.",
  knowledgeFileBadMagic:
    "Content does not match the extension (magic bytes). Rename or use the real format.",
  knowledgeFileEmpty: "Empty file — OCR and description produced no text.",
  knowledgeFileReadFail: "Could not read the file.",
  knowledgeFileLoaded: "File loaded into body ({name}).",
  knowledgeBodyTooLong: "Body over 20,000 characters — shorten before indexing.",
  knowledgePublishScopeLabel: "Publish scope",
  knowledgePublishScopeTenant: "This environment only",
  knowledgePublishScopePlatform: "Multiple environments (platform.super)",
  knowledgePublishTenantsLabel: "Target environments",
  knowledgePublishTenantsHint:
    "Creates one isolated copy per environment (same title/body; tenant_id isolation).",
  knowledgePublishTenantsFail: "Failed to list environments for publish.",
  knowledgePublishNeedTenants: "Select at least one environment.",
  knowledgePublishNeedSuper: "Multi-environment publish requires platform.super.",
  knowledgeIngestOkPlatform:
    "Published to {n} environment(s) — isolated copies in each tenant retrieve.",
  knowledgeOpenAiCta: "Open AI chat",
  knowledgeOpenAiHint:
    "AI only cites approved documents from this Knowledge base — publish here, chat there.",
  workflowsTitle: "Automations",
  workflowsLede:
    "IF/THEN builder (ADR-NX-031). Allowlisted catalog; run rules and enqueue Notification when needed.",
  workflowsRules: "Rules",
  workflowsExecutions: "Recent executions",
  workflowsRun: "Run",
  workflowsRunning: "Running…",
  workflowsRunOk: "Execution {id} completed.",
  workflowsRunFail: "Failed to run workflow.",
  workflowsLoadFail: "Failed to load workflows.",
  workflowsEmpty: "No executions yet.",
  workflowsWhen: "when",
  workflowsThen: "then",
  workflowsElse: "else",
  workflowsSe: "IF",
  workflowsEntao: "THEN",
  workflowsSenao: "ELSE",
  wfOpEq: "equals",
  wfOpNeq: "not equal to",
  wfOpGt: "greater than",
  wfOpGte: "greater than or equal",
  wfOpLt: "less than",
  wfOpLte: "less than or equal",
  wfActionNotifyOps: "Notify operations",
  wfActionRaisePriority: "Raise priority",
  wfActionEnqueueNotification: "Enqueue notification",
  wfActionAudit: "Audit",
  wfActionEscalateSupervisor: "Escalate supervisor",
  workflowsNotifyOk: "Notification enqueued ({template}) — see Notifications.",
  workflowsBuilder: "New rule (IF / THEN)",
  workflowsCanvas: "Rule canvas",
  workflowsCanvasLede:
    "Drag IF or THEN nodes to reorder; order is saved on the rule.",
  workflowsCanvasSelect: "Rule on canvas",
  workflowsCanvasDrag: "Drag to reorder",
  workflowsName: "Name",
  workflowsAddCondition: "Condition",
  workflowsAddAction: "Action",
  workflowsCreate: "Save rule",
  workflowsCreating: "Saving…",
  workflowsCreateOk: "Rule {id} created.",
  workflowsCreateFail: "Failed to create rule.",
  workflowsDelete: "Delete",
  workflowsValue: "value",
  workflowsChannel: "channel",
  workflowsPaletteTitle: "Blocks",
  workflowsPaletteLede: "Click or drag blocks onto the canvas (IF / THEN / ELSE) — multiple conditions and actions.",
  workflowsPaletteCondition: "Condition",
  workflowsPaletteAction: "Action",
  workflowsTrigger: "Trigger",
  workflowsTriggerHint: "Rule evaluated continuously",
  workflowsDropHintWhen: "Click + Condition or drag a block here",
  workflowsDropHintThen: "Drag an Action block here (THEN)",
  workflowsDropHintElse: "Drag an Action block here (ELSE)",
  workflowsRemoveNode: "Remove block",
  workflowsSave: "Save rule",
  workflowsSaving: "Saving…",
  workflowsSaveOk: "Rule saved.",
  workflowsSaveFail: "Could not save the rule.",
  workflowsNewRule: "+ New rule",
  workflowsEdit: "Edit",
  workflowsEditing: "Editing",
  workflowsNamePlaceholder: "Rule name",
  notificationsTitle: "Notifications",
  notificationsLede:
    "In-app alerts for the team + member chat. Email, SMS and external push are not on this screen yet.",
  ticketsKbSearch: "Search knowledge",
  ticketsKbSearching: "Searching…",
  ticketsKbEmpty: "Nothing in the base for this ticket — index under Knowledge.",
  ticketsKbFail: "Knowledge search failed.",
  ticketsCitations: "Knowledge citations",
  ticketsCitationSource: "source",
  notificationsRabbit: "RabbitMQ",
  notificationsEnqueue: "Enqueue",
  notificationsEnqueuePending: "Enqueueing…",
  notificationsEnqueueOk: "Outbox {id} · {status}",
  notificationsEnqueueFail: "Failed to enqueue notification.",
  notificationsChannel: "Channel",
  notificationsInAppOnly: "In-app only for now.",
  notificationsChannelInApp: "In-app",
  notificationsTemplate: "Template",
  notificationsTemplateHint: "Fixed catalog — free-text templates are rejected for security.",
  notificationsTemplateOpsManual: "Manual (lab)",
  notificationsTemplateWelcome: "Welcome",
  notificationsTemplateAlert: "Alert",
  notificationsTemplatePasswordReset: "Password reset",
  notificationsTemplateGeneric: "Generic",
  notificationsTemplateTicketSla: "Ticket SLA breached",
  notificationsOutbox: "Recent outbox",
  notificationsEmpty: "Outbox empty.",
  notificationsDelivered: "Delivered (sink)",
  notificationsDeliveredLede:
    "Consumer writes JSONL (optional webhook). Modal opens when delivery arrives after enqueue.",
  notificationsDeliveredEmpty: "No deliveries recorded yet.",
  notificationsAlertTitle: "Notification delivered",
  notificationsAlertBody: "The sink confirmed delivery for this outbox item.",
  notificationsAlertClose: "Close",
  alertsTitle: "Alerts",
  alertsLede: "Send an alert to the team — with title, text, priority, and target group.",
  alertsCompose: "New alert",
  alertsComposeTitle: "Compose alert",
  alertsFieldTitle: "Title",
  alertsFieldBody: "Text",
  alertsFieldPriority: "Priority",
  alertsFieldAudience: "Group",
  alertsAudienceTenant: "Whole team",
  alertsAudienceRole: "A specific role",
  alertsFieldRole: "Role",
  alertsFieldSchedule: "Schedule for (optional)",
  alertsScheduleHint: "Leave blank to send now.",
  alertsSend: "Send alert",
  alertsSending: "Sending…",
  alertsSendOk: "Alert sent.",
  alertsSendFail: "Could not send the alert.",
  alertsSentTitle: "Sent alerts",
  alertsSentEmpty: "No alerts sent yet.",
  alertsRecipients: "recipients",
  alertsPendingTitle: "You have new alerts",
  alertsPendingAck: "Got it",
  alertsPendingCount: "{n} of {total}",
  notificationsLoadFail: "Failed to load outbox.",
  alertsForbidden: "Only owner/admin/super may send alerts.",
  alertsFieldRecipients: "Recipients",
  alertsRecipientsAll: "Whole team",
  alertsRecipientsRole: "By role",
  alertsRecipientsPeople: "Specific people",
  alertsScheduleNow: "Send now",
  alertsSendPending: "Sending…",
  alertsMoreQueued: "more pending",
  alertPriority_low: "Low",
  alertPriority_normal: "Normal",
  alertPriority_high: "High",
  alertPriority_critical: "Critical",
  permissionsTitle: "Permissions",
  permissionsLede:
    "Permission profiles and who can use them; super sets platform scope.",
  permissionsLoadFail: "Failed to load permissions.",
  permissionsNewProfile: "New profile",
  permissionsFieldName: "Name",
  permissionsFieldDescription: "Description",
  permissionsFieldScope: "Scope",
  permissionsScopeTenant: "This environment",
  permissionsScopePlatform: "Multiple environments (super)",
  permissionsFieldCapabilities: "Capabilities",
  permissionsFieldVisibleToClient: "Visible to client",
  permissionsFieldGrantsSuper: "Grants full system permission",
  permissionsFieldTenants: "Environments",
  permissionsCreate: "Create profile",
  permissionsCreatePending: "Creating…",
  permissionsCreateOk: "Profile created.",
  permissionsCreateFail: "Failed to create profile.",
  permissionsUpdateFail: "Failed to update profile.",
  permissionsListTitle: "Existing profiles",
  permissionsListEmpty: "No permission profiles yet.",
  permissionsHideFromClient: "Hide from client",
  permissionsDelete: "Delete",
  permissionsDeleteConfirm: "Delete this permission profile?",
  permissionsDeleteFail: "Failed to delete profile.",
  capabilityTicketsManage: "Manage tickets",
  capabilityTeamManage: "Manage team",
  capabilityBillingManage: "Manage subscription and billing",
  capabilityWorkflowsManage: "Manage automations",
  capabilityAlertsSend: "Send team alerts",
  capabilityKnowledgeManage: "Publish and index knowledge",
  capabilityDiagnosticsView: "View diagnostics and observability",
  capabilityPermissionsManage: "Manage permission profiles",
  chatTitle: "User chat",
  chatLede:
    "Message another tenant member: stores the thread and enqueues push `chat_dm` in the outbox (real Notification test).",
  chatLedeShort: "Push via Notification · light polling",
  chatFab: "Open chat",
  chatClose: "Close chat",
  chatNeedPeer:
    "Invite another member under Team (active) to chat — solo demo has no peer.",
  chatPeer: "To",
  chatMessage: "Message",
  chatPlaceholder: "Write a message…",
  chatSend: "Send + notify",
  chatSending: "Sending…",
  chatSendOk: "Message ok · outbox {id} · {status}",
  chatSendFail: "Failed to send chat.",
  chatLoadFail: "Failed to load the thread.",
  chatEmpty: "No messages yet — send the first one.",
  chatYou: "You",
  chatThem: "Them",
  chatWidgetHint:
    "Use the floating button at the bottom-right (WhatsApp-style). Each message enqueues push `chat_dm` below — works offline.",
  chatInbox: "Chats",
  chatEmptyOffline: "No messages yet. You can send even if they are offline.",
  chatBroadcastHint:
    "Group send: message fans out to each audience recipient (tenant / role / system) with individual outbox push.",
  chatAudienceDirect: "Direct",
  chatAudienceTenant: "Everyone in environment",
  chatAudienceRole: "By role (system)",
  chatAudienceTag: "By tag",
  chatAudienceSystem: "Everyone in system",
  teamTags: "Tags",
  presenceAvailable: "Available",
  presenceBusy: "Busy",
  presenceAway: "Away",
  presenceUnavailable: "Unavailable",
  presencePickStatus: "Set status",
  accountTitle: "Account",
  accountLede: "Profile, security, privacy, and activity in this workspace.",
  accountSectionProfile: "Profile",
  accountSectionSecurity: "Security",
  accountSectionPrivacy: "Privacy",
  accountSectionActivity: "Activity",
  accountMigrationHint:
    "If avatar, CPF or activity fail, run pending Core migrations: 2026_08_02_160000_add_avatar_and_cpf_to_users_table and 2026_08_02_160100_create_user_activity_events_table (php artisan migrate — do not use migrate:fresh on data-bearing envs).",
  accountScopeNote:
    "Name, photo and CPF are editable here. Email is fixed. To add teammates, use Team.",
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
  accountDsarTitle: "Privacy (LGPD)",
  accountDsarLede:
    "Export your data or request erasure (anonymization) of this Core account.",
  accountDsarExport: "Download my data",
  accountDsarExportOk: "Export downloaded.",
  accountDsarExportFail: "Failed to export data.",
  accountDsarErase: "Erase my account",
  accountDsarEraseConfirm:
    "This anonymizes your profile and suspends memberships. Continue?",
  accountDsarEraseOk: "Account erased and confirmed across every service. Sign in again if needed.",
  accountDsarErasePartial:
    "Your Core data was anonymized, but one or more services did not confirm erasure. Support has been notified to follow up. Sign in again if needed.",
  accountDsarEraseFail: "Failed to erase account.",
  accountAdvanced: "Advanced",
  accountAvatarTitle: "Profile photo",
  accountAvatarHint: "PNG, JPEG, or WEBP, up to 2MB.",
  accountAvatarUpload: "Upload photo",
  accountAvatarUploading: "Uploading…",
  accountAvatarRemove: "Remove photo",
  accountAvatarSaved: "Profile photo updated.",
  accountAvatarFail: "Could not update the photo.",
  accountCpfLabel: "National ID (CPF)",
  accountCpfHint: "Used for identity verification only. Stored encrypted.",
  accountCpfInvalid: "Invalid CPF.",
  accountActivityTitle: "Recent activity",
  accountActivityLede: "Your latest actions on this account, most recent first.",
  accountActivityEmpty: "No activity recorded yet.",
  accountActivityLoadMore: "Load more",
  accountActivityFail: "Could not load activity.",
  activityTypeAuthLogin: "Signed in",
  activityTypeAuthLogout: "Signed out",
  activityTypeMembershipInvited: "Added to a team",
  activityTypeMembershipRevoked: "Removed from a team",
  auditTitle: "Tenant audit",
  auditLede: "Member actions in this tenant.",
  auditScopeNote: "Owner/admin view; personal activity stays under Account.",
  auditFilterType: "Type",
  auditFilterAll: "All",
  auditRefresh: "Refresh",
  auditEmpty: "No audit events for this filter.",
  auditEmptyHint: "Membership and auth actions from members show up here.",
  auditLoadFail: "Failed to load audit log.",
  auditLoadMore: "Load more",
  auditOpenAppLogs: "View application logs (Loki)",
  appLogsTitle: "Application logs",
  appLogsLede: "Service errors and requests via Loki (lab).",
  appLogsScopeNote: "Allowlisted queries only; start compose --profile obs.",
  appLogsService: "Service",
  appLogsContains: "Contains",
  appLogsCorrelation: "correlation_id",
  appLogsRefresh: "Query",
  appLogsEmpty: "No lines in the last hour for this filter.",
  appLogsEmptyHint: "Confirm Promtail/Loki and the service label; try another service.",
  appLogsLoadFail: "Failed to query Loki (offline or invalid filter).",
  appLogsOpenAudit: "Go to Audit (business)",
  kpiSubscription: "Subscription",
  servicesBadge: "SSO diagnostics",
  servicesTitle: "Diagnostics",
  servicesLede: "Satellite health/SSO. Card opens the product when one exists.",
  servicesRefresh: "Test again",
  servicesProbing: "Testing…",
  servicesHealth: "Health",
  servicesSample: "SSO sample",
  servicesHealthOk: "ok",
  servicesHealthFail: "fail",
  servicesSampleOk: "ok",
  servicesSampleFail: "fail",
  servicesSampleSkip: "no sample",
  servicesOpenProduct: "Open product",
  obsTitle: "Observability (lab)",
  obsLede:
    "Grafana is the hub. Telescope inspects Core. Other UIs are depth tools (--profile obs).",
  obsComposeHint:
    "Start: docker compose -f compose.platform.yaml --env-file .env.platform --profile obs up -d",
  obsOpenHub: "Open {tool} (dashboards)",
  obsHubHint: "Use Grafana as the main metrics/logs/traces surface for the lab.",
  obsCoreTitle: "Core — Telescope",
  obsSupportTitle: "Depth tools",
  obsNoEmbedNote:
    "External UIs open in their own app (auth/CSP). Prefer Grafana as hub; Telescope covers Core requests.",
  aiTitle: "AI assistant",
  aiLede:
    "Free-form chat with the AI Gateway: registry modes, Knowledge citations, and server-side conversations.",
  aiScopeNote:
    "Role: general conversation. Does not close tickets (Agent) or publish documents (Knowledge) — only reads Knowledge when citations appear.",
  aiForbidden: "Only owners/admins can use the assistant in this tenant.",
  aiPrompts: "Registered prompts",
  aiPromptsEmpty: "No prompts in the registry.",
  aiTry: "Try a completion",
  aiPromptId: "Prompt",
  aiPromptBody: "Context / question",
  aiPromptPlaceholder: "Ask anything…",
  aiRun: "Send",
  aiRunning: "Generating…",
  aiAnswer: "Answer",
  aiProvider: "Provider",
  aiNoCitations: "No citations in the base — index under Knowledge.",
  aiLoadFail: "Failed to load prompts.",
  aiRunFail: "Failed to run completion.",
  aiNewChat: "New chat",
  aiDeleteChat: "Delete chat",
  aiConversations: "Chats",
  aiConversationsEmpty: "No chats yet.",
  aiUntitled: "New chat",
  aiEmptyTitle: "How can I help?",
  aiEmptyLede: "Send a message to start. History stays on this device.",
  aiMode: "Mode",
  aiYou: "You",
  aiAssistant: "Assistant",
  aiCitationsShow: "Show citations",
  aiCitationsHide: "Hide citations",
  aiEvalMeta: "Confidence {confidence} · hallucination risk {risk} · tools {tools}",
  aiStubBadge: "Stub mode",
  aiStubBadgeHint: "Answer generated in stub mode — no external AI provider configured in this lab.",
  aiSearch: "Search chats",
  aiSearchPlaceholder: "Search chats…",
  aiSearchEmpty: "No chats found.",
  aiRename: "Rename chat",
  aiRenameHint: "Double-click or use the pencil to rename",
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
  invalidCredentials: "Email o contraseña incorrectos. Revise e inténtelo de nuevo.",
  forbiddenGeneric: "No tiene permiso para esta acción.",
  serverErrorGeneric: "Algo falló en el servidor. Inténtelo de nuevo en unos instantes.",
  requestFailedGeneric: "No se pudo completar la solicitud. Inténtelo de nuevo.",
  notFoundKicker: "Página no encontrada",
  notFoundTitle: "Esta ruta no existe",
  notFoundLede: "La dirección puede haber cambiado o el enlace es incorrecto.",
  notFoundHome: "Ir al login",
  notFoundWorkspace: "Abrir workspace",
  pageErrorKicker: "Algo salió mal",
  pageErrorBadge: "Error",
  pageErrorTitle: "No se pudo renderizar esta pantalla",
  pageErrorLede: "Inténtelo de nuevo. Si continúa, vuelva al login.",
  pageErrorDigest: "Ref: {digest}",
  pageErrorRetry: "Reintentar",
  chartSeriesSummary: "Serie: {points}. Último: {last}.",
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
  navKanban: "Kanban",
  navGmud: "GMUD",
  navAgent: "Agente",
  navOpsTeams: "Equipos ops",
  navOpsSectors: "Sectores",
  navApproverGroups: "Grupos aprobadores",
  navTeam: "Miembros",
  navPermissions: "Permisos",
  navBilling: "Plan",
  navKnowledge: "Base",
  navWorkflows: "Flujos",
  navNotifications: "Alertas",
  navAudit: "Auditoría",
  navAi: "IA",
  navAccount: "Cuenta",
  navDiagnostics: "Diagnóstico",
  navAppLogs: "Logs app",
  navTenants: "Entornos",
  tenantsTitle: "Entornos (tenants)",
  tenantsLede: "Organizaciones de la plataforma — delete archiva sin borrar memberships.",
  tenantsScopeNote: "Restringido a platform.super. Delete archiva (status archived).",
  tenantsLoadFail: "Error al cargar entornos.",
  tenantsSaveFail: "Error al guardar entorno.",
  tenantsName: "Nombre",
  tenantsSlug: "Slug",
  tenantsStatus: "Estado",
  tenantsPlan: "Plan",
  tenantsSeats: "Asientos",
  tenantsActions: "Acciones",
  tenantsCreate: "Crear entorno",
  tenantsSuspend: "Suspender",
  tenantsActivate: "Reactivar",
  tenantsArchive: "Archivar",
  tenantsArchived: "Archivado",
  navMore: "Más",
  navMoreOps: "Operaciones",
  navMoreAdmin: "Administración",
  navMoreSystem: "Sistema",
  navWorkspace: "Workspace",
  leave: "Salir",
  userMenuLabel: "Menú de cuenta",
  tenantLabel: "Tenant",
  tenantSwitchHint: "Cambiar organización",
  roomOnline: "Room online",
  roomIdle: "Room —",
  roomReverbMissing: "API ok · realtime lab off",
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
    "KPIs de Analytics del tenant activo (cambia la org en la topbar).",
  personaHqBadge: "HQ · master",
  personaHqLede:
    "Nexus Demo · master: CRM, equipo, billing, diagnóstico y sugerencia IA.",
  personaAgentBadge: "Partner · agente",
  personaAgentLede:
    "Estás en Nexus Partner (agente común): colas de tickets y cuentas en lectura. Equipo, billing e IA viven en el HQ.",
  accountsReadOnlyNote: "En este tenant solo consultas cuentas — las mutaciones son del HQ.",
  teamPassword: "Contraseña",
  teamPasswordConfirm: "Confirmar contraseña",
  teamFullName: "Nombre completo",
  teamCpf: "CPF",
  teamJobTitle: "Cargo",
  teamSelectTeam: "Equipo (ops)",
  teamSelectProfile: "Perfil de permisos",
  teamNewUserHint: "Nombre, CPF y contraseña son obligatorios para cuentas nuevas. Emails existentes solo crean membership.",
  teamPasswordMismatch: "La contraseña y la confirmación no coinciden.",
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
  dashboardLoadTimeout: "Analytics tardó demasiado (timeout). Reintenta.",
  dashboardLoadHint:
    "El usuario demo ya tiene acceso (owner/admin). Si falla en el navegador, suele ser CORS o Analytics caído — reintenta.",
  dashboardRetry: "Reintentar",
  localeLabel: "Idioma",
  currencyLabel: "Moneda",
  currencyNameBRL: "R$",
  currencyNameUSD: "US$",
  currencyNameEUR: "€",
  currencyConversionHint:
    "Guardado en {stored}, convirtiendo a {display}. Cotización actualizada el {when}.",
  themeLabel: "Tema",
  themeLight: "Claro",
  themeDark: "Oscuro",
  themeMixed: "Mixto",
  themePreviewHint: "Chrome oscuro + área clara",
  navLayoutLabel: "Navegación",
  navLayoutVertical: "Lateral",
  navLayoutHorizontal: "Superior",
  userMenuAccount: "Cuenta",
  userMenuProfile: "Perfil",
  healthHealthy: "Saludable",
  healthWatch: "Atención",
  healthRisk: "Riesgo",
  filterHealth: "Health",
  healthAll: "Todos",
  filterStatus: "Estado",
  statusAll: "Todos",
  statusOpen: "Abierto",
  statusGmud: "GMUD",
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
  footerFxLabel: "Cotizaciones",
  footerFxLab: "lab",
  footerFxLive: "live",
  footerFxAsOf: "a {when}",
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
  ticketsLede: "Abrir tickets, responder en el hilo y exportar la cola.",
  kanbanTitle: "Kanban",
  kanbanLede: "Cards KB-YYYY-NNNN — distinto del estado del ticket.",
  kanbanBoardLabel: "Tablero",
  kanbanNewBoard: "Nuevo tablero",
  kanbanBoardNamePlaceholder: "Nombre del tablero",
  kanbanNewColumn: "Nueva columna",
  kanbanColumnPlaceholder: "Ej.: En progreso",
  kanbanNewCard: "Nueva tarjeta",
  kanbanCardPlaceholder: "Ej.: POS fuera de servicio",
  kanbanTargetColumn: "Columna destino",
  kanbanDeleteColumnTitle: "Eliminar columna",
  kanbanDeleteCardTitle: "Eliminar tarjeta",
  kanbanDeleteConfirmBody: "Esta acción no se puede deshacer.",
  kanbanConfirmDelete: "Eliminar",
  kanbanCancel: "Cancelar",
  kanbanNoColumnsHint: "Sin columnas. Usa «Añadir…» para crear una.",
  kanbanAddMore: "Añadir…",
  gmudTitle: "GMUD",
  gmudLede:
    "Cambios numerados GM-YYYY-NNNN con aprobación y etapas secuenciales (ADR-NX-043).",
  gmudQueueTitle: "Cola GMUD",
  gmudQueueEmpty: "No hay GMUD activas ahora.",
  gmudBoardTitle: "Tablero operativo",
  gmudCreateTitle: "Nueva GMUD",
  gmudCreateAction: "Abrir GMUD",
  gmudSectionRequest: "Solicitud",
  gmudSectionPlanning: "Planificación",
  gmudSectionPeople: "Personas y equipos",
  gmudSectionLinks: "Vínculos",
  gmudRequestingArea: "Área solicitante",
  gmudRequestingSector: "Sector (directorio)",
  gmudSectorPlaceholder: "Selecciona un sector…",
  gmudAreaManualHint: "O escribe el área manualmente",
  gmudWhatWhy: "Qué / por qué",
  gmudScheduledAt: "Programación",
  gmudRiskLevel: "Nivel de riesgo",
  gmudRiskUnset: "Sin definir",
  gmudRiskLow: "Bajo",
  gmudRiskMedium: "Medio",
  gmudRiskHigh: "Alto",
  gmudImplWindow: "Ventana de implantación",
  gmudValidationWindow: "Ventana de validación",
  gmudRollbackPlan: "Plan de rollback",
  gmudPreTests: "Pre-pruebas",
  gmudImpactedAreas: "Áreas impactadas",
  gmudUserImpactDuring: "Impacto al usuario (durante)",
  gmudUserImpactAfter: "Impacto al usuario (después)",
  gmudEndUsersImpacts: "Impacto a usuarios finales",
  gmudPostVerification: "Verificación post-cambio",
  gmudClosingNotes: "Notas de cierre",
  gmudApprovers: "Aprobadores",
  gmudApproversHint:
    "Elige personas del directorio y/o grupos CAB (expandidos al enviar).",
  gmudApproversPlaceholder: "Ningún aprobador seleccionado",
  gmudImplTeams: "Equipos de implantación",
  gmudImplTeamsPlaceholder: "Ningún equipo seleccionado",
  gmudImplUsers: "Responsables (usuarios)",
  gmudImplUsersPlaceholder: "Ningún usuario seleccionado",
  gmudStagesTitle: "Etapas",
  gmudStageAwaiting: "Esperando aprobación",
  gmudStageApproved: "Aprobado",
  gmudStageAnalysis: "Análisis",
  gmudStageDevelopment: "Desarrollo",
  gmudStageTesting: "Pruebas",
  gmudStageClosed: "Cerrada",
  gmudStageCancelled: "Cancelada",
  gmudApproverApproved: "Aprobado",
  gmudApproverPending: "Pendiente",
  gmudPlanningTitle: "Planificación",
  gmudLinkedTickets: "Tickets vinculados",
  gmudLinkedCards: "Cards vinculados",
  gmudLinkTicket: "Vincular ticket",
  gmudLinkCard: "Vincular card",
  gmudLinkTicketPlaceholder: "TK-… o id",
  gmudLinkCardPlaceholder: "id del card",
  gmudApprove: "Aprobar",
  gmudAdvance: "Avanzar etapa",
  gmudCancelAction: "Cancelar GMUD",
  gmudValidationAreaApprovers:
    "Área solicitante y ≥1 aprobador (persona o grupo) son obligatorios.",
  gmudMultiPickSearch: "Buscar…",
  gmudMultiPickEmpty: "Sin resultados",
  gmudNoValue: "—",
  agentTitle: "Agente de atención",
  agentLede:
    "Mesa operativa del ticket: elegir caso → recuperar en la Base → sugerir borrador con IA → enviar en el hilo.",
  agentScopeNote:
    "Rol: orquesta Ticket + Base + IA en el caso. No es la biblioteca de documentos (Base) ni el chat libre (IA).",
  agentStepTicket: "1. Ticket",
  agentStepKb: "2. Base (retrieve)",
  agentStepAi: "3. Borrador IA y envío",
  agentPickTicket: "Ticket",
  agentPickPlaceholder: "Selecciona un ticket…",
  agentNeedTicket: "Selecciona un ticket con asunto o descripción.",
  agentKbHint:
    "Consulta retrieve en la Base a partir del ticket — mismas citations que la biblioteca; no abre el chat IA.",
  agentKbAction: "Buscar en la base",
  agentKbPending: "Buscando…",
  agentKbFail: "Error al consultar la base de conocimiento.",
  agentKbEmpty: "Sin citations para este contexto.",
  agentCitationCount: "{n} citations",
  agentAiAction: "Sugerir con IA",
  agentAiLocked: "Sugerencia IA disponible para owner/admin del tenant.",
  agentDraftPlaceholder: "Borrador de la respuesta al cliente…",
  agentReplySend: "Enviar en el ticket",
  agentReplySent: "Respuesta enviada en el hilo del ticket.",
  agentThreadCount: "{n} mensajes en el hilo",
  agentEmptyTicketTitle: "Ningún ticket seleccionado",
  agentEmptyTicketHint:
    "Elige un ticket abierto arriba para buscar contexto en la Base y redactar la respuesta.",
  opsTeamsTitle: "Equipos",
  opsTeamsLede: "Equipos de implantación (N:N). Usados en GMUD y ops.",
  opsTeamsEmpty: "Aún no hay equipos.",
  opsTeamsCreate: "Nuevo equipo",
  opsSectorsTitle: "Sectores",
  opsSectorsLede: "Sectores organizacionales (N:N). Usados en tickets y GMUD.",
  opsSectorsEmpty: "Aún no hay sectores.",
  opsSectorsCreate: "Nuevo sector",
  approverGroupsTitle: "Grupos aprobadores",
  approverGroupsLede: "Grupos CAB/aprobación (N:N). Se expanden a usuarios en GMUD.",
  approverGroupsEmpty: "Aún no hay grupos.",
  approverGroupsCreate: "Nuevo grupo",
  orgGroupName: "Nombre",
  orgGroupDescription: "Descripción",
  orgGroupMembers: "Miembros",
  orgGroupMembersCount: "{n} miembros",
  orgGroupDeleteConfirm: "¿Eliminar este registro?",
  ticketsScopeNote: "Cola del tenant activo. IA y Base en el workspace.",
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
  ticketsDashOpen: "Abiertos",
  ticketsDashAwaiting: "Esperando 1ª respuesta",
  ticketsDashAtRisk: "En riesgo",
  ticketsDashBreached: "SLA incumplido",
  ticketsDashGmud: "GMUD",
  ticketsViewList: "Lista",
  ticketsViewKanban: "Kanban",
  ticketsDetailHint: "Selecciona un ticket para ver detalles.",
  ticketsProperties: "Propiedades",
  ticketsConversation: "Conversación",
  ticketsPriority: "Prioridad",
  ticketsAssignee: "Responsable (user id)",
  ticketsAssigneePlaceholder: "ej.: 1",
  ticketsTeam: "Equipo",
  ticketsArea: "Área",
  ticketsTeamPlaceholder: "ej.: support",
  ticketsAreaPlaceholder: "ej.: n1",
  ticketsOpenedBy: "Abierto por {who} el {when}",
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
  teamLede: "Miembros del entorno; dueño y admin gestionan roles.",
  teamInvite: "Incluir",
  teamInviting: "Incluyendo…",
  teamEmail: "Email",
  teamRole: "Rol",
  teamStatus: "Estado",
  teamRemove: "Quitar",
  teamLoadFail: "Error al cargar el equipo.",
  teamForbidden: "Sin permiso para gestionar el equipo en este tenant.",
  roleOwner: "Dueño",
  roleAdmin: "Admin",
  roleMember: "Miembro",
  roleAgent: "Agente",
  membershipActive: "Activo",
  membershipInvited: "Pendiente",
  membershipSuspended: "Suspendido",
  membershipRevoked: "Revocado",
  billingTitle: "Suscripción",
  billingLede: "Planes disponibles y suscripción del tenant activo.",
  billingCurrent: "Plan actual",
  billingNone: "Sin suscripción activa.",
  billingSubscribe: "Suscribirse",
  billingPlans: "Planes",
  billingSeats: "Asientos",
  billingFeatures: "Recursos",
  billingLoadFail: "Error al cargar billing.",
  billingForbidden: "Solo owner/admin cambian la suscripción.",
  knowledgeTitle: "Base de conocimiento",
  knowledgeLede: "Publica documentos y prueba búsqueda con citas.",
  knowledgeScopeNote: "Agente y chat IA solo consumen lo publicado aquí.",
  knowledgeSearch: "Buscar en la base",
  knowledgeSearchPlaceholder: "ej.: boleto vencido, SLA, onboarding",
  knowledgeSearchFail: "Error al consultar la Base de conocimiento.",
  knowledgeEmpty: "Ninguna cita aprobada para esta pregunta.",
  knowledgeEmptyHint: "Pruebe otra pregunta o publique documentos aprobados en esta Base.",
  knowledgeCitationsTitle: "Citas",
  knowledgeMode: "modo",
  knowledgeScore: "score",
  knowledgeShowContext: "Ver context pack",
  knowledgeHideContext: "Ocultar context pack",
  knowledgeDocsTitle: "Documentos indexados",
  knowledgeDocsEmpty: "Ningún documento publicado en este tenant.",
  knowledgeDocsFail: "Error al listar documentos.",
  knowledgeDocsApproved: "aprobado",
  knowledgeDocsDraft: "borrador",
  knowledgeVisibleToUsers: "Visible para usuarios comunes",
  knowledgeDocsVersion: "v{n}",
  knowledgePublishHint:
    "Publicar alimenta el pipeline (chunk → embed → grafo) — no es CRUD de tabla.",
  knowledgeIngestTitle: "Publicar documento",
  knowledgeDocTitle: "Título",
  knowledgeDocBody: "Cuerpo / texto extraído",
  knowledgeIngest: "Publicar",
  knowledgeIngestOk: "Publicado — entra en el retrieve del Agente y en las citas de la IA.",
  knowledgeIngestFail: "Error al publicar en la Base.",
  knowledgeReadonly: "En este tenant solo consulta (sin publicar).",
  knowledgeLimitsHint:
    "Límites: título ≤200 · cuerpo ≤20.000 · archivo ≤512 KB (txt/md/csv/json, PDF, DOCX, XLSX; imágenes con OCR tesseract.js + descripción opcional).",
  knowledgeFileLabel: "Adjuntar archivo",
  knowledgeFileHint:
    "Acepta txt/md/csv/json, PDF, DOCX, XLSX (≤512 KB). Imagen: OCR automático (por+eng); descripción opcional.",
  knowledgeFileImageDesc: "Descripción de la imagen (opcional)",
  knowledgeOcrHint: "El OCR rellena el cuerpo; usa la descripción para complementar si el texto falla.",
  knowledgeOcrRunning: "Extrayendo texto de la imagen (OCR)…",
  knowledgeOcrOk: "OCR listo — cuerpo rellenado ({name}).",
  knowledgeOcrFail: "OCR falló — describe la imagen o prueba otro archivo.",
  knowledgeFileTooLarge: "Archivo mayor de 512 KB.",
  knowledgeFileUnsupported:
    "Formato no soportado. Usa txt/md/csv/tsv/json, PDF, DOCX, XLSX o imagen.",
  knowledgeFileBadMagic:
    "El contenido no coincide con la extensión (magic bytes). Renombra o usa el formato real.",
  knowledgeFileEmpty: "Archivo vacío — OCR y descripción sin texto.",
  knowledgeFileReadFail: "No se pudo leer el archivo.",
  knowledgeFileLoaded: "Archivo cargado en el cuerpo ({name}).",
  knowledgeBodyTooLong: "Cuerpo sobre 20.000 caracteres — acorta antes de indexar.",
  knowledgePublishScopeLabel: "Alcance de publicación",
  knowledgePublishScopeTenant: "Solo este ambiente",
  knowledgePublishScopePlatform: "Varios ambientes (platform.super)",
  knowledgePublishTenantsLabel: "Ambientes destino",
  knowledgePublishTenantsHint:
    "Crea una copia aislada por ambiente (mismo título/cuerpo; aislamiento por tenant_id).",
  knowledgePublishTenantsFail: "Fallo al listar ambientes para publicar.",
  knowledgePublishNeedTenants: "Selecciona al menos un ambiente.",
  knowledgePublishNeedSuper: "Publicación multi-ambiente exige platform.super.",
  knowledgeIngestOkPlatform:
    "Publicado en {n} ambiente(s) — copias aisladas en el retrieve de cada tenant.",
  knowledgeOpenAiCta: "Abrir chat de IA",
  knowledgeOpenAiHint:
    "La IA solo cita documentos aprobados de esta Base — publica aquí y conversa allá.",
  workflowsTitle: "Automatizaciones",
  workflowsLede:
    "Builder SI/ENTONCES (ADR-NX-031). Catálogo allowlisted; ejecuta y alimenta Notification cuando aplica.",
  workflowsRules: "Reglas",
  workflowsExecutions: "Ejecuciones recientes",
  workflowsRun: "Ejecutar",
  workflowsRunning: "Ejecutando…",
  workflowsRunOk: "Ejecución {id} completada.",
  workflowsRunFail: "Error al ejecutar workflow.",
  workflowsLoadFail: "Error al cargar workflows.",
  workflowsEmpty: "Aún no hay ejecuciones.",
  workflowsWhen: "cuando",
  workflowsThen: "entonces",
  workflowsElse: "si no",
  workflowsSe: "SI",
  workflowsEntao: "ENTONCES",
  workflowsSenao: "SI NO",
  wfOpEq: "igual a",
  wfOpNeq: "distinto de",
  wfOpGt: "mayor que",
  wfOpGte: "mayor o igual",
  wfOpLt: "menor que",
  wfOpLte: "menor o igual",
  wfActionNotifyOps: "Notificar operaciones",
  wfActionRaisePriority: "Elevar prioridad",
  wfActionEnqueueNotification: "Encolar notificación",
  wfActionAudit: "Auditar",
  wfActionEscalateSupervisor: "Escalar supervisor",
  workflowsNotifyOk: "Notificación encolada ({template}) — ver Notificaciones.",
  workflowsBuilder: "Nueva regla (SI / ENTONCES)",
  workflowsCanvas: "Canvas de la regla",
  workflowsCanvasLede:
    "Arrastre nodos SI o ENTONCES para reordenar; el orden se guarda en la regla.",
  workflowsCanvasSelect: "Regla en el canvas",
  workflowsCanvasDrag: "Arrastre para reordenar",
  workflowsName: "Nombre",
  workflowsAddCondition: "Condición",
  workflowsAddAction: "Acción",
  workflowsCreate: "Guardar regla",
  workflowsCreating: "Guardando…",
  workflowsCreateOk: "Regla {id} creada.",
  workflowsCreateFail: "Error al crear regla.",
  workflowsDelete: "Eliminar",
  workflowsValue: "valor",
  workflowsChannel: "canal",
  workflowsPaletteTitle: "Bloques",
  workflowsPaletteLede: "Haz clic o arrastra bloques al canvas (SI / ENTONCES / SI NO) — varias condiciones y acciones.",
  workflowsPaletteCondition: "Condición",
  workflowsPaletteAction: "Acción",
  workflowsTrigger: "Evento",
  workflowsTriggerHint: "Regla evaluada continuamente",
  workflowsDropHintWhen: "Haz clic en + Condición o arrastra un bloque aquí",
  workflowsDropHintThen: "Arrastra un bloque de Acción aquí (ENTONCES)",
  workflowsDropHintElse: "Arrastra un bloque de Acción aquí (SI NO)",
  workflowsRemoveNode: "Quitar bloque",
  workflowsSave: "Guardar regla",
  workflowsSaving: "Guardando…",
  workflowsSaveOk: "Regla guardada.",
  workflowsSaveFail: "No se pudo guardar la regla.",
  workflowsNewRule: "+ Nueva regla",
  workflowsEdit: "Editar",
  workflowsEditing: "Editando",
  workflowsNamePlaceholder: "Nombre de la regla",
  notificationsTitle: "Notificaciones",
  notificationsLede:
    "Alertas in-app para el equipo + chat entre miembros. Email, SMS y push externo no están en esta pantalla por ahora.",
  ticketsKbSearch: "Buscar en la base",
  ticketsKbSearching: "Buscando…",
  ticketsKbEmpty: "Nada en la base para este ticket — indexa en Conocimiento.",
  ticketsKbFail: "Error al buscar en la base de conocimiento.",
  ticketsCitations: "Citas de la base",
  ticketsCitationSource: "fuente",
  notificationsRabbit: "RabbitMQ",
  notificationsEnqueue: "Encolar",
  notificationsEnqueuePending: "Encolando…",
  notificationsEnqueueOk: "Outbox {id} · {status}",
  notificationsEnqueueFail: "Error al encolar notificación.",
  notificationsChannel: "Canal",
  notificationsInAppOnly: "Solo en la aplicación por ahora.",
  notificationsChannelInApp: "En la aplicación",
  notificationsTemplate: "Template",
  notificationsTemplateHint: "Catálogo fijo — plantillas libres se rechazan por seguridad.",
  notificationsTemplateOpsManual: "Manual (lab)",
  notificationsTemplateWelcome: "Bienvenida",
  notificationsTemplateAlert: "Alerta",
  notificationsTemplatePasswordReset: "Restablecer contraseña",
  notificationsTemplateGeneric: "Genérico",
  notificationsTemplateTicketSla: "SLA de ticket incumplido",
  notificationsOutbox: "Outbox reciente",
  notificationsEmpty: "Outbox vacío.",
  notificationsDelivered: "Entregadas (sink)",
  notificationsDeliveredLede:
    "Consumer escribe JSONL (webhook opcional). Modal al llegar la entrega tras enqueue.",
  notificationsDeliveredEmpty: "Aún no hay entregas registradas.",
  notificationsAlertTitle: "Notificación entregada",
  notificationsAlertBody: "El sink confirmó la entrega de este outbox.",
  notificationsAlertClose: "Cerrar",
  alertsTitle: "Alertas",
  alertsLede: "Envía una alerta al equipo — con título, texto, prioridad y grupo destino.",
  alertsCompose: "Nueva alerta",
  alertsComposeTitle: "Redactar alerta",
  alertsFieldTitle: "Título",
  alertsFieldBody: "Texto",
  alertsFieldPriority: "Prioridad",
  alertsFieldAudience: "Grupo",
  alertsAudienceTenant: "Todo el equipo",
  alertsAudienceRole: "Un rol específico",
  alertsFieldRole: "Rol",
  alertsFieldSchedule: "Programar para (opcional)",
  alertsScheduleHint: "Deja en blanco para enviar ahora.",
  alertsSend: "Enviar alerta",
  alertsSending: "Enviando…",
  alertsSendOk: "Alerta enviada.",
  alertsSendFail: "No se pudo enviar la alerta.",
  alertsSentTitle: "Alertas enviadas",
  alertsSentEmpty: "Aún no hay alertas enviadas.",
  alertsRecipients: "destinatarios",
  alertsPendingTitle: "Tienes alertas nuevas",
  alertsPendingAck: "Entendido",
  alertsPendingCount: "{n} de {total}",
  notificationsLoadFail: "Error al cargar outbox.",
  alertsForbidden: "Solo owner/admin/super pueden enviar alertas.",
  alertsFieldRecipients: "Destinatarios",
  alertsRecipientsAll: "Todo el equipo",
  alertsRecipientsRole: "Por rol",
  alertsRecipientsPeople: "Personas específicas",
  alertsScheduleNow: "Enviar ahora",
  alertsSendPending: "Enviando…",
  alertsMoreQueued: "más pendiente(s)",
  alertPriority_low: "Baja",
  alertPriority_normal: "Normal",
  alertPriority_high: "Alta",
  alertPriority_critical: "Crítica",
  permissionsTitle: "Permisos",
  permissionsLede:
    "Perfiles de permisos y quién puede usarlos; super define alcance plataforma.",
  permissionsLoadFail: "Error al cargar permisos.",
  permissionsNewProfile: "Nuevo perfil",
  permissionsFieldName: "Nombre",
  permissionsFieldDescription: "Descripción",
  permissionsFieldScope: "Alcance",
  permissionsScopeTenant: "Este entorno",
  permissionsScopePlatform: "Múltiples entornos (super)",
  permissionsFieldCapabilities: "Capacidades",
  permissionsFieldVisibleToClient: "Visible para el cliente",
  permissionsFieldGrantsSuper: "Otorga permiso total del sistema",
  permissionsFieldTenants: "Entornos",
  permissionsCreate: "Crear perfil",
  permissionsCreatePending: "Creando…",
  permissionsCreateOk: "Perfil creado.",
  permissionsCreateFail: "Error al crear el perfil.",
  permissionsUpdateFail: "Error al actualizar el perfil.",
  permissionsListTitle: "Perfiles existentes",
  permissionsListEmpty: "Aún no hay perfiles de permisos.",
  permissionsHideFromClient: "Ocultar del cliente",
  permissionsDelete: "Eliminar",
  permissionsDeleteConfirm: "¿Eliminar este perfil de permisos?",
  permissionsDeleteFail: "Error al eliminar el perfil.",
  capabilityTicketsManage: "Gestionar tickets",
  capabilityTeamManage: "Gestionar equipo",
  capabilityBillingManage: "Gestionar suscripción y facturación",
  capabilityWorkflowsManage: "Gestionar automatizaciones",
  capabilityAlertsSend: "Enviar alertas al equipo",
  capabilityKnowledgeManage: "Publicar e indexar conocimiento",
  capabilityDiagnosticsView: "Ver diagnóstico y observabilidad",
  capabilityPermissionsManage: "Gestionar perfiles de permisos",
  chatTitle: "Chat entre usuarios",
  chatLede:
    "Envía mensaje a otro miembro del tenant: guarda el hilo y encola push `chat_dm` en el outbox (prueba real de Notification).",
  chatLedeShort: "Push vía Notification · polling ligero",
  chatFab: "Abrir chat",
  chatClose: "Cerrar chat",
  chatNeedPeer:
    "Invita a otro miembro en Equipo (activo) para chatear — el demo solo no tiene peer.",
  chatPeer: "Para",
  chatMessage: "Mensaje",
  chatPlaceholder: "Escribe el mensaje…",
  chatSend: "Enviar + notificar",
  chatSending: "Enviando…",
  chatSendOk: "Mensaje ok · outbox {id} · {status}",
  chatSendFail: "Error al enviar chat.",
  chatLoadFail: "Error al cargar el hilo.",
  chatEmpty: "Aún no hay mensajes — envía el primero.",
  chatYou: "Tú",
  chatThem: "Ellos",
  chatWidgetHint:
    "Usa el botón flotante abajo a la derecha (estilo WhatsApp). Cada mensaje encola push `chat_dm` abajo — funciona offline.",
  chatInbox: "Chats",
  chatEmptyOffline: "Aún no hay mensajes. Puedes enviar aunque estén offline.",
  chatBroadcastHint:
    "Envío grupal: el mensaje llega a cada destinatario de la audiencia (entorno / rol / sistema) con push individual.",
  chatAudienceDirect: "Individual",
  chatAudienceTenant: "Todos del entorno",
  chatAudienceRole: "Por rol (sistema)",
  chatAudienceTag: "Por etiqueta",
  chatAudienceSystem: "Todos del sistema",
  teamTags: "Etiquetas",
  presenceAvailable: "Disponible",
  presenceBusy: "Ocupado",
  presenceAway: "Ausente",
  presenceUnavailable: "No disponible",
  presencePickStatus: "Definir estado",
  accountTitle: "Cuenta",
  accountLede: "Perfil, seguridad, privacidad y actividad en este workspace.",
  accountSectionProfile: "Perfil",
  accountSectionSecurity: "Seguridad",
  accountSectionPrivacy: "Privacidad",
  accountSectionActivity: "Actividad",
  accountMigrationHint:
    "Si avatar, CPF o actividad fallan, ejecuta las migrations pendientes en Core: 2026_08_02_160000_add_avatar_and_cpf_to_users_table y 2026_08_02_160100_create_user_activity_events_table (php artisan migrate — no uses migrate:fresh con datos).",
  accountScopeNote:
    "Nombre, foto y CPF se editan aquí. El email es fijo. Para incluir colegas, usa Equipo.",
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
  accountDsarTitle: "Privacidad (LGPD)",
  accountDsarLede:
    "Exporta tus datos o solicita eliminación (anonimización) de esta cuenta en Core.",
  accountDsarExport: "Descargar mis datos",
  accountDsarExportOk: "Exportación descargada.",
  accountDsarExportFail: "Error al exportar datos.",
  accountDsarErase: "Eliminar mi cuenta",
  accountDsarEraseConfirm:
    "Esto anonimiza tu perfil y suspende memberships. ¿Continuar?",
  accountDsarEraseOk:
    "Cuenta eliminada y confirmada en todos los servicios. Vuelve a iniciar sesión si hace falta.",
  accountDsarErasePartial:
    "Tus datos en Core fueron anonimizados, pero uno o más servicios no confirmaron la eliminación. Soporte fue notificado para dar seguimiento. Vuelve a iniciar sesión si hace falta.",
  accountDsarEraseFail: "Error al eliminar la cuenta.",
  accountAdvanced: "Avanzado",
  accountAvatarTitle: "Foto de perfil",
  accountAvatarHint: "PNG, JPEG o WEBP, hasta 2MB.",
  accountAvatarUpload: "Subir foto",
  accountAvatarUploading: "Subiendo…",
  accountAvatarRemove: "Quitar foto",
  accountAvatarSaved: "Foto de perfil actualizada.",
  accountAvatarFail: "No se pudo actualizar la foto.",
  accountCpfLabel: "CPF",
  accountCpfHint: "Usado solo para verificación de identidad. Se almacena cifrado.",
  accountCpfInvalid: "CPF inválido.",
  accountActivityTitle: "Actividad reciente",
  accountActivityLede: "Tus últimas acciones en esta cuenta, más recientes primero.",
  accountActivityEmpty: "Aún no hay actividad registrada.",
  accountActivityLoadMore: "Cargar más",
  accountActivityFail: "No se pudo cargar la actividad.",
  activityTypeAuthLogin: "Sesión iniciada",
  activityTypeAuthLogout: "Sesión cerrada",
  activityTypeMembershipInvited: "Añadido a un equipo",
  activityTypeMembershipRevoked: "Eliminado de un equipo",
  auditTitle: "Auditoría del tenant",
  auditLede: "Acciones de miembros de este tenant.",
  auditScopeNote: "Vista owner/admin; actividad personal queda en Cuenta.",
  auditFilterType: "Tipo",
  auditFilterAll: "Todos",
  auditRefresh: "Actualizar",
  auditEmpty: "Ningún evento de auditoría en este filtro.",
  auditEmptyHint: "Las acciones de membership y auth de los miembros aparecen aquí.",
  auditLoadFail: "Error al cargar la auditoría.",
  auditLoadMore: "Cargar más",
  auditOpenAppLogs: "Ver logs de aplicación (Loki)",
  appLogsTitle: "Logs de aplicación",
  appLogsLede: "Errores y requests de servicios vía Loki (lab).",
  appLogsScopeNote: "Consultas allowlisted; sube compose --profile obs.",
  appLogsService: "Servicio",
  appLogsContains: "Contiene",
  appLogsCorrelation: "correlation_id",
  appLogsRefresh: "Consultar",
  appLogsEmpty: "Ninguna línea en la última hora para este filtro.",
  appLogsEmptyHint: "Confirma Promtail/Loki y el label service; prueba otro servicio.",
  appLogsLoadFail: "Error al consultar Loki (offline o filtro inválido).",
  appLogsOpenAudit: "Ir a Auditoría (negocio)",
  kpiSubscription: "Suscripción",
  servicesBadge: "Diagnóstico SSO",
  servicesTitle: "Diagnóstico",
  servicesLede: "Health/SSO de satélites. La tarjeta abre el producto si existe.",
  servicesRefresh: "Probar de nuevo",
  servicesProbing: "Probando…",
  servicesHealth: "Health",
  servicesSample: "Muestra SSO",
  servicesHealthOk: "ok",
  servicesHealthFail: "fallo",
  servicesSampleOk: "ok",
  servicesSampleFail: "fallo",
  servicesSampleSkip: "sin muestra",
  servicesOpenProduct: "Abrir producto",
  obsTitle: "Observabilidad (lab)",
  obsLede:
    "Grafana es el hub. Telescope inspecciona Core. Otras UIs son profundidad (--profile obs).",
  obsComposeHint:
    "Subir: docker compose -f compose.platform.yaml --env-file .env.platform --profile obs up -d",
  obsOpenHub: "Abrir {tool} (dashboards)",
  obsHubHint: "Usa Grafana como pantalla principal de métricas/logs/trazas del lab.",
  obsCoreTitle: "Core — Telescope",
  obsSupportTitle: "Herramientas de profundidad",
  obsNoEmbedNote:
    "Las UIs externas abren en su propia app (auth/CSP). Preferir Grafana; Telescope cubre requests del Core.",
  aiTitle: "Asistente IA",
  aiLede:
    "Chat libre con el AI Gateway: modos del registry, citas de la Base y conversaciones en el servidor.",
  aiScopeNote:
    "Rol: conversación genérica. No cierra tickets (Agente) ni publica documentos (Base) — solo lee la Base cuando hay citas.",
  aiForbidden: "Solo owner/admin usan el asistente en este tenant.",
  aiPrompts: "Prompts registrados",
  aiPromptsEmpty: "No hay prompts en el registry.",
  aiTry: "Probar completion",
  aiPromptId: "Prompt",
  aiPromptBody: "Contexto / pregunta",
  aiPromptPlaceholder: "Pregunta lo que quieras…",
  aiRun: "Enviar",
  aiRunning: "Generando…",
  aiAnswer: "Respuesta",
  aiProvider: "Provider",
  aiNoCitations: "Sin citas en la base — indexa en Base (Knowledge).",
  aiLoadFail: "Error al cargar prompts.",
  aiRunFail: "Error al generar completion.",
  aiNewChat: "Nueva conversación",
  aiDeleteChat: "Eliminar conversación",
  aiConversations: "Conversaciones",
  aiConversationsEmpty: "Aún no hay conversaciones.",
  aiUntitled: "Nueva conversación",
  aiEmptyTitle: "¿Cómo puedo ayudar?",
  aiEmptyLede:
    "Envía un mensaje para empezar. El historial queda en este dispositivo.",
  aiMode: "Modo",
  aiYou: "Tú",
  aiAssistant: "Asistente",
  aiCitationsShow: "Ver citas",
  aiCitationsHide: "Ocultar citas",
  aiEvalMeta: "Confianza {confidence} · riesgo alucinación {risk} · tools {tools}",
  aiStubBadge: "Modo stub",
  aiStubBadgeHint: "Respuesta generada en modo stub — sin provider de IA externo configurado en este lab.",
  aiSearch: "Buscar conversaciones",
  aiSearchPlaceholder: "Buscar conversaciones…",
  aiSearchEmpty: "No se encontraron conversaciones.",
  aiRename: "Renombrar conversación",
  aiRenameHint: "Doble clic o usa el lápiz para renombrar",
};

export const dictionaries: Record<Locale, Messages> = {
  "pt-BR": ptBR,
  en,
  es,
};

const ALERT_PRIORITY_LABEL_KEY = {
  low: "alertPriority_low",
  normal: "alertPriority_normal",
  high: "alertPriority_high",
  critical: "alertPriority_critical",
} as const;

export function alertPriorityLabel(
  t: Messages,
  priority: "low" | "normal" | "high" | "critical",
): string {
  return t[ALERT_PRIORITY_LABEL_KEY[priority]];
}
