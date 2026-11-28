#!/usr/bin/env node
// Seeds the Launch Clinic demo into the running services. Everything in it is
// made up: invented people, example.com addresses, 555-01xx phone numbers.
//
//   1. IAM: three demo users and two clinics (organizations). One user runs
//      each clinic, the third is a member of both.
//   2. Visits: each clinic's name and time zone (PUT /clinic, as its owner),
//      then the sample patients and visits, written into those organizations.
//   3. Shop: a small catalog of clinic products.
//
// Safe to run again: it finds what is already there and never duplicates.
//
// The sign-ins come from the environment (DEMO_*_EMAIL, DEMO_*_PASSWORD), which
// ./dev.sh writes to the git-ignored .env.demo with passwords generated on this
// machine. Nothing here prints a password.
//
// Run by ./dev.sh, or directly: node scripts/seed-demo.mjs

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const modules = resolve(root, 'src/modules');

// ---- settings ---------------------------------------------------------------

function readEnvFile(path) {
  if (!existsSync(path)) return {};
  const values = {};
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (match) values[match[1]] = match[2].replace(/^"(.*)"$/, '$1');
  }
  return values;
}

// The environment wins over the files, so a deployed copy can be seeded by
// passing its addresses and sign-ins.
const env = {
  ...readEnvFile(resolve(root, '.env')),
  ...readEnvFile(resolve(root, '.env.demo')),
  ...process.env
};

function required(name) {
  const value = env[name];
  if (!value)
    throw new Error(
      `${name} is not set. ./dev.sh writes the demo sign-ins to .env.demo; run it, or set ${name}.`
    );
  return value;
}

const IAM_URL = env.SEED_IAM_URL || 'http://localhost:8000';
const VISITS_URL = env.SEED_VISITS_URL || 'http://localhost:8003';
const ECOMMERCE_URL = env.SEED_ECOMMERCE_URL || 'http://localhost:8001';
// Better Auth refuses requests without a trusted Origin; a browser always sends one.
const ORIGIN = (env.CORS_ORIGINS || IAM_URL).split(',')[0].trim();

const people = {
  maple: {
    email: required('DEMO_MAPLE_EMAIL'),
    password: required('DEMO_MAPLE_PASSWORD'),
    firstName: 'Mara',
    lastName: 'Frontdesk'
  },
  harbor: {
    email: required('DEMO_HARBOR_EMAIL'),
    password: required('DEMO_HARBOR_PASSWORD'),
    firstName: 'Hollis',
    lastName: 'Frontdesk'
  },
  both: {
    email: required('DEMO_BOTH_EMAIL'),
    password: required('DEMO_BOTH_PASSWORD'),
    firstName: 'Noor',
    lastName: 'Floating'
  }
};

const clinics = {
  maple: {
    name: 'Maple Street Clinic',
    slug: 'maple-street-clinic',
    timezone: 'America/Chicago'
  },
  harbor: {
    name: 'Harbor Family Practice',
    slug: 'harbor-family-practice',
    timezone: 'America/Los_Angeles'
  }
};

// ---- IAM (Better Auth), as a browser would use it ------------------------------

class Session {
  cookies = new Map();

  async request(method, path, body) {
    const response = await fetch(`${IAM_URL}/api/auth${path}`, {
      method,
      headers: {
        origin: ORIGIN,
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(this.cookies.size
          ? {
              cookie: [...this.cookies]
                .map(([name, value]) => `${name}=${value}`)
                .join('; ')
            }
          : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';');
      const at = pair.indexOf('=');
      this.cookies.set(pair.slice(0, at), pair.slice(at + 1));
    }
    const text = await response.text();
    let json;
    try {
      json = text ? JSON.parse(text) : undefined;
    } catch {
      json = undefined;
    }
    return { status: response.status, ok: response.ok, json, text };
  }

  async expect(method, path, body) {
    const response = await this.request(method, path, body);
    if (!response.ok)
      throw new Error(
        `IAM ${method} ${path} answered ${response.status}: ${response.text.slice(0, 300)}`
      );
    return response.json;
  }

  /** The token the other services accept, for the active clinic. */
  async token() {
    return (await this.expect('GET', '/token')).token;
  }
}

async function signIn(person) {
  const session = new Session();
  const credentials = { email: person.email, password: person.password };
  let response = await session.request('POST', '/sign-in/email', credentials);
  let created = false;
  if (!response.ok) {
    const signUp = await session.request('POST', '/sign-up/email', {
      ...credentials,
      name: `${person.firstName} ${person.lastName}`,
      firstName: person.firstName,
      lastName: person.lastName
    });
    if (!signUp.ok) {
      // The account exists, so the sign-in failed on the password.
      if (/exist/i.test(signUp.text))
        throw new Error(
          `${person.email} already exists in IAM with a different password than the one in .env.demo. ` +
            'Restore that file, or start over with ./dev.sh reset.'
        );
      throw new Error(
        `IAM sign-up for ${person.email} answered ${signUp.status}: ${signUp.text.slice(0, 300)}`
      );
    }
    created = true;
    response = await session.request('POST', '/sign-in/email', credentials);
    if (!response.ok)
      throw new Error(
        `IAM sign-in for ${person.email} answered ${response.status}: ${response.text.slice(0, 300)}`
      );
  }
  return { session, created };
}

async function organizationsOf(session) {
  return (await session.expect('GET', '/organization/list')) ?? [];
}

async function ensureClinic(session, clinic) {
  const existing = (await organizationsOf(session)).find(
    (organization) => organization.slug === clinic.slug
  );
  if (existing) return { id: existing.id, created: false };
  const created = await session.expect('POST', '/organization/create', {
    name: clinic.name,
    slug: clinic.slug
  });
  return { id: created.id, created: true };
}

async function ensureMember(owner, member, person, organizationId) {
  if (
    (await organizationsOf(member)).some(
      (organization) => organization.id === organizationId
    )
  )
    return false;
  await owner.expect('POST', '/organization/set-active', { organizationId });
  const invitation = await owner.expect('POST', '/organization/invite-member', {
    email: person.email,
    role: 'editor',
    organizationId,
    resend: true
  });
  await member.expect('POST', '/organization/accept-invitation', {
    invitationId: invitation.id
  });
  return true;
}

// ---- the other services ---------------------------------------------------------

async function setClinicProfile(session, organizationId, clinic) {
  await session.expect('POST', '/organization/set-active', { organizationId });
  const response = await fetch(`${VISITS_URL}/clinic`, {
    method: 'PUT',
    headers: {
      authorization: `Bearer ${await session.token()}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify({ name: clinic.name, timezone: clinic.timezone })
  });
  if (!response.ok)
    throw new Error(
      `Visits PUT /clinic answered ${response.status}: ${(await response.text()).slice(0, 300)}`
    );
}

// The sample patients and visits are the visits service's own seeder
// (src/modules/visits/persistence), pointed at the two real organizations.
function seedVisits(organizationIds) {
  const result = spawnSync('pnpm', ['seed'], {
    cwd: resolve(modules, 'visits'),
    env: {
      ...process.env,
      SEED_MAPLE_ORG_ID: organizationIds.maple,
      SEED_HARBOR_ORG_ID: organizationIds.harbor
    },
    encoding: 'utf8'
  });
  if (result.status !== 0)
    throw new Error(
      `The visits seeder failed:\n${`${result.stdout}\n${result.stderr}`.trim().split('\n').slice(-25).join('\n')}`
    );
}

const dollars = (amount) => Math.round(amount * 100);
const product = (handle, title, productType, description, priceCents, stock, tags) => ({
  externalId: `launch-clinic:${handle}`,
  handle,
  title,
  descriptionHtml: `<p>${description}</p>`,
  vendor: 'Launch Clinic Supply',
  productType,
  tags,
  variants: [
    {
      externalId: `launch-clinic:${handle}:default`,
      sku: `LC-${handle.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}`,
      title: 'Default',
      priceCents,
      requiresShipping: true,
      initialStock: stock
    }
  ]
});

// Invented products at invented prices.
const catalog = [
  product('knee-brace', 'Hinged Knee Brace', 'Braces and supports', 'Adjustable hinged brace for everyday knee support.', dollars(42), 18, ['brace', 'knee']),
  product('wrist-brace', 'Wrist Brace', 'Braces and supports', 'Breathable brace with a removable splint. Fits either hand.', dollars(24.5), 30, ['brace', 'wrist']),
  product('ankle-support', 'Ankle Support Sleeve', 'Braces and supports', 'Compression sleeve for mild ankle strain.', dollars(16), 40, ['brace', 'ankle']),
  product('digital-thermometer', 'Digital Thermometer', 'Home monitoring', 'Reads in about ten seconds, with a fever alert.', dollars(12.99), 55, ['thermometer']),
  product('blood-pressure-monitor', 'Upper-Arm Blood Pressure Monitor', 'Home monitoring', 'Automatic cuff that stores the last 60 readings.', dollars(54), 12, ['blood pressure']),
  product('pulse-oximeter', 'Fingertip Pulse Oximeter', 'Home monitoring', 'Shows oxygen saturation and pulse on a clip-on display.', dollars(29), 20, ['oximeter']),
  product('first-aid-kit', 'Family First-Aid Kit', 'First aid', '120 pieces: bandages, gauze, tape, antiseptic wipes and a cold pack.', dollars(27.5), 25, ['first aid']),
  product('reusable-cold-pack', 'Reusable Hot and Cold Pack', 'First aid', 'Gel pack with a soft sleeve; freeze it or warm it.', dollars(9.5), 0, ['first aid', 'cold pack'])
];

async function seedShop() {
  const hmacSecretKey = required('HMAC_SECRET_KEY');
  // The same request signing the services use between themselves.
  process.env.DOTENV_CONFIG_QUIET = 'true';
  const { generateHmacAuthHeaders } = await import(
    pathToFileURL(
      createRequire(resolve(modules, 'ecommerce/package.json')).resolve(
        '@forklaunch/core/http'
      )
    ).href
  );
  const body = { products: catalog };
  const response = await fetch(`${ECOMMERCE_URL}/catalog-import`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...generateHmacAuthHeaders({
        secretKey: hmacSecretKey,
        method: 'POST',
        path: '/catalog-import',
        body
      })
    },
    body: JSON.stringify(body)
  });
  if (!response.ok)
    throw new Error(
      `Shop POST /catalog-import answered ${response.status}: ${(await response.text()).slice(0, 300)}`
    );
  return response.json();
}

// ---- run ------------------------------------------------------------------------

const done = (text) => console.log(`    ${text}`);

const maple = await signIn(people.maple);
const harbor = await signIn(people.harbor);
const both = await signIn(people.both);
done(
  `IAM users: ${[maple, harbor, both].filter((user) => user.created).length} created, ${
    [maple, harbor, both].filter((user) => !user.created).length
  } already there`
);

const mapleClinic = await ensureClinic(maple.session, clinics.maple);
const harborClinic = await ensureClinic(harbor.session, clinics.harbor);
done(
  `Clinics: ${clinics.maple.name} (${mapleClinic.created ? 'created' : 'already there'}), ` +
    `${clinics.harbor.name} (${harborClinic.created ? 'created' : 'already there'})`
);

const joined = [
  await ensureMember(maple.session, both.session, people.both, mapleClinic.id),
  await ensureMember(harbor.session, both.session, people.both, harborClinic.id)
].filter(Boolean).length;
done(
  `${people.both.email} belongs to both clinics (${joined ? `joined ${joined} now` : 'already did'})`
);

await setClinicProfile(maple.session, mapleClinic.id, clinics.maple);
await setClinicProfile(harbor.session, harborClinic.id, clinics.harbor);
done('Clinic profiles saved (name and time zone)');

seedVisits({ maple: mapleClinic.id, harbor: harborClinic.id });
done('Sample patients and visits are in place, with visits today and tomorrow');

const imported = await seedShop();
done(
  `Shop catalog: ${imported.productsImported} products, ${imported.variantsImported} variants`
);

console.log(`
    Sign in as (passwords are in .env.demo):
      ${people.maple.email}   ${clinics.maple.name}
      ${people.harbor.email}  ${clinics.harbor.name}
      ${people.both.email}    both clinics`);
