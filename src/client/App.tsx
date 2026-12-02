import { BrowserRouter, Route, Routes } from 'react-router-dom';
import SignIn from './pages/SignIn';
import VaultPage from './pages/VaultPage';
import CheckinVerify from './pages/CheckinVerify';
import ReleasePage from './pages/ReleasePage';
import DemoPage from './pages/DemoPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<SignIn />} />
        <Route path="/vault" element={<VaultPage />} />
        <Route path="/checkin/verify" element={<CheckinVerify />} />
        <Route path="/release" element={<ReleasePage />} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="/demo/outbox" element={<DemoPage />} />
      </Routes>
    </BrowserRouter>
  );
}
