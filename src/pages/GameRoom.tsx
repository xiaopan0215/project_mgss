import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useGame } from '../context/GameContext';
import { Coins, Clock, Heart, Shield, Hammer, Zap, Snowflake, ShoppingBag, AlertTriangle } from 'lucide-react';
import classNames from 'classnames';
import { Renderer } from '../engine/Renderer';
import { GameLogic } from '../engine/GameLogic';
import { GameState, ItemType } from '../types';

const GameRoom: React.FC = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { state, dispatch } = useGame();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [showShop, setShowShop] = useState(false);
  
  // Refs for engine components to persist across renders
  const rendererRef = useRef<Renderer | null>(null);
  const logicRef = useRef<GameLogic>(new GameLogic());
  const gameStateRef = useRef<GameState>(state);
  const requestRef = useRef<number>();
  const lastTimeRef = useRef<number>(0);

  // Input Handling
  useEffect(() => {
      const keys = new Set<string>();
      
      const handleKeyDown = (e: KeyboardEvent) => {
          keys.add(e.key);
          logicRef.current.setInput(keys);
          
          // Stop sleeping if moving
          if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(e.key)) {
             if (gameStateRef.current.player.isSleeping) {
                 dispatch({ type: 'STOP_SLEEPING' });
             }
          }
      };

      const handleKeyUp = (e: KeyboardEvent) => {
          keys.delete(e.key);
          logicRef.current.setInput(keys);
      };

      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);

      return () => {
          window.removeEventListener('keydown', handleKeyDown);
          window.removeEventListener('keyup', handleKeyUp);
      };
  }, [dispatch]);

  // Sync Context State -> Local Ref (for upgrades/actions triggered by UI)
  useEffect(() => {
    // Only update specific fields to avoid overwriting ghost position
    // Or merge intelligently.
    // For now, let's assume UI actions (upgrades) update the Context,
    // and we need to pull those new values into our Ref.
    
    gameStateRef.current = {
        ...gameStateRef.current,
        player: {
            ...gameStateRef.current.player,
            gold: state.player.gold, // Sync gold
            doorLevel: state.player.doorLevel,
            doorHealth: state.player.doorHealth,
            bedLevel: state.player.bedLevel,
            isSleeping: state.player.isSleeping,
        },
        turrets: state.turrets.length > gameStateRef.current.turrets.length ? state.turrets : gameStateRef.current.turrets, // Simple sync for new turrets
        gameStatus: state.gameStatus
    };
  }, [state]);

  // Game Loop
  const animate = (time: number) => {
    if (lastTimeRef.current === 0) lastTimeRef.current = time;
    const deltaTime = time - lastTimeRef.current;
    lastTimeRef.current = time;

    if (gameStateRef.current.gameStatus === 'playing') {
        // Update Logic
        const newState = logicRef.current.update(gameStateRef.current, deltaTime);
        gameStateRef.current = { ...gameStateRef.current, ...newState };

        // Render
        if (rendererRef.current) {
            rendererRef.current.render(gameStateRef.current);
        }

        // Periodic Sync to Context (e.g. for Game Over or major events)
        // Here we rely on the existing 1s interval for TICK to handle time/gold
        // But if Ghost attacks, we need to sync health immediately?
        if (gameStateRef.current.player.doorHealth !== state.player.doorHealth) {
             dispatch({ type: 'SYNC_STATE', payload: { player: gameStateRef.current.player } });
        }
        if (gameStateRef.current.gameStatus !== state.gameStatus) {
             dispatch({ type: 'SYNC_STATE', payload: { gameStatus: gameStateRef.current.gameStatus } });
        }
    }

    requestRef.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    if (canvasRef.current && !rendererRef.current) {
        rendererRef.current = new Renderer(canvasRef.current);
    }
    
    requestRef.current = requestAnimationFrame(animate);

    return () => {
        if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  // Sync UI -> Context (already handled by buttons dispatching directly)
  
  // Game Over Redirect
  useEffect(() => {
    if (state.gameStatus === 'won' || state.gameStatus === 'lost') {
      navigate('/game-over');
    }
  }, [state.gameStatus, navigate]);

  // Tick for Gold/Time (Keep this as the "Macro" loop)
  useEffect(() => {
      const interval = setInterval(() => {
          if (state.gameStatus === 'playing') {
              dispatch({ type: 'TICK', payload: state.gameTime + 1 });
          }
      }, 1000);
      return () => clearInterval(interval);
  }, [dispatch, state.gameTime, state.gameStatus]);


  // Helper to get active effect display
  const getActiveEffects = () => {
      // We need to read from ref because state might lag behind high frequency updates
      // But for UI display, 1s lag or context sync is fine?
      // Actually, activeEffects are in player state which we sync partially.
      // Let's use a force update or just rely on the sync that happens periodically?
      // Since we don't sync activeEffects back to context in the loop above, we should add it.
      return gameStateRef.current.player.activeEffects || [];
  };

  // We need to force re-render for UI updates if they depend on game loop state not in context
  const [_, setTick] = React.useState(0);
  useEffect(() => {
      const interval = setInterval(() => setTick(t => t + 1), 500); // UI update every 500ms
      return () => clearInterval(interval);
  }, []);

  const shopItems: { type: ItemType; name: string; price: number; duration: number; icon: React.ReactNode }[] = [
      { type: 'BARRIER', name: '临时屏障', price: 50, duration: 5, icon: <Shield className="w-6 h-6 text-purple-400" /> },
      { type: 'SLOW_TRAP', name: '减速陷阱', price: 30, duration: 8, icon: <Snowflake className="w-6 h-6 text-cyan-400" /> },
      { type: 'SPEED_UP', name: '急速靴', price: 20, duration: 10, icon: <Zap className="w-6 h-6 text-blue-400" /> },
      { type: 'DOOR_REPAIR', name: '紧急维修', price: 80, duration: 0, icon: <Hammer className="w-6 h-6 text-green-400" /> },
  ];

  // Drag and Drop Logic
  const handleDragStart = (e: React.DragEvent, item: typeof shopItems[0]) => {
      e.dataTransfer.setData('application/json', JSON.stringify(item));
      e.dataTransfer.effectAllowed = 'copy';
      // Hide Shop when dragging starts to see map? Maybe keep it open but transparent?
      // setShowShop(false); // Let's keep it open for now or user might be confused
  };

  const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      if (!canvasRef.current) return;

      const rect = canvasRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // Convert to grid coordinates
      // Assuming 60px cell size and 50 offset from Renderer.ts (hardcoded there, should be shared constant)
      // Let's hardcode for now to match Renderer
      const cellSize = 60;
      const gridOffset = { x: 50, y: 50 };

      const gridX = Math.floor((x - gridOffset.x) / cellSize);
      const gridY = Math.floor((y - gridOffset.y) / cellSize);

      // Check bounds (0-6)
      if (gridX >= 0 && gridX <= 6 && gridY >= 0 && gridY <= 6) {
          try {
              const itemData = JSON.parse(e.dataTransfer.getData('application/json'));
              
              // Dispatch buy action with position
              dispatch({ 
                  type: 'BUY_ITEM', 
                  payload: { 
                      price: itemData.price, 
                      type: itemData.type, 
                      duration: itemData.duration,
                      position: { x: gridX, y: gridY }
                  } 
              });
              
              // Close shop after drop?
              setShowShop(false);
          } catch (err) {
              console.error('Drop error', err);
          }
      }
  };

  return (
    <div className="flex flex-col h-screen w-full overflow-hidden relative bg-[#1a1a2e]">
      {/* Background Ambience Removed for stability */}
      
      {/* Top Info Bar - Floating & Glassmorphism */}
      <div className="absolute top-6 left-1/2 transform -translate-x-1/2 w-[95%] max-w-7xl h-20 bg-[#161625]/60 backdrop-blur-xl border border-white/5 rounded-2xl flex items-center justify-between px-8 z-20 shadow-2xl transition-all duration-300 hover:bg-[#161625]/80">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-4 px-4 py-2 rounded-xl bg-white/5 border border-white/5 hover:border-yellow-500/30 transition-colors group">
            <div className="p-2 bg-yellow-500/10 rounded-lg group-hover:bg-yellow-500/20 transition-colors">
                <Coins className="w-6 h-6 text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]" />
            </div>
            <div className="flex flex-col">
                <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">金币</span>
                <span className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-200 to-yellow-500">{state.player.gold}</span>
            </div>
          </div>
          
          <div className="flex items-center gap-4 px-4 py-2 rounded-xl bg-white/5 border border-white/5 hover:border-red-500/30 transition-colors group">
            <div className="p-2 bg-red-500/10 rounded-lg group-hover:bg-red-500/20 transition-colors">
                <Heart className="w-6 h-6 text-red-400 drop-shadow-[0_0_8px_rgba(248,113,113,0.5)]" />
            </div>
            <div className="flex flex-col">
                <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">房门血量</span>
                <span className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-red-200 to-red-500">{state.player.doorHealth}<span className="text-sm text-gray-500 font-normal">/{state.player.doorMaxHealth}</span></span>
            </div>
          </div>
        </div>
        
        {/* Center Clock */}
        <div className="absolute left-1/2 transform -translate-x-1/2 flex items-center gap-3 bg-black/40 px-8 py-2 rounded-full border border-white/10 shadow-inner">
          <Clock className="w-5 h-5 text-blue-400" />
          <span className="font-mono text-2xl text-blue-100 tracking-widest drop-shadow-[0_0_5px_rgba(59,130,246,0.5)]">
             {Math.floor(state.gameTime / 60).toString().padStart(2, '0')}:
             {(state.gameTime % 60).toString().padStart(2, '0')}
          </span>
        </div>

        <div className="flex items-center gap-4">
             {/* Active Effects HUD */}
            <div className="flex gap-2 mr-4">
                {getActiveEffects().map((effect, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-gradient-to-r from-blue-900/50 to-blue-800/50 border border-blue-500/30 px-3 py-1.5 rounded-lg shadow-lg">
                        {effect.type === 'SPEED_UP' && <Zap className="w-4 h-4 text-blue-400" />}
                        {effect.type === 'FREEZE_GHOST' && <Snowflake className="w-4 h-4 text-cyan-400" />}
                        {effect.type === 'INVINCIBLE' && <Shield className="w-4 h-4 text-purple-400" />}
                        {effect.type === 'BARRIER' && <Shield className="w-4 h-4 text-purple-400" />}
                        {effect.type === 'SLOW_TRAP' && <Snowflake className="w-4 h-4 text-cyan-400" />}
                        <span className="text-xs text-blue-100 font-mono font-bold">
                            {Math.ceil((effect.expiresAt - Date.now()) / 1000)}s
                        </span>
                    </div>
                ))}
            </div>

            <button 
                onClick={() => setShowShop(!showShop)}
                className="group flex items-center gap-2 bg-gradient-to-r from-yellow-600 to-yellow-500 hover:from-yellow-500 hover:to-yellow-400 text-white px-5 py-2.5 rounded-xl transition-all shadow-lg shadow-yellow-900/20 border border-yellow-400/20 active:scale-95"
            >
                <ShoppingBag className="w-5 h-5 group-hover:scale-110 transition-transform" />
                <span className="font-bold tracking-wide">商店</span>
            </button>
            <div className="text-gray-500 text-xs font-mono bg-black/20 px-3 py-1.5 rounded-lg border border-white/5">
              ROOM <span className="text-gray-300 font-bold">{roomId?.replace('room-', '')}</span>
            </div>
        </div>
      </div>

      {/* Main Game Area */}
      <div className="flex-1 relative flex items-center justify-center p-8 pt-24">
        {/* Game Canvas */}
        <div className="relative p-2 bg-[#1a1a2e] rounded-3xl shadow-[0_0_80px_rgba(0,0,0,0.6)] border-4 border-[#3d3d5c] outline outline-4 outline-black/20">
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-blue-500/5 to-purple-500/5 pointer-events-none z-10"></div>
            <canvas
            ref={canvasRef}
            width={800}
            height={600}
            className="bg-[#252535] rounded-xl cursor-crosshair max-w-full max-h-[70vh] object-contain block relative z-0"
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            />
            {state.player.isDoorBroken && (
                <div className="absolute top-6 left-1/2 transform -translate-x-1/2 bg-red-600 text-white px-6 py-2 rounded-full flex items-center gap-3 shadow-[0_0_20px_rgba(220,38,38,0.5)] border border-red-400 z-20">
                    <AlertTriangle className="w-5 h-5" />
                    <span className="font-bold tracking-wider">警告：房门已破！</span>
                </div>
            )}
        </div>
        
        {/* Shop Modal */}
        {showShop && (
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-[#161625]/90 backdrop-blur-2xl border border-white/10 p-8 rounded-3xl shadow-[0_0_100px_rgba(0,0,0,0.8)] z-50 w-[420px] animate-in fade-in zoom-in-95 duration-200">
                <div className="flex justify-between items-center mb-6 border-b border-white/5 pb-4">
                    <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-200 to-yellow-500 flex items-center gap-3">
                        <ShoppingBag className="w-6 h-6 text-yellow-400" /> 防御商店
                    </h2>
                    <button onClick={() => setShowShop(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-colors">✕</button>
                </div>
                <div className="grid grid-cols-1 gap-4">
                    {shopItems.map((item, idx) => (
                        <div
                            key={idx}
                            draggable={state.player.gold >= item.price}
                            onDragStart={(e) => handleDragStart(e, item)}
                            className="group relative flex items-center justify-between bg-black/20 p-4 rounded-xl hover:bg-white/5 border border-white/5 hover:border-yellow-500/30 transition-all overflow-hidden cursor-grab active:cursor-grabbing"
                        >
                            {/* Make button logic separate or just click to buy instantly vs drag to place? */}
                            {/* Let's keep click to buy instantly (random pos/inventory) AND drag to place. */}
                            {/* Actually, if we drag the whole container, click might be tricky. */}
                            {/* Let's make the whole item draggable, and click triggers buy. */}
                            
                            <div className="absolute inset-0 bg-gradient-to-r from-yellow-500/0 via-yellow-500/0 to-yellow-500/0 group-hover:from-yellow-500/5 group-hover:via-yellow-500/5 group-hover:to-transparent transition-all duration-500 pointer-events-none"></div>
                            
                            <button 
                                disabled={state.player.gold < item.price}
                                onClick={() => dispatch({ type: 'BUY_ITEM', payload: { price: item.price, type: item.type, duration: item.duration } })}
                                className="flex-1 flex items-center justify-between disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                <div className="flex items-center gap-4 relative z-10">
                                    <div className="p-3 bg-[#1a1a2e] rounded-xl border border-white/5 group-hover:scale-110 transition-transform shadow-lg">{item.icon}</div>
                                    <div className="text-left">
                                        <div className="font-bold text-gray-100 text-lg group-hover:text-yellow-200 transition-colors">{item.name}</div>
                                        <div className="text-xs text-gray-400 font-mono">{item.duration > 0 ? `持续 ${item.duration}秒` : '立即生效'}</div>
                                    </div>
                                </div>
                                <div className="text-yellow-400 font-black font-mono text-lg bg-black/40 px-3 py-1 rounded-lg border border-yellow-500/20 group-hover:bg-yellow-500 group-hover:text-black transition-all relative z-10">
                                    {item.price}G
                                </div>
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        )}

        {/* Overlay UI (Upgrade Menu) */}
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 flex gap-8 bg-[#161625]/80 backdrop-blur-xl px-8 py-6 rounded-3xl border border-white/10 shadow-2xl z-20">
           <button 
             className={classNames("group relative flex flex-col items-center justify-center w-28 h-32 bg-gradient-to-b from-[#2a2a3e] to-[#1a1a2e] border border-white/10 rounded-2xl transition-all duration-300 overflow-hidden", {
                 "opacity-50 grayscale cursor-not-allowed": state.player.gold < 50,
                 "hover:-translate-y-2 hover:border-blue-500/50 hover:shadow-[0_10px_30px_rgba(59,130,246,0.2)] cursor-pointer": state.player.gold >= 50
             })}
             onClick={() => dispatch({ type: 'UPGRADE_DOOR' })}
           >
             <div className="absolute inset-0 bg-gradient-to-t from-blue-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
             <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-sm border border-white/10 rounded-full px-2 py-0.5 z-10">
                <span className="text-[10px] text-yellow-400 font-bold tracking-tighter">50G</span>
             </div>
             <Shield className="w-10 h-10 text-blue-400 mb-3 group-hover:text-blue-300 group-hover:scale-110 transition-all z-10" />
             <span className="text-sm text-gray-300 font-bold z-10">升级门</span>
             <div className="mt-2 h-1.5 w-16 bg-black/50 rounded-full overflow-hidden z-10">
                <div className="h-full bg-blue-500 w-3/4 shadow-[0_0_10px_#3b82f6]"></div>
             </div>
           </button>

           <button 
             className={classNames("group relative flex flex-col items-center justify-center w-28 h-32 bg-gradient-to-b from-[#2a2a3e] to-[#1a1a2e] border border-white/10 rounded-2xl transition-all duration-300 overflow-hidden", {
                "opacity-50 grayscale cursor-not-allowed": state.player.gold < 100,
                "hover:-translate-y-2 hover:border-yellow-500/50 hover:shadow-[0_10px_30px_rgba(234,179,8,0.2)] cursor-pointer": state.player.gold >= 100
            })}
             onClick={() => dispatch({ type: 'UPGRADE_BED' })}
           >
             <div className="absolute inset-0 bg-gradient-to-t from-yellow-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
             <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-sm border border-white/10 rounded-full px-2 py-0.5 z-10">
                <span className="text-[10px] text-yellow-400 font-bold tracking-tighter">100G</span>
             </div>
             <Coins className="w-10 h-10 text-yellow-400 mb-3 group-hover:text-yellow-300 group-hover:scale-110 transition-all z-10" />
             <span className="text-sm text-gray-300 font-bold z-10">升级床</span>
             <div className="mt-2 h-1.5 w-16 bg-black/50 rounded-full overflow-hidden z-10">
                <div className="h-full bg-yellow-500 w-1/2 shadow-[0_0_10px_#eab308]"></div>
             </div>
           </button>

           <div className="w-px bg-gradient-to-b from-transparent via-white/10 to-transparent mx-2"></div>

           <button 
             className={classNames("group relative flex flex-col items-center justify-center w-28 h-32 bg-gradient-to-b from-[#2a2a3e] to-[#1a1a2e] border border-white/10 rounded-2xl transition-all duration-300 overflow-hidden hover:-translate-y-2 hover:border-green-500/50 hover:shadow-[0_10px_30px_rgba(34,197,94,0.2)] cursor-pointer", {
                 "ring-2 ring-green-500 ring-offset-4 ring-offset-[#161625] shadow-[0_0_20px_rgba(34,197,94,0.3)]": state.player.isSleeping
             })}
             onClick={() => dispatch({ type: 'START_SLEEPING' })}
           >
             <div className="absolute inset-0 bg-gradient-to-t from-green-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
             <Hammer className="w-10 h-10 text-green-400 mb-3 group-hover:text-green-300 group-hover:rotate-12 transition-all z-10" />
             <span className="text-sm text-gray-300 font-bold z-10">{state.player.isSleeping ? '睡觉中...' : '上床睡觉'}</span>
             <span className="text-[10px] text-green-400 font-mono mt-1 z-10 tracking-wider">产出金币</span>
           </button>
        </div>
      </div>
    </div>
  );
};

export default GameRoom;
