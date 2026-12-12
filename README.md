# Tajski Poker · Nocny Bangkok

[Zagraj w przeglądarce](https://rafalk1987.github.io/tajski_poker/)

Wersja 3.5.0 dla 3 lub 4 graczy. Wybierz od 1 do 50 rozdań i tryb botów (klasyczny, adaptacyjny lub ekspert). Przycisk „Obejrzyj talię” otwiera podgląd kart.

## Publikacja na GitHub Pages

W repozytorium `RafalK1987/tajski_poker` umieść plik `index.html`, pozostałe pliki oraz katalog `assets` obok siebie w katalogu publikowanym przez Pages. Przy publikacji z gałęzi `main` i katalogu `/ (root)` jest to główny katalog repozytorium. Nie dodawaj kolejnego katalogu `tajski_poker` w środku.

## Uruchomienie lokalne

W katalogu z plikiem `index.html` uruchom na Windows `py -m http.server 8000` lub na Linuxie `python3 -m http.server 8000`. Wejdź na http://localhost:8000/ i wybierz trening z botami.

## Gra sieciowa

Na domenie rafalk1987.github.io przycisk „Graj ze znajomymi” przekierowuje do [serwera gry](https://tajski-poker.rafal-klodos-tajski-poker.workers.dev/). Obsługa kont i pokoi wymaga działającego serwera. Ta paczka zawiera wyłącznie klienta przeglądarkowego.
