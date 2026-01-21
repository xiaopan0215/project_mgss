import { GameState, Position } from '../types';

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private cellSize: number = 60; // Size of each grid cell
  private gridOffset: Position = { x: 50, y: 50 }; // Offset to center grid

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.adjustCanvasSize();
  }

  public adjustCanvasSize() {
    // Keep canvas size fixed or responsive? For now fixed 800x600 logical size
    // but maybe scale based on window? Let's stick to simple fixed for MVP.
  }

  private renderFloor() {
    // Draw floor tiles
    this.ctx.save();
    this.ctx.fillStyle = '#1e1e2e'; // Darker floor
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Subtle grid pattern
    this.ctx.strokeStyle = '#2a2a3e';
    this.ctx.lineWidth = 1;
    this.ctx.setLineDash([4, 4]); // Dashed grid

    const rows = 6;
    const cols = 6;

    // Draw grid only within the room area
    const roomWidth = cols * this.cellSize;
    const roomHeight = rows * this.cellSize;
    
    // Draw Room Background
    this.ctx.fillStyle = '#252535';
    this.ctx.fillRect(this.gridOffset.x, this.gridOffset.y, roomWidth, roomHeight);

    // Draw Grid Lines
    for (let i = 0; i <= rows; i++) {
        this.ctx.beginPath();
        this.ctx.moveTo(this.gridOffset.x, this.gridOffset.y + i * this.cellSize);
        this.ctx.lineTo(this.gridOffset.x + roomWidth, this.gridOffset.y + i * this.cellSize);
        this.ctx.stroke();
    }

    for (let j = 0; j <= cols; j++) {
        this.ctx.beginPath();
        this.ctx.moveTo(this.gridOffset.x + j * this.cellSize, this.gridOffset.y);
        this.ctx.lineTo(this.gridOffset.x + j * this.cellSize, this.gridOffset.y + roomHeight);
        this.ctx.stroke();
    }
    
    // Draw Room Border
    this.ctx.strokeStyle = '#4a4a6a';
    this.ctx.lineWidth = 4;
    this.ctx.setLineDash([]);
    this.ctx.strokeRect(this.gridOffset.x - 2, this.gridOffset.y - 2, roomWidth + 4, roomHeight + 4);

    this.ctx.restore();
  }

  public render(state: GameState) {
    this.clear();
    this.renderFloor(); // Replaces drawGrid and draws floor
    this.drawRoom(state);
    this.drawItems(state);
    this.drawPlayer(state);
    this.drawTurrets(state);
    this.drawGhost(state);
    this.drawVignette();
  }

  private drawItems(state: GameState) {
    const time = Date.now();
    
    state.items.forEach(item => {
        const px = this.gridOffset.x + item.position.x * this.cellSize + this.cellSize / 2;
        const py = this.gridOffset.y + item.position.y * this.cellSize + this.cellSize / 2;
        
        // Static position (removed bobbing)
        const y = py;

        this.ctx.save();
        
        // Glow effect
        this.ctx.shadowBlur = 15;
        
        let color = '#fff';
        let symbol = '?';
        
        switch (item.type) {
            case 'SPEED_UP':
                color = '#3498db'; // Blue
                symbol = '⚡';
                break;
            case 'GOLD_BOOST':
                color = '#f1c40f'; // Gold
                symbol = '💰';
                break;
            case 'DOOR_REPAIR':
                color = '#2ecc71'; // Green
                symbol = '🔧';
                break;
            case 'FREEZE_GHOST':
                color = '#00f2ff'; // Cyan
                symbol = '❄️';
                break;
            case 'INVINCIBLE':
                color = '#9b59b6'; // Purple
                symbol = '🛡️';
                break;
        }

        this.ctx.shadowColor = color;
        this.ctx.fillStyle = color;
        
        // Draw item shape (Diamond)
        this.ctx.beginPath();
        this.ctx.moveTo(px, y - 12);
        this.ctx.lineTo(px + 12, y);
        this.ctx.lineTo(px, y + 12);
        this.ctx.lineTo(px - 12, y);
        this.ctx.closePath();
        this.ctx.fill();

        // Draw symbol
        this.ctx.shadowBlur = 0;
        this.ctx.fillStyle = '#000';
        this.ctx.font = '14px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(symbol, px, y);

        this.ctx.restore();
    });
  }

  private clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
  
  // Removed old drawGrid in favor of renderFloor

  private drawRoom(state: GameState) {
     // Door Position (Fixed at 3, 5 for now)
     const doorPos = { x: 3, y: 5 };
     const x = this.gridOffset.x + doorPos.x * this.cellSize;
     const y = this.gridOffset.y + doorPos.y * this.cellSize;

     // Draw Door Frame
     this.ctx.save();
     
     // Broken Door Effect
     if (state.player.isDoorBroken) {
         this.ctx.fillStyle = '#2c3e50';
         this.ctx.fillRect(x + 5, y + 48, this.cellSize - 10, 10); // Broken base
         
         // Debris
         this.ctx.fillStyle = '#7f8c8d';
         this.ctx.beginPath();
         this.ctx.moveTo(x + 5, y + 58);
         this.ctx.lineTo(x + 15, y + 50);
         this.ctx.lineTo(x + 25, y + 58);
         this.ctx.fill();
         
         this.ctx.fillStyle = '#000';
         this.ctx.font = '10px Arial';
         this.ctx.fillText('已损坏', x + this.cellSize/2, y + 35);
     } else {
         // Normal Door Draw
         
         // Health Bar Background
         this.ctx.fillStyle = '#1a1a1a';
         this.ctx.fillRect(x + 5, y + 40, this.cellSize - 10, 6);

         // Health Bar Fill
         const healthPercent = Math.max(0, state.player.doorHealth / state.player.doorMaxHealth);
         
         const barColor = healthPercent > 0.5 ? '#2ecc71' : healthPercent > 0.2 ? '#f1c40f' : '#e74c3c';
         this.ctx.fillStyle = barColor;
         this.ctx.fillRect(x + 5, y + 40, (this.cellSize - 10) * healthPercent, 6);

         // Door Body
         this.ctx.fillStyle = '#5d4037'; // Wood color base
         if (state.player.doorLevel > 1) this.ctx.fillStyle = '#7f8c8d'; // Iron
         if (state.player.doorLevel > 5) this.ctx.fillStyle = '#f1c40f'; // Gold

         this.ctx.shadowColor = '#000';
         this.ctx.shadowBlur = 5;
         this.ctx.fillRect(x + 5, y + 48, this.cellSize - 10, 10);
         
         // Door details
         this.ctx.fillStyle = 'rgba(0,0,0,0.3)';
         this.ctx.fillRect(x + 5, y + 52, this.cellSize - 10, 2); // Groove

         // Level Badge
         this.ctx.fillStyle = '#fff';
         this.ctx.font = 'bold 10px Arial';
         this.ctx.textAlign = 'center';
         this.ctx.fillText(`等级 ${state.player.doorLevel}`, x + this.cellSize/2, y + 35);
     }

     this.ctx.restore();
  }

  private drawPlayer(state: GameState) {
    const { x, y } = state.player.position;
    const px = this.gridOffset.x + x * this.cellSize + this.cellSize / 2;
    const py = this.gridOffset.y + y * this.cellSize + this.cellSize / 2;

    this.ctx.save();

    // Draw Bed
    this.ctx.fillStyle = '#3498db';
    this.ctx.shadowColor = 'rgba(52, 152, 219, 0.5)';
    this.ctx.shadowBlur = 10;
    this.roundRect(px - 20, py - 20, 40, 40, 5);
    this.ctx.fill();
    
    // Pillow
    this.ctx.fillStyle = '#ecf0f1';
    this.roundRect(px - 15, py - 18, 30, 10, 2);
    this.ctx.fill();

    // Blanket (if sleeping)
    if (state.player.isSleeping) {
        this.ctx.fillStyle = '#e74c3c';
        this.roundRect(px - 18, py - 5, 36, 23, 3);
        this.ctx.fill();
    }

    // Player Head
    this.ctx.fillStyle = '#f1c40f'; // Skin tone-ish or yellow
    this.ctx.beginPath();
    this.ctx.arc(px, py - 5, 8, 0, Math.PI * 2);
    this.ctx.fill();

    // Sleeping Zzz
    if (state.player.isSleeping) {
        const time = Date.now() / 500;
        const offset = Math.sin(time) * 5;
        this.ctx.fillStyle = '#fff';
        this.ctx.font = 'bold 14px Arial';
        this.ctx.fillText('Z', px + 15, py - 15 + offset);
        this.ctx.font = 'bold 10px Arial';
        this.ctx.fillText('z', px + 22, py - 22 + offset);
    } else {
        // Awake eyes
        this.ctx.fillStyle = '#000';
        this.ctx.beginPath();
        this.ctx.arc(px - 2, py - 7, 2, 0, Math.PI * 2);
        this.ctx.arc(px + 2, py - 7, 2, 0, Math.PI * 2);
        this.ctx.fill();
    }
    
    // Bed Level
    this.ctx.fillStyle = '#fff';
    this.ctx.font = '10px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.shadowBlur = 0;
    this.ctx.fillText(`床铺等级 ${state.player.bedLevel}`, px, py + 28);

    this.ctx.restore();
  }

  private drawTurrets(state: GameState) {
    state.turrets.forEach(turret => {
        const px = this.gridOffset.x + turret.position.x * this.cellSize + this.cellSize / 2;
        const py = this.gridOffset.y + turret.position.y * this.cellSize + this.cellSize / 2;

        this.ctx.save();
        
        // Base
        this.ctx.fillStyle = '#7f8c8d';
        this.ctx.beginPath();
        this.ctx.arc(px, py, 15, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Rotating Head (Simulated rotation based on time if we had target, static for now)
        this.ctx.fillStyle = '#2ecc71';
        this.ctx.translate(px, py);
        // Rotate slowly just for effect
        this.ctx.rotate(Date.now() / 1000); 
        this.ctx.fillRect(-8, -8, 16, 16);
        
        // Cannon barrel
        this.ctx.fillStyle = '#27ae60';
        this.ctx.fillRect(0, -4, 20, 8);

        this.ctx.restore();
        
        // Level
        this.ctx.fillStyle = '#fff';
        this.ctx.font = '10px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(`等级 ${turret.level}`, px, py + 25);
    });
  }

  private drawGhost(state: GameState) {
    const { x, y } = state.ghost.position;
    const px = this.gridOffset.x + x * this.cellSize + this.cellSize / 2;
    const py = this.gridOffset.y + y * this.cellSize + this.cellSize / 2;

    this.ctx.save();
    
    // Ghost Glow
    this.ctx.shadowColor = '#e74c3c';
    this.ctx.shadowBlur = 20;

    // Body
    this.ctx.fillStyle = '#c0392b';
    this.ctx.beginPath();
    this.ctx.arc(px, py - 5, 18, Math.PI, 0); // Top half circle
    this.ctx.lineTo(px + 18, py + 15);
    // Wavy bottom
    this.ctx.quadraticCurveTo(px + 9, py + 10, px, py + 15);
    this.ctx.quadraticCurveTo(px - 9, py + 20, px - 18, py + 15);
    this.ctx.closePath();
    this.ctx.fill();

    // Eyes
    this.ctx.shadowBlur = 0;
    this.ctx.fillStyle = '#f1c40f';
    this.ctx.beginPath();
    this.ctx.ellipse(px - 6, py - 5, 4, 6, 0, 0, Math.PI * 2);
    this.ctx.ellipse(px + 6, py - 5, 4, 6, 0, 0, Math.PI * 2);
    this.ctx.fill();
    
    // Pupils
    this.ctx.fillStyle = '#000';
    this.ctx.beginPath();
    this.ctx.arc(px - 6, py - 5, 2, 0, Math.PI * 2);
    this.ctx.arc(px + 6, py - 5, 2, 0, Math.PI * 2);
    this.ctx.fill();

    // Health Bar
    this.ctx.fillStyle = 'red';
    this.ctx.fillRect(px - 20, py - 30, 40, 4);
    this.ctx.fillStyle = '#2ecc71';
    const hpPercent = state.ghost.health / state.ghost.maxHealth;
    this.ctx.fillRect(px - 20, py - 30, 40 * hpPercent, 4);

    this.ctx.restore();
  }
  
  private drawVignette() {
      const gradient = this.ctx.createRadialGradient(
          this.canvas.width / 2, this.canvas.height / 2, 200,
          this.canvas.width / 2, this.canvas.height / 2, 500
      );
      gradient.addColorStop(0, 'rgba(0,0,0,0)');
      gradient.addColorStop(1, 'rgba(0,0,0,0.6)');
      
      this.ctx.fillStyle = gradient;
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  // Helper for rounded rects
  private roundRect(x: number, y: number, w: number, h: number, r: number) {
    if (w < 2 * r) r = w / 2;
    if (h < 2 * r) r = h / 2;
    this.ctx.beginPath();
    this.ctx.moveTo(x + r, y);
    this.ctx.arcTo(x + w, y, x + w, y + h, r);
    this.ctx.arcTo(x + w, y + h, x, y + h, r);
    this.ctx.arcTo(x, y + h, x, y, r);
    this.ctx.arcTo(x, y, x + w, y, r);
    this.ctx.closePath();
  }
}
