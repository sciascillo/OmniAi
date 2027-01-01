# OmniAi

**OmniAi** è una centrale di comando multi-account per servizi AI: un'unica app Windows in cui tenere aperti e organizzati più account [muse.ai](https://muse.ai), più account [Gemini](https://gemini.google.com) e altre AI (ChatGPT, Claude, Perplexity, Grok, Midjourney, ElevenLabs o qualsiasi URL personalizzato), senza gestire finestre e profili browser separati.

Ogni account vive in un **profilo isolato e persistente** (cookie, storage e sessione separati dagli altri), così gli account dello stesso servizio restano collegati contemporaneamente senza scollegarsi a vicenda. L'accesso avviene sulle pagine ufficiali dei servizi dentro i pannelli: OmniAi non salva password.

![Screenshot reale di OmniAi](assets/screenshot.png)

## Stato: prototipo v0.5 — Suno, download in cartella Download, icone gestori e migrazione agenti

Questa prima versione serve a validare la cosa più importante: **login multipli e isolamento delle sessioni** per Muse e Gemini affiancati in una matrice 2×2.

Già funzionante nel prototipo:

- Barra laterale con account raggruppati per servizio, ricerca e stato di caricamento.
- Matrice a **1, 2 o 4 pannelli**; click su un account per aprirlo nel pannello attivo.
- Aggiunta account da template (Muse, Gemini, ChatGPT, Claude, Perplexity, Grok, Midjourney, ElevenLabs) o URL personalizzato.
- Profili isolati e persistenti: chiudi e riapri l'app, gli account restano collegati.
- Rinomina account (doppio click), eliminazione account con pulizia della sua sessione.
- Controlli per pannello: indietro, avanti, ricarica, apri nel browser esterno, chiudi.
- Popup di login/OAuth in finestra dedicata con la sessione dell'account giusto.
- **Icone dei gestori**: Muse, Gemini, ChatGPT, Claude, Perplexity, Grok, Midjourney, ElevenLabs e Suno con la loro icona vera in barra laterale e testata pannello. **Tasto destro sul nome della chat** per scegliere il colore dell'account da palette o selettore personalizzato (vale per icona, nome e pannello).
- **Tasto destro ovunque**: nei pannelli copia, taglia, incolla, copia link/immagine e **«Invia selezione a pannello»** per passare testo da uno spazio all'altro senza uscire da OmniAi.
- **Migrazione agenti**: importa la scheda di un agente (testo, Markdown, SOUL.md, character card JSON), crea il pannello sul servizio di destinazione e incolla il prompt di migrazione generato per ricreare identità, istruzioni e memoria. Export/import del workspace (account, layout, agenti) in JSON per cambiare PC.
- **Download diretti**: tutto ciò che scarichi dai pannelli (audio Suno/ElevenLabs, immagini, file) finisce automaticamente nella cartella **Download** di Windows, senza finestre di salvataggio, con avviso e pulsante per aprire la cartella.
- **Auto-aggiornamento da GitHub Releases**: all'avvio (e dal pulsante "Controlla aggiornamenti") l'app verifica se esiste una versione più recente, la scarica in background e propone il riavvio per installarla.

Limiti noti:

- I pannelli mostrano i **siti ufficiali veri** dei servizi; le schermate interne nel concept sono illustrative.
- Google può bloccare l'accesso da browser incorporati in altre app: il login Gemini è il primo test da superare sul campo.
- Quote e utilizzo risorse degli account web non sono leggibili in modo affidabile: OmniAi non mostra numeri inventati.

## Sviluppo

Requisiti: Node.js 20+.

```bash
npm install
npm start
```

## Build installer Windows

```bash
npm run dist:win
```

L'installer NSIS viene generato in `dist/`. Ogni push su `main` avvia la GitHub Action **Build Windows installer**, che produce l'installer come artifact scaricabile.

## Download e aggiornamenti

Scarica l'installer dall'ultima [GitHub Release](https://github.com/sciascillo/OmniAi/releases/latest) (`OmniAi Setup x.y.z.exe`). Da quel momento l'app si aggiorna da sola: a ogni nuova release su GitHub, OmniAi la rileva, la scarica e propone il riavvio per installarla, senza dover riscaricare manualmente l'installer.

Per pubblicare una nuova versione: aggiorna `version` in `package.json`, fai push su `main` e crea un tag `vX.Y.Z` (o una release con quel tag): la GitHub Action costruisce l'installer e lo pubblica nella release insieme ai metadati `latest.yml` usati dall'auto-updater.

## Roadmap

1. **Prototipo (ora):** validazione login e isolamento multi-account Muse + Gemini.
2. **MVP:** workspace salvati (insiemi di account + layout), trascinamento account nei pannelli, zoom per pannello, notifiche, installer firmato e release su GitHub.
3. **Fase 2:** compositore prompt unico con invio assistito agli account selezionati, libreria prompt, scorciatoie, tray icon.
4. **Fase 3 (eventuale):** connettori API ufficiali per utilizzo/quote dove disponibili.

Il brief completo del progetto è in [docs/PROJECT_BRIEF.md](docs/PROJECT_BRIEF.md).

## Code signing policy

Free code signing provided by SignPath.io, certificate by SignPath Foundation.

OmniAi è software open source con licenza [MIT](LICENSE). Gli installer
Windows delle release ufficiali sono costruiti automaticamente da GitHub
Actions dal codice di questa repository e firmati tramite SignPath
Foundation dopo approvazione manuale del manutentore.

- Autore, revisore e approvatore delle release: **sciascillo**
- Repository e build: https://github.com/sciascillo/OmniAi
- Dettagli e procedura: [`docs/SIGNING.md`](docs/SIGNING.md)

## Licenza

MIT — vedi [`LICENSE`](LICENSE).
