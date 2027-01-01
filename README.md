# OmniAi

<p align="center">
  <img src="assets/logo-original.png" alt="Logo OmniAi" width="240" />
</p>

**OmniAi** è una centrale di comando multi-account per servizi AI: un'unica app Windows in cui tenere aperti e organizzati più account [muse.ai](https://muse.ai), più account [Gemini](https://gemini.google.com) e altre AI (ChatGPT, Claude, Perplexity, Grok, Midjourney, ElevenLabs o qualsiasi URL personalizzato), senza gestire finestre e profili browser separati.

Ogni account vive in un **profilo isolato e persistente** (cookie, storage e sessione separati dagli altri), così gli account dello stesso servizio restano collegati contemporaneamente senza scollegarsi a vicenda. L'accesso avviene sulle pagine ufficiali dei servizi dentro i pannelli: OmniAi non salva password.

![Concept dell'interfaccia](assets/concept-art.png)

## Stato: prototipo v0.1

Questa prima versione serve a validare la cosa più importante: **login multipli e isolamento delle sessioni** per Muse e Gemini affiancati in una matrice 2×2.

Già funzionante nel prototipo:

- Barra laterale con account raggruppati per servizio, ricerca e stato di caricamento.
- Matrice a **1, 2 o 4 pannelli**; click su un account per aprirlo nel pannello attivo.
- Aggiunta account da template (Muse, Gemini, ChatGPT, Claude, Perplexity, Grok, Midjourney, ElevenLabs) o URL personalizzato.
- Profili isolati e persistenti: chiudi e riapri l'app, gli account restano collegati.
- Rinomina account (doppio click), eliminazione account con pulizia della sua sessione.
- Controlli per pannello: indietro, avanti, ricarica, apri nel browser esterno, chiudi.
- Popup di login/OAuth in finestra dedicata con la sessione dell'account giusto.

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

L'installer NSIS viene generato in `dist/`. In alternativa, ogni push su `main` avvia la GitHub Action **Build Windows installer**, che produce l'installer come artifact scaricabile.

## Roadmap

1. **Prototipo (ora):** validazione login e isolamento multi-account Muse + Gemini.
2. **MVP:** workspace salvati (insiemi di account + layout), trascinamento account nei pannelli, zoom per pannello, notifiche, installer firmato e release su GitHub.
3. **Fase 2:** compositore prompt unico con invio assistito agli account selezionati, libreria prompt, scorciatoie, tray icon, aggiornamenti automatici.
4. **Fase 3 (eventuale):** connettori API ufficiali per utilizzo/quote dove disponibili.

Il brief completo del progetto è in [docs/PROJECT_BRIEF.md](docs/PROJECT_BRIEF.md).
