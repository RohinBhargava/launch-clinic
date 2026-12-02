# Web app

Run `pnpm install` and `pnpm dev`. `pnpm build` checks types and builds the website. Point the public `VITE_IAM_URL` at the shared Better Auth service, with its allowed origin and cookie settings configured for this website. It may be a full address or a path on this website; left empty, the website reaches IAM on its own address, as a published ForkLaunch website does. The ForkLaunch sandbox supplies the address during preview.

Sign-in uses server-managed cookies. Keep provider keys and backend secrets on the server. Add product screens here and call the same authorized backend operations from the UI and optional assistant.

## Screens and addresses

`pnpm dev` serves the website on http://localhost:5199, the origin the local IAM service allows. After sign-in the home screen is `/today` (today's visits, find a patient, what is waiting). Every screen is in the sidebar (a tab bar on a phone): `/today`, `/patients` (and `/patients/:id`), `/visits` (and `/visits/:id`, where a visit is priced, reminded, finished with its codes and its claim checked), `/shop`, `/coding`, `/assistant` and `/account` (sign in, then pick or create a clinic). The top bar holds the clinic switch, the guided tour and the assistant, which opens as a panel over any screen. Each screen has a folded "What this shows" panel naming the ForkLaunch feature it demonstrates (`src/shell.tsx`); `dataMapUrl` and `reportCardUrl` in `src/product.ts` add links to the Account panel once they exist.

Every call goes through `src/api.ts`, which attaches a short-lived IAM token and turns failures into readable messages. Service addresses are public `VITE_` variables (see `.env.example`): `VITE_IAM_URL`, `VITE_VISITS_URL`, `VITE_PRICING_URL`, `VITE_AGENT_URL` and `VITE_ECOMMERCE_URL`. Left unset:

- `pnpm dev` uses the services `./dev.sh` runs on this machine (ports 8000, 8003, 8004, 8006 and 8001), and each service must allow this website's origin in `CORS_ORIGINS`.
- `pnpm build` (a production build) uses paths on the website's own address: `/api` for IAM and `/services/visits`, `/services/pricing`, `/services/assistant` and `/services/ecommerce` for the others. That is how a published ForkLaunch website reaches the app's services, so the build needs no addresses, sign-in cookies stay same-origin and nothing is called cross-origin.

`.env.production` sets `VITE_DEMO_LOCKED=true` for production builds: the published website is the public demo, where accounts and clinics cannot be created, so the sign-up and "create clinic" forms are replaced by a "Demo sign-in" note. Build with `VITE_DEMO_LOCKED=false pnpm build` for a copy that keeps them.
