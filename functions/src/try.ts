// Essai local, sans Firebase : ANTHROPIC_API_KEY=… npm run test:local -- angers
import Anthropic from "@anthropic-ai/sdk";
import { fetchCityNews } from "./news";

const city = process.argv[2] ?? "angers";
fetchCityNews(new Anthropic(), city)
  .then(items => console.log(JSON.stringify(items, null, 2)))
  .catch(e => { console.error(e); process.exit(1); });
