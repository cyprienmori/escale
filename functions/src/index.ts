// Fonction planifiée : tous les 3 jours, met à jour les actus de chaque ville.
// Nécessite le forfait Blaze et le secret ANTHROPIC_API_KEY (voir README).
import Anthropic from "@anthropic-ai/sdk";
import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { logger } from "firebase-functions";
import { CITIES, fetchCityNews } from "./news";

initializeApp();
const ANTHROPIC_API_KEY = defineSecret("ANTHROPIC_API_KEY");

export const refreshNews = onSchedule(
  {
    schedule: "every 72 hours",
    timeZone: "Europe/Paris",
    region: "europe-west1",
    secrets: [ANTHROPIC_API_KEY],
    timeoutSeconds: 540,
    memory: "512MiB",
    retryCount: 0, // pas de nouvel essai automatique : on évite de payer deux fois
  },
  async () => {
    const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY.value() });
    const db = getFirestore();
    for (const cityId of Object.keys(CITIES)) {
      try {
        const items = await fetchCityNews(client, cityId);
        if (items.length === 0) {
          logger.warn(`Aucune actu valide pour ${cityId}, on garde les anciennes`);
          continue;
        }
        await db.doc(`news/${cityId}`).set({ items, updatedAt: FieldValue.serverTimestamp() });
        logger.info(`${items.length} actus pour ${cityId}`);
      } catch (e) {
        // Une ville en échec ne bloque pas les autres, et les anciennes actus restent affichées.
        logger.error(`Échec pour ${cityId}`, e);
      }
    }
  },
);
