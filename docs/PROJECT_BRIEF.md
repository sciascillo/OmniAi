# OmniAi — brief di progetto

Repository: `sciascillo/OmniAi` — **pubblica**, deciso da Francesco il 2027-01-01 («Repo pubblica, parti dal prototipo»).
Piattaforma: Windows. Tecnologia proposta: Electron.

## Idea riformulata

OmniAi è una **centrale di comando multi-account per servizi AI**: un'unica app Windows in cui Francesco tiene aperti e organizzati più account muse.ai, più account Gemini e altri servizi AI (ChatGPT, Claude, Midjourney, ElevenLabs e URL personalizzati), senza dover gestire finestre e profili browser separati.

Ogni account vive in un **profilo isolato e persistente** (cookie, storage e sessione separati), così gli account dello stesso servizio restano collegati contemporaneamente senza scollegarsi a vicenda. L'accesso avviene sulle pagine ufficiali dei servizi dentro i pannelli; OmniAi non salva password.

## Riferimenti visivi (forniti da Francesco, 2027-01-01)

- `assets/concept-art.png` — concept dell'interfaccia: tema scuro blu notte, barra laterale con account raggruppati per servizio (Muse.ai, Gemini, altre AI), matrice centrale 2×2 di pannelli, pannello destro con broadcast prompt, attività multi-account e utilizzo risorse.
- `assets/logo-original.png` — logo OmniAi: esagono/rete geometrica con gradiente ciano-blu-viola e scritta «OmniAi». Da mantenere intatto; per icona app e tema scuro serviranno derivati (ritaglio simbolo, sfondo trasparente/scuro) senza ridisegnarlo.

## Struttura dell'interfaccia (dal concept, resa realistica)

- **Barra laterale sinistra:** account raggruppati per servizio, con nome, colore, stato e pulsante «Aggiungi account». Click = apri nel pannello attivo; trascina o assegna a uno slot della matrice.
- **Area centrale — Multi-View Matrix:** layout 1, 2 (affiancati o impilati) e 4 pannelli (2×2). Ogni pannello contiene il sito ufficiale del servizio per quell'account, con barra minima: indietro/avanti, ricarica, zoom, apri nel browser esterno, chiudi pannello.
- **Barra superiore:** workspace salvati (insiemi di account + layout), ricerca account, impostazioni.
- **Pannello destro (fase 2):** compositore prompt unico con invio assistito agli account selezionati, libreria prompt, registro attività locale.

## Limiti onesti rispetto al concept

- I pannelli mostrano i **siti veri** dei servizi, non interfacce ricreate: le schermate interne nel concept sono illustrative.
- Il **broadcast prompt** con invio automatico dentro le interfacce web è fragile (i selettori cambiano) e va verificato servizio per servizio; la versione sicura è: scrivi una volta, OmniAi inserisce/copia il testo nei pannelli selezionati e Francesco conferma l'invio. Da decidere insieme.
- **Utilizzo risorse/API e quote** degli account web non sono leggibili in modo affidabile senza API ufficiali: niente numeri inventati. Possibile solo per servizi collegati via API con chiave dell'utente (fase successiva).
- **Login Google/Gemini** dentro un browser incorporato può essere bloccato da Google: è il primo test tecnico del prototipo, prima di costruire il resto.

## Fasi proposte

1. **Prototipo di validazione:** finestra Electron con 2 profili Muse.ai e 2 profili Gemini affiancati; verifica login, persistenza sessioni e isolamento. Se Gemini blocca l'accesso, si valuta l'alternativa prima di proseguire.
2. **MVP:** sidebar con gruppi e aggiunta account (template servizi + URL personalizzato), matrice 1/2/4, workspace salvati, rinomina/colore account, pulizia sessione singolo profilo, installer Windows, repository `sciascillo/OmniAi` con README e release.
3. **Fase 2:** compositore prompt con invio assistito, libreria prompt, scorciatoie, tray icon, aggiornamenti da GitHub Releases, registro attività locale.
4. **Fase 3 (eventuale):** connettori API ufficiali per utilizzo/quote dove disponibili.

## Decisioni aperte per Francesco

- Servizi iniziali oltre Muse e Gemini: nel prototipo sono inclusi come template ChatGPT, Claude, Perplexity, Grok, Midjourney ed ElevenLabs (dal concept); da confermare quali tenere nell'MVP.
- Broadcast prompt: invio assistito con conferma (consigliato) o tentativo di invio automatico?
