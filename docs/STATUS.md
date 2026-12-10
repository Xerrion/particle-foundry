# Hvor er vi nu?

**Status kontrolleret 10. december 2026.** Vi er i fase P1.
Standardspillet kører stadig på TypeScript-motoren. GPU-demoen på `/gpu.html`
har endnu ingen dokumenteret realtid eller 60 viste FPS.

| Niveau                 | Aktuelt spor                                                                                                   | Status                                                                                               |
| ---------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| P1 · Fase              | Flyt det eksisterende spil til Rust/GPU                                                                        | I gang. Fasen er ikke færdig.                                                                        |
| M3 · Milepæl           | Den begrænsede GPU-scene i browseren                                                                           | Manifesterne markerer E07 og E08 som valideret. Realtid, billedrate og respons er ikke dokumenteret. |
| E08 · Engineering-item | GPU-ydelse under [XER-64](https://linear.app/xerrion/issue/XER-64/run-the-experimental-gpu-scene-in-real-time) | XER-64 er In Progress.                                                                               |

P betyder fase, M betyder milepæl, og E betyder engineering-item.
[Faser og milepæle](PHASES.md) forklarer indholdet.

## Merged på `main`

- [PR #35](https://github.com/Xerrion/particle-foundry/pull/35) blev merged 6. november 2026 ved `a08ee18`.
  Den leverer XER-97. Browseren bruger nu 16 trykiterationer pr. batch i stedet for 8.
  Tre parrede målinger på RTX gav 11,98 % kortere køretid som median.
  Felter og accepteret fremdrift er identiske. Resultatet beviser ikke realtid eller 60 viste FPS.
- [PR #36](https://github.com/Xerrion/particle-foundry/pull/36) blev merged 6. november 2026 ved `1adc382`. Den opdaterer afhængigheder og værktøjer.
- [PR #34](https://github.com/Xerrion/particle-foundry/pull/34) blev merged 24. oktober 2026 ved `5714294`. Brugerfladen bruger nu Svelte og shadcn.

[GPU-evidensen](validation/p1-m3-e08.md) ejer målingerne. [Alle PR'er](https://github.com/Xerrion/particle-foundry/pulls?q=is%3Apr) viser ældre leveringer.
Merged kode, lokale målinger og verificeret drift er tre forskellige stadier.

## Åbent

- [XER-96](https://linear.app/xerrion/issue/XER-96) er In Progress.
  [PR #37](https://github.com/Xerrion/particle-foundry/pull/37) leverer
  [måleprotokollen](validation/p1-m3-e08-qualification.md) for viste billeder,
  simuleringstid, penselrespons og fysisk kvalitet. PR'en er klar til review og er ikke merged.
- [XER-98](https://linear.app/xerrion/issue/XER-98) er i Backlog. Den skal kvalificere realtid og
  60 viste FPS i den begrænsede scene. XER-96 blokerer XER-98.
- [XER-63](https://linear.app/xerrion/issue/XER-63) er In Progress. Den handler om manglende
  trykkonvergens på GPU'en i en vedvarende browserscene.
- [XER-33](https://linear.app/xerrion/issue/XER-33/add-full-supported-thermodynamics-and-phase-closure)
  er In Progress. Den dækker E09: varme, termodynamik og faseskift.
  En [afgrænset Rust-reference](thermodynamics.md) findes. Hele E09 er ikke færdig.

Det valgte GPU-spor og planens rækkefølge er forskellige.
[Fasemanifestet](data/development-phases.json) og [engineering-manifestet](data/engine-migration-work.json)
angiver E09 som næste ufærdige engineering-item. E04 om elektriske kredsløb er planlagt.

## Næste beslutning

Beslut, om PR #37 skal godkendes og merges. XER-98 kan først starte, når XER-96 er afsluttet.
GPU-demoen accepterer i dag kun pensel, når simuleringen er sat på pause.
Den aktive penseltest i XER-98 kræver pensel, mens simuleringen kører.

## Slutmål

Hele det eksisterende spil skal køre på Rust/GPU med 60 viste FPS og simulering i realtid.
Betjeningen skal være hurtig, adfærden fysisk troværdig, og træ og olie skal brænde i et spilbart tempo.
Den begrænsede demo kan ikke afslutte hele migrationen. [Faser og milepæle](PHASES.md) beskriver vejen.

Start fra [håndbogen](README.md). [Restarbejdet](remaining-work.md) og [roadmappen](roadmap.md) beskriver det tekniske arbejde.
[Linear-projektet](https://linear.app/xerrion/project/particle-foundry-move-the-existing-sandbox-to-rustgpu-b424bc2ac381) følger opgaverne.
