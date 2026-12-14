import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type EnergyLevel = "low" | "normal" | "urgent";

type PlanStep = {
  title: string;
  estimatedMinutes: number;
  gentleTip: string;
  category: string;
  priority: "Alta" | "Normal" | "Baixa";
  whyFirst: string;
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function cleanPlan(value: unknown) {
  if (!value || typeof value !== "object") throw new Error("A IA retornou um plano inválido.");
  const plan = value as Record<string, unknown>;
  const rawSteps = Array.isArray(plan.steps) ? plan.steps : [];
  const steps: PlanStep[] = rawSteps.slice(0, 5).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const step = item as Record<string, unknown>;
    const title = typeof step.title === "string" ? step.title.trim().slice(0, 180) : "";
    if (!title) return [];
    const minutes = Number(step.estimatedMinutes);
    const priority = ["Alta", "Normal", "Baixa"].includes(String(step.priority))
      ? step.priority as PlanStep["priority"] : "Normal";
    return [{
      title,
      estimatedMinutes: Number.isFinite(minutes) ? Math.max(2, Math.min(15, Math.round(minutes))) : 5,
      gentleTip: typeof step.gentleTip === "string" ? step.gentleTip.slice(0, 240) : "Faça apenas o que couber agora.",
      category: typeof step.category === "string" ? step.category.slice(0, 32) : "Pessoal",
      priority,
      whyFirst: typeof step.whyFirst === "string" ? step.whyFirst.slice(0, 180) : "",
    }];
  });
  if (!steps.length) throw new Error("Não foi possível identificar passos concretos. Tente explicar de outra forma.");
  return {
    calmMessage: typeof plan.calmMessage === "string" ? plan.calmMessage.slice(0, 500) : "Vamos organizar isso com calma. Você não precisa resolver tudo de uma vez.",
    firstStepPrompt: typeof plan.firstStepPrompt === "string" ? plan.firstStepPrompt.slice(0, 300) : "Escolha só o primeiro passo e comece por alguns minutos.",
    steps,
  };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Método não permitido." }, 405);

  try {
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return jsonResponse({ error: "Entre na sua conta para usar a organização inteligente." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    const model = Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash";
    if (!supabaseUrl || !supabaseAnonKey || !geminiKey) {
      return jsonResponse({ error: "A função ainda não está configurada. Verifique os segredos do Supabase." }, 503);
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) return jsonResponse({ error: "Sua sessão expirou. Entre novamente." }, 401);

    const payload: unknown = await request.json().catch(() => ({}));
    const body = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
    const text = typeof body.text === "string" ? body.text.trim() : "";
    const energy = (["low", "normal", "urgent"].includes(String(body.energyLevel)) ? body.energyLevel : "normal") as EnergyLevel;
    if (!text) return jsonResponse({ error: "Escreva ou dite o que está passando pela sua cabeça." }, 400);
    if (text.length > 4000) return jsonResponse({ error: "O texto ficou muito longo. Envie até 4.000 caracteres por vez." }, 413);

    const { data: allowed, error: quotaError } = await supabase.rpc("consume_ai_organize_quota", { p_daily_limit: 10 });
    if (quotaError) {
      console.error("Quota check failed:", quotaError.message);
      return jsonResponse({ error: "Não foi possível validar o limite de uso. Tente novamente mais tarde." }, 503);
    }
    if (!allowed) return jsonResponse({ error: "Você chegou ao limite de 10 organizações inteligentes por dia. Suas tarefas continuam disponíveis." }, 429);

    const energyContext = energy === "low"
      ? "A pessoa está com pouca energia. O primeiro passo deve levar apenas 2 a 3 minutos e exigir o mínimo de esforço."
      : energy === "urgent"
        ? "A pessoa está com urgência. Identifique prazos e riscos reais antes das demais tarefas, sem criar alarmismo."
        : "A pessoa tem energia moderada. Priorize clareza, alívio e passos simples.";

    const prompt = [
      "Você é o MeuRitmo, um assistente acolhedor e prático que ajuda pessoas sobrecarregadas, inclusive pessoas com TDAH.",
      "Leia o relato abaixo e transforme-o em um plano realista. Não diagnostique, não faça promessas clínicas e não julgue.",
      "Responda SOMENTE em JSON válido com as propriedades: calmMessage, firstStepPrompt e steps.",
      "calmMessage: 2 frases curtas, empáticas e sem culpa.",
      "firstStepPrompt: convite gentil para começar apenas o primeiro passo.",
      "steps: de 3 a 5 ações concretas, pequenas e ordenadas por menor atrito e maior alívio. Cada passo deve ter title, estimatedMinutes (2 a 15), gentleTip, category, priority (Alta, Normal ou Baixa) e whyFirst.",
      "Evite transformar sentimentos em tarefas. Não invente prazos, compromissos ou detalhes ausentes. Se o relato for principalmente emocional, acolha e proponha no máximo uma ação prática simples, sem forçar produtividade.",
      "Use português natural do Brasil. Dicas curtas e específicas. Não sugira que a pessoa precisa fazer tudo hoje.",
      energyContext,
      "Relato da pessoa:\n" + text,
    ].join("\n\n");

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
    const aiResponse = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.4 },
      }),
      signal: AbortSignal.timeout(25000),
    });

    const aiPayload = await aiResponse.json().catch(() => ({}));
    if (!aiResponse.ok) {
      console.error("Gemini request failed:", aiResponse.status, JSON.stringify(aiPayload).slice(0, 1200));
      return jsonResponse({ error: aiResponse.status === 429
        ? "A IA está recebendo muitas solicitações. Aguarde um pouco e tente novamente."
        : "A organização inteligente está temporariamente indisponível. Seu relato continua aqui." }, 502);
    }

    const candidateText = aiPayload?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text || "").join("").trim();
    if (!candidateText) return jsonResponse({ error: "A IA não retornou um plano. Tente novamente." }, 502);
    const parsed = JSON.parse(candidateText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
    return jsonResponse(cleanPlan(parsed));
  } catch (error) {
    console.error("organize function error:", error);
    return jsonResponse({ error: error instanceof Error && error.name === "TimeoutError"
      ? "A organização demorou mais que o esperado. Tente novamente."
      : "Não foi possível organizar seu relato agora. Tente novamente em instantes." }, 500);
  }
});
