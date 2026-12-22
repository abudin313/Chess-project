const board = document.getElementById("board");
const turnText = document.getElementById("turn");
const statusText = document.getElementById("status");
const clockWhite = document.getElementById("clock-white");
const clockBlack = document.getElementById("clock-black");
const modeSelect = document.getElementById("mode");
const levelSelect = document.getElementById("level");

const position = [
  ["r", "n", "b", "q", "k", "b", "n", "r"],
  ["p", "p", "p", "p", "p", "p", "p", "p"],
  ["", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", ""],
  ["P", "P", "P", "P", "P", "P", "P", "P"],
  ["R", "N", "B", "Q", "K", "B", "N", "R"],
];

// Both sides use the solid symbols; CSS colors them
const symbols = {
  K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞", P: "♟\uFE0E",
  k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟\uFE0E",
};

const START_TIME = 600; // seconds per player (600 = 10 minutes)

let selected = null;
let whiteTurn = true; // true = white's turn, false = black's turn
let gameOver = false;
let gameStarted = false; // the clock starts after White's first move
let whiteTime = START_TIME;
let blackTime = START_TIME;

// Computer settings
let vsComputer = true; // true = play against the computer
let aiDepth = 2; // how many moves ahead the computer thinks
const aiPlaysWhite = false; // the computer plays Black. Try changing it!

// Uppercase letters are white pieces
function isWhite(piece) {
  return piece === piece.toUpperCase();
}

// Returns true if every square between the start and the end is empty
function isPathClear(fromRow, fromCol, toRow, toCol) {
  const stepRow = Math.sign(toRow - fromRow);
  const stepCol = Math.sign(toCol - fromCol);

  let row = fromRow + stepRow;
  let col = fromCol + stepCol;

  while (row !== toRow || col !== toCol) {
    if (position[row][col] !== "") {
      return false; // something is in the way
    }
    row += stepRow;
    col += stepCol;
  }

  return true;
}

function isValidRookMove(fromRow, fromCol, toRow, toCol) {
  if (fromRow !== toRow && fromCol !== toCol) {
    return false;
  }
  return isPathClear(fromRow, fromCol, toRow, toCol);
}

function isValidBishopMove(fromRow, fromCol, toRow, toCol) {
  if (Math.abs(toRow - fromRow) !== Math.abs(toCol - fromCol)) {
    return false;
  }
  return isPathClear(fromRow, fromCol, toRow, toCol);
}

function isValidQueenMove(fromRow, fromCol, toRow, toCol) {
  // The queen is a rook and a bishop combined
  return (
    isValidRookMove(fromRow, fromCol, toRow, toCol) ||
    isValidBishopMove(fromRow, fromCol, toRow, toCol)
  );
}

function isValidKnightMove(fromRow, fromCol, toRow, toCol) {
  const rowDist = Math.abs(toRow - fromRow);
  const colDist = Math.abs(toCol - fromCol);

  // L shape: 2 and 1, in either order. No path check: knights jump!
  return (rowDist === 2 && colDist === 1) || (rowDist === 1 && colDist === 2);
}

function isValidKingMove(fromRow, fromCol, toRow, toCol) {
  const rowDist = Math.abs(toRow - fromRow);
  const colDist = Math.abs(toCol - fromCol);

  // One square in any direction (but not staying in place)
  return rowDist <= 1 && colDist <= 1 && rowDist + colDist > 0;
}

function isValidPawnMove(fromRow, fromCol, toRow, toCol) {
  const piece = position[fromRow][fromCol];
  const target = position[toRow][toCol];

  const direction = isWhite(piece) ? -1 : 1; // white goes up, black goes down
  const startRow = isWhite(piece) ? 6 : 1;
  const rowDiff = toRow - fromRow;
  const colDiff = toCol - fromCol;

  // Move forward one square (square must be empty)
  if (colDiff === 0 && rowDiff === direction && target === "") {
    return true;
  }

  // Move forward two squares from the starting row (both squares must be empty)
  if (
    colDiff === 0 &&
    rowDiff === 2 * direction &&
    fromRow === startRow &&
    target === "" &&
    position[fromRow + direction][fromCol] === ""
  ) {
    return true;
  }

  // Capture diagonally (there must be an enemy piece there)
  if (Math.abs(colDiff) === 1 && rowDiff === direction && target !== "") {
    return true;
  }

  return false;
}

// Does the piece's own movement pattern allow this move?
function isValidMove(fromRow, fromCol, toRow, toCol) {
  const piece = position[fromRow][fromCol];
  const target = position[toRow][toCol];

  // Can't capture your own piece
  if (target !== "" && isWhite(target) === isWhite(piece)) {
    return false;
  }

  const type = piece.toLowerCase();

  if (type === "p") return isValidPawnMove(fromRow, fromCol, toRow, toCol);
  if (type === "r") return isValidRookMove(fromRow, fromCol, toRow, toCol);
  if (type === "b") return isValidBishopMove(fromRow, fromCol, toRow, toCol);
  if (type === "q") return isValidQueenMove(fromRow, fromCol, toRow, toCol);
  if (type === "n") return isValidKnightMove(fromRow, fromCol, toRow, toCol);
  if (type === "k") return isValidKingMove(fromRow, fromCol, toRow, toCol);

  return false;
}

// ---------- Check, checkmate, stalemate ----------

// Find where a king is. white = true looks for the white king.
function findKing(white) {
  const king = white ? "K" : "k";
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      if (position[row][col] === king) {
        return { row, col };
      }
    }
  }
  return null;
}

// Is this side's king under attack right now?
function isInCheck(white) {
  const king = findKing(white);
  if (!king) return false;

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = position[row][col];
      // Look at every enemy piece: can it capture the king?
      if (piece !== "" && isWhite(piece) !== white) {
        if (isValidMove(row, col, king.row, king.col)) {
          return true;
        }
      }
    }
  }
  return false;
}

// Try the move secretly, check if our king is in danger, then undo it
function leavesKingInCheck(fromRow, fromCol, toRow, toCol) {
  const moving = position[fromRow][fromCol];
  const captured = position[toRow][toCol];

  position[toRow][toCol] = moving;
  position[fromRow][fromCol] = "";

  const inCheck = isInCheck(isWhite(moving));

  // Undo
  position[fromRow][fromCol] = moving;
  position[toRow][toCol] = captured;

  return inCheck;
}

// A legal move follows the piece's pattern AND keeps our king safe
function isLegalMove(fromRow, fromCol, toRow, toCol) {
  return (
    isValidMove(fromRow, fromCol, toRow, toCol) &&
    !leavesKingInCheck(fromRow, fromCol, toRow, toCol)
  );
}

// Does this side have at least one legal move anywhere on the board?
function hasAnyLegalMove(white) {
  return getAllLegalMoves(white).length > 0;
}

// Show "Check!", "Checkmate!" or "Stalemate!" for the side to move
function updateStatus() {
  const inCheck = isInCheck(whiteTurn);
  const canMove = hasAnyLegalMove(whiteTurn);

  if (!canMove && inCheck) {
    const winner = whiteTurn ? "Black" : "White";
    statusText.textContent = "Checkmate! " + winner + " wins!";
    gameOver = true;
  } else if (!canMove) {
    statusText.textContent = "Stalemate! It's a draw.";
    gameOver = true;
  } else if (inCheck) {
    statusText.textContent = "Check!";
  } else {
    statusText.textContent = "";
  }
}

// ---------- The clock ----------

// Turn seconds into text like 9:05
function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes + ":" + String(seconds).padStart(2, "0");
}

function updateClocks() {
  clockWhite.textContent = "White  " + formatTime(whiteTime);
  clockBlack.textContent = "Black  " + formatTime(blackTime);

  // Green clock = the side to move. Red = under 30 seconds left.
  clockWhite.classList.toggle("active", whiteTurn && !gameOver);
  clockBlack.classList.toggle("active", !whiteTurn && !gameOver);
  clockWhite.classList.toggle("low", whiteTime <= 30);
  clockBlack.classList.toggle("low", blackTime <= 30);
}

// This runs once every second
setInterval(function () {
  if (!gameStarted || gameOver) return;

  // Only the side to move loses time
  if (whiteTurn) {
    whiteTime--;
  } else {
    blackTime--;
  }

  // Did somebody run out of time?
  if (whiteTime <= 0 || blackTime <= 0) {
    const whiteLost = whiteTime <= 0;
    whiteTime = Math.max(whiteTime, 0);
    blackTime = Math.max(blackTime, 0);
    gameOver = true;
    selected = null;
    statusText.textContent =
      "Time's up! " + (whiteLost ? "Black" : "White") + " wins!";
    drawBoard();
    return;
  }

  updateClocks();
}, 1000);

// ---------- The computer player ----------

// How many points each piece is worth
const pieceValues = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

// Score the position. Positive = good for White, negative = good for Black.
function evaluate() {
  let score = 0;

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = position[row][col];
      if (piece === "") continue;

      const white = isWhite(piece);
      const type = piece.toLowerCase();
      let value = pieceValues[type];

      // How far the square is from the center of the board (1 to 7)
      const distFromCenter = Math.abs(row - 3.5) + Math.abs(col - 3.5);

      if (type === "p" || type === "n" || type === "b") {
        value += (7 - distFromCenter) * 4; // reward central pieces
      }
      if (type === "p") {
        value += white ? (6 - row) * 5 : (row - 1) * 5; // reward advanced pawns
      }
      if (type === "k") {
        value += white ? (row - 4) * 8 : (3 - row) * 8; // keep the king at home
      }

      score += white ? value : -value;
    }
  }

  return score;
}

// Make a move on the board and return what was captured (so we can undo it)
function makeMove(move) {
  const captured = position[move.toRow][move.toCol];
  position[move.toRow][move.toCol] = position[move.fromRow][move.fromCol];
  position[move.fromRow][move.fromCol] = "";
  return captured;
}

function undoMove(move, captured) {
  position[move.fromRow][move.fromCol] = position[move.toRow][move.toCol];
  position[move.toRow][move.toCol] = captured;
}

// A list of every legal move for one side, captures first
function getAllLegalMoves(white) {
  const moves = [];

  for (let fromRow = 0; fromRow < 8; fromRow++) {
    for (let fromCol = 0; fromCol < 8; fromCol++) {
      const piece = position[fromRow][fromCol];
      if (piece === "" || isWhite(piece) !== white) continue;

      for (let toRow = 0; toRow < 8; toRow++) {
        for (let toCol = 0; toCol < 8; toCol++) {
          if (isLegalMove(fromRow, fromCol, toRow, toCol)) {
            const target = position[toRow][toCol];
            const priority = target !== "" ? pieceValues[target.toLowerCase()] : 0;
            moves.push({ fromRow, fromCol, toRow, toCol, priority });
          }
        }
      }
    }
  }

  // Looking at captures first makes the search much faster
  moves.sort((a, b) => b.priority - a.priority);
  return moves;
}

// Minimax with alpha-beta pruning.
// White tries to make the score as HIGH as possible, Black as LOW as possible.
function minimax(depth, alpha, beta, whiteToMove) {
  if (depth === 0) {
    return evaluate();
  }

  const moves = getAllLegalMoves(whiteToMove);

  // No moves: checkmate (very bad for the side to move) or stalemate (draw)
  if (moves.length === 0) {
    if (isInCheck(whiteToMove)) {
      return whiteToMove ? -100000 - depth : 100000 + depth;
    }
    return 0;
  }

  let best = whiteToMove ? -Infinity : Infinity;
  for (const move of moves) {
    const captured = makeMove(move);
    const score = minimax(depth - 1, alpha, beta, !whiteToMove);
    undoMove(move, captured);

    if (whiteToMove) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, best);
    }
    if (beta <= alpha) break; // this branch can't matter, skip the rest
  }
  return best;
}

// Try every move, keep the best one (random choice between equal moves)
function chooseBestMove(white, depth) {
  const moves = getAllLegalMoves(white);
  let bestScore = white ? -Infinity : Infinity;
  let bestMoves = [];

  for (const move of moves) {
    const captured = makeMove(move);
    const score = minimax(depth - 1, -Infinity, Infinity, !white);
    undoMove(move, captured);

    const isBetter = white ? score > bestScore : score < bestScore;
    if (isBetter) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }

  if (bestMoves.length === 0) return null;
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

// Is it the computer's turn right now?
function isAiTurn() {
  return vsComputer && !gameOver && whiteTurn === aiPlaysWhite;
}

// If it's the computer's turn, think and play
function maybeAiMove() {
  if (!isAiTurn()) return;

  // Wait a moment so the screen can update ("thinking...")
  setTimeout(async function () {
    if (!isAiTurn()) return; // the situation may have changed
    const before = JSON.stringify(position);
    const move = modeSelect.value === "agent"
      ? await askAgent()
      : chooseBestMove(whiteTurn, aiDepth);

    // Ignore the answer if the game changed while we were waiting
    if (move && isAiTurn() && before === JSON.stringify(position)) {
      playMove(move.fromRow, move.fromCol, move.toRow, move.toCol);
    }
  }, 300);
}

// ---------- AI agent ----------

modeSelect.add(new Option("Vs AI Agent (you are White)", "agent"));

const agentBox = document.createElement("p");
clockWhite.after(agentBox); // shows why the agent chose its move

// Turns a move into text like "e7e5"
function moveName(m) {
  const files = "abcdefgh";
  return files[m.fromCol] + (8 - m.fromRow) + files[m.toCol] + (8 - m.toRow);
}

async function askAgent() {
  const moves = getAllLegalMoves(whiteTurn);
  agentBox.textContent = "Agent is thinking...";

  try {
    const response = await fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        board: position,
        turn: whiteTurn ? "white" : "black",
        legalMoves: moves.map(moveName),
      }),
    });
    const answer = await response.json();
    const move = moves.find((m) => moveName(m) === answer.move);
    if (move) {
      agentBox.textContent = "Agent played " + answer.move + ": " + answer.reason;
      return move;
    }
  } catch (error) {
    console.error(error);
  }

  agentBox.textContent = "Agent unavailable, so the computer moved instead.";
  return chooseBestMove(whiteTurn, aiDepth);
}

// ---------- Drawing and clicking ----------

function drawBoard() {
  board.innerHTML = "";

  // If the side to move is in check, remember where its king is
  const checkedKing = isInCheck(whiteTurn) ? findKing(whiteTurn) : null;

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const square = document.createElement("div");
      square.classList.add("square");
      square.classList.add((row + col) % 2 === 0 ? "light" : "dark");

      const piece = position[row][col];
      if (piece !== "") {
        square.textContent = symbols[piece];
        square.classList.add(isWhite(piece) ? "white-piece" : "black-piece");
      }

      if (selected && selected.row === row && selected.col === col) {
        square.classList.add("selected");
      }

      // Move guide: dot on empty squares, red ring on capturable pieces
      if (selected && isLegalMove(selected.row, selected.col, row, col)) {
        square.classList.add(piece !== "" ? "hint-capture" : "hint");
      }

      // Turn the king's square red when it is in check
      if (checkedKing && checkedKing.row === row && checkedKing.col === col) {
        square.classList.add("in-check");
      }

      square.addEventListener("click", () => handleClick(row, col));
      board.appendChild(square);
    }
  }

  if (isAiTurn()) {
    turnText.textContent = "Computer is thinking...";
  } else {
    turnText.textContent = whiteTurn ? "White's turn" : "Black's turn";
  }
  updateClocks();
}

// Do a move for real, then hand the turn to the other side
function playMove(fromRow, fromCol, toRow, toCol) {
  position[toRow][toCol] = position[fromRow][fromCol];
  position[fromRow][fromCol] = "";
  selected = null;
  gameStarted = true; // the clock starts running after the first move
  whiteTurn = !whiteTurn;
  updateStatus();
  drawBoard();
  maybeAiMove(); // if it's the computer's turn now, it plays
}

function handleClick(row, col) {
  if (gameOver) return; // no more moves after the game ends
  if (isAiTurn()) return; // ignore clicks while the computer is thinking

  const clicked = position[row][col];

  if (selected === null) {
    // Select only a piece that belongs to the player whose turn it is
    if (clicked !== "" && isWhite(clicked) === whiteTurn) {
      selected = { row, col };
    }
  } else if (selected.row === row && selected.col === col) {
    // Same square again: cancel
    selected = null;
  } else if (clicked !== "" && isWhite(clicked) === whiteTurn) {
    // Clicked another of your own pieces: switch the selection
    selected = { row, col };
  } else if (isLegalMove(selected.row, selected.col, row, col)) {
    playMove(selected.row, selected.col, row, col);
    return; // playMove already redraws the board
  }
  // If the move is not legal, nothing happens and the piece stays selected

  drawBoard();
}

// ---------- Menus ----------

modeSelect.addEventListener("change", function () {
  vsComputer = modeSelect.value === "computer" || modeSelect.value === "agent";
  selected = null;
  drawBoard();
  maybeAiMove();
});

levelSelect.addEventListener("change", function () {
  aiDepth = Number(levelSelect.value);
});

drawBoard();