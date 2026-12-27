# Voorraad.-server installeren op Proxmox

Deze kleine server doet twee dingen:

1. **Pushmeldingen** — elke ochtend een melding op je gsm als er iets dringend op moet, en meteen een melding bij een bericht van de beheerder. Werkt ook als de app dicht is.
2. **Foto-opslag** (optioneel) — foto's worden als bestand op je server bewaard; de app bewaart enkel de link. Zo blijft de app snel.

Je hebt **geen Docker** nodig: de server draait als gewone dienst in een Debian-container. (Gebruik je toch Docker? Zie helemaal onderaan.)

Voor de meldingen hoeft je server **niet** van buitenaf bereikbaar te zijn (hij stuurt enkel naar buiten). Voor de foto-opslag wel: dat regel je met Tailscale Funnel of een Cloudflare Tunnel (stap 7).

Je hebt het gratis Firebase-abonnement (Spark) nodig, niets meer.

---

## 1. Een container maken in Proxmox

1. Klik in Proxmox rechtsboven op **Create CT**.
2. **General:** hostname `voorraad`, kies een wachtwoord.
3. **Template:** `debian-12-standard` (staat er die niet tussen: klik bij je opslag *local* → **CT Templates → Templates** en download hem eerst).
4. **Disks:** 4 GB · **CPU:** 1 core · **Memory:** 512 MB.
5. **Network:** IPv4 **DHCP**. Klik **Finish**, selecteer de container en klik **Start**.
6. Open **Console** en log in als `root` met je wachtwoord.

## 2. De servicesleutel van Firebase downloaden

1. Ga naar <https://console.firebase.google.com/project/voorraad-7a7b2/settings/serviceaccounts/adminsdk>
2. Klik **Nieuwe privésleutel genereren** → **Sleutel genereren**. Er wordt een `.json`-bestand gedownload.
3. ⚠️ Dit bestand geeft volledige toegang tot je database. Deel het met niemand en zet het nergens online.

## 3. De server installeren

In de console van je container:

```bash
apt update && apt install -y git nano
git clone https://github.com/voorraad/voorraad-app.git
cd voorraad-app
bash server/installeer.sh
```

Het script installeert Node.js, zet de server in `/opt/voorraad-server` en maakt er een **dienst** van die automatisch start (ook na een herstart van Proxmox).

Zet nu de sleutel van stap 2 op zijn plaats:

```bash
nano /opt/voorraad-server/data/service-account.json
```

Open het gedownloade bestand op je computer, kopieer **alles**, plak het in nano (rechtermuisklik of `Ctrl+Shift+V` in de Proxmox-console) en bewaar met `Ctrl+O`, `Enter`, `Ctrl+X`.

## 4. Instellingen

```bash
nano /opt/voorraad-server/.env
```

- `MELDING_UUR` — hoe laat de dagelijkse melding vertrekt, bv. `08:00`
- `CONTACT` — jouw e-mailadres in de vorm `mailto:jij@voorbeeld.be`
- Laat `PUBLIC_URL` voorlopig leeg (dat is voor de foto's, stap 7).

## 5. Starten

```bash
chown voorraad:voorraad /opt/voorraad-server/data/service-account.json
chmod 600 /opt/voorraad-server/data/service-account.json
systemctl restart voorraad
journalctl -u voorraad -f
```

Je ziet o.a. `Voorraad.-server 1.0.0 luistert op poort 8080`. Stop het meekijken met `Ctrl+C` (de server blijft draaien).

Controleer in de app: **Beheerpagina → Instellingen → Server & meldingen** moet **Server online** tonen.

Handige commando's: `systemctl status voorraad` (draait hij?), `systemctl restart voorraad` (herstarten, bv. na een wijziging in `.env`), `journalctl -u voorraad -n 50` (laatste logregels).

## 6. Meldingen aanzetten op je gsm

- **iPhone/iPad:** open de app via het icoon op je **beginscherm** (niet in Safari). Zet je de app er nog niet op: Safari → Deel → *Zet op beginscherm*. Werkt vanaf iOS 16.4.
- Ga naar **Instellingen → Meldingen op dit toestel → Aanzetten** en sta meldingen toe.
- Tik **Testmelding**. Binnen enkele seconden komt er een melding binnen.

Elke gebruiker doet dit zelf, op elk toestel waarop hij meldingen wil. Op de beheerpagina zie je wie ze aan heeft.

> **Strengere Firestore-regels al gepubliceerd?** Plak dan opnieuw het volledige `firestore.rules` uit de repo (er staan regels voor `pushAbonnementen` en `pushTest` bij).

## 7. (Optioneel) Foto-opslag

De app moet je server via **https** kunnen bereiken, ook voor gezinsleden zonder VPN. Twee manieren, zonder poorten open te zetten in je router:

### A. Met Tailscale Funnel (aanbevolen als je Tailscale al gebruikt)

Je krijgt gratis een adres zoals `https://voorraad.tail1234.ts.net`, zonder eigen domeinnaam.

**Eenmalig: de container toegang geven tot Tailscale.** Open de **Shell van je Proxmox-node** (niet van de container) en voeg twee regels toe aan de instellingen van de container. Vervang `105` door het nummer van je container (staat links in de lijst):

```bash
cat >> /etc/pve/lxc/105.conf <<'X'
lxc.cgroup2.devices.allow: c 10:200 rwm
lxc.mount.entry: /dev/net/tun dev/net/tun none bind,create=file
X
pct reboot 105
```

**In de console van de container:**

```bash
curl -fsSL https://tailscale.com/install.sh | sh
tailscale up
```

Open de link die verschijnt en log in met je Tailscale-account. Zet daarna Funnel aan:

```bash
tailscale funnel --bg 8080
```

De eerste keer toont Tailscale een link om **HTTPS en Funnel** in te schakelen voor je tailnet: open die en bevestig, en voer het commando daarna opnieuw uit. Je krijgt je publieke adres te zien (ook later op te vragen met `tailscale funnel status`).

Pas dan `/opt/voorraad-server/.env` aan (zonder `/` op het einde):

```
PUBLIC_URL=https://voorraad.tail1234.ts.net
```

en herstart: `systemctl restart voorraad`.

> Gewoon `tailscale serve` (zonder Funnel) werkt hier **niet**: dan kunnen enkel toestellen die met jouw Tailscale verbonden zijn de foto's zien.

### B. Met een Cloudflare Tunnel

Daarvoor heb je een eigen domeinnaam nodig die bij Cloudflare beheerd wordt (bv. `jouwnaam.be`). Zie **stap 10** voor het volledige stappenplan.

1. Ga in Cloudflare naar **Zero Trust → Networks → Tunnels → Create a tunnel** → kies **Cloudflared**, geef een naam (bv. `voorraad`).
2. Kies als omgeving **Debian, 64-bit** en voer de commando's die Cloudflare toont uit in de console van je container.
3. Bij **Public hostname**: subdomein `fotos`, domein `jouwnaam.be`, service **HTTP** → `localhost:8080`.
4. Zet in `/opt/voorraad-server/.env`: `PUBLIC_URL=https://fotos.jouwnaam.be` en herstart: `systemctl restart voorraad`.

### Daarna

In de app: **Beheerpagina → Instellingen → Server & meldingen** toont nu je foto-adres. Klik daar op **Foto's verhuizen** om de bestaande foto's naar je server te zetten. Test eventueel eerst of `PUBLIC_URL/gezond` (bv. `https://voorraad.tail1234.ts.net/gezond`) opent in je browser.

Heb je al een reverse proxy (bv. Nginx Proxy Manager of Traefik) met https? Laat die dan doorsturen naar poort 8080 van deze container (het IP-adres zie je met `hostname -I`) en zet dat adres in `PUBLIC_URL`; de tunnel heb je dan niet nodig.

## 8. (Optioneel) Dagrapport per mail

De server kan elke dag een rapport mailen met alles wat er gebeurde. Daarvoor heeft hij een mailaccount nodig om mee te versturen. Met Gmail:

1. Zet tweestapsverificatie aan op je Google-account (nodig voor de volgende stap).
2. Ga naar https://myaccount.google.com/apppasswords, maak een app-wachtwoord met als naam `Voorraad` en kopieer de 16 letters.
3. Open de instellingen:
   ```bash
   nano /opt/voorraad-server/.env
   ```
   en voeg onderaan toe (of vul in):
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=jouwadres@gmail.com
   SMTP_PASS=de16letters
   MAIL_VAN=Voorraad. <jouwadres@gmail.com>
   ```
4. Herstart: `systemctl restart voorraad`
5. In de app: **Beheerpagina → App-instellingen → Server & meldingen → Dagrapport per mail**: kies ontvangers en uur, en tik op **Stuur nu een testrapport**.

## 9. (Optioneel) Betalen via Mollie

Hiermee kunnen klanten zelf een pakket kopen in de app (Bancontact, kaart…), daarna loopt het abonnement automatisch via domiciliëring.

1. Maak een account op https://www.mollie.com en vul je gegevens in (ondernemingsnummer, bankrekening). Voor echte betalingen moet Mollie je account goedkeuren; testen kan meteen.
2. Zet in het Mollie-dashboard bij **Betaalmethodes** minstens **Bancontact**, **SEPA-domiciliëring** en **Kaarten** aan (domiciliëring is nodig voor de maandelijkse betalingen).
3. Kopieer bij **Ontwikkelaars → API-sleutels** de **test**-sleutel (begint met `test_`).
4. Je server moet een publiek adres hebben (stap 7, `PUBLIC_URL`), want Mollie meldt elke betaling aan `https://jouw-adres/mollie`.
5. Open de instellingen en vul de sleutel in:
   ```bash
   nano /opt/voorraad-server/.env
   ```
   ```
   MOLLIE_API_KEY=test_xxxxxxxxxxxxxxxx
   ```
   en herstart: `systemctl restart voorraad`
6. In de app: **Beheerpagina → App-instellingen → Pakketten**: geef je pakketten een **bedrag** en vul **Je onderneming** in.
7. Test bij **Instellingen → Mijn pakket** met een testbetaling. Bij **Beheerpagina → Omzet** zie je ze verschijnen.
8. Werkt alles? Vervang de sleutel door de `live_`-sleutel en herstart.

Laat je prijzen, btw-regeling, algemene voorwaarden en privacyverklaring nakijken door een boekhouder voor je echt verkoopt.

## 10. (Optioneel) Je eigen domeinnaam

Met een eigen domeinnaam (bv. `jouwnaam.be`) krijgt alles een vast adres, en je hebt alleen het domein nodig, ongeveer € 10 per jaar. Je server blijft gewoon op je Proxmox draaien.

| Wat | Adres | Waar het draait |
|---|---|---|
| Je server (foto's, meldingen, betalingen) | `https://api.jouwnaam.be` | je Proxmox, via een Cloudflare Tunnel |
| De website | `https://jouwnaam.be` | GitHub Pages (gratis) |
| De app | voorlopig `https://voorraad.github.io/voorraad-app/`, later `https://app.jouwnaam.be` | GitHub Pages |
| E-mail | `info@jouwnaam.be` | doorsturen naar je Gmail, of een kleine mailbox |

### Stap 1. Domein kopen en naar Cloudflare zetten

1. Koop je domein bij een registrar naar keuze (bv. Combell, One.com, Versio, Nomeo). Hosting heb je niet nodig, enkel de domeinnaam.
2. Maak een gratis account op https://dash.cloudflare.com en kies **Add a domain**. Vul je domein in en kies het **Free**-abonnement.
3. Cloudflare toont twee **nameservers** (bv. `anna.ns.cloudflare.com`). Vul die in bij je registrar, bij de instellingen van je domein (vaak "DNS-servers" of "nameservers"). Dat kan tot een paar uur duren; Cloudflare mailt je zodra het actief is.

### Stap 2. Je server bereikbaar maken op `api.jouwnaam.be`

1. In Cloudflare: **Zero Trust → Networks → Tunnels → Create a tunnel** → kies **Cloudflared** en geef een naam (bv. `voorraad`).
2. Kies **Debian, 64-bit** en voer de commando's die Cloudflare toont uit in de **console van je container**. Ze installeren `cloudflared` als service die vanzelf mee opstart.
3. Bij **Public hostname**: subdomein `api`, domein `jouwnaam.be`, type **HTTP**, URL `localhost:8080`. Bewaar.
4. Test in je browser: `https://api.jouwnaam.be/gezond` moet `{"ok":true,…}` tonen.

**Laat Tailscale Funnel voorlopig aanstaan.** Bestaande foto's en betalingen gebruiken nog het oude adres. Beide adressen werken tegelijk.

### Stap 3. De server het nieuwe adres geven

```bash
nano /opt/voorraad-server/.env
```

```
PUBLIC_URL=https://api.jouwnaam.be
```

Herstart: `systemctl restart voorraad`.

Daarna, in de app: **Beheerpagina → App-instellingen → Server & meldingen → Foto's verhuizen**. Daar staat hoeveel foto's nog naar het oude adres wijzen; tik op **Naar het nieuwe adres zetten**.

Gebruik je Mollie al met echte abonnementen? Abonnementen die al liepen, melden betalingen nog aan het oude adres. Laat Tailscale Funnel dan nog aan tot je die abonnementen hebt bijgewerkt (vraag gerust hulp). Bij testbetalingen maakt het niet uit.

Werkt alles een paar dagen? Dan mag Funnel uit: `tailscale funnel reset`.

### Stap 4. E-mail

Mail vanaf je thuisverbinding versturen werkt slecht (belandt in spam), dus je server verstuurt niet zelf. Twee manieren:

- **Gratis:** in Cloudflare **Email → Email Routing**: laat `info@jouwnaam.be` doorsturen naar je Gmail. Je server blijft versturen via Gmail (stap 8).
- **Professioneler:** neem een kleine mailbox bij je registrar of een maildienst. Zet dan in `.env` de SMTP-gegevens van die mailbox en `MAIL_VAN=Voorraad. <info@jouwnaam.be>`, en herstart.

### Stap 5. De website op `jouwnaam.be`

Laat weten welk domein je hebt: de website wordt dan op GitHub Pages gezet met jouw domeinnaam. Je voegt daarvoor in Cloudflare een paar DNS-regels toe die GitHub geeft.

### Later: de app zelf verhuizen naar `app.jouwnaam.be`

Wacht daar even mee. Bij een nieuw adres moet iedereen de app opnieuw op zijn beginscherm zetten en meldingen opnieuw aanzetten. Als het zover is, komt het nieuwe adres in `.env` (`APP_URL` en `ALLOWED_ORIGINS`) en bij Firebase (Authentication → Settings → **Authorized domains**).

## Back-ups

Elke nacht om 03:00 maakt de server een volledige back-up in `/opt/voorraad-server/data/backups` (30 dagen bewaard; aan te passen met `BACKUP_UUR` en `BACKUP_DAGEN` in `.env`). Met een publiek adres (stap 7) kan je ze ook downloaden op de beheerpagina. Terugzetten: **Beheerpagina → App-instellingen → Gegevens → Eén gebruiker terugzetten**.

Tip: maak in Proxmox ook af en toe een back-up van de hele container (Datacenter → Backup).

## Bijwerken naar een nieuwe versie

```bash
cd voorraad-app && git pull && bash server/installeer.sh
```

Je instellingen (`.env`), de sleutels en de foto's blijven staan.

## Problemen

| Wat je ziet | Oplossing |
|---|---|
| `Servicesleutel niet gevonden` in de logs | `/opt/voorraad-server/data/service-account.json` ontbreekt (stap 3). |
| Beheerpagina zegt **Server offline** | `systemctl status voorraad` en `journalctl -u voorraad -n 50`. Klopt de datum/tijd (`date`)? |
| Testmelding komt niet aan op iPhone | App geopend vanaf het beginscherm? Meldingen voor "Voorraad." toegestaan in Instellingen → Meldingen? |
| Testmelding komt niet aan | Zet meldingen in de app uit en terug aan (dan wordt het toestel opnieuw ingeschreven). |
| Tailscale: `failed to connect to local tailscaled` of geen `/dev/net/tun` | De twee regels in `/etc/pve/lxc/<nummer>.conf` ontbreken, of de container is niet herstart (stap 7A). |
| Foto's uploaden lukt niet | Klopt `PUBLIC_URL` (met https, zonder `/` op het einde)? Opent `https://fotos.jouwnaam.be/gezond` in je browser? Staat `https://voorraad.github.io` in `ALLOWED_ORIGINS`? |

De sleutels voor de meldingen (`vapid.json`) en de foto's (`fotos/`) staan in `/opt/voorraad-server/data`. Neem die map mee in je Proxmox-back-up. Verlies je `vapid.json`, dan moet iedereen de meldingen één keer opnieuw aanzetten.

---

## Liever met Docker?

In deze map staan ook een `Dockerfile` en `docker-compose.yml`. Kopieer `.env.voorbeeld` naar `.env`, zet de sleutel in `data/service-account.json` en start met `docker compose up -d --build`. Voor de tunnel: zet `TUNNEL_TOKEN` in `.env` en haal de `#` weg bij `tunnel:` in `docker-compose.yml`; de service in Cloudflare is dan `http://voorraad:8080`.
