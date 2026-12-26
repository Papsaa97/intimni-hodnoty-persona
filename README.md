# Test intimních hodnot a person

Česká webová aplikace pro sebepoznávací test intimních hodnot a preferencí s výstupním reportem inspirovaným vizuálním stylem BlossomUp.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/Papsaa97/intimni-hodnoty-persona)

## O aplikaci

- **5 bipolárních os:**
  1. Přitažlivost a energie partnera (`attraction`)
  2. Rytmus touhy a vzrušivosti (`drive`)
  3. Dynamika vedení a odevzdání (`dominance`)
  4. Míra objevování a hranic (`exploration`)
  5. Emoční propojení a prožitek (`affection`)
- **40 českých tvrzení** na 5bodové Likertově škále (8 položek na osu, vyváženě 4 + 4).
- **12 person** s charakteristikou, hlavními prioritami v intimitě, potenciálními výzvami a praktickými tipy.
- **Výsledkový report:** bipolární pruhy s procenty i slovními pásmy, interaktivní hlubší pohled na osy, postřehy z kombinace os, přehled všech 12 person a čistý **A4 tisk / export do PDF** (`@media print`).
- **100 % soukromí (client-side):** veškeré odpovědi, výpočty i generování reportu běží výhradně lokálně v prohlížeči. Žádná data z testu se neodesílají na server, nepoužívají se cookies ani externí fonty.

> **Upozornění:** Test slouží výhradně pro sebereflexi, inspiraci a edukaci. Nenahrazuje psychologickou, sexuologickou ani lékařskou péči či diagnostiku.

## Lokální spuštění a ověření

```bash
npm install
npm run dev        # vývojový server (http://127.0.0.1:5173)
npm run typecheck  # kontrola TypeScriptu
npm test           # jednotkové a UI testy (Vitest)
npm run build      # produkční build do složky dist/
npm run test:e2e   # E2E testy (Playwright)
```

## Nasazení na Vercel

Repozitář obsahuje připravený `vercel.json` pro framework **Vite**. Stačí kliknout na tlačítko **Deploy with Vercel** výše nebo repozitář naimportovat přes [vercel.com/new](https://vercel.com/new/import?s=https://github.com/Papsaa97/intimni-hodnoty-persona).
