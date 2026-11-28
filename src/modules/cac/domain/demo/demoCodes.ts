// The sample diagnosis codes of the demo: the same fourteen public ICD-10-CM
// codes as persistence/sample-data/icd10cm-sample.txt, in the CDC file's own
// layout (code, spaces, description). They are here as text so the running
// service can load them without a file (POST /internal/demo/seed);
// __test__/demoSeed.test.ts fails when the two drift apart.
export const DEMO_ICD10_CODES = `
E119    Type 2 diabetes mellitus without complications
F329    Major depressive disorder, single episode, unspecified
I10     Essential (primary) hypertension
J029    Acute pharyngitis, unspecified
J069    Acute upper respiratory infection, unspecified
J45909  Unspecified asthma, uncomplicated
K219    Gastro-esophageal reflux disease without esophagitis
M5450   Low back pain, unspecified
N390    Urinary tract infection, site not specified
R519    Headache, unspecified
R7309   Other abnormal glucose
S8290XA Unspecified fracture of unspecified lower leg, initial encounter for closed fracture
Z0000   Encounter for general adult medical examination without abnormal findings
Z23     Encounter for immunization
`;
