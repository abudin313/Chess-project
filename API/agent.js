export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();

  const { board, turn, legalMoves } = req.body;
  const prompt = `You are a chess agent playing ${turn}.
Board: ${JSON.stringify(board)}
Legal moves: ${legalMoves.join(", ")}
Choose one legal move. Reply only as JSON:
{"move": "...", "reason": "one short sentence"}`;

  try {
    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }
    );
    const data = await r.json();
    const answer = JSON.parse(data.candidates[0].content.parts[0].text);
    res.status(200).json(answer);
  } catch (err) {
    res.status(500).json({ error: "Agent failed" });
  }
}