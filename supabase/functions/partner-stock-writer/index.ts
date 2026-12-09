import { handlePartnerSnapshot } from "./handler.ts";

Deno.serve((request) => handlePartnerSnapshot(request, (name) => Deno.env.get(name)));
