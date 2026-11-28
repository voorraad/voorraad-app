// Maakt de schermafbeeldingen voor de website (website/img) in NL, FR en EN.
// Gebruik: python3 -m http.server 5180 (in de map van de app) en dan: node dev/website-screenshots.mjs
import { chromium } from 'playwright';
const DATA = {
 fr: { 'Ajuin':'Oignons','Appels':'Pommes','Bovenste lade':'Tiroir du haut','Bovenste plank':'Étagère du haut','Brood':'Pain','Diepvries garage':'Congélateur garage','Diepvries keuken':'Congélateur cuisine','Eieren':'Œufs','Gehakt':'Haché','Groentelade':'Bac à légumes','Groentesoep':'Soupe de légumes','Koffie':'Café','Lade 1 · vlees':'Tiroir 1 · viande','Lade 2 · groenten':'Tiroir 2 · légumes','Lade 3 · varia':'Tiroir 3 · divers','Lasagne bij oma':'Lasagne chez mamie','Parmezaan':'Parmesan','Plank 1':'Étagère 1','Plank 2':'Étagère 2','Prei':'Poireaux','Spaghetti bolognese':'Spaghetti bolognaise','Tomatensaus':'Sauce tomate','Voorraadkast':'Armoire à provisions','Wortelen':'Carottes','Erwtjes':'Petits pois','Friet':'Frites','Gouda':'Gouda','Kipfilet beleg':'Blanc de poulet','Kippenfilet':'Filet de poulet','Melk':'Lait','Pizza margherita':'Pizza margherita','Rijst':'Riz','Sla':'Salade','Spinazie':'Épinards','Yoghurt':'Yaourt','Zout':'Sel','Van zondag':'De dimanche','Vriezer Marie':'Congélateur Marie' },
 en: { 'Ajuin':'Onions','Appels':'Apples','Bovenste lade':'Top drawer','Bovenste plank':'Top shelf','Brood':'Bread','Diepvries garage':'Garage freezer','Diepvries keuken':'Kitchen freezer','Eieren':'Eggs','Gehakt':'Minced meat','Groentelade':'Crisper drawer','Groentesoep':'Vegetable soup','Koffie':'Coffee','Lade 1 · vlees':'Drawer 1 · meat','Lade 2 · groenten':'Drawer 2 · veg','Lade 3 · varia':'Drawer 3 · misc','Lasagne bij oma':'Lasagne at Grandma\'s','Parmezaan':'Parmesan','Plank 1':'Shelf 1','Plank 2':'Shelf 2','Prei':'Leeks','Spaghetti bolognese':'Spaghetti bolognese','Tomatensaus':'Tomato sauce','Voorraadkast':'Pantry','Wortelen':'Carrots','Erwtjes':'Peas','Friet':'Fries','Gouda':'Gouda','Kipfilet beleg':'Sliced chicken','Kippenfilet':'Chicken breast','Melk':'Milk','Pizza margherita':'Pizza margherita','Rijst':'Rice','Sla':'Lettuce','Spinazie':'Spinach','Yoghurt':'Yoghurt','Zout':'Salt','Van zondag':'From Sunday','Vriezer Marie':'Marie\'s freezer','Frigo':'Fridge' }
};
const b = await chromium.launch();
const views = { voorraad: '#/voorraad/vriezer', eerst: '#/eerst/now', frigo: '#/voorraad/frig' };
for (const taal of ['nl','fr','en']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.addInitScript((t) => { localStorage.setItem('voorraad_taal', t); }, taal);
  for (const [k, h] of Object.entries(views)) {
    await p.goto('about:blank');
    await p.goto('http://localhost:5180/dev.html?demo=user' + h); await p.waitForTimeout(1400);
    await p.evaluate((map) => {
      for (const el of document.querySelectorAll('div')) { if (/voorbeeld\.be/.test(el.textContent) && el.querySelectorAll('button').length >= 2 && el.textContent.length < 200) { el.remove(); break; } }
      const keys = Object.keys(map).sort((a, b) => b.length - a.length);
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { let s = n.nodeValue; for (const k of keys) if (s.includes(k)) s = s.split(k).join(map[k]); n.nodeValue = s; }
    }, DATA[taal] || {});
    await p.waitForTimeout(200);
    await p.screenshot({ path: `website/img/${k}-${taal}.jpg`, type: 'jpeg', quality: 82 });
  }
  await ctx.close();
}
await b.close();
