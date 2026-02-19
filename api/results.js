import { neon } from "@neondatabase/serverless";

export const config = { runtime: "edge" };

export default async function handler(req) {
  const sql = neon(process.env.DATABASE_URL);
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS sailing_final_votes (
        id SERIAL PRIMARY KEY,
        voter_key VARCHAR(100) UNIQUE NOT NULL,
        voter_name VARCHAR(100) NOT NULL,
        route_id VARCHAR(100) NOT NULL,
        voted_at TIMESTAMP DEFAULT NOW()
      )
    `;
    const tally = await sql`SELECT route_id, COUNT(*) as count FROM sailing_final_votes GROUP BY route_id`;
    const voters = await sql`SELECT voter_name, route_id FROM sailing_final_votes ORDER BY voted_at`;

    const tallyObj = {};
    tally.forEach(r => { tallyObj[r.route_id] = parseInt(r.count); });
    const votersObj = {};
    voters.forEach(v => {
      if (!votersObj[v.route_id]) votersObj[v.route_id] = [];
      votersObj[v.route_id].push(v.voter_name);
    });

    return new Response(JSON.stringify({ success: true, tally: tallyObj, voters: votersObj }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500 });
  }
}
