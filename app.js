const MAIN_PROCESS_CATEGORIES = new Set(["포토(Lithography)", "식각(Etch)", "증착(Deposition)"]);
const DIFFICULTY_ALIASES = {
  실무: "실전",
  입문: "기본",
};
const normalizeDifficulty = (difficulty) => DIFFICULTY_ALIASES[difficulty] || difficulty;
const processSourceQuestions = Array.isArray(window.BANMYEONPPU_PROCESS_QUESTIONS)
  ? window.BANMYEONPPU_PROCESS_QUESTIONS
  : [];
const packageTestSourceQuestions = Array.isArray(window.BANMYEONPPU_PACKAGE_TEST_QUESTIONS)
  ? window.BANMYEONPPU_PACKAGE_TEST_QUESTIONS
  : [];
const personalitySourceQuestions = Array.isArray(window.BANMYEONPPU_PERSONALITY_QUESTIONS)
  ? window.BANMYEONPPU_PERSONALITY_QUESTIONS
  : [];
const deviceSourceQuestions = Array.isArray(window.BANMYEONPPU_DEVICE_QUESTIONS)
  ? window.BANMYEONPPU_DEVICE_QUESTIONS
  : [];
const buildQuestionBank = (sourceQuestions, { roleId, jobRole, mainCategories = new Set() }) =>
  sourceQuestions
    .map((question, index) => ({
      id: question.id ?? index + 1,
      roleId,
      jobRole: question.jobRole || jobRole,
      category: question.category || "기타",
      group: question.group || (mainCategories.has(question.category) ? "main" : "other"),
      difficulty: normalizeDifficulty(question.difficulty || "기본"),
      text: question.question || question.text || "",
      answer: question.answer || "",
      shortAnswer: question.shortAnswer || question["40초 Script"] || "",
      recommendedAnswer: question.recommendedAnswer || question.answerGuide || question.answer || "",
      avoidAnswer: question.avoidAnswer || "",
      questionType: question.questionType || "technical",
      keywords: Array.isArray(question.keywords) ? question.keywords : [],

      estimatedAnswerMinutes: Number(question.estimatedAnswerMinutes || question["예상 답변 시간(분)"]) || null,
      active: question.active !== false,
      isFree: question.isFree !== false,
      questionMasked: Boolean(question.questionMasked),
      hasFullAnswer: Boolean(question.hasFullAnswer || question.answer),
    }))
    .filter((question) => question.active && question.difficulty !== "지엽" && question.text)
    .map((question, index) => ({ ...question, originalIndex: index }));

const questionBanksByRole = {
  process: buildQuestionBank(processSourceQuestions, {
    roleId: "process",
    jobRole: "공정기술",
    mainCategories: MAIN_PROCESS_CATEGORIES,
  }),
  "package-test": buildQuestionBank(packageTestSourceQuestions, {
    roleId: "package-test",
    jobRole: "Package & Test",
  }),
  device: buildQuestionBank(deviceSourceQuestions, {
    roleId: "device",
    jobRole: "소자",
  }),
  personality: buildQuestionBank(personalitySourceQuestions, {
    roleId: "personality",
    jobRole: "인성 면접",
  }),
};
const initialFreeAnswersByKey = new Map();
Object.values(questionBanksByRole).flat().forEach((question) => {
  const role = question.roleId || "process";
  initialFreeAnswersByKey.set(`${role}:${question.id}`, {
    text: question.text || "",
    keywords: Array.isArray(question.keywords) ? [...question.keywords] : [],
    questionMasked: Boolean(question.questionMasked),
    answer: question.answer || "",
    shortAnswer: question.shortAnswer || "",
    recommendedAnswer: question.recommendedAnswer || "",
    avoidAnswer: question.avoidAnswer || "",
  });
});
const questionBank = questionBanksByRole.process;
const questions = questionBank;
const state = {
  config: {
    role: "process",
    selectedProcessUnits: [],
    questionCount: 5,
    prepSeconds: 0,
    answerSeconds: 120,
    rigor: "실전",
  },
  sessionQuestions: [],
  completedQuestions: [],
  currentIndex: 0,
  phase: "prep",
  remaining: 60,
  phaseStartedAt: 0,
  phaseDurationMs: 0,
  timerId: null,
  gaugeTimerId: null,
  introFadeTimeoutId: null,
  revealRafId: null,
  cameraStream: null,
  audioStream: null,
  micAudioContext: null,
  sttTestStream: null,
  sttTestRecorder: null,
  sttTestChunks: [],
  sttTestAudioUrl: "",
  recorder: null,
  audioRecorder: null,
  recordedChunks: [],
  audioRecordedChunks: [],
  recordings: [],
  recordingQuestion: null,
  recordingEnabled: true,
  captureMode: "audio",
  interviewMode: "standard",
  answerStartedAt: 0,
  interviewSilentTicks: 0,
  micAnimationId: null,
  feedbackRating: 0,
  feedbackSubmitting: false,
  aiEvaluationConsent: false,
  aiEvaluations: {},
  aiEvaluating: false,
  aiSessionId: "",
  aiSessionStartedAt: "",
  aiSessionRole: "process",
  aiSessionTotal: 7,
  aiSessionCreditToken: "",
  aiSessionMaxSlots: 7,
  aiAttemptHistory: {},
  aiReports: [],
  aiReportsLoaded: false,
  aiReportsLoading: false,
  aiAdminKey: "",
  selectedMicDeviceId: "",
  sttPreflight: {
    recording: false,
    busy: false,
    completed: false,
    recorder: null,
    timerId: null,
    countdownId: null,
    chunks: [],
    startedAt: 0,
  },
  todayViewedKeys: [],
  reportTarget: null,
  auth: {
    client: null,
    config: null,
    ready: false,
    loading: false,
    progressSyncing: false,
    lastSyncError: "",
    session: null,
    user: null,
    loginNudgeTimerId: null,
  },
  entitlement: {
    loaded: false,
    configured: true,
    isPremium: false,
    isEarlyMember: false,
    plan: "free",
    passExpiresAt: null,
    aiCredits: 0,
    premiumUnlocked: false,
    loading: false,
    redeeming: false,
    selectedPlanId: "family-lifetime",
  },
  pendingView: "home",
  pendingPracticeIndex: null,
  pendingSessionQuestionKeys: [],
  pendingSessionQuestions: [],
  pendingSessionLabel: "",
  pendingSessionSource: "",
  pendingStartMode: "standard",
  landing: {
    selectedRole: "process",
    waitlistSubmitting: false,
  },
  studyProgress: {},
  answerScriptMode: "short",
  questionBank: {
    role: "process",
    categories: [],
    difficulties: [],
    sort: "default",
    layout: "list",
    search: "",
    weakOnly: false,
    expandedId: null,
    pageSize: 10,
    page: 1,
    sidebarCollapsed: false,
    filterDrawerOpen: false,
    bookmarkDestinationKey: "",
    bookmarkDestinationCreatingSet: false,
    bookmarkDestinationAnchorElement: null,
  },
  myPage: {
    role: "all",
    difficulty: "all",
    category: "all",
    search: "",
    sort: "recent",
    filterDrawerOpen: false,
    selectedKeys: [],
    pendingRemoveKeys: [],
    expandedAnswerKey: "",
  },
  myInterview: {
    sets: [],
    activeSetId: "",
    addTab: "existing",
    existingSearch: "",
    existingRole: "all",
    existingSelectedKeys: [],
    setDrawerOpen: false,
    markFilter: "all",
    mockFilter: "all",
    markMenuKey: "",
    expandedAnswerKey: "",
    titleEditing: false,
    subtitleEditing: false,
    answerEditingKey: "",
    answerEditDrafts: {},
    customDraft: {
      question: "",
      category: "",
      answer: "",
    },
    draggingKey: "",
    draggingSetId: "",
    remoteLoaded: false,
    syncInProgress: false,
    syncPending: false,
    syncTimerId: null,
  },
  quickPractice: {
    questionId: null,
    questionKey: "",
    question: null,
    queueKeys: [],
    queueQuestions: [],
    returnView: "question-bank",
    tab: "practice",
    recorder: null,
    stream: null,
    chunks: [],
    audioUrl: "",
    elapsed: 0,
    timerId: null,
    status: "idle",
  },
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);
const elements = {};

const cleanAnalyticsParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ""),
  );

const trackEvent = (eventName, params = {}) => {
  if (typeof window.gtag !== "function") return;

  try {
    window.gtag("event", eventName, {
      page_path: window.location.pathname,
      ...cleanAnalyticsParams(params),
    });
  } catch (error) {
    // Analytics failures should never interrupt interview practice.
  }
};

const analyticsQuestionPayload = (question, extra = {}) =>
  cleanAnalyticsParams({
    question_id: question?.id,
    role: question?.roleId,
    original_index: question?.originalIndex,
    category: question?.category,
    difficulty: question?.difficulty,
    ...extra,
  });

const HELP_DISMISS_KEY = "banmyeonppu_help_hidden_until";
const LOGIN_NUDGE_DISMISSED_KEY = "banmyeonppu_login_nudge_dismissed";
const ADMIN_KEY_STORAGE = "banmyeonppu_ai_admin_key";
const PREFLIGHT_SCRIPTS_BY_ROLE = {
  process: "CVD와 ALD의 차이는 박막의 스텝커버리지와 균일도입니다.",
  "package-test": "HBM 패키징에서는 TSV와 언더필 공정의 방열 신뢰성이 중요합니다.",
  device: "MOSFET 미세화에서는 문턱전압 변동과 단채널 효과를 제어해야 합니다.",
  personality: "협업 과정에서 문제 원인을 데이터로 분석해 해결한 경험이 있습니다.",
};
const FEEDBACK_QUEUE_KEY = "banmyeonppu_feedback_queue";
const REPORT_QUEUE_KEY = "banmyeonppu_report_queue";
const WAITLIST_QUEUE_KEY = "banmyeonppu_waitlist_queue";
const STUDY_PROGRESS_KEY = "banmyeonppu_question_progress_v1";
const MY_INTERVIEW_SETS_KEY = "banmyeonppu_my_interview_sets_v1";
const MY_INTERVIEW_DELETED_SETS_KEY = "banmyeonppu_my_interview_deleted_sets_v1";
const MY_INTERVIEW_BOOKMARK_SET_ID = "__bookmarked_questions__";
const STT_TEST_SCRIPT =
  "CVD와 ALD의 차이는 박막의 스텝커버리지 입니다. 증착 공정에서는 박막의 유니포미티가 매우 중요합니다.";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const MY_INTERVIEW_DELETED_SET_RETENTION_MS = 90 * ONE_DAY_MS;
const AI_INTERVIEW_CONFIG = {
  questionCount: 7,
  selfIntroCount: 1,
  techCount: 5,
  techDifficultyMix: ["기본", "실전", "실전", "실전", "심화"],
  personalityCount: 1,
  prepSeconds: 15,
  selfIntroAnswerSeconds: 60,
  answerSeconds: 120,
};
const PROCESS_BASIC_THEORY_CATEGORY = "반도체 기초이론";
const PROCESS_UNIT_OPTIONS = [
  { id: "wafer", label: "웨이퍼 제조", category: "웨이퍼 제조" },
  { id: "photo", label: "포토", category: "포토(Lithography)" },
  { id: "etch", label: "에치", category: "식각(Etch)" },
  { id: "deposition", label: "증착", category: "증착(Deposition)" },
  { id: "metal", label: "금속배선", category: "금속배선(Metallization)" },
  { id: "clean", label: "세정", category: "세정(Cleaning)" },
  { id: "implant", label: "이온 주입", category: "이온주입(Implant)" },
  { id: "cmp", label: "CMP", category: "CMP" },
  { id: "oxidation", label: "산화", category: "산화(Oxidation)" },
];
const PROCESS_UNIT_CATEGORY_MAP = Object.fromEntries(
  PROCESS_UNIT_OPTIONS.map((unit) => [unit.id, unit.category]),
);
const MAX_AI_AUDIO_BYTES = 25 * 1024 * 1024;
const FREE_MY_INTERVIEW_MAX_SETS = 1;
const FREE_MY_INTERVIEW_MAX_ITEMS = 10;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const QUESTION_BANK_DIFFICULTIES = ["기본", "실전", "심화"];
const QUESTION_BANK_DIFFICULTY_RANK = {
  기본: 0,
  실전: 1,
  심화: 2,
};
const MY_INTERVIEW_MARKS = [
  { id: "green", label: "초록", tone: "green" },
  { id: "yellow", label: "노랑", tone: "yellow" },
  { id: "red", label: "빨강", tone: "red" },
];
const MY_INTERVIEW_MARK_FILTERS = [
  { id: "all", label: "전체" },
  ...MY_INTERVIEW_MARKS,
  { id: "none", label: "미지정" },
];
const QUESTION_BANK_ROLES = [
  {
    id: "process",
    label: "공정기술 (양산기술)",
    shortLabel: "공정기술",
    description: "반도체 양산 현장의 수율, 공정 조건, 불량 분석, 장비 이슈 대응 질문",
    enabled: true,
  },
  {
    id: "package-test",
    label: "Package & Test",
    shortLabel: "Package & Test",
    description: "후공정, 패키징, 테스트, 신뢰성, 품질 분석 면접 질문",
    enabled: true,
  },
  {
    id: "device",
    label: "소자",
    shortLabel: "소자",
    description: "소자 구조, 전기적 특성, 차세대 디바이스, 신뢰성 중심 면접 질문",
    enabled: true,
  },
  {
    id: "personality",
    label: "인성 면접",
    shortLabel: "인성 면접",
    description: "자기소개, 지원동기, 협업, 문제해결, 가치관 중심 인성 면접 질문",
    enabled: true,
    questionType: "personality",
  },
];

const LANDING_ROLE_LABELS = {
  process: "공정기술/양산기술",
  "package-test": "Package & Test",
  personality: "인성 면접",
  device: "소자",
};

const cacheElements = () => {
  [
    "landingView",
    "landingStartButton",
    "landingMockButton",
    "landingWaitlistModal",
    "landingWaitlistTitle",
    "landingWaitlistDescription",
    "landingWaitlistForm",
    "landingWaitlistEmail",
    "landingWaitlistStatus",
    "closeLandingWaitlistButton",
    "questionBankView",
    "myInterviewView",
    "myInterviewSetBackdrop",
    "myInterviewSetDrawerButton",
    "myInterviewSetCloseButton",
    "myInterviewCreateSetButton",
    "myInterviewEmptyCreateButton",
    "myInterviewSetCount",
    "myInterviewSetList",
    "myInterviewEmpty",
    "myInterviewDetailContent",
    "myInterviewActiveSetName",
    "myInterviewSubtitleEditor",
    "myInterviewPracticeButton",
    "myInterviewStartButton",
    "myInterviewExportButton",
    "myInterviewDeleteSetButton",
    "myInterviewMarkFilter",
    "myInterviewQuestionList",
    "myInterviewSetEmpty",
    "myInterviewSetModal",
    "myInterviewSetName",
    "myInterviewSetStatus",
    "cancelMyInterviewSetButton",
    "closeMyInterviewSetButton",
    "confirmMyInterviewSetButton",
    "myInterviewAddModal",
    "closeMyInterviewAddButton",
    "myInterviewExistingTab",
    "myInterviewCustomTab",
    "myInterviewExistingPanel",
    "myInterviewCustomPanel",
    "myInterviewExistingSearch",
    "myInterviewExistingRole",
    "myInterviewExistingList",
    "myInterviewExistingSelectedCount",
    "confirmMyInterviewExistingButton",
    "myInterviewCustomForm",
    "myInterviewCustomQuestion",
    "myInterviewCustomCategory",
    "myInterviewCustomAnswer",
    "myInterviewCustomStatus",
    "myInterviewExportModal",
    "closeMyInterviewExportButton",
    "cancelMyInterviewExportButton",
    "exportMyInterviewQuestionsButton",
    "exportMyInterviewAnswersButton",
    "myPageView",
    "myPageSidebar",
    "myPageFilterBackdrop",
    "myPageFilterButton",
    "myPageFilterCloseButton",
    "myPageSignedIn",
    "myPageBookmarkCount",
    "myPageRoleFilter",
    "myPageDifficultyFilter",
    "myPageCategoryFilter",
    "myPageSearch",
    "myPageSort",
    "myPageSelectAll",
    "myPageClearSelection",
    "myPageList",
    "myPageEmpty",
    "myPageSelectedBar",
    "myPageSelectedCount",
    "myPageQuickPracticeButton",
    "myPageMockPracticeButton",
    "myPageRemoveSelectedButton",
    "myPracticeModal",
    "myPracticePrepTime",
    "myPracticeAnswerTime",
    "cancelMyPracticeButton",
    "confirmMyPracticeButton",
    "myBookmarkConfirmModal",
    "cancelMyBookmarkRemoveButton",
    "confirmMyBookmarkRemoveButton",
    "quickPracticeView",
    "homeView",
    "aboutView",
    "contactView",
    "sttTestView",
    "checkView",
    "interviewView",
    "resultView",
    "authModal",
    "startEnvironmentModal",
    "exitModal",
    "finishModal",
    "aiAdminModal",
    "reportModal",
    "feedbackModal",
    "helpModal",
    "legalModal",
    "entitlementModal",
    "entitlementEyebrow",
    "entitlementTitle",
    "closeEntitlementButton",
    "entitlementReason",
    "entitlementPlanGrid",
    "entitlementCompareTable",
    "entitlementBuyButton",
    "mockAiCreditBadge",
    "interviewTtsButton",
    "answerPacingBar",
    "pacingPhaseBadge",
    "answerPacingHint",
    "answerElapsedLabel",
    "answerPacingFill",
    "answerPacingZones",
    "interviewIntroBanner",
    "questionMeta",
    "questionSectionBadge",
    "mockRoleGrid",
    "processUnitField",
    "processUnitGrid",
    "clearProcessUnitsButton",
    "mockRigorField",
    "rigorPersonalityNote",
    "standardDetailRow",
    "aiPresetSummary",
    "voiceStagePanel",
    "voiceMicPulse",
    "interviewMicBars",
    "interviewMicStatus",
    "interviewSilentWarning",
    "aiReportHistoryCard",
    "aiReportHistoryCount",
    "aiReportHistoryList",
    "couponRedeemDetails",
    "entitlementPlanBadge",
    "entitlementExpiryText",
    "entitlementCreditsText",
    "couponRedeemForm",
    "couponCodeInput",
    "couponRedeemButton",
    "couponRedeemStatus",
    "entitlementGuestActions",
    "entitlementLoginButton",
    "helpButton",
    "authButton",
    "authButtonLabel",
    "loginNudge",
    "loginNudgeTrigger",
    "loginNudgeClose",
    "personalityQuestionsMenuButton",
    "mobilePersonalityQuestionsMenuButton",
    "accountMenu",
    "accountMenuEmail",
    "accountMenuPlan",
    "accountMenuEntitlementButton",
    "accountMenuLogoutButton",
    "mobileMenuButton",
    "mobileMenuBackdrop",
    "mobileMenuDrawer",
    "mobileMenuCloseButton",
    "mobileMenuEmail",
    "mobileMenuEntitlementButton",
    "mobileMenuHelpButton",
    "mobileMenuAuthButton",
    "mobileMenuLogoutButton",
    "closeAuthButton",
    "authSignedOutPanel",
    "authSignedInPanel",
    "authUserEmail",
    "authStatus",
    "magicLinkForm",
    "authEmail",
    "magicLinkButton",
    "googleLoginButton",
    "signOutButton",
    "closeHelpButton",
    "closeHelpFooterButton",
    "dismissHelpTodayButton",
    "developerMessageTemplate",
    "helpMessage",
    "privacyTemplate",
    "termsTemplate",
    "disclaimerTemplate",
    "legalTitle",
    "legalContent",
    "closeLegalButton",
    "sttTestScript",
    "sttTestAdminKey",
    "sttTestStartButton",
    "sttTestStopButton",
    "sttTestStatus",
    "sttTestTranscript",
    "sttTestModel",
    "sttTestAudioPlayer",
    "myInterviewNavButton",
    "questionBankSidebar",
    "questionBankFilterBackdrop",
    "questionBankSidebarCollapseButton",
    "questionBankFilterButton",
    "questionBankFilterCloseButton",
    "questionBankRole",
    "questionBankStudySummary",
    "questionBankProgressPercent",
    "questionBankKnownCount",
    "questionBankKnownMeter",
    "questionBankPracticeCount",
    "questionBankPracticeMeter",
    "questionBankTodayBadge",
    "questionBankWeakOnlyButton",
    "questionBankDifficultyList",
    "questionBankCategoryList",
    "questionBankRoleName",
    "questionBankTitle",
    "questionBankDescription",
    "questionBankSearch",
    "questionBankCount",
    "questionBankPageSize",
    "questionBankSortLabel",
    "questionBankSort",
    "questionBankLayoutToggle",
    "questionBankList",
    "questionBankPagination",
    "questionBankEmpty",
    "bookmarkDestinationModal",
    "bookmarkDestinationCloseButton",
    "bookmarkDestinationSetList",
    "bookmarkDestinationStatus",
    "quickPracticeBackButton",
    "quickPracticeCounter",
    "quickPracticeBookmarkButton",
    "quickPracticeDifficulty",
    "quickPracticeCategory",
    "quickPracticeStatusChip",
    "quickPracticeTitle",
    "quickPracticeTopKeywords",
    "quickPracticeAudioDock",
    "quickPracticePanel",
    "quickPracticeAnswerButton",
    "quickPracticeNextButton",
    "questionCount",
    "targetRole",
    "prepTime",
    "answerTime",
    "startVideoInterview",
    "startAudioInterview",
    "startAvailabilityNote",
    "checkModeBadge",
    "checkViewHeading",
    "cameraCheckCard",
    "audioCheckCard",
    "cameraCheckPreview",
    "cameraCheckPlaceholder",
    "checkCameraButton",
    "checkMicButton",
    "checkAudioMicButton",
    "checkVoiceMicPulse",
    "checkMicBars",
    "audioCheckStageTitle",
    "audioCheckStageHint",
    "enterInterviewButton",
    "micStatus",
    "micLevel",
    "speakerStatus",
    "speakerTestButton",
    "checkEntryDescription",
    "checkStatusList",
    "cameraCheckState",
    "micCheckState",
    "speakerCheckState",
    "micDeviceSelect",
    "sttPreflightCard",
    "sttPreflightButton",
    "sttPreflightButtonLabel",
    "sttPreflightScript",
    "sttPreflightResult",
    "sttLowHelpModal",
    "closeSttLowHelpButton",
    "confirmSttLowHelpButton",
    "earlyMemberModal",
    "closeEarlyMemberButton",
    "closeEarlyMemberFooterButton",
    "earlyMemberTryAiButton",
    "adminModeBar",
    "exitAdminModeButton",
    "questionProgress",
    "rigorLabel",
    "questionText",
    "reportQuestionButton",
    "reportQuestionPreview",
    "reportText",
    "cancelReportButton",
    "sendReportButton",
    "feedbackStars",
    "feedbackComment",
    "feedbackEmail",
    "feedbackConsent",
    "feedbackStatus",
    "skipFeedbackButton",
    "submitFeedbackButton",
    "phaseLabel",
    "timerMode",
    "timerText",
    "cameraPreview",
    "cameraPlaceholder",
    "recordingBadge",
    "skipPrepButton",
    "nextQuestionButton",
    "finishInterviewButton",
    "resultTitle",
    "resultLead",
    "resultHomeButton",
    "restartInterviewButton",
    "resultList",
    "summaryQuestions",
    "summaryRecordings",
    "summaryRigor",
    "cancelStartEnvironmentButton",
    "confirmStartEnvironmentButton",
    "startEnvironmentTitle",
    "startEnvironmentDescription",
    "startEnvironmentConsentLabel",
    "startEnvironmentConsent",
    "aiAdminKeyInput",
    "aiAdminStatus",
    "cancelAiAdminButton",
    "confirmAiAdminButton",
    "cancelExitButton",
    "confirmExitButton",
    "cancelFinishButton",
    "confirmFinishButton",
  ].forEach((id) => {
    elements[id] = $(`#${id}`);
  });
  elements.webcamPanel = $(".webcam-panel");
  elements.cameraCheckFrame = $(".camera-check-frame");
};

const renderIcons = () => {
  if (window.lucide) {
    window.lucide.createIcons();
  }
};

const hideAccountMenu = () => {
  if (!elements.accountMenu) return;
  elements.accountMenu.classList.remove("open");
  elements.accountMenu.setAttribute("aria-hidden", "true");
  elements.authButton?.setAttribute("aria-expanded", "false");
};

const closeMobileMenu = () => {
  document.body.classList.remove("mobile-menu-open");
  elements.mobileMenuDrawer?.classList.remove("open");
  elements.mobileMenuDrawer?.setAttribute("aria-hidden", "true");
  elements.mobileMenuBackdrop?.classList.remove("open");
  elements.mobileMenuBackdrop?.setAttribute("aria-hidden", "true");
  elements.mobileMenuButton?.setAttribute("aria-expanded", "false");
};

const openMobileMenu = () => {
  hideAccountMenu();
  document.body.classList.add("mobile-menu-open");
  elements.mobileMenuDrawer?.classList.add("open");
  elements.mobileMenuDrawer?.setAttribute("aria-hidden", "false");
  elements.mobileMenuBackdrop?.classList.add("open");
  elements.mobileMenuBackdrop?.setAttribute("aria-hidden", "false");
  elements.mobileMenuButton?.setAttribute("aria-expanded", "true");
};

const showAccountMenu = () => {
  if (!elements.accountMenu || !state.auth.user) return;
  elements.accountMenu.classList.add("open");
  elements.accountMenu.setAttribute("aria-hidden", "false");
  elements.authButton?.setAttribute("aria-expanded", "true");
  renderIcons();
};

const toggleAccountMenu = () => {
  if (!elements.accountMenu) return;
  if (elements.accountMenu.classList.contains("open")) {
    hideAccountMenu();
  } else {
    showAccountMenu();
  }
};

const formatTime = (seconds) => {
  const safeSeconds = Math.max(0, seconds);
  const mins = String(Math.floor(safeSeconds / 60)).padStart(2, "0");
  const secs = String(safeSeconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
};

const getSelectedRigor = () => $(".rigor-card.active")?.dataset.rigor || "기본";
const getSelectedInterviewMode = () => $(".interview-mode-card.active")?.dataset.interviewMode || "standard";

const isAiAdminUnlocked = () => Boolean(String(state.aiAdminKey || "").trim());

const adminHeaders = () => (isAiAdminUnlocked() ? { "X-Admin-Key": String(state.aiAdminKey).trim() } : {});

const authAndAdminHeaders = () => {
  const headers = { ...adminHeaders() };
  const token = state.auth.session?.access_token;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
};

const shouldOpenAdminModal = () => {
  const params = new URLSearchParams(window.location.search);
  return window.location.hash === "#admin" || params.has("admin");
};

const readStoredAdminKey = () => {
  try {
    return String(sessionStorage.getItem(ADMIN_KEY_STORAGE) || "").trim();
  } catch (error) {
    return "";
  }
};

const writeStoredAdminKey = (key) => {
  try {
    if (key) {
      sessionStorage.setItem(ADMIN_KEY_STORAGE, key);
    } else {
      sessionStorage.removeItem(ADMIN_KEY_STORAGE);
    }
  } catch (error) {
    // Ignore storage restrictions.
  }
};

const shouldOpenSttTest = () => {
  const params = new URLSearchParams(window.location.search);
  return window.location.hash === "#stt-test" || params.has("stt-test");
};

const readPracticeQuestionId = () => {
  const params = new URLSearchParams(window.location.search);
  return params.get("practiceQuestion") || params.get("id") || "";
};

const readPracticeRoleId = () => {
  const params = new URLSearchParams(window.location.search);
  return params.get("role") || params.get("job") || "process";
};

const readQuestionBankRoleId = () => {
  const params = new URLSearchParams(window.location.search);
  if (params.get("type") === "personality") return "personality";
  return params.get("role") || params.get("job") || "process";
};

const canUseAppRoutes = () => window.location.protocol === "http:" || window.location.protocol === "https:";

const normalizeAppPath = (pathname = window.location.pathname) => {
  const normalized = pathname.replace(/\/+$/, "");
  return normalized || "/";
};

const isLegacyMyQuestionsRoute = () => ["/my-page", "/my-questions"].includes(normalizeAppPath());

const activateMyInterviewBookmarkSet = () => {
  state.myInterview.activeSetId = MY_INTERVIEW_BOOKMARK_SET_ID;
  state.myInterview.markFilter = "all";
  state.myInterview.mockFilter = "all";
  state.myInterview.expandedAnswerKey = "";
  state.myInterview.titleEditing = false;
  state.myInterview.subtitleEditing = false;
  state.myInterview.answerEditingKey = "";
  state.myInterview.draggingKey = "";
  state.myInterview.draggingSetId = "";
};

const viewFromRoute = () => {
  switch (normalizeAppPath()) {
    case "/questions":
      return "question-bank";
    case "/mock-interview":
      return "home";
    case "/contact":
      return "contact";
    case "/my-page":
    case "/my-questions":
      activateMyInterviewBookmarkSet();
      return "my-interview";
    case "/my-interview":
      return "my-interview";
    case "/practice":
      return "quick-practice";
    default:
      return "landing";
  }
};

const routeForView = (view) => {
  if (view === "landing") return "/";
  if (view === "question-bank") {
    const params = new URLSearchParams();
    if (state.questionBank.role === "personality") {
      params.set("type", "personality");
    } else if (state.questionBank.role && state.questionBank.role !== "process") {
      params.set("role", state.questionBank.role);
    }
    const query = params.toString();
    return query ? `/questions?${query}` : "/questions";
  }
  if (view === "home") return "/mock-interview";
  if (view === "contact") return "/contact";
  if (view === "my-page") return "/my-interview";
  if (view === "my-interview") return "/my-interview";
  if (view === "quick-practice") {
    const question = quickPracticeQuestion();
    if (!question) return "/questions";
    const params = new URLSearchParams({
      role: questionRoleId(question),
      id: String(question.id),
    });
    return `/practice?${params.toString()}`;
  }
  return null;
};

const SITE_ORIGIN = "https://xn--e42b13ak0f.kr";
const DEFAULT_SEO_META = {
  title: "반도체 면접 뿌수기",
  description: "반도체 공정기술·양산기술, Package & Test, 소자, 인성 면접을 실전처럼 준비하세요. 400개 이상의 직무 질문, 40초·2분 모범 답안, MY 면접 세트, 모의면접 복기까지 한 번에 제공합니다.",
  path: "/",
};
const ROLE_SEO_META = {
  process: {
    title: "공정기술·양산기술 질문 모음 | 반면뿌",
    description: "반도체 공정기술·양산기술 직무 면접 예상 질문과 40초·2분 모범 답안을 카테고리·난이도별로 확인하고 연습하세요.",
    path: "/questions",
  },
  "package-test": {
    title: "Package & Test 면접 질문 모음 | 반면뿌",
    description: "반도체 패키징, 후공정, 테스트, 신뢰성, 불량 분석 직무 면접 질문과 모범 답안을 확인하고 연습하세요.",
    path: "/questions?role=package-test",
  },
  device: {
    title: "반도체 소자 면접 질문 모음 | 반면뿌",
    description: "MOSFET, CMOS 스케일링, 메모리 소자, 신뢰성 등 반도체 소자 직무 면접 질문과 모범 답안을 연습하세요.",
    path: "/questions?role=device",
  },
  personality: {
    title: "반도체 인성 면접 질문 모음 | 반면뿌",
    description: "자기소개, 지원동기, 팀워크, 실패경험 등 반도체 인성 면접 예상 질문과 권장·지양 답변 가이드를 확인하세요.",
    path: "/questions?type=personality",
  },
};

const setMetaContent = (selector, value) => {
  const node = document.querySelector(selector);
  if (node && value) {
    node.setAttribute("content", value);
  }
};

const syncPageSeoMeta = (view) => {
  let meta = DEFAULT_SEO_META;
  if (view === "question-bank") {
    meta = ROLE_SEO_META[state.questionBank.role] || {
      title: `${questionBankRole().shortLabel} 면접 질문 모음 | 반면뿌`,
      description: questionBankRole().description || DEFAULT_SEO_META.description,
      path: routeForView("question-bank") || "/questions",
    };
  } else if (view === "home") {
    meta = {
      title: "반도체 모의 면접 연습 | 반면뿌",
      description: "공정기술·양산기술, Package & Test, 소자 직무 실전 모의면접. 타이머와 녹화 복기로 말하기 감각을 완성하세요.",
      path: "/mock-interview",
    };
  } else if (view === "my-interview") {
    meta = {
      title: "MY 면접 세트 관리 | 반면뿌",
      description: "나만의 반도체 면접 질문 세트를 만들고 답안 메모, 꼬리질문, PDF 내보내기로 체계적으로 대비하세요.",
      path: "/my-interview",
    };
  } else if (view === "contact") {
    meta = {
      title: "문의하기 | 반면뿌",
      description: "반도체 면접 뿌수기 문제 오류 제보, 기능 제안, 직무 추가 요청 및 협업 문의 안내입니다.",
      path: "/contact",
    };
  } else if (view === "quick-practice") {
    const question = quickPracticeQuestion();
    if (question?.text) {
      const shortText = question.text.length > 52 ? `${question.text.slice(0, 52)}...` : question.text;
      meta = {
        title: `${shortText} | 반면뿌`,
        description: `${question.category} 면접 질문 빠른 연습. 40초·2분 모범 답안과 키워드를 보며 직접 말해보세요.`,
        path: `/practice?role=${questionRoleId(question)}&id=${question.id}`,
      };
    }
  }

  const canonicalUrl = `${SITE_ORIGIN}${meta.path}`;
  document.title = meta.title;
  setMetaContent('meta[name="description"]', meta.description);
  setMetaContent('meta[property="og:title"]', meta.title);
  setMetaContent('meta[property="og:description"]', meta.description);
  setMetaContent('meta[property="og:url"]', canonicalUrl);
  setMetaContent('meta[name="twitter:title"]', meta.title);
  setMetaContent('meta[name="twitter:description"]', meta.description);
  const canonicalLink = document.querySelector('link[rel="canonical"]');
  if (canonicalLink) {
    canonicalLink.setAttribute("href", canonicalUrl);
  }
};

const updateAppRoute = (view, { replace = false } = {}) => {
  if (!canUseAppRoutes()) return;
  const route = routeForView(view);
  if (!route) return;
  const current = `${window.location.pathname}${window.location.search}`;
  if (current === route) return;
  const method = replace ? "replaceState" : "pushState";
  window.history[method]({ view }, "", route);
};

const resetQuestionBankFiltersForRole = (roleId) => {
  state.questionBank.role = questionBankRoleById(roleId).id;
  state.questionBank.categories = [];
  state.questionBank.difficulties = [];
  state.questionBank.search = "";
  state.questionBank.expandedId = null;
  state.questionBank.page = 1;
  if (elements.questionBankSearch) {
    elements.questionBankSearch.value = "";
  }
};

const setInterviewMode = (mode) => {
  $$(".interview-mode-card").forEach((item) => {
    item.classList.toggle("active", item.dataset.interviewMode === mode);
  });
  syncInterviewModeUi();
};

const syncMockAiCreditUi = () => {
  const badge = elements.mockAiCreditBadge;
  const adminUnlocked = isAiAdminUnlocked();
  const signedIn = Boolean(state.auth.user);
  const credits = Math.max(0, Number(state.entitlement.aiCredits) || 0);

  if (badge) {
    if (adminUnlocked) {
      badge.textContent = "관리자 모드 · 무제한 테스트";
      badge.dataset.tone = "ready";
    } else if (!signedIn) {
      badge.textContent = "로그인 시 무료 1회 체험";
      badge.dataset.tone = "info";
    } else if (credits > 0) {
      badge.textContent = `남은 AI 응시권 ${credits}회 · 1회 7문항 풀세트`;
      badge.dataset.tone = "ready";
    } else {
      badge.textContent = "AI 응시권 0회 · 충전 필요";
      badge.dataset.tone = "empty";
    }
  }

  if (
    getSelectedInterviewMode() === "ai" &&
    elements.homeView?.classList.contains("active") &&
    !adminUnlocked &&
    (!signedIn || (state.entitlement.loaded && credits <= 0))
  ) {
    $$(".interview-mode-card").forEach((item) => {
      item.classList.toggle("active", item.dataset.interviewMode === "standard");
    });
    syncInterviewModeUi();
  }
};

const syncMockRoleCards = () => {
  const isAiMode = getSelectedInterviewMode() === "ai";
  let currentRole = selectedTargetRole();
  if (isAiMode && currentRole === "personality") {
    currentRole = "process";
    if (elements.targetRole) elements.targetRole.value = "process";
    state.config.role = "process";
  }

  $$(".mock-role-card").forEach((card) => {
    const roleId = card.dataset.mockRole || "process";
    const isPersonality = roleId === "personality";
    const disabled = isAiMode && isPersonality;
    const active = !disabled && roleId === currentRole;
    card.disabled = disabled;
    card.classList.toggle("active", active);
    card.setAttribute("aria-checked", String(active));

    const caption = card.querySelector("[data-mock-role-caption]");
    if (caption) {
      if (disabled) {
        caption.hidden = false;
        caption.textContent = "AI 세트에 기본 포함";
        caption.classList.remove("available");
      } else {
        caption.hidden = true;
        caption.textContent = "";
        caption.classList.remove("available");
      }
    }
  });

  if (elements.processUnitField) {
    elements.processUnitField.hidden = currentRole !== "process";
  }
  if (elements.rigorPersonalityNote) {
    elements.rigorPersonalityNote.hidden = currentRole !== "personality";
  }
  if (elements.mockRigorField) {
    const rigorGrid = elements.mockRigorField.querySelector(".rigor-grid");
    if (rigorGrid) {
      rigorGrid.querySelectorAll("button").forEach((btn) => {
        btn.disabled = currentRole === "personality";
      });
    }
    elements.mockRigorField.classList.toggle("is-disabled-role", currentRole === "personality");
  }
};

const syncProcessUnitChips = () => {
  const selected = new Set(state.config.selectedProcessUnits || []);
  $$(".process-unit-chip").forEach((chip) => {
    const unitId = chip.dataset.processUnit || "";
    const active = selected.has(unitId);
    chip.classList.toggle("active", active);
    chip.setAttribute("aria-pressed", String(active));
  });
  if (elements.clearProcessUnitsButton) {
    elements.clearProcessUnitsButton.hidden = selected.size === 0;
  }
};

const setTargetRole = (roleId) => {
  const safeRole = QUESTION_BANK_ROLES.some((role) => role.id === roleId && role.enabled) ? roleId : "process";
  if (safeRole === "personality" && getSelectedInterviewMode() === "ai") {
    return;
  }
  if (elements.targetRole) {
    elements.targetRole.value = safeRole;
  }
  state.config.role = safeRole;
  syncInterviewModeUi();
};

const syncInterviewModeUi = () => {
  const isAiMode = getSelectedInterviewMode() === "ai";
  syncMockRoleCards();
  syncProcessUnitChips();

  if (elements.standardDetailRow) {
    elements.standardDetailRow.hidden = isAiMode;
  }
  if (elements.mockRigorField) {
    elements.mockRigorField.hidden = isAiMode;
  }
  if (elements.aiPresetSummary) {
    elements.aiPresetSummary.hidden = !isAiMode;
  }

  $$(".configurable-field").forEach((field) => {
    field.classList.toggle("locked", isAiMode);
    field.querySelectorAll("input, select").forEach((control) => {
      control.disabled = isAiMode;
    });
  });

  syncStartAvailability();
};

const shuffleQuestions = (items) => {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }
  return shuffled;
};

const selectedTargetRole = () => elements.targetRole?.value || state.config.role || "process";

const difficultyOrderForRigor = (rigor) => {
  if (rigor === "기본") return ["기본", "실전", "심화"];
  if (rigor === "심화") return ["심화", "실전", "기본"];
  return ["실전", "기본", "심화"];
};

const eligiblePoolForRole = (roleId = selectedTargetRole()) =>
  questionBankQuestionsForRole(roleId).filter(
    (question) =>
      question.difficulty !== "지엽" &&
      !question.questionMasked &&
      (isPremiumUser() || isQuestionFree(question)),
  );

const orderByDifficultyPreference = (pool, rigor) => {
  const order = difficultyOrderForRigor(rigor);
  const grouped = order.map((tier) => shuffleQuestions(pool.filter((q) => q.difficulty === tier)));
  const extras = shuffleQuestions(pool.filter((q) => !order.includes(q.difficulty)));
  return [...grouped.flat(), ...extras];
};

const questionsForDifficulty = (difficulty, roleId = selectedTargetRole()) => {
  const eligible = eligiblePoolForRole(roleId);
  if (roleId === "personality") return eligible;
  return eligible.filter((question) => question.difficulty === difficulty);
};

const mainQuestionTarget = (count, mainAvailable, otherAvailable) => {
  let target = Math.round(count * 0.65);

  if (count >= 3) {
    const minMain = Math.ceil(count * 0.6);
    const maxMain = Math.max(minMain, Math.floor(count * 0.7));
    target = Math.min(maxMain, Math.max(minMain, target));
  }

  target = Math.min(target, mainAvailable);

  if (otherAvailable < count - target) {
    target = Math.min(mainAvailable, count - otherAvailable);
  }

  return Math.max(0, target);
};

const buildTechnicalOrRoleQuestionSet = (
  count,
  roleId = state.config.role || selectedTargetRole(),
  rigor = state.config.rigor,
  selectedUnits = state.config.selectedProcessUnits || [],
) => {
  const pool = eligiblePoolForRole(roleId);
  const targetCount = Math.min(count, pool.length);
  if (targetCount <= 0) return [];

  if (roleId === "personality") {
    return shuffleQuestions(pool).slice(0, targetCount).map((question) => ({ ...question }));
  }

  const activeCategories = (selectedUnits || [])
    .map((unitId) => PROCESS_UNIT_CATEGORY_MAP[unitId])
    .filter(Boolean);

  if (roleId === "process" && activeCategories.length > 0) {
    const selected = [];
    const usedIds = new Set();
    const pickFrom = (candidate) => {
      if (!candidate || usedIds.has(String(candidate.id))) return false;
      usedIds.add(String(candidate.id));
      selected.push({ ...candidate });
      return true;
    };

    const basicPool = orderByDifficultyPreference(
      pool.filter((q) => q.category === PROCESS_BASIC_THEORY_CATEGORY),
      rigor,
    );
    const basicTarget =
      targetCount >= 5
        ? (Math.random() < 0.5 ? 1 : 2)
        : targetCount >= 3
          ? 1
          : targetCount === 2
            ? (Math.random() < 0.5 ? 1 : 0)
            : 0;
    let basicPicked = 0;
    for (const q of basicPool) {
      if (basicPicked >= Math.min(basicTarget, basicPool.length)) break;
      if (pickFrom(q)) basicPicked += 1;
    }

    const categoryQueues = shuffleQuestions(activeCategories).map((cat) =>
      orderByDifficultyPreference(pool.filter((q) => q.category === cat), rigor),
    );
    let progressed = true;
    while (selected.length < targetCount && progressed) {
      progressed = false;
      for (const queue of categoryQueues) {
        if (selected.length >= targetCount) break;
        while (queue.length > 0) {
          const next = queue.shift();
          if (pickFrom(next)) {
            progressed = true;
            break;
          }
        }
      }
    }

    // Top up from unused basic theory, then rest of pool if selected units are exhausted.
    if (selected.length < targetCount) {
      for (const q of basicPool) {
        if (selected.length >= targetCount) break;
        pickFrom(q);
      }
    }
    if (selected.length < targetCount) {
      for (const q of orderByDifficultyPreference(pool, rigor)) {
        if (selected.length >= targetCount) break;
        pickFrom(q);
      }
    }

    return shuffleQuestions(selected).slice(0, targetCount);
  }

  let difficultyPool = pool.filter((q) => q.difficulty === rigor);
  if (difficultyPool.length < targetCount) {
    const used = new Set(difficultyPool.map((q) => String(q.id)));
    const fallback = orderByDifficultyPreference(
      pool.filter((q) => !used.has(String(q.id))),
      rigor,
    );
    difficultyPool = [...difficultyPool, ...fallback.slice(0, targetCount - difficultyPool.length)];
  }

  const mainPool = shuffleQuestions(difficultyPool.filter((question) => question.group === "main"));
  const otherPool = shuffleQuestions(difficultyPool.filter((question) => question.group !== "main"));
  const mainCount = mainQuestionTarget(targetCount, mainPool.length, otherPool.length);
  const selected = [
    ...mainPool.slice(0, mainCount),
    ...otherPool.slice(0, targetCount - mainCount),
  ];

  if (selected.length < targetCount) {
    const selectedIds = new Set(selected.map((question) => String(question.id)));
    const fillPool = shuffleQuestions(difficultyPool.filter((question) => !selectedIds.has(String(question.id))));
    selected.push(...fillPool.slice(0, targetCount - selected.length));
  }

  return shuffleQuestions(selected).slice(0, targetCount).map((question) => ({ ...question }));
};

const buildAiTechnicalQuestionSet = (
  roleId = "process",
  selectedUnits = state.config.selectedProcessUnits || [],
) => {
  const pool = eligiblePoolForRole(roleId);
  const targetTiers = [...AI_INTERVIEW_CONFIG.techDifficultyMix];
  const targetCount = Math.min(targetTiers.length, pool.length);
  if (targetCount <= 0) return [];

  const selected = [];
  const usedIds = new Set();
  const pickQuestion = (candidate) => {
    if (!candidate || usedIds.has(String(candidate.id))) return false;
    usedIds.add(String(candidate.id));
    selected.push({ ...candidate });
    return true;
  };
  const consumeTier = (tiers, desiredTier) => {
    const idx = tiers.indexOf(desiredTier);
    if (idx !== -1) tiers.splice(idx, 1);
  };

  const activeCategories = (selectedUnits || [])
    .map((unitId) => PROCESS_UNIT_CATEGORY_MAP[unitId])
    .filter(Boolean);

  if (roleId === "process" && activeCategories.length > 0) {
    const remainingTiers = [...targetTiers];
    const basicPool = pool.filter((q) => q.category === PROCESS_BASIC_THEORY_CATEGORY);
    const basicTarget = Math.min(Math.random() < 0.5 ? 1 : 2, basicPool.length, targetCount);
    const basicPreferredTiers = ["기본", "실전"];

    for (let i = 0; i < basicTarget; i += 1) {
      const desiredTier = basicPreferredTiers[i] || "기본";
      const orderedBasic = orderByDifficultyPreference(
        basicPool.filter((q) => !usedIds.has(String(q.id))),
        desiredTier,
      );
      const picked = orderedBasic[0];
      if (picked && pickQuestion(picked)) {
        const consumed = remainingTiers.includes(picked.difficulty) ? picked.difficulty : desiredTier;
        consumeTier(remainingTiers, consumed);
      }
    }

    const shuffledCategories = shuffleQuestions(activeCategories);
    let rotation = 0;
    const unusedInCategory = (cat) =>
      pool.filter((q) => q.category === cat && !usedIds.has(String(q.id)));

    for (const tier of remainingTiers) {
      if (selected.length >= targetCount) break;
      let picked = null;

      // Pass 1: exact difficulty match inside selected unit processes (round-robin rotation).
      for (let offset = 0; offset < shuffledCategories.length; offset += 1) {
        const cat = shuffledCategories[(rotation + offset) % shuffledCategories.length];
        const exactMatches = shuffleQuestions(unusedInCategory(cat).filter((q) => q.difficulty === tier));
        if (exactMatches.length > 0) {
          picked = exactMatches[0];
          rotation = (rotation + offset + 1) % shuffledCategories.length;
          break;
        }
      }

      // Pass 2: fallback to adjacent difficulty inside selected unit processes.
      if (!picked) {
        const order = difficultyOrderForRigor(tier);
        outer: for (const fallbackTier of order) {
          for (let offset = 0; offset < shuffledCategories.length; offset += 1) {
            const cat = shuffledCategories[(rotation + offset) % shuffledCategories.length];
            const matches = shuffleQuestions(unusedInCategory(cat).filter((q) => q.difficulty === fallbackTier));
            if (matches.length > 0) {
              picked = matches[0];
              rotation = (rotation + offset + 1) % shuffledCategories.length;
              break outer;
            }
          }
        }
      }

      // Pass 3: top up from unused basic theory, then rest of pool.
      if (!picked) {
        const orderedBasic = orderByDifficultyPreference(
          basicPool.filter((q) => !usedIds.has(String(q.id))),
          tier,
        );
        picked = orderedBasic[0] || orderByDifficultyPreference(pool.filter((q) => !usedIds.has(String(q.id))), tier)[0];
      }

      if (picked) pickQuestion(picked);
    }
  } else {
    const pickFromTier = (desiredTier) => {
      const unused = pool.filter((q) => !usedIds.has(String(q.id)));
      const exact = unused.filter((q) => q.difficulty === desiredTier);
      const candidates = exact.length > 0 ? exact : orderByDifficultyPreference(unused, desiredTier);
      if (!candidates.length) return null;

      if (roleId === "process" && exact.length > 0) {
        const mainPicked = selected.filter((q) => q.group === "main").length;
        const mainExact = shuffleQuestions(exact.filter((q) => q.group === "main"));
        const otherExact = shuffleQuestions(exact.filter((q) => q.group !== "main"));
        if (mainPicked < 3 && mainExact.length > 0) return mainExact[0];
        if (mainPicked >= 3 && otherExact.length > 0) return otherExact[0];
        return shuffleQuestions(exact)[0];
      }

      return exact.length > 0 ? shuffleQuestions(exact)[0] : candidates[0];
    };

    for (const tier of targetTiers) {
      if (selected.length >= targetCount) break;
      const picked = pickFromTier(tier);
      if (picked) pickQuestion(picked);
    }
  }

  // Present technical questions in escalating difficulty order (기본 -> 실전 -> 심화), shuffled within each tier.
  const ordered = [];
  for (const tier of ["기본", "실전", "심화"]) {
    ordered.push(...shuffleQuestions(selected.filter((q) => q.difficulty === tier)));
  }
  const leftovers = shuffleQuestions(selected.filter((q) => !["기본", "실전", "심화"].includes(q.difficulty)));
  return [...ordered, ...leftovers].slice(0, targetCount);
};

const AI_SELF_INTRO_ALLOWED_IDS = new Set(["Q001", "Q002", "Q003"]);
const isAllowedAiSelfIntroQuestion = (question) => {
  const id = String(question?.id || "").trim();
  if (AI_SELF_INTRO_ALLOWED_IDS.has(id)) return true;
  const text = String(question?.text || "").trim();
  return (
    text.startsWith("지원동기와 직무 적합성을 포함해") ||
    text.startsWith("1분 자기소개를 해주세요") ||
    text.startsWith("자기소개서에 담지 못한")
  );
};

const buildAiInterviewQuestionSet = (
  roleId = state.config.role || selectedTargetRole(),
  _rigor = state.config.rigor,
  selectedUnits = state.config.selectedProcessUnits || [],
) => {
  const safeTechRole = roleId === "personality" ? "process" : roleId;
  const personalityPool = eligiblePoolForRole("personality");
  const filteredSelfIntroPool = personalityPool.filter(
    (q) => q.category === "자기소개" && isAllowedAiSelfIntroQuestion(q),
  );
  const selfIntroPool = shuffleQuestions(
    filteredSelfIntroPool.length > 0
      ? filteredSelfIntroPool
      : personalityPool.filter((q) => q.category === "자기소개"),
  );
  const closingPersonalityPool = shuffleQuestions(personalityPool.filter((q) => q.category !== "자기소개"));

  const selfIntroQuestions = selfIntroPool.slice(0, AI_INTERVIEW_CONFIG.selfIntroCount).map((q) => ({
    ...q,
    sectionLabel: "1분 자기소개",
    prepSecondsOverride: AI_INTERVIEW_CONFIG.prepSeconds,
    answerSecondsOverride: AI_INTERVIEW_CONFIG.selfIntroAnswerSeconds,
  }));

  const techQuestions = buildAiTechnicalQuestionSet(safeTechRole, selectedUnits).map((q) => ({
    ...q,
    sectionLabel: "직무 면접",
    prepSecondsOverride: AI_INTERVIEW_CONFIG.prepSeconds,
    answerSecondsOverride: AI_INTERVIEW_CONFIG.answerSeconds,
  }));

  const closingQuestions = closingPersonalityPool.slice(0, AI_INTERVIEW_CONFIG.personalityCount).map((q) => ({
    ...q,
    sectionLabel: "인성 면접",
    prepSecondsOverride: AI_INTERVIEW_CONFIG.prepSeconds,
    answerSecondsOverride: AI_INTERVIEW_CONFIG.answerSeconds,
  }));

  return [...selfIntroQuestions, ...techQuestions, ...closingQuestions];
};

const buildQuestionSet = (count, roleId = state.config.role || selectedTargetRole()) => {
  if (state.interviewMode === "ai") {
    return buildAiInterviewQuestionSet(roleId, state.config.rigor, state.config.selectedProcessUnits);
  }
  return buildTechnicalOrRoleQuestionSet(count, roleId, state.config.rigor, state.config.selectedProcessUnits);
};

const activeQuestions = () => state.sessionQuestions;
const currentQuestion = () => activeQuestions()[state.currentIndex] || activeQuestions()[0];

const setView = (view, options = {}) => {
  const { updateRoute = true, replaceRoute = false } = options;
  let nextView = view;
  if (nextView === "my-page") {
    activateMyInterviewBookmarkSet();
    nextView = "my-interview";
  }
  if (nextView !== "quick-practice") {
    cleanupQuickPracticeRecording();
  }
  if (nextView !== "question-bank") {
    state.questionBank.filterDrawerOpen = false;
  }
  if (nextView !== "my-page") {
    state.myPage.filterDrawerOpen = false;
  }
  if (nextView !== "my-interview") {
    state.myInterview.setDrawerOpen = false;
  }
  elements.landingView.classList.toggle("active", nextView === "landing");
  elements.questionBankView.classList.toggle("active", nextView === "question-bank");
  elements.myInterviewView.classList.toggle("active", nextView === "my-interview");
  elements.myPageView?.classList.toggle("active", nextView === "my-page");
  elements.quickPracticeView.classList.toggle("active", nextView === "quick-practice");
  elements.homeView.classList.toggle("active", nextView === "home");
  elements.aboutView.classList.toggle("active", nextView === "about");
  elements.contactView.classList.toggle("active", nextView === "contact");
  elements.sttTestView.classList.toggle("active", nextView === "stt-test");
  elements.checkView.classList.toggle("active", nextView === "check");
  elements.interviewView.classList.toggle("active", nextView === "interview");
  elements.resultView.classList.toggle("active", nextView === "result");
  if (nextView === "check" || nextView === "interview") {
    hideLoginNudge();
  }
  if (nextView === "check") {
    refreshMicDevices().catch(() => {});
  } else if (state.sttPreflight.recording) {
    stopSttPreflightRecording({ cancel: true });
  }
  document.body.classList.toggle("quick-practice-active", nextView === "quick-practice");
  document.body.classList.toggle("landing-active", nextView === "landing");
  document.body.classList.toggle("question-bank-active", nextView === "question-bank");
  document.body.classList.toggle("my-questions-active", nextView === "my-page");
  document.body.classList.toggle("my-interview-active", nextView === "my-interview");
  document.body.classList.toggle("question-bank-sidebar-collapsed", nextView === "question-bank" && state.questionBank.sidebarCollapsed);
  document.body.classList.toggle(
    "question-filter-open",
    (nextView === "question-bank" && state.questionBank.filterDrawerOpen) ||
      (nextView === "my-page" && state.myPage.filterDrawerOpen) ||
      (nextView === "my-interview" && state.myInterview.setDrawerOpen),
  );
  let activeNavView = ["about", "contact", "question-bank", "quick-practice", "home", "landing", "my-page", "my-interview"].includes(nextView)
    ? nextView
    : "home";
  if (nextView === "quick-practice") {
    activeNavView = "question-bank";
  }
  if (nextView === "my-page") {
    activeNavView = "";
  }
  const isQuestionBankNavActive = activeNavView === "question-bank";
  $$(".main-nav [data-view]").forEach((button) => {
    const isRoleSubmenuItem =
      button.dataset.view === "question-bank" &&
      button.dataset.questionBankRole &&
      !button.classList.contains("main-nav-trigger");
    const isActive = isRoleSubmenuItem
      ? isQuestionBankNavActive && button.dataset.questionBankRole === state.questionBank.role
      : button.dataset.view === activeNavView;
    button.classList.toggle("active", isActive);
  });
  elements.personalityQuestionsMenuButton?.classList.toggle(
    "active",
    isQuestionBankNavActive && state.questionBank.role === "personality",
  );
  $$(".mobile-menu-list [data-view]").forEach((button) => {
    const isRoleMenuItem = button.dataset.view === "question-bank" && button.dataset.questionBankRole;
    const isActive = isRoleMenuItem
      ? isQuestionBankNavActive && button.dataset.questionBankRole === state.questionBank.role
      : button.dataset.view === activeNavView;
    button.classList.toggle("active", isActive);
  });
  elements.mobilePersonalityQuestionsMenuButton?.classList.toggle(
    "active",
    isQuestionBankNavActive && state.questionBank.role === "personality",
  );
  elements.myInterviewNavButton?.classList.toggle("active", nextView === "my-interview");
  elements.myInterviewNavButton?.setAttribute("aria-pressed", String(nextView === "my-interview"));
  if (nextView === "question-bank") {
    renderQuestionBank();
  }
  if (nextView === "quick-practice") {
    renderQuickPractice();
  }
  if (nextView === "my-page") {
    renderMyPage();
  }
  if (nextView === "my-interview") {
    renderMyInterview();
  }
  if (nextView === "check") {
    syncCheckViewMode();
    syncDeviceToggleButtons();
  }
  if (nextView !== "check" && nextView !== "interview") {
    stopInterviewMediaStreams();
  }
  if (updateRoute) {
    updateAppRoute(nextView, { replace: replaceRoute });
  }
  syncPageSeoMeta(nextView);
  window.scrollTo(0, 0);
};

const stopTimer = () => {
  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
  if (state.gaugeTimerId) {
    clearInterval(state.gaugeTimerId);
    state.gaugeTimerId = null;
  }
  if (state.introFadeTimeoutId) {
    clearTimeout(state.introFadeTimeoutId);
    state.introFadeTimeoutId = null;
  }
  if (state.revealRafId) {
    cancelAnimationFrame(state.revealRafId);
    state.revealRafId = null;
  }
};

const stopMicMeter = () => {
  if (state.micAnimationId) {
    cancelAnimationFrame(state.micAnimationId);
    state.micAnimationId = null;
  }
  if (state.micAudioContext) {
    state.micAudioContext.close().catch(() => {});
    state.micAudioContext = null;
  }
};

const DAILY_STUDY_STORAGE_KEY = "banmyeonppu_daily_study_v1";

const getTodayDateKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

const readTodayViewedKeys = () => {
  try {
    const raw = window.localStorage.getItem(DAILY_STUDY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (parsed?.date !== getTodayDateKey() || !Array.isArray(parsed.keys)) return [];
    return parsed.keys.slice(0, 500);
  } catch (error) {
    return [];
  }
};

const markTodayQuestionViewed = (question) => {
  if (!question) return;
  const key = progressKey(question);
  if (!key) return;
  if (!state.todayViewedKeys.includes(key)) {
    state.todayViewedKeys.push(key);
    try {
      window.localStorage.setItem(
        DAILY_STUDY_STORAGE_KEY,
        JSON.stringify({ date: getTodayDateKey(), keys: state.todayViewedKeys.slice(-500) }),
      );
    } catch (error) {
      // ignore quota errors
    }
    renderQuestionBankStudySummary();
  }
};

const stopQuestionTts = () => {
  try {
    window.speechSynthesis?.cancel();
  } catch (error) {
    // ignore
  }
  elements.interviewTtsButton?.classList.remove("speaking");
};

const speakCurrentQuestion = () => {
  if (!window.speechSynthesis) return;
  const question = currentQuestion();
  if (!question?.text) return;
  if (elements.interviewTtsButton?.classList.contains("speaking")) {
    stopQuestionTts();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(question.text);
    utterance.lang = "ko-KR";
    utterance.rate = 1.02;
    utterance.onstart = () => elements.interviewTtsButton?.classList.add("speaking");
    utterance.onend = () => elements.interviewTtsButton?.classList.remove("speaking");
    utterance.onerror = () => elements.interviewTtsButton?.classList.remove("speaking");
    window.speechSynthesis.speak(utterance);
  } catch (error) {
    elements.interviewTtsButton?.classList.remove("speaking");
  }
};

const stopInterviewMediaStreams = () => {
  stopMicMeter();
  stopQuestionTts();
  state.interviewSilentTicks = 0;
  if (elements.interviewSilentWarning) {
    elements.interviewSilentWarning.hidden = true;
  }
  elements.voiceMicPulse?.classList.remove("is-live");
  elements.checkVoiceMicPulse?.classList.remove("is-live");
  elements.interviewMicBars?.querySelectorAll("span").forEach((bar) => {
    bar.style.height = "18%";
  });
  elements.checkMicBars?.querySelectorAll("span").forEach((bar) => {
    bar.style.height = "16%";
  });
  state.cameraStream?.getTracks().forEach((track) => track.stop());
  state.audioStream?.getTracks().forEach((track) => track.stop());
  state.cameraStream = null;
  state.audioStream = null;
  if (elements.cameraPreview) {
    elements.cameraPreview.srcObject = null;
  }
  if (elements.cameraCheckPreview) {
    elements.cameraCheckPreview.srcObject = null;
  }
  if (elements.micLevel) {
    elements.micLevel.style.width = "0%";
  }
  if (elements.micStatus) {
    elements.micStatus.textContent = "마이크를 켜고 말을 해보면 입력 레벨이 움직입니다.";
  }
  resetCheckBadge(elements.cameraCheckState, "카메라 대기");
  resetCheckBadge(elements.micCheckState, "마이크 대기");
  elements.webcamPanel?.classList.remove("camera-on", "recording", "voice-only");
  elements.cameraCheckFrame?.classList.remove("camera-on");
  if (elements.recordingBadge) {
    elements.recordingBadge.textContent = "대기중";
  }
  syncDeviceToggleButtons();
};

const prepSecondsForQuestion = (question = currentQuestion()) => {
  const override = Number(question?.prepSecondsOverride);
  if (Number.isFinite(override) && override >= 0) return override;
  return Math.max(0, Number(state.config.prepSeconds) || 0);
};

const answerSecondsForQuestion = (question = currentQuestion()) => {
  const override = Number(question?.answerSecondsOverride);
  if (Number.isFinite(override) && override > 0) return override;
  return Math.max(10, Number(state.config.answerSeconds) || 120);
};

const updateAnswerPacingUi = () => {
  const bar = elements.answerPacingBar;
  if (!bar) return;
  const isPrep = state.phase === "prep";
  const isAnswer = state.phase === "answer";
  const showBar = isPrep || isAnswer;
  bar.hidden = !showBar;
  if (!showBar) return;

  bar.classList.toggle("is-prep", isPrep);
  bar.classList.toggle("is-answer", isAnswer);

  const totalMs = Math.max(1000, Number(state.phaseDurationMs) || (isPrep ? prepSecondsForQuestion() : answerSecondsForQuestion()) * 1000);
  const elapsedMs = state.phaseStartedAt > 0
    ? Math.max(0, Math.min(totalMs, Date.now() - state.phaseStartedAt))
    : Math.max(0, totalMs - Math.max(0, Number(state.remaining) || 0) * 1000);
  const pct = Math.min(100, (elapsedMs / totalMs) * 100);
  const elapsedSec = Math.floor(elapsedMs / 1000);

  if (elements.answerPacingFill) {
    elements.answerPacingFill.style.width = `${pct.toFixed(1)}%`;
  }
  if (elements.answerElapsedLabel) {
    elements.answerElapsedLabel.textContent = formatTime(elapsedSec);
  }
  if (elements.pacingPhaseBadge) {
    elements.pacingPhaseBadge.textContent = isPrep ? "답변 준비!" : "답변 시작!";
  }
  if (elements.answerPacingZones) {
    elements.answerPacingZones.hidden = isPrep;
  }
  if (elements.answerPacingHint) {
    if (isPrep) {
      elements.answerPacingHint.textContent = "핵심 결론과 키워드를 먼저 떠올려 보세요";
    } else if (pct <= 33) {
      elements.answerPacingHint.textContent = "결론부터 두괄식으로 꺼내 보세요";
    } else if (pct <= 75) {
      elements.answerPacingHint.textContent = "원리·변수·근거를 이어가세요";
    } else {
      elements.answerPacingHint.textContent = "현장 관점으로 깔끔하게 마무리하세요";
    }
  }
};

const renderTimer = () => {
  if (state.phase === "intro") {
    elements.timerText.textContent = formatTime(state.remaining);
    elements.timerMode.textContent = "대기";
    elements.phaseLabel.textContent = "면접 시작 대기";
    updateAnswerPacingUi();
    return;
  }
  if (state.phase === "reveal") {
    elements.timerText.textContent = formatTime(prepSecondsForQuestion() || answerSecondsForQuestion());
    elements.timerMode.textContent = "질문";
    elements.phaseLabel.textContent = "질문 확인";
    updateAnswerPacingUi();
    return;
  }
  const phaseText = state.phase === "prep" ? "준비" : "답변";
  elements.timerText.textContent = formatTime(state.remaining);
  elements.timerMode.textContent = phaseText;
  elements.phaseLabel.textContent = `${phaseText} 시간`;
  updateAnswerPacingUi();
};

const startTimer = () => {
  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
  if (state.gaugeTimerId) {
    clearInterval(state.gaugeTimerId);
    state.gaugeTimerId = null;
  }
  renderTimer();

  const phaseToken = state.phase;
  const totalMs = Math.max(1000, Number(state.phaseDurationMs) || state.remaining * 1000);
  state.gaugeTimerId = setInterval(() => {
    if (state.phase !== phaseToken) return;
    updateAnswerPacingUi();
    const remainSec = Math.max(0, Math.ceil((totalMs - (Date.now() - state.phaseStartedAt)) / 1000));
    if (remainSec !== state.remaining) {
      state.remaining = remainSec;
      elements.timerText.textContent = formatTime(state.remaining);
    }
    if (Date.now() - state.phaseStartedAt >= totalMs) {
      if (state.gaugeTimerId) {
        clearInterval(state.gaugeTimerId);
        state.gaugeTimerId = null;
      }
      if (state.phase === "prep") {
        beginAnswer();
      } else if (state.phase === "answer") {
        finishCurrentAnswer();
      }
    }
  }, 100);
};

const currentQuestionFullText = () => {
  const question = currentQuestion();
  if (!question) return "";
  return `${state.currentIndex + 1}. ${question.isFollowUp ? "꼬리질문: " : ""}${question.text}`;
};

const renderQuestionMeta = () => {
  const total = activeQuestions().length;
  const question = currentQuestion();
  elements.questionProgress.textContent = `${state.currentIndex + 1} / ${total}`;
  if (elements.questionSectionBadge) {
    const section = question?.sectionLabel || "";
    elements.questionSectionBadge.textContent = section;
    elements.questionSectionBadge.hidden = !section;
  }
  if (elements.rigorLabel) {
    const hideRigor = question?.roleId === "personality";
    elements.rigorLabel.hidden = hideRigor;
    elements.rigorLabel.textContent =
      state.interviewMode === "ai" ? (question?.difficulty || "실전") : state.config.rigor;
  }
};

const renderQuestion = () => {
  renderQuestionMeta();
  elements.questionText.textContent = currentQuestionFullText();
};

const updateFinishButtonLabel = () => {
  if (!elements.finishInterviewButton) return;
  const finishSpan = elements.finishInterviewButton.querySelector("span");
  if (!finishSpan) return;
  finishSpan.textContent =
    state.interviewMode === "ai"
      ? (activeQuestions().length <= 1 ? "답변 마치고 채점" : "면접 마치고 채점")
      : "면접 종료";
};

const beginInterviewIntro = () => {
  stopTimer();
  stopQuestionTts();
  state.phase = "intro";
  state.remaining = 5;
  state.phaseDurationMs = 5000;
  state.phaseStartedAt = Date.now();
  state.answerStartedAt = 0;

  if (elements.questionMeta) elements.questionMeta.hidden = true;
  if (elements.questionText) elements.questionText.hidden = true;
  if (elements.answerPacingBar) elements.answerPacingBar.hidden = true;
  if (elements.interviewIntroBanner) {
    elements.interviewIntroBanner.hidden = false;
    elements.interviewIntroBanner.classList.remove("is-fading-out");
  }
  if (elements.skipPrepButton) elements.skipPrepButton.disabled = true;
  if (elements.nextQuestionButton) elements.nextQuestionButton.disabled = true;
  updateFinishButtonLabel();
  renderTimer();

  state.timerId = setInterval(() => {
    state.remaining -= 1;
    if (state.remaining > 0) {
      elements.timerText.textContent = formatTime(state.remaining);
      return;
    }
    clearInterval(state.timerId);
    state.timerId = null;
    elements.timerText.textContent = "00:00";
    if (elements.interviewIntroBanner) {
      elements.interviewIntroBanner.classList.add("is-fading-out");
    }
    state.introFadeTimeoutId = setTimeout(() => {
      state.introFadeTimeoutId = null;
      if (elements.interviewIntroBanner) {
        elements.interviewIntroBanner.hidden = true;
        elements.interviewIntroBanner.classList.remove("is-fading-out");
      }
      if (elements.questionMeta) elements.questionMeta.hidden = false;
      if (elements.questionText) elements.questionText.hidden = false;
      beginQuestionReveal();
    }, 550);
  }, 1000);
};

const beginQuestionReveal = () => {
  stopTimer();
  stopQuestionTts();
  state.phase = "reveal";
  state.answerStartedAt = 0;

  if (elements.interviewIntroBanner) {
    elements.interviewIntroBanner.hidden = true;
    elements.interviewIntroBanner.classList.remove("is-fading-out");
  }
  if (elements.questionMeta) elements.questionMeta.hidden = false;
  if (elements.questionText) elements.questionText.hidden = false;
  if (elements.answerPacingBar) elements.answerPacingBar.hidden = true;

  renderQuestionMeta();
  updateFinishButtonLabel();
  if (elements.skipPrepButton) elements.skipPrepButton.disabled = false;
  if (elements.nextQuestionButton) elements.nextQuestionButton.disabled = false;

  const fullText = currentQuestionFullText();
  const revealDurationMs = Math.min(1800, Math.max(850, fullText.length * 28));
  const startedAt = performance.now();
  renderTimer();

  const step = (now) => {
    if (state.phase !== "reveal") return;
    const ratio = Math.min(1, (now - startedAt) / revealDurationMs);
    const charCount = Math.max(1, Math.floor(fullText.length * ratio));
    const shown = fullText.slice(0, charCount);
    const hidden = fullText.slice(charCount);
    if (charCount >= fullText.length) {
      elements.questionText.textContent = fullText;
      state.revealRafId = null;
      beginPrep();
      return;
    }
    elements.questionText.innerHTML =
      `<span class="q-revealed">${escapeHtml(shown)}</span><span class="q-unrevealed" aria-hidden="true">${escapeHtml(hidden)}</span>`;
    state.revealRafId = requestAnimationFrame(step);
  };
  state.revealRafId = requestAnimationFrame(step);
};

const beginPrep = () => {
  stopTimer();
  stopQuestionTts();
  if (elements.interviewIntroBanner) {
    elements.interviewIntroBanner.hidden = true;
    elements.interviewIntroBanner.classList.remove("is-fading-out");
  }
  if (elements.questionMeta) elements.questionMeta.hidden = false;
  if (elements.questionText) elements.questionText.hidden = false;
  renderQuestion();

  const prepSec = prepSecondsForQuestion();
  if (prepSec <= 0) {
    beginAnswer();
    return;
  }

  state.phase = "prep";
  state.remaining = prepSec;
  state.phaseDurationMs = prepSec * 1000;
  state.phaseStartedAt = Date.now();
  state.answerStartedAt = 0;

  if (elements.answerPacingFill) {
    elements.answerPacingFill.style.transition = "none";
    elements.answerPacingFill.style.width = "0%";
    void elements.answerPacingFill.offsetWidth;
    elements.answerPacingFill.style.transition = "";
  }
  if (elements.skipPrepButton) elements.skipPrepButton.disabled = false;
  if (elements.nextQuestionButton) elements.nextQuestionButton.disabled = false;
  updateFinishButtonLabel();
  startTimer();
};

const beginAnswer = () => {
  stopTimer();
  if (elements.interviewIntroBanner) {
    elements.interviewIntroBanner.hidden = true;
    elements.interviewIntroBanner.classList.remove("is-fading-out");
  }
  if (elements.questionMeta) elements.questionMeta.hidden = false;
  if (elements.questionText) elements.questionText.hidden = false;
  renderQuestion();

  const ansSec = answerSecondsForQuestion();
  state.phase = "answer";
  state.remaining = ansSec;
  state.phaseDurationMs = ansSec * 1000;
  state.phaseStartedAt = Date.now();
  state.answerStartedAt = Date.now();
  state.interviewSilentTicks = 0;

  if (elements.answerPacingFill) {
    elements.answerPacingFill.style.transition = "none";
    elements.answerPacingFill.style.width = "0%";
    void elements.answerPacingFill.offsetWidth;
    elements.answerPacingFill.style.transition = "";
  }
  if (elements.skipPrepButton) elements.skipPrepButton.disabled = true;
  if (elements.nextQuestionButton) elements.nextQuestionButton.disabled = false;
  updateFinishButtonLabel();
  startTimer();
  startRecording().catch(() => {});
};

const readConfig = () => {
  state.interviewMode = getSelectedInterviewMode();
  let roleId = selectedTargetRole();
  if (state.interviewMode === "ai" && roleId === "personality") {
    roleId = "process";
    if (elements.targetRole) elements.targetRole.value = "process";
  }
  state.config.role = roleId;
  const selectedRigor = getSelectedRigor();
  const roleQuestions = eligiblePoolForRole(roleId);
  const availableQuestionCount = questionsForDifficulty(selectedRigor, roleId).length;
  state.config.rigor = selectedRigor;

  if (state.interviewMode === "ai") {
    state.config.rigor = "기본 1 · 실전 3 · 심화 1";
    state.config.questionCount = AI_INTERVIEW_CONFIG.questionCount;
    state.config.prepSeconds = AI_INTERVIEW_CONFIG.prepSeconds;
    state.config.answerSeconds = AI_INTERVIEW_CONFIG.answerSeconds;
    state.recordingEnabled = state.captureMode === "video";
    return;
  }

  const maxAvailable = roleId === "process" && (state.config.selectedProcessUnits || []).length > 0
    ? roleQuestions.length
    : (availableQuestionCount || roleQuestions.length);
  state.config.questionCount = Math.max(
    1,
    Math.min(Number(elements.questionCount.value) || 5, Math.max(1, maxAvailable)),
  );
  state.config.prepSeconds = Math.max(0, Number(elements.prepTime.value));
  state.config.answerSeconds = (Number(elements.answerTime.value) || 3) * 60;
};

const syncStartAvailability = () => {
  const selectedRole = selectedTargetRole();
  const role = questionBankRoleById(selectedRole);
  const isAiMode = getSelectedInterviewMode() === "ai";
  const eligibleCount = eligiblePoolForRole(selectedRole).length;
  const requiredQuestionCount = isAiMode ? AI_INTERVIEW_CONFIG.techCount : 1;
  const isAvailable = role.enabled && eligibleCount >= requiredQuestionCount && !(isAiMode && selectedRole === "personality");
  const videoBtn = elements.startVideoInterview;
  const audioBtn = elements.startAudioInterview;

  [videoBtn, audioBtn].forEach((btn) => {
    if (!btn) return;
    btn.disabled = !isAvailable;
    btn.setAttribute("aria-disabled", String(!isAvailable));
  });

  if (videoBtn?.querySelector("span")) {
    videoBtn.querySelector("span").textContent = "영상 면접 시작";
  }
  if (audioBtn?.querySelector("span")) {
    audioBtn.querySelector("span").textContent = "음성 면접 시작";
  }
  if (elements.startAvailabilityNote) {
    if (isAvailable) {
      elements.startAvailabilityNote.hidden = true;
      elements.startAvailabilityNote.textContent = "";
    } else {
      elements.startAvailabilityNote.hidden = false;
      elements.startAvailabilityNote.textContent = role.enabled
        ? isAiMode
          ? "AI 모의면접은 직무 문항 5개 이상이 필요합니다."
          : "출제 가능한 문항이 없습니다."
        : "준비중인 직무입니다.";
    }
  }
};

const syncEnterInterviewButton = () => {
  const btn = elements.enterInterviewButton;
  if (!btn) return;
  const requiresPreflight = state.interviewMode === "ai";
  const blocked = requiresPreflight && !state.sttPreflight.completed;
  btn.disabled = blocked;
  btn.setAttribute("aria-disabled", String(blocked));
  const label = btn.querySelector("span");
  if (label) {
    label.textContent = blocked ? "음성 체크 후 입장" : "면접 입장";
  }
  btn.title = blocked ? "사전 음성 인식 체크를 완료해야 입장할 수 있습니다." : "";
};

const syncCheckViewMode = () => {
  const isAudioOnly = state.captureMode !== "video";
  elements.checkView?.classList.toggle("check-mode-audio", isAudioOnly);
  if (elements.cameraCheckCard) {
    elements.cameraCheckCard.hidden = isAudioOnly;
  }
  if (elements.audioCheckCard) {
    elements.audioCheckCard.hidden = !isAudioOnly;
  }
  if (elements.checkModeBadge) {
    elements.checkModeBadge.textContent = isAudioOnly ? "음성 면접 환경 체크" : "영상 면접 환경 체크";
  }
  if (elements.checkViewHeading) {
    elements.checkViewHeading.textContent = isAudioOnly
      ? "마이크와 스피커를 확인하세요."
      : "카메라, 마이크, 스피커를 확인하세요.";
  }
  if (elements.checkEntryDescription) {
    elements.checkEntryDescription.textContent = isAudioOnly
      ? "마이크 입력과 스피커 출력을 확인한 뒤 면접에 입장하세요."
      : "카메라 구도, 마이크 입력, 스피커 출력을 확인한 뒤 면접에 입장하세요.";
  }
  if (elements.cameraCheckState) {
    elements.cameraCheckState.hidden = isAudioOnly;
  }
  elements.checkStatusList?.classList.toggle("audio-only", isAudioOnly);
  if (isAudioOnly && hasLiveVideoTrack()) {
    stopCameraVideo();
  }
  if (elements.sttPreflightCard) {
    const showPreflight = state.interviewMode === "ai" || isAiAdminUnlocked();
    elements.sttPreflightCard.hidden = !showPreflight;
  }
  if (elements.sttPreflightScript) {
    const roleKey = state.config.role || elements.targetRole?.value || "process";
    const scriptText = PREFLIGHT_SCRIPTS_BY_ROLE[roleKey] || PREFLIGHT_SCRIPTS_BY_ROLE.process;
    elements.sttPreflightScript.textContent = `“${scriptText}”`;
  }
  syncEnterInterviewButton();
};

const setCaptureMode = (mode) => {
  state.captureMode = mode === "video" ? "video" : "audio";
  setRecordingMode(state.captureMode === "video");
};

const setRecordingMode = (enabled) => {
  state.recordingEnabled = enabled;
  state.captureMode = enabled ? "video" : "audio";
  elements.voiceStagePanel && (elements.voiceStagePanel.hidden = enabled);
  elements.webcamPanel?.classList.toggle("voice-only", !enabled);
  if (elements.cameraPlaceholder) {
    elements.cameraPlaceholder.innerHTML = enabled
      ? '<i data-lucide="video"></i><strong>사용자 웹캠 화면</strong><span>녹화 모드에서는 답변 시간이 시작되면 자동으로 녹화됩니다.</span>'
      : '<i data-lucide="mic"></i><strong>음성 녹음 모드</strong><span>영상은 저장하지 않고 답변 음성만 녹음합니다.</span>';
  }
  syncCheckViewMode();
  renderIcons();
};

const createAiSessionId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
};

const resetForInterview = (sessionQuestions) => {
  const keyedQuestions = (sessionQuestions || []).map((question, idx) => ({
    ...question,
    sessionSlot: idx,
    sessionKey: `${idx}:${progressKey(question)}`,
  }));
  state.sessionQuestions = keyedQuestions;
  state.completedQuestions = [...keyedQuestions];
  state.currentIndex = 0;
  state.recordings = [];
  state.recordedChunks = [];
  state.audioRecordedChunks = [];
  state.recordingQuestion = null;
  state.recorder = null;
  state.audioRecorder = null;
  state.aiEvaluations = {};
  state.aiEvaluating = false;
  state.aiSessionId = createAiSessionId();
  state.aiSessionStartedAt = new Date().toISOString();
  state.aiSessionRole = state.config.role || selectedTargetRole() || "process";
  state.aiSessionTotal = Math.max(1, keyedQuestions.length || 1);
  state.aiSessionCreditToken = "";
  state.aiSessionMaxSlots = Math.max(1, Math.min(7, keyedQuestions.length || 7));
};

const showAiAdminModal = () => {
  elements.aiAdminKeyInput.value = "";
  elements.aiAdminStatus.textContent = "";
  elements.aiAdminModal.classList.add("open");
  elements.aiAdminModal.setAttribute("aria-hidden", "false");
  window.setTimeout(() => elements.aiAdminKeyInput.focus(), 0);
};

const hideAiAdminModal = () => {
  elements.aiAdminModal.classList.remove("open");
  elements.aiAdminModal.setAttribute("aria-hidden", "true");
  elements.aiAdminStatus.textContent = "";
};

const syncAdminModeUi = () => {
  const active = isAiAdminUnlocked();
  if (elements.adminModeBar) {
    elements.adminModeBar.hidden = !active;
  }
  if (active) {
    hideLoginNudge();
  }
  syncMockAiCreditUi();
  syncCheckViewMode();
};

const unlockPremiumQuestionsWithAdminKey = async () => {
  if (!isAiAdminUnlocked()) return false;
  try {
    const response = await fetch("/api/premium-questions", {
      method: "GET",
      headers: adminHeaders(),
    });
    if (!response.ok) return false;
    const data = await response.json().catch(() => null);
    if (data?.ok && data.answers) {
      applyPremiumAnswersToBanks(data.answers);
      renderEntitlementUi();
      renderActiveAnswerScriptView();
      return true;
    }
  } catch (error) {
    console.warn("Admin premium unlock failed:", error);
  }
  return false;
};

const exitAdminMode = () => {
  state.aiAdminKey = "";
  writeStoredAdminKey("");
  if (!state.entitlement.isPremium) {
    restoreFreeAnswersInBanks();
    state.entitlement.premiumUnlocked = false;
  }
  syncAdminModeUi();
  renderEntitlementUi();
  renderActiveAnswerScriptView();
};

const restoreAdminSessionIfSaved = async () => {
  const savedKey = readStoredAdminKey();
  if (!savedKey) return;
  try {
    const response = await fetch("/api/stt-preflight", {
      method: "GET",
      headers: { "X-Admin-Key": savedKey },
    });
    if (!response.ok) {
      writeStoredAdminKey("");
      return;
    }
    state.aiAdminKey = savedKey;
    syncAdminModeUi();
    await unlockPremiumQuestionsWithAdminKey();
    setInterviewMode("ai");
  } catch (error) {
    // Keep silent if offline or running bare static server.
  }
};

const confirmAiAdminKey = async () => {
  const key = elements.aiAdminKeyInput.value.trim();

  if (!key) {
    elements.aiAdminStatus.textContent = "관리자 키(AI_ADMIN_KEY)를 입력해주세요.";
    elements.aiAdminKeyInput.select();
    return;
  }

  elements.confirmAiAdminButton.disabled = true;
  elements.aiAdminStatus.textContent = "관리자 키를 확인하는 중입니다...";

  try {
    const response = await fetch("/api/stt-preflight", {
      method: "GET",
      headers: { "X-Admin-Key": key },
    });
    if (response.status === 404) {
      elements.aiAdminStatus.textContent =
        "로컬 정적 서버에서는 Cloudflare API가 실행되지 않습니다. main 푸시 후 프리뷰 주소(main.banmyeonppu.pages.dev/?admin)에서 테스트해 주세요.";
      return;
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.ok) {
      elements.aiAdminStatus.textContent = payload?.message || "관리자 키 확인에 실패했습니다.";
      return;
    }
    if (!payload.hasOpenAiKey) {
      elements.aiAdminStatus.textContent = "관리자 인증은 통과했지만, 서버에 OPENAI_API_KEY가 아직 설정되지 않았습니다.";
      return;
    }

    state.aiAdminKey = key;
    writeStoredAdminKey(key);
    syncAdminModeUi();
    await unlockPremiumQuestionsWithAdminKey();
    hideAiAdminModal();
    setInterviewMode("ai");
  } catch (error) {
    elements.aiAdminStatus.textContent = "서버에 연결하지 못했습니다. 네트워크 상태를 확인해주세요.";
  } finally {
    elements.confirmAiAdminButton.disabled = false;
  }
};

const ensureAiInterviewAccess = () => {
  if (isAiAdminUnlocked()) {
    return true;
  }
  if (!state.auth.user || !state.auth.session?.access_token) {
    showAuthModal();
    setAuthStatus("AI 모의면접은 로그인 후 이용할 수 있습니다. 신규 가입 시 무료 1회 체험이 제공됩니다.", "warning");
    trackEvent("login_required", { source: "ai_mock_interview" });
    return false;
  }
  const credits = Math.max(0, Number(state.entitlement.aiCredits) || 0);
  if (credits <= 0) {
    showEntitlementModal(
      "남은 AI 면접 응시권이 없습니다. 반면뿌 패밀리(4,900원 · 평생+AI 5회) 또는 AI 면접 응시권 5회 충전(2,900원)을 이용해 보세요.",
      { defaultPlanId: state.entitlement.isPremium ? "ai-pack-5" : "family-lifetime" },
    );
    return false;
  }
  return true;
};

const startInterview = () => {
  if (elements.startVideoInterview?.disabled && elements.startAudioInterview?.disabled) return;
  readConfig();
  if (state.interviewMode === "standard") {
    state.aiEvaluationConsent = false;
  }
  if (state.interviewMode === "ai" && !ensureAiInterviewAccess()) {
    return;
  }
  if (state.interviewMode === "ai" && !state.aiEvaluationConsent) {
    showStartEnvironmentModal();
    return;
  }
  setRecordingMode(state.captureMode === "video");
  trackEvent("mock_interview_start", {
    interview_mode: state.interviewMode,
    question_count: state.config.questionCount,
    difficulty: state.config.rigor,
    role: state.config.role,
    prep_seconds: state.config.prepSeconds,
    answer_seconds: state.config.answerSeconds,
    recording_enabled: state.recordingEnabled ? 1 : 0,
  });
  resetForInterview(buildQuestionSet(state.config.questionCount, state.config.role));
  setView("check");
};

const startSingleQuestionAiCoaching = (questionId, roleId = state.questionBank.role, options = {}) => {
  const question = questionBankQuestionById(questionId, roleId);
  if (!question) return;
  if (!ensureAiInterviewAccess()) return;
  if (Number.isFinite(Number(options.previousScore))) {
    state.aiAttemptHistory[progressKey(question)] = Math.round(Number(options.previousScore));
  }
  state.pendingAiCoachingTarget = { questionId: question.id, roleId: question.roleId || roleId };
  state.pendingPracticeIndex = null;
  state.pendingSessionQuestionKeys = [];
  state.pendingSessionQuestions = [];
  state.pendingStartMode = "ai";
  const remainingCredits = Math.max(0, Number(state.entitlement.aiCredits) || 0);
  const runNow = () => {
    const target = state.pendingAiCoachingTarget;
    state.pendingAiCoachingTarget = null;
    if (!target) return;
    const q = questionBankQuestionById(target.questionId, target.roleId);
    if (!q) return;
    state.interviewMode = "ai";
    state.captureMode = "audio";
    state.config.role = q.roleId || roleId;
    state.config.rigor = q.difficulty || "실전";
    state.config.questionCount = 1;
    state.config.prepSeconds = AI_INTERVIEW_CONFIG.prepSeconds;
    state.config.answerSeconds = AI_INTERVIEW_CONFIG.answerSeconds;
    setRecordingMode(false);
    resetForInterview([{ ...q, originalIndex: Number(q.originalIndex) || 0 }]);
    enterInterview();
    trackEvent("ai_coaching_start", { role: q.roleId || roleId, retry: Number.isFinite(Number(options.previousScore)) ? 1 : 0 });
  };
  if (state.aiEvaluationConsent) {
    runNow();
    return;
  }
  const adminUnlocked = isAiAdminUnlocked();
  elements.startEnvironmentTitle.textContent = "음성 답변 코칭을 시작할까요?";
  elements.startEnvironmentDescription.textContent = adminUnlocked
    ? "관리자 테스트 모드로 실행됩니다. 응시권이 차감되지 않으며, 전사문 확인 후 채점이 진행됩니다."
    : `웹캠 없이 마이크만 사용해 바로 시작합니다.\n준비 10초 · 답변 최대 2분으로 진행되며, 종료 후 AI 면접 응시권 1회가 차감됩니다. (남은 응시권: ${remainingCredits}회 · 무음/오류 시 자동 복구)`;
  elements.startEnvironmentConsentLabel.hidden = false;
  elements.startEnvironmentConsent.checked = false;
  elements.confirmStartEnvironmentButton.disabled = true;
  elements.confirmStartEnvironmentButton.textContent = "동의하고 코칭 시작";
  elements.startEnvironmentModal.classList.add("open");
  elements.startEnvironmentModal.setAttribute("aria-hidden", "false");
};

const showStartEnvironmentModal = (options = {}) => {
  const hasPracticeTarget = Number.isInteger(options.practiceIndex);
  const customQuestionKeys = Array.isArray(options.questionKeys) ? options.questionKeys.filter((key) => questionByProgressKey(key)) : [];
  const directSessionQuestions = Array.isArray(options.sessionQuestions)
    ? options.sessionQuestions.filter((question) => question?.text)
    : [];
  const hasCustomSession = customQuestionKeys.length > 0 || directSessionQuestions.length > 0;
  const mode = hasPracticeTarget || hasCustomSession ? "standard" : getSelectedInterviewMode();
  if (!hasPracticeTarget && !hasCustomSession && elements.startVideoInterview?.disabled && elements.startAudioInterview?.disabled) return;
  state.pendingPracticeIndex = hasPracticeTarget ? options.practiceIndex : null;
  state.pendingSessionQuestionKeys = hasCustomSession ? customQuestionKeys : [];
  state.pendingSessionQuestions = hasCustomSession ? directSessionQuestions : [];
  state.pendingSessionLabel = hasCustomSession ? String(options.sessionLabel || "선택 문항") : "";
  state.pendingSessionSource = hasCustomSession ? String(options.sessionSource || "selected_questions") : "";
  state.pendingStartMode = mode;
  const isAiMode = mode === "ai";
  if (isAiMode && !ensureAiInterviewAccess()) {
    return;
  }
  const voiceOnly = state.captureMode !== "video";
  elements.startEnvironmentTitle.textContent = isAiMode
    ? "음성 답변 코칭 안내 및 동의"
    : "반면뿌는 PC 환경에 최적화되어 있습니다.";
  elements.startEnvironmentDescription.textContent = isAiMode
    ? (voiceOnly ? "웹캠 없이 마이크만 사용해 바로 시작합니다." : "영상·음성으로 복기하며 답변 음성을 분석합니다.")
    : "모바일 환경에서는 카메라 권한, 녹화 저장, 복기 기능이 기기와 브라우저 환경에 따라 제한될 수 있습니다.\n원활한 모의면접을 위해 PC 크롬 환경을 권장합니다.";
  elements.startEnvironmentConsentLabel.hidden = !isAiMode;
  elements.startEnvironmentConsent.checked = false;
  elements.confirmStartEnvironmentButton.disabled = isAiMode;
  elements.confirmStartEnvironmentButton.textContent = isAiMode ? "동의하고 시작하기" : "확인하고 계속하기";
  elements.startEnvironmentModal.classList.add("open");
  elements.startEnvironmentModal.setAttribute("aria-hidden", "false");
};

const hideStartEnvironmentModal = (clearPracticeTarget = true) => {
  if (clearPracticeTarget) {
    state.pendingPracticeIndex = null;
    state.pendingSessionQuestionKeys = [];
    state.pendingSessionQuestions = [];
    state.pendingSessionLabel = "";
    state.pendingSessionSource = "";
  }
  state.pendingStartMode = "standard";
  elements.startEnvironmentConsent.checked = false;
  elements.confirmStartEnvironmentButton.disabled = false;
  elements.startEnvironmentModal.classList.remove("open");
  elements.startEnvironmentModal.setAttribute("aria-hidden", "true");
};

const confirmStartEnvironment = () => {
  const practiceIndex = state.pendingPracticeIndex;
  const sessionQuestionKeys = [...state.pendingSessionQuestionKeys];
  const sessionQuestions = [...state.pendingSessionQuestions];
  const sessionLabel = state.pendingSessionLabel;
  const sessionSource = state.pendingSessionSource;
  const startMode = state.pendingStartMode;
  if (startMode === "ai" && !elements.startEnvironmentConsent.checked) return;
  state.aiEvaluationConsent = startMode === "ai";
  hideStartEnvironmentModal(false);
  state.pendingPracticeIndex = null;
  state.pendingSessionQuestionKeys = [];
  state.pendingSessionQuestions = [];
  state.pendingSessionLabel = "";
  state.pendingSessionSource = "";
  if (state.pendingAiCoachingTarget) {
    const target = state.pendingAiCoachingTarget;
    state.pendingAiCoachingTarget = null;
    const q = questionBankQuestionById(target.questionId, target.roleId);
    if (q) {
      state.interviewMode = "ai";
      state.captureMode = "audio";
      state.config.role = q.roleId || target.roleId;
      state.config.rigor = q.difficulty || "실전";
      state.config.questionCount = 1;
      state.config.prepSeconds = AI_INTERVIEW_CONFIG.prepSeconds;
      state.config.answerSeconds = AI_INTERVIEW_CONFIG.answerSeconds;
      setRecordingMode(false);
      resetForInterview([{ ...q, originalIndex: Number(q.originalIndex) || 0 }]);
      enterInterview();
    }
    return;
  }
  if (Number.isInteger(practiceIndex)) {
    startSingleQuestionPractice(practiceIndex, "environment_confirm");
    return;
  }
  if (sessionQuestionKeys.length || sessionQuestions.length) {
    startSelectedQuestionInterview(
      [
        ...sessionQuestionKeys.map((key) => questionByProgressKey(key)).filter(Boolean),
        ...sessionQuestions,
      ],
      { label: sessionLabel, source: sessionSource },
    );
    return;
  }
  startInterview();
};

const enterInterview = (options = {}) => {
  if (!options.bypassPreflight && state.interviewMode === "ai" && !state.sttPreflight.completed) {
    syncEnterInterviewButton();
    if (elements.sttPreflightCard) {
      elements.sttPreflightCard.hidden = false;
      elements.sttPreflightCard.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    renderPreflightResult({
      tone: "warn",
      title: "사전 음성 인식 체크를 먼저 완료해 주세요",
      tip: "아래 테스트 문장을 읽고 음성 인식이 확인되면 면접 입장 버튼이 활성화됩니다.",
    });
    return;
  }
  if (state.sttPreflight.recording) {
    stopSttPreflightRecording({ cancel: true });
  }
  if (state.recordingEnabled) {
    ensureCombinedVideoAudioStream().catch(() => {});
  } else {
    ensureAudioStream().catch(() => {});
  }
  setView("interview");
  beginInterviewIntro();
};

const questionByOriginalIndex = (originalIndex, roleId = state.questionBank.role) =>
  questionBankQuestionsForRole(roleId).find((question) => Number(question.originalIndex) === Number(originalIndex));

const startSingleQuestionPractice = (originalIndex, source = "unknown", roleId = state.questionBank.role) => {
  const question = questionByOriginalIndex(originalIndex, roleId) || questions[originalIndex];
  if (!question) return;
  trackEvent("practice_click", analyticsQuestionPayload(question, { source }));
  openQuickPractice(question, { clearQueue: true, returnView: "question-bank" });
};

const nextQuestion = async () => {
  await finishRecording();
  const total = activeQuestions().length;
  if (state.currentIndex >= total - 1) {
    finishInterview();
    return;
  }

  state.currentIndex += 1;
  beginQuestionReveal();
};

const finishCurrentAnswer = async () => {
  await finishRecording();
  stopTimer();
  elements.phaseLabel.textContent = "답변 종료";
  elements.timerMode.textContent = "완료";
  elements.timerText.textContent = "00:00";
};

const finishInterview = async () => {
  await finishRecording();
  stopInterviewMediaStreams();
  stopTimer();
  elements.phaseLabel.textContent = "면접 종료";
  elements.timerMode.textContent = "종료";
  elements.timerText.textContent = "완료";
  renderResultPage();
  setView("result");
  if (state.interviewMode === "ai") {
    startAiEvaluations().catch(() => {});
  } else {
    window.setTimeout(showFeedbackModal, 350);
  }
};

const isInterviewOpen = () => elements.interviewView.classList.contains("active");

const showExitModal = () => {
  elements.exitModal.classList.add("open");
  elements.exitModal.setAttribute("aria-hidden", "false");
};

const hideExitModal = () => {
  elements.exitModal.classList.remove("open");
  elements.exitModal.setAttribute("aria-hidden", "true");
};

const showFinishModal = () => {
  elements.finishModal.classList.add("open");
  elements.finishModal.setAttribute("aria-hidden", "false");
};

const hideFinishModal = () => {
  elements.finishModal.classList.remove("open");
  elements.finishModal.setAttribute("aria-hidden", "true");
};

const interviewReportTarget = () => ({
  source: "mock_interview",
  question: currentQuestion(),
  number: state.currentIndex + 1,
  total: activeQuestions().length,
  role: elements.targetRole.value,
  phase: state.phase,
  rigor: state.config.rigor,
});

const questionBankReportTarget = (question) => {
  const roleQuestions = questionBankQuestionsForRole(question.roleId || state.questionBank.role);
  const index = roleQuestions.findIndex((item) => String(item.id) === String(question.id));
  return {
    source: "question_bank",
    question,
    number: index >= 0 ? index + 1 : null,
    total: roleQuestions.length,
    role: question.roleId || state.questionBank.role,
    phase: "question_bank",
    rigor: question.difficulty,
  };
};

const showReportModal = (target = null) => {
  state.reportTarget = target || interviewReportTarget();
  const { question, number, total } = state.reportTarget;
  elements.reportQuestionPreview.textContent = number && total ? `${number} / ${total}. ${question.text}` : question.text;
  elements.reportText.value = "";
  elements.sendReportButton.disabled = false;
  elements.reportModal.classList.add("open");
  elements.reportModal.setAttribute("aria-hidden", "false");
  window.setTimeout(() => elements.reportText.focus(), 0);
};

const hideReportModal = () => {
  state.reportTarget = null;
  elements.reportModal.classList.remove("open");
  elements.reportModal.setAttribute("aria-hidden", "true");
};

const renderFeedbackStars = () => {
  elements.feedbackStars.querySelectorAll(".feedback-star").forEach((button) => {
    const rating = Number(button.dataset.rating);
    const isActive = rating <= state.feedbackRating;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
};

const setFeedbackRating = (rating) => {
  state.feedbackRating = rating;
  renderFeedbackStars();
  elements.feedbackStatus.textContent = "";
};

const setFeedbackSubmitting = (isSubmitting) => {
  state.feedbackSubmitting = isSubmitting;
  elements.submitFeedbackButton.disabled = isSubmitting;
  elements.skipFeedbackButton.disabled = isSubmitting;
  elements.feedbackEmail.disabled = isSubmitting;
  elements.feedbackConsent.disabled = isSubmitting;
  elements.feedbackStars.querySelectorAll("button").forEach((button) => {
    button.disabled = isSubmitting;
  });
};

const resetFeedbackForm = () => {
  state.feedbackRating = 0;
  state.feedbackSubmitting = false;
  elements.feedbackComment.value = "";
  elements.feedbackEmail.value = "";
  elements.feedbackConsent.checked = false;
  elements.feedbackStatus.textContent = "";
  elements.submitFeedbackButton.disabled = false;
  elements.skipFeedbackButton.disabled = false;
  elements.feedbackEmail.disabled = false;
  elements.feedbackConsent.disabled = false;
  elements.feedbackStars.querySelectorAll("button").forEach((button) => {
    button.disabled = false;
  });
  renderFeedbackStars();
};

const showFeedbackModal = () => {
  resetFeedbackForm();
  elements.feedbackModal.classList.add("open");
  elements.feedbackModal.setAttribute("aria-hidden", "false");
};

const hideFeedbackModal = () => {
  elements.feedbackModal.classList.remove("open");
  elements.feedbackModal.setAttribute("aria-hidden", "true");
};

const getFeedbackEmail = () => elements.feedbackEmail.value.trim();

const validateFeedbackContact = () => {
  const email = getFeedbackEmail();
  const consent = elements.feedbackConsent.checked;

  if (email && !EMAIL_PATTERN.test(email)) {
    return "올바른 이메일 형식으로 입력해주세요.";
  }

  if (email && !consent) {
    return "응시권 안내를 받으려면 이메일 저장 동의에 체크해주세요.";
  }

  if (!email && consent) {
    return "동의 체크와 함께 이메일을 입력해주세요.";
  }

  return "";
};

const buildFeedbackPayload = () => ({
  rating: state.feedbackRating,
  comment: elements.feedbackComment.value.trim(),
  email: getFeedbackEmail(),
  releaseBenefitConsent: elements.feedbackConsent.checked,
  context: {
    source: "result",
    role: elements.targetRole.value,
    rigor: state.config.rigor,
    questionCount: state.completedQuestions.length,
    requestedQuestionCount: state.config.questionCount,
    prepSeconds: state.config.prepSeconds,
    answerSeconds: state.config.answerSeconds,
    recordingEnabled: state.recordingEnabled,
    captureMode: state.recordingEnabled ? "video" : "audio",
    recordingsCount: state.recordings.length,
    path: window.location.pathname,
  },
  client: {
    userAgent: navigator.userAgent,
    language: navigator.language,
    submittedAt: new Date().toISOString(),
  },
});

const readFeedbackQueue = () => {
  try {
    return JSON.parse(localStorage.getItem(FEEDBACK_QUEUE_KEY) || "[]");
  } catch (error) {
    return [];
  }
};

const writeFeedbackQueue = (queue) => {
  try {
    localStorage.setItem(FEEDBACK_QUEUE_KEY, JSON.stringify(queue.slice(-20)));
  } catch (error) {
    // 저장 공간이 부족한 경우 피드백 입력 흐름을 막지 않습니다.
  }
};

const queueFeedbackPayload = (payload) => {
  writeFeedbackQueue([...readFeedbackQueue(), payload]);
};

const postFeedbackPayload = async (payload) => {
  const response = await fetch("/api/feedback", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("Feedback request failed");
  }

  return response;
};

const flushQueuedFeedback = async () => {
  const queue = readFeedbackQueue();
  if (!queue.length) return;

  const remaining = [];
  for (const payload of queue) {
    try {
      await postFeedbackPayload(payload);
    } catch (error) {
      remaining.push(payload);
    }
  }

  writeFeedbackQueue(remaining);
};

const readReportQueue = () => {
  try {
    return JSON.parse(localStorage.getItem(REPORT_QUEUE_KEY) || "[]");
  } catch (error) {
    return [];
  }
};

const writeReportQueue = (queue) => {
  try {
    localStorage.setItem(REPORT_QUEUE_KEY, JSON.stringify(queue.slice(-20)));
  } catch (error) {
    // 저장 공간이 부족한 경우 신고 입력 흐름을 막지 않습니다.
  }
};

const queueReportPayload = (payload) => {
  writeReportQueue([...readReportQueue(), payload]);
};

const postReportPayload = async (payload) => {
  const response = await fetch("/api/report", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("Report request failed");
  }

  return response;
};

const flushQueuedReports = async () => {
  const queue = readReportQueue();
  if (!queue.length) return;

  const remaining = [];
  for (const payload of queue) {
    try {
      await postReportPayload(payload);
    } catch (error) {
      remaining.push(payload);
    }
  }

  writeReportQueue(remaining);
};

const readWaitlistQueue = () => {
  try {
    return JSON.parse(localStorage.getItem(WAITLIST_QUEUE_KEY) || "[]");
  } catch (error) {
    return [];
  }
};

const writeWaitlistQueue = (queue) => {
  try {
    localStorage.setItem(WAITLIST_QUEUE_KEY, JSON.stringify(queue.slice(-30)));
  } catch (error) {
    // localStorage를 사용할 수 없는 환경에서도 랜딩 화면 자체는 계속 동작합니다.
  }
};

const queueWaitlistPayload = (payload) => {
  writeWaitlistQueue([...readWaitlistQueue(), payload]);
};

const postWaitlistPayload = async (payload) => {
  const response = await fetch("/api/waitlist", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("Waitlist request failed");
  }

  return response;
};

const flushQueuedWaitlist = async () => {
  const queue = readWaitlistQueue();
  if (!queue.length) return;

  const remaining = [];
  for (const payload of queue) {
    try {
      await postWaitlistPayload(payload);
    } catch (error) {
      remaining.push(payload);
    }
  }

  writeWaitlistQueue(remaining);
};

const authRedirectUrl = () => {
  if (window.location.protocol === "file:") return undefined;
  return `${window.location.origin}${window.location.pathname}`;
};

const authCallbackParams = () => {
  const params = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  return { params, hashParams };
};

const readAuthCallbackError = () => {
  const { params, hashParams } = authCallbackParams();
  return (
    hashParams.get("error_description") ||
    hashParams.get("error") ||
    params.get("error_description") ||
    params.get("error") ||
    ""
  );
};

const clearAuthCallbackFragments = () => {
  if (window.location.protocol === "file:" || (!window.location.hash && !window.location.search)) return;
  const url = new URL(window.location.href);
  const hasAuthParams =
    url.hash.includes("access_token") ||
    url.hash.includes("error") ||
    url.searchParams.has("code") ||
    url.searchParams.has("error") ||
    url.searchParams.has("error_description");
  if (!hasAuthParams) return;
  window.history.replaceState({}, document.title, `${url.origin}${url.pathname}`);
};

const localAuthConfig = () => {
  const config = window.BANMYEONPPU_AUTH_CONFIG || {};
  return {
    supabaseUrl: String(config.supabaseUrl || "").trim(),
    supabaseAnonKey: String(config.supabaseAnonKey || "").trim(),
  };
};

const loadAuthConfig = async () => {
  const fallback = localAuthConfig();

  if (window.location.protocol === "file:") {
    return fallback;
  }

  try {
    const response = await fetch("/api/auth-config", { cache: "no-store" });
    if (!response.ok) return fallback;
    const payload = await response.json();
    return {
      supabaseUrl: String(payload.supabaseUrl || fallback.supabaseUrl || "").trim(),
      supabaseAnonKey: String(payload.supabaseAnonKey || fallback.supabaseAnonKey || "").trim(),
    };
  } catch (error) {
    return fallback;
  }
};

const authClientFactory = () => window.supabase?.createClient;

const isPremiumUser = () => Boolean((state.entitlement.isPremium || isAiAdminUnlocked()) && state.entitlement.premiumUnlocked);

const isQuestionFree = (question) => {
  if (!question) return true;
  if (question.questionType === "custom" || question.source === "custom" || question.isFollowUp || question.answerOverridden) {
    return true;
  }
  return question.isFree !== false;
};

const canViewQuestionShortAnswer = (question) => isPremiumUser() || isQuestionFree(question);

const canViewQuestionFullAnswer = (question) => {
  if (!question) return true;
  if (question.questionType === "custom" || question.source === "custom" || question.isFollowUp || question.answerOverridden) {
    return true;
  }
  return isPremiumUser();
};

const formatEntitlementDate = (isoString) => {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
};

const isLifetimePass = (isoString) => {
  if (!isoString) return false;
  const expiresMs = Date.parse(isoString);
  return Number.isFinite(expiresMs) && expiresMs - Date.now() > 50 * 365 * ONE_DAY_MS;
};

const applyPremiumAnswersToBanks = (answersMap) => {
  if (!answersMap || typeof answersMap !== "object") return;
  Object.values(questionBanksByRole).flat().forEach((question) => {
    const key = `${question.roleId || "process"}:${question.id}`;
    const entry = answersMap[key];
    if (!entry) return;
    if (typeof entry.question === "string" && entry.question) {
      question.text = entry.question;
      question.questionMasked = false;
    }
    if (Array.isArray(entry.keywords)) {
      question.keywords = [...entry.keywords];
    }
    if (typeof entry.answer === "string" && entry.answer) {
      question.answer = entry.answer;
    }
    if (typeof entry.shortAnswer === "string" && entry.shortAnswer) {
      question.shortAnswer = entry.shortAnswer;
    }
    if (typeof entry.recommendedAnswer === "string" && entry.recommendedAnswer) {
      question.recommendedAnswer = entry.recommendedAnswer;
    }
    if (typeof entry.avoidAnswer === "string" && entry.avoidAnswer) {
      question.avoidAnswer = entry.avoidAnswer;
    }
  });
  state.entitlement.premiumUnlocked = true;
};

const restoreFreeAnswersInBanks = () => {
  Object.values(questionBanksByRole).flat().forEach((question) => {
    const key = `${question.roleId || "process"}:${question.id}`;
    const snapshot = initialFreeAnswersByKey.get(key);
    if (!snapshot) return;
    question.text = snapshot.text;
    question.keywords = [...snapshot.keywords];
    question.questionMasked = snapshot.questionMasked;
    question.answer = snapshot.answer;
    question.shortAnswer = snapshot.shortAnswer;
    question.recommendedAnswer = snapshot.recommendedAnswer;
    question.avoidAnswer = snapshot.avoidAnswer;
  });
};

const resetEntitlementState = () => {
  restoreFreeAnswersInBanks();
  state.entitlement.loaded = false;
  state.entitlement.configured = true;
  state.entitlement.isPremium = false;
  state.entitlement.isEarlyMember = false;
  state.entitlement.plan = "free";
  state.entitlement.passExpiresAt = null;
  state.entitlement.aiCredits = 0;
  state.entitlement.premiumUnlocked = false;
  state.entitlement.loading = false;
  renderEntitlementUi();
  renderActiveAnswerScriptView();
};

const EARLY_MEMBER_SEEN_PREFIX = "banmyeonppu_early_member_seen_v1:";

const showEarlyMemberModal = () => {
  if (!elements.earlyMemberModal) return;
  hideLoginNudge();
  elements.earlyMemberModal.classList.add("open");
  elements.earlyMemberModal.setAttribute("aria-hidden", "false");
  renderIcons();
};

const hideEarlyMemberModal = ({ markSeen = true } = {}) => {
  if (markSeen && state.auth.user?.id) {
    try {
      localStorage.setItem(`${EARLY_MEMBER_SEEN_PREFIX}${state.auth.user.id}`, "1");
    } catch (error) {
      // Ignore storage restrictions.
    }
  }
  if (!elements.earlyMemberModal) return;
  elements.earlyMemberModal.classList.remove("open");
  elements.earlyMemberModal.setAttribute("aria-hidden", "true");
};

const maybeShowEarlyMemberModal = () => {
  const userId = state.auth.user?.id;
  if (!userId || !state.entitlement.isEarlyMember || !elements.earlyMemberModal) return;
  if (isInterviewOpen() || document.querySelector(".exit-modal.open")) return;
  try {
    if (localStorage.getItem(`${EARLY_MEMBER_SEEN_PREFIX}${userId}`) === "1") return;
  } catch (error) {
    return;
  }
  showEarlyMemberModal();
};

const renderEntitlementUi = () => {
  const signedIn = Boolean(state.auth.user);
  const isPass = Boolean(state.entitlement.isPremium);
  const isEarly = isPass && Boolean(state.entitlement.isEarlyMember);
  const isLifetime = isPass && isLifetimePass(state.entitlement.passExpiresAt);
  const expiryText = formatEntitlementDate(state.entitlement.passExpiresAt);
  const planShortLabel = isEarly
    ? "초기 멤버 · 평생 무료"
    : isPass
      ? (isLifetime ? "반면뿌 패밀리 · 평생" : expiryText ? `반면뿌 패밀리 · ${expiryText}까지` : "반면뿌 패밀리")
      : "무료 회원";
  if (elements.accountMenuPlan) {
    elements.accountMenuPlan.textContent = planShortLabel;
    elements.accountMenuPlan.classList.toggle("pass", isPass);
  }
  if (elements.entitlementPlanBadge) {
    elements.entitlementPlanBadge.textContent = isEarly
      ? "초기 멤버 · 평생 무료"
      : isPass
        ? (isLifetime ? "반면뿌 패밀리 · 평생" : "반면뿌 패밀리")
        : "무료 회원";
    elements.entitlementPlanBadge.classList.toggle("pass", isPass);
  }
  if (elements.entitlementExpiryText) {
    if (isPass) {
      elements.entitlementExpiryText.hidden = false;
      elements.entitlementExpiryText.textContent = isEarly
        ? "반면뿌 초기에 함께해 주신 감사의 뜻으로 전 직무 449문항 · 2분 스크립트 · PDF 내보내기를 평생 무료로 이용하실 수 있습니다."
        : isLifetime
          ? "기간 제한 없이 전 직무 449문항 · 2분 스크립트 · PDF 내보내기를 이용할 수 있습니다."
          : expiryText
            ? `${expiryText}까지 전 직무 449문항 · 2분 스크립트 · PDF 내보내기를 이용할 수 있습니다.`
            : "기간 제한 없이 모든 기능을 이용할 수 있습니다.";
    } else {
      elements.entitlementExpiryText.textContent = "";
      elements.entitlementExpiryText.hidden = true;
    }
  }
  if (elements.entitlementCreditsText) {
    elements.entitlementCreditsText.textContent = `${Number(state.entitlement.aiCredits) || 0}회`;
  }
  if (elements.couponRedeemForm) {
    elements.couponRedeemForm.hidden = !signedIn;
  }
  if (elements.entitlementGuestActions) {
    elements.entitlementGuestActions.hidden = signedIn;
  }
  syncMockAiCreditUi();
};

const setCouponStatus = (message = "", tone = "muted") => {
  if (!elements.couponRedeemStatus) return;
  elements.couponRedeemStatus.textContent = message;
  elements.couponRedeemStatus.dataset.tone = tone;
};

const formatKrw = (amount) => `${Number(amount || 0).toLocaleString("ko-KR")}원`;

const getPricingConfig = () => window.BANMYEONPPU_PRICING_CONFIG || {
  earlyBirdLabel: "반면뿌 패밀리 · 평생 이용",
  modalTitle: "커피 한 잔으로 반면뿌의 모든 기능을 사용해보세요",
  plans: [
    {
      id: "family-lifetime",
      kind: "family",
      name: "반면뿌 패밀리",
      badge: "평생 이용",
      durationLabel: "평생 이용 + 프리미엄 AI 면접 5회 응시권 + 분석 리포트",
      subtitle: "딱 한 번 결제",
      price: 4900,
      aiCredits: 5,
      ctaLabel: "반면뿌 패밀리 4,900원 시작하기",
      features: [
        "전 직무 449문항 · 40초/2분 모범 답안 평생 열람",
        "인성 면접 권장·피해야 할 답변 전체 공개",
        "MY 면접 세트 무제한 생성 & 면접장용 PDF 출력",
        "AI 음성 모의면접 응시권 5회 기본 포함",
      ],
      checkoutUrl: "https://www.latpeed.com/products/UlXyY",
    },
    {
      id: "ai-pack-5",
      kind: "addon",
      name: "AI 면접 응시권 5회",
      badge: "추가 충전",
      durationLabel: "유효기간 없음 · 1회 580원",
      subtitle: "기본 5회 소진 후 추가 연습용",
      price: 2900,
      aiCredits: 5,
      ctaLabel: "AI 면접 응시권 5회 2,900원 충전하기",
      features: [
        "AI 음성 모의면접 응시권 5회 즉시 충전",
        "답변 전사 · 항목별 점수 · 문장별 첨삭 · 예상 꼬리질문",
        "무음·인식 오류 시 응시권 자동 복구",
        "반면뿌 패밀리 · 무료 회원 모두 코드 등록 가능",
      ],
      checkoutUrl: "https://www.latpeed.com/products/UlXyY",
    },
  ],
  fallbackCheckoutUrl: "https://www.latpeed.com/products/UlXyY",
};

const getPricingPlans = () => {
  const config = getPricingConfig();
  return Array.isArray(config.plans) ? config.plans : [];
};

const getSelectedPricingPlan = () => {
  const plans = getPricingPlans();
  return plans.find((plan) => plan.id === state.entitlement.selectedPlanId) || plans[0] || null;
};

const renderPricingPlans = () => {
  const config = getPricingConfig();
  const plans = getPricingPlans();
  const selected = getSelectedPricingPlan();
  if (elements.entitlementEyebrow && config.earlyBirdLabel) {
    elements.entitlementEyebrow.textContent = config.earlyBirdLabel;
  }
  if (elements.entitlementTitle && config.modalTitle) {
    elements.entitlementTitle.textContent = config.modalTitle;
  }
  if (elements.entitlementPlanGrid) {
    elements.entitlementPlanGrid.innerHTML = plans
      .map((plan) => {
        const active = selected && plan.id === selected.id;
        const discount = plan.originalPrice > plan.price
          ? Math.round((1 - plan.price / plan.originalPrice) * 100)
          : 0;
        return `
          <button class="entitlement-plan-card ${active ? "active" : ""}" type="button" role="radio" aria-checked="${active}" data-select-plan="${escapeHtml(plan.id)}">
            <div class="plan-card-top">
              <span class="plan-name">${escapeHtml(plan.name)}</span>
              ${plan.badge ? `<span class="plan-badge ${plan.kind === "addon" ? "is-addon" : ""}">${escapeHtml(plan.badge)}</span>` : ""}
            </div>
            <div class="plan-price-row">
              ${discount > 0 ? `<em class="plan-discount">${discount}%</em>` : ""}
              <strong>${formatKrw(plan.price)}</strong>
              ${plan.originalPrice > plan.price ? `<del>${formatKrw(plan.originalPrice)}</del>` : ""}
            </div>
            <span class="plan-meta">${escapeHtml(plan.durationLabel || "")}</span>
            ${plan.subtitle ? `<span class="plan-subtitle">${escapeHtml(plan.subtitle)}</span>` : ""}
          </button>
        `;
      })
      .join("");
  }
  if (elements.entitlementCompareTable && selected) {
    const features = Array.isArray(selected.features) ? selected.features : [];
    const isAddon = selected.kind === "addon";
    const noteText = isAddon
      ? "기존 보유 응시권에 5회가 누적 충전됩니다."
      : "딱 한 번 4,900원 · 기간 제한 없는 평생 이용";
    elements.entitlementCompareTable.innerHTML = `
      <div class="entitlement-feature-panel ${isAddon ? "is-addon" : ""}" aria-label="${escapeHtml(selected.name)} 포함 혜택">
        <div class="entitlement-feature-head">
          <strong>${escapeHtml(selected.name)} 포함 혜택</strong>
          <span class="entitlement-feature-pill">${isAddon ? "AI 응시권 +5회" : "평생 이용 + AI 5회"}</span>
        </div>
        <ul class="entitlement-feature-list">
          ${features.map((item) => `<li><span class="compare-check" aria-hidden="true">✓</span><span>${escapeHtml(item)}</span></li>`).join("")}
        </ul>
        <p class="entitlement-feature-note">${escapeHtml(noteText)}</p>
      </div>
    `;
  }
  if (elements.entitlementBuyButton && selected) {
    const label = elements.entitlementBuyButton.querySelector("span");
    const buyText = selected.ctaLabel || `${selected.name} ${formatKrw(selected.price)} 구매하기`;
    if (label) {
      label.textContent = buyText;
    } else {
      elements.entitlementBuyButton.textContent = buyText;
    }
  }
};

const handleEntitlementBuyClick = () => {
  const config = getPricingConfig();
  const plan = getSelectedPricingPlan();
  if (!plan) return;
  const checkoutUrl = String(plan.checkoutUrl || config.fallbackCheckoutUrl || "").trim();
  trackEvent("checkout_click", {
    plan_id: plan.id,
    price: Number(plan.price) || 0,
    has_checkout_url: checkoutUrl ? 1 : 0,
    signed_in: state.auth.user ? 1 : 0,
  });

  if (checkoutUrl) {
    window.open(checkoutUrl, "_blank", "noopener,noreferrer");
    if (elements.couponRedeemDetails) {
      elements.couponRedeemDetails.open = true;
    }
    setCouponStatus("결제 완료 후 받은 쿠폰 코드를 아래에 입력하면 즉시 활성화됩니다.", "muted");
    return;
  }

  if (elements.couponRedeemDetails) {
    elements.couponRedeemDetails.open = true;
  }
  setCouponStatus("현재 결제 페이지를 준비 중입니다. 이미 쿠폰 코드가 있다면 아래에 입력해주세요.", "muted");
};

const showEntitlementModal = (reason = "", options = {}) => {
  if (!elements.entitlementModal) return;
  const plans = getPricingPlans();
  if (options.defaultPlanId && plans.some((plan) => plan.id === options.defaultPlanId)) {
    state.entitlement.selectedPlanId = options.defaultPlanId;
  } else if (state.entitlement.isPremium && plans.some((plan) => plan.id === "ai-pack-5")) {
    state.entitlement.selectedPlanId = "ai-pack-5";
  } else if (!plans.some((plan) => plan.id === state.entitlement.selectedPlanId)) {
    state.entitlement.selectedPlanId = plans[0]?.id || "family-lifetime";
  }
  if (elements.entitlementReason) {
    elements.entitlementReason.textContent = reason || "";
    elements.entitlementReason.hidden = !reason;
  }
  if (elements.couponRedeemDetails) {
    elements.couponRedeemDetails.open = Boolean(options.openCoupon);
  }
  setCouponStatus("");
  renderEntitlementUi();
  renderPricingPlans();
  elements.entitlementModal.classList.add("open");
  elements.entitlementModal.setAttribute("aria-hidden", "false");
  renderIcons();
  if (options.openCoupon && state.auth.user && elements.couponCodeInput) {
    window.setTimeout(() => elements.couponCodeInput.focus(), 0);
  }
  trackEvent("paywall_modal_open", { reason: reason ? reason.slice(0, 80) : "manual", signed_in: state.auth.user ? 1 : 0 });
};

const hideEntitlementModal = () => {
  if (!elements.entitlementModal) return;
  elements.entitlementModal.classList.remove("open");
  elements.entitlementModal.setAttribute("aria-hidden", "true");
};

const fetchEntitlementAndUnlock = async ({ force = false } = {}) => {
  const token = state.auth.session?.access_token;
  if (!state.auth.user || !token) return;
  if (state.entitlement.loading) return;
  if (state.entitlement.loaded && !force) return;
  state.entitlement.loading = true;
  try {
    const response = await fetch("/api/entitlements", {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      state.entitlement.loaded = true;
      return;
    }
    const data = await response.json().catch(() => null);
    if (!data?.ok) {
      state.entitlement.loaded = true;
      return;
    }
    state.entitlement.configured = data.configured !== false;
    state.entitlement.isPremium = Boolean(data.isPremium);
    state.entitlement.isEarlyMember = Boolean(data.isEarlyMember);
    state.entitlement.plan = data.plan || "free";
    state.entitlement.passExpiresAt = data.passExpiresAt || null;
    state.entitlement.aiCredits = Number(data.aiCredits) || 0;
    state.entitlement.loaded = true;

    if (state.entitlement.isPremium) {
      const premiumRes = await fetch("/api/premium-questions", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (premiumRes.ok) {
        const premiumData = await premiumRes.json().catch(() => null);
        if (premiumData?.ok && premiumData.answers) {
          applyPremiumAnswersToBanks(premiumData.answers);
        }
      }
    } else {
      restoreFreeAnswersInBanks();
      state.entitlement.premiumUnlocked = false;
    }

    renderEntitlementUi();
    renderActiveAnswerScriptView();
    loadAiEvaluationReports({ force: true });
    maybeShowEarlyMemberModal();
  } catch (error) {
    console.warn("Entitlement fetch failed:", error);
  } finally {
    state.entitlement.loading = false;
  }
};

const redeemCoupon = async (event) => {
  event.preventDefault();
  if (state.entitlement.redeeming) return;
  if (!state.auth.user || !state.auth.session?.access_token) {
    hideEntitlementModal();
    showAuthModal();
    setAuthStatus("쿠폰을 등록하려면 먼저 로그인해주세요.", "warning");
    return;
  }
  const code = String(elements.couponCodeInput?.value || "").replace(/\s+/g, "").toUpperCase();
  if (!code) {
    setCouponStatus("쿠폰 코드를 입력해주세요.", "warning");
    elements.couponCodeInput?.focus();
    return;
  }
  state.entitlement.redeeming = true;
  if (elements.couponRedeemButton) elements.couponRedeemButton.disabled = true;
  setCouponStatus("쿠폰을 확인하는 중입니다...", "muted");
  try {
    const response = await fetch("/api/redeem-coupon", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${state.auth.session.access_token}`,
      },
      body: JSON.stringify({ code }),
    });
    const data = await response.json().catch(() => ({ ok: false, message: "응답을 처리할 수 없습니다." }));
    if (!response.ok || !data?.ok) {
      setCouponStatus(data?.message || "쿠폰 등록에 실패했습니다.", "warning");
      return;
    }
    if (elements.couponCodeInput) elements.couponCodeInput.value = "";
    await fetchEntitlementAndUnlock({ force: true });
    setCouponStatus(data.message || "쿠폰이 등록되었습니다! 모든 혜택이 열렸습니다.", "success");
    trackEvent("coupon_redeem_success", {
      pass_days: Number(data.passDaysGranted) || 0,
      ai_credits: Number(data.aiCreditsGranted) || 0,
    });
  } catch (error) {
    setCouponStatus("네트워크 오류로 쿠폰 등록에 실패했습니다. 잠시 후 다시 시도해주세요.", "warning");
  } finally {
    state.entitlement.redeeming = false;
    if (elements.couponRedeemButton) elements.couponRedeemButton.disabled = false;
  }
};

const LOCK_ICON_BADGE_HTML = `<span class="bank-lock-icon" title="반면뿌 패밀리 전용 문항" aria-label="반면뿌 패밀리 전용 문항"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2.5"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg></span>`;

const renderPremiumLockCard = ({ title, description, reason }) => `
  <div class="premium-lock-card">
    <div class="premium-lock-copy">
      <span class="bank-lock-badge">반면뿌 패밀리</span>
      <strong>${escapeHtml(title)}</strong>
      <p>${escapeHtml(description)}</p>
    </div>
    <button class="black-button" type="button" data-open-entitlement-modal="${escapeHtml(reason || title)}">
      커피 한 잔(4,900원)으로 전체 열기
    </button>
  </div>
`;

const applyAuthSession = (session) => {
  const previousUserId = state.auth.user?.id || "";
  state.auth.session = session || null;
  state.auth.user = session?.user || null;
  const nextUserId = state.auth.user?.id || "";
  if (previousUserId !== nextUserId) {
    state.myInterview.remoteLoaded = false;
    if (!nextUserId) {
      resetEntitlementState();
      state.aiReports = [];
      state.aiReportsLoaded = false;
      renderAiEvaluationHistory();
    } else {
      state.entitlement.loaded = false;
      state.aiReportsLoaded = false;
    }
    state.myInterview.syncPending = false;
    state.myInterview.syncInProgress = false;
    if (state.myInterview.syncTimerId) {
      window.clearTimeout(state.myInterview.syncTimerId);
      state.myInterview.syncTimerId = null;
    }
  }
  renderAuthUi();
  if (!state.auth.user && elements.myInterviewView?.classList.contains("active")) {
    setView("landing", { replaceRoute: true });
    showAuthModal();
    setAuthStatus("MY 면접은 로그인 후 사용할 수 있습니다. 로그인하면 면접 세트와 북마크를 저장할 수 있습니다.", "warning");
  }
};

const setAuthStatus = (message = "", tone = "muted") => {
  if (!elements.authStatus) return;
  elements.authStatus.textContent = message;
  elements.authStatus.dataset.tone = tone;
};

const reportAuthSyncError = (context, error) => {
  const message = error?.message || "알 수 없는 동기화 오류";
  state.auth.lastSyncError = message;
  console.warn(`Question progress sync failed: ${context}`, error);
  if (elements.authModal?.classList.contains("open")) {
    setAuthStatus(`학습 진도 동기화 실패: ${message}`, "warning");
  }
};

const isLoginNudgeDismissed = () => {
  try {
    return sessionStorage.getItem(LOGIN_NUDGE_DISMISSED_KEY) === "1";
  } catch (error) {
    return false;
  }
};

const hideLoginNudge = ({ dismiss = false } = {}) => {
  if (state.auth.loginNudgeTimerId) {
    window.clearTimeout(state.auth.loginNudgeTimerId);
    state.auth.loginNudgeTimerId = null;
  }
  if (dismiss) {
    try {
      sessionStorage.setItem(LOGIN_NUDGE_DISMISSED_KEY, "1");
    } catch (error) {
      // Ignore storage restrictions.
    }
  }
  if (!elements.loginNudge) return;
  elements.loginNudge.classList.remove("visible");
  elements.loginNudge.hidden = true;
};

const scheduleLoginNudge = () => {
  if (state.auth.loginNudgeTimerId) {
    window.clearTimeout(state.auth.loginNudgeTimerId);
    state.auth.loginNudgeTimerId = null;
  }
  if (!elements.loginNudge || state.auth.user || isAiAdminUnlocked() || isLoginNudgeDismissed()) return;
  state.auth.loginNudgeTimerId = window.setTimeout(() => {
    state.auth.loginNudgeTimerId = null;
    if (
      !elements.loginNudge ||
      state.auth.user ||
      isAiAdminUnlocked() ||
      isLoginNudgeDismissed() ||
      isInterviewOpen() ||
      document.querySelector(".exit-modal.open")
    ) {
      return;
    }
    elements.loginNudge.hidden = false;
    window.requestAnimationFrame(() => {
      if (!elements.loginNudge.hidden) {
        elements.loginNudge.classList.add("visible");
      }
    });
  }, 1000);
};

const renderAuthUi = () => {
  if (!elements.authButtonLabel) return;

  const signedIn = Boolean(state.auth.user);
  if (signedIn) {
    hideLoginNudge();
  }
  const email = state.auth.user?.email || "";
  elements.authButton.classList.toggle("signed-in", signedIn);
  elements.authButton.setAttribute("aria-label", signedIn ? `${email} 계정 메뉴` : "로그인");
  elements.authButton.setAttribute("aria-haspopup", signedIn ? "menu" : "dialog");
  elements.authButton.setAttribute("aria-expanded", elements.accountMenu?.classList.contains("open") ? "true" : "false");
  elements.authButtonLabel.hidden = signedIn;
  elements.authButtonLabel.textContent = signedIn ? "" : "로그인";
  if (elements.accountMenuEmail) {
    elements.accountMenuEmail.textContent = email || "-";
  }
  if (elements.mobileMenuEmail) {
    elements.mobileMenuEmail.textContent = signedIn ? email : "로그인이 필요합니다";
  }
  if (elements.mobileMenuAuthButton) {
    elements.mobileMenuAuthButton.hidden = signedIn;
    elements.mobileMenuAuthButton.style.display = signedIn ? "none" : "";
    elements.mobileMenuAuthButton.setAttribute("aria-hidden", String(signedIn));
    elements.mobileMenuAuthButton.tabIndex = signedIn ? -1 : 0;
    elements.mobileMenuAuthButton.textContent = "로그인";
  }
  if (elements.mobileMenuLogoutButton) {
    elements.mobileMenuLogoutButton.hidden = !signedIn;
  }
  if (!signedIn) {
    hideAccountMenu();
  }

  if (elements.authSignedOutPanel && elements.authSignedInPanel) {
    elements.authSignedOutPanel.hidden = signedIn;
    elements.authSignedInPanel.hidden = !signedIn;
  }

  if (elements.authUserEmail) {
    elements.authUserEmail.textContent = email || "-";
  }

  if (elements.myPageView?.classList.contains("active")) {
    renderMyPage();
  }

  const configured = Boolean(state.auth.client);
  [elements.magicLinkButton, elements.googleLoginButton].forEach((button) => {
    if (button) {
      button.disabled = state.auth.loading || signedIn || !configured;
    }
  });

  if (!configured && elements.authModal?.classList.contains("open")) {
    setAuthStatus("Supabase 설정이 필요합니다. Cloudflare 환경변수에 SUPABASE_URL, SUPABASE_ANON_KEY를 넣으면 활성화됩니다.", "warning");
  }
};

const initAuth = async () => {
  state.auth.config = await loadAuthConfig();
  const { supabaseUrl, supabaseAnonKey } = state.auth.config;

  if (!supabaseUrl || !supabaseAnonKey) {
    state.auth.ready = false;
    renderAuthUi();
    scheduleLoginNudge();
    return;
  }

  const createClient = authClientFactory();
  if (!createClient) {
    state.auth.ready = false;
    renderAuthUi();
    scheduleLoginNudge();
    setAuthStatus("로그인 라이브러리를 불러오지 못했습니다. 네트워크 상태를 확인해주세요.", "warning");
    return;
  }

  state.auth.client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  try {
    const callbackError = readAuthCallbackError();
    const { data } = await state.auth.client.auth.getSession();
    applyAuthSession(data?.session || null);
    if (callbackError && !data?.session) {
      showAuthModal();
      setAuthStatus(`Google 로그인 실패: ${callbackError}`, "warning");
    }
    if (callbackError || data?.session) {
      clearAuthCallbackFragments();
    }
    if (data?.session) {
      fetchEntitlementAndUnlock({ force: true }).catch(() => {});
      syncAccountData({ silent: true }).catch((error) => {
        reportAuthSyncError("initial account sync", error);
      });
    }
    state.auth.client.auth.onAuthStateChange((event, session) => {
      applyAuthSession(session);
      if (event === "SIGNED_IN") {
        setAuthStatus("로그인되었습니다.", "success");
        fetchEntitlementAndUnlock({ force: true }).catch(() => {});
        syncAccountData().catch((error) => {
          reportAuthSyncError("sign in account sync", error);
          setAuthStatus("학습 진도 동기화에 실패했습니다. 잠시 후 다시 시도해주세요.", "warning");
        });
      }
      if (event === "SIGNED_OUT") {
        setAuthStatus("로그아웃되었습니다.", "muted");
      }
    });
    state.auth.ready = true;
  } catch (error) {
    state.auth.ready = false;
    setAuthStatus("로그인 상태를 확인하지 못했습니다.", "warning");
  } finally {
    renderAuthUi();
    scheduleLoginNudge();
  }
};

const showAuthModal = () => {
  hideLoginNudge();
  elements.authModal.classList.add("open");
  elements.authModal.setAttribute("aria-hidden", "false");
  if (state.auth.user) {
    setAuthStatus("로그인 상태에서는 학습 진도와 북마크가 동기화됩니다.", "muted");
  } else if (!state.auth.client) {
    setAuthStatus("Supabase 설정이 필요합니다. Cloudflare 환경변수에 SUPABASE_URL, SUPABASE_ANON_KEY를 넣으면 활성화됩니다.", "warning");
  } else {
    setAuthStatus("로그인 링크를 받거나 Google 계정으로 계속할 수 있습니다.", "muted");
  }
  renderAuthUi();
  renderIcons();
  window.setTimeout(() => {
    if (!state.auth.user && state.auth.client) {
      elements.authEmail.focus();
    }
  }, 0);
};

const hideAuthModal = () => {
  elements.authModal.classList.remove("open");
  elements.authModal.setAttribute("aria-hidden", "true");
};

const requireLoginForStudySave = (source = "unknown", action = "save_progress") => {
  if (state.auth.user) return true;

  showAuthModal();
  setAuthStatus("북마크와 학습 진도 저장은 로그인 후 사용할 수 있습니다.", "warning");
  trackEvent("login_required", {
    source,
    action,
  });
  return false;
};

const requireLoginForMyInterview = (source = "unknown") => {
  if (state.auth.user) return true;

  showAuthModal();
  setAuthStatus("MY 면접은 로그인 후 사용할 수 있습니다. 로그인하면 면접 세트와 북마크를 저장할 수 있습니다.", "warning");
  trackEvent("login_required", {
    source,
    action: "open_my_interview",
  });
  return false;
};

const setAuthLoading = (loading) => {
  state.auth.loading = loading;
  renderAuthUi();
};

const sendMagicLink = async (event) => {
  event.preventDefault();
  if (!state.auth.client || state.auth.loading) return;

  const email = elements.authEmail.value.trim();
  if (!EMAIL_PATTERN.test(email)) {
    setAuthStatus("이메일을 정확히 입력해주세요.", "warning");
    return;
  }

  setAuthLoading(true);
  setAuthStatus("로그인 링크를 보내는 중입니다.", "muted");

  try {
    const redirectTo = authRedirectUrl();
    const { error } = await state.auth.client.auth.signInWithOtp({
      email,
      options: redirectTo ? { emailRedirectTo: redirectTo } : undefined,
    });
    if (error) throw error;
    setAuthStatus("로그인 링크를 보냈습니다. 메일함을 확인해주세요.", "success");
    trackEvent("auth_magic_link_request", { method: "magic_link" });
  } catch (error) {
    setAuthStatus(error.message || "로그인 링크 전송에 실패했습니다.", "warning");
  } finally {
    setAuthLoading(false);
  }
};

const signInWithGoogle = async () => {
  if (!state.auth.client || state.auth.loading) return;
  setAuthLoading(true);
  setAuthStatus("Google 로그인으로 이동합니다.", "muted");

  try {
    const redirectTo = authRedirectUrl();
    const { error } = await state.auth.client.auth.signInWithOAuth({
      provider: "google",
      options: {
        ...(redirectTo ? { redirectTo } : {}),
        queryParams: {
          prompt: "select_account",
        },
      },
    });
    if (error) throw error;
    trackEvent("auth_oauth_start", { provider: "google" });
  } catch (error) {
    setAuthStatus(error.message || "Google 로그인 시작에 실패했습니다.", "warning");
    setAuthLoading(false);
  }
};

const signOut = async () => {
  hideAccountMenu();
  if (!state.auth.client || state.auth.loading) return;
  setAuthLoading(true);

  try {
    const { error } = await state.auth.client.auth.signOut();
    if (error) throw error;
    applyAuthSession(null);
    setAuthStatus("로그아웃되었습니다.", "muted");
    trackEvent("auth_sign_out");
  } catch (error) {
    setAuthStatus(error.message || "로그아웃에 실패했습니다.", "warning");
  } finally {
    setAuthLoading(false);
  }
};

const allQuestionBankQuestions = () => Object.values(questionBanksByRole).flat();

const progressRowForQuestion = (question) => {
  if (!state.auth.user || !question) return null;
  const studyState = getQuestionStudyState(question);
  const hasProgress = studyState.bookmarked || studyState.status;
  if (!hasProgress) return null;

  return {
    user_id: state.auth.user.id,
    role_id: questionRoleId(question),
    question_id: String(question.id),
    bookmarked: Boolean(studyState.bookmarked),
    status: studyState.status || null,
    updated_at: new Date(studyState.updatedAt || Date.now()).toISOString(),
  };
};

const syncReportBookmarkButtons = () => {
  let changed = false;
  $$("[data-report-bookmark]").forEach((button) => {
    const qId = button.dataset.reportBookmark;
    const roleId = button.dataset.reportRole || state.questionBank.role;
    const question = questionBankQuestionById(qId, roleId);
    if (!question) return;
    const saved = isQuestionSavedToLibrary(question);
    const label = saved ? "저장됨" : "MY 면접 담기";
    const title = saved ? "MY 면접에 저장됨 (클릭해 세트 변경)" : "MY 면접에 담기";
    const prevSaved = button.classList.contains("active");
    button.classList.toggle("active", saved);
    button.setAttribute("aria-pressed", String(saved));
    button.setAttribute("title", title);
    const textEl = button.querySelector("span");
    if (textEl && textEl.textContent !== label) {
      textEl.textContent = label;
    }
    const iconEl = button.querySelector("[data-lucide], svg");
    const desiredIcon = saved ? "bookmark-check" : "bookmark";
    if (iconEl && (prevSaved !== saved || iconEl.getAttribute("data-lucide") !== desiredIcon)) {
      const nextIcon = document.createElement("i");
      nextIcon.setAttribute("data-lucide", desiredIcon);
      iconEl.replaceWith(nextIcon);
      changed = true;
    }
  });
  if (changed) {
    renderIcons();
  }
};

const renderStudyProgressSurfaces = () => {
  if (elements.questionBankView?.classList.contains("active")) {
    renderQuestionBank();
  }
  if (elements.quickPracticeView?.classList.contains("active")) {
    renderQuickPractice();
  }
  if (elements.myPageView?.classList.contains("active")) {
    renderMyPage();
  }
  if (elements.myInterviewView?.classList.contains("active")) {
    renderMyInterview();
  }
  syncReportBookmarkButtons();
};

const syncUserProfile = async () => {
  if (!state.auth.client || !state.auth.user) return;
  const { error } = await state.auth.client.from("profiles").upsert(
    {
      id: state.auth.user.id,
      email: state.auth.user.email || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  if (error) throw error;
};

const syncQuestionProgress = async (question) => {
  if (!state.auth.client || !state.auth.user || !question) return;

  const row = progressRowForQuestion(question);
  const query = state.auth.client
    .from("question_progress")
    .delete()
    .eq("user_id", state.auth.user.id)
    .eq("role_id", questionRoleId(question))
    .eq("question_id", String(question.id));

  if (!row) {
    const { error } = await query;
    if (error) throw error;
    return;
  }

  const { error } = await state.auth.client
    .from("question_progress")
    .upsert(row, { onConflict: "user_id,role_id,question_id" });
  if (error) throw error;
};

const syncAccountData = async ({ silent = false } = {}) => {
  if (!state.auth.client || !state.auth.user || state.auth.progressSyncing) return;
  state.auth.progressSyncing = true;
  if (!silent) {
    setAuthStatus("학습 진도를 동기화하는 중입니다.", "muted");
  }

  try {
    await syncUserProfile();
    const { data, error } = await state.auth.client
      .from("question_progress")
      .select("role_id,question_id,bookmarked,status,updated_at");
    if (error) throw error;

    const remoteByKey = new Map(
      (data || []).map((row) => [`${row.role_id}:${row.question_id}`, row]),
    );
    const rowsToUpsert = [];
    let localChanged = false;

    allQuestionBankQuestions().forEach((question) => {
      const key = progressKey(question);
      const localState = getQuestionStudyState(question);
      const localHasProgress = localState.bookmarked || localState.status;
      const remote = remoteByKey.get(key);
      const remoteHasProgress = Boolean(remote && (remote.bookmarked || remote.status));
      const localUpdatedAt = Number(localState.updatedAt) || 0;
      const remoteUpdatedAt = Date.parse(remote?.updated_at || "") || 0;

      if (remoteHasProgress && (!localHasProgress || remoteUpdatedAt > localUpdatedAt)) {
        state.studyProgress[key] = {
          bookmarked: Boolean(remote.bookmarked),
          status: remote.status === "known" || remote.status === "confused" ? remote.status : null,
          updatedAt: remoteUpdatedAt || Date.now(),
        };
        localChanged = true;
        return;
      }

      if (localHasProgress && (!remoteHasProgress || localUpdatedAt >= remoteUpdatedAt)) {
        const row = progressRowForQuestion(question);
        if (row) rowsToUpsert.push(row);
      }
    });

    if (localChanged) {
      writeStudyProgress();
      renderStudyProgressSurfaces();
    }

    if (rowsToUpsert.length) {
      const { error: upsertError } = await state.auth.client
        .from("question_progress")
        .upsert(rowsToUpsert, { onConflict: "user_id,role_id,question_id" });
      if (upsertError) throw upsertError;
    }

    let myInterviewSyncFailed = false;
    try {
      await syncMyInterviewSetsFromRemote();
    } catch (error) {
      myInterviewSyncFailed = true;
      reportAuthSyncError("my interview set account sync", error);
      if (!silent) {
        setAuthStatus("학습 진도는 동기화했지만 MY 면접 세트 동기화에 실패했습니다.", "warning");
      }
    }

    if (!silent && !myInterviewSyncFailed) {
      setAuthStatus("학습 진도 동기화가 완료되었습니다.", "success");
    }
  } finally {
    state.auth.progressSyncing = false;
    renderAuthUi();
  }
};

const submitFeedback = async () => {
  if (state.feedbackSubmitting) return;
  if (!state.feedbackRating) {
    elements.feedbackStatus.textContent = "별점을 먼저 선택해주세요.";
    return;
  }

  const contactError = validateFeedbackContact();
  if (contactError) {
    elements.feedbackStatus.textContent = contactError;
    return;
  }

  setFeedbackSubmitting(true);
  elements.feedbackStatus.textContent = "피드백을 보내는 중입니다.";
  const payload = buildFeedbackPayload();

  try {
    await postFeedbackPayload(payload);
    flushQueuedFeedback().catch(() => {});
    elements.feedbackStatus.textContent = "소중한 의견 감사합니다. 더 나은 서비스로 다듬어볼게요.";
    window.setTimeout(hideFeedbackModal, 900);
  } catch (error) {
    queueFeedbackPayload(payload);
    elements.feedbackStatus.textContent =
      "서버 저장소 연결이 불안정해 이 브라우저에 임시 저장했습니다. 연결이 복구되면 자동으로 다시 전송됩니다.";
    window.setTimeout(() => {
      hideFeedbackModal();
      setFeedbackSubmitting(false);
    }, 1300);
  }
};

const sendQuestionReport = async () => {
  const target = state.reportTarget || interviewReportTarget();
  const question = target.question;
  if (!question) return;
  const reportText = elements.reportText.value.trim() || "신고 내용 미입력";
  const payload = {
    reportText,
    question: {
      number: target.number,
      total: target.total,
      text: question.text,
      answer: question.answer,
      shortAnswer: question.shortAnswer,
      keywords: question.keywords || [],
      category: question.category,
      difficulty: question.difficulty,
      originalIndex: question.originalIndex,
      roleId: question.roleId || target.role,
    },
    context: {
      source: target.source,
      rigor: target.rigor || state.config.rigor,
      phase: target.phase,
      role: target.role,
      path: window.location.pathname,
    },
    client: {
      userAgent: navigator.userAgent,
      language: navigator.language,
      submittedAt: new Date().toISOString(),
    },
  };

  elements.sendReportButton.disabled = true;

  try {
    await postReportPayload(payload);
    flushQueuedReports().catch(() => {});
    elements.reportQuestionPreview.textContent = "신고가 접수되었습니다.";
    window.setTimeout(hideReportModal, 700);
  } catch (error) {
    queueReportPayload(payload);
    elements.reportQuestionPreview.textContent =
      "서버 저장소 연결이 불안정해 이 브라우저에 임시 저장했습니다. 연결이 복구되면 자동으로 다시 전송됩니다.";
    window.setTimeout(hideReportModal, 1300);
  } finally {
    window.setTimeout(() => {
      elements.sendReportButton.disabled = false;
    }, 1300);
  }
};

const showHelpModal = () => {
  elements.helpMessage.innerHTML = elements.developerMessageTemplate.innerHTML;
  elements.helpModal.classList.add("open");
  elements.helpModal.setAttribute("aria-hidden", "false");
  renderIcons();
};

const hideHelpModal = () => {
  if (elements.helpModal.contains(document.activeElement)) {
    document.activeElement.blur();
  }
  elements.helpModal.classList.remove("open");
  elements.helpModal.setAttribute("aria-hidden", "true");
};

const handleHelpBackdropClick = (event) => {
  if (event.target !== elements.helpModal) return;

  const { clientX, clientY } = event;
  hideHelpModal();

  const underlyingElement = document.elementFromPoint(clientX, clientY);
  const clickedStartBtn = underlyingElement?.closest("#startVideoInterview, #startAudioInterview");
  if (clickedStartBtn && !clickedStartBtn.disabled) {
    setCaptureMode(clickedStartBtn.dataset.startCapture || "audio");
    showStartEnvironmentModal();
  }
};

const legalDocuments = {
  privacy: {
    title: "개인정보처리방침",
    template: "privacyTemplate",
  },
  terms: {
    title: "이용약관",
    template: "termsTemplate",
  },
  disclaimer: {
    title: "면책 고지",
    template: "disclaimerTemplate",
  },
};

const showLegalModal = (type) => {
  const documentInfo = legalDocuments[type];
  if (!documentInfo) return;

  elements.legalTitle.textContent = documentInfo.title;
  elements.legalContent.innerHTML = elements[documentInfo.template].innerHTML;
  elements.legalModal.classList.add("open");
  elements.legalModal.setAttribute("aria-hidden", "false");
  renderIcons();
};

const hideLegalModal = () => {
  elements.legalModal.classList.remove("open");
  elements.legalModal.setAttribute("aria-hidden", "true");
};

const getHelpHiddenUntil = () => {
  try {
    return Number(localStorage.getItem(HELP_DISMISS_KEY)) || 0;
  } catch (error) {
    return 0;
  }
};

const shouldShowStartupHelp = () => Date.now() >= getHelpHiddenUntil();

const dismissHelpForToday = () => {
  try {
    localStorage.setItem(HELP_DISMISS_KEY, String(Date.now() + ONE_DAY_MS));
  } catch (error) {
    // localStorage may be unavailable in some privacy modes; closing still works.
  }
  hideHelpModal();
};

const showStartupHelp = () => {
  if (shouldShowStartupHelp()) {
    showHelpModal();
  }
};

const leaveInterview = async () => {
  const nextView = state.pendingView || "home";
  state.pendingView = "home";
  hideExitModal();
  stopTimer();
  await finishRecording();
  stopInterviewMediaStreams();
  setView(nextView);
};

const requestViewChange = (view) => {
  if (view === "my-interview" && !requireLoginForMyInterview("navigation")) {
    return;
  }

  if (isInterviewOpen()) {
    state.pendingView = view;
    showExitModal();
    return;
  }
  setView(view);
};

const selectedLandingRoleLabel = () => LANDING_ROLE_LABELS[state.landing.selectedRole] || "선택한 직무";

const landingRoleCardCaption = (roleId) => {
  const role = questionBankRoleById(roleId);
  if (!role.enabled || role.id !== roleId) return "준비 중";
  const count = questionBankQuestionsForRole(role.id).length;
  return count > 0 ? `${count}개 질문` : "질문 준비";
};

const syncLandingRoleCardCaptions = () => {
  $$(".landing-role-card").forEach((card) => {
    const caption = card.querySelector("span");
    if (!caption) return;
    const roleId = card.dataset.landingRole || "process";
    const role = questionBankRoleById(roleId);
    const available = role.enabled && role.id === roleId;
    caption.textContent = landingRoleCardCaption(roleId);
    caption.classList.toggle("available", available);
  });
};

const showLandingWaitlistModal = () => {
  elements.landingWaitlistTitle.textContent = "준비중인 직무에요.";
  elements.landingWaitlistDescription.textContent = "콘텐츠가 완료되면 이메일로 먼저 알려드릴게요.";
  elements.landingWaitlistStatus.textContent = "";
  elements.landingWaitlistModal.classList.add("open");
  elements.landingWaitlistModal.setAttribute("aria-hidden", "false");
  window.setTimeout(() => elements.landingWaitlistEmail.focus(), 0);
};

const hideLandingWaitlistModal = () => {
  if (state.landing.waitlistSubmitting) return;
  elements.landingWaitlistModal.classList.remove("open");
  elements.landingWaitlistModal.setAttribute("aria-hidden", "true");
};

const setLandingRole = (card) => {
  state.landing.selectedRole = card.dataset.landingRole || "process";
  const selectedRole = questionBankRoleById(state.landing.selectedRole);
  const isEnabled = selectedRole.id === state.landing.selectedRole && selectedRole.enabled;

  $$(".landing-role-card").forEach((item) => {
    const active = item === card;
    item.classList.toggle("active", active);
    item.setAttribute("aria-pressed", String(active));
  });

  elements.landingStartButton.disabled = !isEnabled;
  elements.landingStartButton.setAttribute("aria-disabled", String(!isEnabled));
  elements.landingStartButton.querySelector("span").textContent = isEnabled
    ? "면접 질문 확인하기"
    : "준비 중인 직무입니다";
  elements.landingMockButton.disabled = !isEnabled;
  elements.landingMockButton.setAttribute("aria-disabled", String(!isEnabled));

  if (!isEnabled) {
    showLandingWaitlistModal();
  }

  elements.landingWaitlistStatus.textContent = "";
  trackEvent("landing_role_select", {
    role: state.landing.selectedRole,
    enabled: isEnabled ? 1 : 0,
  });
};

const buildWaitlistPayload = () => ({
  email: elements.landingWaitlistEmail.value.trim(),
  role: state.landing.selectedRole,
  roleLabel: selectedLandingRoleLabel(),
  source: "landing",
  path: window.location.pathname,
  client: {
    userAgent: navigator.userAgent,
    language: navigator.language,
    submittedAt: new Date().toISOString(),
  },
});

const setWaitlistSubmitting = (isSubmitting) => {
  state.landing.waitlistSubmitting = isSubmitting;
  elements.landingWaitlistEmail.disabled = isSubmitting;
  elements.landingWaitlistForm.querySelector("button").disabled = isSubmitting;
};

const submitLandingWaitlist = async (event) => {
  event.preventDefault();
  if (state.landing.waitlistSubmitting) return;

  const payload = buildWaitlistPayload();
  if (!EMAIL_PATTERN.test(payload.email)) {
    elements.landingWaitlistStatus.textContent = "알림을 받을 이메일을 정확히 입력해주세요.";
    return;
  }

  setWaitlistSubmitting(true);
  elements.landingWaitlistStatus.textContent = "오픈 알림을 등록하는 중입니다.";

  try {
    await postWaitlistPayload(payload);
    elements.landingWaitlistStatus.textContent = `${payload.roleLabel} 오픈 알림 신청이 완료되었습니다.`;
    elements.landingWaitlistEmail.value = "";
    trackEvent("waitlist_submit", {
      role: payload.role,
      queued: 0,
    });
  } catch (error) {
    queueWaitlistPayload(payload);
    elements.landingWaitlistStatus.textContent =
      "지금은 서버 연결이 불안정해 임시 저장했습니다. 다음 접속 때 다시 전송을 시도할게요.";
    trackEvent("waitlist_submit", {
      role: payload.role,
      queued: 1,
    });
  } finally {
    setWaitlistSubmitting(false);
  }
};

const markReady = (element, text) => {
  if (!element) return;
  element.textContent = text;
  element.classList.add("ready");
};

const resetCheckBadge = (element, text) => {
  if (!element) return;
  element.textContent = text;
  element.classList.remove("ready");
};

const hasLiveVideoTrack = () => Boolean(state.cameraStream?.getVideoTracks().some((track) => track.readyState === "live"));
const hasLiveAudioTrack = () => Boolean(state.audioStream?.getAudioTracks().some((track) => track.readyState === "live"));

const syncDeviceToggleButtons = () => {
  const hasVideo = hasLiveVideoTrack();
  const hasAudio = hasLiveAudioTrack();

  if (elements.checkCameraButton) {
    elements.checkCameraButton.classList.toggle("is-active", hasVideo);
    elements.checkCameraButton.setAttribute("aria-pressed", String(hasVideo));
    const label = elements.checkCameraButton.querySelector("span");
    if (label) label.textContent = hasVideo ? "카메라 켜짐" : "카메라 켜기";
  }

  [elements.checkMicButton, elements.checkAudioMicButton].forEach((btn) => {
    if (!btn) return;
    btn.classList.toggle("is-active", hasAudio);
    btn.setAttribute("aria-pressed", String(hasAudio));
    const label = btn.querySelector("span");
    if (label) label.textContent = hasAudio ? "마이크 켜짐" : "마이크 켜기";
  });

  elements.checkVoiceMicPulse?.classList.toggle("is-live", hasAudio);
  if (elements.audioCheckStageTitle) {
    elements.audioCheckStageTitle.textContent = hasAudio
      ? "마이크가 연결되었어요"
      : "마이크를 켜고 한두 문장 말해보세요";
  }
};

const startMicMeter = (stream) => {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const audioTrack = stream.getAudioTracks()[0];
  if (!AudioContextClass || !audioTrack) return;

  stopMicMeter();
  const audioContext = new AudioContextClass();
  if (audioContext.state === "suspended") {
    audioContext.resume().catch(() => {});
  }
  state.micAudioContext = audioContext;
  const source = audioContext.createMediaStreamSource(new MediaStream([audioTrack]));
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.72;
  const data = new Uint8Array(analyser.frequencyBinCount);
  source.connect(analyser);

  const VOICE_BANDS = [
    [1, 2], [2, 3], [3, 4], [4, 6],
    [6, 8], [8, 11], [11, 14], [14, 18],
    [18, 23], [23, 29], [29, 36], [36, 44],
  ];
  const BAR_ORDER = [11, 9, 7, 5, 3, 1, 0, 2, 4, 6, 8, 10];

  const tick = () => {
    if (audioTrack.readyState !== "live" || state.micAudioContext !== audioContext) return;
    analyser.getByteFrequencyData(data);
    let voiceSum = 0;
    const voiceEnd = Math.min(data.length - 1, 44);
    for (let bin = 1; bin <= voiceEnd; bin += 1) {
      voiceSum += data[bin] || 0;
    }
    const voiceAvg = voiceEnd >= 1 ? voiceSum / voiceEnd : 0;
    const level = Math.min(100, Math.round((voiceAvg / 255) * 145));
    if (elements.micLevel) {
      elements.micLevel.style.width = `${level}%`;
    }
    if (elements.micStatus) {
      elements.micStatus.textContent = level > 6 ? "마이크 입력이 감지되고 있습니다." : "말을 해보면 입력 레벨이 움직입니다.";
    }
    if (level > 6) {
      markReady(elements.micCheckState, "마이크 감지");
    }
    const shouldDriveInterviewBars = elements.interviewMicBars && state.phase === "answer";
    const shouldDriveCheckBars = elements.checkMicBars && elements.checkView?.classList.contains("active");
    if (shouldDriveInterviewBars || shouldDriveCheckBars) {
      const updateBars = (container) => {
        if (!container) return;
        const bars = container.querySelectorAll("span");
        bars.forEach((bar, i) => {
          const bandIndex = BAR_ORDER[i % BAR_ORDER.length];
          const [start, end] = VOICE_BANDS[bandIndex];
          let bandSum = 0;
          let bandCount = 0;
          for (let bin = start; bin < end && bin < data.length; bin += 1) {
            bandSum += data[bin] || 0;
            bandCount += 1;
          }
          const bandVal = bandCount ? bandSum / bandCount : 0;
          const centerWeight = 0.55 + 0.45 * (1 - Math.abs(i - 5.5) / 5.5);
          const combined = bandVal * 0.72 + voiceAvg * 0.42 * centerWeight;
          const h = Math.max(16, Math.min(100, Math.round((combined / 255) * 145)));
          bar.style.height = `${h}%`;
        });
      };
      if (shouldDriveInterviewBars) {
        updateBars(elements.interviewMicBars);
        if (level <= 4) {
          state.interviewSilentTicks += 1;
          if (state.interviewSilentTicks > 360 && elements.interviewSilentWarning) {
            elements.interviewSilentWarning.hidden = false;
          }
        } else {
          state.interviewSilentTicks = 0;
          if (elements.interviewSilentWarning) {
            elements.interviewSilentWarning.hidden = true;
          }
        }
      }
      if (shouldDriveCheckBars) {
        updateBars(elements.checkMicBars);
      }
    }
    state.micAnimationId = requestAnimationFrame(tick);
  };
  tick();
};

const ensureCameraVideo = async () => {
  if (hasLiveVideoTrack()) return state.cameraStream;
  state.cameraStream = null;

  try {
    state.cameraStream = await navigator.mediaDevices.getUserMedia({ video: true });
    if (elements.cameraPreview) elements.cameraPreview.srcObject = state.cameraStream;
    if (elements.cameraCheckPreview) elements.cameraCheckPreview.srcObject = state.cameraStream;
    elements.webcamPanel?.classList.add("camera-on");
    elements.cameraCheckFrame?.classList.add("camera-on");
    markReady(elements.cameraCheckState, "카메라 정상");
    syncDeviceToggleButtons();
    return state.cameraStream;
  } catch (error) {
    if (elements.cameraPlaceholder) {
      elements.cameraPlaceholder.innerHTML =
        "<strong>카메라 접근이 필요합니다</strong><span>브라우저 권한을 허용하면 영상 녹화 복기 기능을 사용할 수 있습니다.</span>";
    }
    if (elements.cameraCheckPlaceholder) {
      elements.cameraCheckPlaceholder.innerHTML =
        "<strong>카메라 접근이 필요합니다</strong><span>브라우저 권한을 허용한 뒤 다시 시도해주세요.</span>";
    }
    syncDeviceToggleButtons();
    renderIcons();
    throw error;
  }
};

const stopCameraVideo = () => {
  state.cameraStream?.getTracks().forEach((track) => track.stop());
  state.cameraStream = null;
  if (elements.cameraPreview) elements.cameraPreview.srcObject = null;
  if (elements.cameraCheckPreview) elements.cameraCheckPreview.srcObject = null;
  elements.webcamPanel?.classList.remove("camera-on");
  elements.cameraCheckFrame?.classList.remove("camera-on");
  resetCheckBadge(elements.cameraCheckState, "카메라 대기");
  syncDeviceToggleButtons();
};

const toggleCameraDevice = async () => {
  if (hasLiveVideoTrack()) {
    stopCameraVideo();
    return;
  }
  await ensureCameraVideo();
};

const refreshMicDevices = async () => {
  const select = elements.micDeviceSelect;
  if (!select || !navigator.mediaDevices?.enumerateDevices) return;
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const mics = devices.filter((device) => device.kind === "audioinput");
    const prev = state.selectedMicDeviceId || "";
    const options = ['<option value="">기본 마이크 (시스템 설정)</option>'];
    mics.forEach((mic, index) => {
      const label = mic.label || `마이크 ${index + 1}`;
      options.push(`<option value="${escapeHtml(mic.deviceId)}">${escapeHtml(label)}</option>`);
    });
    select.innerHTML = options.join("");
    if (prev && mics.some((mic) => mic.deviceId === prev)) {
      select.value = prev;
    } else {
      state.selectedMicDeviceId = "";
      select.value = "";
    }
  } catch (error) {
    // Ignore device enumeration errors in restricted environments.
  }
};

const ensureAudioStream = async () => {
  if (hasLiveAudioTrack()) {
    startMicMeter(state.audioStream);
    syncDeviceToggleButtons();
    return state.audioStream;
  }
  state.audioStream = null;

  const baseAudioConstraints = {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    sampleRate: 48000,
    channelCount: 1,
  };
  const preferredConstraints = state.selectedMicDeviceId
    ? { ...baseAudioConstraints, deviceId: { exact: state.selectedMicDeviceId } }
    : baseAudioConstraints;

  try {
    try {
      state.audioStream = await navigator.mediaDevices.getUserMedia({ audio: preferredConstraints });
    } catch (innerError) {
      if (state.selectedMicDeviceId && (innerError?.name === "OverconstrainedError" || innerError?.name === "NotFoundError")) {
        state.selectedMicDeviceId = "";
        state.audioStream = await navigator.mediaDevices.getUserMedia({ audio: baseAudioConstraints });
      } else {
        throw innerError;
      }
    }
    markReady(elements.micCheckState, "마이크 감지");
    startMicMeter(state.audioStream);
    syncDeviceToggleButtons();
    refreshMicDevices().catch(() => {});
    return state.audioStream;
  } catch (error) {
    if (elements.cameraPlaceholder) {
      elements.cameraPlaceholder.innerHTML =
        "<strong>마이크 접근이 필요합니다</strong><span>브라우저 권한을 허용하면 음성 복기 기능을 사용할 수 있습니다.</span>";
    }
    if (elements.audioCheckStageTitle) {
      elements.audioCheckStageTitle.textContent = "마이크 접근 권한이 필요합니다";
    }
    if (elements.micStatus) {
      elements.micStatus.textContent = "브라우저 권한을 허용한 뒤 다시 시도해주세요.";
    }
    syncDeviceToggleButtons();
    renderIcons();
    throw error;
  }
};

const stopAudioStream = () => {
  stopMicMeter();
  state.audioStream?.getTracks().forEach((track) => track.stop());
  state.audioStream = null;
  if (elements.micLevel) elements.micLevel.style.width = "0%";
  if (elements.micStatus) {
    elements.micStatus.textContent = "마이크를 켜고 말을 해보면 입력 레벨이 움직입니다.";
  }
  elements.checkMicBars?.querySelectorAll("span").forEach((bar) => {
    bar.style.height = "16%";
  });
  elements.interviewMicBars?.querySelectorAll("span").forEach((bar) => {
    bar.style.height = "16%";
  });
  resetCheckBadge(elements.micCheckState, "마이크 대기");
  syncDeviceToggleButtons();
};

const toggleMicDevice = async () => {
  if (hasLiveAudioTrack()) {
    stopAudioStream();
    return;
  }
  await ensureAudioStream();
};

const ensureCombinedVideoAudioStream = async () => {
  const videoStream = await ensureCameraVideo();
  const audioStream = await ensureAudioStream();
  const videoTracks = videoStream?.getVideoTracks().filter((track) => track.readyState === "live") || [];
  const audioTracks = audioStream?.getAudioTracks().filter((track) => track.readyState === "live") || [];
  return new MediaStream([...videoTracks, ...audioTracks]);
};

const playSpeakerTest = () => {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    elements.speakerStatus.textContent = "이 브라우저에서는 스피커 테스트를 지원하지 않습니다.";
    return;
  }

  const audioContext = new AudioContextClass();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = 660;
  gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.18, audioContext.currentTime + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.45);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.5);
  elements.speakerStatus.textContent = "테스트음이 재생되었습니다.";
  markReady(elements.speakerCheckState, "스피커 완료");
};

const mediaRecorderOptions = (types, extraOptions = {}) => {
  if (!window.MediaRecorder?.isTypeSupported) {
    return Object.keys(extraOptions).length ? { ...extraOptions } : undefined;
  }
  const mimeType = types.find((type) => MediaRecorder.isTypeSupported(type));
  if (mimeType) return { mimeType, ...extraOptions };
  return Object.keys(extraOptions).length ? { ...extraOptions } : undefined;
};

const createMediaRecorder = (stream, types = [], extraOptions = {}) => {
  const options = mediaRecorderOptions(types, extraOptions);
  if (!options) return new MediaRecorder(stream);
  try {
    return new MediaRecorder(stream, options);
  } catch (error) {
    return options.mimeType ? new MediaRecorder(stream, { mimeType: options.mimeType }) : new MediaRecorder(stream);
  }
};

const inspectAudioBlobSignal = async (blob) => {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass || !blob) {
    return { ok: true, silent: false, durationSeconds: null, rms: null, peak: null };
  }
  let ctx = null;
  try {
    const arrayBuffer = await blob.arrayBuffer();
    ctx = new AudioContextClass();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const durationSeconds = audioBuffer.duration;
    const channelData = audioBuffer.getChannelData(0);
    let sumSq = 0;
    let peak = 0;
    const step = Math.max(1, Math.floor(channelData.length / 40000));
    let samples = 0;
    for (let i = 0; i < channelData.length; i += step) {
      const val = Math.abs(channelData[i]);
      if (val > peak) peak = val;
      sumSq += val * val;
      samples += 1;
    }
    const rms = samples > 0 ? Math.sqrt(sumSq / samples) : 0;
    const silent = durationSeconds < 1.0 || (peak < 0.014 && rms < 0.0035);
    return { ok: true, silent, durationSeconds, rms, peak };
  } catch (error) {
    return { ok: true, silent: false, durationSeconds: null, rms: null, peak: null };
  } finally {
    if (ctx && typeof ctx.close === "function") {
      ctx.close().catch(() => {});
    }
  }
};

const setPreflightButtonState = ({ recording = false, busy = false, label = "테스트 녹음 시작" } = {}) => {
  if (elements.sttPreflightButton) {
    elements.sttPreflightButton.disabled = busy;
    elements.sttPreflightButton.classList.toggle("is-recording", recording);
  }
  if (elements.sttPreflightButtonLabel) {
    elements.sttPreflightButtonLabel.textContent = label;
  }
};

const showSttLowHelpModal = () => {
  if (!elements.sttLowHelpModal) return;
  elements.sttLowHelpModal.classList.add("open");
  elements.sttLowHelpModal.setAttribute("aria-hidden", "false");
  renderIcons();
};

const hideSttLowHelpModal = () => {
  if (!elements.sttLowHelpModal) return;
  elements.sttLowHelpModal.classList.remove("open");
  elements.sttLowHelpModal.setAttribute("aria-hidden", "true");
};

const renderPreflightResult = ({ tone = "warn", title = "", transcript = "", model = "", matchedTerms = [], missedTerms = [], tip = "", showLowHelp = false }) => {
  const el = elements.sttPreflightResult;
  if (!el) return;
  el.hidden = false;
  el.className = `stt-preflight-result tone-${tone}`;
  const termsHtml =
    matchedTerms.length || missedTerms.length
      ? `<div class="stt-preflight-terms">
          ${matchedTerms.map((term) => `<span class="hit">✓ ${escapeHtml(term)}</span>`).join("")}
          ${missedTerms.map((term) => `<span class="miss">✕ ${escapeHtml(term)}</span>`).join("")}
        </div>`
      : "";
  const helpButtonHtml = showLowHelp
    ? `<button class="stt-low-help-btn" type="button" data-open-stt-low-help aria-label="음성 인식률이 낮습니다 메시지가 뜨는 이유 보기" title="이유 및 해결 팁 보기">?</button>`
    : "";
  el.innerHTML = `
    <div class="stt-preflight-result-head">
      <div class="stt-preflight-title-row">
        <strong>${escapeHtml(title)}</strong>
        ${helpButtonHtml}
      </div>
    </div>
    ${transcript ? `<p class="stt-preflight-transcript">“${escapeHtml(transcript)}”</p>` : ""}
    ${termsHtml}
    ${tip ? `<p class="stt-preflight-tip">${escapeHtml(tip)}</p>` : ""}
  `;
};

const clearPreflightTimers = () => {
  if (state.sttPreflight.timerId) {
    window.clearTimeout(state.sttPreflight.timerId);
    state.sttPreflight.timerId = null;
  }
  if (state.sttPreflight.countdownId) {
    window.clearInterval(state.sttPreflight.countdownId);
    state.sttPreflight.countdownId = null;
  }
};

const stopSttPreflightRecording = async ({ cancel = false } = {}) => {
  clearPreflightTimers();
  const recorder = state.sttPreflight.recorder;
  if (!recorder || recorder.state === "inactive") {
    state.sttPreflight.recording = false;
    state.sttPreflight.recorder = null;
    setPreflightButtonState({ recording: false, busy: false, label: "테스트 녹음 시작" });
    return;
  }
  if (cancel) {
    state.sttPreflight.chunks = [];
    state.sttPreflight.recording = false;
    state.sttPreflight.recorder = null;
    try {
      recorder.stop();
    } catch (error) {
      // Ignore stop errors on cancel.
    }
    setPreflightButtonState({ recording: false, busy: false, label: "테스트 녹음 시작" });
    return;
  }

  state.sttPreflight.recording = false;
  state.sttPreflight.busy = true;
  setPreflightButtonState({ recording: false, busy: true, label: "음성 분석 중..." });

  await new Promise((resolve) => {
    recorder.addEventListener("stop", resolve, { once: true });
    try {
      recorder.stop();
    } catch (error) {
      resolve();
    }
  });
  state.sttPreflight.recorder = null;

  const mimeType = state.sttPreflight.chunks[0]?.type || recorder.mimeType || "audio/webm";
  const blob = new Blob(state.sttPreflight.chunks, { type: mimeType });
  state.sttPreflight.chunks = [];

  try {
    const signal = await inspectAudioBlobSignal(blob);
    if (signal.silent) {
      renderPreflightResult({
        tone: "low",
        title: "목소리가 거의 녹음되지 않았습니다",
        tip: "마이크가 음소거되어 있거나 입력 볼륨이 너무 작습니다. 위 [입력 마이크 선택]에서 다른 마이크를 고르거나 가까이 대고 다시 테스트해 주세요.",
      });
      return;
    }

    const headers = authAndAdminHeaders();
    if (!headers.Authorization && !headers["X-Admin-Key"]) {
      renderPreflightResult({
        tone: "warn",
        title: "로그인 또는 관리자 모드 후 테스트할 수 있습니다",
        tip: "무료 사전 음성 인식 테스트는 로그인 회원과 관리자 테스트 모드에서 이용할 수 있습니다.",
      });
      return;
    }

    const ext = inferAudioExtFromMime(blob.type);
    const roleId = state.config.role || elements.targetRole?.value || "process";
    const formData = new FormData();
    formData.append("audio", blob, `preflight.${ext}`);
    formData.append("roleId", roleId);

    const response = await fetch("/api/stt-preflight", {
      method: "POST",
      headers,
      body: formData,
    });
    if (response.status === 404) {
      renderPreflightResult({
        tone: "warn",
        title: "로컬 정적 서버에서는 사전 전사 테스트 API가 실행되지 않습니다",
        tip: "main 프리뷰 주소(main.banmyeonppu.pages.dev)에서 실제 마이크와 반도체 용어 인식률을 확인해 주세요.",
      });
      return;
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.ok) {
      state.sttPreflight.completed = false;
      syncEnterInterviewButton();
      renderPreflightResult({
        tone: "low",
        title: payload?.message || "사전 음성 인식 테스트에 실패했습니다.",
        tip: "잠시 후 다시 시도해 주세요.",
      });
      return;
    }

    state.sttPreflight.completed = true;
    syncEnterInterviewButton();

    if (payload.quality === "good") {
      renderPreflightResult({
        tone: "good",
        title: `인식 상태 양호 (${payload.matchedTerms.length}/${payload.matchedTerms.length + payload.missedTerms.length}개 용어 정확)`,
        transcript: payload.transcript,
        model: payload.model,
        matchedTerms: payload.matchedTerms,
        missedTerms: payload.missedTerms,
        tip: "현재 마이크 환경으로 바로 AI 면접을 진행해도 좋습니다!",
      });
    } else if (payload.quality === "warn") {
      renderPreflightResult({
        tone: "warn",
        title: "일부 전문용어 인식이 흔들렸습니다",
        transcript: payload.transcript,
        model: payload.model,
        matchedTerms: payload.matchedTerms,
        missedTerms: payload.missedTerms,
        tip: "이어폰 마이크를 쓰거나 마이크와 15~20cm 거리를 두고 또박또박 발음해 다시 테스트해 보세요.",
      });
    } else {
      renderPreflightResult({
        tone: "low",
        title: "음성 인식률이 낮습니다",
        transcript: payload.transcript,
        model: payload.model,
        matchedTerms: payload.matchedTerms,
        missedTerms: payload.missedTerms,
        tip: "노트북 내장 마이크나 주변 소음 영향이 클 수 있습니다. 위에서 다른 입력 마이크를 선택하거나 조용한 곳에서 다시 시도해 주세요.",
        showLowHelp: true,
      });
    }
  } catch (error) {
    renderPreflightResult({
      tone: "low",
      title: "사전 테스트 중 네트워크 오류가 발생했습니다",
      tip: error?.message || "인터넷 연결을 확인한 뒤 다시 시도해 주세요.",
    });
  } finally {
    state.sttPreflight.busy = false;
    setPreflightButtonState({ recording: false, busy: false, label: "다시 테스트" });
  }
};

const handleSttPreflightClick = async () => {
  if (state.sttPreflight.busy) return;
  if (state.sttPreflight.recording) {
    if (Date.now() - state.sttPreflight.startedAt >= 1500) {
      await stopSttPreflightRecording();
    }
    return;
  }

  try {
    const stream = await ensureAudioStream();
    const audioTracks = stream.getAudioTracks().filter((track) => track.readyState === "live");
    if (!audioTracks.length) throw new Error("No live audio track");
    const audioStream = new MediaStream(audioTracks);
    const recorder = createMediaRecorder(
      audioStream,
      ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"],
      { audioBitsPerSecond: 128000 },
    );
    state.sttPreflight.chunks = [];
    state.sttPreflight.recorder = recorder;
    state.sttPreflight.recording = true;
    state.sttPreflight.startedAt = Date.now();
    recorder.addEventListener("dataavailable", (event) => {
      if (event.data.size > 0) state.sttPreflight.chunks.push(event.data);
    });
    recorder.start();

    let remain = 10;
    setPreflightButtonState({ recording: true, busy: false, label: `녹음 중 (${remain}초) · 종료` });
    state.sttPreflight.countdownId = window.setInterval(() => {
      remain -= 1;
      if (remain > 0 && state.sttPreflight.recording) {
        setPreflightButtonState({ recording: true, busy: false, label: `녹음 중 (${remain}초) · 종료` });
      }
    }, 1000);
    state.sttPreflight.timerId = window.setTimeout(() => {
      stopSttPreflightRecording();
    }, 10500);
  } catch (error) {
    renderPreflightResult({
      tone: "low",
      title: "마이크 권한이 필요합니다",
      tip: "브라우저 주소창 왼쪽 자물쇠/설정 아이콘에서 마이크 권한을 허용한 뒤 다시 눌러주세요.",
    });
    setPreflightButtonState({ recording: false, busy: false, label: "테스트 녹음 시작" });
  }
};

const startAudioRecorder = (stream) => {
  const audioTracks = stream.getAudioTracks().filter((track) => track.readyState === "live");
  if (!audioTracks.length) return;

  const audioStream = new MediaStream(audioTracks);
  state.audioRecorder = createMediaRecorder(
    audioStream,
    ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"],
    { audioBitsPerSecond: 128000 },
  );
  state.audioRecorder.addEventListener("dataavailable", (event) => {
    if (event.data.size > 0) {
      state.audioRecordedChunks.push(event.data);
    }
  });
  state.audioRecorder.start();
};

const startRecording = async () => {
  const shouldRecordVideo = state.recordingEnabled;
  const stream = shouldRecordVideo ? await ensureCombinedVideoAudioStream() : await ensureAudioStream();
  if (state.recorder?.state === "recording" || state.audioRecorder?.state === "recording") return;

  const question = currentQuestion();
  state.recordedChunks = [];
  state.audioRecordedChunks = [];
  state.recordingQuestion = {
    questionNumber: state.currentIndex + 1,
    questionIndex: question.originalIndex,
    questionKey: progressKey(question),
    sessionKey: question.sessionKey || `${state.currentIndex}:${progressKey(question)}`,
    question: question.text,
  };

  if (shouldRecordVideo) {
    state.recorder = createMediaRecorder(stream, ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]);
    state.recorder.addEventListener("dataavailable", (event) => {
      if (event.data.size > 0) {
        state.recordedChunks.push(event.data);
      }
    });
    state.recorder.start();
  }

  if (state.interviewMode === "ai" || !shouldRecordVideo) {
    try {
      startAudioRecorder(stream);
    } catch (error) {
      state.audioRecorder = null;
      state.audioRecordedChunks = [];
    }
  }

  elements.recordingBadge.textContent = shouldRecordVideo ? "녹화중" : "녹음중";
  elements.webcamPanel.classList.add("recording");
  if (!shouldRecordVideo) {
    elements.voiceStagePanel && (elements.voiceStagePanel.hidden = false);
    elements.webcamPanel.classList.add("voice-only");
    elements.voiceMicPulse?.classList.add("is-live");
    if (elements.interviewMicStatus) {
      elements.interviewMicStatus.textContent = "답변 음성을 녹음 중입니다";
    }
    startMicMeter(stream);
  }
};

const stopMediaRecorder = (recorder) => {
  if (!recorder || recorder.state === "inactive") return Promise.resolve();

  return new Promise((resolve) => {
    recorder.addEventListener("stop", resolve, { once: true });
    recorder.stop();
  });
};

const finishRecording = async () => {
  const wasRecording = state.recorder?.state === "recording" || state.audioRecorder?.state === "recording";
  if (!wasRecording) return;

  await Promise.all([stopMediaRecorder(state.recorder), stopMediaRecorder(state.audioRecorder)]);
  saveRecording();
};

const saveRecording = () => {
  if (!state.recordedChunks.length && !state.audioRecordedChunks.length) return;

  const blob = state.recordedChunks.length ? new Blob(state.recordedChunks, { type: state.recordedChunks[0]?.type || "video/webm" }) : null;
  const audioBlob = state.audioRecordedChunks.length
    ? new Blob(state.audioRecordedChunks, { type: state.audioRecordedChunks[0]?.type || "audio/webm" })
    : null;
  const url = URL.createObjectURL(blob || audioBlob);
  const durationSeconds = state.answerStartedAt > 0
    ? Math.max(1, Math.round((Date.now() - state.answerStartedAt) / 1000))
    : null;
  state.answerStartedAt = 0;
  state.recordings.push({
    url,
    blob,
    audioBlob,
    mimeType: blob?.type || "",
    audioMimeType: audioBlob?.type || "",
    size: blob?.size || 0,
    audioSize: audioBlob?.size || 0,
    durationSeconds,
    captureMode: blob ? "video" : "audio",
    questionNumber: state.recordingQuestion?.questionNumber ?? state.currentIndex + 1,
    questionIndex: state.recordingQuestion?.questionIndex ?? currentQuestion().originalIndex,
    questionKey: state.recordingQuestion?.questionKey ?? progressKey(currentQuestion()),
    sessionKey: state.recordingQuestion?.sessionKey ?? (currentQuestion()?.sessionKey || `${state.currentIndex}:${progressKey(currentQuestion())}`),
    question: state.recordingQuestion?.question ?? currentQuestion().text,
    createdAt: new Date(),
  });
  state.recordedChunks = [];
  state.audioRecordedChunks = [];
  state.recordingQuestion = null;
  state.recorder = null;
  state.audioRecorder = null;
  elements.webcamPanel.classList.remove("recording");
};

const aiEvalKey = (question) => {
  if (typeof question === "string") return question;
  if (question && typeof question === "object") {
    return question.sessionKey || progressKey(question) || String(question.originalIndex ?? 0);
  }
  return String(question ?? "");
};

const recordingForQuestion = (questionIndex, question = null) =>
  state.recordings.find((recording) => {
    if (question?.sessionKey && recording.sessionKey) {
      return recording.sessionKey === question.sessionKey;
    }
    if (question && recording.questionKey) {
      return recording.questionKey === progressKey(question);
    }
    return recording.questionIndex === questionIndex;
  });

const stopSttTestStream = () => {
  state.sttTestStream?.getTracks().forEach((track) => track.stop());
  state.sttTestStream = null;
};

const setSttTestBusy = (isBusy) => {
  elements.sttTestStartButton.disabled = isBusy;
  elements.sttTestStopButton.disabled = !isBusy;
};

const startSttTestRecording = async () => {
  const adminKey = elements.sttTestAdminKey.value.trim() || state.aiAdminKey;
  if (!adminKey) {
    elements.sttTestStatus.textContent = "관리자 키를 입력해주세요.";
    return;
  }

  state.aiAdminKey = adminKey;
  state.sttTestChunks = [];
  elements.sttTestTranscript.textContent = "녹음 중입니다. 문장을 읽은 뒤 녹음 종료를 눌러주세요.";
  elements.sttTestStatus.textContent = "마이크 권한을 요청하는 중입니다.";
  elements.sttTestAudioPlayer.hidden = true;

  try {
    state.sttTestStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    state.sttTestRecorder = createMediaRecorder(state.sttTestStream, ["audio/webm;codecs=opus", "audio/webm"]);
    state.sttTestRecorder.addEventListener("dataavailable", (event) => {
      if (event.data.size > 0) {
        state.sttTestChunks.push(event.data);
      }
    });
    state.sttTestRecorder.start();
    setSttTestBusy(true);
    elements.sttTestStatus.textContent = "녹음 중입니다.";
  } catch (error) {
    stopSttTestStream();
    setSttTestBusy(false);
    elements.sttTestStatus.textContent = "마이크 권한을 허용한 뒤 다시 시도해주세요.";
  }
};

const postSttTest = async (audioBlob, adminKey) => {
  const formData = new FormData();
  formData.append("audio", audioBlob, "stt-test.webm");
  formData.append("adminKey", adminKey);
  formData.append("expectedText", STT_TEST_SCRIPT);

  const response = await fetch("/api/stt-test", {
    method: "POST",
    body: formData,
  });

  const responseText = await response.text();
  let payload = {};
  try {
    payload = responseText ? JSON.parse(responseText) : {};
  } catch (error) {
    payload = {};
  }

  if (!response.ok || !payload.ok) {
    throw new Error(payload.message || `STT 테스트 요청 실패 (HTTP ${response.status})`);
  }

  return payload;
};

const stopSttTestRecording = async () => {
  if (!state.sttTestRecorder || state.sttTestRecorder.state === "inactive") return;

  const adminKey = elements.sttTestAdminKey.value.trim() || state.aiAdminKey;
  elements.sttTestStopButton.disabled = true;
  elements.sttTestStatus.textContent = "녹음을 정리하는 중입니다.";

  await stopMediaRecorder(state.sttTestRecorder);
  stopSttTestStream();

  const audioBlob = new Blob(state.sttTestChunks, { type: state.sttTestChunks[0]?.type || "audio/webm" });
  state.sttTestChunks = [];
  if (state.sttTestAudioUrl) {
    URL.revokeObjectURL(state.sttTestAudioUrl);
  }
  state.sttTestAudioUrl = URL.createObjectURL(audioBlob);
  elements.sttTestAudioPlayer.src = state.sttTestAudioUrl;
  elements.sttTestAudioPlayer.hidden = false;

  try {
    elements.sttTestStatus.textContent = "전사 요청 중입니다.";
    const payload = await postSttTest(audioBlob, adminKey);
    elements.sttTestTranscript.textContent = payload.transcript || "전사문이 비어 있습니다.";
    elements.sttTestModel.textContent = "전사 완료";
    elements.sttTestStatus.textContent = `전사 완료 · ${(audioBlob.size / 1024).toFixed(1)}KB`;
  } catch (error) {
    elements.sttTestTranscript.textContent = error.message || "STT 테스트 중 오류가 발생했습니다.";
    elements.sttTestStatus.textContent = "전사 실패";
  } finally {
    setSttTestBusy(false);
    state.sttTestRecorder = null;
  }
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const answerParagraphs = (answer) => {
  const raw = String(answer || "").replace(/\r\n?/g, "\n").trim();
  if (!raw) return ["모범 답안 준비중입니다."];

  if (raw.includes("\n")) {
    return raw
      .split(/\n+/)
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .filter(Boolean);
  }

  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (!cleaned) return ["모범 답안 준비중입니다."];

  const sentences = cleaned.split(/(?<=[.!?])\s+/).map((sentence) => sentence.trim()).filter(Boolean);
  const paragraphs = [];
  let current = "";

  sentences.forEach((sentence) => {
    const next = current ? `${current} ${sentence}` : sentence;
    if (current && next.length > 260) {
      paragraphs.push(current);
      current = sentence;
    } else {
      current = next;
    }
  });

  if (current) {
    paragraphs.push(current);
  }

  return paragraphs;
};

const renderModelAnswerHtml = (answer) =>
  answerParagraphs(answer)
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join("");

const modelAnswerForQuestion = (question) =>
  state.answerScriptMode === "short" && question.shortAnswer ? question.shortAnswer : question.answer;

const renderAnswerScriptToggle = () => `
  <div class="answer-script-toggle" role="group" aria-label="답변 예시 길이 선택">
    <button class="${state.answerScriptMode === "short" ? "active" : ""}" type="button" data-answer-script-mode="short">
      40초 Script
    </button>
    <button class="${state.answerScriptMode === "full" ? "active" : ""}" type="button" data-answer-script-mode="full">
      2분 Script
    </button>
  </div>
`;

const renderModelAnswerBlock = (question) => {
  if (!canViewQuestionShortAnswer(question)) {
    return renderPremiumLockCard({
      title: "이 질문의 모범 답안은 반면뿌 패밀리 전용입니다",
      description: "질문 일부와 핵심 키워드는 무료로 볼 수 있습니다. 커피 한 잔(4,900원)으로 전 직무 449문항과 AI 면접 5회를 평생 열어보세요.",
      reason: "전체 질문의 모범 답안은 반면뿌 패밀리(4,900원 · 평생 이용)로 열람할 수 있습니다.",
    });
  }
  if (state.answerScriptMode === "full" && !canViewQuestionFullAnswer(question)) {
    return `${renderAnswerScriptToggle()}${renderPremiumLockCard({
      title: "2분 심화 Script는 반면뿌 패밀리 전용입니다",
      description: "40초 요약 스크립트는 무료로 제공됩니다. 커피 한 잔(4,900원)으로 2분 심화 답변과 전 직무 전체 질문을 평생 열람하세요.",
      reason: "2분 심화 Script는 반면뿌 패밀리(4,900원 · 평생 이용)로 열람할 수 있습니다.",
    })}`;
  }
  return `${renderAnswerScriptToggle()}${renderModelAnswerHtml(modelAnswerForQuestion(question))}`;
};

const renderPersonalityAnswerBlock = (question) => {
  if (!canViewQuestionShortAnswer(question)) {
    return renderPremiumLockCard({
      title: "이 인성 질문의 답변 가이드는 반면뿌 패밀리 전용입니다",
      description: "권장 답변과 피해야 할 답변 가이드는 반면뿌 패밀리(4,900원 · 평생 이용)로 전체 열람할 수 있습니다.",
      reason: "인성 면접 전체 권장·피해야 할 답변은 반면뿌 패밀리로 열람할 수 있습니다.",
    });
  }
  return `
  <div class="personality-answer-grid">
    <section class="personality-answer-card recommended">
      <h4 class="personality-answer-title">
        <i data-lucide="check-circle-2"></i>
        <span>권장 답변</span>
      </h4>
      <div class="model-answer-text">${renderModelAnswerHtml(question.recommendedAnswer || question.answer)}</div>
    </section>
    <section class="personality-answer-card avoid">
      <h4 class="personality-answer-title">
        <i data-lucide="alert-circle"></i>
        <span>피해야할 답변</span>
      </h4>
      <div class="model-answer-text">${renderModelAnswerHtml(question.avoidAnswer)}</div>
    </section>
  </div>
`;
};

const isCustomQuestion = (question) => question?.questionType === "custom" || question?.source === "custom";

const renderListAnswerPanel = (question) => {
  if (isCustomQuestion(question)) {
    return `
      <section class="question-bank-answer my-list-answer-panel">
        <div class="question-bank-answer-head">
          <h3>사용자 답안</h3>
        </div>
        <div class="model-answer-text">${renderModelAnswerHtml(question.answer || "아직 입력된 사용자 답안이 없습니다.")}</div>
      </section>
    `;
  }

  const personalityQuestion = isPersonalityQuestion(question);
  return `
    <section class="question-bank-answer my-list-answer-panel">
      <div class="question-bank-answer-head">
        <h3>${personalityQuestion ? "인성 답변 가이드" : "모범 답안"}</h3>
      </div>
      ${personalityQuestion ? renderPersonalityAnswerBlock(question) : `<div class="model-answer-text">${renderModelAnswerBlock(question)}</div>`}
    </section>
  `;
};

const activeAnswerQuestionForAnalytics = () => {
  if (elements.quickPracticeView?.classList.contains("active")) {
    return { question: quickPracticeQuestion(), source: "quick_practice" };
  }

  if (elements.questionBankView?.classList.contains("active") && state.questionBank.expandedId) {
    return { question: questionBankQuestionById(state.questionBank.expandedId), source: "question_bank" };
  }

  if (elements.myPageView?.classList.contains("active") && state.myPage.expandedAnswerKey) {
    return { question: questionByProgressKey(state.myPage.expandedAnswerKey), source: "my_page" };
  }

  if (elements.myInterviewView?.classList.contains("active") && state.myInterview.expandedAnswerKey) {
    const activeSet = myInterviewActiveSet();
    const item = (activeSet?.items || []).find((candidate) => myInterviewItemKey(candidate) === state.myInterview.expandedAnswerKey);
    return { question: item ? myInterviewQuestionFromItem(item) : null, source: "my_interview" };
  }

  return { question: null, source: "unknown" };
};

const readStudyProgress = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STUDY_PROGRESS_KEY) || "{}");
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch (error) {
    return {};
  }
};

const writeStudyProgress = () => {
  try {
    localStorage.setItem(STUDY_PROGRESS_KEY, JSON.stringify(state.studyProgress));
  } catch (error) {
    // localStorage가 막힌 환경에서도 질문 모음 자체는 계속 사용할 수 있게 둡니다.
  }
};

const questionRoleId = (question) => question?.roleId || "process";
const progressKey = (question) => `${questionRoleId(question)}:${question.id}`;
const legacyProgressKey = (question) => String(question.id);

const getQuestionStudyState = (question) => {
  const saved =
    state.studyProgress[progressKey(question)] ||
    (questionRoleId(question) === "process" ? state.studyProgress[legacyProgressKey(question)] : {}) ||
    {};
  return {
    bookmarked: Boolean(saved.bookmarked),
    status: saved.status === "known" || saved.status === "confused" ? saved.status : null,
    updatedAt: Number(saved.updatedAt) || 0,
  };
};

const isQuestionInAnyMyInterviewSet = (question) => {
  const key = progressKey(question);
  return (state.myInterview?.sets || []).some((set) =>
    (set.items || []).some((item) => item.type === "bank" && item.key === key),
  );
};

const isQuestionSavedToLibrary = (question) =>
  getQuestionStudyState(question).bookmarked || isQuestionInAnyMyInterviewSet(question);

const setQuestionStudyState = (question, nextState) => {
  const key = progressKey(question);
  const current = getQuestionStudyState(question);
  const merged = { ...current, ...nextState, updatedAt: Date.now() };

  if (!merged.bookmarked && !merged.status) {
    delete state.studyProgress[key];
  } else {
    state.studyProgress[key] = merged;
  }

  if (questionRoleId(question) === "process") {
    delete state.studyProgress[legacyProgressKey(question)];
  }

  writeStudyProgress();
  syncQuestionProgress(question).catch((error) => {
    reportAuthSyncError("single question progress sync", error);
  });
};

const questionBankRoleById = (roleId) =>
  QUESTION_BANK_ROLES.find((role) => role.id === roleId) || QUESTION_BANK_ROLES[0];

const questionBankRole = () => questionBankRoleById(state.questionBank.role);

const isPersonalityRole = (roleId = state.questionBank.role) => questionBankRoleById(roleId).questionType === "personality";

const isPersonalityQuestion = (question) => question?.questionType === "personality" || questionRoleId(question) === "personality";

const questionBankQuestionsForRole = (roleId = state.questionBank.role) => questionBanksByRole[roleId] || [];

const questionBankQuestionById = (questionId, roleId = state.questionBank.role) =>
  questionBankQuestionsForRole(roleId).find((question) => String(question.id) === String(questionId));

const questionByProgressKey = (key) => {
  const [roleId, ...idParts] = String(key || "").split(":");
  const questionId = idParts.join(":");
  if (!roleId || !questionId) return null;
  return questionBankQuestionById(questionId, roleId);
};

const progressKeysForQuestions = (questionsToMap = []) =>
  questionsToMap.map((question) => progressKey(question)).filter(Boolean);

const questionBankCategories = () => {
  const categoryCounts = new Map();
  questionBankQuestionsForRole().forEach((question) => {
    categoryCounts.set(question.category, (categoryCounts.get(question.category) || 0) + 1);
  });
  const entries = [...categoryCounts.entries()];
  return (isPersonalityRole() ? entries : entries.sort((a, b) => {
      const aIsMain = MAIN_PROCESS_CATEGORIES.has(a[0]) ? 0 : 1;
      const bIsMain = MAIN_PROCESS_CATEGORIES.has(b[0]) ? 0 : 1;
      if (aIsMain !== bIsMain) return aIsMain - bIsMain;
      return a[0].localeCompare(b[0], "ko");
    }))
    .map(([category, count]) => ({ category, count }));
};

const questionBankSearchMatches = (question, search = state.questionBank.search) => {
  const query = search.trim().toLowerCase();
  if (!query) return true;

  const haystack = [
    question.text,
    question.answer,
    question.recommendedAnswer,
    question.avoidAnswer,
    question.category,
    question.difficulty,
    ...(question.keywords || []),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
};

const questionBankMatches = (
  question,
  {
    categories = state.questionBank.categories,
    difficulties = state.questionBank.difficulties,
    search = state.questionBank.search,
    weakOnly = state.questionBank.weakOnly,
  } = {},
) => {
  if (weakOnly && getQuestionStudyState(question).status !== "confused") return false;
  if (categories.length && !categories.includes(question.category)) return false;
  if (difficulties.length && !difficulties.includes(question.difficulty)) return false;
  return questionBankSearchMatches(question, search);
};

const questionBankDifficultyCounts = () => {
  const counts = { all: 0, 기본: 0, 실전: 0, 심화: 0 };
  questionBankQuestionsForRole()
    .filter((question) => questionBankMatches(question, { difficulties: [] }))
    .forEach((question) => {
      counts.all += 1;
      if (counts[question.difficulty] !== undefined) {
        counts[question.difficulty] += 1;
      }
    });
  return counts;
};

const questionBankCategoryCounts = () => {
  const counts = new Map();
  let all = 0;
  questionBankQuestionsForRole()
    .filter((question) => questionBankMatches(question, { categories: [] }))
    .forEach((question) => {
      all += 1;
      counts.set(question.category, (counts.get(question.category) || 0) + 1);
    });
  return { all, counts };
};

const questionBankBaseSort = (a, b) => {
  if (isPersonalityQuestion(a) || isPersonalityQuestion(b)) {
    return a.originalIndex - b.originalIndex;
  }

  const aIsMain = MAIN_PROCESS_CATEGORIES.has(a.category) ? 0 : 1;
  const bIsMain = MAIN_PROCESS_CATEGORIES.has(b.category) ? 0 : 1;
  if (aIsMain !== bIsMain) return aIsMain - bIsMain;

  const categoryCompare = a.category.localeCompare(b.category, "ko");
  if (categoryCompare !== 0) return categoryCompare;

  return a.originalIndex - b.originalIndex;
};

const sortQuestionBankQuestions = (questionsToSort) => {
  const sorted = [...questionsToSort];
  const difficultyRank = (question) => QUESTION_BANK_DIFFICULTY_RANK[question.difficulty] ?? 99;

  if (state.questionBank.sort === "bookmarked") {
    return sorted.sort((a, b) => {
      const bookmarkCompare = Number(getQuestionStudyState(b).bookmarked) - Number(getQuestionStudyState(a).bookmarked);
      return bookmarkCompare || questionBankBaseSort(a, b);
    });
  }

  if (state.questionBank.sort === "practiceNeeded") {
    return sorted.sort((a, b) => {
      const practiceCompare =
        Number(getQuestionStudyState(b).status === "confused") - Number(getQuestionStudyState(a).status === "confused");
      return practiceCompare || questionBankBaseSort(a, b);
    });
  }

  if (state.questionBank.sort === "difficultyAsc") {
    return sorted.sort((a, b) => difficultyRank(a) - difficultyRank(b) || questionBankBaseSort(a, b));
  }

  if (state.questionBank.sort === "difficultyDesc") {
    return sorted.sort((a, b) => difficultyRank(b) - difficultyRank(a) || questionBankBaseSort(a, b));
  }

  return sorted.sort(questionBankBaseSort);
};

const filteredQuestionBankQuestions = () =>
  sortQuestionBankQuestions(questionBankQuestionsForRole().filter((question) => questionBankMatches(question)));

const questionBankPageSizeValue = () =>
  state.questionBank.pageSize === "all" ? "all" : Math.max(1, Number(state.questionBank.pageSize) || 10);

const questionBankPageCount = (totalCount) => {
  const pageSize = questionBankPageSizeValue();
  if (pageSize === "all") return 1;
  return Math.max(1, Math.ceil(totalCount / pageSize));
};

const clampQuestionBankPage = (totalCount) => {
  const pageCount = questionBankPageCount(totalCount);
  state.questionBank.page = Math.min(Math.max(1, state.questionBank.page), pageCount);
  return pageCount;
};

const paginatedQuestionBankQuestions = (filtered) => {
  const pageSize = questionBankPageSizeValue();
  const pageCount = clampQuestionBankPage(filtered.length);

  if (pageSize === "all") {
    return {
      pageQuestions: filtered,
      pageCount,
      startIndex: 0,
      endIndex: filtered.length,
    };
  }

  const startIndex = (state.questionBank.page - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filtered.length);

  return {
    pageQuestions: filtered.slice(startIndex, endIndex),
    pageCount,
    startIndex,
    endIndex,
  };
};

const questionBankDifficultyClass = (difficulty) =>
  ({
    기본: "beginner",
    실전: "intermediate",
    심화: "advanced",
  })[difficulty] || "intermediate";

const personalityCategoryClass = (category) =>
  ({
    자기소개: "intro",
    지원동기: "motivation",
    팀워크: "teamwork",
    문제해결: "problem-solving",
    실패경험: "failure",
    "성격/가치관": "values",
    "회사/산업": "industry",
    "회사/산업 관심도": "industry",
    마무리: "closing",
    "면접 마무리": "closing",
  })[category] || "default";

const renderQuestionBankCategoryList = () => {
  const categories = questionBankCategories();
  const categoryCounts = questionBankCategoryCounts();
  const options = [
    `<label class="bank-filter-option ${state.questionBank.categories.length === 0 ? "active" : ""}">
      <input type="checkbox" data-bank-category="all" ${state.questionBank.categories.length === 0 ? "checked" : ""} />
      <span>전체</span>
      <strong>${categoryCounts.all}</strong>
    </label>`,
    ...categories.map(
      ({ category }) => `
        <label class="bank-filter-option ${state.questionBank.categories.includes(category) ? "active" : ""}">
          <input type="checkbox" data-bank-category="${escapeHtml(category)}" ${state.questionBank.categories.includes(category) ? "checked" : ""} />
          <span>${escapeHtml(category)}</span>
          <strong>${categoryCounts.counts.get(category) || 0}</strong>
        </label>
      `,
    ),
  ];
  elements.questionBankCategoryList.innerHTML = options.join("");
};

const renderQuestionBankDifficultyList = () => {
  const counts = questionBankDifficultyCounts();
  const difficulties = [
    ["all", "전체"],
    ...QUESTION_BANK_DIFFICULTIES.map((difficulty) => [difficulty, difficulty]),
  ];
  elements.questionBankDifficultyList.innerHTML = difficulties
    .map(
      ([value, label]) => `
        <label class="bank-filter-option ${
          value === "all"
            ? state.questionBank.difficulties.length === 0
              ? "active"
              : ""
            : state.questionBank.difficulties.includes(value)
              ? "active"
              : ""
        }">
          <input type="checkbox" data-bank-difficulty="${value}" ${
            value === "all"
              ? state.questionBank.difficulties.length === 0
                ? "checked"
                : ""
              : state.questionBank.difficulties.includes(value)
                ? "checked"
                : ""
          } />
          <span>${label}</span>
          <strong>${counts[value] || 0}</strong>
        </label>
      `,
    )
    .join("");
};

const renderQuestionBankStudySummary = () => {
  const role = questionBankRole();
  if (isPersonalityRole(role.id)) {
    elements.questionBankStudySummary.hidden = true;
    return;
  }
  const roleQuestions = questionBankQuestionsForRole();
  const totalCount = roleQuestions.length;
  const knownCount = roleQuestions.filter((question) => getQuestionStudyState(question).status === "known").length;
  const practiceCount = roleQuestions.filter((question) => getQuestionStudyState(question).status === "confused").length;
  const knownPercent = totalCount ? Math.round((knownCount / totalCount) * 100) : 0;
  const practicePercent = totalCount ? Math.round((practiceCount / totalCount) * 100) : 0;
  const progressPercent = totalCount ? Math.round(((knownCount + practiceCount) / totalCount) * 100) : 0;

  elements.questionBankStudySummary.hidden = !role.enabled;
  elements.questionBankProgressPercent.textContent = `${progressPercent}%`;
  elements.questionBankKnownCount.textContent = `${knownCount} / ${totalCount}`;
  elements.questionBankPracticeCount.textContent = `${practiceCount} / ${totalCount}`;
  elements.questionBankKnownMeter.style.width = `${knownPercent}%`;
  elements.questionBankPracticeMeter.style.width = `${practicePercent}%`;

  if (elements.questionBankTodayBadge) {
    elements.questionBankTodayBadge.textContent = `오늘 학습 ${state.todayViewedKeys.length}문항`;
  }
  if (elements.questionBankWeakOnlyButton) {
    const showWeakBtn = practiceCount > 0 || state.questionBank.weakOnly;
    elements.questionBankWeakOnlyButton.hidden = !showWeakBtn;
    elements.questionBankWeakOnlyButton.classList.toggle("active", Boolean(state.questionBank.weakOnly));
    elements.questionBankWeakOnlyButton.setAttribute("aria-pressed", String(Boolean(state.questionBank.weakOnly)));
    elements.questionBankWeakOnlyButton.textContent = state.questionBank.weakOnly
      ? "전체 문항 보기"
      : `연습 필요만 (${practiceCount})`;
  }
};

const renderQuestionBankPagination = ({ totalCount, pageCount, startIndex, endIndex }) => {
  if (!elements.questionBankPagination) return;

  if (!totalCount) {
    elements.questionBankPagination.innerHTML = "";
    elements.questionBankPagination.hidden = true;
    return;
  }

  const currentPage = state.questionBank.page;
  const pageItems = [1, currentPage - 1, currentPage, currentPage + 1, pageCount]
    .filter((page) => page >= 1 && page <= pageCount)
    .filter((page, index, pages) => pages.indexOf(page) === index)
    .sort((a, b) => a - b);

  const pageButtons = [];
  pageItems.forEach((page, index) => {
    if (index > 0 && page - pageItems[index - 1] > 1) {
      pageButtons.push('<span class="bank-page-ellipsis">...</span>');
    }

    pageButtons.push(`
      <button class="bank-page-button ${page === currentPage ? "active" : ""}" type="button" data-bank-page="${page}" aria-label="${page}페이지">
        ${page}
      </button>
    `);
  });

  elements.questionBankPagination.hidden = false;
  elements.questionBankPagination.innerHTML = `
    <span class="bank-page-summary">${startIndex + 1}-${endIndex} / ${totalCount}개 표시</span>
    <div class="bank-page-buttons">
      <button class="bank-page-button" type="button" data-bank-page="prev" ${currentPage <= 1 ? "disabled" : ""} aria-label="이전 페이지">
        <i data-lucide="chevron-left"></i>
      </button>
      ${pageButtons.join("")}
      <button class="bank-page-button" type="button" data-bank-page="next" ${currentPage >= pageCount ? "disabled" : ""} aria-label="다음 페이지">
        <i data-lucide="chevron-right"></i>
      </button>
    </div>
  `;
};

const getRelatedQuestionsFor = (sourceQuestion, limit = 3) => {
  if (!sourceQuestion) return [];
  const sourceRole = sourceQuestion.roleId || state.questionBank.role;
  const sourceKeywords = new Set((sourceQuestion.keywords || []).map((k) => String(k).trim().toLowerCase()).filter(Boolean));
  const candidates = questionBankQuestionsForRole(sourceRole).filter(
    (q) =>
      String(q.id) !== String(sourceQuestion.id) &&
      canViewQuestionShortAnswer(q),
  );
  const scored = candidates.map((candidate) => {
    let score = 0;
    if (candidate.category === sourceQuestion.category) score += 3;
    const shared = (candidate.keywords || []).reduce(
      (acc, kw) => acc + (sourceKeywords.has(String(kw).trim().toLowerCase()) ? 1 : 0),
      0,
    );
    score += shared * 2;
    const srcRank = QUESTION_BANK_DIFFICULTY_RANK[sourceQuestion.difficulty] ?? 0;
    const candRank = QUESTION_BANK_DIFFICULTY_RANK[candidate.difficulty] ?? 0;
    if (candRank === srcRank + 1) score += 1;
    return { candidate, score };
  });
  return scored
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.candidate.originalIndex - b.candidate.originalIndex)
    .slice(0, limit)
    .map((entry) => entry.candidate);
};

const jumpToQuestionInBank = (questionId) => {
  if (!questionId) return;
  let filtered = filteredQuestionBankQuestions();
  let idx = filtered.findIndex((q) => String(q.id) === String(questionId));
  if (idx === -1) {
    state.questionBank.categories = [];
    state.questionBank.difficulties = [];
    state.questionBank.search = "";
    state.questionBank.weakOnly = false;
    if (elements.questionBankSearch) elements.questionBankSearch.value = "";
    filtered = filteredQuestionBankQuestions();
    idx = filtered.findIndex((q) => String(q.id) === String(questionId));
  }
  if (idx === -1) return;
  const pageSize = questionBankPageSizeValue();
  state.questionBank.page = pageSize === "all" ? 1 : Math.floor(idx / pageSize) + 1;
  state.questionBank.expandedId = String(questionId);
  const q = questionBankQuestionById(questionId);
  markTodayQuestionViewed(q);
  renderQuestionBank();
  window.setTimeout(() => {
    const el = document.querySelector(`[data-bank-card="${CSS.escape(String(questionId))}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, 60);
};

const renderQuestionBankList = () => {
  const role = questionBankRole();
  const filtered = filteredQuestionBankQuestions();
  const { pageQuestions, pageCount, startIndex, endIndex } = paginatedQuestionBankQuestions(filtered);
  elements.questionBankCount.textContent = `${filtered.length}개 문제`;
  elements.questionBankPageSize.value = String(state.questionBank.pageSize);
  elements.questionBankSortLabel.textContent = role.enabled ? "정렬" : "준비중";
  elements.questionBankSort.disabled = !role.enabled;
  elements.questionBankPageSize.disabled = !role.enabled;
  elements.questionBankLayoutToggle.querySelectorAll("[data-bank-layout]").forEach((button) => {
    const isActive = button.dataset.bankLayout === state.questionBank.layout;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
  elements.questionBankList.classList.toggle("list-layout", state.questionBank.layout === "list");
  elements.questionBankList.classList.toggle("card-layout", state.questionBank.layout !== "list");
  elements.questionBankEmpty.hidden = filtered.length > 0;

  if (!role.enabled) {
    elements.questionBankList.innerHTML = `
      <article class="question-bank-coming-soon">
        <i data-lucide="construction"></i>
        <strong>${escapeHtml(role.shortLabel)} 질문 모음은 준비중입니다.</strong>
        <p>${escapeHtml(role.description)}</p>
      </article>
    `;
    elements.questionBankEmpty.hidden = true;
    renderQuestionBankPagination({ totalCount: 0, pageCount: 1, startIndex: 0, endIndex: 0 });
    renderIcons();
    return;
  }

  elements.questionBankList.innerHTML = pageQuestions
    .map((question) => {
      const expanded = String(state.questionBank.expandedId) === String(question.id);
      const personalityQuestion = isPersonalityQuestion(question);
      const studyState = getQuestionStudyState(question);
      const savedToLibrary = isQuestionSavedToLibrary(question);
      const saveButtonLabel = savedToLibrary ? "저장됨" : "저장 위치";
      const activeSearchNorm = String(state.questionBank.search || "").trim().toLowerCase();
      const keywords = question.keywords?.length
        ? question.keywords
            .slice(0, 5)
            .map((keyword) => {
              const isKwActive = activeSearchNorm && activeSearchNorm === String(keyword).trim().toLowerCase();
              return `<button type="button" class="bank-keyword-chip ${isKwActive ? "active" : ""}" data-keyword-search="${escapeHtml(keyword)}" title="이 키워드로 검색">${escapeHtml(keyword)}</button>`;
            })
            .join("")
        : "<span>키워드 준비중</span>";
      const isLockedQuestion = !canViewQuestionShortAnswer(question);
      const lockBadge = isLockedQuestion ? LOCK_ICON_BADGE_HTML : "";
      const lockedCardClass = isLockedQuestion ? "locked-question-card" : "";
      const questionHeadingHtml = isLockedQuestion
        ? `<h2 class="bank-question-locked"><span>${escapeHtml(question.text)}</span> <span class="question-blur-tail" aria-hidden="true">반면뿌 패밀리로 전체 질문과 모범 답안을 확인하세요</span></h2>`
        : `<h2>${escapeHtml(question.text)}</h2>`;
      const preview = isLockedQuestion
        ? "반면뿌 패밀리 전용 질문 · 답안입니다. 클릭해서 안내를 확인해보세요."
        : personalityQuestion
          ? question.recommendedAnswer || question.answer || "권장 답변 준비중입니다."
          : modelAnswerForQuestion(question) || "모범 답안 준비중입니다.";
      const difficultyBadge = personalityQuestion
        ? ""
        : `<span class="bank-difficulty-badge ${questionBankDifficultyClass(question.difficulty)}">${escapeHtml(question.difficulty)}</span>`;
      const categoryBadge = personalityQuestion
        ? `<span class="personality-category-badge ${personalityCategoryClass(question.category)}">${escapeHtml(question.category)}</span>`
        : `<span>${escapeHtml(question.category)}</span>`;
      const keywordBlock = personalityQuestion ? "" : `<div class="question-bank-keywords">${keywords}</div>`;
      const answerTitle = personalityQuestion ? "인성 답변 가이드" : "모범 답안";
      const answerBody = personalityQuestion
        ? renderPersonalityAnswerBlock(question)
        : `<div class="model-answer-text">${renderModelAnswerBlock(question)}</div>`;
      const relatedItems = expanded && !isLockedQuestion ? getRelatedQuestionsFor(question, 3) : [];
      const relatedBlock = relatedItems.length
        ? `
          <div class="related-questions-box">
            <span class="related-questions-label">함께 이어서 보기 좋은 질문</span>
            <div class="related-questions-list">
              ${relatedItems
                .map(
                  (rel) => `
                <button class="related-question-link" type="button" data-jump-related-question="${escapeHtml(rel.id)}">
                  <span class="related-q-cat">${escapeHtml(rel.category || "")}</span>
                  <strong>${escapeHtml(rel.text)}</strong>
                </button>`,
                )
                .join("")}
            </div>
          </div>
        `
        : "";
      const aiCoachButton =
        !personalityQuestion && !isLockedQuestion
          ? `<button class="bank-ai-coach-button" type="button" data-bank-ai-coach="${escapeHtml(question.id)}" data-bank-ai-role="${escapeHtml(question.roleId || role.id)}" title="이 문항으로 바로 음성 답변 코칭 받기">
              <i data-lucide="mic"></i>
              <span>말하기 코칭</span>
            </button>`
          : "";
      const statusAndPractice = personalityQuestion
        ? ""
        : `
            <div class="bank-status-actions" aria-label="문제 연습 상태">
              ${aiCoachButton}
              <button class="bank-status-button known ${studyState.status === "known" ? "active" : ""}" type="button" data-bank-status-id="${question.id}" data-bank-status="known" aria-label="대답 가능" title="대답 가능" aria-pressed="${studyState.status === "known"}">
                <i data-lucide="check-circle-2"></i>
                <span>대답 가능</span>
              </button>
              <button class="bank-status-button practice ${studyState.status === "confused" ? "active" : ""}" type="button" data-bank-status-id="${question.id}" data-bank-status="confused" aria-label="연습 필요" title="연습 필요" aria-pressed="${studyState.status === "confused"}">
                <i data-lucide="alert-circle"></i>
                <span>연습 필요</span>
              </button>
            </div>
          `;
      return `
        <article class="question-bank-card ${expanded ? "expanded" : ""} ${personalityQuestion ? "personality-card" : ""} ${lockedCardClass}" data-bank-card="${escapeHtml(question.id)}">
          <div class="question-bank-card-main">
            <button class="bank-icon-button bank-bookmark-button bank-bookmark-card-button ${savedToLibrary ? "active" : ""}" type="button" data-bank-bookmark="${question.id}" aria-label="${saveButtonLabel}" title="${saveButtonLabel}" aria-pressed="${savedToLibrary}">
              <i data-lucide="bookmark"></i>
            </button>
            <div class="question-bank-card-meta">
              ${difficultyBadge}
              ${categoryBadge}
              ${lockBadge}
              ${questionHeadingHtml}
            </div>
            <p class="question-bank-preview" ${expanded ? "hidden" : ""}>${escapeHtml(preview)}</p>
            ${keywordBlock}
            <div class="question-bank-answer" ${expanded ? "" : "hidden"}>
              <div class="question-bank-answer-head">
                <h3>${answerTitle}</h3>
                <button class="bank-answer-report-button" type="button" data-bank-report="${question.id}" aria-label="문항 신고" title="문항 신고">
                  <i data-lucide="flag"></i>
                  <span>문항 신고</span>
                </button>
              </div>
              ${answerBody}
              ${relatedBlock}
            </div>
          </div>
          <aside class="question-bank-card-side ${personalityQuestion ? "personality-side" : ""}">
            <button class="bank-icon-button bank-bookmark-button bank-bookmark-list-button ${savedToLibrary ? "active" : ""}" type="button" data-bank-bookmark="${question.id}" aria-label="${saveButtonLabel}" title="${saveButtonLabel}" aria-pressed="${savedToLibrary}">
              <i data-lucide="bookmark"></i>
            </button>
            ${statusAndPractice}
          </aside>
        </article>
      `;
    })
    .join("");
  renderQuestionBankPagination({ totalCount: filtered.length, pageCount, startIndex, endIndex });
  renderIcons();
};

const renderQuestionBank = () => {
  const role = questionBankRole();
  const personalityMode = isPersonalityRole(role.id);
  elements.questionBankRole.value = state.questionBank.role;
  elements.questionBankSort.value = state.questionBank.sort;
  elements.questionBankView.classList.toggle("sidebar-collapsed", state.questionBank.sidebarCollapsed);
  elements.questionBankView.classList.toggle("filter-drawer-open", state.questionBank.filterDrawerOpen);
  elements.questionBankView.classList.toggle("personality-bank", personalityMode);
  document.body.classList.toggle(
    "question-bank-sidebar-collapsed",
    elements.questionBankView.classList.contains("active") && state.questionBank.sidebarCollapsed,
  );
  document.body.classList.toggle(
    "question-filter-open",
    elements.questionBankView.classList.contains("active") && state.questionBank.filterDrawerOpen,
  );
  elements.questionBankSidebarCollapseButton.setAttribute(
    "aria-label",
    state.questionBank.sidebarCollapsed ? "필터 사이드바 열기" : "필터 사이드바 접기",
  );
  elements.questionBankSidebarCollapseButton.setAttribute("aria-expanded", String(!state.questionBank.sidebarCollapsed));
  elements.questionBankSidebarCollapseButton.innerHTML = state.questionBank.sidebarCollapsed
    ? '<i data-lucide="panel-left-open"></i>'
    : '<i data-lucide="panel-left-close"></i>';
  elements.questionBankFilterButton.setAttribute("aria-expanded", String(state.questionBank.filterDrawerOpen));
  elements.questionBankFilterBackdrop.setAttribute("aria-hidden", String(!state.questionBank.filterDrawerOpen));
  if (elements.questionBankRoleName) {
    elements.questionBankRoleName.textContent = role.shortLabel;
  }
  elements.questionBankTitle.textContent = `${role.shortLabel} 질문 모음`;
  elements.questionBankDescription.textContent = personalityMode
    ? "문제를 클릭하면 권장 답변과 피해야할 답변을 확인할 수 있어요."
    : "문제를 클릭하면 모범 답안을 확인할 수 있어요.";
  renderQuestionBankStudySummary();
  renderQuestionBankDifficultyList();
  renderQuestionBankCategoryList();
  renderQuestionBankList();
};

const setQuestionBankRole = (roleId) => {
  resetQuestionBankFiltersForRole(roleId);
  state.questionBank.sort = "default";
  renderQuestionBank();
  if (elements.questionBankView.classList.contains("active")) {
    updateAppRoute("question-bank");
    syncPageSeoMeta("question-bank");
  }
};

const openPersonalityQuestionBank = () => {
  resetQuestionBankFiltersForRole("personality");
  requestViewChange("question-bank");
};

const toggleQuestionBankFilter = (filterName, value) => {
  if (value === "all") {
    state.questionBank[filterName] = [];
  } else {
    const currentValues = state.questionBank[filterName];
    state.questionBank[filterName] = currentValues.includes(value)
      ? currentValues.filter((item) => item !== value)
      : [...currentValues, value];
  }
  state.questionBank.page = 1;
  state.questionBank.expandedId = null;
  renderQuestionBank();
};

const closeQuestionBankFilterDrawer = () => {
  state.questionBank.filterDrawerOpen = false;
  elements.questionBankView?.classList.remove("filter-drawer-open");
  elements.questionBankFilterButton?.setAttribute("aria-expanded", "false");
  elements.questionBankFilterBackdrop?.setAttribute("aria-hidden", "true");
  document.body.classList.remove("question-filter-open");
};

const syncMyPageFilterDrawer = () => {
  const drawerOpen = elements.myPageView?.classList.contains("active") && state.myPage.filterDrawerOpen;
  elements.myPageView?.classList.toggle("filter-drawer-open", drawerOpen);
  elements.myPageFilterButton?.setAttribute("aria-expanded", String(drawerOpen));
  elements.myPageFilterBackdrop?.setAttribute("aria-hidden", String(!drawerOpen));
  document.body.classList.toggle("question-filter-open", Boolean(drawerOpen));
};

const closeMyPageFilterDrawer = () => {
  state.myPage.filterDrawerOpen = false;
  syncMyPageFilterDrawer();
};

const bookmarkDestinationQuestion = () => questionByProgressKey(state.questionBank.bookmarkDestinationKey);

const positionBookmarkDestinationPopover = (anchorElement) => {
  if (!anchorElement || !elements.bookmarkDestinationModal) return;
  const popover = elements.bookmarkDestinationModal;
  const margin = 12;
  const anchorRect = anchorElement.getBoundingClientRect();
  const popoverRect = popover.getBoundingClientRect();
  const popoverWidth = popoverRect.width;
  const popoverHeight = popoverRect.height;
  let left = anchorRect.left + anchorRect.width / 2 - popoverWidth / 2;
  left = Math.max(margin, Math.min(left, window.innerWidth - popoverWidth - margin));

  let top = anchorRect.bottom + 10;
  const openAbove = top + popoverHeight > window.innerHeight - margin && anchorRect.top - popoverHeight - 10 > margin;
  if (openAbove) {
    top = anchorRect.top - popoverHeight - 10;
  }

  popover.classList.toggle("above", openAbove);
  popover.style.left = `${Math.round(left)}px`;
  popover.style.top = `${Math.round(top)}px`;
  popover.style.setProperty("--popover-arrow-left", `${Math.round(anchorRect.left + anchorRect.width / 2 - left)}px`);
};

const renderBookmarkDestinationModal = (status = "") => {
  const question = bookmarkDestinationQuestion();
  if (!question) return;
  elements.bookmarkDestinationModal.classList.toggle("creating", state.questionBank.bookmarkDestinationCreatingSet);
  const studyState = getQuestionStudyState(question);
  const bookmarked = studyState.bookmarked;
  const bookmarkOption = `
    <button class="bookmark-destination-set-button bookmark-option ${bookmarked ? "added" : ""}" type="button" data-bookmark-destination-bookmark>
      <span>
        <i data-lucide="${bookmarked ? "bookmark-check" : "bookmark"}"></i>
        <span>북마크한 질문</span>
      </span>
      <strong>${bookmarked ? "저장됨" : "저장"}</strong>
    </button>
  `;

  const setOptions = state.myInterview.sets.length
    ? state.myInterview.sets
        .map((set) => {
          const alreadyAdded = (set.items || []).some((item) => item.type === "bank" && item.key === progressKey(question));
          return `
            <button class="bookmark-destination-set-button ${alreadyAdded ? "added" : ""}" type="button" data-bookmark-destination-set="${escapeHtml(set.id)}">
              <span>${escapeHtml(set.name)}</span>
              <strong>${alreadyAdded ? "저장됨" : "저장"}</strong>
            </button>
          `;
        })
        .join("")
    : '<div class="bookmark-destination-empty">생성된 면접 세트 없음</div>';
  const createSetControl = state.questionBank.bookmarkDestinationCreatingSet
    ? `
      <form class="bookmark-destination-create-form" data-bookmark-destination-create-form>
        <input id="bookmarkDestinationSetNameInput" type="text" maxlength="40" placeholder="새 면접 세트 이름" autocomplete="off" />
        <button type="submit">생성</button>
      </form>
    `
    : `
      <button class="bookmark-destination-set-button create" type="button" data-bookmark-destination-create>
        <span>
          <i data-lucide="plus"></i>
          <span>새 면접 세트 만들기</span>
        </span>
      </button>
    `;
  elements.bookmarkDestinationSetList.innerHTML = bookmarkOption + setOptions + createSetControl;
  elements.bookmarkDestinationStatus.textContent = status;
  renderIcons();
};

const showBookmarkDestinationModal = (questionId, anchorElement, roleId = state.questionBank.role) => {
  const question =
    questionBankQuestionById(questionId, roleId) ||
    allQuestionBankQuestions().find((item) => String(item.id) === String(questionId));
  if (!question) return;
  if (!canViewQuestionShortAnswer(question)) {
    showEntitlementModal("반면뿌 패밀리 전용 질문은 멤버십 등록 후 저장·연습할 수 있습니다.");
    return;
  }
  if (!requireLoginForStudySave("question_bank", "bookmark")) return;
  state.questionBank.bookmarkDestinationKey = progressKey(question);
  state.questionBank.bookmarkDestinationCreatingSet = false;
  state.questionBank.bookmarkDestinationAnchorElement = anchorElement;
  renderBookmarkDestinationModal();
  elements.bookmarkDestinationModal.classList.add("open");
  elements.bookmarkDestinationModal.setAttribute("aria-hidden", "false");
  positionBookmarkDestinationPopover(anchorElement);
  window.setTimeout(() => {
    positionBookmarkDestinationPopover(anchorElement);
    elements.bookmarkDestinationSetList.querySelector("button")?.focus();
  }, 0);
};

const hideBookmarkDestinationModal = () => {
  elements.bookmarkDestinationModal.classList.remove("open");
  elements.bookmarkDestinationModal.classList.remove("above");
  elements.bookmarkDestinationModal.classList.remove("creating");
  elements.bookmarkDestinationModal.setAttribute("aria-hidden", "true");
  elements.bookmarkDestinationModal.removeAttribute("style");
  state.questionBank.bookmarkDestinationKey = "";
  state.questionBank.bookmarkDestinationCreatingSet = false;
  state.questionBank.bookmarkDestinationAnchorElement = null;
  elements.bookmarkDestinationStatus.textContent = "";
};

const toggleBookmarkDestinationBookmark = () => {
  const question = bookmarkDestinationQuestion();
  if (!question) return;
  const studyState = getQuestionStudyState(question);
  const nextBookmarked = !studyState.bookmarked;
  setQuestionStudyState(question, { bookmarked: nextBookmarked });
  trackEvent(
    "bookmark_click",
    analyticsQuestionPayload(question, {
      source: "question_bank",
      bookmarked: nextBookmarked ? 1 : 0,
      action: nextBookmarked ? "add" : "remove",
    }),
  );
  renderStudyProgressSurfaces();
  renderBookmarkDestinationModal(nextBookmarked ? "북마크한 질문에 저장했습니다." : "북마크에서 해제했습니다.");
};

const addBookmarkDestinationToSet = (setId) => {
  const question = bookmarkDestinationQuestion();
  const targetSet = state.myInterview.sets.find((set) => set.id === setId);
  if (!question || !targetSet) return;
  const key = progressKey(question);
  const existingIndex = (targetSet.items || []).findIndex((item) => item.type === "bank" && item.key === key);
  if (existingIndex < 0 && !isPremiumUser() && (targetSet.items || []).length >= FREE_MY_INTERVIEW_MAX_ITEMS) {
    hideBookmarkDestinationModal();
    showEntitlementModal(`무료 회원은 면접 세트당 최대 ${FREE_MY_INTERVIEW_MAX_ITEMS}문항까지 담을 수 있습니다. 패스 등록 시 무제한으로 추가할 수 있어요.`);
    return;
  }
  if (existingIndex >= 0) {
    targetSet.items.splice(existingIndex, 1);
    targetSet.updatedAt = Date.now();
    writeMyInterviewSets();
    trackEvent("my_interview_question_remove", {
      source: "question_bank_bookmark_button",
      set_id: targetSet.id,
      question_key: key,
    });
    if (state.myInterview.expandedAnswerKey === key) {
      state.myInterview.expandedAnswerKey = "";
    }
    if (state.myInterview.answerEditingKey === key) {
      state.myInterview.answerEditingKey = "";
    }
    if (elements.myInterviewView?.classList.contains("active")) {
      renderMyInterview();
    }
    renderStudyProgressSurfaces();
    renderBookmarkDestinationModal(`"${targetSet.name}" 세트에서 해제했습니다.`);
    return;
  }
  targetSet.items.push({ type: "bank", key, mark: "", addedAt: Date.now() });
  targetSet.updatedAt = Date.now();
  writeMyInterviewSets();
  trackEvent("my_interview_question_add", {
    source: "question_bank_bookmark_button",
    set_id: targetSet.id,
    question_key: key,
  });
  if (elements.myInterviewView?.classList.contains("active")) {
    renderMyInterview();
  }
  renderStudyProgressSurfaces();
  renderBookmarkDestinationModal(`"${targetSet.name}" 세트에 담았습니다.`);
};

const startBookmarkDestinationSetCreate = () => {
  state.questionBank.bookmarkDestinationCreatingSet = true;
  renderBookmarkDestinationModal();
  if (state.questionBank.bookmarkDestinationAnchorElement?.isConnected) {
    positionBookmarkDestinationPopover(state.questionBank.bookmarkDestinationAnchorElement);
  }
  const shouldAutofocus = !window.matchMedia?.("(pointer: coarse)")?.matches;
  if (shouldAutofocus) {
    window.setTimeout(() => $("#bookmarkDestinationSetNameInput")?.focus(), 0);
  }
};

const createBookmarkDestinationSet = () => {
  if (!isPremiumUser() && state.myInterview.sets.length >= FREE_MY_INTERVIEW_MAX_SETS) {
    hideBookmarkDestinationModal();
    showEntitlementModal(`무료 회원은 MY 면접 세트를 최대 ${FREE_MY_INTERVIEW_MAX_SETS}개까지 만들 수 있습니다. 패스 등록 시 무제한으로 생성할 수 있어요.`);
    return;
  }
  const question = bookmarkDestinationQuestion();
  const input = $("#bookmarkDestinationSetNameInput");
  const name = input?.value.trim() || "";
  if (!question || !input) return;
  if (!name) {
    input.focus();
    return;
  }

  const key = progressKey(question);
  const set = {
    id: createMyInterviewId("set"),
    name,
    subtitle: "",
    items: [{ type: "bank", key, mark: "", addedAt: Date.now() }],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  state.myInterview.sets.unshift(set);
  writeMyInterviewSets();
  state.questionBank.bookmarkDestinationCreatingSet = false;
  trackEvent("my_interview_set_create", {
    source: "question_bank_bookmark_button",
    question_key: key,
  });
  if (elements.myInterviewView?.classList.contains("active")) {
    renderMyInterview();
  }
  renderStudyProgressSurfaces();
  renderBookmarkDestinationModal(`"${set.name}" 세트를 만들고 질문을 담았습니다.`);
};

const toggleQuestionBankStatus = (questionId, status) => {
  const question = questionBankQuestionById(questionId);
  if (!question) return;
  if (!requireLoginForStudySave("question_bank", "study_status")) return;
  const studyState = getQuestionStudyState(question);
  setQuestionStudyState(question, { status: studyState.status === status ? null : status });
  renderQuestionBankStudySummary();
  renderQuestionBankList();
};

const myPageBookmarkedQuestions = () =>
  allQuestionBankQuestions().filter((question) => getQuestionStudyState(question).bookmarked);

const myPageStatusLabel = (status) =>
  ({
    known: "대답 가능",
    confused: "연습 필요",
  })[status] || "미분류";

const myPageMatchesSearch = (question) => {
  const query = state.myPage.search.trim().toLowerCase();
  if (!query) return true;
  return [
    question.text,
    question.answer,
    question.shortAnswer,
    question.recommendedAnswer,
    question.avoidAnswer,
    question.jobRole,
    question.category,
    question.difficulty,
    ...(question.keywords || []),
  ]
    .join(" ")
    .toLowerCase()
    .includes(query);
};

const myPageFilteredBookmarks = () => {
  const roleFilter = state.myPage.role;
  const difficultyFilter = state.myPage.difficulty;
  const categoryFilter = state.myPage.category;
  const difficultyRank = (question) => QUESTION_BANK_DIFFICULTY_RANK[question.difficulty] ?? 99;

  const filtered = myPageBookmarkedQuestions().filter((question) => {
    if (roleFilter !== "all" && questionRoleId(question) !== roleFilter) return false;
    if (difficultyFilter !== "all" && question.difficulty !== difficultyFilter) return false;
    if (categoryFilter !== "all" && question.category !== categoryFilter) return false;
    return myPageMatchesSearch(question);
  });

  return filtered.sort((a, b) => {
    if (state.myPage.sort === "role") {
      return questionBankRoleById(questionRoleId(a)).shortLabel.localeCompare(
        questionBankRoleById(questionRoleId(b)).shortLabel,
        "ko",
      ) || questionBankBaseSort(a, b);
    }

    if (state.myPage.sort === "difficulty") {
      return difficultyRank(a) - difficultyRank(b) || questionBankBaseSort(a, b);
    }

    if (state.myPage.sort === "category") {
      return a.category.localeCompare(b.category, "ko") || questionBankBaseSort(a, b);
    }

    return getQuestionStudyState(b).updatedAt - getQuestionStudyState(a).updatedAt || questionBankBaseSort(a, b);
  });
};

const myPageSelectedQuestions = () =>
  state.myPage.selectedKeys
    .map((key) => questionByProgressKey(key))
    .filter((question) => question && getQuestionStudyState(question).bookmarked);

const myPageFilterOptionHtml = (type, value, label, count, active) => `
  <label class="bank-filter-option ${active ? "active" : ""}">
    <input type="checkbox" data-my-page-filter="${type}" value="${escapeHtml(value)}" ${active ? "checked" : ""} />
    <span>${escapeHtml(label)}</span>
    <strong>${count}</strong>
  </label>
`;

const syncMyPageFilterOptions = (bookmarks) => {
  const roleMatched = bookmarks
    .filter((question) => state.myPage.role === "all" || questionRoleId(question) === state.myPage.role)
    .filter(myPageMatchesSearch);
  const difficultyBase = roleMatched.filter((question) => state.myPage.category === "all" || question.category === state.myPage.category);
  const availableDifficulties = QUESTION_BANK_DIFFICULTIES.filter((difficulty) =>
    difficultyBase.some((question) => question.difficulty === difficulty),
  );

  if (state.myPage.difficulty !== "all" && !availableDifficulties.includes(state.myPage.difficulty)) {
    state.myPage.difficulty = "all";
  }

  elements.myPageDifficultyFilter.innerHTML = [
    myPageFilterOptionHtml("difficulty", "all", "전체", difficultyBase.length, state.myPage.difficulty === "all"),
    ...availableDifficulties.map((difficulty) => {
      const count = difficultyBase.filter((question) => question.difficulty === difficulty).length;
      return myPageFilterOptionHtml("difficulty", difficulty, difficulty, count, state.myPage.difficulty === difficulty);
    }),
  ].join("");

  const categories = [...new Set(
    roleMatched
      .filter((question) => state.myPage.difficulty === "all" || question.difficulty === state.myPage.difficulty)
      .map((question) => question.category),
  )].sort((a, b) => a.localeCompare(b, "ko"));

  if (state.myPage.category !== "all" && !categories.includes(state.myPage.category)) {
    state.myPage.category = "all";
  }

  elements.myPageCategoryFilter.innerHTML = [
    myPageFilterOptionHtml("category", "all", "전체", roleMatched.filter(
      (question) => state.myPage.difficulty === "all" || question.difficulty === state.myPage.difficulty,
    ).length, state.myPage.category === "all"),
    ...categories.map((category) => {
      const count = roleMatched
        .filter((question) => state.myPage.difficulty === "all" || question.difficulty === state.myPage.difficulty)
        .filter((question) => question.category === category).length;
      return myPageFilterOptionHtml("category", category, category, count, state.myPage.category === category);
    }),
  ].join("");
};

const renderMyPageFilters = (bookmarks) => {
  elements.myPageRoleFilter.innerHTML = [
    '<option value="all">전체 직무</option>',
    ...QUESTION_BANK_ROLES.filter((role) => role.enabled).map(
      (role) => `<option value="${role.id}">${escapeHtml(role.shortLabel)}</option>`,
    ),
  ].join("");
  elements.myPageRoleFilter.value = state.myPage.role;

  if (elements.myPageSearch.value !== state.myPage.search) {
    elements.myPageSearch.value = state.myPage.search;
  }
  elements.myPageSort.value = state.myPage.sort;
  syncMyPageFilterOptions(bookmarks);
};

const renderMyPageSelectionBar = (visibleQuestions) => {
  const selectedQuestions = myPageSelectedQuestions();
  const selectedCount = selectedQuestions.length;
  const visibleKeys = new Set(visibleQuestions.map((question) => progressKey(question)));
  const visibleSelectedCount = state.myPage.selectedKeys.filter((key) => visibleKeys.has(key)).length;

  elements.myPageSelectedCount.textContent = selectedCount;
  elements.myPageSelectedBar.hidden = selectedCount === 0;
  elements.myPageSelectAll.checked = visibleQuestions.length > 0 && visibleSelectedCount === visibleQuestions.length;
  elements.myPageSelectAll.indeterminate = visibleSelectedCount > 0 && visibleSelectedCount < visibleQuestions.length;
  elements.myPageQuickPracticeButton.disabled = selectedCount === 0;
  elements.myPageMockPracticeButton.disabled = selectedCount === 0;
  elements.myPageRemoveSelectedButton.disabled = selectedCount === 0;
};

const redirectUnauthenticatedMyPage = () => {
  if (!elements.myPageView?.classList.contains("active")) return;
  setView("question-bank", { replaceRoute: true });
  showAuthModal();
};

const renderMyPage = () => {
  const signedIn = Boolean(state.auth.user);
  elements.myPageSelectedBar.hidden = true;
  elements.myPageSidebar.hidden = !signedIn;

  if (!signedIn) {
    elements.myPageSignedIn.hidden = true;
    state.myPage.filterDrawerOpen = false;
    syncMyPageFilterDrawer();
    if (state.auth.ready || state.auth.client) {
      window.setTimeout(redirectUnauthenticatedMyPage, 0);
    }
    renderIcons();
    return;
  }

  elements.myPageSignedIn.hidden = false;
  syncMyPageFilterDrawer();
  const bookmarks = myPageBookmarkedQuestions();
  const bookmarkKeys = new Set(bookmarks.map((question) => progressKey(question)));
  state.myPage.selectedKeys = state.myPage.selectedKeys.filter((key) => bookmarkKeys.has(key));

  elements.myPageBookmarkCount.textContent = bookmarks.length;
  renderMyPageFilters(bookmarks);
  const visibleQuestions = myPageFilteredBookmarks();

  const hasBookmarks = bookmarks.length > 0;
  elements.myPageEmpty.hidden = hasBookmarks && visibleQuestions.length > 0;
  elements.myPageList.hidden = !hasBookmarks || visibleQuestions.length === 0;
  elements.myPageSelectAll.disabled = !visibleQuestions.length;
  elements.myPageClearSelection.disabled = !state.myPage.selectedKeys.length;

  if (!hasBookmarks) {
    elements.myPageEmpty.querySelector("strong").textContent = "아직 북마크한 질문이 없습니다.";
    elements.myPageEmpty.querySelector("p").textContent = "질문 모음에서 다시 보고 싶은 질문을 북마크해두면 이곳에 모입니다.";
    elements.myPageList.innerHTML = "";
    renderMyPageSelectionBar([]);
    renderIcons();
    return;
  }

  if (!visibleQuestions.length) {
    elements.myPageEmpty.querySelector("strong").textContent = "조건에 맞는 북마크가 없습니다.";
    elements.myPageEmpty.querySelector("p").textContent = "필터나 검색어를 조정해보세요.";
    elements.myPageList.innerHTML = "";
    renderMyPageSelectionBar([]);
    renderIcons();
    return;
  }

  elements.myPageList.innerHTML = visibleQuestions
    .map((question) => {
      const key = progressKey(question);
      const studyState = getQuestionStudyState(question);
      const selected = state.myPage.selectedKeys.includes(key);
      const personalityQuestion = isPersonalityQuestion(question);
      const expanded = state.myPage.expandedAnswerKey === key;
      const status = studyState.status || "none";
      const difficultyBadge = personalityQuestion
        ? ""
        : `<span class="bank-difficulty-badge ${questionBankDifficultyClass(question.difficulty)}">${escapeHtml(question.difficulty)}</span>`;
      const categoryBadge = personalityQuestion
        ? `<span class="personality-category-badge ${personalityCategoryClass(question.category)}">${escapeHtml(question.category)}</span>`
        : `<span>${escapeHtml(question.category)}</span>`;
      const statusBadge = personalityQuestion
        ? ""
        : `<span class="my-bookmark-status ${status}">${escapeHtml(myPageStatusLabel(studyState.status))}</span>`;
      return `
        <article class="my-bookmark-item ${selected ? "selected" : ""} ${expanded ? "expanded" : ""}" data-my-page-key="${escapeHtml(key)}">
          <label class="my-bookmark-check">
            <input type="checkbox" data-my-page-select="${escapeHtml(key)}" ${selected ? "checked" : ""} />
            <span class="sr-only">질문 선택</span>
          </label>
          <button class="my-bookmark-main my-question-answer-toggle" type="button" data-my-page-answer="${escapeHtml(key)}" aria-expanded="${expanded}">
            <span class="my-bookmark-meta">
              <span>${escapeHtml(questionBankRoleById(questionRoleId(question)).shortLabel)}</span>
              ${difficultyBadge}
              ${categoryBadge}
              ${statusBadge}
            </span>
            <strong>${escapeHtml(question.text)}</strong>
          </button>
          <div class="my-bookmark-actions">
            <button class="my-bookmark-icon-button quick" type="button" data-my-page-practice="${escapeHtml(key)}" aria-label="빠른 연습" title="빠른 연습">
              <i data-lucide="mic"></i>
            </button>
            <button class="my-bookmark-icon-button mock" type="button" data-my-page-mock="${escapeHtml(key)}" aria-label="모의면접 연습" title="모의면접 연습">
              <i data-lucide="video"></i>
            </button>
            <button class="my-bookmark-icon-button bookmark" type="button" data-my-page-unbookmark="${escapeHtml(key)}" aria-label="북마크 해제" title="북마크 해제">
              <i data-lucide="bookmark-x"></i>
            </button>
          </div>
          ${expanded ? renderListAnswerPanel(question) : ""}
        </article>
      `;
    })
    .join("");

  renderMyPageSelectionBar(visibleQuestions);
  renderIcons();
};

const toggleMyPageAnswer = (key) => {
  state.myPage.expandedAnswerKey = state.myPage.expandedAnswerKey === key ? "" : key;
  renderMyPage();
};

const setMyPageSelection = (keys) => {
  state.myPage.selectedKeys = [...new Set(keys)].filter((key) => {
    const question = questionByProgressKey(key);
    return question && getQuestionStudyState(question).bookmarked;
  });
  renderMyPage();
};

const removeMyPageBookmarks = (keys) => {
  const questionsToRemove = [...new Set(keys)]
    .map((key) => questionByProgressKey(key))
    .filter(Boolean);

  questionsToRemove.forEach((question) => {
    setQuestionStudyState(question, { bookmarked: false });
    trackEvent("bookmark_click", analyticsQuestionPayload(question, {
      source: "my_page",
      bookmarked: 0,
      action: "remove",
    }));
  });

  const removedKeys = new Set(questionsToRemove.map((question) => progressKey(question)));
  state.myPage.selectedKeys = state.myPage.selectedKeys.filter((key) => !removedKeys.has(key));
  if (removedKeys.has(state.myPage.expandedAnswerKey)) {
    state.myPage.expandedAnswerKey = "";
  }
  renderMyPage();
  renderStudyProgressSurfaces();
};

const startMyPageQuickPractice = (questionKeys = state.myPage.selectedKeys) => {
  const questionsToPractice = [...new Set(questionKeys)]
    .map((key) => questionByProgressKey(key))
    .filter(Boolean);
  if (!questionsToPractice.length) return;
  trackEvent("my_page_quick_practice_start", { question_count: questionsToPractice.length });
  openQuickPractice(questionsToPractice[0], {
    queueQuestions: questionsToPractice,
    returnView: "my-page",
  });
};

const showMyPracticeModal = () => {
  if (!myPageSelectedQuestions().length) return;
  elements.myPracticeModal.classList.add("open");
  elements.myPracticeModal.setAttribute("aria-hidden", "false");
  renderIcons();
};

const hideMyPracticeModal = () => {
  elements.myPracticeModal.classList.remove("open");
  elements.myPracticeModal.setAttribute("aria-hidden", "true");
};

const showMyBookmarkRemoveModal = (keys) => {
  const keysToRemove = [...new Set(keys)].filter((key) => questionByProgressKey(key));
  if (!keysToRemove.length) return;
  state.myPage.pendingRemoveKeys = keysToRemove;
  elements.myBookmarkConfirmModal.classList.add("open");
  elements.myBookmarkConfirmModal.setAttribute("aria-hidden", "false");
};

const hideMyBookmarkRemoveModal = () => {
  state.myPage.pendingRemoveKeys = [];
  elements.myBookmarkConfirmModal.classList.remove("open");
  elements.myBookmarkConfirmModal.setAttribute("aria-hidden", "true");
};

const confirmMyBookmarkRemove = () => {
  const keysToRemove = [...state.myPage.pendingRemoveKeys];
  hideMyBookmarkRemoveModal();
  removeMyPageBookmarks(keysToRemove);
};

const startSelectedQuestionInterview = (questionsToInterview, options = {}) => {
  if (!questionsToInterview.length) return;
  state.interviewMode = "standard";
  state.aiEvaluationConsent = false;
  state.config.role = questionRoleId(questionsToInterview[0]);
  state.config.rigor = options.label || "선택 문항";
  state.config.questionCount = questionsToInterview.length;
  state.config.prepSeconds = Math.max(0, Number(elements.myPracticePrepTime.value) || 0);
  state.config.answerSeconds = Math.max(60, Number(elements.myPracticeAnswerTime.value) || 120);
  setRecordingMode(state.recordingEnabled);
  trackEvent("selected_questions_mock_practice_start", {
    source: options.source || "my_page",
    question_count: questionsToInterview.length,
    prep_seconds: state.config.prepSeconds,
    answer_seconds: state.config.answerSeconds,
  });
  resetForInterview(questionsToInterview.map((question) => ({ ...question })));
  setView("check");
};

const confirmMyPractice = () => {
  const questionsToInterview = myPageSelectedQuestions();
  if (!questionsToInterview.length) return;
  state.pendingSessionQuestionKeys = progressKeysForQuestions(questionsToInterview);
  hideMyPracticeModal();
  showStartEnvironmentModal({
    questionKeys: state.pendingSessionQuestionKeys,
    sessionLabel: "북마크 선택 문항",
    sessionSource: "my_page",
  });
};

const createMyInterviewId = (prefix) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const normalizeMyInterviewMark = (mark) =>
  MY_INTERVIEW_MARKS.some((item) => item.id === mark) ? mark : "";

const normalizeMyInterviewFollowUps = (followUps) =>
  (Array.isArray(followUps) ? followUps : [])
    .map((followUp) => {
      if (typeof followUp === "string") {
        return { question: followUp.trim(), answer: "" };
      }
      if (!followUp || typeof followUp !== "object") return null;
      return {
        question: String(followUp.question || followUp.text || "").trim(),
        answer: String(followUp.answer || "").trim(),
      };
    })
    .filter((followUp) => followUp?.question)
    .slice(0, 20);

const normalizeMyInterviewItem = (item) => {
  if (!item || typeof item !== "object") return null;
  if (item.type === "bank" && item.key && questionByProgressKey(item.key)) {
    return {
      type: "bank",
      key: String(item.key),
      questionOverride: String(item.questionOverride || "").trim(),
      answerOverride: String(item.answerOverride || "").trim(),
      followUps: normalizeMyInterviewFollowUps(item.followUps),
      mark: normalizeMyInterviewMark(item.mark),
      mockSelected: Boolean(item.mockSelected),
      addedAt: Number(item.addedAt) || Date.now(),
    };
  }
  if (item.type === "custom" && item.text) {
    return {
      type: "custom",
      id: String(item.id || createMyInterviewId("custom")),
      roleId: questionBankRoleById(item.roleId).id,
      category: String(item.category || "기타"),
      difficulty: normalizeDifficulty(item.difficulty || "기본"),
      text: String(item.text || "").trim(),
      answer: String(item.answer || "").trim(),
      followUps: normalizeMyInterviewFollowUps(item.followUps),
      mark: normalizeMyInterviewMark(item.mark),
      mockSelected: Boolean(item.mockSelected),
      addedAt: Number(item.addedAt) || Date.now(),
    };
  }
  return null;
};

const normalizeMyInterviewSet = (set) => {
  if (!set || typeof set !== "object") return null;
  const id = String(set.id || createMyInterviewId("set"));
  const name = String(set.name || "").trim();
  if (!name) return null;
  const items = Array.isArray(set.items) ? set.items.map(normalizeMyInterviewItem).filter(Boolean) : [];
  return {
    id,
    name,
    subtitle: String(set.subtitle || "").trim(),
    items,
    sortOrder: Number.isFinite(Number(set.sortOrder)) ? Number(set.sortOrder) : 0,
    createdAt: Number(set.createdAt) || Date.now(),
    updatedAt: Number(set.updatedAt) || Date.now(),
  };
};

const readMyInterviewSets = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(MY_INTERVIEW_SETS_KEY) || "[]");
    return Array.isArray(saved) ? saved.map(normalizeMyInterviewSet).filter(Boolean) : [];
  } catch (error) {
    return [];
  }
};

const readMyInterviewDeletedSets = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(MY_INTERVIEW_DELETED_SETS_KEY) || "{}");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    const now = Date.now();
    return Object.fromEntries(
      Object.entries(saved)
        .map(([id, deletedAt]) => [String(id), Number(deletedAt) || 0])
        .filter(([id, deletedAt]) => id && deletedAt > 0 && now - deletedAt < MY_INTERVIEW_DELETED_SET_RETENTION_MS),
    );
  } catch (error) {
    return {};
  }
};

const writeMyInterviewDeletedSets = (deletedSets) => {
  try {
    localStorage.setItem(MY_INTERVIEW_DELETED_SETS_KEY, JSON.stringify(deletedSets || {}));
  } catch (error) {
    // 삭제 이력 저장에 실패해도 현재 세션에서는 세트 삭제를 계속 진행합니다.
  }
};

const markMyInterviewSetDeleted = (set) => {
  if (!set?.id || isMyInterviewBookmarkSet(set)) return;
  const deletedSets = readMyInterviewDeletedSets();
  const deletedAt = Math.max(Date.now(), Number(set.updatedAt) || 0);
  deletedSets[String(set.id)] = deletedAt;
  writeMyInterviewDeletedSets(deletedSets);
};

const isMyInterviewSetLocallyDeleted = (set, deletedSets = readMyInterviewDeletedSets()) => {
  if (!set?.id) return false;
  const deletedAt = Number(deletedSets[String(set.id)]) || 0;
  if (!deletedAt) return false;
  const updatedAt = Number(set.updatedAt) || 0;
  return deletedAt >= updatedAt;
};

const writeMyInterviewSets = ({ syncRemote = true } = {}) => {
  try {
    localStorage.setItem(MY_INTERVIEW_SETS_KEY, JSON.stringify(state.myInterview.sets));
  } catch (error) {
    // localStorage가 막힌 환경에서도 현재 세션 안의 MY 면접 화면은 계속 동작합니다.
  }
  if (syncRemote) {
    queueMyInterviewRemoteSync();
  }
};

const myInterviewSetFromRemoteRow = (row) =>
  normalizeMyInterviewSet({
    id: row.id,
    name: row.name,
    subtitle: row.subtitle,
    items: Array.isArray(row.items) ? row.items : [],
    sortOrder: Number(row.sort_order) || 0,
    createdAt: Date.parse(row.created_at || "") || Date.now(),
    updatedAt: Date.parse(row.updated_at || "") || Date.now(),
  });

const myInterviewSetToRemoteRow = (set, index = 0) => {
  if (!state.auth.user) return null;
  const normalized = normalizeMyInterviewSet({
    ...set,
    sortOrder: index,
  });
  if (!normalized) return null;
  return {
    user_id: state.auth.user.id,
    id: normalized.id,
    name: normalized.name,
    subtitle: normalized.subtitle || "",
    items: normalized.items,
    sort_order: index,
    created_at: new Date(normalized.createdAt || Date.now()).toISOString(),
    updated_at: new Date(normalized.updatedAt || Date.now()).toISOString(),
  };
};

const queueMyInterviewRemoteSync = () => {
  if (!state.auth.client || !state.auth.user || !state.myInterview.remoteLoaded) return;
  if (state.myInterview.syncTimerId) {
    window.clearTimeout(state.myInterview.syncTimerId);
  }
  state.myInterview.syncTimerId = window.setTimeout(() => {
    state.myInterview.syncTimerId = null;
    syncMyInterviewSetsToRemote().catch((error) => {
      reportAuthSyncError("my interview set sync", error);
    });
  }, 400);
};

const syncMyInterviewSetsToRemote = async ({ deleteMissing = true } = {}) => {
  if (!state.auth.client || !state.auth.user || !state.myInterview.remoteLoaded) return;
  if (state.myInterview.syncInProgress) {
    state.myInterview.syncPending = true;
    return;
  }

  state.myInterview.syncInProgress = true;
  try {
    const rows = state.myInterview.sets
      .map((set, index) => myInterviewSetToRemoteRow(set, index))
      .filter(Boolean);

    if (rows.length) {
      const { error } = await state.auth.client
        .from("my_interview_sets")
        .upsert(rows, { onConflict: "user_id,id" });
      if (error) throw error;
    }

    if (deleteMissing) {
      const localIds = new Set(rows.map((row) => row.id));
      const { data, error } = await state.auth.client
        .from("my_interview_sets")
        .select("id")
        .eq("user_id", state.auth.user.id);
      if (error) throw error;

      const remoteIdsToDelete = (data || [])
        .map((row) => row.id)
        .filter((id) => !localIds.has(id));

      if (remoteIdsToDelete.length) {
        const { error: deleteError } = await state.auth.client
          .from("my_interview_sets")
          .delete()
          .eq("user_id", state.auth.user.id)
          .in("id", remoteIdsToDelete);
        if (deleteError) throw deleteError;
      }
    }
  } finally {
    state.myInterview.syncInProgress = false;
    if (state.myInterview.syncPending) {
      state.myInterview.syncPending = false;
      queueMyInterviewRemoteSync();
    }
  }
};

const syncMyInterviewSetsFromRemote = async () => {
  if (!state.auth.client || !state.auth.user) return;

  const deletedSets = readMyInterviewDeletedSets();
  const localSets = state.myInterview.sets
    .map(normalizeMyInterviewSet)
    .filter(Boolean)
    .filter((set) => !isMyInterviewSetLocallyDeleted(set, deletedSets));
  const { data, error } = await state.auth.client
    .from("my_interview_sets")
    .select("id,name,subtitle,items,sort_order,created_at,updated_at")
    .eq("user_id", state.auth.user.id)
    .order("sort_order", { ascending: true })
    .order("updated_at", { ascending: false });
  if (error) throw error;

  const remoteSets = (data || [])
    .map(myInterviewSetFromRemoteRow)
    .filter(Boolean)
    .filter((set) => !isMyInterviewSetLocallyDeleted(set, deletedSets));
  const remoteById = new Map(remoteSets.map((set) => [set.id, set]));
  const localIds = new Set(localSets.map((set) => set.id));
  const merged = [];

  localSets.forEach((localSet) => {
    const remoteSet = remoteById.get(localSet.id);
    if (!remoteSet) {
      merged.push(localSet);
      return;
    }
    const localUpdatedAt = Number(localSet.updatedAt) || 0;
    const remoteUpdatedAt = Number(remoteSet.updatedAt) || 0;
    merged.push(remoteUpdatedAt > localUpdatedAt ? remoteSet : localSet);
  });

  remoteSets.forEach((remoteSet) => {
    if (!localIds.has(remoteSet.id)) {
      merged.push(remoteSet);
    }
  });

  state.myInterview.sets = merged.map((set, index) => ({
    ...set,
    sortOrder: index,
  }));
  state.myInterview.remoteLoaded = true;

  if (!myInterviewVisibleSets().some((set) => set.id === state.myInterview.activeSetId)) {
    state.myInterview.activeSetId = state.myInterview.sets[0]?.id || MY_INTERVIEW_BOOKMARK_SET_ID;
  }

  writeMyInterviewSets({ syncRemote: false });
  if (elements.myInterviewView?.classList.contains("active")) {
    renderMyInterview();
  }
  await syncMyInterviewSetsToRemote();
};

const isMyInterviewBookmarkSet = (setOrId) =>
  typeof setOrId === "string"
    ? setOrId === MY_INTERVIEW_BOOKMARK_SET_ID
    : Boolean(setOrId?.isBookmarkSet || setOrId?.id === MY_INTERVIEW_BOOKMARK_SET_ID);

const myInterviewBookmarkedQuestions = () =>
  myPageBookmarkedQuestions().sort(
    (a, b) => getQuestionStudyState(b).updatedAt - getQuestionStudyState(a).updatedAt || questionBankBaseSort(a, b),
  );

const myInterviewBookmarkSet = () => {
  const questions = myInterviewBookmarkedQuestions();
  return {
    id: MY_INTERVIEW_BOOKMARK_SET_ID,
    name: "북마크한 질문",
    subtitle: "",
    items: questions.map((question) => ({
      type: "bank",
      key: progressKey(question),
      addedAt: getQuestionStudyState(question).updatedAt || 0,
    })),
    createdAt: 0,
    updatedAt: questions.reduce((latest, question) => Math.max(latest, getQuestionStudyState(question).updatedAt || 0), 0),
    isBookmarkSet: true,
  };
};

const myInterviewVisibleSets = () => [myInterviewBookmarkSet(), ...state.myInterview.sets];

const myInterviewActiveSet = () =>
  myInterviewVisibleSets().find((set) => set.id === state.myInterview.activeSetId) || myInterviewVisibleSets()[0] || null;

const setMyInterviewActiveSet = (setId) => {
  const nextSet = myInterviewVisibleSets().find((set) => set.id === setId) || myInterviewVisibleSets()[0] || null;
  state.myInterview.activeSetId = nextSet?.id || "";
};

const toggleMyInterviewAnswer = (key) => {
  state.myInterview.expandedAnswerKey = state.myInterview.expandedAnswerKey === key ? "" : key;
  state.myInterview.answerEditingKey = "";
  renderMyInterview();
};

const myInterviewQuestionFromItem = (item) => {
  if (item.type === "bank") {
    const question = questionByProgressKey(item.key);
    if (!question) return null;
    const followUps = normalizeMyInterviewFollowUps(item.followUps);
    if (!item.questionOverride && !item.answerOverride && !followUps.length) return question;
    return {
      ...question,
      text: item.questionOverride || question.text,
      answer: item.answerOverride || question.answer,
      shortAnswer: item.answerOverride || question.shortAnswer,
      recommendedAnswer: item.answerOverride || question.recommendedAnswer,
      followUps,
      questionOverridden: Boolean(item.questionOverride),
      answerOverridden: Boolean(item.answerOverride),
    };
  }
  if (item.type !== "custom") return null;
  return {
    id: item.id,
    roleId: item.roleId || "process",
    jobRole: "내 질문",
    category: item.category || "기타",
    group: "custom",
    difficulty: normalizeDifficulty(item.difficulty || "기본"),
    text: item.text,
    answer: item.answer || "",
    shortAnswer: item.answer || "",
    recommendedAnswer: item.answer || "",
    avoidAnswer: "",
    questionType: "custom",
    keywords: [],
    followUps: normalizeMyInterviewFollowUps(item.followUps),
    source: "custom",
  };
};

const myInterviewQuestionsForSet = (set) =>
  (set?.items || []).map(myInterviewQuestionFromItem).filter((question) => question?.text);

const myInterviewFollowUpQuestionsForItem = (item, parentQuestion) => {
  const followUps = normalizeMyInterviewFollowUps(item.followUps);
  if (!parentQuestion || !followUps.length) return [];
  const itemKey = myInterviewItemKey(item);
  return followUps.map((followUp, index) => {
    const answer = followUp.answer || "아직 입력된 꼬리질문 답안이 없습니다.";
    return {
      ...parentQuestion,
      id: `${parentQuestion.id || itemKey}__followup_${index + 1}`,
      originalIndex: `${parentQuestion.originalIndex ?? parentQuestion.id ?? itemKey}__followup_${index + 1}`,
      text: followUp.question,
      answer,
      shortAnswer: answer,
      recommendedAnswer: answer,
      avoidAnswer: "",
      keywords: [],
      questionType: "followup",
      source: "my_interview_follow_up",
      isFollowUp: true,
      followUpAnswer: followUp.answer,
      followUpIndex: index + 1,
      parentQuestionKey: itemKey,
      parentQuestionText: parentQuestion.text,
    };
  });
};

const myInterviewSessionItemsForSet = (set) => {
  const items = set?.items || [];
  const selectedItems = items.filter((item) => item.mockSelected && myInterviewQuestionFromItem(item));
  return selectedItems.length ? selectedItems : items;
};

const myInterviewSessionQuestionsForSet = (set) =>
  myInterviewSessionItemsForSet(set).flatMap((item) => {
    const question = myInterviewQuestionFromItem(item);
    if (!question?.text) return [];
    return [question, ...myInterviewFollowUpQuestionsForItem(item, question)];
  });

const myInterviewItemKey = (item) => (item.type === "bank" ? item.key : `custom:${item.id}`);

const myInterviewDefaultSubtitle = (questionCount) => `${questionCount}개 질문으로 구성되어 있습니다.`;

const myInterviewCategoryBadge = (question) =>
  isPersonalityQuestion(question)
    ? `<span class="personality-category-badge ${personalityCategoryClass(question.category)}">${escapeHtml(question.category)}</span>`
    : `<span>${escapeHtml(question.category)}</span>`;

const myInterviewSourceLabel = (question, item) =>
  item.type === "custom" ? "내 질문" : questionBankRoleById(questionRoleId(question)).shortLabel;

const myInterviewMarkLabel = (mark) =>
  MY_INTERVIEW_MARKS.find((item) => item.id === mark)?.label || "";

const myInterviewMarkClass = (mark) => normalizeMyInterviewMark(mark) || "none";

const myInterviewMarkMatchesFilter = (item) => {
  const filter = state.myInterview.markFilter || "all";
  if (filter === "all") return true;
  const mark = normalizeMyInterviewMark(item.mark);
  if (filter === "none") return !mark;
  return mark === filter;
};

const myInterviewMockSelectedCount = (set) =>
  (set?.items || []).filter((item) => myInterviewQuestionFromItem(item) && item.mockSelected).length;

const myInterviewMockMatchesFilter = (item) =>
  state.myInterview.mockFilter === "selected" ? Boolean(item.mockSelected) : true;

const myInterviewMarkCounts = (set) => {
  const counts = { all: 0, none: 0, green: 0, yellow: 0, red: 0 };
  (set?.items || []).forEach((item) => {
    if (!myInterviewQuestionFromItem(item)) return;
    const mark = normalizeMyInterviewMark(item.mark);
    counts.all += 1;
    counts[mark || "none"] += 1;
  });
  return counts;
};

const renderMyInterviewMarkIcon = (id) => {
  const mark = normalizeMyInterviewMark(id);
  if (id === "all") {
    return `
      <span class="my-interview-mark-filter-icon all" aria-hidden="true">
        <span class="green"></span>
        <span class="yellow"></span>
        <span class="red"></span>
      </span>
    `;
  }
  if (id === "none") {
    return `<span class="my-interview-mark-filter-icon none" aria-hidden="true"></span>`;
  }
  return `<span class="my-interview-mark-filter-icon ${escapeHtml(mark)}" aria-hidden="true"></span>`;
};

const renderMyInterviewMarkFilter = (set) => {
  if (!elements.myInterviewMarkFilter) return;
  const bookmarkSet = isMyInterviewBookmarkSet(set);
  const counts = myInterviewMarkCounts(set);
  const mockSelectedCount = myInterviewMockSelectedCount(set);
  elements.myInterviewMarkFilter.hidden = bookmarkSet || counts.all === 0;
  if (elements.myInterviewMarkFilter.hidden) {
    elements.myInterviewMarkFilter.innerHTML = "";
    return;
  }
  const activeFilter = MY_INTERVIEW_MARK_FILTERS.some((filter) => filter.id === state.myInterview.markFilter)
    ? state.myInterview.markFilter
    : "all";
  state.myInterview.markFilter = activeFilter;
  state.myInterview.mockFilter = state.myInterview.mockFilter === "selected" ? "selected" : "all";
  const markFilterHtml = MY_INTERVIEW_MARK_FILTERS
    .map((filter) => `
      <button class="my-interview-mark-filter-button ${filter.id === activeFilter ? "active" : ""} ${filter.tone || ""}" type="button" data-my-interview-mark-filter="${escapeHtml(filter.id)}" aria-label="${escapeHtml(`${filter.label} ${counts[filter.id] ?? 0}개`)}" title="${escapeHtml(filter.label)}" aria-pressed="${filter.id === activeFilter}">
        ${renderMyInterviewMarkIcon(filter.id)}
      </button>
    `)
    .join("");
  elements.myInterviewMarkFilter.innerHTML = `
    ${markFilterHtml}
    <span class="my-interview-filter-divider" aria-hidden="true"></span>
    <button class="my-interview-mock-filter-button ${state.myInterview.mockFilter === "selected" ? "active" : ""}" type="button" data-my-interview-mock-filter="selected" aria-label="${escapeHtml(`모의면접 선택 ${mockSelectedCount}개만 보기`)}" title="모의면접 선택한 질문만 보기" aria-pressed="${state.myInterview.mockFilter === "selected"}">
      <i data-lucide="video"></i>
    </button>
  `;
};

const renderMyInterviewMarkMenu = (item, itemKey, disabled = false) => {
  if (disabled) return "";
  const currentMark = normalizeMyInterviewMark(item.mark);
  const open = state.myInterview.markMenuKey === itemKey;
  const options = [
    { id: "", label: "색 없음", tone: "none" },
    ...MY_INTERVIEW_MARKS,
  ];
  return `
    <div class="my-interview-mark-menu ${open ? "open" : ""}" role="menu" aria-label="질문 색상 선택">
      ${options.map((mark) => {
        const active = currentMark === mark.id;
        return `
          <button class="my-interview-mark-menu-option ${mark.tone} ${active ? "active" : ""}" type="button" role="menuitemradio" data-my-interview-mark="${escapeHtml(itemKey)}" data-my-interview-mark-value="${escapeHtml(mark.id)}" aria-label="${escapeHtml(mark.label)}" title="${escapeHtml(mark.label)}" aria-checked="${active}">
            <span class="my-interview-mark-dot"></span>
          </button>
        `;
      }).join("")}
    </div>
  `;
};

const myInterviewExportEntriesForSet = (set) =>
  (set?.items || [])
    .map((item) => {
      const question = myInterviewQuestionFromItem(item);
      if (!question?.text) return null;
      return { item, question };
    })
    .filter(Boolean)
    .map((entry, index) => ({ ...entry, index }));

const myInterviewExportParagraphs = (value, emptyText = "") => {
  const raw = String(value || "").replace(/\r\n?/g, "\n").trim();
  if (!raw) return emptyText ? [emptyText] : [];
  return answerParagraphs(raw);
};

const renderMyInterviewExportParagraphs = (value, emptyText = "") =>
  myInterviewExportParagraphs(value, emptyText)
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join("");

const myInterviewExportAnswerSections = (item, question) => {
  if (item.type === "custom") {
    return [
      {
        title: "사용자 답안",
        text: myInterviewEditableAnswerText(item, question),
        emptyText: "아직 입력된 사용자 답안이 없습니다.",
      },
    ];
  }

  if (item.answerOverride) {
    return [
      {
        title: "수정한 모범 답안",
        text: myInterviewEditableAnswerText(item, question),
        emptyText: "아직 입력된 답안이 없습니다.",
      },
    ];
  }

  if (isPersonalityQuestion(question)) {
    return [
      {
        title: "권장 답변",
        text: question.recommendedAnswer || question.answer,
        emptyText: "아직 준비된 권장 답변이 없습니다.",
      },
      ...(question.avoidAnswer
        ? [
            {
              title: "피해야할 답변",
              text: question.avoidAnswer,
              emptyText: "",
            },
          ]
        : []),
    ];
  }

  return [
    {
      title: "모범 답안",
      text: myInterviewEditableAnswerText(item, question),
      emptyText: "아직 준비된 모범 답안이 없습니다.",
    },
  ];
};

const renderMyInterviewExportAnswerSections = (item, question) =>
  myInterviewExportAnswerSections(item, question)
    .map((section) => `
      <section class="answer-section">
        <h3>${escapeHtml(section.title)}</h3>
        ${renderMyInterviewExportParagraphs(section.text, section.emptyText)}
      </section>
    `)
    .join("");

const renderMyInterviewExportFollowUps = (followUps, includeAnswers) => {
  if (!followUps.length) return "";
  return `
    <section class="followup-section">
      <h3>꼬리질문</h3>
      <ol>
        ${followUps.map((followUp) => `
          <li>
            <strong>${escapeHtml(followUp.question)}</strong>
            ${includeAnswers ? `<div class="followup-answer">${renderMyInterviewExportParagraphs(followUp.answer, "아직 입력된 꼬리질문 답안이 없습니다.")}</div>` : ""}
          </li>
        `).join("")}
      </ol>
    </section>
  `;
};

const renderMyInterviewExportQuestionCard = ({ item, question, index }, includeAnswers) => {
  const followUps = normalizeMyInterviewFollowUps(item.followUps);
  const meta = [
    myInterviewSourceLabel(question, item),
    question.category,
    item.type === "custom" || isPersonalityQuestion(question) ? "" : question.difficulty,
    myInterviewMarkLabel(item.mark),
    followUps.length ? `꼬리질문 ${followUps.length}개` : "",
  ].filter(Boolean);

  return `
    <article class="question-card">
      <div class="question-card-head">
        <span class="question-number">Q${index + 1}</span>
        <div class="question-meta">${meta.map((item) => `<span>${escapeHtml(item)}</span>`).join("")}</div>
      </div>
      <h2>${escapeHtml(question.text)}</h2>
      ${includeAnswers ? renderMyInterviewExportAnswerSections(item, question) : ""}
      ${renderMyInterviewExportFollowUps(followUps, includeAnswers)}
    </article>
  `;
};

const buildMyInterviewPrintHtml = (set, includeAnswers) => {
  const entries = myInterviewExportEntriesForSet(set);
  const subtitle = set.subtitle || myInterviewDefaultSubtitle(entries.length);
  const modeLabel = includeAnswers ? "질문 + 답변 함께" : "질문 + 꼬리질문만";
  const exportedAt = new Date().toLocaleString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(set.name)} | 반면뿌 MY 면접</title>
    <style>
      @page {
        size: A4;
        margin: 16mm 14mm;
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        background: #ffffff;
        color: #0f172a;
        font-family: Pretendard, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 12.5px;
        line-height: 1.65;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .export-document {
        display: grid;
        gap: 16px;
      }

      .document-head {
        display: grid;
        gap: 6px;
        border-bottom: 2px solid #0f172a;
        padding-bottom: 14px;
      }

      .document-kicker {
        margin: 0;
        color: #2563eb;
        font-size: 11px;
        font-weight: 900;
        letter-spacing: 0.04em;
      }

      h1 {
        margin: 0;
        color: #020617;
        font-size: 25px;
        line-height: 1.22;
        letter-spacing: 0;
        overflow-wrap: anywhere;
        word-break: keep-all;
      }

      .document-summary {
        margin: 0;
        color: #475569;
        font-size: 12px;
        font-weight: 700;
      }

      .question-list {
        display: grid;
        gap: 12px;
        margin: 0;
        padding: 0;
      }

      .question-card {
        break-inside: avoid;
        page-break-inside: avoid;
        display: grid;
        gap: 9px;
        border: 1px solid #cbd5e1;
        border-radius: 12px;
        padding: 14px;
        background: #ffffff;
      }

      .question-card-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }

      .question-number {
        display: inline-flex;
        align-items: center;
        min-height: 24px;
        border-radius: 999px;
        padding: 0 9px;
        background: #eff6ff;
        color: #2563eb;
        font-size: 11px;
        font-weight: 900;
      }

      .question-meta {
        display: flex;
        justify-content: flex-end;
        gap: 5px;
        flex-wrap: wrap;
      }

      .question-meta span {
        border-radius: 999px;
        padding: 3px 8px;
        background: #f1f5f9;
        color: #475569;
        font-size: 10.5px;
        font-weight: 800;
      }

      h2 {
        margin: 0;
        color: #020617;
        font-size: 15px;
        line-height: 1.48;
        overflow-wrap: anywhere;
        word-break: keep-all;
      }

      h3 {
        margin: 0 0 5px;
        color: #0f172a;
        font-size: 12px;
        line-height: 1.35;
      }

      .answer-section,
      .followup-section {
        border-top: 1px solid #e2e8f0;
        padding-top: 9px;
      }

      p {
        margin: 0 0 6px;
        color: #334155;
        overflow-wrap: anywhere;
        word-break: keep-all;
      }

      p:last-child {
        margin-bottom: 0;
      }

      ol {
        display: grid;
        gap: 7px;
        margin: 0;
        padding-left: 19px;
      }

      li {
        padding-left: 2px;
      }

      li strong {
        display: block;
        margin-bottom: 4px;
        color: #0f172a;
        font-size: 12.5px;
        line-height: 1.5;
        overflow-wrap: anywhere;
        word-break: keep-all;
      }

      .followup-answer {
        border-left: 3px solid #bfdbfe;
        padding-left: 9px;
      }

      @media print {
        body {
          min-width: 0;
        }
      }
    </style>
  </head>
  <body>
    <main class="export-document">
      <header class="document-head">
        <p class="document-kicker">반면뿌 MY 면접</p>
        <h1>${escapeHtml(set.name)}</h1>
        <p class="document-summary">${escapeHtml(subtitle)} | ${entries.length}개 질문 | ${escapeHtml(modeLabel)} | ${escapeHtml(exportedAt)}</p>
      </header>
      <section class="question-list">
        ${entries.map((entry) => renderMyInterviewExportQuestionCard(entry, includeAnswers)).join("")}
      </section>
    </main>
    <script>
      window.addEventListener("load", () => {
        window.setTimeout(() => {
          window.focus();
          window.print();
        }, 250);
      });
    <\/script>
  </body>
</html>`;
};

const findMyInterviewItem = (itemKey) => {
  const activeSet = myInterviewActiveSet();
  return (activeSet?.items || []).find((item) => myInterviewItemKey(item) === itemKey) || null;
};

const myInterviewDefaultAnswerText = (item, question) => {
  if (item.type === "custom") return item.answer || "";
  if (isPersonalityQuestion(question)) return question.recommendedAnswer || question.answer || "";
  return question.answer || question.shortAnswer || question.recommendedAnswer || "";
};

const myInterviewDefaultQuestionText = (item, question) => {
  if (item.type === "custom") return item.text || "";
  return questionByProgressKey(item.key)?.text || question?.text || "";
};

const myInterviewEditableQuestionText = (item, question) =>
  item.type === "bank" && item.questionOverride ? item.questionOverride : myInterviewDefaultQuestionText(item, question);

const myInterviewEditableAnswerText = (item, question) =>
  item.type === "bank" && item.answerOverride ? item.answerOverride : myInterviewDefaultAnswerText(item, question);

const myInterviewAnswerEditDraftKey = (setId, itemKey) =>
  setId && itemKey ? `${setId}::${itemKey}` : "";

const myInterviewCurrentAnswerEditDraftKey = (itemKey = state.myInterview.answerEditingKey) =>
  myInterviewAnswerEditDraftKey(myInterviewActiveSet()?.id, itemKey);

const defaultMyInterviewAnswerEditDraft = (item, question) => ({
  question: myInterviewEditableQuestionText(item, question),
  answer: myInterviewEditableAnswerText(item, question),
  followUps: normalizeMyInterviewFollowUps(item.followUps),
});

const getMyInterviewAnswerEditDraft = (item, question, itemKey) =>
  state.myInterview.answerEditDrafts[myInterviewCurrentAnswerEditDraftKey(itemKey)] ||
  defaultMyInterviewAnswerEditDraft(item, question);

const ensureMyInterviewAnswerEditDraft = (itemKey) => {
  const activeSet = myInterviewActiveSet();
  const item = findMyInterviewItem(itemKey);
  const question = item ? myInterviewQuestionFromItem(item) : null;
  const draftKey = myInterviewAnswerEditDraftKey(activeSet?.id, itemKey);
  if (!activeSet || !item || !question || !draftKey) return null;
  if (!state.myInterview.answerEditDrafts[draftKey]) {
    state.myInterview.answerEditDrafts[draftKey] = defaultMyInterviewAnswerEditDraft(item, question);
  }
  return state.myInterview.answerEditDrafts[draftKey];
};

const clearMyInterviewAnswerEditDraft = (itemKey, setId = myInterviewActiveSet()?.id) => {
  const draftKey = myInterviewAnswerEditDraftKey(setId, itemKey);
  if (draftKey) {
    delete state.myInterview.answerEditDrafts[draftKey];
  }
};

const clearMyInterviewSetAnswerEditDrafts = (setId) => {
  const prefix = setId ? `${setId}::` : "";
  if (!prefix) return;
  Object.keys(state.myInterview.answerEditDrafts)
    .filter((key) => key.startsWith(prefix))
    .forEach((key) => {
      delete state.myInterview.answerEditDrafts[key];
    });
};

const myInterviewFollowUpEditorItemHtml = (followUp = {}) => `
  <article class="my-interview-followup-editor-item" data-my-interview-followup-item>
    <label>
      <span>꼬리질문</span>
      <textarea data-my-interview-followup-question-input rows="2" maxlength="800" placeholder="면접관이 이어서 물어볼 질문을 입력하세요.">${escapeHtml(followUp.question || "")}</textarea>
    </label>
    <label>
      <span>답안</span>
      <textarea data-my-interview-followup-answer-input rows="4" maxlength="3000" placeholder="꼬리질문에 대한 답변 방향이나 준비한 답안을 입력하세요.">${escapeHtml(followUp.answer || "")}</textarea>
    </label>
    <button class="text-button" type="button" data-my-interview-followup-remove>꼬리질문 삭제</button>
  </article>
`;

const renderMyInterviewFollowUpEditor = (followUps) => {
  return `
    <div class="my-interview-followup-editor" data-my-interview-followup-editor>
      <div class="my-interview-followup-editor-head">
        <span>꼬리질문</span>
      </div>
      <div class="my-interview-followup-editor-list" data-my-interview-followup-list>
        ${
          followUps.length
            ? followUps.map(myInterviewFollowUpEditorItemHtml).join("")
            : `<p class="my-interview-followup-empty" data-my-interview-followup-empty>추가된 꼬리질문이 없습니다.</p>`
        }
      </div>
    </div>
  `;
};

const renderMyInterviewAnswerPanel = (item, question, options = {}) => {
  const key = myInterviewItemKey(item);
  const editable = options.editable !== false;
  const editing = editable && state.myInterview.answerEditingKey === key;
  const hasQuestionOverride = item.type === "bank" && Boolean(item.questionOverride);
  const hasAnswerOverride = item.type === "bank" && Boolean(item.answerOverride);
  const hasOverride = hasQuestionOverride || hasAnswerOverride;
  const title = item.type === "custom"
    ? "사용자 답안"
    : hasAnswerOverride
      ? "수정한 모범 답안"
      : isPersonalityQuestion(question)
        ? "인성 답변 가이드"
        : "모범 답안";

  if (editing) {
    const draft = getMyInterviewAnswerEditDraft(item, question, key);
    return `
      <section class="question-bank-answer my-list-answer-panel my-interview-answer-editor">
        <div class="question-bank-answer-head">
          <h3>질문/답안 수정</h3>
          <button class="outline-button my-interview-followup-add-button" type="button" data-my-interview-followup-add>꼬리질문 추가</button>
        </div>
        <label>
          <span>질문</span>
          <textarea data-my-interview-question-input rows="3" maxlength="1000" placeholder="이 면접 세트에서 사용할 질문을 입력하세요.">${escapeHtml(draft.question || "")}</textarea>
        </label>
        <label>
          <span>답안</span>
          <textarea data-my-interview-answer-input rows="7" maxlength="4000" placeholder="이 면접 세트에서 사용할 답안을 입력하세요.">${escapeHtml(draft.answer || "")}</textarea>
        </label>
        ${renderMyInterviewFollowUpEditor(Array.isArray(draft.followUps) ? draft.followUps : [])}
        <div class="my-interview-answer-edit-actions">
          <button class="black-button" type="button" data-my-interview-answer-save="${escapeHtml(key)}">저장</button>
          <button class="outline-button" type="button" data-my-interview-answer-cancel>취소</button>
          ${hasOverride ? `<button class="text-button" type="button" data-my-interview-answer-reset="${escapeHtml(key)}">기본 질문/답안으로 되돌리기</button>` : ""}
        </div>
      </section>
    `;
  }

  const answerBody = hasAnswerOverride || item.type === "custom"
    ? `<div class="model-answer-text">${renderModelAnswerHtml(myInterviewEditableAnswerText(item, question) || "아직 입력된 사용자 답안이 없습니다.")}</div>`
    : isPersonalityQuestion(question)
      ? renderPersonalityAnswerBlock(question)
      : `<div class="model-answer-text">${renderModelAnswerBlock(question)}</div>`;
  const followUps = normalizeMyInterviewFollowUps(item.followUps);
  const followUpBlock = followUps.length
    ? `
      <div class="my-interview-followups">
        <h4>꼬리질문</h4>
        <ol>
          ${followUps.map((followUp) => `
            <li>
              <strong>${escapeHtml(followUp.question)}</strong>
              <div class="my-interview-followup-answer">${renderModelAnswerHtml(followUp.answer || "아직 입력된 꼬리질문 답안이 없습니다.")}</div>
            </li>
          `).join("")}
        </ol>
      </div>
    `
    : "";

  return `
    <section class="question-bank-answer my-list-answer-panel">
      <div class="question-bank-answer-head">
        <h3>${title}</h3>
        ${editable ? `<button class="bank-answer-report-button" type="button" data-my-interview-answer-edit="${escapeHtml(key)}">
          <i data-lucide="pencil"></i>
          <span>질문/답안 수정</span>
        </button>` : ""}
      </div>
      ${answerBody}
      ${followUpBlock}
    </section>
  `;
};

const renderMyInterviewSetList = () => {
  const sets = myInterviewVisibleSets();
  const activeSet = myInterviewActiveSet();
  elements.myInterviewSetCount.textContent = sets.length;
  if (!sets.length) {
    elements.myInterviewSetList.innerHTML = "";
    return;
  }

  elements.myInterviewSetList.innerHTML = sets
    .map((set) => `
      <article class="my-interview-set-card ${set.id === activeSet?.id ? "active" : ""} ${isMyInterviewBookmarkSet(set) ? "system" : "sortable"}" data-my-interview-set-card="${escapeHtml(set.id)}">
        ${isMyInterviewBookmarkSet(set) ? "" : `
          <button class="my-interview-set-drag-handle" type="button" draggable="true" data-my-interview-set-drag="${escapeHtml(set.id)}" aria-label="${escapeHtml(set.name)} 세트 순서 변경" title="순서 변경">
            <i data-lucide="grip-vertical"></i>
          </button>
        `}
        <button class="my-interview-set-select" type="button" data-my-interview-set="${escapeHtml(set.id)}">
          <span>${escapeHtml(set.name)}</span>
          <strong>${set.items.length}개 질문</strong>
        </button>
        ${isMyInterviewBookmarkSet(set) ? "" : `<button class="my-interview-set-delete" type="button" data-my-interview-delete-set="${escapeHtml(set.id)}" aria-label="${escapeHtml(set.name)} 세트 삭제" title="세트 삭제">
          <i data-lucide="trash-2"></i>
        </button>`}
      </article>
    `)
    .join("");
};

const renderMyInterviewTitle = (set) => {
  if (isMyInterviewBookmarkSet(set)) {
    elements.myInterviewActiveSetName.textContent = set.name;
    return;
  }

  if (state.myInterview.titleEditing) {
    elements.myInterviewActiveSetName.innerHTML = `
      <span class="my-interview-title-edit">
        <label class="sr-only" for="myInterviewTitleInput">면접 세트 제목</label>
        <input id="myInterviewTitleInput" type="text" maxlength="40" value="${escapeHtml(set.name)}" autocomplete="off" />
        <button class="black-button" type="button" data-my-interview-title-save>저장</button>
        <button class="outline-button" type="button" data-my-interview-title-cancel>취소</button>
      </span>
    `;
    return;
  }

  elements.myInterviewActiveSetName.innerHTML = `
    <span>${escapeHtml(set.name)}</span>
    <button class="my-interview-title-edit-button" type="button" data-my-interview-title-edit aria-label="면접 세트 제목 수정" title="제목 수정">
      <i data-lucide="pencil"></i>
    </button>
  `;
};

const syncMyInterviewSetDrawer = () => {
  const drawerOpen = elements.myInterviewView?.classList.contains("active") && state.myInterview.setDrawerOpen;
  elements.myInterviewView?.classList.toggle("set-drawer-open", drawerOpen);
  elements.myInterviewSetDrawerButton?.setAttribute("aria-expanded", String(drawerOpen));
  elements.myInterviewSetBackdrop?.setAttribute("aria-hidden", String(!drawerOpen));
  document.body.classList.toggle("question-filter-open", drawerOpen);
};

const closeMyInterviewSetDrawer = () => {
  state.myInterview.setDrawerOpen = false;
  syncMyInterviewSetDrawer();
};

const renderMyInterviewSubtitle = (set, questionCount) => {
  if (isMyInterviewBookmarkSet(set)) {
    elements.myInterviewSubtitleEditor.innerHTML = "";
    return;
  }

  const defaultSubtitle = myInterviewDefaultSubtitle(questionCount);
  if (state.myInterview.subtitleEditing) {
    elements.myInterviewSubtitleEditor.innerHTML = `
      <div class="my-interview-subtitle-edit">
        <label class="sr-only" for="myInterviewSubtitleInput">면접 세트 부제목</label>
        <input id="myInterviewSubtitleInput" type="text" maxlength="120" value="${escapeHtml(set.subtitle)}" placeholder="${escapeHtml(defaultSubtitle)}" autocomplete="off" />
        <button class="black-button" type="button" data-my-interview-subtitle-save>저장</button>
        <button class="outline-button" type="button" data-my-interview-subtitle-cancel>취소</button>
      </div>
    `;
    return;
  }

  elements.myInterviewSubtitleEditor.innerHTML = `
    <p class="my-interview-subtitle">
      <span>${escapeHtml(set.subtitle || defaultSubtitle)}</span>
      <button class="my-interview-subtitle-edit-button" type="button" data-my-interview-subtitle-edit aria-label="면접 세트 부제목 수정" title="부제목 수정">
        <i data-lucide="pencil"></i>
      </button>
    </p>
  `;
};

const startMyInterviewSubtitleEdit = () => {
  const activeSet = myInterviewActiveSet();
  if (!activeSet || isMyInterviewBookmarkSet(activeSet)) return;
  state.myInterview.subtitleEditing = true;
  state.myInterview.titleEditing = false;
  renderMyInterview();
  window.setTimeout(() => {
    const input = $("#myInterviewSubtitleInput");
    input?.focus();
    input?.select();
  }, 0);
};

const cancelMyInterviewSubtitleEdit = () => {
  state.myInterview.subtitleEditing = false;
  renderMyInterview();
};

const saveMyInterviewSubtitle = () => {
  const activeSet = myInterviewActiveSet();
  const input = $("#myInterviewSubtitleInput");
  if (!activeSet || isMyInterviewBookmarkSet(activeSet) || !input) return;
  activeSet.subtitle = input.value.trim();
  activeSet.updatedAt = Date.now();
  state.myInterview.subtitleEditing = false;
  writeMyInterviewSets();
  renderMyInterview();
};

const startMyInterviewTitleEdit = () => {
  const activeSet = myInterviewActiveSet();
  if (!activeSet || isMyInterviewBookmarkSet(activeSet)) return;
  state.myInterview.titleEditing = true;
  state.myInterview.subtitleEditing = false;
  renderMyInterview();
  window.setTimeout(() => {
    const input = $("#myInterviewTitleInput");
    input?.focus();
    input?.select();
  }, 0);
};

const cancelMyInterviewTitleEdit = () => {
  state.myInterview.titleEditing = false;
  renderMyInterview();
};

const saveMyInterviewTitle = () => {
  const activeSet = myInterviewActiveSet();
  const input = $("#myInterviewTitleInput");
  if (!activeSet || isMyInterviewBookmarkSet(activeSet) || !input) return;
  const nextName = input.value.trim();
  if (!nextName) {
    input.focus();
    return;
  }
  activeSet.name = nextName;
  activeSet.updatedAt = Date.now();
  state.myInterview.titleEditing = false;
  writeMyInterviewSets();
  renderMyInterview();
};

const renderMyInterviewFollowUpPreview = (followUps) => {
  const normalized = normalizeMyInterviewFollowUps(followUps);
  if (!normalized.length) return "";
  const visibleFollowUps = normalized.slice(0, 3);
  const remainingCount = normalized.length - visibleFollowUps.length;
  return `
    <span class="my-interview-followup-preview" aria-label="꼬리질문 미리보기">
      ${visibleFollowUps.map((followUp) => `
        <span>
          <span class="my-interview-followup-prefix">ㄴ</span>
          <span>${escapeHtml(followUp.question)}</span>
        </span>
      `).join("")}
      ${remainingCount > 0 ? `<span class="my-interview-followup-more">+${remainingCount}개 더</span>` : ""}
    </span>
  `;
};

const renderMyInterviewQuestionList = (set) => {
  const questions = myInterviewQuestionsForSet(set);
  const bookmarkSet = isMyInterviewBookmarkSet(set);
  const bottomAddButton = elements.myInterviewDetailContent.querySelector("[data-my-interview-add-bottom]");
  const kicker = elements.myInterviewDetailContent.querySelector(".my-interview-kicker");
  elements.myInterviewDetailContent.classList.toggle("bookmark-set", bookmarkSet);
  if (kicker) {
    kicker.textContent = bookmarkSet ? "북마크" : "면접 세트";
  }
  if (bottomAddButton) {
    bottomAddButton.hidden = bookmarkSet;
  }
  renderMyInterviewTitle(set);
  renderMyInterviewSubtitle(set, questions.length);
  renderMyInterviewMarkFilter(set);
  elements.myInterviewPracticeButton.disabled = questions.length === 0;
  elements.myInterviewStartButton.disabled = questions.length === 0;
  elements.myInterviewExportButton.disabled = questions.length === 0;
  elements.myInterviewDeleteSetButton.hidden = bookmarkSet;
  elements.myInterviewSetEmpty.hidden = questions.length > 0;
  elements.myInterviewQuestionList.hidden = questions.length === 0;
  elements.myInterviewSetEmpty.innerHTML = bookmarkSet
    ? `
        <strong>북마크한 질문이 없습니다.</strong>
        <p>질문 모음에서 필요한 질문을 북마크하면 이곳에서 바로 연습할 수 있습니다.</p>
      `
    : `
        <strong>아직 질문이 없습니다.</strong>
        <p>기존 질문을 담거나 직접 만든 질문을 추가해 세트를 완성하세요.</p>
      `;

  const visibleItems = (set.items || [])
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => myInterviewQuestionFromItem(item) && (bookmarkSet || (myInterviewMarkMatchesFilter(item) && myInterviewMockMatchesFilter(item))));

  if (questions.length > 0 && !visibleItems.length) {
    if (!bookmarkSet && state.myInterview.mockFilter === "selected") {
      if (state.myInterview.markFilter !== "all" && myInterviewMockSelectedCount(set) > 0) {
        elements.myInterviewQuestionList.innerHTML = `
          <div class="my-interview-filter-empty">
            <strong>선택한 색상과 모의면접 조건에 맞는 질문이 없습니다.</strong>
            <p>다른 색상 필터를 선택하거나 모의면접 선택 필터를 해제해보세요.</p>
          </div>
        `;
        return;
      }
      elements.myInterviewQuestionList.innerHTML = `
        <div class="my-interview-filter-empty">
          <strong>모의면접 선택한 질문이 없습니다.</strong>
          <p>질문 카드의 영상 아이콘을 눌러 모의면접에 포함할 질문을 선택하세요.</p>
        </div>
      `;
      return;
    }
    elements.myInterviewQuestionList.innerHTML = `
      <div class="my-interview-filter-empty">
        <strong>선택한 색상의 질문이 없습니다.</strong>
        <p>다른 색상 필터를 선택하거나 질문에 색상을 표시해보세요.</p>
      </div>
    `;
    return;
  }

  elements.myInterviewQuestionList.innerHTML = visibleItems
    .map(({ item, index }) => {
      const question = myInterviewQuestionFromItem(item);
      if (!question) return "";
      const key = myInterviewItemKey(item);
      const sourceLabel = myInterviewSourceLabel(question, item);
      const expanded = state.myInterview.expandedAnswerKey === key;
      const followUps = normalizeMyInterviewFollowUps(item.followUps);
      const followUpCount = followUps.length;
      const mark = normalizeMyInterviewMark(item.mark);
      const difficultyBadge = item.type === "custom" || isPersonalityQuestion(question)
        ? ""
        : `<span class="bank-difficulty-badge ${questionBankDifficultyClass(question.difficulty)}">${escapeHtml(question.difficulty)}</span>`;
      const orderControl = bookmarkSet
        ? `<div class="my-interview-question-index">${index + 1}</div>`
        : `
          <div class="my-interview-order-cell">
            <button class="my-interview-drag-handle" type="button" draggable="true" data-my-interview-drag="${escapeHtml(key)}" data-my-interview-mark-menu-toggle="${escapeHtml(key)}" aria-label="${index + 1}번 질문 색상 선택 및 순서 변경" aria-haspopup="menu" aria-expanded="${state.myInterview.markMenuKey === key}" title="색상 선택 / 순서 변경">
              <i data-lucide="grip-vertical"></i>
              <span>${index + 1}</span>
            </button>
            ${renderMyInterviewMarkMenu(item, key, bookmarkSet)}
          </div>
        `;
      const mockSelected = Boolean(item.mockSelected);
      const mockSelectLabel = mockSelected ? "모의면접 선택 해제" : "모의면접 선택";
      const mockSelectButton = bookmarkSet
        ? ""
        : `
          <button class="my-bookmark-icon-button my-interview-mock-select ${mockSelected ? "active" : ""}" type="button" data-my-interview-mock-select="${escapeHtml(key)}" aria-label="${mockSelectLabel}" title="${mockSelectLabel}" aria-pressed="${mockSelected}">
            <i data-lucide="video"></i>
          </button>
        `;
      const removeLabel = bookmarkSet ? "북마크 해제" : "세트에서 제거";
      return `
        <article class="my-interview-question-item ${expanded ? "expanded" : ""} ${bookmarkSet ? "bookmark-set-item" : ""} ${mark ? `marked-${escapeHtml(mark)}` : ""} ${mockSelected ? "mock-selected" : ""}" data-my-interview-item="${escapeHtml(key)}">
          ${orderControl}
          <button class="my-bookmark-main my-question-answer-toggle" type="button" data-my-interview-answer="${escapeHtml(key)}" aria-expanded="${expanded}">
            <span class="my-bookmark-meta">
              <span>${escapeHtml(sourceLabel)}</span>
              ${difficultyBadge}
              ${myInterviewCategoryBadge(question)}
              ${followUpCount ? `<span>꼬리질문 ${followUpCount}개</span>` : ""}
            </span>
            <strong>${escapeHtml(question.text)}</strong>
            ${renderMyInterviewFollowUpPreview(followUps)}
          </button>
          <div class="my-interview-question-actions">
            ${mockSelectButton}
            <button class="my-bookmark-icon-button bookmark" type="button" data-my-interview-remove="${escapeHtml(key)}" aria-label="${removeLabel}" title="${removeLabel}">
              <i data-lucide="${bookmarkSet ? "bookmark-x" : "x"}"></i>
            </button>
          </div>
          ${expanded ? renderMyInterviewAnswerPanel(item, question, { editable: !bookmarkSet }) : ""}
        </article>
      `;
    })
    .join("");
};

const renderMyInterview = () => {
  setMyInterviewActiveSet(state.myInterview.activeSetId);
  const activeSet = myInterviewActiveSet();
  if (!activeSet) {
    state.myInterview.titleEditing = false;
    state.myInterview.subtitleEditing = false;
    state.myInterview.expandedAnswerKey = "";
    state.myInterview.answerEditingKey = "";
    state.myInterview.markMenuKey = "";
    state.myInterview.draggingKey = "";
    state.myInterview.draggingSetId = "";
  }
  syncMyInterviewSetDrawer();
  renderMyInterviewSetList();
  elements.myInterviewEmpty.hidden = Boolean(activeSet);
  elements.myInterviewDetailContent.hidden = !activeSet;
  if (activeSet) {
    renderMyInterviewQuestionList(activeSet);
  }
  renderIcons();
};

const showMyInterviewSetModal = () => {
  if (!isPremiumUser() && state.myInterview.sets.length >= FREE_MY_INTERVIEW_MAX_SETS) {
    showEntitlementModal(`무료 회원은 MY 면접 세트를 최대 ${FREE_MY_INTERVIEW_MAX_SETS}개까지 만들 수 있습니다. 패스 등록 시 무제한으로 생성할 수 있어요.`);
    return;
  }
  elements.myInterviewSetName.value = "";
  elements.myInterviewSetStatus.textContent = "";
  elements.myInterviewSetModal.classList.add("open");
  elements.myInterviewSetModal.setAttribute("aria-hidden", "false");
  window.setTimeout(() => elements.myInterviewSetName.focus(), 0);
};

const hideMyInterviewSetModal = () => {
  elements.myInterviewSetModal.classList.remove("open");
  elements.myInterviewSetModal.setAttribute("aria-hidden", "true");
  elements.myInterviewSetStatus.textContent = "";
};

const createMyInterviewSet = () => {
  if (!isPremiumUser() && state.myInterview.sets.length >= FREE_MY_INTERVIEW_MAX_SETS) {
    hideMyInterviewSetModal();
    showEntitlementModal(`무료 회원은 MY 면접 세트를 최대 ${FREE_MY_INTERVIEW_MAX_SETS}개까지 만들 수 있습니다. 패스 등록 시 무제한으로 생성할 수 있어요.`);
    return;
  }
  const name = elements.myInterviewSetName.value.trim();
  if (!name) {
    elements.myInterviewSetStatus.textContent = "면접 세트 이름을 입력해주세요.";
    elements.myInterviewSetName.focus();
    return;
  }

  const set = {
    id: createMyInterviewId("set"),
    name,
    subtitle: "",
    items: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  state.myInterview.sets.unshift(set);
  state.myInterview.activeSetId = set.id;
  state.myInterview.markFilter = "all";
  state.myInterview.mockFilter = "all";
  state.myInterview.setDrawerOpen = false;
  state.myInterview.expandedAnswerKey = "";
  state.myInterview.titleEditing = false;
  state.myInterview.subtitleEditing = false;
  state.myInterview.answerEditingKey = "";
  writeMyInterviewSets();
  hideMyInterviewSetModal();
  renderMyInterview();
};

const deleteMyInterviewActiveSet = () => {
  const activeSet = myInterviewActiveSet();
  if (!activeSet || isMyInterviewBookmarkSet(activeSet)) return;
  deleteMyInterviewSet(activeSet.id);
};

const deleteMyInterviewSet = (setId) => {
  if (isMyInterviewBookmarkSet(setId)) return;
  const targetSet = state.myInterview.sets.find((set) => set.id === setId);
  if (!targetSet) return;
  if (!window.confirm(`"${targetSet.name}" 면접 세트를 삭제할까요?`)) return;
  markMyInterviewSetDeleted(targetSet);
  state.myInterview.sets = state.myInterview.sets.filter((set) => set.id !== targetSet.id);
  clearMyInterviewSetAnswerEditDrafts(targetSet.id);
  if (state.myInterview.activeSetId === targetSet.id) {
    state.myInterview.activeSetId = state.myInterview.sets[0]?.id || MY_INTERVIEW_BOOKMARK_SET_ID;
  }
  state.myInterview.expandedAnswerKey = "";
  state.myInterview.titleEditing = false;
  state.myInterview.subtitleEditing = false;
  state.myInterview.answerEditingKey = "";
  writeMyInterviewSets();
  renderMyInterview();
};

const myInterviewCategoryOptions = () => [
  ...QUESTION_BANK_ROLES.filter((role) => role.enabled)
    .map((role) => ({
      role,
      categories: [...new Set(questionBankQuestionsForRole(role.id).map((question) => question.category))]
        .sort((a, b) => a.localeCompare(b, "ko")),
    }))
    .filter((group) => group.categories.length),
  {
    role: { id: "process", shortLabel: "기타" },
    categories: ["기타"],
  },
];

const renderMyInterviewCustomCategoryOptions = () => {
  elements.myInterviewCustomCategory.innerHTML = myInterviewCategoryOptions()
    .map(({ role, categories }) => `
      <optgroup label="${escapeHtml(role.shortLabel)}">
        ${categories.map((category) => `<option value="${escapeHtml(`${role.id}||${category}`)}">${escapeHtml(category)}</option>`).join("")}
      </optgroup>
    `)
    .join("");
};

const captureMyInterviewCustomDraft = () => {
  state.myInterview.customDraft = {
    question: elements.myInterviewCustomQuestion?.value || "",
    category: elements.myInterviewCustomCategory?.value || state.myInterview.customDraft.category || "",
    answer: elements.myInterviewCustomAnswer?.value || "",
  };
};

const clearMyInterviewCustomDraft = () => {
  state.myInterview.customDraft = {
    question: "",
    category: "",
    answer: "",
  };
};

const applyMyInterviewCustomDraft = () => {
  const draft = state.myInterview.customDraft || {};
  elements.myInterviewCustomQuestion.value = draft.question || "";
  elements.myInterviewCustomAnswer.value = draft.answer || "";
  if (draft.category && [...elements.myInterviewCustomCategory.options].some((option) => option.value === draft.category)) {
    elements.myInterviewCustomCategory.value = draft.category;
  }
  captureMyInterviewCustomDraft();
};

const renderMyInterviewExistingRoleOptions = () => {
  const bookmarkCount = myPageBookmarkedQuestions().length;
  elements.myInterviewExistingRole.innerHTML = [
    `<option value="bookmarked">북마크된 질문${bookmarkCount ? ` (${bookmarkCount})` : ""}</option>`,
    '<option value="all">전체</option>',
    ...QUESTION_BANK_ROLES.filter((role) => role.enabled)
      .map((role) => `<option value="${escapeHtml(role.id)}">${escapeHtml(role.shortLabel)}</option>`),
  ].join("");
  elements.myInterviewExistingRole.value = state.myInterview.existingRole;
};

const myInterviewExistingMatches = (question) => {
  if (state.myInterview.existingRole === "bookmarked" && !getQuestionStudyState(question).bookmarked) return false;
  if (
    state.myInterview.existingRole !== "all" &&
    state.myInterview.existingRole !== "bookmarked" &&
    questionRoleId(question) !== state.myInterview.existingRole
  ) return false;
  const query = state.myInterview.existingSearch.trim().toLowerCase();
  if (!query) return true;
  return [
    question.text,
    question.answer,
    question.shortAnswer,
    question.recommendedAnswer,
    question.avoidAnswer,
    question.category,
    question.difficulty,
    questionBankRoleById(questionRoleId(question)).shortLabel,
    ...(question.keywords || []),
  ].join(" ").toLowerCase().includes(query);
};

const renderMyInterviewExistingList = () => {
  const activeSet = myInterviewActiveSet();
  const existingKeys = new Set((activeSet?.items || []).filter((item) => item.type === "bank").map((item) => item.key));
  const selectedKeys = new Set(state.myInterview.existingSelectedKeys);
  const questions = allQuestionBankQuestions()
    .filter(myInterviewExistingMatches)
    .sort((a, b) =>
      state.myInterview.existingRole === "bookmarked"
        ? getQuestionStudyState(b).updatedAt - getQuestionStudyState(a).updatedAt || questionBankBaseSort(a, b)
        : questionBankBaseSort(a, b),
    );

  elements.myInterviewExistingSelectedCount.textContent = state.myInterview.existingSelectedKeys.length;
  elements.confirmMyInterviewExistingButton.disabled = state.myInterview.existingSelectedKeys.length === 0;
  elements.myInterviewExistingList.innerHTML = questions.length
    ? questions.map((question) => {
        const key = progressKey(question);
        const isAdded = existingKeys.has(key);
        const isSelected = selectedKeys.has(key);
        const isLocked = !canViewQuestionShortAnswer(question);
        const personalityQuestion = isPersonalityQuestion(question);
        const difficultyBadge = personalityQuestion
          ? ""
          : `<span class="bank-difficulty-badge ${questionBankDifficultyClass(question.difficulty)}">${escapeHtml(question.difficulty)}</span>`;
        const titleHtml = isLocked
          ? `<span>${escapeHtml(question.text)}</span> <span class="question-blur-tail" aria-hidden="true">반면뿌 패밀리로 전체 질문을 확인하세요</span>`
          : escapeHtml(question.text);
        return `
          <label class="my-interview-existing-item ${isAdded ? "added" : ""} ${isLocked ? "locked" : ""}">
            <input type="checkbox" data-my-interview-existing-key="${escapeHtml(key)}" ${isSelected ? "checked" : ""} ${isAdded || isLocked ? "disabled" : ""} />
            <div>
              <div class="my-bookmark-meta">
                <span>${escapeHtml(questionBankRoleById(questionRoleId(question)).shortLabel)}</span>
                ${difficultyBadge}
                ${myInterviewCategoryBadge(question)}
                ${isLocked ? LOCK_ICON_BADGE_HTML : ""}
                ${isAdded ? "<span>추가됨</span>" : ""}
              </div>
              <strong>${titleHtml}</strong>
            </div>
          </label>
        `;
      }).join("")
    : '<div class="my-interview-modal-empty">조건에 맞는 질문이 없습니다.</div>';
  renderIcons();
};

const setMyInterviewAddTab = (tab) => {
  state.myInterview.addTab = tab === "custom" ? "custom" : "existing";
  const isExisting = state.myInterview.addTab === "existing";
  elements.myInterviewExistingTab.classList.toggle("active", isExisting);
  elements.myInterviewCustomTab.classList.toggle("active", !isExisting);
  elements.myInterviewExistingTab.setAttribute("aria-selected", String(isExisting));
  elements.myInterviewCustomTab.setAttribute("aria-selected", String(!isExisting));
  elements.myInterviewExistingPanel.hidden = !isExisting;
  elements.myInterviewCustomPanel.hidden = isExisting;
};

const showMyInterviewAddModal = () => {
  const activeSet = myInterviewActiveSet();
  if (!activeSet || isMyInterviewBookmarkSet(activeSet)) {
    showMyInterviewSetModal();
    return;
  }
  state.myInterview.addTab = "existing";
  state.myInterview.existingSearch = "";
  state.myInterview.existingRole = "all";
  state.myInterview.existingSelectedKeys = [];
  elements.myInterviewExistingSearch.value = "";
  elements.myInterviewCustomStatus.textContent = "";
  renderMyInterviewExistingRoleOptions();
  renderMyInterviewCustomCategoryOptions();
  applyMyInterviewCustomDraft();
  setMyInterviewAddTab("existing");
  renderMyInterviewExistingList();
  elements.myInterviewAddModal.classList.add("open");
  elements.myInterviewAddModal.setAttribute("aria-hidden", "false");
  renderIcons();
};

const hideMyInterviewAddModal = () => {
  elements.myInterviewAddModal.classList.remove("open");
  elements.myInterviewAddModal.setAttribute("aria-hidden", "true");
  state.myInterview.existingSelectedKeys = [];
};

const showMyInterviewExportModal = () => {
  if (!isPremiumUser()) {
    showEntitlementModal("MY 면접 PDF 내보내기는 반면뿌 패밀리 전용 기능입니다.");
    return;
  }
  const activeSet = myInterviewActiveSet();
  if (!activeSet || !myInterviewExportEntriesForSet(activeSet).length) return;
  elements.myInterviewExportModal.classList.add("open");
  elements.myInterviewExportModal.setAttribute("aria-hidden", "false");
  renderIcons();
};

const hideMyInterviewExportModal = () => {
  elements.myInterviewExportModal.classList.remove("open");
  elements.myInterviewExportModal.setAttribute("aria-hidden", "true");
};

const exportMyInterviewPdf = (includeAnswers = false) => {
  if (!isPremiumUser()) {
    hideMyInterviewExportModal();
    showEntitlementModal("MY 면접 PDF 내보내기는 반면뿌 패밀리 전용 기능입니다.");
    return;
  }
  const activeSet = myInterviewActiveSet();
  if (!activeSet || !myInterviewExportEntriesForSet(activeSet).length) return;
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    window.alert("팝업 차단을 해제한 뒤 다시 시도해주세요.");
    return;
  }
  printWindow.document.open();
  printWindow.document.write(buildMyInterviewPrintHtml(activeSet, includeAnswers));
  printWindow.document.close();
  hideMyInterviewExportModal();
  trackEvent("my_interview_pdf_export", {
    set_id: activeSet.id,
    question_count: myInterviewExportEntriesForSet(activeSet).length,
    include_answers: includeAnswers ? 1 : 0,
  });
};

const addExistingQuestionsToMyInterview = () => {
  const activeSet = myInterviewActiveSet();
  if (!activeSet || isMyInterviewBookmarkSet(activeSet)) return;
  const existingKeys = new Set(activeSet.items.filter((item) => item.type === "bank").map((item) => item.key));
  const nextKeys = state.myInterview.existingSelectedKeys.filter((key) => questionByProgressKey(key) && !existingKeys.has(key));
  if (!nextKeys.length) return;
  if (!isPremiumUser() && activeSet.items.length + nextKeys.length > FREE_MY_INTERVIEW_MAX_ITEMS) {
    hideMyInterviewAddModal();
    showEntitlementModal(`무료 회원은 면접 세트당 최대 ${FREE_MY_INTERVIEW_MAX_ITEMS}문항까지 담을 수 있습니다. 패스 등록 시 무제한으로 추가할 수 있어요.`);
    return;
  }
  activeSet.items.push(...nextKeys.map((key) => ({ type: "bank", key, mark: "", addedAt: Date.now() })));
  activeSet.updatedAt = Date.now();
  state.myInterview.existingSelectedKeys = [];
  state.myInterview.expandedAnswerKey = "";
  state.myInterview.answerEditingKey = "";
  writeMyInterviewSets();
  hideMyInterviewAddModal();
  renderMyInterview();
};

const addCustomQuestionToMyInterview = () => {
  const activeSet = myInterviewActiveSet();
  if (!activeSet || isMyInterviewBookmarkSet(activeSet)) return;
  if (!isPremiumUser() && activeSet.items.length >= FREE_MY_INTERVIEW_MAX_ITEMS) {
    hideMyInterviewAddModal();
    showEntitlementModal(`무료 회원은 면접 세트당 최대 ${FREE_MY_INTERVIEW_MAX_ITEMS}문항까지 담을 수 있습니다. 패스 등록 시 무제한으로 추가할 수 있어요.`);
    return;
  }
  const text = elements.myInterviewCustomQuestion.value.trim();
  if (!text) {
    elements.myInterviewCustomStatus.textContent = "질문을 입력해주세요.";
    elements.myInterviewCustomQuestion.focus();
    return;
  }
  const [roleId = "process", category = "기타"] = elements.myInterviewCustomCategory.value.split("||");
  activeSet.items.push({
    type: "custom",
    id: createMyInterviewId("custom"),
    roleId: questionBankRoleById(roleId).id,
    category,
    difficulty: "기본",
    text,
    answer: elements.myInterviewCustomAnswer.value.trim(),
    mark: "",
    addedAt: Date.now(),
  });
  activeSet.updatedAt = Date.now();
  state.myInterview.expandedAnswerKey = "";
  state.myInterview.answerEditingKey = "";
  clearMyInterviewCustomDraft();
  writeMyInterviewSets();
  hideMyInterviewAddModal();
  renderMyInterview();
};

const removeMyInterviewQuestion = (itemKey) => {
  const activeSet = myInterviewActiveSet();
  if (!activeSet) return;
  if (isMyInterviewBookmarkSet(activeSet)) {
    const question = questionByProgressKey(itemKey);
    if (!question) return;
    setQuestionStudyState(question, { bookmarked: false });
    if (state.myInterview.expandedAnswerKey === itemKey) {
      state.myInterview.expandedAnswerKey = "";
    }
    if (state.myInterview.answerEditingKey === itemKey) {
      state.myInterview.answerEditingKey = "";
    }
    if (state.myInterview.markMenuKey === itemKey) {
      state.myInterview.markMenuKey = "";
    }
    clearMyInterviewAnswerEditDraft(itemKey, activeSet.id);
    trackEvent(
      "bookmark_click",
      analyticsQuestionPayload(question, {
        source: "my_interview_bookmark_set",
        bookmarked: 0,
        action: "remove",
      }),
    );
    renderStudyProgressSurfaces();
    return;
  }
  activeSet.items = activeSet.items.filter((item) => myInterviewItemKey(item) !== itemKey);
  activeSet.updatedAt = Date.now();
  if (state.myInterview.expandedAnswerKey === itemKey) {
    state.myInterview.expandedAnswerKey = "";
  }
  if (state.myInterview.answerEditingKey === itemKey) {
    state.myInterview.answerEditingKey = "";
  }
  if (state.myInterview.markMenuKey === itemKey) {
    state.myInterview.markMenuKey = "";
  }
  clearMyInterviewAnswerEditDraft(itemKey, activeSet.id);
  writeMyInterviewSets();
  renderMyInterview();
};

const setMyInterviewQuestionMark = (itemKey, mark) => {
  const activeSet = myInterviewActiveSet();
  const item = findMyInterviewItem(itemKey);
  if (!activeSet || isMyInterviewBookmarkSet(activeSet) || !item) return;
  const nextMark = normalizeMyInterviewMark(mark);
  state.myInterview.markMenuKey = "";
  if (item.mark === nextMark) {
    renderMyInterview();
    return;
  }
  item.mark = nextMark;
  activeSet.updatedAt = Date.now();
  writeMyInterviewSets();
  renderMyInterview();
};

const toggleMyInterviewMockSelection = (itemKey) => {
  const activeSet = myInterviewActiveSet();
  const item = findMyInterviewItem(itemKey);
  if (!activeSet || isMyInterviewBookmarkSet(activeSet) || !item) return;
  item.mockSelected = !item.mockSelected;
  activeSet.updatedAt = Date.now();
  writeMyInterviewSets();
  renderMyInterview();
};

const startMyInterviewAnswerEdit = (itemKey) => {
  if (isMyInterviewBookmarkSet(myInterviewActiveSet()) || !findMyInterviewItem(itemKey)) return;
  const hadDraft = Boolean(state.myInterview.answerEditDrafts[myInterviewCurrentAnswerEditDraftKey(itemKey)]);
  ensureMyInterviewAnswerEditDraft(itemKey);
  state.myInterview.expandedAnswerKey = itemKey;
  state.myInterview.answerEditingKey = itemKey;
  renderMyInterview();
  window.setTimeout(() => {
    const input = elements.myInterviewQuestionList.querySelector("[data-my-interview-question-input]");
    input?.focus();
    if (!hadDraft) {
      input?.select();
    }
  }, 0);
};

const cancelMyInterviewAnswerEdit = () => {
  clearMyInterviewAnswerEditDraft(state.myInterview.answerEditingKey);
  state.myInterview.answerEditingKey = "";
  renderMyInterview();
};

const myInterviewFollowUpsFromEditor = ({ includeBlank = false } = {}) =>
  [...elements.myInterviewQuestionList.querySelectorAll("[data-my-interview-followup-item]")]
    .map((row) => ({
      question: row.querySelector("[data-my-interview-followup-question-input]")?.value.trim() || "",
      answer: row.querySelector("[data-my-interview-followup-answer-input]")?.value.trim() || "",
    }))
    .filter((followUp) => includeBlank ? followUp.question || followUp.answer : followUp.question)
    .slice(0, 20);

const captureMyInterviewAnswerEditDraft = () => {
  const itemKey = state.myInterview.answerEditingKey;
  const draftKey = myInterviewCurrentAnswerEditDraftKey(itemKey);
  const questionInput = elements.myInterviewQuestionList.querySelector("[data-my-interview-question-input]");
  const answerInput = elements.myInterviewQuestionList.querySelector("[data-my-interview-answer-input]");
  if (!draftKey || !questionInput || !answerInput) return;
  state.myInterview.answerEditDrafts[draftKey] = {
    question: questionInput.value,
    answer: answerInput.value,
    followUps: myInterviewFollowUpsFromEditor({ includeBlank: true }),
  };
};

const addMyInterviewFollowUpEditorItem = () => {
  const list = elements.myInterviewQuestionList.querySelector("[data-my-interview-followup-list]");
  if (!list) return;
  list.querySelector("[data-my-interview-followup-empty]")?.remove();
  list.insertAdjacentHTML("beforeend", myInterviewFollowUpEditorItemHtml());
  captureMyInterviewAnswerEditDraft();
  const nextInput = list.querySelector("[data-my-interview-followup-item]:last-child [data-my-interview-followup-question-input]");
  nextInput?.focus();
};

const removeMyInterviewFollowUpEditorItem = (button) => {
  const row = button?.closest("[data-my-interview-followup-item]");
  const list = row?.closest("[data-my-interview-followup-list]");
  if (!row || !list) return;
  row.remove();
  if (!list.querySelector("[data-my-interview-followup-item]")) {
    list.innerHTML = `<p class="my-interview-followup-empty" data-my-interview-followup-empty>추가된 꼬리질문이 없습니다.</p>`;
  }
  captureMyInterviewAnswerEditDraft();
};

const saveMyInterviewAnswerEdit = (itemKey) => {
  const activeSet = myInterviewActiveSet();
  const item = findMyInterviewItem(itemKey);
  const questionInput = elements.myInterviewQuestionList.querySelector("[data-my-interview-question-input]");
  const answerInput = elements.myInterviewQuestionList.querySelector("[data-my-interview-answer-input]");
  if (!activeSet || isMyInterviewBookmarkSet(activeSet) || !item || !questionInput || !answerInput) return;
  captureMyInterviewAnswerEditDraft();
  const questionValue = questionInput.value.trim();
  const answerValue = answerInput.value.trim();
  const followUps = myInterviewFollowUpsFromEditor();
  if (!questionValue) {
    questionInput.focus();
    return;
  }
  item.followUps = followUps;
  if (item.type === "custom") {
    item.text = questionValue;
    item.answer = answerValue;
  } else {
    const baseQuestion = questionByProgressKey(item.key);
    const baseItem = { ...item, questionOverride: "", answerOverride: "" };
    const defaultQuestion = myInterviewDefaultQuestionText(baseItem, baseQuestion);
    const defaultAnswer = myInterviewDefaultAnswerText(baseItem, baseQuestion);
    item.questionOverride = questionValue && questionValue !== defaultQuestion ? questionValue : "";
    item.answerOverride = answerValue && answerValue !== defaultAnswer ? answerValue : "";
  }
  activeSet.updatedAt = Date.now();
  clearMyInterviewAnswerEditDraft(itemKey, activeSet.id);
  state.myInterview.answerEditingKey = "";
  writeMyInterviewSets();
  renderMyInterview();
};

const resetMyInterviewAnswerEdit = (itemKey) => {
  const activeSet = myInterviewActiveSet();
  const item = findMyInterviewItem(itemKey);
  if (!activeSet || isMyInterviewBookmarkSet(activeSet) || !item || item.type !== "bank") return;
  item.questionOverride = "";
  item.answerOverride = "";
  activeSet.updatedAt = Date.now();
  clearMyInterviewAnswerEditDraft(itemKey, activeSet.id);
  state.myInterview.answerEditingKey = "";
  writeMyInterviewSets();
  renderMyInterview();
};

const reorderMyInterviewQuestion = (sourceKey, targetKey, placement = "before") => {
  const activeSet = myInterviewActiveSet();
  if (!activeSet || isMyInterviewBookmarkSet(activeSet) || !sourceKey || !targetKey || sourceKey === targetKey) return;
  const sourceIndex = activeSet.items.findIndex((item) => myInterviewItemKey(item) === sourceKey);
  const targetIndex = activeSet.items.findIndex((item) => myInterviewItemKey(item) === targetKey);
  if (sourceIndex < 0 || targetIndex < 0) return;

  const [moved] = activeSet.items.splice(sourceIndex, 1);
  const nextTargetIndex = activeSet.items.findIndex((item) => myInterviewItemKey(item) === targetKey);
  const insertIndex = placement === "after" ? nextTargetIndex + 1 : nextTargetIndex;
  activeSet.items.splice(insertIndex, 0, moved);
  activeSet.updatedAt = Date.now();
  writeMyInterviewSets();
  renderMyInterview();
};

const reorderMyInterviewSet = (sourceSetId, targetSetId, placement = "before") => {
  if (!sourceSetId || !targetSetId || sourceSetId === targetSetId) return;
  if (isMyInterviewBookmarkSet(sourceSetId) || isMyInterviewBookmarkSet(targetSetId)) return;
  const sourceIndex = state.myInterview.sets.findIndex((set) => set.id === sourceSetId);
  const targetIndex = state.myInterview.sets.findIndex((set) => set.id === targetSetId);
  if (sourceIndex < 0 || targetIndex < 0) return;

  const [moved] = state.myInterview.sets.splice(sourceIndex, 1);
  const nextTargetIndex = state.myInterview.sets.findIndex((set) => set.id === targetSetId);
  const insertIndex = placement === "after" ? nextTargetIndex + 1 : nextTargetIndex;
  state.myInterview.sets.splice(insertIndex, 0, moved);
  state.myInterview.sets = state.myInterview.sets.map((set, index) => ({
    ...set,
    sortOrder: index,
    updatedAt: set.id === sourceSetId ? Date.now() : set.updatedAt,
  }));
  writeMyInterviewSets();
  renderMyInterview();
};

const clearMyInterviewDragIndicators = () => {
  elements.myInterviewQuestionList.querySelectorAll(".dragging, .drag-over-before, .drag-over-after").forEach((item) => {
    item.classList.remove("dragging", "drag-over-before", "drag-over-after");
  });
};

const clearMyInterviewSetDragIndicators = () => {
  elements.myInterviewSetList.querySelectorAll(".dragging, .drag-over-before, .drag-over-after").forEach((item) => {
    item.classList.remove("dragging", "drag-over-before", "drag-over-after");
  });
};

const startMyInterviewSetPractice = () => {
  const activeSet = myInterviewActiveSet();
  const questionsToPractice = myInterviewSessionQuestionsForSet(activeSet);
  if (!activeSet || !questionsToPractice.length) return;
  trackEvent("my_interview_set_quick_practice_start", {
    set_id: activeSet.id,
    question_count: questionsToPractice.length,
    selected_count: myInterviewMockSelectedCount(activeSet),
  });
  openQuickPractice(questionsToPractice[0], {
    queueQuestions: questionsToPractice,
    returnView: "my-interview",
  });
};

const startMyInterviewSetInterview = () => {
  const activeSet = myInterviewActiveSet();
  const questionsToInterview = myInterviewSessionQuestionsForSet(activeSet);
  if (!activeSet || !questionsToInterview.length) return;
  trackEvent("my_interview_set_start", {
    set_id: activeSet.id,
    question_count: questionsToInterview.length,
    selected_count: myInterviewMockSelectedCount(activeSet),
  });
  showStartEnvironmentModal({
    sessionQuestions: questionsToInterview,
    sessionLabel: activeSet.name,
    sessionSource: "my_interview",
  });
};

const quickPracticeQuestionSnapshot = (question) => question
  ? {
      ...question,
      keywords: Array.isArray(question.keywords) ? [...question.keywords] : [],
    }
  : null;

const quickPracticeQuestion = () =>
  state.quickPractice.question ||
  questionByProgressKey(state.quickPractice.questionKey) ||
  questionBankQuestionById(state.quickPractice.questionId);

const quickPracticeSequence = () => {
  const storedQuestions = (state.quickPractice.queueQuestions || []).filter(Boolean);
  if (storedQuestions.length) {
    return storedQuestions;
  }

  const queueQuestions = state.quickPractice.queueKeys.map((key) => questionByProgressKey(key)).filter(Boolean);
  if (queueQuestions.length) {
    return queueQuestions;
  }

  const filtered = filteredQuestionBankQuestions();
  if (filtered.some((question) => progressKey(question) === state.quickPractice.questionKey)) {
    return filtered;
  }
  return questionBankQuestionsForRole();
};

const quickPracticeQuestionPosition = (question) => {
  const sequence = quickPracticeSequence();
  const index = sequence.findIndex((item) => progressKey(item) === progressKey(question));
  return {
    current: index >= 0 ? index + 1 : 1,
    total: sequence.length || 1,
  };
};

const quickPracticeEstimate = (question) => {
  const minutes = Number(question.estimatedAnswerMinutes);
  if (!minutes) return "1-2분";
  if (minutes <= 1) return "1분 내외";
  return `${minutes}분 내외`;
};

const quickPracticeGuide = (question) => {
  const keywords = (question.keywords || []).slice(0, 4);
  if (keywords.length >= 3) {
    return `${keywords.join(" → ")} 순서로 답변해보세요.`;
  }
  if (keywords.length) {
    return `${keywords.join(", ")}를 먼저 짚고 공정상 의미를 연결해보세요.`;
  }
  return "핵심 개념을 먼저 정의하고, 원리와 공정상 의미를 차례로 답변해보세요.";
};

const quickPracticeRelatedQuestions = (question) =>
  questionBankQuestionsForRole()
    .filter((item) => item.id !== question.id && item.category === question.category)
    .slice(0, 4);

const quickPracticeKeywordHtml = (question) =>
  (question.keywords || []).slice(0, 5).map((keyword) => `<span>${escapeHtml(keyword)}</span>`).join("");

const setQuickPracticeStatus = (status) => {
  state.quickPractice.status = status;
  if (!elements.quickPracticeStatusChip) return;
  elements.quickPracticeStatusChip.className = `quick-practice-status ${status}`;
  elements.quickPracticeStatusChip.textContent =
    {
      idle: "연습 전",
      recording: "녹음 중",
      done: "녹음 완료",
      error: "확인 필요",
    }[status] || "연습 전";
};

const stopQuickPracticeTimer = () => {
  if (state.quickPractice.timerId) {
    clearInterval(state.quickPractice.timerId);
    state.quickPractice.timerId = null;
  }
};

const stopQuickPracticeStream = () => {
  state.quickPractice.stream?.getTracks().forEach((track) => track.stop());
  state.quickPractice.stream = null;
};

const cleanupQuickPracticeRecording = () => {
  stopQuickPracticeTimer();
  if (state.quickPractice.recorder?.state === "recording") {
    state.quickPractice.recorder.stop();
  }
  stopQuickPracticeStream();
  state.quickPractice.recorder = null;
  state.quickPractice.chunks = [];
};

const updateQuickPracticeRecorderUi = () => {
  const timeElement = $("#quickPracticeRecordTime");
  const button = $("#quickPracticeRecordButton");
  const prompt = $("#quickPracticeRecordPrompt");
  const recording = state.quickPractice.status === "recording";
  if (prompt) {
    prompt.textContent = recording ? "답변을 녹음하고 있습니다" : "녹음 버튼을 눌러 답변 연습";
  }
  if (timeElement) {
    timeElement.textContent = formatTime(state.quickPractice.elapsed);
  }
  if (button) {
    button.classList.toggle("recording", recording);
    button.setAttribute("aria-pressed", String(recording));
    button.setAttribute("aria-label", recording ? "녹음 중지" : "녹음 시작");
    button.innerHTML = recording ? '<i data-lucide="square"></i>' : '<i data-lucide="mic"></i>';
    renderIcons();
  }
};

const startQuickPracticeRecording = async () => {
  const question = quickPracticeQuestion();
  if (!question) return;
  cleanupQuickPracticeRecording();
  if (state.quickPractice.audioUrl) {
    URL.revokeObjectURL(state.quickPractice.audioUrl);
  }
  state.quickPractice.audioUrl = "";
  state.quickPractice.elapsed = 0;
  state.quickPractice.chunks = [];
  renderQuickPracticeAudioDock();

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    state.quickPractice.stream = stream;
    const recorder = createMediaRecorder(stream, ["audio/webm;codecs=opus", "audio/webm"]);
    state.quickPractice.recorder = recorder;
    recorder.addEventListener("dataavailable", (event) => {
      if (event.data.size > 0) {
        state.quickPractice.chunks.push(event.data);
      }
    });
    recorder.addEventListener("stop", () => {
      stopQuickPracticeTimer();
      stopQuickPracticeStream();
      if (state.quickPractice.audioUrl) {
        URL.revokeObjectURL(state.quickPractice.audioUrl);
      }
      const blob = new Blob(state.quickPractice.chunks, { type: state.quickPractice.chunks[0]?.type || "audio/webm" });
      state.quickPractice.audioUrl = URL.createObjectURL(blob);
      state.quickPractice.recorder = null;
      state.quickPractice.chunks = [];
      setQuickPracticeStatus("done");
      renderQuickPracticeAudioDock();
      renderQuickPracticePanel();
    });
    recorder.start();
    setQuickPracticeStatus("recording");
    updateQuickPracticeRecorderUi();
    state.quickPractice.timerId = setInterval(() => {
      state.quickPractice.elapsed += 1;
      updateQuickPracticeRecorderUi();
    }, 1000);
  } catch (error) {
    cleanupQuickPracticeRecording();
    setQuickPracticeStatus("error");
    renderQuickPracticeAudioDock("마이크 권한을 허용하면 바로 녹음 연습을 시작할 수 있습니다.");
    renderQuickPracticePanel("마이크 권한을 허용하면 바로 녹음 연습을 시작할 수 있습니다.");
  }
};

const stopQuickPracticeRecording = () => {
  if (state.quickPractice.recorder?.state === "recording") {
    state.quickPractice.recorder.stop();
  }
};

const renderQuickPracticePracticePanel = (question, notice = "") => {
  const keywordHtml = quickPracticeKeywordHtml(question);

  return `
    <div class="quick-guide-card">
      <strong><i data-lucide="zap"></i> 답변 가이드</strong>
      <p>${escapeHtml(quickPracticeGuide(question))}</p>
    </div>
    <div class="quick-keyword-block">
      <span>답변에 포함하면 좋은 키워드</span>
      <div>${keywordHtml || "<em>키워드 준비중</em>"}</div>
    </div>
  `;
};

const renderQuickPracticeAudioDock = (notice = "") => {
  if (!elements.quickPracticeAudioDock) return;
  const question = quickPracticeQuestion();
  if (!question) return;
  const hasAudio = Boolean(state.quickPractice.audioUrl && state.quickPractice.status === "done");
  const status = state.quickPractice.status || "idle";
  const audioUrl = hasAudio ? state.quickPractice.audioUrl : "";
  const existingAudio = elements.quickPracticeAudioDock.querySelector("audio[data-quick-audio='current']");

  if (
    hasAudio &&
    existingAudio?.dataset.audioUrl === audioUrl &&
    elements.quickPracticeAudioDock.dataset.status === status &&
    elements.quickPracticeAudioDock.dataset.notice === notice
  ) {
    return;
  }

  elements.quickPracticeAudioDock.dataset.status = status;
  elements.quickPracticeAudioDock.dataset.notice = notice;
  elements.quickPracticeAudioDock.innerHTML = `
    <div class="quick-record-card ${hasAudio ? "has-audio" : ""}">
      <p id="quickPracticeRecordPrompt">${status === "recording" ? "답변을 녹음하고 있습니다" : hasAudio ? "내 답변을 들으며 답안을 비교해보세요" : "녹음 버튼을 눌러 답변 연습"}</p>
      <button class="quick-record-button ${status === "recording" ? "recording" : ""}" id="quickPracticeRecordButton" type="button" aria-pressed="${status === "recording"}" aria-label="${status === "recording" ? "녹음 중지" : "녹음 시작"}">
        <i data-lucide="${status === "recording" ? "square" : "mic"}"></i>
      </button>
      <strong id="quickPracticeRecordTime">${status === "recording" ? formatTime(state.quickPractice.elapsed) : `예상 시간 ${quickPracticeEstimate(question)}`}</strong>
      ${notice ? `<span class="quick-record-notice">${escapeHtml(notice)}</span>` : ""}
      ${
        hasAudio
          ? `<div class="quick-audio-review"><audio data-quick-audio="current" data-audio-url="${escapeHtml(audioUrl)}" src="${escapeHtml(audioUrl)}" controls></audio></div>`
          : ""
      }
    </div>
  `;
  renderIcons();
};

const renderQuickPracticeAnswerPanel = (question) => {
  if (isCustomQuestion(question)) {
    return `
      <div class="quick-answer-card">
        <h2>사용자 답안</h2>
        <div class="model-answer-text">${renderModelAnswerHtml(question.answer || "아직 입력된 사용자 답안이 없습니다.")}</div>
      </div>
    `;
  }

  const personalityQuestion = isPersonalityQuestion(question);
  return `
    <div class="quick-answer-card">
      <h2>${personalityQuestion ? "인성 답변 가이드" : "모범 답안"}</h2>
      ${personalityQuestion ? renderPersonalityAnswerBlock(question) : `<div class="model-answer-text">${renderModelAnswerBlock(question)}</div>`}
    </div>
  `;
};

const renderQuickPracticeRelatedPanel = (question) => {
  const related = quickPracticeRelatedQuestions(question);
  if (!related.length) {
    return `
      <div class="quick-answer-card">
        <h2>관련 질문</h2>
        <p>같은 카테고리의 관련 질문이 아직 없습니다.</p>
      </div>
    `;
  }

  return `
    <div class="quick-related-list">
      ${related
        .map(
          (item) => `
            <button class="quick-related-item" type="button" data-quick-related-id="${item.id}">
              <span>${escapeHtml(item.difficulty)} · ${escapeHtml(item.category)}</span>
              <strong>${escapeHtml(item.text)}</strong>
            </button>
          `,
        )
        .join("")}
    </div>
  `;
};

const renderQuickPracticePanel = (notice = "") => {
  const question = quickPracticeQuestion();
  if (!question) return;

  if (state.quickPractice.tab === "answer") {
    elements.quickPracticePanel.innerHTML = renderQuickPracticeAnswerPanel(question);
  } else if (state.quickPractice.tab === "related") {
    elements.quickPracticePanel.innerHTML = renderQuickPracticeRelatedPanel(question);
  } else {
    elements.quickPracticePanel.innerHTML = renderQuickPracticePracticePanel(question, notice);
  }
  renderIcons();
};

const renderQuickPractice = () => {
  const question = quickPracticeQuestion();
  if (!question) return;
  const position = quickPracticeQuestionPosition(question);
  const studyState = getQuestionStudyState(question);
  const keywordHtml = quickPracticeKeywordHtml(question);

  elements.quickPracticeCounter.textContent = `${position.current} / ${position.total}`;
  elements.quickPracticeDifficulty.className = `bank-difficulty-badge ${questionBankDifficultyClass(question.difficulty)}`;
  elements.quickPracticeDifficulty.textContent = question.difficulty;
  elements.quickPracticeCategory.textContent = question.category;
  elements.quickPracticeTitle.textContent = question.text;
  elements.quickPracticeTopKeywords.innerHTML = keywordHtml || "<span>#키워드 준비중</span>";
  elements.quickPracticeBookmarkButton.classList.toggle("active", studyState.bookmarked);
  elements.quickPracticeBookmarkButton.setAttribute("aria-pressed", String(studyState.bookmarked));
  setQuickPracticeStatus(state.quickPractice.status || "idle");

  $$(".quick-practice-tabs [data-quick-tab]").forEach((button) => {
    button.classList.toggle("active", button.dataset.quickTab === state.quickPractice.tab);
  });

  renderQuickPracticeAudioDock();
  renderQuickPracticePanel();
  if (elements.quickPracticeView?.classList.contains("active")) {
    syncPageSeoMeta("quick-practice");
  }
};

const openQuickPractice = (question, options = {}) => {
  cleanupQuickPracticeRecording();
  if (state.quickPractice.audioUrl) {
    URL.revokeObjectURL(state.quickPractice.audioUrl);
  }
  const queueQuestions = Array.isArray(options.queueQuestions) ? options.queueQuestions.filter(Boolean) : null;
  if (question.roleId && state.questionBank.role !== question.roleId) {
    resetQuestionBankFiltersForRole(question.roleId);
  }
  state.quickPractice.questionId = question.id;
  state.quickPractice.questionKey = progressKey(question);
  state.quickPractice.question = quickPracticeQuestionSnapshot(question);
  if (queueQuestions) {
    state.quickPractice.queueKeys = progressKeysForQuestions(queueQuestions);
    state.quickPractice.queueQuestions = queueQuestions.map(quickPracticeQuestionSnapshot).filter(Boolean);
  } else if (options.clearQueue !== false) {
    state.quickPractice.queueKeys = [];
    state.quickPractice.queueQuestions = [];
  }
  state.quickPractice.returnView = options.returnView || state.quickPractice.returnView || "question-bank";
  state.quickPractice.tab = "practice";
  state.quickPractice.audioUrl = "";
  state.quickPractice.elapsed = 0;
  state.quickPractice.status = "idle";
  setView("quick-practice", options);
};

const openPracticeQuestionFromUrl = (options = {}) => {
  const questionId = readPracticeQuestionId();
  if (!questionId) return false;

  const roleId = questionBankRoleById(readPracticeRoleId()).id;
  const question = questionBankQuestionById(questionId, roleId);
  if (!question) return false;

  openQuickPractice(question, { ...options, clearQueue: true, returnView: "question-bank" });
  return true;
};

const applyQuestionBankRouteState = () => {
  const roleId = questionBankRoleById(readQuestionBankRoleId()).id;
  if (roleId !== state.questionBank.role) {
    resetQuestionBankFiltersForRole(roleId);
  }
};

const openRouteFromLocation = () => {
  if (shouldOpenSttTest()) {
    setView("stt-test", { updateRoute: false });
    return "stt-test";
  }

  const routeView = viewFromRoute();
  if (routeView === "quick-practice" || readPracticeQuestionId()) {
    if (openPracticeQuestionFromUrl({ updateRoute: false })) {
      return "quick-practice";
    }
    applyQuestionBankRouteState();
    setView("question-bank", { updateRoute: false });
    return "question-bank";
  }

  if (routeView === "question-bank") {
    applyQuestionBankRouteState();
  }

  setView(routeView, { updateRoute: false });
  if (isLegacyMyQuestionsRoute()) {
    updateAppRoute("my-interview", { replace: true });
  }
  return routeView;
};

const openNextQuickPracticeQuestion = () => {
  const question = quickPracticeQuestion();
  if (!question) return;
  const sequence = quickPracticeSequence();
  const currentIndex = sequence.findIndex((item) => progressKey(item) === progressKey(question));
  const nextQuestion = sequence[(currentIndex + 1 + sequence.length) % sequence.length] || sequence[0];
  if (nextQuestion) {
    openQuickPractice(nextQuestion, {
      clearQueue: false,
      returnView: state.quickPractice.returnView || "question-bank",
    });
  }
};

const toggleQuickPracticeBookmark = () => {
  const question = quickPracticeQuestion();
  if (!question) return;
  if (!requireLoginForStudySave("quick_practice", "bookmark")) return;
  const studyState = getQuestionStudyState(question);
  const nextBookmarked = !studyState.bookmarked;
  setQuestionStudyState(question, { bookmarked: nextBookmarked });
  trackEvent(
    "bookmark_click",
    analyticsQuestionPayload(question, {
      source: "quick_practice",
      bookmarked: nextBookmarked ? 1 : 0,
      action: nextBookmarked ? "add" : "remove",
    }),
  );
  renderQuickPractice();
};

const renderKeywordBlock = (keywords = []) => {
  const visibleKeywords = keywords.map((keyword) => String(keyword).trim()).filter(Boolean);

  if (!visibleKeywords.length) {
    return "";
  }

  return `
    <div class="keyword-block">
      <h4>Key word</h4>
      <div class="keyword-list">
        ${visibleKeywords.map((keyword) => `<span>${escapeHtml(keyword)}</span>`).join("")}
      </div>
    </div>
  `;
};

const evaluationForQuestion = (questionOrKey) => state.aiEvaluations[aiEvalKey(questionOrKey)];

const setAiEvaluationState = (questionOrKey, nextState) => {
  const key = aiEvalKey(questionOrKey);
  state.aiEvaluations[key] = {
    ...(state.aiEvaluations[key] || {}),
    ...nextState,
  };
  renderResultPage();
};

const inferAudioExtFromMime = (mimeType = "") => {
  const lower = String(mimeType || "").toLowerCase();
  if (lower.includes("mp4")) return "mp4";
  if (lower.includes("m4a") || lower.includes("aac")) return "m4a";
  if (lower.includes("ogg")) return "ogg";
  if (lower.includes("wav")) return "wav";
  return "webm";
};

const levenshteinDistanceClient = (a, b) => {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = new Uint32Array(n + 1);
  let curr = new Uint32Array(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j += 1) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      const del = prev[j] + 1;
      const ins = curr[j - 1] + 1;
      const sub = prev[j - 1] + cost;
      curr[j] = del < ins ? (del < sub ? del : sub) : (ins < sub ? ins : sub);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
};

const computeClientEditStats = (originalText, editedText, maxEditRatio = 0.28) => {
  const normOrig = String(originalText || "").replace(/\s+/g, " ").trim();
  const normEdit = String(editedText || "").replace(/\s+/g, " ").trim();
  if (!normEdit || normEdit.length < 2) {
    return { allowed: false, editRatio: 1, similarity: 0, lengthDelta: normEdit.length - normOrig.length };
  }
  if (normEdit === normOrig) {
    return { allowed: true, editRatio: 0, similarity: 1, lengthDelta: 0 };
  }
  const dist = levenshteinDistanceClient(normOrig, normEdit);
  const baseLen = Math.max(normOrig.length, 1);
  const denom = Math.max(normOrig.length, normEdit.length, 1);
  const editRatio = dist / denom;
  const maxGrowth = Math.max(35, Math.ceil(baseLen * 0.3));
  const lengthDelta = normEdit.length - normOrig.length;
  return {
    allowed: editRatio <= maxEditRatio && lengthDelta <= maxGrowth,
    editRatio,
    similarity: Math.max(0, 1 - editRatio),
    lengthDelta,
  };
};

const postAiTranscription = async (question, recording) => {
  const aiAudio = recording?.audioBlob || recording?.blob;
  if (!aiAudio) {
    throw new Error("답변 음성 파일을 찾을 수 없습니다.");
  }
  if (aiAudio.size > MAX_AI_AUDIO_BYTES) {
    throw new Error("답변 음성 파일이 25MB를 초과해 AI 채점을 진행할 수 없습니다.");
  }

  const headers = authAndAdminHeaders();
  if (!headers.Authorization && !headers["X-Admin-Key"]) {
    throw new Error("AI 채점을 이용하려면 먼저 로그인해주세요.");
  }

  const ext = inferAudioExtFromMime(aiAudio.type);
  const roleId = question.roleId || state.config.role || "process";
  const formData = new FormData();
  formData.append("action", "transcribe");
  formData.append("audio", aiAudio, `answer-${question.originalIndex}.${ext}`);
  formData.append("roleId", roleId);
  formData.append("questionId", String(question.id || ""));
  formData.append("question", question.text);
  formData.append("modelAnswer", question.answer || "");
  formData.append("keywords", JSON.stringify(question.keywords || []));
  formData.append("category", question.category || "");
  formData.append("difficulty", question.difficulty || "");
  formData.append("questionIndex", String(question.originalIndex));
  if (state.aiSessionId) {
    formData.append("sessionId", state.aiSessionId);
  }
  if (state.aiSessionRole) {
    formData.append("sessionRole", state.aiSessionRole);
  }
  if (state.aiSessionStartedAt) {
    formData.append("sessionStartedAt", state.aiSessionStartedAt);
  }
  if (Number.isFinite(Number(state.aiSessionTotal)) && Number(state.aiSessionTotal) > 0) {
    formData.append("sessionTotal", String(Math.floor(Number(state.aiSessionTotal))));
  }
  if (question.sectionLabel) {
    formData.append("sectionLabel", String(question.sectionLabel));
  }
  if (Number.isInteger(Number(question.sessionSlot))) {
    formData.append("sessionSlot", String(Number(question.sessionSlot)));
  }
  if (Number.isFinite(Number(state.aiSessionMaxSlots)) && Number(state.aiSessionMaxSlots) > 0) {
    formData.append("maxSessionSlots", String(Number(state.aiSessionMaxSlots)));
  }
  if (state.aiSessionCreditToken) {
    formData.append("sessionCreditToken", state.aiSessionCreditToken);
  }
  if (Number.isFinite(Number(recording?.durationSeconds)) && Number(recording.durationSeconds) > 0) {
    formData.append("durationSeconds", String(Math.round(Number(recording.durationSeconds))));
  }

  const response = await fetch("/api/evaluate-answer", {
    method: "POST",
    headers,
    body: formData,
  });

  const responseText = await response.text();
  let payload = {};
  try {
    payload = responseText ? JSON.parse(responseText) : {};
  } catch (error) {
    payload = {};
  }

  if (payload.sessionCreditToken && typeof payload.sessionCreditToken === "string") {
    state.aiSessionCreditToken = payload.sessionCreditToken;
  }
  if (payload.remainingAiCredits !== null && payload.remainingAiCredits !== undefined && Number.isFinite(Number(payload.remainingAiCredits))) {
    state.entitlement.aiCredits = Math.max(0, Number(payload.remainingAiCredits));
    renderEntitlementUi();
  }

  if (!response.ok || !payload.ok) {
    const fallbackMessage = responseText
      ? `음성 전사 요청 실패 (HTTP ${response.status}): ${responseText.slice(0, 180)}`
      : `음성 전사 요청 실패 (HTTP ${response.status})`;
    const err = new Error(payload.message || fallbackMessage);
    err.code = payload.code || "";
    throw err;
  }

  return payload;
};

const postAiScoreFromTranscript = async (question, { transcribeToken, transcript }) => {
  const headers = {
    "Content-Type": "application/json",
    ...authAndAdminHeaders(),
  };
  if (!headers.Authorization && !headers["X-Admin-Key"]) {
    throw new Error("AI 채점을 이용하려면 먼저 로그인해주세요.");
  }

  const response = await fetch("/api/evaluate-answer", {
    method: "POST",
    headers,
    body: JSON.stringify({
      action: "score",
      transcribeToken,
      transcript,
      modelAnswer: question.answer || "",
      keywords: question.keywords || [],
    }),
  });

  const responseText = await response.text();
  let payload = {};
  try {
    payload = responseText ? JSON.parse(responseText) : {};
  } catch (error) {
    payload = {};
  }

  if (payload.remainingAiCredits !== null && payload.remainingAiCredits !== undefined && Number.isFinite(Number(payload.remainingAiCredits))) {
    state.entitlement.aiCredits = Math.max(0, Number(payload.remainingAiCredits));
    renderEntitlementUi();
  }

  if (!response.ok || !payload.ok) {
    const err = new Error(payload.message || `AI 채점 요청 실패 (HTTP ${response.status})`);
    err.code = payload.code || "";
    throw err;
  }

  return payload.evaluation;
};

const confirmAndScoreAiTranscript = async (evalKey) => {
  const key = String(evalKey || "");
  const question = state.completedQuestions.find((item) => aiEvalKey(item) === key);
  const evaluation = evaluationForQuestion(key);
  if (!question || !evaluation || evaluation.status !== "review_transcript") return;

  const draft = String(evaluation.draftTranscript || "").trim();
  const maxEditRatio = Number(evaluation.maxEditRatio) || 0.28;
  const stats = computeClientEditStats(evaluation.originalTranscript, draft, maxEditRatio);
  if (!stats.allowed) {
    setAiEvaluationState(key, {
      ...evaluation,
      errorMessage: `오타 교정 허용 범위(원문 대비 ${Math.round(maxEditRatio * 100)}%)를 초과했습니다. 잘못 인식된 전문용어 위주로만 수정해 주세요.`,
    });
    return;
  }

  const savedSnapshot = { ...evaluation, errorMessage: "" };
  setAiEvaluationState(key, {
    status: "analyzing",
    stage: 2,
    message: "현직 면접관 기준으로 논리와 키워드를 짚고 있습니다...",
  });

  const stage3Timer = window.setTimeout(() => {
    setAiEvaluationState(key, {
      status: "analyzing",
      stage: 3,
      message: "40초 리라이팅 대본과 예상 꼬리질문을 정리하고 있습니다...",
    });
  }, 3600);

  try {
    const result = await postAiScoreFromTranscript(question, {
      transcribeToken: savedSnapshot.transcribeToken,
      transcript: draft,
    });
    window.clearTimeout(stage3Timer);
    setAiEvaluationState(key, {
      status: "complete",
      message: "코칭 리포트가 준비되었습니다.",
      result,
    });
    if (state.auth.user) {
      loadAiEvaluationReports({ force: true });
    }
  } catch (error) {
    window.clearTimeout(stage3Timer);
    if (error.code === "EDIT_LIMIT_EXCEEDED") {
      setAiEvaluationState(key, {
        ...savedSnapshot,
        errorMessage: error.message,
      });
      return;
    }
    setAiEvaluationState(key, {
      status: "error",
      code: error.code || "",
      message: error.message || "답변 분석 중 오류가 발생했습니다.",
    });
  }
};

const confirmAndScoreAllAiTranscripts = async () => {
  const keys = state.completedQuestions
    .map((q) => aiEvalKey(q))
    .filter((key) => evaluationForQuestion(key)?.status === "review_transcript");
  if (!keys.length) return;

  let cursor = 0;
  const workerCount = Math.min(3, keys.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < keys.length) {
      const idx = cursor;
      cursor += 1;
      await confirmAndScoreAiTranscript(keys[idx]);
    }
  });
  await Promise.all(workers);
};

const formatAiReportDate = (isoString) => {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
};

const roleDisplayLabel = (roleId) => {
  const labels = {
    process: "공정/양산",
    "package-test": "Package & Test",
    device: "소자",
    personality: "인성",
  };
  return labels[roleId] || roleId || "반도체";
};

const isUnansweredAiReport = (report) => report?.evaluation_json?.status === "unanswered";

const findQuestionForAiReport = (report) => {
  if (!report) return null;
  if (report.question_id && report.role_id) {
    const exact = questionBankQuestionById(report.question_id, report.role_id);
    if (exact) return exact;
  }
  if (report.question_id) {
    const byId = allQuestionBankQuestions().find((q) => String(q.id) === String(report.question_id));
    if (byId) return byId;
  }
  const text = String(report.question_text || "").trim();
  if (text) {
    return allQuestionBankQuestions().find((q) => String(q.text || "").trim() === text) || null;
  }
  return null;
};

const renderReportBookmarkButton = (question) => {
  if (!question) return "";
  const bankQuestion = questionBankQuestionById(question.id, question.roleId);
  if (!bankQuestion) return "";
  const saved = isQuestionSavedToLibrary(bankQuestion);
  const label = saved ? "저장됨" : "MY 면접 담기";
  const title = saved ? "MY 면접에 저장됨 (클릭해 세트 변경)" : "MY 면접에 담기";
  return `
    <button
      class="ai-report-bookmark-btn ${saved ? "active" : ""}"
      type="button"
      data-report-bookmark="${escapeHtml(bankQuestion.id)}"
      data-report-role="${escapeHtml(bankQuestion.roleId || "process")}"
      aria-pressed="${saved}"
      title="${escapeHtml(title)}"
    >
      <i data-lucide="${saved ? "bookmark-check" : "bookmark"}"></i>
      <span>${escapeHtml(label)}</span>
    </button>
  `;
};

const groupAiReportsBySession = (reports = []) => {
  const safeReports = Array.isArray(reports) ? reports : [];
  const keyedSessions = new Map();
  const legacyRows = [];

  for (const report of safeReports) {
    const sid = String(report?.evaluation_json?.sessionId || "").trim();
    if (sid) {
      if (!keyedSessions.has(sid)) keyedSessions.set(sid, []);
      keyedSessions.get(sid).push(report);
    } else {
      legacyRows.push(report);
    }
  }

  const rawGroups = Array.from(keyedSessions.entries()).map(([key, items]) => ({ key, items }));

  // Cluster legacy reports without sessionId by 15-minute window
  const sortedLegacy = [...legacyRows].sort((a, b) => {
    const ta = new Date(a?.created_at || 0).getTime() || 0;
    const tb = new Date(b?.created_at || 0).getTime() || 0;
    return ta - tb;
  });
  let currentCluster = null;
  let lastTs = 0;
  for (const row of sortedLegacy) {
    const ts = new Date(row?.created_at || 0).getTime() || 0;
    if (!currentCluster || ts - lastTs > 15 * 60 * 1000) {
      currentCluster = { key: `legacy-${row.id || ts}`, items: [] };
      rawGroups.push(currentCluster);
    }
    currentCluster.items.push(row);
    lastTs = ts;
  }

  const sessions = rawGroups.map((group) => {
    const items = [...group.items].sort((a, b) => {
      const sa = a?.evaluation_json?.sessionSlot;
      const sb = b?.evaluation_json?.sessionSlot;
      const slotA = sa !== null && sa !== undefined && sa !== "" && Number.isInteger(Number(sa)) ? Number(sa) : 999;
      const slotB = sb !== null && sb !== undefined && sb !== "" && Number.isInteger(Number(sb)) ? Number(sb) : 999;
      if (slotA !== slotB) return slotA - slotB;
      const ta = new Date(a?.created_at || 0).getTime() || 0;
      const tb = new Date(b?.created_at || 0).getTime() || 0;
      return ta - tb;
    });

    const startedCandidates = items
      .map((item) => item?.evaluation_json?.sessionStartedAt || item?.created_at)
      .filter(Boolean)
      .sort((a, b) => (new Date(a).getTime() || 0) - (new Date(b).getTime() || 0));
    const startedAt = startedCandidates[0] || items[0]?.created_at || "";

    const latestAt = items
      .map((item) => new Date(item?.created_at || 0).getTime() || 0)
      .reduce((max, t) => Math.max(max, t), 0);

    const roleFromMeta = items.map((item) => item?.evaluation_json?.sessionRole).find(Boolean);
    const nonPersonalityRole = items.map((item) => item?.role_id).find((role) => role && role !== "personality");
    const sessionRole = roleFromMeta || nonPersonalityRole || items[0]?.role_id || "process";

    const scoredItems = items.filter((item) => !isUnansweredAiReport(item));
    const unansweredCount = items.length - scoredItems.length;
    const avgScore = scoredItems.length
      ? Math.round(scoredItems.reduce((sum, item) => sum + (Number(item?.total_score) || 0), 0) / scoredItems.length)
      : null;
    const ids = items.map((item) => item?.id).filter(Boolean);

    return {
      key: group.key,
      items,
      startedAt,
      latestAt,
      sessionRole,
      scoredItems,
      unansweredCount,
      avgScore,
      ids,
    };
  });

  sessions.sort((a, b) => b.latestAt - a.latestAt);
  return sessions.map((session, idx) => ({
    ...session,
    roundNumber: sessions.length - idx,
  }));
};

const renderAiEvaluationHistory = () => {
  const card = elements.aiReportHistoryCard;
  const listEl = elements.aiReportHistoryList;
  const countEl = elements.aiReportHistoryCount;
  if (!card || !listEl) return;

  const signedIn = Boolean(state.auth.user);
  if (!signedIn) {
    card.hidden = true;
    listEl.innerHTML = "";
    return;
  }

  const reports = Array.isArray(state.aiReports) ? state.aiReports : [];
  const sessions = groupAiReportsBySession(reports);
  card.hidden = false;
  if (countEl) {
    countEl.textContent = `${sessions.length}회`;
  }

  if (!sessions.length) {
    listEl.innerHTML = `<p class="ai-history-empty">${state.aiReportsLoading ? "평가 기록을 불러오는 중입니다..." : "아직 저장된 AI 평가 기록이 없습니다. AI 모의면접을 진행하면 이곳에 회차별로 자동 저장됩니다."}</p>`;
    return;
  }

  listEl.innerHTML = sessions
    .map((session) => {
      const dateText = formatAiReportDate(session.startedAt);
      const roleLabel = roleDisplayLabel(session.sessionRole);
      const scoreBadge = session.avgScore !== null
        ? `<span class="ai-history-score">평균 ${session.avgScore}점</span>`
        : `<span class="ai-history-score is-unanswered">무응답</span>`;
      const unansweredPill = session.unansweredCount > 0
        ? `<span class="ai-history-unanswered-pill">무응답 ${session.unansweredCount}문항</span>`
        : "";

      const questionsHtml = session.items
        .map((report, idx) => {
          const ev = report.evaluation_json || {};
          const bankQuestion = findQuestionForAiReport(report);
          const bookmarkBtn = renderReportBookmarkButton(bankQuestion);
          const sectionLabel = ev.sectionLabel || "";
          const metaPills = `
            <span class="ai-history-q-num">Q${idx + 1}</span>
            ${sectionLabel ? `<span class="ai-history-q-section">${escapeHtml(sectionLabel)}</span>` : ""}
            ${report.category ? `<span class="ai-history-q-cat">${escapeHtml(report.category)}</span>` : ""}
          `;

          if (isUnansweredAiReport(report)) {
            return `
              <div class="ai-history-q-item is-unanswered">
                <div class="ai-history-q-main">
                  <div class="ai-history-meta">${metaPills}</div>
                  <strong class="ai-history-q-text">${escapeHtml(report.question_text || "질문")}</strong>
                </div>
                <div class="ai-history-q-right">
                  ${bookmarkBtn}
                  <span class="ai-history-score is-unanswered">무응답</span>
                </div>
              </div>
            `;
          }

          const score = Number.isFinite(Number(report.total_score)) ? Math.round(Number(report.total_score)) : "-";
          return `
            <details class="ai-history-q-item">
              <summary class="ai-history-q-summary">
                <div class="ai-history-q-main">
                  <div class="ai-history-meta">${metaPills}</div>
                  <strong class="ai-history-q-text">${escapeHtml(report.question_text || "질문")}</strong>
                </div>
                <div class="ai-history-q-right">
                  ${bookmarkBtn}
                  <span class="ai-history-score">${escapeHtml(score)}점</span>
                  <i class="ai-history-chevron" data-lucide="chevron-down"></i>
                </div>
              </summary>
              <div class="ai-history-q-body">
                ${renderAiEvaluationDetail({ ...(ev || {}), transcript: ev.transcript || report.transcript || "", totalScore: score }, { question: bankQuestion, showActions: Boolean(bankQuestion) })}
              </div>
            </details>
          `;
        })
        .join("");

      return `
        <details class="ai-history-session">
          <summary class="ai-history-session-summary">
            <div class="ai-history-session-main">
              <div class="ai-history-meta">
                <span class="ai-history-round">${session.roundNumber}회차</span>
                <span class="ai-history-role">${escapeHtml(roleLabel)}</span>
                ${dateText ? `<span>${escapeHtml(dateText)}</span>` : ""}
              </div>
              <div class="ai-history-session-sub">
                <span>응답 ${session.scoredItems.length} / ${session.items.length}문항</span>
                ${unansweredPill}
              </div>
            </div>
            <div class="ai-history-right">
              ${scoreBadge}
              <i class="ai-history-chevron" data-lucide="chevron-down"></i>
            </div>
          </summary>
          <div class="ai-history-session-body">
            <div class="ai-history-q-list">
              ${questionsHtml}
            </div>
            <div class="ai-history-delete-row">
              <button class="ai-history-delete-btn" type="button" data-delete-ai-session="${escapeHtml(session.ids.join(","))}">이 회차 삭제</button>
            </div>
          </div>
        </details>
      `;
    })
    .join("");
  renderIcons();
};

const loadAiEvaluationReports = async ({ force = false } = {}) => {
  const token = state.auth.session?.access_token;
  if (!state.auth.user || !token) {
    state.aiReports = [];
    state.aiReportsLoaded = false;
    renderAiEvaluationHistory();
    return;
  }
  if (state.aiReportsLoading) return;
  if (state.aiReportsLoaded && !force) {
    renderAiEvaluationHistory();
    return;
  }

  state.aiReportsLoading = true;
  renderAiEvaluationHistory();
  try {
    const response = await fetch("/api/ai-reports", {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) return;
    const data = await response.json().catch(() => null);
    if (data?.ok && Array.isArray(data.reports)) {
      state.aiReports = data.reports;
      state.aiReportsLoaded = true;
    }
  } catch (error) {
    console.warn("AI reports load failed:", error);
  } finally {
    state.aiReportsLoading = false;
    renderAiEvaluationHistory();
  }
};

const deleteAiEvaluationSession = async (idsCsv) => {
  const token = state.auth.session?.access_token;
  const ids = String(idsCsv || "").split(",").map((id) => id.trim()).filter(Boolean);
  if (!ids.length || !state.auth.user || !token) return;
  if (!window.confirm("이 회차의 AI 평가 리포트를 모두 삭제할까요?")) return;
  try {
    const response = await fetch(`/api/ai-reports?ids=${encodeURIComponent(ids.join(","))}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) return;
    const deletedSet = new Set(ids);
    state.aiReports = state.aiReports.filter((item) => !deletedSet.has(item.id));
    renderAiEvaluationHistory();
  } catch (error) {
    console.warn("AI session delete failed:", error);
  }
};

const saveUnansweredAiReports = async (unansweredQuestions = []) => {
  const token = state.auth.session?.access_token;
  if (!state.auth.user || !token || !unansweredQuestions.length || !state.aiSessionId) return;
  try {
    const items = unansweredQuestions.map((question) => ({
      sessionId: state.aiSessionId,
      sessionRole: state.aiSessionRole || state.config.role || "process",
      sessionStartedAt: state.aiSessionStartedAt || new Date().toISOString(),
      sessionSlot: Number.isInteger(Number(question.sessionSlot)) ? Number(question.sessionSlot) : 0,
      sessionTotal: Math.max(1, Number(state.aiSessionTotal) || state.completedQuestions.length || 1),
      sectionLabel: question.sectionLabel || "",
      roleId: question.roleId || state.config.role || "process",
      questionId: String(question.id || ""),
      category: question.category || "",
      difficulty: question.difficulty || "",
      questionText: String(question.text || ""),
    }));
    await fetch("/api/ai-reports", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ items }),
    });
  } catch (error) {
    console.warn("Unanswered AI report save failed:", error);
  }
};

const startAiEvaluations = async () => {
  if (state.interviewMode !== "ai" || state.aiEvaluating) return;

  state.aiEvaluating = true;

  const validTargets = [];
  for (const question of state.completedQuestions) {
    const key = aiEvalKey(question);
    const recording = recordingForQuestion(question.originalIndex, question);
    const aiAudio = recording?.audioBlob || recording?.blob;
    if (!aiAudio) {
      setAiEvaluationState(key, { status: "unanswered" });
      continue;
    }

    const signal = await inspectAudioBlobSignal(aiAudio);
    if (signal.silent) {
      setAiEvaluationState(key, { status: "unanswered" });
      continue;
    }

    setAiEvaluationState(key, {
      status: "transcribing",
      stage: 1,
      message: "음성에서 반도체 용어를 전사하고 있습니다...",
    });
    validTargets.push({ question, recording, key });
  }

  const transcribeOne = async ({ question, recording, key }) => {
    try {
      const transcribed = await postAiTranscription(question, recording);
      setAiEvaluationState(key, {
        status: "review_transcript",
        originalTranscript: transcribed.transcript,
        draftTranscript: transcribed.transcript,
        transcribeToken: transcribed.transcribeToken,
        speechMetrics: transcribed.speechMetrics,
        modelStt: transcribed.modelStt || "",
        maxEditRatio: Number(transcribed.maxEditRatio) || 0.28,
        errorMessage: "",
      });
      return true;
    } catch (error) {
      if (error.code === "EMPTY_TRANSCRIPT") {
        setAiEvaluationState(key, { status: "unanswered" });
        return false;
      }
      setAiEvaluationState(key, {
        status: "error",
        code: error.code || "",
        message: error.message || "음성 전사 중 오류가 발생했습니다.",
      });
      return false;
    }
  };

  // Transcribe sequentially until we hold a signed sessionCreditToken (consuming 1 credit total).
  let nextIdx = 0;
  while (nextIdx < validTargets.length && !state.aiSessionCreditToken) {
    await transcribeOne(validTargets[nextIdx]);
    nextIdx += 1;
  }

  // Remaining questions reuse sessionCreditToken in parallel batches of up to 3.
  const remainingTargets = validTargets.slice(nextIdx);
  if (remainingTargets.length > 0) {
    let cursor = 0;
    const workerCount = Math.min(3, remainingTargets.length);
    await Promise.all(
      Array.from({ length: workerCount }, async () => {
        while (cursor < remainingTargets.length) {
          const idx = cursor;
          cursor += 1;
          await transcribeOne(remainingTargets[idx]);
        }
      }),
    );
  }

  const unansweredQuestions = state.completedQuestions.filter(
    (question) => evaluationForQuestion(aiEvalKey(question))?.status === "unanswered",
  );
  if (unansweredQuestions.length > 0 && state.auth.user) {
    await saveUnansweredAiReports(unansweredQuestions);
    loadAiEvaluationReports({ force: true });
  }

  state.aiEvaluating = false;
};

const renderListItems = (items = []) => {
  const safeItems = Array.isArray(items) ? items : [];
  if (!safeItems.length) {
    return "<li>분석 결과가 없습니다.</li>";
  }
  return safeItems.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
};

const renderRubric = (rubric = {}) => {
  const entries = [
    ["technicalAccuracy", "기술 정확성"],
    ["structure", "질문 대응성/구조화"],
    ["problemSolving", "실무 문제해결"],
    ["clarity", "표현 명확성"],
    ["keywordCoverage", "키워드 커버리지"],
  ];

  return entries
    .map(([key, label]) => {
      const item = rubric[key] || {};
      const score = Number.isFinite(Number(item.score)) ? Number(item.score) : 0;
      const maxScore = Number.isFinite(Number(item.maxScore)) ? Number(item.maxScore) : "";
      const comment = item.comment ? String(item.comment) : "";

      return `
        <article>
          <div>
            <strong>${label}</strong>
            <span>${score}${maxScore ? ` / ${maxScore}` : ""}</span>
          </div>
          <p>${escapeHtml(comment || "세부 코멘트가 없습니다.")}</p>
        </article>
      `;
    })
    .join("");
};

const saveRewrittenScriptToMyInterview = (question, scriptText, buttonEl) => {
  const cleanScript = String(scriptText || "").trim();
  if (!cleanScript) return;
  if (!state.auth.user) {
    showAuthModal();
    setAuthStatus("MY 면접에 대본을 저장하려면 먼저 로그인해주세요.", "warning");
    return;
  }
  const targetSet = myInterviewActiveSet();
  if (!targetSet) {
    window.alert("저장할 MY 면접 세트가 없습니다. MY 면접에서 세트를 먼저 만들어 주세요.");
    return;
  }
  const key = progressKey(question);
  const existing = (targetSet.items || []).find((item) => item.type === "bank" && item.key === key);
  if (existing) {
    existing.answerOverride = cleanScript;
  } else {
    targetSet.items.push({
      type: "bank",
      key,
      mark: "",
      answerOverride: cleanScript,
      addedAt: Date.now(),
    });
  }
  targetSet.updatedAt = Date.now();
  writeMyInterviewSets();
  if (buttonEl) {
    buttonEl.textContent = "MY 면접에 저장됨 ✓";
    buttonEl.disabled = true;
  }
  trackEvent("ai_rewrite_save_to_my_interview", { role: question?.roleId || "process" });
};

const renderAiEvaluationDetail = (result = {}, { question = null, previousScore = null, showActions = true } = {}) => {
  const score = Number.isFinite(Number(result.totalScore)) ? Math.round(Number(result.totalScore)) : null;
  const verdict = result.verdictLevel || (score === null ? "코칭 결과" : score >= 85 ? "합격 안정권" : score >= 70 ? "꼬리질문 주의" : "핵심 보강 필요");
  const verdictClass = verdict === "합격 안정권" ? "good" : verdict === "꼬리질문 주의" ? "warn" : "low";
  const hasPrev = Number.isFinite(Number(previousScore)) && score !== null;
  const delta = hasPrev ? score - Math.round(Number(previousScore)) : 0;
  const deltaHtml = hasPrev
    ? `<span class="ai-score-delta ${delta >= 0 ? "up" : "down"}">${Math.round(Number(previousScore))}점 → ${score}점 (${delta >= 0 ? `+${delta}` : delta}점)</span>`
    : "";

  const metrics = result.speechMetrics || {};
  const speechChips = [];
  if (metrics.durationLabel) {
    speechChips.push(`<span class="ai-speech-chip tone-${escapeHtml(metrics.durationTone || "muted")}">${escapeHtml(metrics.durationLabel)}</span>`);
  }
  if (typeof result.firstImpressionPass === "boolean") {
    speechChips.push(
      `<span class="ai-speech-chip tone-${result.firstImpressionPass ? "good" : "warn"}">두괄식 ${result.firstImpressionPass ? "PASS" : "보완 필요"}</span>`,
    );
  }
  if (metrics.paceLabel && metrics.charsPerMin) {
    speechChips.push(`<span class="ai-speech-chip tone-${escapeHtml(metrics.paceTone || "muted")}">${escapeHtml(metrics.paceLabel)}</span>`);
  }
  if (metrics.fillerLabel) {
    speechChips.push(`<span class="ai-speech-chip tone-${escapeHtml(metrics.fillerTone || "muted")}">${escapeHtml(metrics.fillerLabel)}</span>`);
  }

  const covered = Array.isArray(result.coveredKeywords) ? result.coveredKeywords : [];
  const missed = Array.isArray(result.missedKeywords) ? result.missedKeywords : [];
  const keywordCompareHtml = (covered.length || missed.length)
    ? `
      <div class="ai-keyword-compare">
        ${covered.length ? `<div><h4>잘 언급한 키워드</h4><div class="ai-kw-pills">${covered.map((k) => `<span class="kw-good">✓ ${escapeHtml(k)}</span>`).join("")}</div></div>` : ""}
        ${missed.length ? `<div><h4>보강하면 좋을 키워드</h4><div class="ai-kw-pills">${missed.map((k) => `<span class="kw-miss">✕ ${escapeHtml(k)}</span>`).join("")}</div></div>` : ""}
      </div>
    `
    : "";

  const sentenceReviews = Array.isArray(result.sentenceReviews) ? result.sentenceReviews : [];
  const sentenceHtml = sentenceReviews.length
    ? `
      <div class="ai-sentence-reviews">
        <h4>내 답변 문장별 첨삭</h4>
        <div class="ai-sentence-list">
          ${sentenceReviews
            .map(
              (item) => `
            <article class="ai-sentence-card tone-${item.tone === "good" ? "good" : "improve"}">
              <blockquote>“${escapeHtml(item.quote || "")}”</blockquote>
              <p>${escapeHtml(item.comment || "")}</p>
            </article>`,
            )
            .join("")}
        </div>
      </div>
    `
    : "";

  const rewriteText = String(result.rewritten40s || result.suggestedAnswer || "").trim();
  const rewriteHtml = rewriteText
    ? `
      <div class="ai-rewrite-card">
        <div class="ai-rewrite-head">
          <div>
            <h4>내 말투로 다듬은 40초 실전 대본</h4>
            <span>방금 답변의 톤을 살리고 빠진 논리만 채웠습니다.</span>
          </div>
          ${showActions && question
            ? `<button class="small-button ai-save-script-btn" type="button" data-save-ai-script="${escapeHtml(question.id)}" data-save-ai-role="${escapeHtml(question.roleId || "process")}" data-save-ai-text="${escapeHtml(rewriteText)}">MY 면접에 대본 저장</button>`
            : ""}
        </div>
        <p>${escapeHtml(rewriteText)}</p>
      </div>
    `
    : "";

  const followUps = Array.isArray(result.followUpQuestions) ? result.followUpQuestions : [];
  const followUpHtml = followUps.length
    ? `
      <div class="ai-followup-section">
        <h4>면접관이 던질 만한 예상 꼬리질문</h4>
        <div class="ai-followup-grid">
          ${followUps
            .map(
              (fq, idx) => `
            <article class="ai-followup-card">
              <span class="ai-followup-num">꼬리질문 ${idx + 1}</span>
              <strong>${escapeHtml(fq.question || "")}</strong>
              <p><em>의도</em> ${escapeHtml(fq.intent || "")}</p>
              <p><em>방어 포인트</em> ${escapeHtml(fq.defenseTip || "")}</p>
            </article>`,
            )
            .join("")}
        </div>
      </div>
    `
    : "";

  return `
    <div class="ai-verdict-hero tone-${verdictClass}">
      <div class="ai-verdict-top">
        <div class="ai-verdict-score-group">
          <strong class="ai-verdict-score">${score !== null ? `${score}점` : "-"}</strong>
          <span class="ai-verdict-badge tone-${verdictClass}">${escapeHtml(verdict)}</span>
          ${deltaHtml}
        </div>
      </div>
      ${result.interviewerOneLiner ? `<p class="ai-oneliner">“${escapeHtml(result.interviewerOneLiner)}”</p>` : ""}
      ${result.firstImpressionComment ? `<p class="ai-first-impression">${escapeHtml(result.firstImpressionComment)}</p>` : ""}
      ${speechChips.length ? `<div class="ai-speech-chips">${speechChips.join("")}</div>` : ""}
    </div>

    ${keywordCompareHtml}
    ${sentenceHtml}
    ${rewriteHtml}
    ${followUpHtml}

    <details class="ai-detail-accordion">
      <summary>원문 전사문 · 5개 항목 세부 점수 보기</summary>
      <div class="ai-detail-inner">
        <div class="ai-transcript">
          <h4>원문 전사문</h4>
          <p>${escapeHtml(result.transcript || "전사문이 없습니다.")}</p>
        </div>
        <div class="ai-rubric-grid">
          ${renderRubric(result.rubric)}
        </div>
        <div class="ai-feedback-grid">
          <article>
            <h4>잘한 점</h4>
            <ul>${renderListItems(result.strengths)}</ul>
          </article>
          <article>
            <h4>아쉬운 점</h4>
            <ul>${renderListItems(result.improvements)}</ul>
          </article>
        </div>
      </div>
    </details>
    ${result.caution ? `<p class="ai-caution">${escapeHtml(result.caution)}</p>` : ""}
  `;
};

const renderAiEvaluationBlock = (question, recording) => {
  if (state.interviewMode !== "ai") return "";

  const evalKey = aiEvalKey(question);
  const evaluation = evaluationForQuestion(evalKey) || { status: "waiting" };

  if (!recording || !(recording.audioBlob || recording.blob) || evaluation.status === "unanswered") {
    return `
      <section class="ai-evaluation-panel status-unanswered">
        <div class="ai-evaluation-head">
          <h3>AI 평가</h3>
          <span class="ai-unanswered-badge">무응답</span>
        </div>
      </section>
    `;
  }

  if (evaluation.status === "transcribing" || evaluation.status === "analyzing" || evaluation.status === "waiting") {
    const stage = Number(evaluation.stage) || (evaluation.status === "analyzing" ? 2 : 1);
    return `
      <section class="ai-evaluation-panel status-analyzing">
        <div class="ai-evaluation-head">
          <h3>말하기 코칭 준비 중</h3>
          <span>${stage} / 3단계</span>
        </div>
        <div class="ai-progress-stepper">
          <div class="ai-step ${stage >= 1 ? (stage > 1 ? "done" : "active") : ""}"><span>1</span><p>반도체 용어 음성 전사</p></div>
          <div class="ai-step ${stage >= 2 ? (stage > 2 ? "done" : "active") : ""}"><span>2</span><p>현직 면접관 기준 논리·키워드 분석</p></div>
          <div class="ai-step ${stage >= 3 ? "active" : ""}"><span>3</span><p>40초 리라이팅 · 예상 꼬리질문 작성</p></div>
        </div>
        <p class="ai-progress-hint">${escapeHtml(evaluation.message || "잠시만 기다려 주세요. 보통 10~20초 안에 끝납니다.")}</p>
      </section>
    `;
  }

  if (evaluation.status === "review_transcript") {
    const maxEditRatio = Number(evaluation.maxEditRatio) || 0.28;
    const stats = computeClientEditStats(evaluation.originalTranscript, evaluation.draftTranscript, maxEditRatio);
    const pct = Math.round(stats.similarity * 100);
    return `
      <section class="ai-evaluation-panel status-review">
        <div class="ai-evaluation-head">
          <h3>1단계 · 전사문 확인 및 용어 교정</h3>
          <span>전사 완료</span>
        </div>
        <div class="ai-transcript-review-box">
          <p class="ai-review-guide">
            발음대로 잘못 적힌 <strong>반도체 약어·전문용어</strong>(예: 알디 → ALD)가 있다면 가볍게 고친 뒤 채점을 눌러주세요. (원문 대비 최대 ${Math.round(maxEditRatio * 100)}% 이내 교정 가능)
          </p>
          <textarea class="ai-transcript-textarea" data-ai-transcript-input="${escapeHtml(evalKey)}" maxlength="6000">${escapeHtml(evaluation.draftTranscript || "")}</textarea>
          <div class="ai-review-meta-row">
            <span class="ai-edit-meter ${stats.allowed ? "" : "over"}" data-ai-edit-meter="${escapeHtml(evalKey)}">
              ${stats.allowed ? `원문 일치도 ${pct}% · 교정 가능` : `원문 일치도 ${pct}% · 수정 범위 초과`}
            </span>
            <button class="small-button" type="button" data-ai-transcript-reset="${escapeHtml(evalKey)}">원문 되돌리기</button>
          </div>
          ${evaluation.errorMessage ? `<p class="ai-review-error">${escapeHtml(evaluation.errorMessage)}</p>` : ""}
          <div class="ai-transcript-review-actions">
            <button class="black-button ai-score-submit-btn" type="button" data-ai-transcript-submit="${escapeHtml(evalKey)}" ${stats.allowed ? "" : "disabled"}>
              이 전사문으로 AI 채점 받기 →
            </button>
          </div>
        </div>
      </section>
    `;
  }

  if (evaluation.status !== "complete") {
    const upsellButton = evaluation.code === "INSUFFICIENT_CREDITS"
      ? `<div class="ai-eval-upsell"><button class="black-button" type="button" data-open-entitlement-modal="AI 면접 응시권을 충전하고 말하기 코칭을 이어가 보세요.">응시권 충전하기</button></div>`
      : "";
    return `
      <section class="ai-evaluation-panel status-${escapeHtml(evaluation.status)}">
        <div class="ai-evaluation-head">
          <h3>말하기 코칭</h3>
          <span>확인 필요</span>
        </div>
        <p>${escapeHtml(evaluation.message || "답변 분석 중 문제가 발생했습니다.")}</p>
        ${upsellButton}
      </section>
    `;
  }

  const prevScore = state.aiAttemptHistory[progressKey(question)];
  return `
    <section class="ai-evaluation-panel status-complete">
      ${renderAiEvaluationDetail(evaluation.result || {}, { question, previousScore: prevScore, showActions: true })}
    </section>
  `;
};

const renderAiBatchScoreBar = () => {
  if (state.interviewMode !== "ai" || state.completedQuestions.length <= 1) return "";
  const evals = state.completedQuestions.map((q) => evaluationForQuestion(aiEvalKey(q))).filter(Boolean);
  const readyCount = evals.filter((ev) => ev.status === "review_transcript").length;
  const unansweredCount = evals.filter((ev) => ev.status === "unanswered").length;
  const completedScores = evals
    .filter((ev) => ev.status === "complete" && Number.isFinite(Number(ev.result?.totalScore)))
    .map((ev) => Math.round(Number(ev.result.totalScore)));
  const avgScore = completedScores.length
    ? Math.round(completedScores.reduce((acc, n) => acc + n, 0) / completedScores.length)
    : null;

  if (readyCount > 0) {
    return `
      <div class="ai-batch-score-bar">
        <div class="ai-batch-score-copy">
          <strong>전사 확인 완료 ${readyCount}문항 · 한 번에 채점하기</strong>
          <span>오타나 전문용어를 먼저 다듬은 뒤 버튼을 누르면 모든 문항이 동시에 채점됩니다.${unansweredCount > 0 ? ` (무응답 ${unansweredCount}문항)` : ""}</span>
        </div>
        <button class="black-button ai-batch-score-btn" type="button" data-ai-score-all>
          전사 확인 완료 · 전체 AI 채점 시작 →
        </button>
      </div>
    `;
  }
  if (completedScores.length > 0) {
    const breakdown = unansweredCount > 0
      ? `응답 ${completedScores.length}문항 기준 · 무응답 ${unansweredCount}문항`
      : `${completedScores.length} / ${state.completedQuestions.length}문항 채점 완료`;
    return `
      <div class="ai-batch-score-bar">
        <div class="ai-batch-score-copy">
          <strong>종합 평균 점수 ${avgScore}점 (${breakdown})</strong>
          <span>문항별 첨삭과 예상 꼬리질문을 확인하고, 다시 연습할 문항은 MY 면접에 담아 보세요.</span>
        </div>
      </div>
    `;
  }
  if (unansweredCount > 0 && unansweredCount === state.completedQuestions.length) {
    return `
      <div class="ai-batch-score-bar">
        <div class="ai-batch-score-copy">
          <strong>응답이 인식된 문항이 없어 채점되지 않았습니다. (무응답 ${unansweredCount}문항 · 응시권 미차감)</strong>
          <span>다시 연습하고 싶은 문항은 MY 면접에 담아 보세요.</span>
        </div>
      </div>
    `;
  }
  return "";
};

const renderResultPage = () => {
  const isAiMode = state.interviewMode === "ai";
  if (elements.resultTitle) {
    elements.resultTitle.textContent = isAiMode
      ? "AI 모의면접 리포트가 준비되었습니다."
      : "방금 답변을 짚어보고, 바로 다시 말해 보세요.";
  }
  if (elements.resultLead) {
    elements.resultLead.textContent = isAiMode
      ? "문항별 평가와 빠진 핵심 키워드를 확인하고, 부족한 질문은 MY 면접에 담아 따로 연습해 보세요."
      : "빠진 핵심 키워드와 예상 꼬리질문을 확인한 뒤 같은 문항에 재도전하면 답변이 훨씬 단단해집니다.";
  }
  if (elements.restartInterviewButton) {
    elements.restartInterviewButton.hidden = isAiMode;
  }

  elements.summaryQuestions.textContent = state.completedQuestions.length;
  elements.summaryRecordings.textContent =
    isAiMode ? `${state.recordings.length} / ${state.completedQuestions.length}` : state.recordings.length;
  elements.summaryRigor.textContent = state.config.rigor;

  const batchBarHtml = renderAiBatchScoreBar();
  const cardsHtml = state.completedQuestions
    .map((question, index) => {
      const recording = recordingForQuestion(question.originalIndex, question);
      const isPersonality = isPersonalityQuestion(question);
      const keywordBlock = isPersonality ? "" : renderKeywordBlock(question.keywords);
      const answerSectionTitle = isPersonality ? "인성 답변 가이드" : "모범 답안";
      const answerSectionBody = isPersonality
        ? renderPersonalityAnswerBlock(question)
        : `<div class="model-answer-text">${renderModelAnswerBlock(question)}</div>`;
      const sectionPill = question.sectionLabel
        ? `<span class="result-section-pill">${escapeHtml(question.sectionLabel)}</span>`
        : "";
      const aiEvaluationBlock = renderAiEvaluationBlock(question, recording);
      const bankQuestion = questionBankQuestionById(question.id, question.roleId);
      const reportBookmarkButton = renderReportBookmarkButton(bankQuestion);
      const canRetryQuestion = !isAiMode && Number.isInteger(Number(question.originalIndex)) && bankQuestion;
      const retryButton = canRetryQuestion
        ? `<button class="small-button retry-question" type="button" data-question-index="${question.originalIndex}" data-question-role="${escapeHtml(question.roleId || "process")}">
              이 문항 다시 연습
            </button>`
        : "";
      const headActionsHtml = (reportBookmarkButton || retryButton)
        ? `<div class="result-card-head-actions">${reportBookmarkButton}${retryButton}</div>`
        : "";
      const reviewMedia = recording?.blob
        ? `<video src="${recording.url}" controls></video>`
        : recording?.audioBlob
          ? `<div class="audio-review"><audio src="${recording.url}" controls></audio><span>영상 없이 음성만 녹음된 답변입니다.</span></div>`
          : `<div class="no-recording"><i data-lucide="mic-off"></i><span>저장된 답변 복기 자료가 없습니다.</span></div>`;

      return `
        <article class="result-card">
          <div class="result-card-head">
            <div><span>${index + 1}번 ${question.isFollowUp ? "꼬리질문" : "문항"}</span>${sectionPill}</div>
            ${headActionsHtml}
          </div>
          <h2>${escapeHtml(question.text)}</h2>
          <div class="result-card-body ${isAiMode ? "ai-result-card-body" : ""}">
            <section>
              <h3>답변 복기</h3>
              ${reviewMedia}
            </section>
            <section>
              <h3>${answerSectionTitle}</h3>
              ${keywordBlock}
              ${answerSectionBody}
            </section>
            ${aiEvaluationBlock}
          </div>
        </article>
      `;
    })
    .join("");

  elements.resultList.innerHTML = `${batchBarHtml}${cardsHtml}`;
  renderIcons();
};

const renderActiveAnswerScriptView = () => {
  if (elements.questionBankView.classList.contains("active")) {
    renderQuestionBankList();
  }
  if (elements.quickPracticeView.classList.contains("active")) {
    renderQuickPracticePanel();
  }
  if (elements.resultView.classList.contains("active")) {
    renderResultPage();
  }
  if (elements.myPageView?.classList.contains("active")) {
    renderMyPage();
  }
  if (elements.myInterviewView.classList.contains("active")) {
    renderMyInterview();
  }
};

const bindAnswerScriptControls = () => {
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-answer-script-mode]");
    if (!button) return;
    const scriptMode = button.dataset.answerScriptMode === "full" ? "full" : "short";
    const { question, source } = activeAnswerQuestionForAnalytics();
    trackEvent(
      scriptMode === "full" ? "script_2min_click" : "script_40_click",
      analyticsQuestionPayload(question, { source, script_mode: scriptMode }),
    );
    state.answerScriptMode = scriptMode;
    renderActiveAnswerScriptView();
  });
};

const bindQuestionBankControls = () => {
  elements.questionBankSidebarCollapseButton.addEventListener("click", () => {
    state.questionBank.sidebarCollapsed = !state.questionBank.sidebarCollapsed;
    renderQuestionBank();
  });

  elements.questionBankFilterButton.addEventListener("click", () => {
    state.questionBank.filterDrawerOpen = true;
    renderQuestionBank();
  });

  elements.questionBankFilterCloseButton.addEventListener("click", closeQuestionBankFilterDrawer);
  elements.questionBankFilterBackdrop.addEventListener("click", closeQuestionBankFilterDrawer);

  elements.questionBankSidebar.addEventListener("click", (event) => {
    const miniButton = event.target.closest("[data-sidebar-mini]");
    if (miniButton) {
      const target = miniButton.dataset.sidebarMini;
      state.questionBank.sidebarCollapsed = false;
      renderQuestionBank();
      requestAnimationFrame(() => {
        if (target === "role") {
          elements.questionBankRole.focus();
          elements.questionBankRole.scrollIntoView({ block: "center" });
          return;
        }

        const section =
          target === "difficulty"
            ? elements.questionBankDifficultyList.closest(".bank-filter-block")
            : elements.questionBankCategoryList.closest(".bank-filter-block");
        section?.scrollIntoView({ block: "center" });
      });
      return;
    }

    const toggle = event.target.closest("[data-filter-toggle]");
    if (!toggle) return;

    const block = toggle.closest(".bank-filter-collapsible");
    const isCollapsed = block.classList.toggle("collapsed");
    toggle.setAttribute("aria-expanded", String(!isCollapsed));
  });

  elements.questionBankRole.addEventListener("change", () => {
    setQuestionBankRole(elements.questionBankRole.value);
  });

  elements.questionBankSearch.addEventListener("input", () => {
    state.questionBank.search = elements.questionBankSearch.value;
    state.questionBank.page = 1;
    state.questionBank.expandedId = null;
    renderQuestionBank();
  });

  elements.questionBankSort.addEventListener("change", () => {
    state.questionBank.sort = elements.questionBankSort.value;
    state.questionBank.page = 1;
    state.questionBank.expandedId = null;
    renderQuestionBankList();
  });

  elements.questionBankPageSize.addEventListener("change", () => {
    const value = elements.questionBankPageSize.value;
    state.questionBank.pageSize = value === "all" ? "all" : Number(value) || 10;
    state.questionBank.page = 1;
    state.questionBank.expandedId = null;
    renderQuestionBankList();
  });

  elements.questionBankLayoutToggle.addEventListener("click", (event) => {
    const button = event.target.closest("[data-bank-layout]");
    if (!button) return;
    state.questionBank.layout = button.dataset.bankLayout === "list" ? "list" : "card";
    state.questionBank.expandedId = null;
    renderQuestionBankList();
  });

  elements.questionBankDifficultyList.addEventListener("change", (event) => {
    const input = event.target.closest("[data-bank-difficulty]");
    if (!input) return;
    toggleQuestionBankFilter("difficulties", input.dataset.bankDifficulty || "all");
  });

  elements.questionBankCategoryList.addEventListener("change", (event) => {
    const input = event.target.closest("[data-bank-category]");
    if (!input) return;
    toggleQuestionBankFilter("categories", input.dataset.bankCategory || "all");
  });

  elements.questionBankWeakOnlyButton?.addEventListener("click", () => {
    state.questionBank.weakOnly = !state.questionBank.weakOnly;
    state.questionBank.page = 1;
    state.questionBank.expandedId = null;
    renderQuestionBank();
  });

  elements.questionBankList.addEventListener("click", (event) => {
    if (event.target.closest("[data-answer-script-mode]")) {
      return;
    }

    const keywordChip = event.target.closest("[data-keyword-search]");
    if (keywordChip) {
      const kw = String(keywordChip.dataset.keywordSearch || "").trim();
      const nextSearch = state.questionBank.search.trim().toLowerCase() === kw.toLowerCase() ? "" : kw;
      state.questionBank.search = nextSearch;
      if (elements.questionBankSearch) elements.questionBankSearch.value = nextSearch;
      state.questionBank.page = 1;
      state.questionBank.expandedId = null;
      renderQuestionBank();
      return;
    }

    const relatedBtn = event.target.closest("[data-jump-related-question]");
    if (relatedBtn) {
      jumpToQuestionInBank(relatedBtn.dataset.jumpRelatedQuestion);
      return;
    }

    const aiCoachBtn = event.target.closest("[data-bank-ai-coach]");
    if (aiCoachBtn) {
      startSingleQuestionAiCoaching(aiCoachBtn.dataset.bankAiCoach, aiCoachBtn.dataset.bankAiRole);
      return;
    }

    const reportButton = event.target.closest("[data-bank-report]");
    if (reportButton) {
      const question = questionBankQuestionById(reportButton.dataset.bankReport);
      if (question) {
        showReportModal(questionBankReportTarget(question));
      }
      return;
    }

    const bookmarkButton = event.target.closest("[data-bank-bookmark]");
    if (bookmarkButton) {
      showBookmarkDestinationModal(bookmarkButton.dataset.bankBookmark, bookmarkButton);
      return;
    }

    const statusButton = event.target.closest("[data-bank-status]");
    if (statusButton) {
      toggleQuestionBankStatus(statusButton.dataset.bankStatusId, statusButton.dataset.bankStatus);
      return;
    }

    const card = event.target.closest("[data-bank-card]");
    if (card) {
      const questionId = card.dataset.bankCard;
      const isOpening = String(state.questionBank.expandedId) !== String(questionId);
      state.questionBank.expandedId = isOpening ? questionId : null;
      if (isOpening) {
        const question = questionBankQuestionById(questionId);
        markTodayQuestionViewed(question);
        trackEvent("answer_open", analyticsQuestionPayload(question, { source: "question_bank" }));
      }
      renderQuestionBankList();
    }
  });

  elements.questionBankPagination.addEventListener("click", (event) => {
    const button = event.target.closest("[data-bank-page]");
    if (!button || button.disabled) return;

    const targetPage = button.dataset.bankPage;
    const pageCount = questionBankPageCount(filteredQuestionBankQuestions().length);

    if (targetPage === "prev") {
      state.questionBank.page = Math.max(1, state.questionBank.page - 1);
    } else if (targetPage === "next") {
      state.questionBank.page = Math.min(pageCount, state.questionBank.page + 1);
    } else {
      state.questionBank.page = Math.min(pageCount, Math.max(1, Number(targetPage) || 1));
    }

    state.questionBank.expandedId = null;
    renderQuestionBankList();
  });
};

const bindQuickPracticeControls = () => {
  elements.quickPracticeBackButton.addEventListener("click", () => setView(state.quickPractice.returnView || "question-bank"));
  elements.quickPracticeBookmarkButton.addEventListener("click", toggleQuickPracticeBookmark);
  elements.quickPracticeAnswerButton.addEventListener("click", () => {
    if (state.quickPractice.tab !== "answer") {
      trackEvent("answer_open", analyticsQuestionPayload(quickPracticeQuestion(), { source: "quick_practice" }));
    }
    state.quickPractice.tab = "answer";
    renderQuickPractice();
  });
  elements.quickPracticeNextButton.addEventListener("click", openNextQuickPracticeQuestion);

  $$(".quick-practice-tabs [data-quick-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      const nextTab = button.dataset.quickTab || "practice";
      if (nextTab === "answer" && state.quickPractice.tab !== "answer") {
        trackEvent("answer_open", analyticsQuestionPayload(quickPracticeQuestion(), { source: "quick_practice" }));
      }
      state.quickPractice.tab = nextTab;
      renderQuickPractice();
    });
  });

  elements.quickPracticeAudioDock.addEventListener("click", (event) => {
    const recordButton = event.target.closest("#quickPracticeRecordButton");
    if (recordButton) {
      if (state.quickPractice.status === "recording") {
        stopQuickPracticeRecording();
      } else {
        startQuickPracticeRecording();
      }
    }
  });

  elements.quickPracticePanel.addEventListener("click", (event) => {
    const relatedButton = event.target.closest("[data-quick-related-id]");
    if (relatedButton) {
      const question = questionBankQuestionById(relatedButton.dataset.quickRelatedId);
      if (question) {
        openQuickPractice(question);
      }
    }
  });

  elements.bookmarkDestinationCloseButton.addEventListener("click", hideBookmarkDestinationModal);
  elements.bookmarkDestinationModal.addEventListener("click", (event) => {
    if (event.target === elements.bookmarkDestinationModal) {
      hideBookmarkDestinationModal();
    }
  });
  elements.bookmarkDestinationSetList.addEventListener("click", (event) => {
    const bookmarkButton = event.target.closest("[data-bookmark-destination-bookmark]");
    if (bookmarkButton) {
      event.preventDefault();
      event.stopPropagation();
      toggleBookmarkDestinationBookmark();
      return;
    }
    const createButton = event.target.closest("[data-bookmark-destination-create]");
    if (createButton) {
      event.preventDefault();
      event.stopPropagation();
      startBookmarkDestinationSetCreate();
      return;
    }
    const setButton = event.target.closest("[data-bookmark-destination-set]");
    if (!setButton || setButton.disabled) return;
    event.preventDefault();
    event.stopPropagation();
    addBookmarkDestinationToSet(setButton.dataset.bookmarkDestinationSet);
  });
  elements.bookmarkDestinationSetList.addEventListener("submit", (event) => {
    if (!event.target.closest("[data-bookmark-destination-create-form]")) return;
    event.preventDefault();
    createBookmarkDestinationSet();
  });
  const shouldKeepBookmarkDestinationOpenForInput = () =>
    state.questionBank.bookmarkDestinationCreatingSet ||
    Boolean(document.activeElement?.closest?.("[data-bookmark-destination-create-form]"));
  const handleBookmarkDestinationViewportChange = () => {
    if (!elements.bookmarkDestinationModal.classList.contains("open")) return;
    if (shouldKeepBookmarkDestinationOpenForInput()) return;
    hideBookmarkDestinationModal();
  };
  document.addEventListener("click", (event) => {
    if (!elements.bookmarkDestinationModal.classList.contains("open")) return;
    if (elements.bookmarkDestinationModal.contains(event.target)) return;
    if (event.target.closest("[data-bank-bookmark], [data-report-bookmark]")) return;
    hideBookmarkDestinationModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && elements.bookmarkDestinationModal.classList.contains("open")) {
      hideBookmarkDestinationModal();
    }
  });
  window.addEventListener("resize", handleBookmarkDestinationViewportChange);
  window.addEventListener("scroll", handleBookmarkDestinationViewportChange);
};

const bindMyPageControls = () => {
  if (!elements.myPageView) return;

  elements.myPageFilterButton.addEventListener("click", () => {
    state.myPage.filterDrawerOpen = true;
    syncMyPageFilterDrawer();
  });

  elements.myPageFilterCloseButton.addEventListener("click", closeMyPageFilterDrawer);
  elements.myPageFilterBackdrop.addEventListener("click", closeMyPageFilterDrawer);

  elements.myPageRoleFilter.addEventListener("change", () => {
    state.myPage.role = elements.myPageRoleFilter.value;
    state.myPage.category = "all";
    renderMyPage();
  });

  elements.myPageDifficultyFilter.addEventListener("change", (event) => {
    const input = event.target.closest("[data-my-page-filter='difficulty']");
    if (!input) return;
    state.myPage.difficulty = input.value === state.myPage.difficulty ? "all" : input.value;
    state.myPage.category = "all";
    renderMyPage();
  });

  elements.myPageCategoryFilter.addEventListener("change", (event) => {
    const input = event.target.closest("[data-my-page-filter='category']");
    if (!input) return;
    state.myPage.category = input.value === state.myPage.category ? "all" : input.value;
    renderMyPage();
  });

  elements.myPageSearch.addEventListener("input", () => {
    state.myPage.search = elements.myPageSearch.value;
    renderMyPage();
  });

  elements.myPageSort.addEventListener("change", () => {
    state.myPage.sort = elements.myPageSort.value;
    renderMyPage();
  });

  elements.myPageSelectAll.addEventListener("change", () => {
    const visibleKeys = myPageFilteredBookmarks().map((question) => progressKey(question));
    if (elements.myPageSelectAll.checked) {
      setMyPageSelection([...state.myPage.selectedKeys, ...visibleKeys]);
    } else {
      const visibleSet = new Set(visibleKeys);
      setMyPageSelection(state.myPage.selectedKeys.filter((key) => !visibleSet.has(key)));
    }
  });

  elements.myPageClearSelection.addEventListener("click", () => setMyPageSelection([]));
  elements.myPageQuickPracticeButton.addEventListener("click", () => startMyPageQuickPractice());
  elements.myPageMockPracticeButton.addEventListener("click", showMyPracticeModal);
  elements.myPageRemoveSelectedButton.addEventListener("click", () => showMyBookmarkRemoveModal(state.myPage.selectedKeys));

  elements.myPageList.addEventListener("change", (event) => {
    const checkbox = event.target.closest("[data-my-page-select]");
    if (!checkbox) return;
    const key = checkbox.dataset.myPageSelect;
    setMyPageSelection(
      checkbox.checked
        ? [...state.myPage.selectedKeys, key]
        : state.myPage.selectedKeys.filter((item) => item !== key),
    );
  });

  elements.myPageList.addEventListener("click", (event) => {
    const practiceButton = event.target.closest("[data-my-page-practice]");
    if (practiceButton) {
      startMyPageQuickPractice([practiceButton.dataset.myPagePractice]);
      return;
    }

    const mockButton = event.target.closest("[data-my-page-mock]");
    if (mockButton) {
      setMyPageSelection([mockButton.dataset.myPageMock]);
      showMyPracticeModal();
      return;
    }

    const unbookmarkButton = event.target.closest("[data-my-page-unbookmark]");
    if (unbookmarkButton) {
      showMyBookmarkRemoveModal([unbookmarkButton.dataset.myPageUnbookmark]);
      return;
    }

    const answerButton = event.target.closest("[data-my-page-answer]");
    if (answerButton) {
      toggleMyPageAnswer(answerButton.dataset.myPageAnswer);
    }
  });

  elements.cancelMyPracticeButton.addEventListener("click", hideMyPracticeModal);
  elements.confirmMyPracticeButton.addEventListener("click", confirmMyPractice);
  elements.myPracticeModal.addEventListener("click", (event) => {
    if (event.target === elements.myPracticeModal) {
      hideMyPracticeModal();
    }
  });
  elements.cancelMyBookmarkRemoveButton.addEventListener("click", hideMyBookmarkRemoveModal);
  elements.confirmMyBookmarkRemoveButton.addEventListener("click", confirmMyBookmarkRemove);
  elements.myBookmarkConfirmModal.addEventListener("click", (event) => {
    if (event.target === elements.myBookmarkConfirmModal) {
      hideMyBookmarkRemoveModal();
    }
  });
};

const bindMyInterviewControls = () => {
  elements.myInterviewSetDrawerButton.addEventListener("click", () => {
    state.myInterview.setDrawerOpen = true;
    syncMyInterviewSetDrawer();
  });
  elements.myInterviewSetCloseButton.addEventListener("click", closeMyInterviewSetDrawer);
  elements.myInterviewSetBackdrop.addEventListener("click", closeMyInterviewSetDrawer);
  elements.myInterviewCreateSetButton.addEventListener("click", showMyInterviewSetModal);
  elements.myInterviewEmptyCreateButton.addEventListener("click", showMyInterviewSetModal);
  elements.cancelMyInterviewSetButton.addEventListener("click", hideMyInterviewSetModal);
  elements.closeMyInterviewSetButton.addEventListener("click", hideMyInterviewSetModal);
  elements.confirmMyInterviewSetButton.addEventListener("click", createMyInterviewSet);
  elements.myInterviewSetName.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      createMyInterviewSet();
    }
  });
  elements.myInterviewSetModal.addEventListener("click", (event) => {
    if (event.target === elements.myInterviewSetModal) {
      hideMyInterviewSetModal();
    }
  });

  elements.myInterviewSetList.addEventListener("click", (event) => {
    const deleteButton = event.target.closest("[data-my-interview-delete-set]");
    if (deleteButton) {
      deleteMyInterviewSet(deleteButton.dataset.myInterviewDeleteSet);
      return;
    }

    const button = event.target.closest("[data-my-interview-set]");
    if (!button) return;
    if (state.myInterview.activeSetId !== button.dataset.myInterviewSet) {
      state.myInterview.markFilter = "all";
      state.myInterview.mockFilter = "all";
      state.myInterview.expandedAnswerKey = "";
      state.myInterview.titleEditing = false;
      state.myInterview.subtitleEditing = false;
      state.myInterview.answerEditingKey = "";
      state.myInterview.markMenuKey = "";
      state.myInterview.draggingKey = "";
      state.myInterview.draggingSetId = "";
    }
    state.myInterview.activeSetId = button.dataset.myInterviewSet;
    state.myInterview.setDrawerOpen = false;
    renderMyInterview();
  });

  elements.myInterviewSetList.addEventListener("dragstart", (event) => {
    const handle = event.target.closest("[data-my-interview-set-drag]");
    if (!handle) return;
    state.myInterview.draggingSetId = handle.dataset.myInterviewSetDrag;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", state.myInterview.draggingSetId);
    handle.closest("[data-my-interview-set-card]")?.classList.add("dragging");
  });

  elements.myInterviewSetList.addEventListener("dragover", (event) => {
    if (!state.myInterview.draggingSetId) return;
    const target = event.target.closest("[data-my-interview-set-card]");
    if (
      !target ||
      target.classList.contains("system") ||
      target.dataset.myInterviewSetCard === state.myInterview.draggingSetId
    ) return;
    event.preventDefault();
    const rect = target.getBoundingClientRect();
    const placement = event.clientY > rect.top + rect.height / 2 ? "after" : "before";
    clearMyInterviewSetDragIndicators();
    target.classList.add(placement === "after" ? "drag-over-after" : "drag-over-before");
  });

  elements.myInterviewSetList.addEventListener("dragleave", (event) => {
    const setCard = event.target.closest("[data-my-interview-set-card]");
    if (!setCard || setCard.contains(event.relatedTarget)) return;
    setCard.classList.remove("drag-over-before", "drag-over-after");
  });

  elements.myInterviewSetList.addEventListener("drop", (event) => {
    if (!state.myInterview.draggingSetId) return;
    const target = event.target.closest("[data-my-interview-set-card]");
    if (!target || target.classList.contains("system")) return;
    event.preventDefault();
    const rect = target.getBoundingClientRect();
    const placement = event.clientY > rect.top + rect.height / 2 ? "after" : "before";
    const sourceSetId = state.myInterview.draggingSetId;
    state.myInterview.draggingSetId = "";
    clearMyInterviewSetDragIndicators();
    reorderMyInterviewSet(sourceSetId, target.dataset.myInterviewSetCard, placement);
  });

  elements.myInterviewSetList.addEventListener("dragend", () => {
    state.myInterview.draggingSetId = "";
    clearMyInterviewSetDragIndicators();
  });

  elements.myInterviewPracticeButton.addEventListener("click", startMyInterviewSetPractice);
  elements.myInterviewStartButton.addEventListener("click", startMyInterviewSetInterview);
  elements.myInterviewExportButton.addEventListener("click", showMyInterviewExportModal);
  elements.myInterviewDeleteSetButton.addEventListener("click", deleteMyInterviewActiveSet);
  elements.myInterviewDetailContent.addEventListener("click", (event) => {
    const markMenuToggle = event.target.closest("[data-my-interview-mark-menu-toggle]");
    if (markMenuToggle) {
      const key = markMenuToggle.dataset.myInterviewMarkMenuToggle;
      state.myInterview.markMenuKey = state.myInterview.markMenuKey === key ? "" : key;
      renderMyInterview();
      return;
    }

    const markFilterButton = event.target.closest("[data-my-interview-mark-filter]");
    if (markFilterButton) {
      state.myInterview.markMenuKey = "";
      state.myInterview.markFilter = MY_INTERVIEW_MARK_FILTERS.some((filter) => filter.id === markFilterButton.dataset.myInterviewMarkFilter)
        ? markFilterButton.dataset.myInterviewMarkFilter
        : "all";
      renderMyInterview();
      return;
    }

    const mockFilterButton = event.target.closest("[data-my-interview-mock-filter]");
    if (mockFilterButton) {
      state.myInterview.markMenuKey = "";
      state.myInterview.mockFilter = state.myInterview.mockFilter === "selected" ? "all" : "selected";
      renderMyInterview();
      return;
    }

    const markButton = event.target.closest("[data-my-interview-mark]");
    if (markButton) {
      setMyInterviewQuestionMark(markButton.dataset.myInterviewMark, markButton.dataset.myInterviewMarkValue);
      return;
    }

    const mockSelectButton = event.target.closest("[data-my-interview-mock-select]");
    if (mockSelectButton) {
      state.myInterview.markMenuKey = "";
      toggleMyInterviewMockSelection(mockSelectButton.dataset.myInterviewMockSelect);
      return;
    }

    const answerEditButton = event.target.closest("[data-my-interview-answer-edit]");
    if (answerEditButton) {
      state.myInterview.markMenuKey = "";
      startMyInterviewAnswerEdit(answerEditButton.dataset.myInterviewAnswerEdit);
      return;
    }

    if (event.target.closest("[data-my-interview-followup-add]")) {
      addMyInterviewFollowUpEditorItem();
      return;
    }

    const followUpRemoveButton = event.target.closest("[data-my-interview-followup-remove]");
    if (followUpRemoveButton) {
      removeMyInterviewFollowUpEditorItem(followUpRemoveButton);
      return;
    }

    const answerSaveButton = event.target.closest("[data-my-interview-answer-save]");
    if (answerSaveButton) {
      saveMyInterviewAnswerEdit(answerSaveButton.dataset.myInterviewAnswerSave);
      return;
    }

    const answerResetButton = event.target.closest("[data-my-interview-answer-reset]");
    if (answerResetButton) {
      resetMyInterviewAnswerEdit(answerResetButton.dataset.myInterviewAnswerReset);
      return;
    }

    if (event.target.closest("[data-my-interview-answer-cancel]")) {
      cancelMyInterviewAnswerEdit();
      return;
    }

    if (event.target.closest("[data-my-interview-title-edit]")) {
      startMyInterviewTitleEdit();
      return;
    }

    if (event.target.closest("[data-my-interview-title-save]")) {
      saveMyInterviewTitle();
      return;
    }

    if (event.target.closest("[data-my-interview-title-cancel]")) {
      cancelMyInterviewTitleEdit();
      return;
    }

    if (event.target.closest("[data-my-interview-subtitle-edit]")) {
      startMyInterviewSubtitleEdit();
      return;
    }

    if (event.target.closest("[data-my-interview-subtitle-save]")) {
      saveMyInterviewSubtitle();
      return;
    }

    if (event.target.closest("[data-my-interview-subtitle-cancel]")) {
      cancelMyInterviewSubtitleEdit();
      return;
    }

    if (event.target.closest("[data-my-interview-add-bottom]")) {
      showMyInterviewAddModal();
      return;
    }
    const removeButton = event.target.closest("[data-my-interview-remove]");
    if (removeButton) {
      removeMyInterviewQuestion(removeButton.dataset.myInterviewRemove);
      return;
    }

    const answerButton = event.target.closest("[data-my-interview-answer]");
    if (answerButton) {
      state.myInterview.markMenuKey = "";
      toggleMyInterviewAnswer(answerButton.dataset.myInterviewAnswer);
    }
  });

  elements.myInterviewDetailContent.addEventListener("input", (event) => {
    if (event.target?.matches("[data-my-interview-question-input], [data-my-interview-answer-input], [data-my-interview-followup-question-input], [data-my-interview-followup-answer-input]")) {
      captureMyInterviewAnswerEditDraft();
    }
  });

  elements.myInterviewDetailContent.addEventListener("keydown", (event) => {
    if (event.target?.matches("[data-my-interview-question-input], [data-my-interview-answer-input], [data-my-interview-followup-question-input], [data-my-interview-followup-answer-input]")) {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        saveMyInterviewAnswerEdit(state.myInterview.answerEditingKey);
      }
      if (event.key === "Escape") {
        event.preventDefault();
        cancelMyInterviewAnswerEdit();
      }
      return;
    }

    if (event.target?.id === "myInterviewTitleInput") {
      if (event.key === "Enter") {
        event.preventDefault();
        saveMyInterviewTitle();
      }
      if (event.key === "Escape") {
        event.preventDefault();
        cancelMyInterviewTitleEdit();
      }
      return;
    }

    if (event.target?.id !== "myInterviewSubtitleInput") return;
    if (event.key === "Enter") {
      event.preventDefault();
      saveMyInterviewSubtitle();
    }
    if (event.key === "Escape") {
      event.preventDefault();
      cancelMyInterviewSubtitleEdit();
    }
  });

  elements.myInterviewQuestionList.addEventListener("dragstart", (event) => {
    const handle = event.target.closest("[data-my-interview-drag]");
    if (!handle) return;
    state.myInterview.draggingKey = handle.dataset.myInterviewDrag;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", state.myInterview.draggingKey);
    handle.closest("[data-my-interview-item]")?.classList.add("dragging");
  });

  elements.myInterviewQuestionList.addEventListener("dragover", (event) => {
    if (!state.myInterview.draggingKey) return;
    const target = event.target.closest("[data-my-interview-item]");
    if (!target || target.dataset.myInterviewItem === state.myInterview.draggingKey) return;
    event.preventDefault();
    const rect = target.getBoundingClientRect();
    const placement = event.clientY > rect.top + rect.height / 2 ? "after" : "before";
    clearMyInterviewDragIndicators();
    target.classList.add(placement === "after" ? "drag-over-after" : "drag-over-before");
  });

  elements.myInterviewQuestionList.addEventListener("dragleave", (event) => {
    const listItem = event.target.closest("[data-my-interview-item]");
    if (!listItem || listItem.contains(event.relatedTarget)) return;
    listItem.classList.remove("drag-over-before", "drag-over-after");
  });

  elements.myInterviewQuestionList.addEventListener("drop", (event) => {
    if (!state.myInterview.draggingKey) return;
    const target = event.target.closest("[data-my-interview-item]");
    if (!target) return;
    event.preventDefault();
    const rect = target.getBoundingClientRect();
    const placement = event.clientY > rect.top + rect.height / 2 ? "after" : "before";
    const sourceKey = state.myInterview.draggingKey;
    state.myInterview.draggingKey = "";
    clearMyInterviewDragIndicators();
    reorderMyInterviewQuestion(sourceKey, target.dataset.myInterviewItem, placement);
  });

  elements.myInterviewQuestionList.addEventListener("dragend", () => {
    state.myInterview.draggingKey = "";
    clearMyInterviewDragIndicators();
  });

  elements.closeMyInterviewAddButton.addEventListener("click", hideMyInterviewAddModal);
  elements.myInterviewAddModal.addEventListener("click", (event) => {
    if (event.target === elements.myInterviewAddModal) {
      hideMyInterviewAddModal();
    }
  });
  elements.closeMyInterviewExportButton.addEventListener("click", hideMyInterviewExportModal);
  elements.cancelMyInterviewExportButton.addEventListener("click", hideMyInterviewExportModal);
  elements.myInterviewExportModal.addEventListener("click", (event) => {
    if (event.target === elements.myInterviewExportModal) {
      hideMyInterviewExportModal();
    }
  });
  elements.exportMyInterviewQuestionsButton.addEventListener("click", () => exportMyInterviewPdf(false));
  elements.exportMyInterviewAnswersButton.addEventListener("click", () => exportMyInterviewPdf(true));
  elements.myInterviewExistingTab.addEventListener("click", () => setMyInterviewAddTab("existing"));
  elements.myInterviewCustomTab.addEventListener("click", () => setMyInterviewAddTab("custom"));
  elements.myInterviewExistingSearch.addEventListener("input", () => {
    state.myInterview.existingSearch = elements.myInterviewExistingSearch.value;
    renderMyInterviewExistingList();
  });
  elements.myInterviewExistingRole.addEventListener("change", () => {
    state.myInterview.existingRole = elements.myInterviewExistingRole.value;
    renderMyInterviewExistingList();
  });
  elements.myInterviewExistingList.addEventListener("change", (event) => {
    const checkbox = event.target.closest("[data-my-interview-existing-key]");
    if (!checkbox) return;
    const key = checkbox.dataset.myInterviewExistingKey;
    state.myInterview.existingSelectedKeys = checkbox.checked
      ? [...new Set([...state.myInterview.existingSelectedKeys, key])]
      : state.myInterview.existingSelectedKeys.filter((item) => item !== key);
    renderMyInterviewExistingList();
  });
  elements.confirmMyInterviewExistingButton.addEventListener("click", addExistingQuestionsToMyInterview);
  elements.myInterviewCustomForm.addEventListener("input", captureMyInterviewCustomDraft);
  elements.myInterviewCustomCategory.addEventListener("change", captureMyInterviewCustomDraft);
  elements.myInterviewCustomForm.addEventListener("submit", (event) => {
    event.preventDefault();
    addCustomQuestionToMyInterview();
  });
};

const bindSetupControls = () => {
  $$(".interview-mode-card").forEach((card) => {
    card.addEventListener("click", () => {
      const mode = card.dataset.interviewMode || "standard";
      if (mode === "ai" && !ensureAiInterviewAccess()) {
        return;
      }
      setInterviewMode(mode);
    });
  });

  elements.interviewTtsButton?.addEventListener("click", speakCurrentQuestion);

  elements.aiReportHistoryList?.addEventListener("click", (event) => {
    const bookmarkBtn = event.target.closest("[data-report-bookmark]");
    if (bookmarkBtn) {
      event.preventDefault();
      event.stopPropagation();
      showBookmarkDestinationModal(bookmarkBtn.dataset.reportBookmark, bookmarkBtn, bookmarkBtn.dataset.reportRole);
      return;
    }
    const saveBtn = event.target.closest("[data-save-ai-script]");
    if (saveBtn) {
      event.preventDefault();
      event.stopPropagation();
      const q = questionBankQuestionById(saveBtn.dataset.saveAiScript, saveBtn.dataset.saveAiRole);
      if (q) {
        saveRewrittenScriptToMyInterview(q, saveBtn.dataset.saveAiText, saveBtn);
      }
      return;
    }
    const deleteSessionBtn = event.target.closest("[data-delete-ai-session]");
    if (deleteSessionBtn) {
      event.preventDefault();
      event.stopPropagation();
      deleteAiEvaluationSession(deleteSessionBtn.dataset.deleteAiSession);
    }
  });

  $$(".rigor-card").forEach((card) => {
    card.addEventListener("click", () => {
      $$(".rigor-card").forEach((item) => item.classList.remove("active"));
      card.classList.add("active");
      syncInterviewModeUi();
    });
  });

  elements.mockRoleGrid?.addEventListener("click", (event) => {
    const card = event.target.closest("[data-mock-role]");
    if (!card || card.disabled) return;
    setTargetRole(card.dataset.mockRole || "process");
  });

  elements.processUnitGrid?.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-process-unit]");
    if (!chip) return;
    const unitId = chip.dataset.processUnit || "";
    if (!unitId) return;
    const current = new Set(state.config.selectedProcessUnits || []);
    if (current.has(unitId)) {
      current.delete(unitId);
    } else {
      current.add(unitId);
    }
    state.config.selectedProcessUnits = [...current];
    syncProcessUnitChips();
    syncStartAvailability();
  });

  elements.clearProcessUnitsButton?.addEventListener("click", () => {
    state.config.selectedProcessUnits = [];
    syncProcessUnitChips();
    syncStartAvailability();
  });

  elements.targetRole?.addEventListener("change", () => setTargetRole(elements.targetRole.value));
  elements.startVideoInterview?.addEventListener("click", () => {
    if (elements.startVideoInterview.disabled) return;
    setCaptureMode("video");
    showStartEnvironmentModal();
  });
  elements.startAudioInterview?.addEventListener("click", () => {
    if (elements.startAudioInterview.disabled) return;
    setCaptureMode("audio");
    showStartEnvironmentModal();
  });
  syncInterviewModeUi();
};

const bindLandingControls = () => {
  syncLandingRoleCardCaptions();

  $$(".landing-role-card").forEach((card) => {
    card.setAttribute("aria-pressed", String(card.classList.contains("active")));
    card.addEventListener("click", () => setLandingRole(card));
  });

  elements.landingStartButton.addEventListener("click", () => {
    const selectedRole = questionBankRoleById(state.landing.selectedRole);
    if (!selectedRole.enabled || selectedRole.id !== state.landing.selectedRole) return;
    trackEvent("landing_start_practice", {
      role: state.landing.selectedRole,
    });
    setQuestionBankRole(state.landing.selectedRole);
    setView("question-bank");
  });

  elements.landingMockButton.addEventListener("click", () => {
    const selectedRole = questionBankRoleById(state.landing.selectedRole);
    if (!selectedRole.enabled || selectedRole.id !== state.landing.selectedRole) return;
    trackEvent("landing_mock_interview_click", {
      role: state.landing.selectedRole,
    });
    if (state.landing.selectedRole === "personality" && getSelectedInterviewMode() === "ai") {
      setInterviewMode("standard");
    }
    setTargetRole(state.landing.selectedRole);
    setView("home");
  });

  elements.landingWaitlistForm.addEventListener("submit", submitLandingWaitlist);
  elements.closeLandingWaitlistButton.addEventListener("click", hideLandingWaitlistModal);
  elements.landingWaitlistModal.addEventListener("click", (event) => {
    if (event.target === elements.landingWaitlistModal) {
      hideLandingWaitlistModal();
    }
  });
};

const bindInterviewControls = () => {
  $$("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      const menuItem = button.closest(".main-nav-item.has-submenu");
      if (button.dataset.view === "question-bank" && button.dataset.questionBankRole) {
        resetQuestionBankFiltersForRole(button.dataset.questionBankRole);
      }
      requestViewChange(button.dataset.view || "home");
      menuItem?.classList.add("submenu-dismissed");
      button.blur();
    });
  });

  $$(".main-nav-item.has-submenu").forEach((item) => {
    item.addEventListener("mouseleave", () => item.classList.remove("submenu-dismissed"));
  });

  elements.checkCameraButton?.addEventListener("click", () => {
    toggleCameraDevice().catch(() => {});
  });
  elements.checkMicButton?.addEventListener("click", () => {
    toggleMicDevice().catch(() => {});
  });
  elements.checkAudioMicButton?.addEventListener("click", () => {
    toggleMicDevice().catch(() => {});
  });

  elements.speakerTestButton.addEventListener("click", playSpeakerTest);
  elements.enterInterviewButton.addEventListener("click", enterInterview);

  elements.skipPrepButton.addEventListener("click", beginAnswer);

  elements.nextQuestionButton.addEventListener("click", nextQuestion);
  elements.finishInterviewButton.addEventListener("click", showFinishModal);

  elements.cancelStartEnvironmentButton.addEventListener("click", hideStartEnvironmentModal);
  elements.confirmStartEnvironmentButton.addEventListener("click", confirmStartEnvironment);
  elements.startEnvironmentConsent.addEventListener("change", () => {
    if (state.pendingStartMode === "ai") {
      elements.confirmStartEnvironmentButton.disabled = !elements.startEnvironmentConsent.checked;
    }
  });
  elements.startEnvironmentModal.addEventListener("click", (event) => {
    if (event.target === elements.startEnvironmentModal) {
      hideStartEnvironmentModal();
    }
  });
  elements.cancelAiAdminButton.addEventListener("click", hideAiAdminModal);
  elements.confirmAiAdminButton.addEventListener("click", confirmAiAdminKey);
  elements.aiAdminKeyInput.addEventListener("input", () => {
    elements.aiAdminStatus.textContent = "";
  });
  elements.aiAdminKeyInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      confirmAiAdminKey();
    }
  });
  elements.aiAdminModal.addEventListener("click", (event) => {
    if (event.target === elements.aiAdminModal) {
      hideAiAdminModal();
    }
  });
  elements.cancelExitButton.addEventListener("click", hideExitModal);
  elements.confirmExitButton.addEventListener("click", leaveInterview);
  elements.cancelFinishButton.addEventListener("click", hideFinishModal);
  elements.confirmFinishButton.addEventListener("click", () => {
    hideFinishModal();
    finishInterview();
  });
  elements.reportQuestionButton.addEventListener("click", showReportModal);
  elements.cancelReportButton.addEventListener("click", hideReportModal);
  elements.sendReportButton.addEventListener("click", sendQuestionReport);
  elements.feedbackStars.addEventListener("click", (event) => {
    const button = event.target.closest(".feedback-star");
    if (!button || state.feedbackSubmitting) return;
    setFeedbackRating(Number(button.dataset.rating));
  });
  elements.feedbackEmail.addEventListener("input", () => {
    elements.feedbackStatus.textContent = "";
  });
  elements.feedbackConsent.addEventListener("change", () => {
    elements.feedbackStatus.textContent = "";
  });
  elements.skipFeedbackButton.addEventListener("click", hideFeedbackModal);
  elements.submitFeedbackButton.addEventListener("click", submitFeedback);
  elements.exitModal.addEventListener("click", (event) => {
    if (event.target === elements.exitModal) {
      hideExitModal();
    }
  });
  elements.finishModal.addEventListener("click", (event) => {
    if (event.target === elements.finishModal) {
      hideFinishModal();
    }
  });
  elements.reportModal.addEventListener("click", (event) => {
    if (event.target === elements.reportModal) {
      hideReportModal();
    }
  });
  elements.authButton.addEventListener("click", () => {
    if (state.auth.user) {
      toggleAccountMenu();
    } else {
      showAuthModal();
    }
  });
  elements.loginNudgeTrigger?.addEventListener("click", () => {
    hideLoginNudge({ dismiss: true });
    showAuthModal();
  });
  elements.loginNudgeClose?.addEventListener("click", () => {
    hideLoginNudge({ dismiss: true });
  });
  elements.myInterviewNavButton.addEventListener("click", () => {
    hideAccountMenu();
    requestViewChange("my-interview");
  });
  elements.personalityQuestionsMenuButton.addEventListener("click", () => {
    trackEvent("personality_questions_menu_click");
    openPersonalityQuestionBank();
    elements.personalityQuestionsMenuButton.closest(".main-nav-item.has-submenu")?.classList.add("submenu-dismissed");
    elements.personalityQuestionsMenuButton.blur();
  });
  elements.mobilePersonalityQuestionsMenuButton.addEventListener("click", () => {
    trackEvent("personality_questions_menu_click", { source: "mobile_menu" });
    closeMobileMenu();
    openPersonalityQuestionBank();
  });
  elements.accountMenuEntitlementButton?.addEventListener("click", () => {
    hideAccountMenu();
    showEntitlementModal("", { openCoupon: true });
  });
  elements.accountMenuLogoutButton.addEventListener("click", signOut);
  elements.mobileMenuButton.addEventListener("click", openMobileMenu);
  elements.mobileMenuCloseButton.addEventListener("click", closeMobileMenu);
  elements.mobileMenuBackdrop.addEventListener("click", closeMobileMenu);
  elements.mobileMenuDrawer.addEventListener("click", (event) => {
    if (event.target.closest("[data-view]")) {
      closeMobileMenu();
    }
  });
  elements.mobileMenuEntitlementButton?.addEventListener("click", () => {
    closeMobileMenu();
    showEntitlementModal("", { openCoupon: true });
  });
  elements.mobileMenuHelpButton.addEventListener("click", () => {
    closeMobileMenu();
    showHelpModal();
  });
  elements.mobileMenuAuthButton.addEventListener("click", () => {
    closeMobileMenu();
    if (!state.auth.user) {
      showAuthModal();
    }
  });
  elements.mobileMenuLogoutButton.addEventListener("click", () => {
    closeMobileMenu();
    signOut();
  });
  document.addEventListener("click", (event) => {
    if (!elements.accountMenu?.classList.contains("open")) return;
    if (elements.accountMenu.contains(event.target) || elements.authButton.contains(event.target)) return;
    hideAccountMenu();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hideAccountMenu();
      closeMobileMenu();
      hideSttLowHelpModal();
      hideEarlyMemberModal();
    }
  });
  elements.closeAuthButton.addEventListener("click", hideAuthModal);
  elements.closeEntitlementButton?.addEventListener("click", hideEntitlementModal);
  const handleSelectPlanClick = (event) => {
    const target = event.target.closest("[data-select-plan]");
    if (!target) return;
    state.entitlement.selectedPlanId = target.dataset.selectPlan;
    renderPricingPlans();
  };
  elements.entitlementPlanGrid?.addEventListener("click", handleSelectPlanClick);
  elements.entitlementCompareTable?.addEventListener("click", handleSelectPlanClick);
  elements.entitlementBuyButton?.addEventListener("click", handleEntitlementBuyClick);
  elements.couponRedeemForm?.addEventListener("submit", redeemCoupon);
  elements.entitlementLoginButton?.addEventListener("click", () => {
    hideEntitlementModal();
    showAuthModal();
    setAuthStatus("쿠폰을 등록하려면 먼저 로그인해주세요.", "warning");
  });
  elements.entitlementModal?.addEventListener("click", (event) => {
    if (event.target === elements.entitlementModal) {
      hideEntitlementModal();
    }
  });
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-open-entitlement-modal]");
    if (!trigger) return;
    event.preventDefault();
    event.stopPropagation();
    showEntitlementModal(trigger.dataset.openEntitlementModal || "");
  });
  elements.magicLinkForm.addEventListener("submit", sendMagicLink);
  elements.googleLoginButton.addEventListener("click", signInWithGoogle);
  elements.signOutButton.addEventListener("click", signOut);
  elements.authModal.addEventListener("click", (event) => {
    if (event.target === elements.authModal) {
      hideAuthModal();
    }
  });
  elements.feedbackModal.addEventListener("click", (event) => {
    if (event.target === elements.feedbackModal && !state.feedbackSubmitting) {
      hideFeedbackModal();
    }
  });
  elements.helpButton.addEventListener("click", showHelpModal);
  elements.closeHelpButton.addEventListener("click", hideHelpModal);
  elements.closeHelpFooterButton.addEventListener("click", hideHelpModal);
  elements.dismissHelpTodayButton.addEventListener("click", dismissHelpForToday);
  elements.helpModal.addEventListener("click", handleHelpBackdropClick);
  $$("[data-legal]").forEach((button) => {
    button.addEventListener("click", () => showLegalModal(button.dataset.legal));
  });
  elements.closeLegalButton.addEventListener("click", hideLegalModal);
  elements.legalModal.addEventListener("click", (event) => {
    if (event.target === elements.legalModal) {
      hideLegalModal();
    }
  });

  window.addEventListener("beforeunload", (event) => {
    if (!isInterviewOpen()) return;
    event.preventDefault();
    event.returnValue = "";
  });

  window.addEventListener("popstate", () => {
    if (isInterviewOpen()) {
      const routeView = viewFromRoute();
      state.pendingView = routeView === "quick-practice" ? "question-bank" : routeView;
      showExitModal();
      return;
    }
    openRouteFromLocation();
  });
};

const bindResultControls = () => {
  elements.resultHomeButton.addEventListener("click", () => setView("home"));
  elements.restartInterviewButton.addEventListener("click", showStartEnvironmentModal);
  elements.resultList.addEventListener("input", (event) => {
    const textarea = event.target.closest("[data-ai-transcript-input]");
    if (!textarea) return;
    const evalKey = String(textarea.dataset.aiTranscriptInput || "");
    const evaluation = evaluationForQuestion(evalKey);
    if (!evaluation || evaluation.status !== "review_transcript") return;
    evaluation.draftTranscript = textarea.value;
    evaluation.errorMessage = "";
    const maxEditRatio = Number(evaluation.maxEditRatio) || 0.28;
    const stats = computeClientEditStats(evaluation.originalTranscript, textarea.value, maxEditRatio);
    const pct = Math.round(stats.similarity * 100);
    const meter = elements.resultList.querySelector(`[data-ai-edit-meter="${CSS.escape(evalKey)}"]`);
    if (meter) {
      meter.classList.toggle("over", !stats.allowed);
      meter.textContent = stats.allowed ? `원문 일치도 ${pct}% · 교정 가능` : `원문 일치도 ${pct}% · 수정 범위 초과`;
    }
    const submitBtn = elements.resultList.querySelector(`[data-ai-transcript-submit="${CSS.escape(evalKey)}"]`);
    if (submitBtn) {
      submitBtn.disabled = !stats.allowed;
    }
  });
  elements.resultList.addEventListener("click", (event) => {
    const scoreAllBtn = event.target.closest("[data-ai-score-all]");
    if (scoreAllBtn) {
      confirmAndScoreAllAiTranscripts();
      return;
    }
    const resetTranscriptBtn = event.target.closest("[data-ai-transcript-reset]");
    if (resetTranscriptBtn) {
      const evalKey = String(resetTranscriptBtn.dataset.aiTranscriptReset || "");
      const evaluation = evaluationForQuestion(evalKey);
      if (evaluation && evaluation.status === "review_transcript") {
        setAiEvaluationState(evalKey, {
          ...evaluation,
          draftTranscript: evaluation.originalTranscript,
          errorMessage: "",
        });
      }
      return;
    }
    const submitTranscriptBtn = event.target.closest("[data-ai-transcript-submit]");
    if (submitTranscriptBtn) {
      confirmAndScoreAiTranscript(String(submitTranscriptBtn.dataset.aiTranscriptSubmit || ""));
      return;
    }
    const bookmarkBtn = event.target.closest("[data-report-bookmark]");
    if (bookmarkBtn) {
      event.preventDefault();
      event.stopPropagation();
      showBookmarkDestinationModal(bookmarkBtn.dataset.reportBookmark, bookmarkBtn, bookmarkBtn.dataset.reportRole);
      return;
    }
    const saveBtn = event.target.closest("[data-save-ai-script]");
    if (saveBtn) {
      const q = questionBankQuestionById(saveBtn.dataset.saveAiScript, saveBtn.dataset.saveAiRole);
      if (q) {
        saveRewrittenScriptToMyInterview(q, saveBtn.dataset.saveAiText, saveBtn);
      }
      return;
    }
    const button = event.target.closest(".retry-question");
    if (!button) return;
    startSingleQuestionPractice(Number(button.dataset.questionIndex), "result", button.dataset.questionRole || "process");
  });
};

const bindSttTestControls = () => {
  elements.sttTestScript.textContent = STT_TEST_SCRIPT;
  elements.sttTestAdminKey.value = state.aiAdminKey;
  elements.sttTestStartButton.addEventListener("click", startSttTestRecording);
  elements.sttTestStopButton.addEventListener("click", stopSttTestRecording);
  elements.sttTestAdminKey.addEventListener("input", () => {
    elements.sttTestStatus.textContent = "대기 중입니다.";
  });
};

window.addEventListener("load", () => {
  cacheElements();
  state.studyProgress = readStudyProgress();
  state.todayViewedKeys = readTodayViewedKeys();

  renderIcons();
  bindAnswerScriptControls();

  bindLandingControls();
  bindQuestionBankControls();
  bindQuickPracticeControls();
  bindMyPageControls();
  bindMyInterviewControls();
  bindSetupControls();
  bindInterviewControls();
  bindResultControls();
  bindSttTestControls();
  elements.micDeviceSelect?.addEventListener("change", async () => {
    state.selectedMicDeviceId = elements.micDeviceSelect.value || "";
    state.sttPreflight.completed = false;
    syncEnterInterviewButton();
    if (hasLiveAudioTrack()) {
      stopAudioStream();
      await ensureAudioStream().catch(() => {});
    }
  });
  elements.sttPreflightButton?.addEventListener("click", handleSttPreflightClick);
  elements.sttPreflightResult?.addEventListener("click", (event) => {
    if (event.target.closest("[data-open-stt-low-help]")) {
      showSttLowHelpModal();
    }
  });
  elements.closeSttLowHelpButton?.addEventListener("click", hideSttLowHelpModal);
  elements.confirmSttLowHelpButton?.addEventListener("click", hideSttLowHelpModal);
  elements.sttLowHelpModal?.addEventListener("click", (event) => {
    if (event.target === elements.sttLowHelpModal) {
      hideSttLowHelpModal();
    }
  });
  elements.closeEarlyMemberButton?.addEventListener("click", () => hideEarlyMemberModal());
  elements.closeEarlyMemberFooterButton?.addEventListener("click", () => hideEarlyMemberModal());
  elements.earlyMemberTryAiButton?.addEventListener("click", () => {
    hideEarlyMemberModal();
    setView("home");
    if (ensureAiInterviewAccess()) {
      setInterviewMode("ai");
    }
    window.scrollTo(0, 0);
  });
  elements.earlyMemberModal?.addEventListener("click", (event) => {
    if (event.target === elements.earlyMemberModal) {
      hideEarlyMemberModal();
    }
  });
  elements.exitAdminModeButton?.addEventListener("click", exitAdminMode);
  if (navigator.mediaDevices?.addEventListener) {
    navigator.mediaDevices.addEventListener("devicechange", () => {
      refreshMicDevices().catch(() => {});
    });
  }
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "a") {
      event.preventDefault();
      showAiAdminModal();
    }
  });
  setCaptureMode("audio");
  state.myInterview.sets = readMyInterviewSets();
  state.myInterview.activeSetId = state.myInterview.sets[0]?.id || MY_INTERVIEW_BOOKMARK_SET_ID;
  const openedView = openRouteFromLocation();
  flushQueuedFeedback().catch(() => {});
  flushQueuedReports().catch(() => {});
  flushQueuedWaitlist().catch(() => {});
  restoreAdminSessionIfSaved().catch(() => {});
  if (shouldOpenAdminModal() && !isAiAdminUnlocked()) {
    window.setTimeout(() => showAiAdminModal(), 200);
  }
  initAuth().catch(() => {
    setAuthStatus("로그인 초기화에 실패했습니다.", "warning");
  });
});
