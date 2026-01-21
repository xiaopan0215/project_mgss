export interface Position {
  x: number;
  y: number;
}

export type ItemType = 'SPEED_UP' | 'GOLD_BOOST' | 'DOOR_REPAIR' | 'FREEZE_GHOST' | 'INVINCIBLE' | 'BARRIER' | 'SLOW_TRAP';

export interface Item {
  id: string;
  type: ItemType;
  position: Position;
  duration: number; // Duration of effect in seconds (0 for instant)
  expiresAt: number; // Timestamp when item disappears from map
  price?: number; // Shop price
}

export type GhostState = 'ROAMING' | 'ATTACKING' | 'CHASING' | 'STUNNED' | 'FLEEING';

export interface Player {
  id: string;
  position: Position;
  gold: number;
  doorHealth: number;
  doorMaxHealth: number; // Added for percentage calc
  doorLevel: number;
  bedLevel: number;
  isSleeping: boolean;
  speed: number;
  activeEffects: { type: ItemType; expiresAt: number }[];
  isDoorBroken: boolean; // New state
}

export interface Ghost {
  health: number;
  maxHealth: number;
  position: Position;
  attackPower: number;
  speed: number;
  targetDoor: string | null;
  state: GhostState; // New AI state
  isFrozen: boolean;
  frozenUntil: number;
}

export interface Turret {
  id: string;
  position: Position;
  level: number;
  damage: number;
  range: number;
  lastShot: number;
}

export type GameStatus = 'waiting' | 'playing' | 'won' | 'lost';

export interface GameState {
  roomId: string;
  player: Player;
  ghost: Ghost;
  turrets: Turret[];
  items: Item[];
  gameStatus: GameStatus;
  gameTime: number;
}

export type GameAction =
  | { type: 'START_GAME'; payload: { roomId: string } }
  | { type: 'UPGRADE_DOOR' }
  | { type: 'UPGRADE_BED' }
  | { type: 'BUILD_TURRET'; payload: Position }
  | { type: 'START_SLEEPING' }
  | { type: 'STOP_SLEEPING' }
  | { type: 'MOVE_PLAYER'; payload: Position }
  | { type: 'GHOST_ATTACK'; payload: number }
  | { type: 'TURRET_SHOOT'; payload: { turretId: string; damage: number } }
  | { type: 'GAME_OVER'; payload: 'won' | 'lost' }
  | { type: 'TICK'; payload: number }
  | { type: 'SYNC_STATE'; payload: Partial<GameState> }
  | { type: 'BUY_ITEM'; payload: { price: number; type: ItemType; duration: number; position?: Position } };
