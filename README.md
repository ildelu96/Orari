# Wrap Time

👉 **Apri l'app: https://ildelu96.github.io/Orari/**

App web (PWA, installabile sul telefono) per segnare gli orari della giornata di set e inviarli:
produzione, prodotto, location con GPS, data, orari selezionabili (partenza/ritorno hotel, Movie People,
call, pause, wrap, voli…), spese giornaliere (pranzo, cena e altre voci), note.

- Invio rapido del messaggio: WhatsApp, email, copia, altre app
- Cloud su Google Drive: salvataggio automatico e sincronizzazione tra più dispositivi (istruzioni in Impostazioni)
- Google Calendar (evento precompilato)
- Export CSV, riepilogo mensile, backup/ripristino
- Funziona offline; i dati restano sul dispositivo

Basta pubblicare la cartella con GitHub Pages: nessuna build necessaria.

## Sicurezza

- Senza cloud i dati restano nel browser del telefono. Con il cloud vanno in un file privato nella cartella
  nascosta dell'app sul Google Drive dell'utente (permesso `drive.appdata`: l'app non vede gli altri file).
  Il token di accesso dura 1 ora, resta solo sul dispositivo e non finisce nel backup; il ritorno da Google
  è controllato con un codice `state` casuale.
- Altre richieste esterne: solo l'indirizzo dalla posizione GPS (OpenStreetMap Nominatim, quando si tocca il tasto).
- Tutti i testi inseriti vengono mostrati come testo (mai come codice); il ripristino di un backup accetta
  solo i campi previsti con il formato giusto. Content Security Policy: solo script dell'app stessa.
- CSV: un testo che inizia con `= + - @` resta testo e non diventa una formula.
