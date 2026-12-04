import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import SignIn from './pages/SignIn';
import OwnerLayout from './pages/OwnerLayout';
import HomePage from './pages/HomePage';
import VaultLayout from './pages/VaultLayout';
import KeepersPage from './pages/KeepersPage';
import SettingsPage from './pages/SettingsPage';
import OutboxPage from './pages/OutboxPage';
import DisclaimerPage from './pages/DisclaimerPage';
import CheckinVerify from './pages/CheckinVerify';
import ReleasePage from './pages/ReleasePage';

/**
 * Spec 4 route map. Owner views share one layout (frame, status, vault key, demo clock). The disclaimer,
 * check-in link page and release portal stand alone. Old links redirect: `/vault?new=T` inside the vault view,
 * `/demo/outbox` to `/outbox`, `/demo` to Home.
 */
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/signin" element={<SignIn />} />
        <Route path="/disclaimer" element={<DisclaimerPage />} />
        <Route path="/checkin/verify" element={<CheckinVerify />} />
        <Route path="/release" element={<ReleasePage />} />
        <Route path="/demo" element={<Navigate to="/" replace />} />
        <Route path="/demo/outbox" element={<Navigate to="/outbox" replace />} />
        <Route element={<OwnerLayout />}>
          <Route index element={<HomePage />} />
          <Route path="vault/*" element={<VaultLayout />} />
          <Route path="keepers" element={<KeepersPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="outbox" element={<OutboxPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
