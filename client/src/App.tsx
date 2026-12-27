import { Routes, Route, Navigate } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { PlayerPage } from './pages/PlayerPage';
import { StagePage } from './pages/StagePage';
import { HostPage } from './pages/HostPage';
import { PreviewPage } from './pages/PreviewPage';
import { LeaderboardPage } from './pages/LeaderboardPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/arena" element={<PlayerPage />} />
      <Route path="/standings" element={<LeaderboardPage />} />
      <Route path="/broadcast" element={<StagePage />} />
      <Route path="/control" element={<HostPage />} />
      <Route path="/rehearsal" element={<PreviewPage />} />

      {/* Legacy aliases */}
      <Route path="/play" element={<Navigate to="/arena" replace />} />
      <Route path="/player" element={<Navigate to="/arena" replace />} />
      <Route path="/bxh" element={<Navigate to="/standings" replace />} />
      <Route path="/leaderboard" element={<Navigate to="/standings" replace />} />
      <Route path="/stage" element={<Navigate to="/broadcast" replace />} />
      <Route path="/spectate" element={<Navigate to="/broadcast" replace />} />
      <Route path="/host" element={<Navigate to="/control" replace />} />
      <Route path="/preview" element={<Navigate to="/rehearsal" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
