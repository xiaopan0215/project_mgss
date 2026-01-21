## 1. 架构设计

```mermaid
graph TD
  A[用户浏览器] --> B[React前端应用]
  B --> C[游戏状态管理]
  C --> D[游戏逻辑引擎]
  D --> E[渲染引擎]
  
  subgraph "前端层"
    B
    C
    D
    E
  end
```

## 2. 技术描述

- **前端框架**：React@18 + TypeScript
- **构建工具**：Vite
- **样式框架**：Tailwind CSS@3
- **状态管理**：React Context + useReducer
- **游戏引擎**：Canvas 2D API
- **初始化工具**：vite-init
- **后端**：无（纯前端游戏）

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| / | 游戏大厅页面，房间选择和游戏设置 |
| /game/:roomId | 游戏房间页面，主要游戏逻辑 |
| /game-over | 游戏结束页面，显示结果 |

## 4. 核心类型定义

### 4.1 游戏状态类型
```typescript
interface GameState {
  roomId: string;
  player: Player;
  ghost: Ghost;
  turrets: Turret[];
  gameStatus: 'waiting' | 'playing' | 'won' | 'lost';
  gameTime: number;
}

interface Player {
  id: string;
  position: Position;
  gold: number;
  doorHealth: number;
  doorLevel: number;
  bedLevel: number;
  isSleeping: boolean;
}

interface Ghost {
  health: number;
  maxHealth: number;
  position: Position;
  attackPower: number;
  speed: number;
  targetDoor: string;
}

interface Turret {
  id: string;
  position: Position;
  level: number;
  damage: number;
  range: number;
  lastShot: number;
}

interface Position {
  x: number;
  y: number;
}
```

### 4.2 游戏动作类型
```typescript
type GameAction = 
  | { type: 'START_GAME'; payload: { roomId: string } }
  | { type: 'UPGRADE_DOOR' }
  | { type: 'UPGRADE_BED' }
  | { type: 'BUILD_TURRET'; payload: Position }
  | { type: 'START_SLEEPING' }
  | { type: 'STOP_SLEEPING' }
  | { type: 'GHOST_ATTACK'; payload: number }
  | { type: 'TURRET_SHOOT'; payload: { turretId: string; damage: number } }
  | { type: 'GAME_OVER'; payload: 'won' | 'lost' };
```

## 5. 游戏架构设计

```mermaid
graph TD
  A[游戏主循环] --> B[状态更新]
  B --> C[玩家系统]
  B --> D[猛鬼AI系统]
  B --> E[炮台系统]
  B --> F[碰撞检测]
  
  C --> G[金币生成]
  D --> H[路径寻找]
  D --> I[攻击判定]
  E --> J[目标锁定]
  E --> K[射击逻辑]
  
  G --> L[渲染系统]
  H --> L
  I --> L
  J --> L
  K --> L
  F --> L
```

## 6. 游戏循环机制

### 6.1 主游戏循环
游戏使用`requestAnimationFrame`实现60FPS的游戏循环：
- **状态更新**：每帧更新游戏状态（玩家、猛鬼、炮台）
- **碰撞检测**：检测猛鬼与房门、炮台与猛鬼的碰撞
- **AI决策**：猛鬼选择目标房门和移动路径
- **渲染刷新**：重新绘制游戏画面

### 6.2 定时器系统
- **金币生成**：根据床铺等级，每1-5秒生成金币
- **猛鬼攻击**：每2秒对房门造成一次伤害
- **炮台射击**：根据炮台等级，每1-3秒射击一次

## 7. 渲染系统设计

### 7.1 Canvas分层
- **背景层**：绘制房间地板、墙壁
- **建筑层**：绘制房门、床铺、炮台
- **角色层**：绘制玩家、猛鬼
- **特效层**：绘制攻击特效、UI提示

### 7.2 资源管理
- **图片资源**：使用CSS绘制简单几何图形
- **动画系统**：基于时间的插值动画
- **粒子效果**：金币收集、攻击命中效果

## 8. 性能优化

### 8.1 渲染优化
- **脏矩形检测**：只重绘发生变化的区域
- **对象池**：重用炮台子弹、粒子效果对象
- **帧率控制**：在后台标签页时降低更新频率

### 8.2 内存管理
- **事件监听**：及时移除无用的事件监听器
- **定时器清理**：游戏结束时清除所有定时器
- **状态重置**：游戏重新开始时重置所有状态