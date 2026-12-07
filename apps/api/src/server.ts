import { app } from "./app";
import { env } from "./shared/env";

app.listen(env.PORT);
console.log(`Fasticket API listening on http://localhost:${env.PORT} (${env.APP_ENV})`);
