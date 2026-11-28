// The demo shop's catalog: invented products at invented prices. Loaded by
// POST /internal/demo/seed (api/controllers/demo.controller.ts).

const dollars = (amount: number) => Math.round(amount * 100);

const product = (
  handle: string,
  title: string,
  productType: string,
  description: string,
  priceCents: number,
  stock: number,
  tags: string[]
) => ({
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

export const demoCatalog = [
  product('knee-brace', 'Hinged Knee Brace', 'Braces and supports', 'Adjustable hinged brace for everyday knee support.', dollars(42), 18, ['brace', 'knee']),
  product('wrist-brace', 'Wrist Brace', 'Braces and supports', 'Breathable brace with a removable splint. Fits either hand.', dollars(24.5), 30, ['brace', 'wrist']),
  product('ankle-support', 'Ankle Support Sleeve', 'Braces and supports', 'Compression sleeve for mild ankle strain.', dollars(16), 40, ['brace', 'ankle']),
  product('digital-thermometer', 'Digital Thermometer', 'Home monitoring', 'Reads in about ten seconds, with a fever alert.', dollars(12.99), 55, ['thermometer']),
  product('blood-pressure-monitor', 'Upper-Arm Blood Pressure Monitor', 'Home monitoring', 'Automatic cuff that stores the last 60 readings.', dollars(54), 12, ['blood pressure']),
  product('pulse-oximeter', 'Fingertip Pulse Oximeter', 'Home monitoring', 'Shows oxygen saturation and pulse on a clip-on display.', dollars(29), 20, ['oximeter']),
  product('first-aid-kit', 'Family First-Aid Kit', 'First aid', '120 pieces: bandages, gauze, tape, antiseptic wipes and a cold pack.', dollars(27.5), 25, ['first aid']),
  product('reusable-cold-pack', 'Reusable Hot and Cold Pack', 'First aid', 'Gel pack with a soft sleeve; freeze it or warm it.', dollars(9.5), 0, ['first aid', 'cold pack'])
];
