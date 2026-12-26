/* build-refresh 2026-05-12 */
import { lazy, Suspense, type ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import ErrorBoundary from "@/components/ErrorBoundary";
import TelemetryProvider from "@/components/TelemetryProvider";
import { LookingGlassProvider } from "@/contexts/LookingGlassContext";
import { TenantProvider } from "@/contexts/TenantContext";
import MaintenanceGate, { MaintenanceRibbon } from "@/components/MaintenanceGate";
import PortalShell from "@/components/PortalShell";
import SupabaseConfigMissing from "@/components/SupabaseConfigMissing";
import { KumvuraPromoSeo } from "@/components/stand-sales/KumvuraPromoSeo";
import { STANDS_SITE_IN_PROGRESS } from "@/lib/stand-sales/siteFlags";
import { isSupabaseConfigured } from "@/integrations/supabase/client";

// Critical path - loaded immediately
import Login from "./pages/Login";
import { SampleStandGuard } from "./pages/stands/SampleStandGuard";
import SiteInProgressPage from "./pages/stands/SiteInProgressPage";

// Lazy load all other pages for better FCP
const Index = lazy(() => import("./pages/Index"));
const SignUp = lazy(() => import("./pages/SignUp"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const Settings = lazy(() => import("./pages/Settings"));
const MonthlyStatements = lazy(() => import("./pages/MonthlyStatements"));
const AgreementOfSaleDocuments = lazy(() => import("./pages/AgreementOfSaleDocuments"));
const Reporting = lazy(() => import("./pages/Reporting"));
const AccountManagement = lazy(() => import("./pages/AccountManagement"));
const Guide = lazy(() => import("./pages/Guide"));
const SupportRequest = lazy(() => import("./pages/SupportRequest"));
const StandLedgerLanding = lazy(() => import("./pages/StandLedgerLanding"));
const LandDeveloperTools = lazy(() => import("./pages/LandDeveloperTools"));
const InternalPortal = lazy(() => import("./pages/InternalPortal"));
const InternalLogin = lazy(() => import("./pages/InternalLogin"));
const InternalSignUp = lazy(() => import("./pages/InternalSignUp"));
const LookingGlassView = lazy(() => import("./pages/LookingGlassView"));
const NotFound = lazy(() => import("./pages/NotFound"));
const CustomerSupportGuide = lazy(() => import("./pages/CustomerSupportGuide"));
const CustomerUpdate = lazy(() => import("./pages/CustomerUpdate"));
const Updates = lazy(() => import("./pages/Updates"));
const ArticleFeedbackDashboard = lazy(() => import("./pages/ArticleFeedbackDashboard"));
const CollectionsCommandCenter = lazy(() => import("./pages/CollectionsCommandCenter"));
const CollectionsGuide = lazy(() => import("./pages/CollectionsGuide"));
const TrainingCenter = lazy(() => import("./pages/TrainingCenter"));
const TrainingModule = lazy(() => import("./pages/TrainingModule"));
const PaymentGatewayProposal = lazy(() => import("./pages/PaymentGatewayProposal"));
const PaymentGatewaySpecifications = lazy(() => import("./pages/PaymentGatewaySpecifications"));
const DocsHome = lazy(() => import("./pages/docs/DocsHome"));
const DocsGlossary = lazy(() => import("./pages/docs/DocsGlossary"));
const DocsDataModels = lazy(() => import("./pages/docs/DocsDataModels"));
const DocsSheets = lazy(() => import("./pages/docs/DocsSheets"));
const DocsApiReference = lazy(() => import("./pages/docs/DocsApiReference"));
const DocsEndpoints = lazy(() => import("./pages/docs/DocsEndpoints"));
const DocsWebhooks = lazy(() => import("./pages/docs/DocsWebhooks"));
const DocsAuthentication = lazy(() => import("./pages/docs/DocsAuthentication"));
const DocsQuickstart = lazy(() => import("./pages/docs/DocsQuickstart"));
const DocsErrors = lazy(() => import("./pages/docs/DocsErrors"));
const CrmSpecifications = lazy(() => import("./pages/CrmSpecifications"));
const CrmTechnicalSpecs = lazy(() => import("./pages/CrmTechnicalSpecs"));
const QcQueue = lazy(() => import("./pages/admin/QcQueue"));
const StandInventory = lazy(() => import("./pages/StandInventory"));
const PrivacyPolicy = lazy(() => import("./pages/legal/PrivacyPolicy"));
const PrivacyAnalytics = lazy(() => import("./pages/PrivacyAnalytics"));
const TermsOfService = lazy(() => import("./pages/legal/TermsOfService"));
const RefundPolicy = lazy(() => import("./pages/legal/RefundPolicy"));
const OAuthConsent = lazy(() => import("./pages/OAuthConsent"));
const Pay = lazy(() => import("./pages/Pay"));
const PayReturn = lazy(() => import("./pages/PayReturn"));
const StandsPage = lazy(() => import("./pages/stands/StandsPage"));
const LakeviewStandsPage = lazy(() => import("./pages/stands/LakeviewStandsPage"));
const MasterMapPage = lazy(() => import("./pages/master-map/MasterMapPage"));
const LowDensityPage = lazy(() => import("./pages/LowDensityPage"));
const StandDetailPage = lazy(() => import("./pages/stands/StandDetailPage"));
const StandAgreementPage = lazy(() => import("./pages/stands/StandAgreementPage"));
const StandPayPage = lazy(() => import("./pages/stands/StandPayPage"));
const StandPayEcocashPage = lazy(() => import("./pages/stands/StandPayEcocashPage"));
const StandPayBankDepositPage = lazy(() => import("./pages/stands/StandPayBankDepositPage"));
const StandCardCheckoutPage = lazy(() => import("./pages/stands/StandCardCheckoutPage"));
const StandCardTestResultPage = lazy(() => import("./pages/stands/StandCardTestResultPage"));
const StandCardReturnPage = lazy(() => import("./pages/stands/StandCardReturnPage"));
const StandPayResultPage = lazy(() => import("./pages/stands/StandPayResultPage"));
const StandWelcomePage = lazy(() => import("./pages/stands/StandWelcomePage"));
const StandPortalPage = lazy(() => import("./pages/stands/StandPortalPage"));
const StandSalesDashboard = lazy(() => import("./pages/internal/StandSalesDashboard"));

const queryClient = new QueryClient();

const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="animate-pulse text-muted-foreground">Loading...</div>
  </div>
);

function StandsSiteGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const isStandsPath = pathname === "/stands" || pathname.startsWith("/stands/");

  if (STANDS_SITE_IN_PROGRESS && isStandsPath) return <SiteInProgressPage />;
  return <>{children}</>;
}

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        {!isSupabaseConfigured ? (
          <SupabaseConfigMissing />
        ) : (
        <TelemetryProvider>
        <TenantProvider>
        <LookingGlassProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <StandsSiteGate>
            <KumvuraPromoSeo />
            <MaintenanceRibbon />
            <MaintenanceGate>
              <PortalShell>
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<Login />} />
                  <Route path="/landing" element={<StandLedgerLanding />} />
                  <Route path="/landdevelopertools" element={<LandDeveloperTools />} />
                  <Route path="/land-developer-tools" element={<LandDeveloperTools />} />
                  <Route path="/index" element={<Index />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/signup" element={<SignUp />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/pay" element={<Pay />} />
                  <Route path="/pay/return" element={<PayReturn />} />
                  <Route path="/stands" element={<StandsPage />} />
                  <Route path="/stands/lakeview" element={<LakeviewStandsPage />} />
                  <Route path="/master-map" element={<MasterMapPage />} />
                  <Route path="/low-density" element={<LowDensityPage />} />
                  {/* The retired sample stand and every page under it go to Find your stand. */}
                  <Route path="/stands/0000" element={<Navigate to="/stands" replace />} />
                  <Route path="/stands/0000/*" element={<Navigate to="/stands" replace />} />
                  <Route path="/stands/pay/result" element={<StandPayResultPage />} />
                  <Route path="/stands/:standNumber" element={<SampleStandGuard><StandDetailPage /></SampleStandGuard>} />
                  <Route path="/stands/:standNumber/agreement" element={<SampleStandGuard><StandAgreementPage /></SampleStandGuard>} />
                  <Route path="/stands/:standNumber/pay" element={<SampleStandGuard><StandPayPage /></SampleStandGuard>} />
                  <Route path="/stands/:standNumber/pay/ecocash" element={<SampleStandGuard><StandPayEcocashPage /></SampleStandGuard>} />
                  <Route path="/stands/:standNumber/pay/bank-deposit" element={<SampleStandGuard><StandPayBankDepositPage /></SampleStandGuard>} />
                  <Route path="/stands/:standNumber/pay/card" element={<SampleStandGuard><StandCardCheckoutPage /></SampleStandGuard>} />
                  <Route path="/stands/:standNumber/pay/card-test/result" element={<SampleStandGuard><StandCardTestResultPage /></SampleStandGuard>} />
                  <Route path="/stands/:standNumber/pay/card-return" element={<SampleStandGuard><StandCardReturnPage /></SampleStandGuard>} />
                  <Route path="/stands/:standNumber/welcome" element={<SampleStandGuard><StandWelcomePage /></SampleStandGuard>} />
                  <Route path="/stands/:standNumber/portal" element={<SampleStandGuard><StandPortalPage /></SampleStandGuard>} />
                  <Route path="/internal/stand-sales" element={<StandSalesDashboard />} />
                  <Route path="/monthly-statements" element={<MonthlyStatements />} />
                  <Route path="/agreement-of-sale" element={<AgreementOfSaleDocuments />} />
                  <Route path="/reporting" element={<Reporting />} />
                  <Route path="/account-management" element={<AccountManagement />} />
                  <Route path="/guide" element={<Guide />} />
                  <Route path="/support" element={<SupportRequest />} />
                  <Route path="/support-request" element={<SupportRequest />} />
                  <Route path="/customer-support-guide" element={<CustomerSupportGuide />} />
                  <Route path="/customer-update" element={<CustomerUpdate />} />
                  <Route path="/updates" element={<Updates />} />
                  <Route path="/article-feedback" element={<ArticleFeedbackDashboard />} />
                  <Route path="/internal" element={<InternalPortal />} />
                  <Route path="/internal-portal" element={<InternalPortal />} />
                  <Route path="/internal-login" element={<InternalLogin />} />
                  <Route path="/internal-signup" element={<InternalSignUp />} />
                  <Route path="/looking-glass" element={<LookingGlassView />} />
                  <Route path="/collections" element={<CollectionsCommandCenter />} />
                  <Route path="/collections-guide" element={<CollectionsGuide />} />
                  <Route path="/training" element={<TrainingCenter />} />
                  <Route path="/training/:moduleId" element={<TrainingModule />} />
                  <Route path="/payment-gateway-proposal" element={<PaymentGatewayProposal />} />
                  <Route path="/payment-gateway-specifications" element={<PaymentGatewaySpecifications />} />
                  <Route path="/docs" element={<DocsHome />} />
                  <Route path="/docs/glossary" element={<DocsGlossary />} />
                  <Route path="/docs/data-models" element={<DocsDataModels />} />
                  <Route path="/docs/sheets" element={<DocsSheets />} />
                  <Route path="/docs/api-reference" element={<DocsApiReference />} />
                  <Route path="/docs/endpoints" element={<DocsEndpoints />} />
                  <Route path="/docs/webhooks" element={<DocsWebhooks />} />
                  <Route path="/docs/authentication" element={<DocsAuthentication />} />
                  <Route path="/docs/quickstart" element={<DocsQuickstart />} />
                  <Route path="/docs/errors" element={<DocsErrors />} />
                  <Route path="/crm-specifications" element={<CrmSpecifications />} />
                  <Route path="/crm-technical-specs" element={<CrmTechnicalSpecs />} />
                  <Route path="/admin/qc-queue" element={<QcQueue />} />
                  <Route path="/stand-inventory" element={<StandInventory />} />
                  <Route path="/privacy" element={<PrivacyPolicy />} />
                  <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                  <Route path="/privacy-analytics" element={<PrivacyAnalytics />} />
                  <Route path="/terms" element={<TermsOfService />} />
                  <Route path="/terms-of-service" element={<TermsOfService />} />
                  <Route path="/refund-policy" element={<RefundPolicy />} />
                  <Route path="/refunds" element={<RefundPolicy />} />
                  <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
              </PortalShell>
            </MaintenanceGate>
            </StandsSiteGate>
          </BrowserRouter>
        </LookingGlassProvider>
        </TenantProvider>
        </TelemetryProvider>
        )}
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
