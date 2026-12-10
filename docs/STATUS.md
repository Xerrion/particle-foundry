# Hvor er vi nu?

**Status kontrolleret 10. december 2026.** Vi er i fase P1: flyt det eksisterende spil til Rust/GPU.
Standardspillet kører stadig på TypeScript-motoren. GPU-demoen på `/gpu.html`
har endnu ingen dokumenteret realtid eller 60 viste FPS.

P betyder fase, M betyder milepæl, og E betyder engineering-item.
[Faser og milepæle](PHASES.md) forklarer indholdet.

## Aktuelt spor

- M3 er den begrænsede GPU-scene i browseren. Manifesterne markerer E07 og E08 som valideret.
  Realtid, billedrate og respons mangler.
- [XER-96](https://linear.app/xerrion/issue/XER-96) er Done. [Måleprotokollen](validation/p1-m3-e08-qualification.md)
  er merged på `main` i [PR #37](https://github.com/Xerrion/particle-foundry/pull/37).
- [XER-98](https://linear.app/xerrion/issue/XER-98) er næste skridt. Den skal kvalificere realtid og
  60 viste FPS i den begrænsede scene. Den er i Backlog.
- [XER-64](https://linear.app/xerrion/issue/XER-64) og [XER-63](https://linear.app/xerrion/issue/XER-63) er In Progress.
  De handler om realtid i GPU-scenen og om manglende trykkonvergens i en vedvarende browserscene.
- [XER-33](https://linear.app/xerrion/issue/XER-33) er In Progress. Den dækker E09: varme, termodynamik og faseskift.
  En [afgrænset Rust-reference](thermodynamics.md) findes. Hele E09 er ikke færdig.

Det valgte GPU-spor og planens rækkefølge er forskellige.
[Fasemanifestet](data/development-phases.json) og [engineering-manifestet](data/engine-migration-work.json)
angiver E09 som næste ufærdige engineering-item. E04 om elektriske kredsløb er planlagt.

## Næste beslutning

Beslut, om XER-98 skal starte nu. GPU-demoen accepterer i dag kun pensel, når simuleringen er sat på pause.
Den aktive penseltest i XER-98 kræver pensel, mens simuleringen kører.

## Slutmål

Hele det eksisterende spil skal køre på Rust/GPU med 60 viste FPS og simulering i realtid.
Betjeningen skal være hurtig, adfærden fysisk troværdig, og træ og olie skal brænde i et spilbart tempo.
Den begrænsede demo kan ikke afslutte hele migrationen.

Leverancer står i [Git-historikken](https://github.com/Xerrion/particle-foundry/pulls?q=is%3Apr+is%3Amerged).
[GPU-evidensen](validation/p1-m3-e08.md) ejer målingerne.
Start fra [håndbogen](README.md). [Linear-projektet](https://linear.app/xerrion/project/particle-foundry-move-the-existing-sandbox-to-rustgpu-b424bc2ac381) følger opgaverne.
