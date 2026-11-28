# Sample diagnosis codes

`icd10cm-sample.txt` is fourteen ICD-10-CM diagnosis codes in the layout of the
CDC codes file (`icd10cm_codes_YYYY.txt`: the code without its dot, spaces, the
description). ICD-10-CM is published by CDC/NCHS and is in the public domain.

It is a sample for the demo, not a release: the demo seed loads the same
fourteen codes (`domain/demo/demoCodes.ts`, kept equal to this file by a test)
so the coding service has something to check diagnosis codes against. A code that is not in this file reads as "not a
recognized code" until you load the full CDC file the same way:

```bash
ICD10_SOURCE_PATH=/path/to/icd10cm_codes_2026.txt pnpm code-sets:refresh
```

There are no procedure codes here. Procedure codes in the demo are the
module's own placeholders (`PROC-001` to `PROC-011`), which are not CPT codes.
CPT is owned and licensed by the American Medical Association; this app holds
no CPT content.
