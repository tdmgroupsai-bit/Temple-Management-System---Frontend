import { lazy, Suspense, useEffect } from 'react';
import { Link, Route, Routes } from 'react-router';
import { LogoMark } from '@/components/Brand';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Bits';
import { OverlayHost } from '@/engine/overlays';
import { useSession } from '@/lib/session';

// Each area loads when it is first opened: the login screen, the public website, the signed-in app.
const Login = lazy(() => import('@/pages/Login').then((m) => ({ default: m.Login })));
const ForgotPassword = lazy(() => import('@/pages/PasswordReset').then((m) => ({ default: m.ForgotPassword })));
const OwnerLogin = lazy(() => import('@/pages/OwnerLogin').then((m) => ({ default: m.OwnerLogin })));
const ResetPassword = lazy(() => import('@/pages/PasswordReset').then((m) => ({ default: m.ResetPassword })));
const AppShell = lazy(() => import('@/layout/AppShell').then((m) => ({ default: m.AppShell })));
const Home = lazy(() => import('@/pages/Home').then((m) => ({ default: m.Home })));
const PageRoute = lazy(() => import('@/pages/PageRoute').then((m) => ({ default: m.PageRoute })));
const SiteLayout = lazy(() => import('@/pages/site/Site').then((m) => ({ default: m.SiteLayout })));
const SiteHome = lazy(() => import('@/pages/site/Site').then((m) => ({ default: m.SiteHome })));
const SiteTemple = lazy(() => import('@/pages/site/SiteTemple').then((m) => ({ default: m.SiteTemple })));
const SiteCampaign = lazy(() => import('@/pages/site/SiteTemple').then((m) => ({ default: m.SiteCampaign })));
const SiteEvent = lazy(() => import('@/pages/site/SiteTemple').then((m) => ({ default: m.SiteEvent })));
const ShareRedirect = lazy(() => import('@/pages/site/SiteTemple').then((m) => ({ default: m.ShareRedirect })));

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="flex flex-col items-center gap-5">
        <LogoMark className="size-14" />
        <Spinner />
      </div>
    </div>
  );
}

function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <p className="font-display text-7xl font-semibold text-primary">404</p>
        <h1 className="mt-3 text-2xl font-semibold text-fg">This page does not exist</h1>
        <p className="mt-2 text-fg-muted">The address may be mistyped, or the page was moved.</p>
        <Link to="/" className="mt-6 inline-block">
          <Button variant="primary">Go home</Button>
        </Link>
      </div>
    </div>
  );
}

export function App() {
  const status = useSession((s) => s.status);
  const boot = useSession((s) => s.boot);
  useEffect(() => {
    boot();
  }, [boot]);

  if (status === 'boot') return <Splash />;

  return (
    <Suspense fallback={<Splash />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/access/:key" element={<OwnerLogin notFound={<NotFound />} />} />
        <Route path="/site" element={<SiteLayout />}>
          <Route index element={<SiteHome />} />
          <Route path=":templeSlug" element={<SiteTemple />} />
          <Route path=":templeSlug/c/:campaignSlug" element={<SiteCampaign />} />
          <Route path=":templeSlug/e/:eventSlug" element={<SiteEvent />} />
        </Route>
        {/* Campaign share links made by the backend: PUBLIC_WEB_BASE_URL/<org>/temples/<temple>/campaigns/<campaign> */}
        <Route path="/:orgSlug/temples/:templeSlug/campaigns/:campaignSlug" element={<ShareRedirect />} />
        <Route element={<AppShell />}>
          <Route index element={<Home />} />
          <Route path="/p/:pageId" element={<PageRoute />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      <OverlayHost />
    </Suspense>
  );
}
