const boardElement = document.getElementById("board");
const toastElement = document.getElementById("toast");
const promotionModal = document.getElementById("promotionModal");
const promotionOptions = document.getElementById("promotionOptions");

const glyphs = {
  w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
  b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" }
};

let board;
let turn = "w";
let selected = null;
let legalMoves = [];
let history = [];
let flipped = false;
let enPassant = null;
let castling = { wK: true, wQ: true, bK: true, bQ: true };
let pendingPromotion = null;
let gameOver = false;

function initialBoard() {
  return [
    ["bR","bN","bB","bQ","bK","bB","bN","bR"],
    ["bP","bP","bP","bP","bP","bP","bP","bP"],
    [null,null,null,null,null,null,null,null],
    [null,null,null,null,null,null,null,null],
    [null,null,null,null,null,null,null,null],
    [null,null,null,null,null,null,null,null],
    ["wP","wP","wP","wP","wP","wP","wP","wP"],
    ["wR","wN","wB","wQ","wK","wB","wN","wR"]
  ];
}

function pieceAt(square) {
  return board[square.r]?.[square.c] || null;
}

function opponent(color) { return color === "w" ? "b" : "w"; }

function parsePiece(piece) {
  return piece ? { color: piece[0], type: piece[1].toLowerState?.() || piece[1].toLowerCase() } : null;
}

function snapshot() {
  return JSON.stringify({ board, turn, enPassant, castling, historyLength: history.length });
}

function restore(snapshotState) {
  const state = snapshotState;
  board = state.board.map(row => row.slice());
  turn = state.turn;
  enPassant = state.enPassant;
  castling = { ...state.castling };
  history = state.history;
  selected = null;
  legalMoves = [];
  gameOver = false;
  render();
}

function newGame() {
  board = initialBoard();
  turn = "w";
  selected = null;
  legalMoves = [];
  history = [];
  enPassant = null;
  castling = { wK: true, wQ: true, bK: true, bQ: true };
  gameOver = false;
  document.getElementById("whiteStatus").textContent = "White";
  document.getElementById("blackStatus").textContent = "Black";
  render();
  showToast("New game started");
}

function render() {
  boardElement.innerHTML = "";
  const checkedKing = findKing(turn);

  for (let displayR = 0; displayR < 8; displayR++) {
    for (let displayC = 0; displayC < 8; displayC++) {
      const r = flipped ? 7 - displayR : displayR;
      const c = flipped ? 7 - displayC : displayC;
      const piece = board[r][c];
      const square = document.createElement("button");
      square.className = `square ${(r + c) % 2 === 0 ? "light" : "dark"}`;
      square.dataset.row = r;
      square.dataset.col = c;
      square.setAttribute("role", "gridcell");

      if (selected && selected.r === r && selected.c === c) square.classList.add("selected");
      if (history.length) {
        const last = history[history.length - 1];
        if ((last.from.r === r && last.from.c === c) || (last.to.r === r && last.to.c === c)) {
          square.classList.add("last-move");
        }
      }
      if (piece && isCheck(turn) && checkedKing && checkedKing.r === r && checkedKing.c === c) {
        square.classList.add("check");
      }

      const move = legalMoves.find(m => m.r === r && m.c === c);
      if (move) {
        square.classList.add("legal");
        if (piece || move.enPassant) square.classList.add("capture");
      }

      if (piece) {
        const span = document.createElement("span");
        span.className = `piece ${piece[0] === "w" ? "white" : "black"}`;
        span.textContent = glyphs[piece[0]][piece[1].toLowerCase()];
        square.appendChild(span);
      }

      if ((!flipped && c === 0) || (flipped && c === 7)) {
        const rank = document.createElement("span");
        rank.className = "square-label";
        rank.textContent = 8 - r;
        square.appendChild(rank);
      }
      if ((!flipped && r === 7) || (flipped && r === 0)) {
        const file = document.createElement("span");
        file.className = "square-label";
        file.style.left = "auto";
        file.style.right = "3px";
        file.textContent = String.fromCharCode(97 + c);
        square.appendChild(file);
      }

      square.addEventListener("click", onSquareClick);
      boardElement.appendChild(square);
    }
  }

  const whiteClock = document.getElementById("whiteClock");
  const blackClock = document.getElementById("blackClock");
  whiteClock.classList.toggle("active", turn === "w");
  blackClock.classList.toggle("active", turn === "b");
}

function onSquareClick(event) {
  if (gameOver) return;
  const square = event.currentTarget;
  const r = Number(square.dataset.row);
  const c = Number(square.dataset.col);
  const piece = pieceAt({ r, c });

  if (selected) {
    const move = legalMoves.find(m => m.r === r && m.c === c);
    if (move) {
      makeMove(selected, move);
      return;
    }
  }

  if (piece && piece[0] === turn) {
    selected = { r, c };
    legalMoves = getLegalMoves(r, c);
  } else {
    selected = null;
    legalMoves = [];
  }
  render();
}

function makeMove(from, move) {
  const moving = pieceAt(from);
  const captured = pieceAt(move);
  history.push({
    board: board.map(row => row.slice()),
    from: { ...from },
    to: { r: move.r, c: move.c },
    turn,
    enPassant,
    castling: { ...castling }
  });

  board[move.r][move.c] = moving;
  board[from.r][from.c] = null;

  if (move.enPassant) board[from.r][move.c] = null;

  if (move.castle) {
    const row = from.r;
    if (move.c === 6) {
      board[row][5] = board[row][7];
      board[row][7] = null;
    } else {
      board[row][3] = board[row][0];
      board[row][0] = null;
    }
  }

  if (moving === "wK") { castling.wK = false; castling.wQ = false; }
  if (moving === "bK") { castling.bK = false; castling.bQ = false; }
  if (moving === "wR" && from.r === 7 && from.c === 0) castling.wQ = false;
  if (moving === "wR" && from.r === 7 && from.c === 7) castling.wK = false;
  if (moving === "bR" && from.r === 0 && from.c === 0) castling.bQ = false;
  if (moving === "bR" && from.r === 0 && from.c === 7) castling.bK = false;
  if (captured === "wR" && move.r === 7 && move.c === 0) castling.wQ = false;
  if (captured === "wR" && move.r === 7 && move.c === 7) castling.wK = false;
  if (captured === "bR" && move.r === 0 && move.c === 0) castling.bQ = false;
  if (captured === "bR" && move.r === 0 && move.c === 7) castling.bK = false;

  enPassant = null;
  if (moving[1].toLowerCase() === "p" && Math.abs(move.r - from.r) === 2) {
    enPassant = { r: (from.r + move.r) / 2, c: from.c };
  }

  if (moving[1].toLowerCase() === "p" && (move.r === 0 || move.r === 7)) {
    pendingPromotion = { r: move.r, c: move.c, color: moving[0] };
    showPromotion(moving[0]);
  } else {
    finishMove();
  }
}

function finishMove() {
  selected = null;
  legalMoves = [];
  turn = opponent(turn);
  render();
  evaluateGameState();
}

function showPromotion(color) {
  promotionOptions.innerHTML = "";
  ["q", "r", "b", "n"].forEach(type => {
    const button = document.createElement("button");
    button.textContent = glyphs[color][type];
    button.addEventListener("click", () => {
      board[pendingPromotion.r][pendingPromotion.c] = color + type.toUpperCase();
      pendingPromotion = null;
      promotionModal.hidden = true;
      finishMove();
    });
    promotionOptions.appendChild(button);
  });
  promotionModal.hidden = false;
}

function evaluateGameState() {
  const movesExist = hasAnyLegalMove(turn);
  if (!movesExist) {
    gameOver = true;
    if (isCheck(turn)) {
      const winner = opponent(turn) === "w" ? "White" : "Black";
      document.getElementById(turn === "w" ? "whiteStatus" : "blackStatus").textContent = "Checkmate";
      showToast(`Checkmate — ${winner} wins`);
    } else {
      document.getElementById(turn === "w" ? "whiteStatus" : "blackStatus").textContent = "Stalemate";
      showToast("Stalemate");
    }
  } else if (isCheck(turn)) {
    showToast(`${turn === "w" ? "White" : "Black"} is in check`);
  }
}

function getPseudoMoves(r, c) {
  const piece = board[r][c];
  if (!piece) return [];
  const color = piece[0];
  const type = piece[1].toLowerCase();
  const moves = [];
  const add = (nr, nc, extra = {}) => {
    if (nr < 0 || nr > 7 || nc < 0 || nc > 7) return false;
    const target = board[nr][nc];
    if (!target) { moves.push({ r: nr, c: nc, ...extra }); return true; }
    if (target[0] !== color) moves.push({ r: nr, c: nc, ...extra });
    return false;
  };
  const ray = directions => {
    directions.forEach(([dr, dc]) => {
      let nr = r + dr, nc = c + dc;
      while (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
        const target = board[nr][nc];
        if (!target) moves.push({ r: nr, c: nc });
        else {
          if (target[0] !== color) moves.push({ r: nr, c: nc });
          break;
        }
        nr += dr; nc += dc;
      }
    });
  };

  if (type === "p") {
    const dir = color === "w" ? -1 : 1;
    const start = color === "w" ? 6 : 1;
    if (r + dir >= 0 && r + dir <= 7 && !board[r + dir][c]) {
      moves.push({ r: r + dir, c });
      if (r === start && !board[r + 2 * dir][c]) moves.push({ r: r + 2 * dir, c });
    }
    [-1, 1].forEach(dc => {
      const nr = r + dir, nc = c + dc;
      if (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
        const target = board[nr][nc];
        if (target && target[0] !== color) moves.push({ r: nr, c: nc });
        if (enPassant && enPassant.r === nr && enPassant.c === nc) {
          moves.push({ r: nr, c: nc, enPassant: true });
        }
      }
    });
  } else if (type === "n") {
    [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]
      .forEach(([dr, dc]) => add(r + dr, c + dc));
  } else if (type === "b") {
    ray([[-1,-1],[-1,1],[1,-1],[1,1]]);
  } else if (type === "r") {
    ray([[-1,0],[1,0],[0,-1],[0,1]]);
  } else if (type === "q") {
    ray([[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]]);
  } else if (type === "k") {
    [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]
      .forEach(([dr, dc]) => add(r + dr, c + dc));

    if (!isCheck(color)) {
      if (color === "w" && r === 7 && c === 4) {
        if (castling.wK && board[7][7] === "wR" && !board[7][5] && !board[7][6] &&
            !isSquareAttacked({ r: 7, c: 5 }, "b") && !isSquareAttacked({ r: 7, c: 6 }, "b")) {
          moves.push({ r: 7, c: 6, castle: true });
        }
        if (castling.wQ && board[7][0] === "wR" && !board[7][1] && !board[7][2] && !board[7][3] &&
            !isSquareAttacked({ r: 7, c: 3 }, "b") && !isSquareAttacked({ r: 7, c: 2 }, "b")) {
          moves.push({ r: 7, c: 2, castle: true });
        }
      }
      if (color === "b" && r === 0 && c === 4) {
        if (castling.bK && board[0][7] === "bR" && !board[0][5] && !board[0][6] &&
            !isSquareAttacked({ r: 0, c: 5 }, "w") && !isSquareAttacked({ r: 0, c: 6 }, "w")) {
          moves.push({ r: 0, c: 6, castle: true });
        }
        if (castling.bQ && board[0][0] === "bR" && !board[0][1] && !board[0][2] && !board[0][3] &&
            !isSquareAttacked({ r: 0, c: 3 }, "w") && !isSquareAttacked({ r: 0, c: 2 }, "w")) {
          moves.push({ r: 0, c: 2, castle: true });
        }
      }
    }
  }
  return moves;
}

function getLegalMoves(r, c) {
  const piece = board[r][c];
  if (!piece) return [];
  return getPseudoMoves(r, c).filter(move => {
    const original = board.map(row => row.slice());
    const captured = board[move.r][move.c];
    board[move.r][move.c] = piece;
    board[r][c] = null;
    if (move.enPassant) board[r][move.c] = null;
    if (move.castle) {
      if (move.c === 6) { board[r][5] = board[r][7]; board[r][7] = null; }
      else { board[r][3] = board[r][0]; board[r][0] = null; }
    }
    const safe = !isCheck(piece[0]);
    board = original;
    return safe;
  });
}

function findKing(color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === color + "K") return { r, c };
    }
  }
  return null;
}

function isCheck(color) {
  const king = findKing(color);
  return king ? isSquareAttacked(king, opponent(color)) : false;
}

function isSquareAttacked(square, byColor) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece || piece[0] !== byColor) continue;
      const type = piece[1].toLowerCase();
      if (type === "p") {
        const dir = byColor === "w" ? -1 : 1;
        if (r + dir === square.r && Math.abs(c - square.c) === 1) return true;
      } else if (type === "n") {
        if (Math.abs(r - square.r) * Math.abs(c - square.c) === 2) return true;
      } else if (type === "k") {
        if (Math.max(Math.abs(r - square.r), Math.abs(c - square.c)) === 1) return true;
      } else {
        const dr = square.r - r;
        const dc = square.c - c;
        const straight = dr === 0 || dc === 0;
        const diagonal = Math.abs(dr) === Math.abs(dc);
        if ((type === "b" && diagonal) || (type === "r" && straight) || (type === "q" && (diagonal || straight))) {
          const stepR = Math.sign(dr);
          let stepC = Math.sign(dc);
          let rr = r + stepR;
          let cc = c + stepC;
          let clear = true;
          while (rr !== square.r || cc !== square.c) {
            if (board[rr]?.[cc]) { clear = false; break; }
            rr += stepR;
            cc += stepC;
          }
          if (clear) return true;
        }
      }
    }
  }
  return false;
}

function hasAnyLegalMove(color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.[0] === color && getLegalMoves(r, c).length) return true;
    }
  }
  return false;
}

function undo() {
  if (!history.length) {
    showToast("Nothing to undo");
    return;
  }
  const move = history.pop();
  board = move.board.map(row => row.slice());
  turn = move.turn;
  enPassant = move.enPassant;
  castling = { ...move.castling };
  selected = null;
  legalMoves = [];
  gameOver = false;
  render();
  showToast("Move undone");
}

let toastTimer;
function showToast(message) {
  toastElement.textContent = message;
  toastElement.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastElement.classList.remove("show"), 1800);
}

document.getElementById("newGameButton").addEventListener("click", newGame);
document.getElementById("undoButton").addEventListener("click", undo);
document.getElementById("flipButton").addEventListener("click", () => {
  flipped = !flipped;
  render();
});
document.getElementById("menuButton").addEventListener("click", () => showToast("Chess club"));
document.getElementById("settingsButton").addEventListener("click", () => showToast("Board settings"));

newGame();
