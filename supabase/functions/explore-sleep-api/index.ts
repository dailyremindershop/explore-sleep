import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
const serviceKey = secretKeys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!serviceKey) throw new Error("Missing Supabase server secret key");
const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const randomToken = (bytes = 32) => {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
};
async function hash(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, "0")).join("");
}
function cleanNickname(value: unknown) {
  return String(value ?? "").replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 18);
}
async function authorize(roomId: string, token: string) {
  if (!roomId || !token || token.length < 32) throw new Error("Accès non autorisé.");
  const tokenHash = await hash(token);
  const { data: room, error } = await db.from("es_rooms").select("*").eq("id", roomId).maybeSingle();
  if (error || !room) throw new Error("Partie introuvable.");
  if (room.host_token_hash === tokenHash) return { room, role: "host", player: null };
  const { data: player } = await db.from("es_players").select("*").eq("room_id", roomId).eq("token_hash", tokenHash).maybeSingle();
  if (!player) throw new Error("Accès non autorisé.");
  await db.from("es_players").update({ last_seen_at: new Date().toISOString() }).eq("id", player.id);
  return { room, role: "player", player };
}
async function stateFor(roomId: string, token: string) {
  const auth = await authorize(roomId, token);
  const { room, role, player } = auth;
  const { data: players } = await db.from("es_players").select("id,nickname,score,joined_at").eq("room_id", roomId).order("score", { ascending: false }).order("joined_at");
  let question = null;
  let answerCount = 0;
  if (room.current_question_index >= 0) {
    const { data: q } = await db.from("es_questions").select("*").eq("sort_order", room.current_question_index + 1).maybeSingle();
    if (q) {
      question = { id: q.id, category: q.category, prompt: q.prompt, options: q.options, duration_seconds: q.duration_seconds, source_label: q.source_label, source_url: q.source_url,
        ...(role === "host" || room.answer_revealed ? { correct_index: q.correct_index, explanation: q.explanation } : {}) };
      const { count } = await db.from("es_answers").select("*", { count: "exact", head: true }).eq("room_id", roomId).eq("question_id", q.id);
      answerCount = count ?? 0;
    }
  }
  let myAnswer = null;
  if (player && question) {
    const { data: a } = await db.from("es_answers").select("selected_index,is_correct,points_awarded").eq("room_id", roomId).eq("player_id", player.id).eq("question_id", question.id).maybeSingle();
    myAnswer = a;
  }
  return { room: { id: room.id, pin: room.pin, status: room.status, current_question_index: room.current_question_index, answer_revealed: room.answer_revealed, question_started_at: room.question_started_at }, role, player: player ? { id: player.id, nickname: player.nickname, score: player.score } : null, players: players ?? [], question, answer_count: answerCount, my_answer: myAnswer };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  try {
    const body = await req.json();
    const action = String(body.action || "");
    if (action === "create_room") {
      const hostToken = randomToken();
      let created = null;
      for (let i = 0; i < 8; i++) {
        const pin = String(100000 + Math.floor(Math.random() * 900000));
        const { data, error } = await db.from("es_rooms").insert({ pin, host_token_hash: await hash(hostToken) }).select("id,pin,status").single();
        if (!error) { created = data; break; }
      }
      if (!created) throw new Error("Impossible de créer une salle. Réessayez.");
      return json({ room: created, token: hostToken, state: await stateFor(created.id, hostToken) });
    }
    const roomId = String(body.room_id || "");
    const token = String(body.token || "");
    if (action === "join_room") {
      const pin = String(body.pin || "").replace(/\D/g, "").slice(0, 6);
      const nickname = cleanNickname(body.nickname);
      if (pin.length !== 6 || nickname.length < 1) throw new Error("Code ou pseudo invalide.");
      const { data: room } = await db.from("es_rooms").select("id,status").eq("pin", pin).maybeSingle();
      if (!room || room.status !== "lobby") throw new Error("Partie introuvable ou déjà commencée.");
      const { count } = await db.from("es_players").select("*", { count: "exact", head: true }).eq("room_id", room.id);
      if ((count ?? 0) >= 100) throw new Error("Cette salle a atteint sa limite de 100 participants.");
      const playerToken = randomToken();
      const { data: player, error } = await db.from("es_players").insert({ room_id: room.id, nickname, token_hash: await hash(playerToken) }).select("id,nickname,score").single();
      if (error) {
        if (error.code === "23505") throw new Error("Ce pseudo est déjà utilisé dans cette partie.");
        throw error;
      }
      return json({ room_id: room.id, token: playerToken, player, state: await stateFor(room.id, playerToken) });
    }
    const auth = await authorize(roomId, token);
    const { room, role } = auth;
    if (action === "get_state") return json({ state: await stateFor(roomId, token) });
    if (action === "start") {
      if (role !== "host") throw new Error("Seul l'animateur peut démarrer.");
      if (room.status !== "lobby") throw new Error("Cette partie a déjà commencé.");
      await db.from("es_rooms").update({ status: "running", current_question_index: 0, question_started_at: new Date().toISOString(), answer_revealed: false, updated_at: new Date().toISOString() }).eq("id", roomId);
    } else if (action === "submit_answer") {
      if (role !== "player") throw new Error("Seul un participant peut répondre.");
      if (room.status !== "running" || room.answer_revealed) throw new Error("Les réponses ne sont pas ouvertes.");
      const { data: q } = await db.from("es_questions").select("*").eq("sort_order", room.current_question_index + 1).single();
      const selected = Number(body.selected_index);
      if (!q || !Number.isInteger(selected) || selected < 0 || selected > 3) throw new Error("Réponse invalide.");
      const elapsed = Math.max(0, Date.now() - new Date(room.question_started_at).getTime());
      const correct = selected === q.correct_index;
      const speed = Math.max(0, Math.min(1, 1 - elapsed / (q.duration_seconds * 1000)));
      const points = correct ? Math.round(500 + 500 * speed) : 0;
      const { error } = await db.from("es_answers").insert({ room_id: roomId, player_id: auth.player.id, question_id: q.id, selected_index: selected, is_correct: correct, points_awarded: points, response_ms: elapsed });
      if (error) {
        if (error.code === "23505") throw new Error("Votre réponse a déjà été enregistrée.");
        throw error;
      }
      await db.from("es_players").update({ score: auth.player.score + points }).eq("id", auth.player.id);
    } else if (action === "reveal") {
      if (role !== "host") throw new Error("Action réservée à l'animateur.");
      await db.from("es_rooms").update({ answer_revealed: true, updated_at: new Date().toISOString() }).eq("id", roomId);
    } else if (action === "next") {
      if (role !== "host") throw new Error("Action réservée à l'animateur.");
      if (room.status !== "running") throw new Error("La partie n'est pas en cours.");
      if (room.current_question_index >= 11) {
        await db.from("es_rooms").update({ status: "finished", updated_at: new Date().toISOString() }).eq("id", roomId);
      } else {
        await db.from("es_rooms").update({ current_question_index: room.current_question_index + 1, question_started_at: new Date().toISOString(), answer_revealed: false, updated_at: new Date().toISOString() }).eq("id", roomId);
      }
    } else if (action === "end") {
      if (role !== "host") throw new Error("Action réservée à l'animateur.");
      await db.from("es_rooms").update({ status: "finished", updated_at: new Date().toISOString() }).eq("id", roomId);
    } else {
      throw new Error("Action inconnue.");
    }
    return json({ state: await stateFor(roomId, token) });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Erreur serveur." }, 400);
  }
});