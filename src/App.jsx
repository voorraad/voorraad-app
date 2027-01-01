import React, { useEffect, useRef, useState } from 'react';
import Icon from './lib/icons.jsx';
import { useStore } from './state/store.jsx';
import { useUi } from './state/ui.jsx';
import { Toast, Button, IconButton, Sheet, metPunt } from './components/ui.jsx';
import { isIos, standalone } from './lib/push.js';
import { authFout } from './lib/authFout.js';
import { t as T, taal, TALEN, kiesTaal } from './lib/i18n.js';
const ICOON_VERSIE = '14'; // verhogen bij een nieuw app-icoon
import { ItemSheet, ConsumeSheet } from './components/items.jsx';
import { UrgentSheet } from './components/Urgent.jsx';
import { RestjeSheet } from './components/Koken.jsx';
import { BatchSheet, MelkSheet } from './components/Extras.jsx';
import { JuridischeLinks } from './pages/meer/Juridisch.jsx';
import { zetAccent } from './lib/accent.js';
import { GedeeldRecept } from './components/Koken15.jsx';
import { tabAan } from './lib/tabs.js';
import ItemForm from './components/ItemForm.jsx';
import AuditSheet from './components/AuditSheet.jsx';
import { ConfirmDialog, PromptDialog, RemoveDialog, MoveSheet, PlanSheet, NewsSheet, Tour } from './components/dialogs.jsx';
import Stock from './pages/Stock.jsx';
import Shopping from './pages/Shopping.jsx';
import Menu from './pages/Menu.jsx';
import More, { subpageTitle } from './pages/More.jsx';
import { UserList } from './pages/meer/Admin.jsx';
import AdminPage from './pages/AdminPage.jsx';
import { AnnouncementBanner, useNewUsers } from './pages/admin/Extra.jsx';
import { MessagePopup } from './components/Berichten.jsx';
import { MemberButton } from './pages/meer/Gezin.jsx';
import { ScanSheet, LabelSheet, PhotoViewer } from './components/media.jsx';
import { APP_VERSION, TYPES, TYPE_BY_ID } from './lib/constants.js';
import { cx, itemStatus, todayKey, tourKey } from './lib/utils.js';

// Opende iemand de app zonder specifieke pagina? Dan sturen we admins naar de beheerpagina.
const OPENED_WITHOUT_PAGE = !(window.location.hash || '').replace(/^#\/?/, '');

export default function App() {
    const { authState, user, me, meLoaded, isAdmin, globalSettings, toast, setToast } = useStore();
    const { route, go } = useUi();
    const redirected = useRef(false);
    useEffect(() => {
        if (authState !== 'in' || redirected.current) return;
        redirected.current = true;
        if (isAdmin && OPENED_WITHOUT_PAGE) go('admin');
    }, [authState, isAdmin]);
    // Vanaf de website: ?lees=privacy of ?lees=voorwaarden
    useEffect(() => {
        if (authState !== 'in') return;
        try { const l = new URLSearchParams(location.search).get('lees'); if (l === 'privacy' || l === 'voorwaarden') go(l === 'privacy' ? 'meer/privacyverklaring' : 'meer/voorwaarden'); } catch (e) { }
    }, [authState]);
    // Eigen accentkleur
    useEffect(() => { if (meLoaded) zetAccent(me.accent || 'teal'); }, [me.accent, meLoaded]);
    useEffect(() => {
        if (me.darkMode === undefined) return;
        document.documentElement.classList.toggle('dark', !!me.darkMode);
        try { localStorage.setItem('voorraad_dark', me.darkMode ? '1' : '0'); } catch (e) { }
    }, [me.darkMode]);

    if (authState === 'loading' || (authState === 'in' && !user)) return <Splash />;
    if (authState === 'out') return <Login />;
    if (me.disabled && !isAdmin) return <Blocked />;
    if (globalSettings.maintenance && !isAdmin) return <Maintenance />;
    if (isAdmin && route.page === 'admin') return (
        <>
            <AdminPage />
            <GlobalSheets />
        </>
    );
    return <Shell />;
}

function Shell() {
    const store = useStore();
    const { user, me, meLoaded, isAdmin, canSee, shopping, items, typeOf, toast, setToast, accounts, ownerId, isOwnAccount, actions, dataLoaded, globalSettings } = store;
    const ui = useUi();
    const { route, go, openForm, setShowTour, setShowNews } = ui;
    const [newUsers] = useNewUsers();
    const types = store.types;
    const menuTabs = [canSee('weekmenu') && 'week', canSee('recepten') && 'recepten'].filter(Boolean);
    const PAGES = ['voorraad', ...(canSee('lijst') ? ['lijst'] : []), 'meer', ...(menuTabs.length ? ['menu'] : [])];
    const canAdd = canSee('toevoegen');
    const page = PAGES.includes(route.page) ? route.page : 'voorraad';
    const stockType = types.some(t => t.id === route.sub) ? route.sub : 'vriezer';
    const menuTab = menuTabs.includes(route.sub) ? route.sub : menuTabs[0];
    const activeKey = page === 'voorraad' ? 'voorraad/' + stockType : page === 'menu' ? 'menu/' + menuTab : page;
    const [drawer, setDrawer] = useState(false);
    const [adminOpen, setAdminOpen] = useState(false);
    const onMenu = page === 'menu'; // weekmenu en recepten: zonder voorraad-knoppen
    useEffect(() => { setDrawer(false); }, [route.page, route.sub]);
    // Link van een etiket (#/p/<productId>): product openen zodra de voorraad geladen is.
    useEffect(() => {
        if (route.page !== 'p' || !route.sub || !dataLoaded) return;
        const it = items.find(i => i.id === route.sub);
        if (it) {
            go('voorraad/' + typeOf(it)); ui.openItem(it.id);
            // iPhone opent een QR-code altijd in Safari, nooit in de app op het beginscherm: één keer uitleggen.
            let seen = false; try { seen = localStorage.getItem('tipQrIos') === '1'; localStorage.setItem('tipQrIos', '1'); } catch (e) {}
            if (isIos() && !standalone() && !seen) setTimeout(() => ui.confirm({ title: T("Tip voor iPhone"), message: T("Een QR-code die je met de camera scant, opent op iPhone altijd in Safari. Scan etiketten liever met de scanknop in de app (of houd het app-icoon ingedrukt → Scannen), dan blijf je in de app."), confirmLabel: T("Begrepen"), hideCancel: true }), 800);
        }
        else { go('voorraad'); actions.notify(T("Dit product staat niet (meer) in deze voorraad."), 'error'); }
    }, [route.page, route.sub, dataLoaded]);
    // Gedeeld recept (#/recept/<code>): tonen boven de receptenpagina
    const [gedeeld, setGedeeld] = useState(null);
    useEffect(() => { if (route.page === 'recept' && route.sub) { setGedeeld(route.sub); go('menu/recepten'); } }, [route.page, route.sub]);
    // Pushmelding 'verlopen / vervalt binnenkort' (#/eerst/<groep>): volledige lijst openen.
    useEffect(() => {
        if (route.page !== 'eerst') return;
        go('voorraad/vriezer');
        ui.openUrgent(route.sub || true);
    }, [route.page, route.sub]);
    // Snelkoppeling van het beginscherm: ?actie=scan | nieuw | eerst
    const actieDone = useRef(false);
    useEffect(() => {
        if (actieDone.current || !dataLoaded) return;
        const q = new URLSearchParams(location.search), a = q.get('actie');
        if (!a) return;
        actieDone.current = true;
        history.replaceState(null, '', location.pathname + location.hash);
        if (a === 'scan' && canSee('scan')) ui.openScan({});
        else if (a === 'nieuw' && canSee('toevoegen')) openForm({ type: 'vriezer', nonce: Date.now() });
        else if (a === 'eerst') { go('voorraad/vriezer'); ui.openUrgent(); }
        else if (a === 'restje' && canSee('toevoegen')) { go('voorraad/frig'); ui.openRestje(); }
    }, [dataLoaded]);
    const [switcher, setSwitcher] = useState(false);
    const openCount = shopping.filter(s => !s.checked).length;

    // Rondleiding voor nieuwe gebruikers, daarna eenmalig "wat is er nieuw" bij een nieuwe versie.
    const checked = useRef(false);
    useEffect(() => {
        if (checked.current || !dataLoaded || !meLoaded || !globalSettings.onboardingLoaded || !globalSettings.tourLoaded) return;
        checked.current = true;
        if (store.als) return; // beheerder kijkt mee: geen rondleiding of 'wat is er nieuw' die iets bij de gebruiker zou aanpassen
        const seenVersion = localStorage.getItem('app_version');
        if (globalSettings.onboardingActive && !me.tourDisabled && me.hasSeenTutorial !== true) setShowTour(true);
        else if (seenVersion && seenVersion !== APP_VERSION) setShowNews(true);
        else if (globalSettings.onboardingActive && !me.tourDisabled) {
            // Rondleiding al gezien: enkel stappen die de beheerder klaarzette of die nieuw zijn.
            const zichtbaar = (globalSettings.tourSteps || []).filter(s => !s.recht || canSee(s.recht)).map(tourKey);
            const klaar = (Array.isArray(me.tourTonen) ? me.tourTonen : []).filter(k => zichtbaar.includes(k));
            if (klaar.length) setShowTour({ keys: klaar });
            else if (!Array.isArray(me.tourGezien)) actions.setMine({ tourGezien: zichtbaar }); // vertrekpunt voor wie de rondleiding vroeger al zag
            else if (globalSettings.tourNieuweTonen !== false) {
                const nieuw = zichtbaar.filter(k => !me.tourGezien.includes(k));
                if (nieuw.length) setShowTour({ keys: nieuw, nieuw: true });
            }
        }
        localStorage.setItem('app_version', APP_VERSION);
        // iPhone ververst het icoon op het beginscherm nooit zelf: wie de app al had, krijgt één keer uitleg.
        // (Een nieuw toegevoegde app begint met lege opslag en heeft het nieuwe icoon al.)
        if (seenVersion && localStorage.getItem('icoon_versie') !== ICOON_VERSIE && isIos() && standalone())
            setTimeout(() => ui.confirm({ title: T("Nieuw app-icoon"), message: T("Je iPhone toont nog het oude icoon; dat kan de app niet zelf vervangen. Wil je het nieuwe? Houd het icoon ingedrukt → App verwijderen → Verwijder van beginscherm. Open daarna de app in Safari → Deel → Zet op beginscherm. Je gegevens blijven gewoon bewaard."), confirmLabel: T("Begrepen"), hideCancel: true }), 1500);
        localStorage.setItem('icoon_versie', ICOON_VERSIE);
    }, [dataLoaded, meLoaded, globalSettings.onboardingLoaded]);

    // Browsermelding (max. 1× per dag) wanneer er producten verlopen zijn.
    useEffect(() => {
        if (!dataLoaded || me.notificationsEnabled === false || store.opVakantie || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
        const urgent = items.filter(i => ['expired', 'veryold'].includes(itemStatus(i, typeOf(i)).level));
        const key = 'gemeld_' + todayKey();
        if (!urgent.length || localStorage.getItem(key)) return;
        const title = urgent.length === 1 ? '1 product moet dringend op' : `${urgent.length} producten moeten dringend op`;
        const body = urgent.slice(0, 5).map(i => i.naam).join(', ') + (urgent.length > 5 ? '…' : '');
        const opts = { body, icon: './icon_192x192.png?v=14', badge: './icon_192x192.png?v=14', tag: 'voorraad-alerts' };
        (navigator.serviceWorker ? navigator.serviceWorker.ready.then(r => r.showNotification(title, opts)) : Promise.reject())
            .catch(() => { try { new Notification(title, opts); } catch (e) { } });
        localStorage.setItem(key, '1');
    }, [dataLoaded, items.length]);

    const openAdd = () => openForm({ type: page === 'voorraad' ? stockType : 'vriezer', nonce: Date.now() });

    const sub = page === 'meer' && subpageTitle(route.sub);
    const title = sub || (page === 'voorraad' ? TYPE_BY_ID[stockType].label : page === 'lijst' ? T("Boodschappen") : page === 'menu' ? (menuTab === 'week' ? T("Weekmenu") : T("Recepten")) : T("Instellingen"));
    const ownerAcc = accounts.find(a => a.id === ownerId);
    const counts = Object.fromEntries(types.map(t => [t.id, items.filter(i => typeOf(i) === t.id).length]));

    // Onderste balk: de voorraadtypes + boodschappen, met de + in het midden.
    // Tabbladen onderaan: alle soorten voorraad die je mag zien en aanzette (ook medicijnkast, huishouden… naast Stock), dan het lijstje.
    // Bij veel tabbladen tonen we de korte naam, zodat alles op één rij past.
    // Extra soorten als tabblad: als het recht aanstaat én de gebruiker het niet zelf uitzette (Instellingen → Soorten voorraad).
    // Elk tabblad kan de gebruiker (of de beheerder voor hem) apart uit de balk halen: Instellingen → Tabbladen onderaan.
    const verborgenTabs = me.verborgenTabs || [];
    const tabTypes = types.filter(t => (!t.extra || canSee('extraTabs')) && tabAan(me, t.id));
    const lijstTab = canSee('lijst') && !verborgenTabs.includes('lijst');
    const veelTabs = tabTypes.length + (lijstTab ? 1 : 0) > 4;
    const bottom = [...tabTypes.map(t => ({ key: 'voorraad/' + t.id, label: veelTabs ? t.short : t.label, icon: t.icon })), ...(lijstTab ? [{ key: 'lijst', label: T("Lijst"), icon: 'Cart', badge: openCount }] : [])];
    // 6 tabbladen: kleiner. 7 of meer: enkel icoontjes, met de naam onder het tabblad waar je bent.
    const dicht = bottom.length > 5 ? (bottom.length > 6 ? 'iconen' : 'klein') : '';
    const mid = Math.ceil(bottom.length / 2);

    const menuList = (
        <NavMenu activeKey={activeKey} types={types} counts={counts} menuTabs={menuTabs} openCount={openCount}
            onSwitch={accounts.length > 1 ? () => setSwitcher(true) : null} ownerAcc={ownerAcc} isOwn={isOwnAccount} />
    );

    return (
        <div className="min-h-dvh">
            {store.als && <AlsBalk />}
            <BevestigBalk />
            {/* Hamburgermenu */}
            {drawer && (
                <div className="fixed inset-0 z-50 print:hidden" role="dialog" aria-modal="true" aria-label={T("Menu")}>
                    <div className="absolute inset-0 bg-stone-900/40 anim-fade" onClick={() => setDrawer(false)} />
                    <div className="absolute inset-y-0 left-0 w-[82%] max-w-xs bg-white dark:bg-stone-900 shadow-2xl flex flex-col anim-drawer pt-[env(safe-area-inset-top)]">
                        <div className="flex items-center justify-between px-5 h-14"><Logo small /><IconButton icon="X" label={T("Menu sluiten")} onClick={() => setDrawer(false)} className="-mr-2" /></div>
                        {menuList}
                    </div>
                </div>
            )}

            {/* Kopbalk */}
            <header className="sticky top-0 z-30 bg-stone-50/85 dark:bg-stone-950/85 backdrop-blur-md print:hidden pt-[env(safe-area-inset-top)]">
                <div className={cx('mx-auto px-4 h-14 flex items-center gap-2', 'max-w-7xl')}>
                    {sub ? <IconButton icon="ChevronLeft" label={T("Terug")} onClick={() => go('meer')} className="-ml-2" />
                        : <IconButton icon="Menu" label={T("Menu openen")} onClick={() => setDrawer(true)} className="-ml-2" />}
                    <h1 className={cx('text-xl font-bold text-stone-900 dark:text-white truncate', (page === 'voorraad' || page === 'lijst') && !sub && 'lg:hidden')}>{metPunt(title)}</h1>
                    {(page === 'voorraad' || page === 'lijst') && !sub && <span className="hidden lg:block"><Logo small /></span>}
                    {!onMenu && <nav className="hidden lg:flex items-center gap-1 ml-6">
                        {bottom.map(n => (
                            <a key={n.key} href={'#/' + n.key} className={cx('relative flex items-center gap-2 h-10 px-3.5 rounded-xl text-sm font-semibold transition-colors',
                                activeKey === n.key ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200' : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800')}>
                                <Icon name={n.icon} size={18} />{n.key === 'lijst' ? T("Boodschappen") : n.label}
                                {n.badge > 0 && <span className="text-[11px] font-bold bg-teal-600 text-white rounded-full px-1.5">{n.badge}</span>}
                            </a>
                        ))}
                    </nav>}
                    <div className="flex-1" />
                    <MemberButton />
                    {accounts.length > 1 && <AccountButton acc={ownerAcc} isOwn={isOwnAccount} compact onClick={() => setSwitcher(true)} />}
                    
                    {isAdmin && (
                        <button type="button" onClick={() => setAdminOpen(true)} aria-label={T("Admin: gebruikers wisselen")} title={T("Admin: gebruikers, rechten en dashboard")}
                            className={cx('relative h-9 px-2.5 rounded-xl flex items-center gap-1.5 text-sm font-semibold transition-colors',
                                isOwnAccount ? 'bg-purple-100 text-purple-700 hover:bg-purple-200 dark:bg-purple-900/40 dark:text-purple-200' : 'bg-purple-600 text-white hover:bg-purple-700')}>
                            <Icon name="Users" size={17} /><span className="hidden sm:inline">{T("Admin")}</span>
                            {newUsers.length > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-stone-50 dark:ring-stone-950" title={T("Nieuwe gebruikers")}>{newUsers.length}</span>}
                        </button>
                    )}
                    {me.showHelpButton && <IconButton icon="Help" label={T("Rondleiding")} onClick={() => setShowTour(true)} className="text-red-500" />}
                </div>
            </header>

            <main className={cx('mx-auto px-4 pt-2 lg:pb-12 max-w-7xl', onMenu ? 'pb-12' : 'pb-32')}>
                <div className="empty:hidden mb-3"><AnnouncementBanner /></div>
                <MessagePopup />
                {page === 'voorraad' && <Stock />}
                {page === 'lijst' && <Shopping />}
                {page === 'menu' && <Menu />}
                {page === 'meer' && <More />}
            </main>

            {/* Zwevende + (computer) */}
            {!onMenu && canAdd && <button type="button" onClick={openAdd} aria-label={T("Product toevoegen")} title={T("Product toevoegen")}
                className="hidden lg:flex fixed bottom-8 right-8 z-40 w-16 h-16 rounded-full bg-teal-600 hover:bg-teal-700 active:scale-95 text-white shadow-xl shadow-teal-600/30 items-center justify-center transition print:hidden">
                <Icon name="Plus" size={30} strokeWidth={2.5} />
            </button>}

            {/* Onderste navigatie (gsm) */}
            {!onMenu && <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 pb-[env(safe-area-inset-bottom)] print:hidden">
                <div className="max-w-md mx-auto grid h-16 items-center" style={{ gridTemplateColumns: `repeat(${bottom.length + (canAdd ? 1 : 0)}, minmax(0, 1fr))` }}>
                    {bottom.slice(0, mid).map(n => <NavBtn key={n.key} n={n} active={activeKey === n.key} dicht={dicht} />)}
                    {canAdd && <div className="flex justify-center">
                        <button type="button" onClick={openAdd} aria-label={T("Product toevoegen")} className="w-14 h-14 -mt-7 rounded-full bg-teal-600 hover:bg-teal-700 active:scale-95 text-white shadow-lg shadow-teal-600/30 flex items-center justify-center ring-4 ring-stone-50 dark:ring-stone-950 transition">
                            <Icon name="Plus" size={28} strokeWidth={2.5} />
                        </button>
                    </div>}
                    {bottom.slice(mid).map(n => <NavBtn key={n.key} n={n} active={activeKey === n.key} dicht={dicht} />)}
                </div>
            </nav>}

            {switcher && <AccountSwitcher onClose={() => setSwitcher(false)} />}
            {isAdmin && (
                <Sheet open={adminOpen} onClose={() => setAdminOpen(false)} size="lg" title={T("Admin")}
                    subtitle={isOwnAccount ? T("Je bekijkt je eigen voorraad") : T("Je bekijkt de voorraad van {0}", (ownerAcc && ownerAcc.label) || 'een andere gebruiker')}>
                    {!isOwnAccount && <Button variant="secondary" icon="Home" block className="mb-3" onClick={() => { actions.switchAccount(user.uid); setAdminOpen(false); }}>{T("Terug naar mijn eigen voorraad")}</Button>}
                    <Button variant="soft" icon="Lock" block className="mb-3" onClick={() => { setAdminOpen(false); go('admin'); }}>{T("Naar de volledige beheerpagina")}</Button>
                    <UserList onNavigate={() => setAdminOpen(false)} />
                </Sheet>
            )}

            <GlobalSheets />
            {gedeeld && <GedeeldRecept code={gedeeld} onClose={() => setGedeeld(null)} />}
        </div>
    );
}

// Alle pop-ups/sheets die zowel in de app als op de beheerpagina gebruikt worden.
function GlobalSheets() {
    const { toast, setToast } = useStore();
    return (
        <>
            <ItemSheet />
            <AuditSheet />
            <ItemForm />
            <ConsumeSheet />
            <RemoveDialog />
            <MoveSheet />
            <PlanSheet />
            <NewsSheet />
            <Tour />
            <PromptDialog />
            <ScanSheet />
            <LabelSheet />
            <PhotoViewer />
            <UrgentSheet />
            <RestjeSheet />
            <BatchSheet />
            <MelkSheet />
            <ConfirmDialog />
            <Toast toast={toast} onClose={() => setToast(null)} />
        </>
    );
}

function NavBtn({ n, active, dicht }) {
    return (
        <a href={'#/' + n.key} aria-label={n.label} className={cx('relative min-w-0 flex flex-col items-center justify-center gap-0.5 h-full font-semibold', dicht ? 'text-[10px]' : 'text-[11px]', active ? 'text-teal-700 dark:text-teal-300' : 'text-stone-400 dark:text-stone-500')}>
            <span className={cx('h-7 rounded-full flex items-center justify-center transition-colors', dicht ? 'w-10' : 'w-12', active && 'bg-teal-50 dark:bg-teal-950/60')}><Icon name={n.icon} size={dicht ? 20 : 21} /></span>
            {dicht === 'iconen'
                ? (active ? <span className="whitespace-nowrap">{n.label}</span> : <span className="h-[15px]" aria-hidden="true" />)
                : <span className="max-w-full truncate px-0.5">{n.label}</span>}
            {n.badge > 0 && <span className="absolute top-1.5 left-1/2 ml-2 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">{n.badge > 99 ? '99+' : n.badge}</span>}
        </a>
    );
}

// Inhoud van het hamburgermenu (gsm) en de zijbalk (groot scherm).
function NavMenu({ activeKey, types, counts, menuTabs, openCount, onSwitch, ownerAcc, isOwn }) {
    const { user, me, actions, isAdmin, canSee } = useStore();
    const { setShowNews } = useUi();
    const Item = ({ k, icon, label, right }) => (
        <a href={'#/' + k} className={cx('flex items-center gap-3 h-11 px-3 rounded-xl font-medium transition-colors',
            activeKey === k ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200' : 'text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800')}>
            <Icon name={icon} size={20} className="flex-shrink-0" /><span className="flex-1 truncate">{label}</span>{right}
        </a>
    );
    const Head = ({ children }) => <p className="px-3 pt-4 pb-1 text-[11px] font-semibold uppercase tracking-wide text-stone-400">{children}</p>;
    const count = (n) => n > 0 ? <span className="text-xs text-stone-400 tabular-nums">{n}</span> : null;
    return (
        <>
            <nav className="px-3 flex-1 overflow-y-auto overscroll-contain">
                {onSwitch && <div className="pb-2"><AccountButton acc={ownerAcc} isOwn={isOwn} onClick={onSwitch} /></div>}
                <Head>{T("Voorraad")}</Head>
                {types.map(t => <Item key={t.id} k={'voorraad/' + t.id} icon={t.icon} label={t.label} right={count(counts[t.id])} />)}
                {canSee('lijst') && <Item k="lijst" icon="Cart" label={T("Boodschappen")} right={openCount > 0 ? <span className="text-xs font-bold bg-teal-600 text-white rounded-full px-2 py-0.5">{openCount}</span> : null} />}
                {menuTabs.length > 0 && <Head>{T("Koken")}</Head>}
                {menuTabs.includes('week') && <Item k="menu/week" icon="Calendar" label={T("Weekmenu")} />}
                {menuTabs.includes('recepten') && <Item k="menu/recepten" icon="Book" label={T("Recepten")} />}
                <Head>{T("Meer")}</Head>
                {canSee('stats') && <Item k="meer/statistieken" icon="Chart" label={T("Statistieken")} />}
                {canSee('gered') && <Item k="meer/gered" icon="Trophy" label={T("Bespaard & badges")} />}
                {canSee('budget') && <Item k="meer/budget" icon="Wallet" label={T("Budget")} />}
                {canSee('bewaargids') && <Item k="meer/bewaargids" icon="Leaf" label={T("Bewaargids")} />}
                {canSee('seizoen') && <Item k="meer/seizoen" icon="Leaf" label={T("Seizoenskalender")} />}
                {canSee('jaaroverzicht') && <Item k="meer/jaaroverzicht" icon="Calendar" label={T("Jaaroverzicht")} />}
                {canSee('delen') && <Item k="meer/delen" icon="Users" label={T("Delen")} />}
                <Item k="meer" icon="Settings" label={T("Instellingen")} />
                {isAdmin && <Item k="admin" icon="Lock" label={T("Beheerpagina")} />}
                <button type="button" onClick={() => setShowNews(true)} className="w-full flex items-center gap-3 h-11 px-3 rounded-xl font-medium text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800">
                    <Icon name="Sparkles" size={20} />{T("Wat is er nieuw")}
                </button>
            </nav>
            <div className="p-3 border-t border-stone-100 dark:border-stone-800 flex items-center gap-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <Avatar user={user} />
                <div className="min-w-0 flex-1"><p className="text-sm font-semibold truncate">{user.displayName || user.email}</p><p className="text-xs text-stone-400 truncate">{user.email}</p></div>
                <IconButton icon={me.darkMode ? 'Sun' : 'Moon'} label={T("Thema wisselen")} onClick={actions.toggleDark} />
                <IconButton icon="LogOut" label={T("Uitloggen")} className="hover:text-red-600" onClick={actions.logout} />
            </div>
        </>
    );
}

function AccountButton({ acc, isOwn, onClick, compact }) {
    return (
        <button type="button" onClick={onClick} className={cx('flex items-center gap-2 rounded-xl text-left transition-colors', compact ? 'h-9 px-2.5 max-w-[10rem]' : 'w-full h-12 px-3',
            isOwn ? 'bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700' : 'bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-900/40 dark:text-amber-200')}>
            <Icon name={isOwn ? 'Home' : 'Users'} size={16} className="flex-shrink-0" />
            <span className="text-sm font-semibold truncate flex-1">{compact ? (isOwn ? T("Mijn") : (acc && acc.label || '').split('@')[0]) : (acc ? acc.label : T("Mijn voorraad"))}</span>
            <Icon name="ChevronDown" size={14} className="flex-shrink-0 opacity-60" />
        </button>
    );
}

function AccountSwitcher({ onClose }) {
    const { accounts, ownerId, user, actions } = useStore();
    return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true">
            <div className="absolute inset-0 bg-stone-900/40" onClick={onClose} />
            <div className="relative w-full sm:max-w-sm bg-white dark:bg-stone-900 rounded-t-3xl sm:rounded-2xl p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] anim-sheet">
                <p className="px-3 pt-2 pb-2 font-bold">{T("Welke voorraad?")}</p>
                {accounts.map(a => (
                    <button key={a.id} type="button" onClick={() => { if (a.id !== ownerId) actions.switchAccount(a.id); onClose(); }}
                        className={cx('w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left', a.id === ownerId ? 'bg-teal-50 dark:bg-teal-950/50' : 'hover:bg-stone-50 dark:hover:bg-stone-800')}>
                        <Icon name={a.id === user.uid ? 'Home' : 'Users'} size={18} className="text-stone-500" />
                        <span className="flex-1 min-w-0"><span className="block font-medium truncate">{a.label}</span>{a.id !== user.uid && <span className="block text-xs text-stone-400">{a.viaAdmin ? T("via admin") : T("gedeeld met jou")}</span>}</span>
                        {a.id === ownerId && <Icon name="Check" size={18} className="text-teal-600" />}
                    </button>
                ))}
            </div>
        </div>
    );
}

export function Logo({ small }) {
    return (
        <span className={cx('font-extrabold tracking-tight text-stone-900 dark:text-white flex items-center gap-2', small ? 'text-lg' : 'text-xl')}>
            <img src="./icon_logo_96.png?v=14" alt="" className={cx('rounded-lg ring-1 ring-stone-200', small ? 'w-7 h-7' : 'w-8 h-8')} />
            Voorraad<span className="text-teal-600 -ml-2">.</span>
        </span>
    );
}

function Avatar({ user }) {
    return user.photoURL
        ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
        : <span className="w-9 h-9 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-900 dark:text-teal-200 flex items-center justify-center font-bold flex-shrink-0">{(user.displayName || user.email || '?')[0].toUpperCase()}</span>;
}

function CenterCard({ children }) {
    return (
        <div className="min-h-dvh flex items-center justify-center p-6 bg-stone-50 dark:bg-stone-950">
            <div className="w-full max-w-sm text-center">{children}</div>
        </div>
    );
}

function Splash() {
    return (
        <div className="min-h-dvh flex items-center justify-center bg-stone-50 dark:bg-stone-950">
            <img src="./icon_192x192.png?v=14" alt={T("Voorraad. wordt geladen")} className="w-16 h-16 rounded-2xl animate-pulse" />
        </div>
    );
}

function Login() {
    const { actions, globalSettings } = useStore();
    // Vanaf de website: ?start=nieuw opent meteen 'Account maken', ?start=in het inlogformulier.
    const [modus, setModus] = useState(() => { try { const s = new URLSearchParams(location.search).get('start'); return s === 'nieuw' || s === 'in' ? s : null; } catch (e) { return null; } }); // null | 'in' | 'nieuw' | 'vergeten'
    const [naam, setNaam] = useState('');
    const [email, setEmail] = useState('');
    const [pw, setPw] = useState('');
    const [busy, setBusy] = useState(false);
    const [fout, setFout] = useState('');
    const [info, setInfo] = useState('');
    const doe = async (fn) => { setBusy(true); setFout(''); setInfo(''); try { await fn(); } catch (e) { setFout(authFout(e)); } setBusy(false); };
    const submit = (e) => {
        e.preventDefault();
        if (modus === 'in') doe(() => actions.loginEmail(email, pw));
        else if (modus === 'nieuw') { if (pw.length < 8) { setFout(T("Kies een wachtwoord van minstens 8 tekens.")); return; } doe(() => actions.registreer(naam, email, pw)); }
        else if (modus === 'vergeten') doe(async () => { await actions.wachtwoordVergeten(email); setInfo(T("Als er een account met dit adres bestaat, krijg je zo een mail om een nieuw wachtwoord te kiezen. Kijk ook in je spam.")); });
    };
    const veld = 'w-full h-12 px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 outline-none focus:border-teal-500 text-[15px]';
    const knop = 'w-full h-12 rounded-xl bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 font-semibold flex items-center justify-center gap-3 shadow-sm hover:shadow';
    return (
        <CenterCard>
            <div className="flex justify-center gap-1 -mt-2 mb-4" role="group" aria-label={T("Taal")}>
                {TALEN.map(x => <button key={x.id} type="button" onClick={() => x.id !== taal && kiesTaal(x.id)} aria-pressed={x.id === taal} className={'px-2.5 py-1 rounded-full text-xs font-semibold ' + (x.id === taal ? 'bg-teal-600 text-white' : 'text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800')}>{x.id.toUpperCase()}</button>)}
            </div>
            <div className="flex justify-center mb-6"><img src="./icon_512x512.png" alt="" className="w-20 h-20 rounded-3xl shadow-lg" /></div>
            <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white">Voorraad<span className="text-teal-600">.</span></h1>
            <p className="text-stone-500 dark:text-stone-400 mt-2 mb-8">{T("Weet wat er in je vriezer, frigo en kast zit, en gooi minder weg.")}</p>
            {!modus ? (
                <div className="space-y-3">
                    <button type="button" onClick={actions.login} className={knop}>
                        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" /><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" /><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" /><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" /></svg>
                        {T("Inloggen met Google")}
                    </button>
                    {globalSettings.login && globalSettings.login.microsoft && (
                        <button type="button" onClick={actions.loginMicrosoft} className={knop}>
                            <svg width="18" height="18" viewBox="0 0 23 23" aria-hidden="true"><path fill="#f35325" d="M1 1h10v10H1z" /><path fill="#81bc06" d="M12 1h10v10H12z" /><path fill="#05a6f0" d="M1 12h10v10H1z" /><path fill="#ffba08" d="M12 12h10v10H12z" /></svg>
                            {T("Inloggen met Microsoft")}
                        </button>
                    )}
                    <button type="button" onClick={() => setModus('in')} className={knop}><Icon name="Message" size={19} className="text-stone-500" />{T("Inloggen met e-mail")}</button>
                    <p className="text-sm text-stone-500 pt-2">{T("Nog geen account?")} <button type="button" onClick={() => setModus('nieuw')} className="font-semibold text-teal-700 dark:text-teal-300">{T("Maak er een")}</button></p>
                </div>
            ) : (
                <form onSubmit={submit} className="space-y-3 text-left">
                    <p className="font-semibold text-stone-800 dark:text-stone-100 text-center">{modus === 'in' ? T("Inloggen met e-mail") : modus === 'nieuw' ? T("Account maken") : T("Wachtwoord vergeten")}</p>
                    {modus === 'nieuw' && <input className={veld} value={naam} onChange={e => setNaam(e.target.value)} placeholder={T("Je naam")} autoComplete="name" />}
                    <input className={veld} type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder={T("E-mailadres")} autoComplete="email" />
                    {modus !== 'vergeten' && <input className={veld} type="password" required value={pw} onChange={e => setPw(e.target.value)} placeholder={modus === 'nieuw' ? T("Kies een wachtwoord (min. 8 tekens)") : T("Wachtwoord")} autoComplete={modus === 'nieuw' ? 'new-password' : 'current-password'} />}
                    {fout && <p className="text-sm text-red-600" role="alert">{fout}</p>}
                    {info && <p className="text-sm text-teal-700 dark:text-teal-300">{info}</p>}
                    <Button type="submit" block disabled={busy}>{busy ? T("Even geduld…") : modus === 'in' ? T("Inloggen") : modus === 'nieuw' ? T("Account maken") : T("Stuur me een mail")}</Button>
                    <div className="flex justify-between text-sm pt-1">
                        <button type="button" onClick={() => { setModus(null); setFout(''); setInfo(''); }} className="text-stone-500">{T("← Terug")}</button>
                        {modus === 'in' && <button type="button" onClick={() => { setModus('vergeten'); setFout(''); }} className="font-semibold text-teal-700 dark:text-teal-300">{T("Wachtwoord vergeten?")}</button>}
                        {modus === 'vergeten' && <button type="button" onClick={() => { setModus('in'); setInfo(''); }} className="font-semibold text-teal-700 dark:text-teal-300">{T("Inloggen")}</button>}
                        {modus === 'nieuw' && <button type="button" onClick={() => setModus('in')} className="font-semibold text-teal-700 dark:text-teal-300">{T("Ik heb al een account")}</button>}
                    </div>
                    {modus === 'nieuw' && <p className="text-xs text-stone-400">{T("Je krijgt een mail om je e-mailadres te bevestigen.")}</p>}
                </form>
            )}
            {modus === 'nieuw' && <p className="text-xs text-stone-400 mt-3 text-center">{T("Door een account te maken ga je akkoord met de algemene voorwaarden en de privacyverklaring.")}</p>}
            <JuridischeLinks className="mt-4 text-center" />
        </CenterCard>
    );
}

// Bevestig je e-mailadres (enkel bij inloggen met e-mail en wachtwoord)
function BevestigBalk() {
    const { user, actions } = useStore();
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState('');
    if (!user || user.emailVerified || ((user.providerData || [])[0] || {}).providerId !== 'password') return null;
    return (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900 text-sm print:hidden">
            <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <Icon name="Message" size={16} className="text-amber-600 flex-shrink-0" />
                <p className="flex-1 min-w-[12rem]"><b>{T("Bevestig je e-mailadres.")}</b> {T("We stuurden een mail naar")} {user.email}{T(". Pas daarna kan je uitnodigingen en gedeelde voorraden gebruiken.")}{msg && <span className="block text-xs text-amber-800 dark:text-amber-200">{msg}</span>}</p>
                <button type="button" disabled={busy} className="font-semibold text-amber-800 dark:text-amber-200" onClick={async () => { setBusy(true); try { await actions.stuurBevestiging(); setMsg(T("Opnieuw verstuurd. Kijk ook in je spam.")); } catch (e) { setMsg(authFout(e)); } setBusy(false); }}>{T("Opnieuw sturen")}</button>
                <button type="button" disabled={busy} className="h-8 px-3 rounded-lg bg-amber-600 text-white font-semibold" onClick={async () => { setBusy(true); const ok = await actions.controleerBevestiging().catch(() => false); if (!ok) setMsg(T("Nog niet bevestigd. Klik eerst op de link in de mail.")); setBusy(false); }}>{T("Ik heb bevestigd")}</button>
            </div>
        </div>
    );
}

function Maintenance() {
    const { actions } = useStore();
    useEffect(() => { actions.logBlocked('onderhoud'); }, []);
    return (
        <CenterCard>
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mb-4"><Icon name="Wrench" size={30} /></div>
            <h1 className="text-xl font-bold">{metPunt('Even onderhoud')}</h1>
            <p className="text-stone-500 mt-2 mb-6">{T("We werken aan een update. Probeer het straks opnieuw.")}</p>
            <Button variant="ghost" icon="LogOut" onClick={actions.logout}>{T("Uitloggen")}</Button>
        </CenterCard>
    );
}

function Blocked() {
    const { actions } = useStore();
    useEffect(() => { actions.logBlocked('geblokkeerd'); }, []);
    return (
        <CenterCard>
            <div className="w-16 h-16 mx-auto rounded-2xl bg-red-100 text-red-700 flex items-center justify-center mb-4"><Icon name="Lock" size={30} /></div>
            <h1 className="text-xl font-bold">{metPunt('Account geblokkeerd')}</h1>
            <p className="text-stone-500 mt-2 mb-6">{T("Je account is uitgeschakeld door de beheerder.")}</p>
            <Button variant="ghost" icon="LogOut" onClick={actions.logout}>{T("Uitloggen")}</Button>
        </CenterCard>
    );
}

// Beheerder bekijkt de app als een gebruiker: duidelijke balk bovenaan met een stopknop.
function AlsBalk() {
    const { als, actions } = useStore();
    const { go } = useUi();
    const naam = als.displayName || als.email || 'gebruiker';
    return (
        <div className="sticky top-0 z-40 bg-purple-700 text-white text-sm print:hidden pt-[env(safe-area-inset-top)]">
            <div className="max-w-7xl mx-auto px-4 py-2 flex items-center gap-3">
                <Icon name="Eye" size={17} className="flex-shrink-0" />
                <p className="flex-1 min-w-0 truncate">{T("Je bekijkt de app als")} <b>{naam}</b>{T(", met zijn of haar rechten.")}</p>
                <button type="button" onClick={async () => { await actions.stopAls(); go('admin'); }} className="h-8 px-3 rounded-lg bg-white/20 hover:bg-white/30 font-semibold flex-shrink-0">{T("Stoppen")}</button>
            </div>
        </div>
    );
}
