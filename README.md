# TFT Guides

Swipe mellem TFT-setups. Stående: hele guiden. Liggende: tavlen til venstre, items til højre.

- Swipe til siden for næste setup, ☰ for oversigt og søgning (champion, trait, navn)
- Tryk på billedet for at zoome ind dér, tryk igen for at lukke
- Husker sidst viste setup og virker offline (service worker)
- Tilføj til hjemmeskærm for at skifte hurtigt frem og tilbage fra TFT

## Nyt setup

1. Læg billedet i `setups/` (gerne `.webp`)
2. Tilføj en linje i `setups.json`:

```json
{ "id": "navn", "title": "Navn", "image": "setups/navn.webp", "split": 0.49,
  "champions": ["…"], "traits": ["…"], "tags": [], "added": "YYYY-MM-DD" }
```

`split` er hvor billedet deles i liggende visning (0.49 = 49 % nede).
