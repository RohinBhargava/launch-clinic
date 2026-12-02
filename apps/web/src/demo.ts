/* The three demo sign-ins. The addresses are public (they are in the seed);
   the passwords are not, and never appear in this website. */

export type DemoRole = { id: 'maple' | 'harbor' | 'both'; email: string; who: string; where: string; sees: string };

export const demoRoles: DemoRole[] = [
  {
    id: 'maple',
    email: 'maple.frontdesk@example.com',
    who: 'Front desk',
    where: 'Maple Street Clinic',
    sees: 'Sees Maple Street’s patients, visits and shop. Nothing from Harbor.',
  },
  {
    id: 'harbor',
    email: 'harbor.frontdesk@example.com',
    who: 'Front desk',
    where: 'Harbor Family Practice',
    sees: 'Sees Harbor’s patients, visits and shop. Nothing from Maple Street.',
  },
  {
    id: 'both',
    email: 'floating.nurse@example.com',
    who: 'Floating nurse',
    where: 'Both clinics',
    sees: 'Works at both. Switches clinics with one press at the top, and the two never mix.',
  },
];
