import { GameState, GameAction, Position, Item, ItemType } from '../types';

export class GameLogic {
  private keysPressed: Set<string> = new Set();
  
  public setInput(keys: Set<string>) {
    this.keysPressed = keys;
  }

  public update(state: GameState, deltaTime: number): Partial<GameState> {
    const newState = { ...state };
    const now = Date.now();

    // 0. Update Player Movement (if not sleeping)
    if (!newState.player.isSleeping) {
        this.updatePlayerMovement(newState, deltaTime);
    }

    // 1. Update Game Time (handled externally usually, but effects rely on timestamps)
    // Clean up expired effects
    newState.player.activeEffects = newState.player.activeEffects.filter(e => e.expiresAt > now);
    
    // Check Ghost Freeze
    if (newState.ghost.isFrozen && now > newState.ghost.frozenUntil) {
        newState.ghost.isFrozen = false;
    }

    // 2. Ghost AI Logic
    if (!newState.ghost.isFrozen) {
        this.updateGhost(newState, deltaTime);
    }

    // 3. Turret Logic
    this.updateTurrets(newState, deltaTime);

    // 4. Item Logic (Spawn & Pickup)
    this.updateItems(newState, now);
    
    // 5. Check Game Over Conditions
    if (newState.player.doorHealth <= 0) {
        newState.gameStatus = 'lost';
    }
    if (newState.ghost.health <= 0) {
        newState.gameStatus = 'won';
    }

    return newState;
  }

  private updatePlayerMovement(state: GameState, deltaTime: number) {
      let dx = 0;
      let dy = 0;
      const speed = state.player.speed * (this.hasEffect(state, 'SPEED_UP') ? 2 : 1);
      const moveStep = (speed * deltaTime) / 1000;

      if (this.keysPressed.has('ArrowUp') || this.keysPressed.has('w')) dy -= moveStep;
      if (this.keysPressed.has('ArrowDown') || this.keysPressed.has('s')) dy += moveStep;
      if (this.keysPressed.has('ArrowLeft') || this.keysPressed.has('a')) dx -= moveStep;
      if (this.keysPressed.has('ArrowRight') || this.keysPressed.has('d')) dx += moveStep;

      if (dx !== 0 || dy !== 0) {
          // Normalize diagonal movement
          if (dx !== 0 && dy !== 0) {
              const factor = 1 / Math.sqrt(2);
              dx *= factor;
              dy *= factor;
          }

          const newX = state.player.position.x + dx;
          const newY = state.player.position.y + dy;

          // Boundary Check (0-6 grid)
          // Assuming grid is 6x6, coordinate 0 to 6
          // Player radius is roughly 0.2
          const min = 0.2;
          const max = 5.8;

          state.player.position.x = Math.max(min, Math.min(max, newX));
          state.player.position.y = Math.max(min, Math.min(max, newY));
      }
  }

  private updateItems(state: GameState, now: number) {
      // Passive Gold Generation (Survival Bonus)
      // Every 1 second (approx, called per frame so need accumulator or check time)
      // Using simple probability for per-frame or check against gameTime integer change if available
      // But update is called with deltaTime. Let's use a timer property on state or just probability.
      // Better: In Main Loop (GameRoom), we have a TICK event every 1s. Let's use that for gold.
      // BUT user asked for "Automatic gold by survival time".
      // We'll stick to the TICK reducer for that to keep it clean.
      
      // Spawn Items Randomly
      if (Math.random() < 0.008) { // Increased chance per frame (~0.5/sec at 60fps)
          if (state.items.length < 3) { // Max 3 items on map
              this.spawnItem(state, now);
          }
      }

      // Cleanup Expired Items
      state.items = state.items.filter(item => item.expiresAt > now);

      // Pickup Logic
      const playerPos = state.player.position;
      const pickupRadius = 0.5; // Grid units

      state.items = state.items.filter(item => {
          const dx = playerPos.x - item.position.x;
          const dy = playerPos.y - item.position.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < pickupRadius) {
              this.applyItemEffect(state, item, now);
              return false; // Remove from list
          }
          return true; // Keep item
      });
  }

  private spawnItem(state: GameState, now: number) {
      const types: ItemType[] = ['SPEED_UP', 'GOLD_BOOST', 'DOOR_REPAIR', 'FREEZE_GHOST', 'INVINCIBLE', 'BARRIER', 'SLOW_TRAP'];
      // Weighted spawn?
      const type = types[Math.floor(Math.random() * types.length)];
      
      const item: Item = {
          id: `item-${now}-${Math.random()}`,
          type,
          position: {
              x: Math.random() * 5 + 0.5,
              y: Math.random() * 5 + 0.5
          },
          duration: 10, // Default duration
          expiresAt: now + 15000 // 15 seconds to pick up
      };

      if (type === 'DOOR_REPAIR') item.duration = 0; 
      if (type === 'BARRIER') item.duration = 5; 
      if (type === 'SLOW_TRAP') item.duration = 5; 
      
      state.items.push(item);
  }

  private applyItemEffect(state: GameState, item: Item, now: number) {
      switch (item.type) {
          case 'DOOR_REPAIR':
              // Repair 50% or flat amount
              const heal = 500;
              state.player.doorHealth = Math.min(state.player.doorMaxHealth, state.player.doorHealth + heal);
              // If door was broken, maybe repair it?
              if (state.player.isDoorBroken) {
                  state.player.isDoorBroken = false;
                  state.player.doorHealth = 200; // Small health to start
                  // Reset ghost state if it was chasing inside?
                  // Complex interaction: if ghost is inside, does door push it out?
                  // For simplicity, repairing door only works if ghost is outside or we don't fix isBroken easily.
                  // Let's say we can repair door only if it's NOT broken, OR special item needed.
                  // User requirement: "Ghost enters room...".
              }
              break;
          case 'FREEZE_GHOST':
              state.ghost.isFrozen = true;
              state.ghost.frozenUntil = now + (item.duration * 1000);
              break;
          case 'SLOW_TRAP':
              // Slow ghost logic could be state based or active effect
              // Let's add 'SLOWED' to ghost state or effect list if we had one
              // For now, modify speed directly? No, speed is static config usually.
              // Let's use activeEffects on Player to hold 'TRAP_ACTIVE' which affects ghost
              state.player.activeEffects.push({
                  type: item.type,
                  expiresAt: now + (item.duration * 1000)
              });
              break;
          case 'BARRIER':
               state.player.activeEffects.push({
                  type: item.type,
                  expiresAt: now + (item.duration * 1000)
              });
              break;
          default:
              state.player.activeEffects.push({
                  type: item.type,
                  expiresAt: now + (item.duration * 1000)
              });
              break;
      }
  }
  
  private hasEffect(state: GameState, type: ItemType): boolean {
      return state.player.activeEffects.some(e => e.type === type);
  }

  private updateGhost(state: GameState, deltaTime: number) {
    const ghost = state.ghost;
    const player = state.player;
    const doorPos = { x: 3, y: 5 }; // Door fixed position (grid)
    const doorInteractionDist = 0.8;
    
    // AI State Machine
    if (player.isDoorBroken) {
        ghost.state = 'CHASING';
    } else {
        ghost.state = 'ATTACKING'; // Or Roaming then Attacking
    }
    
    // Handle Effects
    let currentSpeed = ghost.speed;
    if (this.hasEffect(state, 'SLOW_TRAP')) {
        currentSpeed *= 0.5;
    }

    if (ghost.state === 'CHASING') {
        // Target Player
        const dx = player.position.x - ghost.position.x;
        const dy = player.position.y - ghost.position.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 0.2) {
             const moveStep = (currentSpeed * deltaTime) / 1000;
             ghost.position.x += (dx / dist) * moveStep;
             ghost.position.y += (dy / dist) * moveStep;
        } else {
            // Caught Player!
            state.gameStatus = 'lost';
        }

    } else if (ghost.state === 'ATTACKING') {
        // Target Door
        const dx = doorPos.x - ghost.position.x;
        const dy = doorPos.y - ghost.position.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > doorInteractionDist) {
            // Move to door
             const moveStep = (currentSpeed * deltaTime) / 1000;
             ghost.position.x += (dx / dist) * moveStep;
             ghost.position.y += (dy / dist) * moveStep;
        } else {
            // Attack Door
            // Check cooldown for attack
            // For smooth simulation, we deduct health per frame or use random hits
            // User wanted "Continuous attack".
            if (!this.hasEffect(state, 'BARRIER')) {
                const damage = (ghost.attackPower * deltaTime) / 1000;
                player.doorHealth -= damage;
                
                if (player.doorHealth <= 0) {
                    player.doorHealth = 0;
                    player.isDoorBroken = true;
                    // Trigger Break Effect (handled by UI via state change)
                }
            }
        }
    }
  }

  private updateTurrets(state: GameState, deltaTime: number) {
      // Check range and cooldown
      state.turrets.forEach(turret => {
          const dx = state.ghost.position.x - turret.position.x;
          const dy = state.ghost.position.y - turret.position.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist <= turret.range) {
              // Fire if cooldown ready
              const now = Date.now();
              if (now - turret.lastShot > 1000) { // 1 sec cooldown
                  state.ghost.health -= turret.damage;
                  turret.lastShot = now;
              }
          }
      });
  }
}
