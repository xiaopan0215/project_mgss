import React, { createContext, useContext, useReducer, ReactNode } from 'react';
import { GameState, GameAction } from '../types';

const getInitialState = (): GameState => ({
  roomId: '',
  player: {
    id: 'player-1',
    position: { x: 3, y: 3 }, // Center of 6x6 grid roughly
    gold: 50, // Initial gold boost
    doorHealth: 500, // Increased initial HP
    doorMaxHealth: 500, 
    doorLevel: 1,
    bedLevel: 1,
    isSleeping: false,
    speed: 3, // Base speed
    activeEffects: [],
    isDoorBroken: false,
  },
  ghost: {
    health: 100,
    maxHealth: 100,
    position: { x: 3, y: 7 }, // Start outside
    attackPower: 5, // Reduced attack power
    speed: 0.8, // Slightly slower
    targetDoor: null,
    state: 'ATTACKING',
    isFrozen: false,
    frozenUntil: 0,
  },
  turrets: [],
  items: [],
  gameStatus: 'waiting',
  gameTime: 0,
});

const gameReducer = (state: GameState, action: GameAction): GameState => {
  switch (action.type) {
    case 'START_GAME':
      return {
        ...getInitialState(),
        roomId: action.payload.roomId,
        gameStatus: 'playing',
      };
    case 'UPGRADE_DOOR':
      // Basic logic, will be expanded with cost checks in logic engine or here
      return {
        ...state,
        player: {
          ...state.player,
          doorLevel: state.player.doorLevel + 1,
          doorMaxHealth: state.player.doorMaxHealth + 300,
          doorHealth: state.player.doorHealth + 300, // Heal more on upgrade
        },
      };
    case 'UPGRADE_BED':
      return {
        ...state,
        player: {
          ...state.player,
          bedLevel: state.player.bedLevel + 1,
        },
      };
    case 'BUILD_TURRET':
      return {
        ...state,
        turrets: [
          ...state.turrets,
          {
            id: `turret-${Date.now()}`,
            position: action.payload,
            level: 1,
            damage: 10,
            range: 2,
            lastShot: 0,
          },
        ],
      };
    case 'START_SLEEPING':
      return {
        ...state,
        player: { ...state.player, isSleeping: true },
      };
    case 'STOP_SLEEPING':
      return {
        ...state,
        player: { ...state.player, isSleeping: false },
      };
    case 'MOVE_PLAYER':
        // Optional: Sync position if needed, though engine handles it mostly
        return {
            ...state,
            player: { ...state.player, position: action.payload }
        };
    case 'GHOST_ATTACK':
      return {
        ...state,
        player: {
          ...state.player,
          doorHealth: Math.max(0, state.player.doorHealth - action.payload),
        },
      };
    case 'BUY_ITEM':
        // Payload: { price: number, type: ItemType, duration: number, position?: Position }
        const item = action.payload as { price: number; type: any; duration: number; position?: Position };
        if (state.player.gold >= item.price) {
             const newState = {
                 ...state,
                 player: {
                     ...state.player,
                     gold: state.player.gold - item.price,
                 }
             };

             if (item.position) {
                 // Place item on map
                 newState.items = [
                     ...state.items,
                     {
                         id: `item-${Date.now()}-${Math.random()}`,
                         type: item.type,
                         position: item.position,
                         duration: item.duration,
                         expiresAt: Date.now() + 15000 // 15s to expire if not picked up? Or active trap?
                         // If it's a trap/barrier, it should probably activate immediately or be a "pickup" that acts as a trap?
                         // Let's assume for now it spawns a pickup item.
                         // BUT user wants to "drag to grid", implying placing a Trap/Barrier directly.
                         // If type is TRAP/BARRIER, maybe we treat it as an active entity or just an item that triggers when ghost touches?
                         // For simplicity, let's just spawn the item there.
                     }
                 ];
             } else {
                 // Instant effect (old behavior) or just add to inventory/active effects directly?
                 // Previous logic was instant apply. Let's keep it for compatibility if no position provided.
                 newState.player.activeEffects = [...state.player.activeEffects, { type: item.type, expiresAt: Date.now() + item.duration * 1000 }];
             }
             return newState;
        }
        return state;
    case 'TURRET_SHOOT':
       // Logic handled in engine, state update might just be for visual or sync
       return state;
    case 'GAME_OVER':
      return {
        ...state,
        gameStatus: action.payload,
      };
    case 'TICK':
        return {
            ...state,
            gameTime: action.payload,
            // Add gold generation logic here or in a separate hook? 
            // Better to keep reducer pure and simple, but gold gen is state update.
            player: {
                ...state.player,
                gold: state.player.gold + (state.player.isSleeping ? (state.player.bedLevel * 1) : 1) // 1 Passive gold always
            }
        };
    case 'SYNC_STATE':
        return {
            ...state,
            ...action.payload,
            // Ensure nested merges if necessary, but for now top-level replace of objects is fine
            // provided the payload is structured correctly.
            // CAUTION: Deep merge might be safer if payload is partial deep.
            // For now assume payload contains full objects for player/ghost if they are present.
        };
    default:
      return state;
  }
};

const GameContext = createContext<{
  state: GameState;
  dispatch: React.Dispatch<GameAction>;
} | undefined>(undefined);

export const GameProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(gameReducer, undefined, getInitialState);

  return (
    <GameContext.Provider value={{ state, dispatch }}>
      {children}
    </GameContext.Provider>
  );
};

export const useGame = () => {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};
