import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { PlayerPage } from './pages/PlayerPage';
import { StagePage } from './pages/StagePage';
import { HostPage } from './pages/HostPage';
import { PreviewPage } from './pages/PreviewPage';
import { LeaderboardPage } from './pages/LeaderboardPage';

function PreserveRedirect({ to }: { to: string }) {
  const location = useLocation();
  return <Navigate to={`${to}${location.search}${location.hash}`} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/arena" element={<PlayerPage />} />
      <Route path="/standings" element={<LeaderboardPage />} />
      <Route path="/broadcast" element={<StagePage />} />
      <Route path="/control" element={<HostPage />} />
      <Route path="/rehearsal" element={<PreviewPage />} />

      {/* Legacy aliases (preserve query params & hash) */}
      <Route path="/play" element={<PreserveRedirect to="/arena" />} />
      <Route path="/player" element={<PreserveRedirect to="/arena" />} />
      <Route path="/bxh" element={<PreserveRedirect to="/standings" />} />
      <Route path="/leaderboard" element={<PreserveRedirect to="/standings" />} />
      <Route path="/stage" element={<PreserveRedirect to="/broadcast" />} />
      <Route path="/spectate" element={<PreserveRedirect to="/broadcast" />} />
      <Route path="/host" element={<PreserveRedirect to="/control" />} />
      <Route path="/preview" element={<PreserveRedirect to="/rehearsal" />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
