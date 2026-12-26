# Hvor er vi nu?

> **Retningen er ændret 26. december 2026.** Udviklingen fortsætter som et Godot-spil til desktop i
> [particle-foundry-godot](https://github.com/Xerrion/particle-foundry-godot) og i Linear-projektet
> [Particle Foundry: Godot](https://linear.app/xerrion/project/particle-foundry-godot-2997687224d6). Det gamle Linear-projekt er annulleret.
> Resten af denne side beskriver GPU-sporet, som det stod 23. december 2026.

**Status kontrolleret 23. december 2026.** Vi er i fase P1: flyt det eksisterende spil til Rust/GPU.
Standardspillet kører stadig på TypeScript-motoren. Den fulde måleserie for GPU-demoen på `/gpu.html`
er endnu ikke dokumenteret.

P betyder fase, M betyder milepæl, og E betyder engineering-item.
[Faser og milepæle](PHASES.md) forklarer indholdet.

## Aktuelt spor

- [XER-64](https://linear.app/xerrion/issue/XER-64) er det valgte spor:
  Få GPU-demoen til at simulere i realtid i browseren.
  I [diagnosen på M5 Pro](validation/e08/2026-12-20-m5-pro-qualification-preflight.md)
  tog ét forsøg 22,6121 sekunder for 60 ticks. De to andre nåede ikke 60 ticks inden tidsgrænsen.
  [Målingen af realtidsmuligheder](validation/e08/2026-12-21-m5-pro-real-time-feasibility.md)
  viser, at hvert af de cirka 15 delskridt pr. tick bruger omkring ti gange sit tidsbudget.
  Justeringer af de nuværende delskridt kan ikke lukke forskellen.
  En [prototype i Rust f64-referencen](validation/e08/2026-12-21-f64-projected-interval.md)
  kører nu med én trykprojektion pr. tick. Den bevarer massen, og hvilende vand bliver i hvile.
  Vand i frit fald falder kortere end den analytiske værdi. GPU-motoren bruger ikke metoden endnu.
  Prototypen ligger på branchen `feat/xer-64-large-step-reference` og er ikke på `main`.
- M3 er den begrænsede GPU-scene i browseren. Manifesterne markerer E07 og E08 som valideret.
  Det dækker ikke målekravene til realtid, vist billedrate og respons i XER-98.
- [XER-96](https://linear.app/xerrion/issue/XER-96) er Done. Den oprindelige måleprotokol blev lagt på
  `main` med [PR #37](https://github.com/Xerrion/particle-foundry/pull/37).
- [XER-98](https://linear.app/xerrion/issue/XER-98) dækker slutkvalificeringen.
  Den begynder først, når browseren opfylder realtidskravene i
  [måleprotokollen](validation/p1-m3-e08-qualification.md).
  Resultater gælder kun for det målte build og den registrerede kombination af værtsmaskine,
  GPU, browser og skærm.
- GPU-demoen accepterer input fra Water-penslen, mens simuleringen kører
  ([PR #40](https://github.com/Xerrion/particle-foundry/pull/40)). Målefunktionerne er på `main`
  efter [PR #41](https://github.com/Xerrion/particle-foundry/pull/41).
- [XER-63](https://linear.app/xerrion/issue/XER-63) er In Progress.
  Sagen dækker trykstabilitet ved længere tids kørsel i browseren.
- [XER-33](https://linear.app/xerrion/issue/XER-33) er In Progress. Den dækker E09: varme, termodynamik og faseskift.
  En [afgrænset Rust-reference](thermodynamics.md) findes. Hele E09 er ikke færdig.

Det valgte GPU-spor og planens rækkefølge er forskellige.
[Fasemanifestet](data/development-phases.json) og [engineering-manifestet](data/engine-migration-work.json)
angiver E09 som næste ufærdige engineering-item. E04 om elektriske kredsløb er planlagt.

## Næste skridt

1. Arbejd først med XER-64. Tilføj en andenordens transporthastighed i f64-referencen,
   og mål derefter fejlen i frit fald og dæmningsbrud igen. Overfør derefter metoden til
   GPU-scenen, og mål den faktiske tid pr. tick på M5 Pro.
2. Kør derefter [browserens måleserie](validation/gpu-benchmark-runbooks.md#stage-1-browser-simulation)
   med GPU-demoens normale simulering og tegning. Hver af de tre korte kørsler skal nå 60 ticks på
   højst ét sekund. Hver af de tre aktive kørsler skal nå mindst 300 ticks og fem sekunders godkendt
   simuleringstid på fem sekunder. Bevar kravene til den fysiske simulering.
3. Klargør først [måleudstyret](validation/gpu-benchmark-runbooks.md#equipment-readiness), når browseren
   opfylder kravene. Slutkvalificeringen måler vist billedrate og fysisk inputrespons med et kalibreret
   kamera og en synkroniseret fysisk USB HID-enhed.

## Slutmål

Hele det eksisterende spil skal køre på Rust/GPU med 60 viste FPS og simulering i realtid.
Betjeningen skal være hurtig, adfærden fysisk troværdig, og træ og olie skal brænde i et spilbart tempo.
Den begrænsede demo kan ikke afslutte hele migrationen.

Leverancer står i [Git-historikken](https://github.com/Xerrion/particle-foundry/pulls?q=is%3Apr+is%3Amerged).
[GPU-evidensen](validation/p1-m3-e08.md) ejer målingerne.
Start fra [håndbogen](README.md). Det annullerede [Linear-projekt](https://linear.app/xerrion/project/particle-foundry-move-the-existing-sandbox-to-rustgpu-b424bc2ac381) viser opgavehistorikken.
