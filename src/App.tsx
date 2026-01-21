import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { GameProvider } from "./context/GameContext";
import Lobby from "./pages/Lobby";
import GameRoom from "./pages/GameRoom";
import GameOver from "./pages/GameOver";

export default function App() {
  return (
    <GameProvider>
      <Router>
        <div className="min-h-screen bg-[#1a1a2e] text-white font-sans">
          <Routes>
            <Route path="/" element={<Lobby />} />
            <Route path="/game/:roomId" element={<GameRoom />} />
            <Route path="/game-over" element={<GameOver />} />
          </Routes>
        </div>
      </Router>
    </GameProvider>
  );
}
