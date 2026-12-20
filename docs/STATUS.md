# Hvor er vi nu?

**Status kontrolleret 20. december 2026.** Vi er i fase P1: flyt det eksisterende spil til Rust/GPU.
Standardspillet kører stadig på TypeScript-motoren. Den fulde måleserie for GPU-demoen på `/gpu.html`
er endnu ikke dokumenteret.

P betyder fase, M betyder milepæl, og E betyder engineering-item.
[Faser og milepæle](PHASES.md) forklarer indholdet.

## Aktuelt spor

- M3 er den begrænsede GPU-scene i browseren. Manifesterne markerer E07 og E08 som valideret.
  Det dækker ikke målekravene til realtid, vist billedrate og respons i XER-98.
- [XER-96](https://linear.app/xerrion/issue/XER-96) er Done. Den oprindelige måleprotokol blev lagt på
  `main` med [PR #37](https://github.com/Xerrion/particle-foundry/pull/37).
- [XER-98](https://linear.app/xerrion/issue/XER-98) står som Done i Linear. Kvalificeringen på hardware
  er endnu ikke dokumenteret. Den [reviderede måleprotokol](validation/p1-m3-e08-qualification.md)
  kræver ikke Windows eller RTX. Resultater gælder kun for den målte kombination af værtsmaskine,
  GPU, browser og skærm.
- GPU-demoen accepterer input fra Water-penslen, mens simuleringen kører
  ([PR #40](https://github.com/Xerrion/particle-foundry/pull/40)). Målefunktionerne er på `main`
  efter [PR #41](https://github.com/Xerrion/particle-foundry/pull/41).
- [XER-64](https://linear.app/xerrion/issue/XER-64) og [XER-63](https://linear.app/xerrion/issue/XER-63) er In Progress.
  De handler om realtid i GPU-scenen og om manglende trykkonvergens i en vedvarende browserscene.
- [XER-33](https://linear.app/xerrion/issue/XER-33) er In Progress. Den dækker E09: varme, termodynamik og faseskift.
  En [afgrænset Rust-reference](thermodynamics.md) findes. Hele E09 er ikke færdig.

Det valgte GPU-spor og planens rækkefølge er forskellige.
[Fasemanifestet](data/development-phases.json) og [engineering-manifestet](data/engine-migration-work.json)
angiver E09 som næste ufærdige engineering-item. E04 om elektriske kredsløb er planlagt.

## Næste skridt

Den fulde måleserie afventer et kalibreret eksternt højhastighedskamera og en fysisk USB HID-enhed
med LED og tidslog. Klargør [måleudstyret](validation/gpu-benchmark-runbooks.md#equipment-readiness).
Dokumentér, hvordan kameraets og browserens tidsstempler knyttes til inputenhedens ur.
Kør derefter hele måleserien på M5 Pro.

## Slutmål

Hele det eksisterende spil skal køre på Rust/GPU med 60 viste FPS og simulering i realtid.
Betjeningen skal være hurtig, adfærden fysisk troværdig, og træ og olie skal brænde i et spilbart tempo.
Den begrænsede demo kan ikke afslutte hele migrationen.

Leverancer står i [Git-historikken](https://github.com/Xerrion/particle-foundry/pulls?q=is%3Apr+is%3Amerged).
[GPU-evidensen](validation/p1-m3-e08.md) ejer målingerne.
Start fra [håndbogen](README.md). [Linear-projektet](https://linear.app/xerrion/project/particle-foundry-move-the-existing-sandbox-to-rustgpu-b424bc2ac381) følger opgaverne.
