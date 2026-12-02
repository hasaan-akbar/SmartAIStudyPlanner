import { useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useParams,
} from 'react-router-dom';
import {
  ADMIN_ROUTES,
  AUTH_ROUTES,
  ONBOARDING_ROUTES,
  PUBLIC_ROUTES,
  WORKSPACE_ROUTES,
} from '../constants/routes';
import PendingScreenNotice from '../../components/shared/PendingScreenNotice';
import AdminAIUsageLogsPage from '../../features/admin/pages/AdminAIUsageLogsPage';
import AdminAuditLogPage from '../../features/admin/pages/AdminAuditLogPage';
import AdminDashboardPage from '../../features/admin/pages/AdminDashboardPage';
import AdminFeatureQuotaPage from '../../features/admin/pages/AdminFeatureQuotaPage';
import AdminLoginPage from '../../features/admin/pages/AdminLoginPage';
import AdminPlanPricingPage from '../../features/admin/pages/AdminPlanPricingPage';
import AdminSubscriptionsPaymentsPage from '../../features/admin/pages/AdminSubscriptionsPaymentsPage';
import AdminSupportRequestsPage from '../../features/admin/pages/AdminSupportRequestsPage';
import AdminSystemSettingsPage from '../../features/admin/pages/AdminSystemSettingsPage';
import AdminUserDetailPage from '../../features/admin/pages/AdminUserDetailPage';
import AdminUserManagementPage from '../../features/admin/pages/AdminUserManagementPage';
import AIStudyAssistantPage from '../../features/ai-assistant/pages/AIStudyAssistantPage';
import AIUsageLimitPage from '../../features/ai-assistant/pages/AIUsageLimitPage';
import ProgressAnalyticsPage from '../../features/analytics/pages/ProgressAnalyticsPage';
import EmailVerificationPage from '../../features/auth/pages/EmailVerificationPage';
import ForgotPasswordPage from '../../features/auth/pages/ForgotPasswordPage';
import LoginPage from '../../features/auth/pages/LoginPage';
import RegisterPage from '../../features/auth/pages/RegisterPage';
import ResetPasswordPage from '../../features/auth/pages/ResetPasswordPage';
import SessionExpiredPage from '../../features/auth/pages/SessionExpiredPage';
import SchedulePreferencesPage from '../../features/availability/pages/SchedulePreferencesPage';
import WeeklyAvailabilityPage from '../../features/availability/pages/WeeklyAvailabilityPage';
import BillingHistoryPage from '../../features/billing/pages/BillingHistoryPage';
import CheckoutPendingPage from '../../features/billing/pages/CheckoutPendingPage';
import ManageSubscriptionPage from '../../features/billing/pages/ManageSubscriptionPage';
import PaymentResultPage from '../../features/billing/pages/PaymentResultPage';
import PlanComparisonPage from '../../features/billing/pages/PlanComparisonPage';
import PremiumFeatureLockedPage from '../../features/billing/pages/PremiumFeatureLockedPage';
import SubscriptionOverviewPage from '../../features/billing/pages/SubscriptionOverviewPage';
import UpgradeToPremiumPage from '../../features/billing/pages/UpgradeToPremiumPage';
import UsageQuotaDetailsPage from '../../features/billing/pages/UsageQuotaDetailsPage';
import CalendarTimetablePage from '../../features/calendar/pages/CalendarTimetablePage';
import ContactSupportPage from '../../features/dashboard/pages/ContactSupportPage';
import FeaturesPage from '../../features/dashboard/pages/FeaturesPage';
import GlobalSearchPage from '../../features/dashboard/pages/GlobalSearchPage';
import HelpCentrePage from '../../features/dashboard/pages/HelpCentrePage';
import HowItWorksPage from '../../features/dashboard/pages/HowItWorksPage';
import LegalInformationPage from '../../features/dashboard/pages/LegalInformationPage';
import PricingPage from '../../features/dashboard/pages/PricingPage';
import PublicLandingPage from '../../features/dashboard/pages/PublicLandingPage';
import StudentDashboardPage from '../../features/dashboard/pages/StudentDashboardPage';
import ExamFormPage from '../../features/exams/pages/ExamFormPage';
import ExamsDeadlinesPage from '../../features/exams/pages/ExamsDeadlinesPage';
import NotificationsCentrePage from '../../features/notifications/pages/NotificationsCentrePage';
import NotificationSettingsPage from '../../features/notifications/pages/NotificationSettingsPage';
import AcademicProfilePage from '../../features/onboarding/pages/AcademicProfilePage';
import OnboardingCompletePage from '../../features/onboarding/pages/OnboardingCompletePage';
import OnboardingWelcomePage from '../../features/onboarding/pages/OnboardingWelcomePage';
import StudyGoalsOnboardingPage from '../../features/onboarding/pages/StudyGoalsOnboardingPage';
import SubjectsSetupOnboardingPage from '../../features/onboarding/pages/SubjectsSetupOnboardingPage';
import WeeklyAvailabilityOnboardingPage from '../../features/onboarding/pages/WeeklyAvailabilityOnboardingPage';
import AIRecommendationDetailPage from '../../features/planner/pages/AIRecommendationDetailPage';
import GeneratedStudyPlanReviewPage from '../../features/planner/pages/GeneratedStudyPlanReviewPage';
import StudyPlanGenerationPage from '../../features/planner/pages/StudyPlanGenerationPage';
import StudyPlannerConfigurationPage from '../../features/planner/pages/StudyPlannerConfigurationPage';
import AcademicPreferencesPage from '../../features/profile/pages/AcademicPreferencesPage';
import AccountSecurityPage from '../../features/profile/pages/AccountSecurityPage';
import ConnectedServicesPage from '../../features/profile/pages/ConnectedServicesPage';
import DataPrivacyPage from '../../features/profile/pages/DataPrivacyPage';
import ProfileSettingsPage from '../../features/profile/pages/ProfileSettingsPage';
import FocusStudySessionPage from '../../features/sessions/pages/FocusStudySessionPage';
import MySubjectsPage from '../../features/subjects/pages/MySubjectsPage';
import SubjectFormPage from '../../features/subjects/pages/SubjectFormPage';
import SubjectOverviewPage from '../../features/subjects/pages/SubjectOverviewPage';
import TaskDetailPage from '../../features/tasks/pages/TaskDetailPage';
import TaskFormPage from '../../features/tasks/pages/TaskFormPage';
import TasksManagementPage from '../../features/tasks/pages/TasksManagementPage';
import AdminRoute from './AdminRoute';
import AuthSessionListener from './AuthSessionListener';
import ProtectedRoute from './ProtectedRoute';

function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
}

function ExamDetailRedirect() {
  const { id } = useParams();
  const safeId = String(id ?? '').trim();
  if (!safeId) {
    return <Navigate to={WORKSPACE_ROUTES.EXAMS} replace />;
  }
  return <Navigate to={`${WORKSPACE_ROUTES.EXAMS}/${encodeURIComponent(safeId)}/edit`} replace />;
}

export default function AppRouter() {
  return (
    <BrowserRouter>
      <ScrollManager />
      <AuthSessionListener />
      <Routes>
        {/* Public Marketing, Support, Legal & Auth Routes */}
        <Route path={PUBLIC_ROUTES.HOME} element={<PublicLandingPage />} />
        <Route path={PUBLIC_ROUTES.FEATURES} element={<FeaturesPage />} />
        <Route path={PUBLIC_ROUTES.HOW_IT_WORKS} element={<HowItWorksPage />} />
        <Route path={PUBLIC_ROUTES.PRICING} element={<PricingPage />} />
        <Route path={PUBLIC_ROUTES.FAQ} element={<HelpCentrePage />} />
        <Route path="/help" element={<HelpCentrePage />} />
        <Route path={PUBLIC_ROUTES.CONTACT} element={<ContactSupportPage />} />
        <Route path="/support" element={<ContactSupportPage />} />
        <Route path={PUBLIC_ROUTES.LEGAL} element={<LegalInformationPage />} />
        <Route path="/privacy" element={<LegalInformationPage defaultDoc="privacy" />} />
        <Route path="/terms" element={<LegalInformationPage defaultDoc="terms" />} />
        <Route path={AUTH_ROUTES.LOGIN} element={<LoginPage />} />
        <Route path={AUTH_ROUTES.REGISTER} element={<RegisterPage />} />
        <Route path={AUTH_ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
        <Route path={AUTH_ROUTES.RESET_PASSWORD} element={<ResetPasswordPage />} />
        <Route path={`${AUTH_ROUTES.RESET_PASSWORD}/:token`} element={<ResetPasswordPage />} />
        <Route path={AUTH_ROUTES.VERIFY_EMAIL} element={<EmailVerificationPage />} />
        <Route path={`${AUTH_ROUTES.VERIFY_EMAIL}/:token`} element={<EmailVerificationPage />} />
        <Route path={ADMIN_ROUTES.LOGIN} element={<AdminLoginPage />} />
        <Route
          path={AUTH_ROUTES.SESSION_EXPIRED}
          element={<SessionExpiredPage defaultVariant="expired" />}
        />
        <Route
          path={AUTH_ROUTES.UNAUTHORIZED}
          element={<SessionExpiredPage defaultVariant="unauthorized" />}
        />

        {/* Protected Onboarding & Student Workspace Routes */}
        <Route
          element={
            <ProtectedRoute>
              <Outlet />
            </ProtectedRoute>
          }
        >
          {/* Onboarding Wizard */}
          <Route path={ONBOARDING_ROUTES.WELCOME} element={<OnboardingWelcomePage />} />
          <Route path={ONBOARDING_ROUTES.PROFILE} element={<AcademicProfilePage />} />
          <Route path={ONBOARDING_ROUTES.SUBJECTS} element={<SubjectsSetupOnboardingPage />} />
          <Route path={ONBOARDING_ROUTES.GOALS} element={<StudyGoalsOnboardingPage />} />
          <Route
            path={ONBOARDING_ROUTES.AVAILABILITY}
            element={<WeeklyAvailabilityOnboardingPage />}
          />
          <Route path={ONBOARDING_ROUTES.COMPLETE} element={<OnboardingCompletePage />} />

          {/* Student Workspace */}
          <Route path={WORKSPACE_ROUTES.DASHBOARD} element={<StudentDashboardPage />} />
          <Route path={WORKSPACE_ROUTES.SEARCH} element={<GlobalSearchPage />} />
          <Route path={WORKSPACE_ROUTES.SUBJECTS} element={<MySubjectsPage />} />
          <Route path={WORKSPACE_ROUTES.SUBJECTS_NEW} element={<SubjectFormPage />} />
          <Route path={`${WORKSPACE_ROUTES.SUBJECTS}/:id`} element={<SubjectOverviewPage />} />
          <Route path={`${WORKSPACE_ROUTES.SUBJECTS}/:id/edit`} element={<SubjectFormPage />} />
          <Route path={WORKSPACE_ROUTES.TASKS} element={<TasksManagementPage />} />
          <Route path={WORKSPACE_ROUTES.TASKS_NEW} element={<TaskFormPage />} />
          <Route path={`${WORKSPACE_ROUTES.TASKS}/:id`} element={<TaskDetailPage />} />
          <Route path={`${WORKSPACE_ROUTES.TASKS}/:id/edit`} element={<TaskFormPage />} />
          <Route path={WORKSPACE_ROUTES.EXAMS} element={<ExamsDeadlinesPage />} />
          <Route path={WORKSPACE_ROUTES.EXAMS_NEW} element={<ExamFormPage />} />
          <Route path={`${WORKSPACE_ROUTES.EXAMS}/:id`} element={<ExamDetailRedirect />} />
          <Route path={`${WORKSPACE_ROUTES.EXAMS}/:id/edit`} element={<ExamFormPage />} />
          <Route path={WORKSPACE_ROUTES.CALENDAR} element={<CalendarTimetablePage />} />
          <Route path={WORKSPACE_ROUTES.AVAILABILITY} element={<WeeklyAvailabilityPage />} />
          <Route
            path={WORKSPACE_ROUTES.SETTINGS_ACADEMIC}
            element={<AcademicPreferencesPage />}
          />
          <Route
            path={WORKSPACE_ROUTES.SETTINGS_SCHEDULE}
            element={<SchedulePreferencesPage />}
          />
          <Route path={WORKSPACE_ROUTES.PLANNER} element={<StudyPlannerConfigurationPage />} />
          <Route
            path={WORKSPACE_ROUTES.PLANNER_GENERATE}
            element={<StudyPlanGenerationPage />}
          />
          <Route
            path={`${WORKSPACE_ROUTES.PLANNER_GENERATE}/:jobId`}
            element={<StudyPlanGenerationPage />}
          />
          <Route
            path={`${WORKSPACE_ROUTES.PLANNER}/plans/:id`}
            element={<GeneratedStudyPlanReviewPage />}
          />
          <Route
            path={`${WORKSPACE_ROUTES.AI_RECOMMENDATIONS}/:id`}
            element={<AIRecommendationDetailPage />}
          />
          <Route
            path={`${WORKSPACE_ROUTES.PLANNER}/recommendations/:id`}
            element={<AIRecommendationDetailPage />}
          />
          <Route path={WORKSPACE_ROUTES.FOCUS} element={<FocusStudySessionPage />} />
          <Route path="/sessions/:id/focus" element={<FocusStudySessionPage />} />
          <Route path={WORKSPACE_ROUTES.AI_ASSISTANT} element={<AIStudyAssistantPage />} />
          <Route path={WORKSPACE_ROUTES.AI_USAGE_LIMIT} element={<AIUsageLimitPage />} />
          <Route path={`${WORKSPACE_ROUTES.PLANNER}/usage-limit`} element={<AIUsageLimitPage />} />
          <Route path={WORKSPACE_ROUTES.ANALYTICS} element={<ProgressAnalyticsPage />} />
          <Route path={WORKSPACE_ROUTES.NOTIFICATIONS} element={<NotificationsCentrePage />} />
          <Route
            path={WORKSPACE_ROUTES.SETTINGS_NOTIFICATIONS}
            element={<NotificationSettingsPage />}
          />
          <Route path={WORKSPACE_ROUTES.SETTINGS} element={<ProfileSettingsPage />} />
          <Route path={WORKSPACE_ROUTES.SETTINGS_SECURITY} element={<AccountSecurityPage />} />
          <Route path={WORKSPACE_ROUTES.SETTINGS_CONNECTED} element={<ConnectedServicesPage />} />
          <Route path={WORKSPACE_ROUTES.SETTINGS_DATA_PRIVACY} element={<DataPrivacyPage />} />
          <Route path={WORKSPACE_ROUTES.BILLING} element={<SubscriptionOverviewPage />} />
          <Route path={WORKSPACE_ROUTES.BILLING_UPGRADE} element={<UpgradeToPremiumPage />} />
          <Route path={WORKSPACE_ROUTES.BILLING_COMPARE} element={<PlanComparisonPage />} />
          <Route path={WORKSPACE_ROUTES.BILLING_CHECKOUT} element={<CheckoutPendingPage />} />
          <Route
            path={`${WORKSPACE_ROUTES.BILLING_CHECKOUT}/:sessionId`}
            element={<CheckoutPendingPage />}
          />
          <Route path={WORKSPACE_ROUTES.BILLING_RESULT} element={<PaymentResultPage />} />
          <Route
            path={`${WORKSPACE_ROUTES.BILLING_RESULT}/:transactionId`}
            element={<PaymentResultPage />}
          />
          <Route path={WORKSPACE_ROUTES.BILLING_HISTORY} element={<BillingHistoryPage />} />
          <Route path={WORKSPACE_ROUTES.BILLING_MANAGE} element={<ManageSubscriptionPage />} />
          <Route path={WORKSPACE_ROUTES.BILLING_USAGE} element={<UsageQuotaDetailsPage />} />
          <Route
            path={WORKSPACE_ROUTES.BILLING_FEATURE_LOCKED}
            element={<PremiumFeatureLockedPage defaultMode="locked" />}
          />
          <Route
            path={WORKSPACE_ROUTES.BILLING_QUOTA_EXCEEDED}
            element={<PremiumFeatureLockedPage defaultMode="exceeded" />}
          />
        </Route>

        {/* Protected Admin Console Routes */}
        <Route
          path={ADMIN_ROUTES.DASHBOARD}
          element={
            <AdminRoute>
              <AdminDashboardPage />
            </AdminRoute>
          }
        />
        <Route
          path={ADMIN_ROUTES.USERS}
          element={
            <AdminRoute>
              <AdminUserManagementPage />
            </AdminRoute>
          }
        />
        <Route
          path={`${ADMIN_ROUTES.USERS}/:userId`}
          element={
            <AdminRoute>
              <AdminUserDetailPage />
            </AdminRoute>
          }
        />
        <Route
          path={ADMIN_ROUTES.SUBSCRIPTIONS}
          element={
            <AdminRoute>
              <AdminSubscriptionsPaymentsPage />
            </AdminRoute>
          }
        />
        <Route
          path={ADMIN_ROUTES.PLANS}
          element={
            <AdminRoute>
              <AdminPlanPricingPage />
            </AdminRoute>
          }
        />
        <Route
          path={ADMIN_ROUTES.FEATURES_QUOTAS}
          element={
            <AdminRoute>
              <AdminFeatureQuotaPage />
            </AdminRoute>
          }
        />
        <Route
          path={ADMIN_ROUTES.AI_USAGE}
          element={
            <AdminRoute>
              <AdminAIUsageLogsPage />
            </AdminRoute>
          }
        />
        <Route
          path={ADMIN_ROUTES.API_HEALTH}
          element={
            <AdminRoute>
              <AdminAIUsageLogsPage />
            </AdminRoute>
          }
        />
        <Route
          path={ADMIN_ROUTES.SUPPORT}
          element={
            <AdminRoute>
              <AdminSupportRequestsPage />
            </AdminRoute>
          }
        />
        <Route
          path={ADMIN_ROUTES.AUDIT_LOG}
          element={
            <AdminRoute>
              <AdminAuditLogPage />
            </AdminRoute>
          }
        />
        <Route
          path={ADMIN_ROUTES.SETTINGS}
          element={
            <AdminRoute>
              <AdminSystemSettingsPage />
            </AdminRoute>
          }
        />

        {/* Safe catch-all for unregistered routes */}
        <Route
          path="*"
          element={
            <PendingScreenNotice
              title="Page Not Found"
              description="The page you requested does not exist or has not been published yet."
            />
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
