#!/usr/bin/env python3
"""Tests de l'appli (appli.html) en mode démonstration, sans rien envoyer.
Usage : python3 -m http.server 8765 &  puis  python3 tools/tests/tester-appli.py"""
from playwright.sync_api import sync_playwright
DEMO = "window.BOVE_CONFIG={url:'',anonKey:'',notifyUrl:'',notifyEmail:'',web3formsKey:'',paiementCarte:false};"
URL = 'http://localhost:8765/appli.html'
res = []
def ok(nom, cond):
    res.append((nom, bool(cond)))
    if not cond: print('ÉCHEC :', nom)
def page(b, w, h):
    pg = b.new_page(viewport={'width': w, 'height': h})
    pg.route('**/config.js', lambda r: r.fulfill(body=DEMO, content_type='text/javascript'))
    pg.route('https://**', lambda r: r.abort())
    pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.on('dialog', lambda d: d.accept())
    return pg
J = lambda pg, s: pg.evaluate(s)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg = page(b, 1440, 900)
    pg.goto(URL); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(1200)
    ok('appli ouverte (démo)', pg.is_visible('#app') and not pg.is_visible('#login'))
    ok('aujourd\'hui : agenda', pg.locator('.ag li').count() >= 2)
    for v in ['demandes', 'calendrier', 'taches', 'tournages', 'finances', 'messagerie', 'avis', 'vues', 'equipe']:
        pg.click(f'#nav [data-v={v}]'); pg.wait_for_timeout(250)
        ok('page ' + v + ' affichée', 'pu s\'afficher' not in pg.inner_text('#view') and len(pg.inner_text('#view')) > 40)
    # exemples créés au premier lancement
    ok('exemples : une production', J(pg, "JSON.parse(localStorage.getItem('bove-appli-demo')).tg.length") == 1)
    # demandes : confirmer un séminaire (visite faite) bloque ses jours
    pg.goto(URL + '#demandes/dm2'); pg.wait_for_timeout(400)
    pg.select_option('[data-ch=dstatut]', 'confirmee'); pg.wait_for_timeout(300)
    ok('séminaire confirmé', J(pg, "JSON.parse(localStorage.getItem('bove-appli-demo')).reqs.find(r=>r.id==='dm2').statut") == 'confirmee')
    # mariage sans visite : refusé
    pg.goto(URL + '#demandes/dm1'); pg.wait_for_timeout(300)
    pg.select_option('[data-ch=dstatut]', 'confirmee'); pg.wait_for_timeout(300)
    ok('mariage sans visite : refusé', pg.is_visible('#d-err') and 'Visite' in pg.inner_text('#d-err'))
    # paiement reçu ajouté
    pg.goto(URL + '#demandes/dm2'); pg.wait_for_timeout(300)
    pg.fill('[data-ch=dmontant]', '2400'); pg.keyboard.press('Tab'); pg.wait_for_timeout(200)
    pg.fill('form[data-act=dpayajout] [name=m]', '720'); pg.click('form[data-act=dpayajout] button'); pg.wait_for_timeout(300)
    ok('paiement reçu enregistré', '720' in pg.inner_text('.pay'))
    # calendrier : bloquer la maison 2 nuits puis débloquer
    pg.click('#nav [data-v=calendrier]'); pg.wait_for_timeout(300)
    pg.click('[data-act=cmode][data-k=gite]'); days = pg.locator('[data-act=cjour]')
    pg.locator('[data-act=cjour]').nth(20).click(); pg.wait_for_timeout(150); pg.locator('[data-act=cjour]').nth(21).click(); pg.wait_for_timeout(300)
    ok('maison bloquée', J(pg, "JSON.parse(localStorage.getItem('bove-appli-demo')).kv['gite-bloques'].length") == 1)
    pg.click('[data-act=cdebloque]'); pg.wait_for_timeout(300)
    ok('maison débloquée', J(pg, "JSON.parse(localStorage.getItem('bove-appli-demo')).kv['gite-bloques'].length") == 0)
    # tâches : ajouter, cocher, vue par personne
    pg.click('#nav [data-v=taches]'); pg.wait_for_timeout(300)
    pg.fill('[name=titre]', 'Tondre la cour'); pg.click('form[data-act=tkajout] button'); pg.wait_for_timeout(300)
    ok('tâche ajoutée', 'Tondre la cour' in pg.inner_text('#view'))
    ok('ménage automatique créé', J(pg, "JSON.parse(localStorage.getItem('bove-appli-demo')).tk.some(t=>t.id==='menage-dm3')"))
    pg.locator('[data-ch=tkfait]').first.click(); pg.wait_for_timeout(300)
    pg.click('[data-act=tkv][data-k=qui]'); pg.wait_for_timeout(200); ok('tâches par personne', pg.locator('.grille .sec').count() >= 3)
    # tournage : nouvelle fiche, dates, confirmation, blocage, conflit
    pg.click('#nav [data-v=tournages]'); pg.wait_for_timeout(300)
    pg.click('[data-act=tgnouveau]'); pg.wait_for_timeout(300)
    pg.fill('[data-k=prod]', 'Studio Test'); pg.keyboard.press('Tab'); pg.wait_for_timeout(300)
    pg.click('[data-act=tgtab][data-k=dates]'); pg.wait_for_timeout(200)
    pg.click('[data-act=tgmois][data-n="1"]'); pg.wait_for_timeout(150); pg.click('[data-act=tgmois][data-n="1"]'); pg.wait_for_timeout(200)
    pg.locator('[data-act=tgjour]').nth(9).click(); pg.wait_for_timeout(150); pg.locator('[data-act=tgjour]').nth(10).click(); pg.wait_for_timeout(200)
    pg.click('[data-act=tgtab][data-k=fiche]'); pg.select_option('[data-ch=tgstatut]', 'confirme'); pg.wait_for_timeout(400)
    st = J(pg, "JSON.parse(localStorage.getItem('bove-appli-demo'))")
    tg = [t for t in st['tg'] if t.get('prod') == 'Studio Test'][0]
    ok('tournage confirmé', tg['statut'] == 'confirme' and len(tg['jours']) == 2)
    ok('jours du tournage bloqués', any(x.get('tid') == tg['id'] and len(x['days']) == 2 for x in st['kv']['bloques']))
    # devis
    pg.click('[data-act=tgtab][data-k=devis]'); pg.wait_for_timeout(200)
    ok('devis : 2 jours à 1 500 €', '3 000' in pg.inner_text('#tg-tot').replace('\u202f', ' ').replace('\xa0', ' '))
    pg.click('[data-act=tgmontant]'); pg.wait_for_timeout(300)
    # finances
    pg.click('#nav [data-v=finances]'); pg.wait_for_timeout(300)
    t = pg.inner_text('.fin-hero'); ok('finances : chiffre d\'affaires affiché', '€' in t)
    pg.fill('form.dep-f [name=lib]', 'Wifi'); pg.fill('form.dep-f [name=m]', '40'); pg.select_option('form.dep-f [name=rec]', 'mois'); pg.wait_for_timeout(200)
    ok('finances : libellé gardé en passant en permanente', pg.input_value('form.dep-f [name=lib]') == 'Wifi')
    pg.fill('form.dep-f [name=d]', '2026-01-10'); pg.click('form.dep-f button[type=submit]'); pg.wait_for_timeout(400)
    ok('finances : facture permanente enregistrée', any(x['lib'] == 'Wifi' and x['rec'] == 'mois' for x in J(pg, "JSON.parse(localStorage.getItem('bove-appli-demo')).kv.depenses")))
    pg.click('[data-act=depf][data-k=perm]'); pg.wait_for_timeout(200); ok('finances : charges permanentes listées', 'Wifi' in pg.inner_text('#fact'))
    # supprimer la fiche débloque
    pg.goto(URL + '#tournages/' + tg['id']); pg.wait_for_timeout(300); pg.click('[data-act=tgtab][data-k=fiche]'); pg.click('[data-act=tgsuppr]'); pg.wait_for_timeout(400)
    ok('fiche supprimée et jours débloqués', not any(x.get('tid') == tg['id'] for x in J(pg, "JSON.parse(localStorage.getItem('bove-appli-demo')).kv.bloques")))
    # exemples retirés
    pg.click('#nav [data-v=equipe]'); pg.wait_for_timeout(300); pg.click('[data-act=exemples]'); pg.wait_for_timeout(500)
    d = J(pg, "JSON.parse(localStorage.getItem('bove-appli-demo'))")
    ok('exemples retirés', not any(x.get('ex') for x in d['tg'] + d['tk'] + d['kv'].get('recettes', []) + d['kv'].get('depenses', [])) and d['kv']['appli']['exemples'] == 'retires')
    ok('vraies tâches gardées', any(x['titre'] == 'Tondre la cour' for x in d['tk']))
    pg.reload(); pg.wait_for_timeout(700); d = J(pg, "JSON.parse(localStorage.getItem('bove-appli-demo'))")
    ok('exemples pas recréés au rechargement', not any(x.get('ex') for x in d['tg']))
    pg.screenshot(path='/tmp/ap-equipe.png')
    ok('pas d\'erreur JavaScript (grand écran)', not pg.errs); print(pg.errs[:3])
    pg.close()
    # téléphone et tablette
    for w, h, nom in ((390, 844, 'téléphone'), (1024, 768, 'tablette')):
        pg = page(b, w, h); pg.goto(URL + '#jour'); pg.wait_for_timeout(800)
        ok(nom + ' : pas de défilement horizontal', J(pg, "document.documentElement.scrollWidth<=innerWidth"))
        if w < 700:
            pg.click('[data-act=plus]'); pg.wait_for_timeout(200); ok('téléphone : menu Plus', pg.is_visible('#morepop'))
            pg.click('#morepop [data-v=finances]'); pg.wait_for_timeout(300); ok('téléphone : Finances par Plus', pg.inner_text('#vt') == 'Finances')
        for v in ['demandes', 'calendrier', 'taches']:
            pg.goto(URL + '#' + v); pg.wait_for_timeout(300); pg.screenshot(path=f'/tmp/ap-{w}-{v}.png')
        ok(nom + ' : pas d\'erreur JavaScript', not pg.errs); print(pg.errs[:3])
        pg.close()
    b.close()
print(sum(1 for _, c in res if c), 'réussi(s),', sum(1 for _, c in res if not c), 'échec(s)')
