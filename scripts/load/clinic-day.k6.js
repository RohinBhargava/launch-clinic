// Load test for a clinic's busy hour: staff listing visits and patients,
// opening visits, booking and pricing them. Thresholds are the objectives in
// docs/slos.md; k6 exits non-zero when one is missed.
//
//   k6 run scripts/load/clinic-day.k6.js \
//     -e BASE_URL=http://localhost:5199 -e TOKEN=<session JWT for a demo clinic> \
//     -e PATIENT_ID=<a patient id in that clinic>
//
// BASE_URL is the website (it proxies /services/<name> to each service), or
// set VISITS_URL directly. Run it against a local stack (./dev.sh) or staging,
// never production.
import http from 'k6/http';
import { check, group, sleep } from 'k6';

const base = __ENV.BASE_URL ?? 'http://localhost:5199';
const visits = __ENV.VISITS_URL ?? `${base}/services/visits`;
const headers = {
  authorization: `Bearer ${__ENV.TOKEN}`,
  'content-type': 'application/json'
};

export const options = {
  scenarios: {
    front_desk: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 20 },
        { duration: '5m', target: 50 },
        { duration: '1m', target: 0 }
      ]
    }
  },
  thresholds: {
    http_req_failed: ['rate<0.001'],
    'http_req_duration{name:list visits}': ['p(95)<800'],
    'http_req_duration{name:list patients}': ['p(95)<800'],
    'http_req_duration{name:get visit}': ['p(95)<800'],
    'http_req_duration{name:book visit}': ['p(95)<800'],
    'http_req_duration{name:estimate}': ['p(95)<1500'],
    // At 50 staff the app is expected to sustain at least 40 requests/s.
    http_reqs: ['rate>40']
  }
};

export default function () {
  group('front desk', () => {
    const list = http.get(`${visits}/visits?limit=50`, {
      headers,
      tags: { name: 'list visits' }
    });
    check(list, { 'visits listed': (r) => r.status === 200 });

    const patients = http.get(`${visits}/patients?limit=50`, {
      headers,
      tags: { name: 'list patients' }
    });
    check(patients, { 'patients listed': (r) => r.status === 200 });

    const first = list.status === 200 ? list.json()[0] : undefined;
    if (first) {
      const visit = http.get(`${visits}/visits/${first.id}`, {
        headers,
        tags: { name: 'get visit' }
      });
      check(visit, { 'visit opened': (r) => r.status === 200 });
    }

    if (__ENV.PATIENT_ID && Math.random() < 0.1) {
      const scheduledAt = new Date(
        Date.now() + (1 + Math.floor(Math.random() * 30)) * 86_400_000
      ).toISOString();
      const booked = http.post(
        `${visits}/visits`,
        JSON.stringify({
          patientId: __ENV.PATIENT_ID,
          scheduledAt,
          visitType: 'follow-up',
          durationMinutes: 30,
          reason: 'Load test follow-up'
        }),
        { headers, tags: { name: 'book visit' } }
      );
      check(booked, { 'visit booked': (r) => r.status === 200 });
      if (booked.status === 200) {
        const estimate = http.post(
          `${visits}/visits/${booked.json().id}/estimate`,
          JSON.stringify({ insured: true }),
          { headers, tags: { name: 'estimate' } }
        );
        check(estimate, { 'estimate priced': (r) => r.status === 200 });
      }
    }
  });
  sleep(1);
}
