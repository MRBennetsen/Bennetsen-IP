# Bennetsen IP (`ip.bennetsen.dk`)

En hurtig, minimalistisk **Azure Static Web App (SWA)** i klassisk mørkt **Bennetsen-design** (`#0b1120` / `#131c31` / `#3b82f6` / `#10b981`), som har det ene formål at returnere brugerens offentlige IP-adresse — både i browser og i terminal/scripts.

## Endpoints

| Endpoint | Svarformat | Beskrivelse |
| --- | --- | --- |
| `GET /` (browser) | `text/html` | Viser Bennetsen IP-webgrænsefladen med din IP pre-renderet |
| `GET /` (`curl` / CLI) | `text/plain` | Returnerer `<din-ip>` + `\n- Lavet af Bennetsen\n` |
| `GET /raw` | `text/plain` | Returnerer kun `<din-ip>\n` (ideel til bash/PowerShell-scripts) |
| `GET /json` | `application/json` | Returnerer `{ ip, version, credit, service, timestamp }` |
| `GET /text` eller `/plain` | `text/plain` | Tvinger tekstformat (`<din-ip>\n- Lavet af Bennetsen\n`) |

Alle tekst- og JSON-endpoints sender `Access-Control-Allow-Origin: *` samt `Cache-Control: no-store`.

### Eksempler

```bash
# Standard (IP + signatur)
curl -s https://ip.bennetsen.dk
# 87.63.100.42
# - Lavet af Bennetsen

# Kun ren IP til scripts
curl -s https://ip.bennetsen.dk/raw

# JSON
curl -s https://ip.bennetsen.dk/json
```

PowerShell:
```powershell
(Invoke-RestMethod https://ip.bennetsen.dk/raw).Trim()
```

## Lokal udvikling & test

Projektet bruger kun Node.js (v20+) uden eksterne pakker:

```bash
# Synkronisér statisk fallback app/index.html fra api/shared/page.js
npm run sync-html

# Kør unit- og HTTP-integrationstests
npm test

# Start lokal dev-server (http://localhost:4280)
npm run dev
```

Du kan simulere en offentlig IP lokalt med `X-Forwarded-For`:

```bash
curl -s -H "X-Forwarded-For: 87.63.100.42:54321" http://localhost:4280
curl -s -H "X-Forwarded-For: 87.63.100.42:54321" http://localhost:4280/raw
curl -s -H "X-Forwarded-For: 87.63.100.42:54321" http://localhost:4280/json
```

## Deploy til Azure Static Web Apps

1. Opret en **Azure Static Web App** i Azure Portal (forbundet til dette GitHub-repository, eller vælg *Other* og indsæt deployment token).
2. Tilføj deployment token som GitHub Actions secret:
   - Navn: `AZURE_STATIC_WEB_APPS_API_TOKEN`
   - Workflowet ligger i [`.github/workflows/azure-static-web-apps.yml`](.github/workflows/azure-static-web-apps.yml) med `app_location: "app"`, `api_location: "api"` og `skip_app_build: true`.
3. Opsæt custom domain **`ip.bennetsen.dk`**:
   - I Azure Portal under Static Web App → **Custom domains** → **+ Add** → **Custom domain on other DNS**.
   - Indtast `ip.bennetsen.dk`.
   - Opret den viste **CNAME** (peger `ip` på `<din-swa>.azurestaticapps.net`) og **TXT**-valideringspost hos din DNS-udbyder for `bennetsen.dk`.
   - Når valideringen er grøn, udsteder Azure automatisk et gratis TLS-certifikat til `https://ip.bennetsen.dk`.
