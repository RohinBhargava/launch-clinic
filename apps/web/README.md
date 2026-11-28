# Web app

Run `pnpm install` and `pnpm dev`. `pnpm build` checks types and builds the website. Point the public `VITE_IAM_URL` at the shared Better Auth service, with its allowed origin and cookie settings configured for this website. It may be a full address or a path on this website; left empty, the website reaches IAM on its own address, as a published ForkLaunch website does. The ForkLaunch sandbox supplies the address during preview.

Sign-in uses server-managed cookies. Keep provider keys and backend secrets on the server. Add product screens here and call the same authorized backend operations from the UI and optional assistant.

## Screens and addresses

`pnpm dev` serves the website on http://localhost:5199, the origin the local IAM service allows. Signed-in screens: `/visits`, `/patients`, `/shop`, `/assistant` and `/account` (sign in, then pick or create a clinic).

Every call goes through `src/api.ts`, which attaches a short-lived IAM token and turns failures into readable messages. Service addresses are public `VITE_` variables with local defaults (see `.env.example`): `VITE_IAM_URL` (8000), `VITE_VISITS_URL` (8003), `VITE_PRICING_URL` (8004), `VITE_AGENT_URL` (8006) and `VITE_ECOMMERCE_URL` (8001). Each service must allow this website's origin in `CORS_ORIGINS`.
