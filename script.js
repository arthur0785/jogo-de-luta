const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const hp1El = document.getElementById("hp1");
const hp2El = document.getElementById("hp2");
const timerEl = document.getElementById("timer");
const roundEl = document.getElementById("round");
const wins1El = document.getElementById("wins1");
const wins2El = document.getElementById("wins2");
const overlay = document.getElementById("overlay");

const bg = new Image();
bg.src = "assets/arena.jpg";

const GROUND = 475;
const keys = {};
let mode = "cpu";
let playing = false;
let round = 1;
let wins1 = 0, wins2 = 0;
let time = 99;
let lastSecond = 0;
let freeze = 0;
let projectiles = [];

function fighter(x, facing, colors) {
  return {
    x, y: GROUND, vx: 0, vy: 0, w: 70, h: 150,
    hp: 100, facing, colors,
    onGround: true, attack: "", attackTime: 0, cooldown: 0
  };
}

let p1, p2;
function resetFighters() {
  p1 = fighter(180, 1, {skin:"#f1c27d", clothes:"#f5f0dc", pants:"#e8e0c8", accent:"#e53935"});
  p2 = fighter(700, -1, {skin:"#e0ac69", clothes:"#212121", pants:"#111111", accent:"#ff9800"});
  projectiles = [];
  time = 99;
  updateHUD();
}

function updateHUD() {
  hp1El.style.width = Math.max(0, p1.hp) + "%";
  hp2El.style.width = Math.max(0, p2.hp) + "%";
  timerEl.textContent = Math.max(0, Math.ceil(time));
  roundEl.textContent = "ROUND " + round;
  wins1El.textContent = "●".repeat(wins1);
  wins2El.textContent = "●".repeat(wins2);
}

function attack(p, enemy, type) {
  if (!playing || freeze > 0 || p.cooldown > 0) return;

  p.attack = type;
  p.attackTime = 14;

  if (type === "special") {
    p.cooldown = 35;
    projectiles.push({
      x: p.x + p.facing * 55,
      y: p.y - 95,
      vx: p.facing * 8,
      owner: p,
      enemy
    });
    return;
  }

  const range = type === "punch" ? 105 : 120;
  const damage = type === "punch" ? 5 : 8;
  const inFront = (enemy.x - p.x) * p.facing > 0;

  if (inFront && Math.abs(enemy.x - p.x) < range && Math.abs(enemy.y - p.y) < 120) {
    enemy.hp -= damage;
    enemy.x += p.facing * 8;
    p.cooldown = type === "punch" ? 16 : 24;
  } else {
    p.cooldown = type === "punch" ? 12 : 18;
  }
  updateHUD();
}

function jump(p) {
  if (p.onGround) {
    p.vy = -17;
    p.onGround = false;
  }
}

function movePlayer(p, left, right, jumpKey, punch, kick, special) {
  if (keys[left]) p.x -= 4.5;
  if (keys[right]) p.x += 4.5;
  if (keys[jumpKey]) jump(p);
  if (keys[punch]) attack(p, p === p1 ? p2 : p1, "punch");
  if (keys[kick]) attack(p, p === p1 ? p2 : p1, "kick");
  if (keys[special]) attack(p, p === p1 ? p2 : p1, "special");
}

function cpuControl() {
  const dist = p1.x - p2.x;
  if (Math.abs(dist) > 95) {
    p2.x += dist > 0 ? 3.2 : -3.2;
  } else {
    const r = Math.random();
    if (r < 0.35) attack(p2, p1, "punch");
    else if (r < 0.55) attack(p2, p1, "kick");
    else if (r < 0.65) attack(p2, p1, "special");
    else if (r < 0.72) jump(p2);
  }
}

function updateFighter(p, enemy) {
  p.vy += 0.75;
  p.y += p.vy;

  if (p.y >= GROUND) {
    p.y = GROUND;
    p.vy = 0;
    p.onGround = true;
  }

  p.x = Math.max(50, Math.min(910, p.x));
  if (p.attackTime > 0) p.attackTime--;
  if (p.cooldown > 0) p.cooldown--;

  if (enemy.x > p.x) p.facing = 1;
  else p.facing = -1;
}

function endRound() {
  freeze = 90;
  if (p1.hp <= 0) wins2++;
  if (p2.hp <= 0) wins1++;

  setTimeout(() => {
    if (wins1 >= 2 || wins2 >= 2) {
      overlay.style.display = "flex";
      overlay.querySelector("h1").textContent =
        wins1 >= 2 ? "JOGADOR 1 VENCEU!" : "JOGADOR 2 VENCEU!";
      playing = false;
      wins1 = 0; wins2 = 0; round = 1;
    } else {
      round++;
    }
    resetFighters();
    freeze = 0;
  }, 1400);
}

function update() {
  if (!playing) return;

  if (freeze === 0) {
    movePlayer(p1, "KeyA", "KeyD", "KeyW", "KeyF", "KeyG", "KeyH");

    if (mode === "cpu") cpuControl();
    else movePlayer(p2, "ArrowLeft", "ArrowRight", "ArrowUp", "KeyJ", "KeyK", "KeyL");

    updateFighter(p1, p2);
    updateFighter(p2, p1);

    // projéteis
    projectiles = projectiles.filter(pr => {
      pr.x += pr.vx;
      const e = pr.enemy;
      if (Math.abs(pr.x - e.x) < 45 && Math.abs(pr.y - (e.y - 90)) < 90) {
        e.hp -= 10;
        e.x += pr.vx > 0 ? 12 : -12;
        updateHUD();
        return false;
      }
      return pr.x > -30 && pr.x < 990;
    });

    // impedir lutadores de ficarem um dentro do outro
    if (Math.abs(p1.x - p2.x) < 65) {
      const push = p1.x < p2.x ? -2 : 2;
      p1.x += push; p2.x -= push;
    }

    const now = performance.now();
    if (now - lastSecond > 1000) {
      time--;
      lastSecond = now;
      updateHUD();
    }

    if (p1.hp <= 0 || p2.hp <= 0 || time <= 0) {
      if (time <= 0 && p1.hp === p2.hp) {
        resetFighters();
      } else {
        if (time <= 0) {
          if (p1.hp > p2.hp) p2.hp = 0;
          else p1.hp = 0;
        }
        endRound();
      }
    }
  }
}

function drawFighter(p) {
  const x = p.x, y = p.y;
  const f = p.facing;
  const c = p.colors;
  const attacking = p.attackTime > 0;
  const ext = attacking ? (p.attack === "kick" ? 58 : 42) : 25;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f, 1);

  // sombra
  ctx.fillStyle = "rgba(0,0,0,.45)";
  ctx.beginPath();
  ctx.ellipse(0, 8, 55, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // pernas
  ctx.strokeStyle = c.pants;
  ctx.lineWidth = 16;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-8, -62); ctx.lineTo(-30, -8);
  ctx.moveTo(10, -62); ctx.lineTo(34, -8);
  ctx.stroke();

  // tronco
  ctx.fillStyle = c.clothes;
  ctx.fillRect(-24, -122, 48, 68);

  // braços
  ctx.strokeStyle = c.skin;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(12, -108);
  if (attacking && p.attack === "punch") ctx.lineTo(ext + 18, -102);
  else ctx.lineTo(38, -88);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-10, -106);
  ctx.lineTo(-28, -82);
  ctx.stroke();

  // luva / mão
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.arc(attacking && p.attack === "punch" ? ext + 22 : 40, -90, 11, 0, Math.PI * 2);
  ctx.fill();

  // cabeça
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(4, -140, 20, 0, Math.PI * 2);
  ctx.fill();

  // faixa
  ctx.fillStyle = c.accent;
  ctx.fillRect(-16, -152, 42, 8);
  ctx.fillRect(-30, -148, 18, 5);

  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, 960, 540);

  if (bg.complete && bg.naturalWidth) {
    ctx.drawImage(bg, 0, 0, 960, 540);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, 540);
    g.addColorStop(0, "#101736");
    g.addColorStop(1, "#2b0a1a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 960, 540);
  }

  ctx.fillStyle = "rgba(0,0,0,.25)";
  ctx.fillRect(0, 0, 960, 540);

  // chão
  ctx.fillStyle = "rgba(255,255,255,.12)";
  ctx.fillRect(0, 492, 960, 4);

  if (p1 && p2) {
    drawFighter(p1);
    drawFighter(p2);
  }

  // projéteis
  projectiles.forEach(pr => {
    ctx.fillStyle = pr.owner === p1 ? "#29b6f6" : "#ff7043";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  });

  if (freeze > 0) {
    ctx.fillStyle = "rgba(0,0,0,.55)";
    ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = "white";
    ctx.font = "900 52px Arial";
    ctx.textAlign = "center";
    ctx.fillText(p1.hp <= 0 ? "JOGADOR 2 VENCEU O ROUND!" : "JOGADOR 1 VENCEU O ROUND!", 480, 270);
  }
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

function start(selectedMode) {
  mode = selectedMode;
  wins1 = 0; wins2 = 0; round = 1;
  overlay.style.display = "none";
  playing = true;
  freeze = 0;
  resetFighters();
  loop();
}

document.getElementById("cpuBtn").onclick = () => start("cpu");
document.getElementById("pvpBtn").onclick = () => start("pvp");

addEventListener("keydown", e => {
  keys[e.code] = true;
  if (e.code.startsWith("Arrow")) e.preventDefault();
});
addEventListener("keyup", e => keys[e.code] = false);

document.querySelectorAll("[data-key]").forEach(btn => {
  const code = btn.dataset.key;
  btn.addEventListener("touchstart", e => { e.preventDefault(); keys[code] = true; });
  btn.addEventListener("touchend", () => keys[code] = false);
  btn.addEventListener("mousedown", () => keys[code] = true);
  btn.addEventListener("mouseup", () => keys[code] = false);
});

resetFighters();
draw();