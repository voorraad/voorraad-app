// Privacyverklaring en algemene voorwaarden. Een sjabloon, ingevuld met de gegevens van je onderneming
// (Beheerpagina → Pakketten → Je onderneming). Laat dit nakijken door een jurist voor je verkoopt.
import { taal } from './i18n.js';

export const BIJGEWERKT = '2026-12-30';

const wie = (b, l) => {
    const naam = b.naam || { nl: '[naam onderneming]', fr: '[nom de l\'entreprise]', en: '[company name]' }[l];
    const extra = [b.adres, b.ondernemingsnummer && ({ nl: 'ondernemingsnummer ', fr: 'numéro d\'entreprise ', en: 'company number ' }[l] + b.ondernemingsnummer)].filter(Boolean).join(', ');
    return { naam, extra, mail: b.email || { nl: '[e-mailadres]', fr: '[adresse e-mail]', en: '[email address]' }[l] };
};

const PRIVACY = {
    nl: (b) => { const w = wie(b, 'nl'); return [
        ['Wie zijn wij?', `Voorraad. is een app van ${w.naam}${w.extra ? ' (' + w.extra + ')' : ''}. Wij zijn verantwoordelijk voor je gegevens. Vragen? Mail naar ${w.mail} of gebruik in de app Instellingen → Vraag of probleem melden.`],
        ['Welke gegevens?', 'Je account (naam, e-mailadres, hoe je inlogt). Wat je in de app zet: je voorraad, lijstjes, recepten, foto\'s, het logboek en je instellingen. Voor meldingen: een code van je toestel. Bij betalen: bedrag, datum, formule en status. Je bankgegevens of kaartnummer zien wij nooit; die blijven bij Mollie. Verder je supportvragen en wanneer je de app laatst gebruikte.'],
        ['Waarom?', 'Om je de app te kunnen leveren (onze overeenkomst met jou). Om onze boekhouding te doen (wettelijke plicht). Om de app veilig te houden en te verbeteren (gerechtvaardigd belang). Meldingen en tipsmails krijg je alleen als je dat wil; je zet ze uit bij Instellingen → Meldingen.'],
        ['Met wie delen we ze?', 'Alleen met wie we nodig hebben om de app te laten werken: Google Firebase (opslag en inloggen), Mollie (betalingen) en onze eigen server in België (foto\'s, meldingen en mails). Zij mogen je gegevens enkel voor ons gebruiken. Bij Google kunnen gegevens ook buiten de EU verwerkt worden, met de standaardcontractbepalingen van de EU. Bij het scannen vragen we enkel de barcode op bij Open Food Facts, nooit je persoonsgegevens. We verkopen je gegevens nooit.'],
        ['Hoelang?', 'Zolang je account bestaat. Verwijder je je account, dan is alles binnen 30 dagen weg, ook uit de back-ups. Betalingsgegevens moeten we wettelijk 7 jaar bewaren.'],
        ['Je rechten', 'Je mag je gegevens inkijken, laten verbeteren of laten wissen, en je mag bezwaar maken. Downloaden en je account verwijderen kan zelf bij Instellingen → Privacy en account. Ben je het niet eens met hoe we met je gegevens omgaan, dan kan je klacht indienen bij de Gegevensbeschermingsautoriteit (www.gegevensbeschermingsautoriteit.be).'],
        ['Cookies', 'Geen reclame- of volgcookies. De app bewaart alleen wat nodig is op je toestel, zoals je login, je taal en je instellingen.'],
        ['Beveiliging', 'Alles verloopt versleuteld (https). Je gegevens zijn enkel zichtbaar voor jou en wie jij uitnodigt. Wachtwoorden bewaren we niet zelf; dat doet Google voor ons.']
    ]; },
    fr: (b) => { const w = wie(b, 'fr'); return [
        ['Qui sommes-nous ?', `Voorraad. est une app de ${w.naam}${w.extra ? ' (' + w.extra + ')' : ''}. Nous sommes responsables de tes données. Une question ? Écris à ${w.mail} ou utilise dans l'app Paramètres → Signaler une question ou un problème.`],
        ['Quelles données ?', 'Ton compte (nom, adresse e-mail, mode de connexion). Ce que tu mets dans l\'app : ton stock, tes listes, recettes, photos, le journal et tes paramètres. Pour les notifications : un code de ton appareil. Pour les paiements : montant, date, formule et statut. Nous ne voyons jamais tes données bancaires ni ton numéro de carte ; elles restent chez Mollie. Et aussi tes questions au support et la dernière fois que tu as utilisé l\'app.'],
        ['Pourquoi ?', 'Pour te fournir l\'app (notre contrat avec toi). Pour notre comptabilité (obligation légale). Pour garder l\'app sûre et l\'améliorer (intérêt légitime). Tu ne reçois des notifications et des e-mails d\'astuces que si tu le veux ; tu les désactives dans Paramètres → Notifications.'],
        ['Avec qui les partageons-nous ?', 'Seulement avec ceux dont nous avons besoin pour faire fonctionner l\'app : Google Firebase (stockage et connexion), Mollie (paiements) et notre propre serveur en Belgique (photos, notifications et e-mails). Ils ne peuvent utiliser tes données que pour nous. Chez Google, des données peuvent aussi être traitées hors de l\'UE, avec les clauses contractuelles types de l\'UE. Pour le scan, nous demandons seulement le code-barres à Open Food Facts, jamais tes données personnelles. Nous ne vendons jamais tes données.'],
        ['Combien de temps ?', 'Aussi longtemps que ton compte existe. Si tu supprimes ton compte, tout disparaît dans les 30 jours, y compris des sauvegardes. Les données de paiement doivent légalement être conservées 7 ans.'],
        ['Tes droits', 'Tu peux consulter tes données, les faire corriger ou effacer, et t\'opposer à leur traitement. Télécharger et supprimer ton compte, tu peux le faire toi-même dans Paramètres → Confidentialité et compte. Si tu n\'es pas d\'accord avec notre façon de traiter tes données, tu peux porter plainte auprès de l\'Autorité de protection des données (www.autoriteprotectiondonnees.be).'],
        ['Cookies', 'Aucun cookie publicitaire ou de suivi. L\'app ne garde sur ton appareil que le nécessaire, comme ta connexion, ta langue et tes paramètres.'],
        ['Sécurité', 'Tout est chiffré (https). Tes données ne sont visibles que par toi et les personnes que tu invites. Nous ne conservons pas nous-mêmes les mots de passe ; Google s\'en charge pour nous.']
    ]; },
    en: (b) => { const w = wie(b, 'en'); return [
        ['Who are we?', `Voorraad. is an app by ${w.naam}${w.extra ? ' (' + w.extra + ')' : ''}. We are responsible for your data. Questions? Email ${w.mail} or use Settings → Report a question or problem in the app.`],
        ['What data?', 'Your account (name, email address, how you sign in). What you put in the app: your stock, lists, recipes, photos, the log and your settings. For notifications: a code for your device. For payments: amount, date, plan and status. We never see your bank details or card number; they stay with Mollie. Also your support questions and when you last used the app.'],
        ['Why?', 'To provide the app to you (our agreement with you). To keep our accounts (legal obligation). To keep the app secure and improve it (legitimate interest). You only get notifications and tips emails if you want them; turn them off in Settings → Notifications.'],
        ['Who do we share it with?', 'Only with those we need to make the app work: Google Firebase (storage and sign-in), Mollie (payments) and our own server in Belgium (photos, notifications and emails). They may only use your data on our behalf. At Google, data may also be processed outside the EU, under the EU standard contractual clauses. When scanning, we only look up the barcode at Open Food Facts, never your personal data. We never sell your data.'],
        ['How long?', 'For as long as your account exists. If you delete your account, everything is gone within 30 days, backups included. We must legally keep payment records for 7 years.'],
        ['Your rights', 'You may view your data, have it corrected or erased, and object to its processing. You can download your data and delete your account yourself in Settings → Privacy & account. If you disagree with how we handle your data, you can lodge a complaint with the Belgian Data Protection Authority (www.dataprotectionauthority.be).'],
        ['Cookies', 'No advertising or tracking cookies. The app only keeps what it needs on your device, such as your sign-in, language and settings.'],
        ['Security', 'Everything is encrypted (https). Your data is only visible to you and the people you invite. We don\'t store passwords ourselves; Google does that for us.']
    ]; }
};

const VOORWAARDEN = {
    nl: (b) => { const w = wie(b, 'nl'); return [
        ['Over deze voorwaarden', `Deze voorwaarden gelden voor wie Voorraad. gebruikt, een app van ${w.naam}${w.extra ? ' (' + w.extra + ')' : ''}. Door een account te maken ga je ermee akkoord.`],
        ['Je account', 'Geef correcte gegevens en houd je wachtwoord voor jezelf. Je bent verantwoordelijk voor wat er met je account gebeurt, en voor wie je uitnodigt om mee te beheren.'],
        ['Formules en betalen', 'Er zijn gratis en betaalde formules; wat erin zit en wat ze kosten, zie je in de app bij Mijn formule. Betalen gebeurt veilig via Mollie. Een abonnement loopt automatisch verder per maand of per jaar, tot je het stopzet. Stopzetten kan altijd bij Mijn formule; je houdt je formule dan tot het einde van de betaalde periode.'],
        ['Bedenktijd', 'Ben je consument, dan mag je binnen 14 dagen na je eerste betaling afzien van je abonnement. Je krijgt je geld terug, min een redelijk deel voor de dagen dat je de betaalde formule al gebruikte. Laat het ons weten via de app of per mail.'],
        ['Proefperiode en codes', 'Een gratis proefperiode of kortingscode geldt zoals in de app vermeld. Na de proefperiode krijg je de gratis formule, tenzij je zelf een betaalde kiest.'],
        ['Netjes gebruiken', 'Gebruik de app niet om anderen lastig te vallen, voor iets wat verboden is, of om de app of de server te kraken of te overbelasten.'],
        ['Beschikbaarheid', 'We doen ons best om de app altijd te laten werken, maar we kunnen niet beloven dat dat zonder onderbreking lukt. Maak af en toe een back-up via Exporteren.'],
        ['Aansprakelijkheid', 'Houdbaarheid, bewaartips, allergenen en voedingswaarden in de app zijn richtwaarden. Kijk altijd op de verpakking en vertrouw op je eigen oordeel. Voor zover de wet het toelaat, zijn we niet aansprakelijk voor onrechtstreekse schade, en is onze aansprakelijkheid beperkt tot wat je de laatste 12 maanden betaalde.'],
        ['Stoppen', 'Je kan je account altijd verwijderen bij Instellingen → Privacy en account. Bij misbruik mogen we een account blokkeren.'],
        ['Wijzigingen', 'Veranderen deze voorwaarden op een belangrijk punt, dan laten we het je vooraf weten in de app.'],
        ['Recht en geschillen', `Het Belgische recht is van toepassing. Is er een probleem, contacteer ons dan eerst via ${w.mail}; samen vinden we meestal een oplossing.`]
    ]; },
    fr: (b) => { const w = wie(b, 'fr'); return [
        ['À propos de ces conditions', `Ces conditions s'appliquent à toute personne qui utilise Voorraad., une app de ${w.naam}${w.extra ? ' (' + w.extra + ')' : ''}. En créant un compte, tu les acceptes.`],
        ['Ton compte', 'Donne des informations correctes et garde ton mot de passe pour toi. Tu es responsable de ce qui se passe avec ton compte, et des personnes que tu invites à gérer avec toi.'],
        ['Formules et paiement', 'Il existe des formules gratuites et payantes ; leur contenu et leur prix sont dans l\'app, dans Ma formule. Le paiement se fait en sécurité via Mollie. Un abonnement se renouvelle automatiquement chaque mois ou chaque année, jusqu\'à ce que tu l\'arrêtes. Tu peux l\'arrêter à tout moment dans Ma formule ; tu gardes alors ta formule jusqu\'à la fin de la période payée.'],
        ['Droit de rétractation', 'Si tu es consommateur, tu peux renoncer à ton abonnement dans les 14 jours suivant ton premier paiement. Tu es remboursé, moins une part raisonnable pour les jours où tu as déjà utilisé la formule payante. Préviens-nous via l\'app ou par e-mail.'],
        ['Essai et codes', 'Une période d\'essai gratuite ou un code promo s\'applique comme indiqué dans l\'app. Après l\'essai, tu reçois la formule gratuite, sauf si tu choisis toi-même une formule payante.'],
        ['Bon usage', 'N\'utilise pas l\'app pour importuner d\'autres personnes, pour quelque chose d\'interdit, ou pour pirater ou surcharger l\'app ou le serveur.'],
        ['Disponibilité', 'Nous faisons de notre mieux pour que l\'app fonctionne toujours, mais nous ne pouvons pas promettre qu\'elle fonctionnera sans interruption. Fais de temps en temps une sauvegarde via Exporter.'],
        ['Responsabilité', 'Les durées de conservation, astuces, allergènes et valeurs nutritionnelles dans l\'app sont indicatifs. Vérifie toujours l\'emballage et fie-toi à ton propre jugement. Dans la mesure permise par la loi, nous ne sommes pas responsables des dommages indirects, et notre responsabilité est limitée à ce que tu as payé au cours des 12 derniers mois.'],
        ['Arrêter', 'Tu peux toujours supprimer ton compte dans Paramètres → Confidentialité et compte. En cas d\'abus, nous pouvons bloquer un compte.'],
        ['Modifications', 'Si ces conditions changent sur un point important, nous te prévenons à l\'avance dans l\'app.'],
        ['Droit et litiges', `Le droit belge s'applique. En cas de problème, contacte-nous d'abord via ${w.mail} ; ensemble, nous trouvons généralement une solution.`]
    ]; },
    en: (b) => { const w = wie(b, 'en'); return [
        ['About these terms', `These terms apply to anyone who uses Voorraad., an app by ${w.naam}${w.extra ? ' (' + w.extra + ')' : ''}. By creating an account you agree to them.`],
        ['Your account', 'Give correct details and keep your password to yourself. You are responsible for what happens with your account, and for who you invite to manage with you.'],
        ['Plans and payment', 'There are free and paid plans; what they include and cost is shown in the app under My plan. Payment is handled securely by Mollie. A subscription renews automatically every month or year until you cancel it. You can cancel at any time under My plan; you then keep your plan until the end of the paid period.'],
        ['Cooling-off period', 'If you are a consumer, you may withdraw from your subscription within 14 days of your first payment. You get your money back, minus a reasonable share for the days you already used the paid plan. Let us know through the app or by email.'],
        ['Trials and codes', 'A free trial or discount code applies as stated in the app. After the trial you get the free plan, unless you choose a paid one yourself.'],
        ['Fair use', 'Don\'t use the app to harass others, for anything illegal, or to hack or overload the app or the server.'],
        ['Availability', 'We do our best to keep the app working at all times, but we can\'t promise it will run without interruption. Make a backup now and then via Export.'],
        ['Liability', 'Shelf lives, storage tips, allergens and nutrition values in the app are guidelines. Always check the packaging and use your own judgement. As far as the law allows, we are not liable for indirect damage, and our liability is limited to what you paid in the last 12 months.'],
        ['Stopping', 'You can always delete your account in Settings → Privacy & account. In case of misuse we may block an account.'],
        ['Changes', 'If these terms change on an important point, we will let you know in the app beforehand.'],
        ['Law and disputes', `Belgian law applies. If there's a problem, please contact us first at ${w.mail}; together we usually find a solution.`]
    ]; }
};

export function juridischeTekst(soort, bedrijf) {
    const bron = soort === 'voorwaarden' ? VOORWAARDEN : PRIVACY;
    return (bron[taal] || bron.nl)(bedrijf || {});
}
