import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '../context/GameContext';
import { Play, Settings } from 'lucide-react';

const Lobby: React.FC = () => {
  const navigate = useNavigate();
  const { dispatch } = useGame();

  const handleStartGame = (roomId: string) => {
    dispatch({ type: 'START_GAME', payload: { roomId } });
    navigate(`/game/${roomId}`);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 relative overflow-hidden bg-[#1a1a2e]">
      {/* Background Ambience Removed */}
      
      <div className="z-10 text-center mb-16">
        <h1 className="text-6xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-b from-red-500 to-red-900 mb-6 tracking-widest drop-shadow-[0_0_25px_rgba(220,38,38,0.4)] font-mono">
          猛鬼宿舍
        </h1>
        <p className="text-blue-200/60 text-lg tracking-[0.8em] uppercase font-light">生存挑战 • SURVIVAL</p>
      </div>
      
      <div className="w-full max-w-6xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 z-10 px-4">
        {[1, 2, 3, 4, 5, 6].map((room) => (
          <div
            key={room}
            className="group relative bg-[#252538]/40 backdrop-blur-xl border border-white/5 rounded-3xl p-6 hover:border-red-500/50 hover:bg-[#252538]/60 transition-all duration-500 cursor-pointer hover:-translate-y-2 hover:shadow-[0_20px_50px_rgba(239,68,68,0.15)] overflow-hidden"
            onClick={() => handleStartGame(`room-${room}`)}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-red-500/0 via-transparent to-transparent opacity-0 group-hover:opacity-10 transition-opacity duration-500"></div>
            
            <div className="flex justify-between items-center mb-6 relative z-10">
              <span className="text-2xl font-black text-gray-200 font-mono flex items-center gap-2">
                ROOM <span className="text-red-500 text-3xl">#{room}</span>
              </span>
              <span className="px-3 py-1 bg-green-500/10 text-green-400 text-xs font-bold uppercase tracking-wider rounded-full border border-green-500/20 group-hover:bg-green-500/20 transition-colors">
                空闲
              </span>
            </div>
            
            <div className="relative h-48 bg-black/20 rounded-2xl mb-6 group-hover:bg-black/30 transition-all duration-500 border border-white/5 flex items-center justify-center overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-t from-red-900/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
              <Play className="w-20 h-20 text-gray-700 group-hover:text-red-500 transition-all duration-500 transform group-hover:scale-110 drop-shadow-[0_0_20px_rgba(239,68,68,0.4)]" />
            </div>

            <button className="w-full py-4 bg-gradient-to-r from-red-900/80 to-red-800/80 hover:from-red-600 hover:to-red-500 text-white font-bold rounded-xl transition-all shadow-lg shadow-black/20 border border-red-500/20 group-hover:shadow-red-900/40 relative z-10">
              进入游戏
            </button>
          </div>
        ))}
      </div>

      <div className="absolute top-6 right-6 z-20">
        <button className="p-3 text-gray-400 hover:text-white transition-colors bg-[#252538]/50 rounded-full hover:bg-[#3d3d5c] backdrop-blur-sm">
          <Settings className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};

export default Lobby;
