import { neon } from "@neondatabase/serverless";

export const config = { runtime: "edge" };

export default async function handler(req) {
  const sql = neon(process.env.DATABASE_URL);

  if (req.method === "POST") {
    try {
      const { name, route } = await req.json();
      if (!name || !route) {
        return new Response(JSON.stringify({ error: "name and route required" }), { status: 400 });
      }
      const voterKey = name.trim().toLowerCase();
      const voterName = name.trim();

      await sql`
        CREATE TABLE IF NOT EXISTS sailing_final_votes (
          id SERIAL PRIMARY KEY,
          voter_key VARCHAR(100) UNIQUE NOT NULL,
          voter_name VARCHAR(100) NOT NULL,
          route_id VARCHAR(100) NOT NULL,
          voted_at TIMESTAMP DEFAULT NOW()
        )
      `;

      await sql`
        INSERT INTO sailing_final_votes (voter_key, voter_name, route_id, voted_at)
        VALUES (${voterKey}, ${voterName}, ${route}, NOW())
        ON CONFLICT (voter_key) DO UPDATE SET route_id = ${route}, voter_name = ${voterName}, voted_at = NOW()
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

  return new Response("Method not allowed", { status: 405 });
}
