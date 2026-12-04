// Recherche des actus locales avec Claude + recherche web.
// Ce fichier ne dépend pas de Firebase : on peut le tester seul (voir try.ts).
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

export const CITIES: Record<string, string> = {
  angers: "Angers",
  lyon: "Lyon",
  paris: "Paris",
};

// Le format attendu pour chaque actu
const Item = z.object({
  title: z.string().min(3).max(90),
  summary: z.string().max(240),
  where: z.string().max(80),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // date de début, AAAA-MM-JJ
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  time: z.string().max(20).nullable().optional(), // ex. "20h30"
  price: z.string().max(40).nullable().optional(), // ex. "Gratuit", "12 €"
  category: z.enum(["concert", "expo", "sport", "fete", "marche", "atelier", "theatre", "nature", "autre"]),
  url: z.string().url(),
});
export type NewsItem = z.infer<typeof Item>;

function prompt(city: string, today: string) {
  return `Nous sommes le ${today}. Tu aides Escale, une appli qui permet aux 20-35 ans arrivés depuis peu à ${city} de rencontrer des gens.

Cherche sur le web 8 à 12 sorties qui ont lieu à ${city} (ou à moins de 20 minutes) entre aujourd'hui et les 10 prochains jours : concerts, expos, marchés, fêtes de quartier, sport ouvert à tous, ateliers, théâtre, sorties nature.
Privilégie ce qui est abordable, accessible seul et propice aux rencontres. Mélange gros événements et petites choses moins connues.

Règles :
- Uniquement des événements réels, avec une date précise vérifiée sur une source (site officiel, office de tourisme, billetterie, presse locale).
- Le champ url doit être la page où tu as vu l'événement.
- Pas d'événement passé, pas de doublon, rien de payant au-delà de 30 € environ.
- Résumé en français, une phrase, ton simple et chaleureux.

Réponds à la fin avec uniquement un tableau JSON, sans texte autour, de la forme :
[{"title":"…","summary":"…","where":"lieu précis","date":"AAAA-MM-JJ","endDate":null,"time":"20h30","price":"Gratuit","category":"concert|expo|sport|fete|marche|atelier|theatre|nature|autre","url":"https://…"}]`;
}

// Récupère le dernier tableau JSON du texte de la réponse.
function extractJson(text: string): unknown {
  const start = text.lastIndexOf("[{");
  const end = text.lastIndexOf("]");
  if (start < 0 || end < start) throw new Error("Pas de JSON dans la réponse");
  return JSON.parse(text.slice(start, end + 1));
}

export async function fetchCityNews(client: Anthropic, cityId: string, now = new Date()): Promise<NewsItem[]> {
  const city = CITIES[cityId];
  const today = now.toISOString().slice(0, 10);
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: prompt(city, today) }];

  let msg: Anthropic.Beta.BetaMessage | undefined;
  // pause_turn : la recherche web a pris beaucoup de tours, on relance pour continuer.
  for (let i = 0; i < 4; i++) {
    const stream = client.beta.messages.stream({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      tools: [{
        type: "web_search_20260209",
        name: "web_search",
        max_uses: 8,
        user_location: { type: "approximate", city, country: "FR", timezone: "Europe/Paris" },
      }],
      messages,
    });
    msg = await stream.finalMessage();
    if (msg.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: msg.content });
  }
  if (!msg) throw new Error("Aucune réponse");
  if (msg.stop_reason === "refusal") throw new Error(`Refus du modèle pour ${city}`);
  if (msg.stop_reason === "max_tokens") throw new Error(`Réponse coupée pour ${city}`);

  const text = msg.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map(b => b.text)
    .join("");
  const raw = extractJson(text);
  if (!Array.isArray(raw)) throw new Error("Le JSON n'est pas un tableau");

  // On garde seulement les entrées valides, à venir, sans doublon.
  const seen = new Set<string>();
  const items: NewsItem[] = [];
  for (const r of raw) {
    const p = Item.safeParse(r);
    if (!p.success) continue;
    const it = p.data;
    if ((it.endDate ?? it.date) < today) continue;
    if (!/^https?:\/\//.test(it.url)) continue;
    const key = it.title.toLowerCase() + it.date;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(it);
  }
  items.sort((a, b) => a.date.localeCompare(b.date));
  return items.slice(0, 12);
}
