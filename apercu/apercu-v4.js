/* ═══════════════════════════════════════════════════════════════════════════
   APERÇU v4 — la vraie page, sans base et sans réseau.

   Chargé À LA PLACE de relais-config.js par les pages *-v4-APERCU.html, qui
   sont des copies des pages v4 en service. Il fournit une configuration
   d'aperçu puis répond à la place de la base : aucune requête ne part, aucune
   demande n'est créée, aucun e-mail n'est envoyé.

   Garde-fous :
   - l'adresse de la base est « apercu.invalid » : même si l'interception
     manquait, une requête ne trouverait aucun serveur ;
   - la session d'aperçu a sa propre clé (suffixe « -apercu ») : ouvrir la
     démo n'écrase jamais la vraie session d'un agent ou d'une école.
   Données : apercu/donnees.js (référentiel réel, demandes fictives).
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var API = 'https://apercu.invalid';
  window.RELAIS_CONFIG = { base: 'apercu', API: API, CLE: 'apercu', deploiement: 'apercu',
                           pret: true, motif: null, suffixeSession: '-apercu' };

  var D = window.APERCU_DONNEES, R = D.ref;
  var page = /formulaire/.test(location.pathname) ? 'ecole'
           : /tableau/.test(location.pathname) ? 'tableau' : 'poste';
  var params = new URLSearchParams(location.search);

  // ─── Qui regarde ? ────────────────────────────────────────────────────────
  var ECOLE_DEMO = R.ecoles.find(function (e) { return e.nom === 'Application Bellepierre'; }) || R.ecoles[0];
  var MAIL_ECOLE = (ECOLE_DEMO.email_secretariat || ECOLE_DEMO.email_directeur).toLowerCase();
  //  Un agent par casquette, dans l'ordre de la barre.
  var CASQUETTES = ['direction', 'assistante', 'secretariat', 'chef_cellule', 'referent', 'technicien'];
  var PREFERES = { direction: 'Anthony PAUSE', chef_cellule: 'Jean Bernard JALMA',
                   referent: 'Alain BOURGES', technicien: 'Jean Marc COMTOIS' };
  function agentPour(f) {
    var l = R.agents.filter(function (a) { return a.fonction === f && a.email; });
    return l.find(function (a) { return a.nom === PREFERES[f]; }) || l[0] || null;
  }
  var vuPar = (params.get('agent') || '').toLowerCase()
           || (agentPour('direction') || {}).email || '';
  var MOI = R.agents.find(function (a) { return (a.email || '').toLowerCase() === vuPar; }) || null;

  function jeton(mail) {
    var c = btoa(unescape(encodeURIComponent(JSON.stringify({ email: mail, role: 'authenticated' }))))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return 'apercu.' + c + '.apercu';
  }
  function session(mail) {
    return JSON.stringify({ access_token: jeton(mail), refresh_token: 'apercu',
                            expire_le: Date.now() + 8 * 3600000 });
  }
  try {
    if (page === 'ecole') localStorage.setItem('demandes-ecoles-session-apercu', session(MAIL_ECOLE));
    else localStorage.setItem('demandes-ecoles-pole-apercu', session(vuPar));
  } catch (e) { /* navigation privée : la page affichera l'écran de connexion */ }

  // ─── Les demandes fictives, datées par rapport à aujourd'hui ─────────────
  var JOUR = 86400000, MAINTENANT = Date.now();
  function ilYa(j, heure) {
    if (j == null) return null;
    var d = new Date(MAINTENANT - j * JOUR);
    d.setHours(heure || 8, 15 + (j * 7) % 40, 0, 0);
    if (d.getTime() > MAINTENANT) d = new Date(MAINTENANT - 20 * 60000);
    return d.toISOString();
  }
  function dom(id) { return R.domaines.find(function (x) { return x.id === id; }) || {}; }
  function ecole(id) { return R.ecoles.find(function (x) { return x.id === id; }) || {}; }
  function service(id) { return R.services_externes.find(function (x) { return x.id === id; }) || null; }
  var an = new Date().getFullYear();

  var NOTES = [], HISTO = [];
  var DEMANDES = D.demandes.map(function (s, i) {
    var dm = dom(s.domaine_id), externe = dm.traitement === 'externe';
    var id = '00000000-0000-4000-8000-' + String(100000000000 + i).slice(1);
    var transmis = externe && !s.valider && s.statut !== 'annule' ? ilYa(s.jours, 9) : null;
    s.notes.forEach(function (n) {
      NOTES.push({ demande_id: id, auteur: n[1], contenu: n[2], created_at: ilYa(n[0], 14) });
    });
    if (s.pris != null) HISTO.push({ demande_id: id, champ: 'statut', avant: 'nouveau',
      apres: 'en_cours', auteur: 'apercu', changed_at: ilYa(s.pris, 10) });
    return {
      id: id, numero: 'DEM-' + an + '-' + String(s.n).padStart(5, '0'),
      ecole_id: s.ecole_id, domaine_id: s.domaine_id, type_demande_id: s.type_demande_id,
      demandeur_nom: 'Direction de l’école', demandeur_email: s.demandeur_email,
      demandeur_fonction: 'Directrice', demandeur_tel: ecole(s.ecole_id).telephone || null,
      equipement_id: null, localisation: s.localisation, description: s.description,
      observation_initiale: null, priorite: s.priorite, hors_presence_eleves: s.hors,
      fenetre_souhaitee: s.hors ? 'pendant_les_vacances' : 'des_que_possible', date_souhaitee: null,
      statut: s.statut, referent_agent_id: null, technicien_agent_id: s.technicien_agent_id,
      service_externe_id: transmis ? dm.service_externe_id : null,
      pris_en_charge_le: ilYa(s.pris, 10), transmis_le: transmis,
      intervention_finie_le: ilYa(s.fini, 15), cloture_le: ilYa(s.clos, 16),
      cout_reel: s.cout == null ? null : s.cout,
      cout_statut: s.cout != null ? 'renseigne' : (externe ? 'a_renseigner' : 'non_applicable'),
      token_intervention: id, token_cloture: id,
      created_at: ilYa(s.jours, 8), updated_at: ilYa(Math.min(s.jours, s.clos == null ? s.jours : s.clos), 17),
      updated_by: null, validation_pole: s.valider ? 'a_valider' : null, valide_par: null, valide_le: null
    };
  });
  var suivant = 901 + DEMANDES.length;

  // ─── Délais : la même logique que la vue v_demandes_delais, simplifiée ───
  function ouvres(de, a) {
    if (!de) return null;
    var n = 0, d = new Date(de); d.setHours(12, 0, 0, 0);
    var fin = new Date(a || MAINTENANT); fin.setHours(12, 0, 0, 0);
    while (d < fin) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n++; }
    return n;
  }
  var CLOS = ['resolu', 'annule', 'archive'];
  function delais(d) {
    var dm = dom(d.domaine_id), sv = service(d.service_externe_id);
    var ref = R.domaine_referents.filter(function (r) { return r.domaine_id === dm.id; })
      .map(function (r) { return (R.agents.find(function (a) { return a.id === r.agent_id; }) || {}).nom; })
      .filter(Boolean).sort().join(', ');
    var chez = d.statut === 'transmis_externe' && d.transmis_le ? ouvres(d.transmis_le) : null;
    var e = ecole(d.ecole_id);
    return {
      id: d.id, numero: d.numero, statut: d.statut, priorite: d.priorite, ecole: e.nom,
      secteur: e.secteur, zone: e.zone, domaine: dm.libelle, traitement: dm.traitement,
      cellule: null, referents: ref || null,
      delai_reaction_jours: ouvres(d.created_at, d.pris_en_charge_le),
      delai_realisation_jours: CLOS.indexOf(d.statut) > -1 || d.hors_presence_eleves ? null
        : ouvres(d.pris_en_charge_le || d.created_at),
      a_planifier_pour: d.hors_presence_eleves && CLOS.indexOf(d.statut) < 0
        ? new Date(MAINTENANT + 12 * JOUR).toISOString().slice(0, 10) : null,
      delai_hors_perimetre: dm.traitement === 'externe',
      jours_chez_service: chez, transmis_le: d.transmis_le,
      service_externe: sv && sv.libelle, service_contact: sv && sv.contact_nom,
      service_email: sv && sv.contact_email, service_injoignable: false,
      dernier_cran_relance: chez != null && chez > 15 ? 2 : (chez != null && chez > 5 ? 1 : null)
    };
  }

  // ─── Ce que chacun voit : miroir des politiques de la base ───────────────
  function visible(d) {
    if (page === 'ecole') return true;
    if (!MOI) return false;
    var f = MOI.fonction;
    if (f === 'direction' || f === 'assistante' || f === 'secretariat') return true;
    if (f === 'technicien') return d.technicien_agent_id === MOI.id;
    if (f === 'referent') return R.domaine_referents.some(function (r) {
      return r.agent_id === MOI.id && r.domaine_id === d.domaine_id; });
    if (f === 'chef_cellule') {
      var cel = R.cellules.filter(function (c) { return c.chef_agent_id === MOI.id; })
                 .map(function (c) { return c.id; });
      return cel.indexOf(dom(d.domaine_id).cellule_id) > -1;
    }
    return false;
  }

  // ─── Réponses ─────────────────────────────────────────────────────────────
  function rep(corps, statut) {
    statut = statut || 200;
    var texte = corps == null ? '' : JSON.stringify(corps);
    return Promise.resolve({ ok: statut < 400, status: statut,
      json: function () { return Promise.resolve(corps); },
      text: function () { return Promise.resolve(texte); } });
  }
  function corps(o) { try { return JSON.parse(o && o.body || '{}'); } catch (e) { return {}; } }
  function attendre(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function trouver(id) { return DEMANDES.find(function (x) { return x.id === id; }); }

  var RPC = {
    demandes_ouvertes_pour: function (b) {
      return DEMANDES.filter(function (d) {
        return d.ecole_id === b._ecole_id && d.domaine_id === b._domaine_id
          && ['resolu', 'cloture', 'annule', 'archive'].indexOf(d.statut) < 0;
      }).map(function (d) {
        var t = R.types_demande.find(function (x) { return x.id === d.type_demande_id; }) || {};
        return { numero: d.numero, type: t.libelle, statut: d.statut,
                 depose_le: new Date(d.created_at).toLocaleDateString('fr-FR') };
      });
    },
    deposer_demande: function (b) {
      var dm = dom(b._domaine_id), externe = dm.traitement === 'externe';
      var numero = 'DEM-' + an + '-' + String(suivant++).padStart(5, '0');
      var id = '00000000-0000-4000-9000-' + String(100000000000 + suivant).slice(1);
      var retenue = externe && dm.validation_pole;
      DEMANDES.unshift({ id: id, numero: numero, ecole_id: b._ecole_id, domaine_id: dm.id,
        type_demande_id: b._type_demande_id, demandeur_nom: b._demandeur_nom,
        demandeur_email: MAIL_ECOLE, description: b._description, localisation: b._localisation,
        priorite: b._priorite || 'normale', statut: externe && !retenue ? 'transmis_externe' : 'nouveau',
        service_externe_id: externe && !retenue ? dm.service_externe_id : null,
        validation_pole: retenue ? 'a_valider' : null, created_at: new Date().toISOString(),
        transmis_le: externe && !retenue ? new Date().toISOString() : null });
      var dest = R.domaine_referents.filter(function (r) { return r.domaine_id === dm.id; })
        .map(function (r) { return (R.agents.find(function (a) { return a.id === r.agent_id; }) || {}).nom; })
        .filter(Boolean).sort();
      var sv = service(dm.service_externe_id);
      return { ok: true, numero: numero, id: id, traitement: dm.traitement,
               destinataires: dest.length ? dest : (sv ? [sv.libelle] : []) };
    },
    enregistrer_photo: function () { return { ok: true }; },
    prendre_en_charge: function (b) {
      var d = trouver(b._demande_id);
      if (!d) return { ok: false, motif: 'Demande introuvable.' };
      if (MOI && MOI.fonction === 'secretariat' || !visible(d))
        return { ok: false, motif: 'Cette demande ne relève pas de votre périmètre.' };
      if (['nouveau', 'rouvert'].indexOf(d.statut) < 0)
        return { ok: false, motif: 'Cette demande est déjà prise en charge.' };
      d.statut = 'en_cours'; d.pris_en_charge_le = new Date().toISOString();
      return { ok: true, numero: d.numero, statut: 'en_cours' };
    },
    marquer_intervention_terminee: function (b) {
      var d = trouver(b._jeton);
      if (!d) return { ok: false, motif: 'Lien inconnu.' };
      d.statut = 'en_attente_validation_ecole'; d.intervention_finie_le = new Date().toISOString();
      if (b._commentaire) NOTES.unshift({ demande_id: d.id, auteur: 'service intervenant',
        contenu: b._commentaire, created_at: new Date().toISOString() });
      return { ok: true, numero: d.numero };
    },
    //  D35 : panneau « Agents » (direction, assistante) — une tâche et un message fictifs pour le tutoriel.
    panneau_agents: function () {
      if (!MOI || ['direction', 'assistante'].indexOf(MOI.fonction) < 0) return null;
      if (!AGENTS.taches.length && DEMANDES.length) {
        var d = DEMANDES.find(function (x) { return x.statut === 'nouveau'; }) || DEMANDES[0];
        var tri = R.domaines.find(function (x) { return x.code === 'TRI'; });
        AGENTS.taches.push({ id: 1, type: 'reclasser', statut: 'a_faire', pour: 'assistante', created_at: new Date().toISOString(),
          texte: 'Exemple : la description parle d’un autre sujet que le thème choisi par l’école. Je propose de la reclasser.',
          proposition: tri ? { domaine_id: tri.id } : null, demande_id: d.id, numero: d.numero, ecole: ecole(d.ecole_id).nom,
          domaine_actuel: dom(d.domaine_id).libelle, domaine_propose: tri ? tri.libelle : null });
        AGENTS.messages.push({ id: 1, auteur: 'Agent Relais', de_agent: true, created_at: new Date().toISOString(),
          texte: 'Bonjour, je suis l’agent Relais. Posez-moi une question sur une demande, je vous réponds ici.' });
      }
      return AGENTS;
    },
    traiter_tache: function (b) {
      var t = AGENTS.taches.find(function (x) { return x.id === b._id; });
      if (t) { t.statut = b._decision === 'refuser' ? 'refuse' : 'fait'; t.traite_par = MOI.nom; t.traite_le = new Date().toISOString(); }
      return { ok: true };
    },
    ecrire_a_agent: function (b) {
      AGENTS.messages.push({ id: AGENTS.messages.length + 1, auteur: MOI.nom, de_agent: false, texte: b._texte,
        numero: b._numero, created_at: new Date().toISOString() });
      AGENTS.messages.push({ id: AGENTS.messages.length + 1, auteur: 'Agent Relais', de_agent: true, created_at: new Date().toISOString(),
        texte: '(Aperçu) Dans Relais, l’agent répond ici en général en moins de 10 minutes.' });
      return { ok: true };
    },
    valider_demande_pole: function (b) {
      if (!MOI || MOI.fonction !== 'direction')
        return { ok: false, motif: 'La validation est réservée à la direction du pôle.' };
      var d = trouver(b._demande_id), dm = d && dom(d.domaine_id);
      if (!d || d.validation_pole !== 'a_valider')
        return { ok: false, motif: 'Cette demande n’attend pas de validation.' };
      d.valide_par = vuPar; d.valide_le = new Date().toISOString();
      if (!b._transmettre) { d.validation_pole = 'gardee'; return { ok: true, numero: d.numero, validation: 'gardee' }; }
      d.validation_pole = 'validee'; d.statut = 'transmis_externe';
      d.service_externe_id = dm.service_externe_id; d.transmis_le = new Date().toISOString();
      var sv = service(dm.service_externe_id);
      return { ok: true, numero: d.numero, validation: 'validee', service: sv && sv.libelle };
    }
  };

  var AGENTS = { taches: [], messages: [] };
  function table(nom, u) {
    var filtre = (u.match(/demande_id=eq\.([0-9a-f-]+)/) || [])[1];
    var parDemande = function (l) { return filtre ? l.filter(function (x) { return x.demande_id === filtre; }) : l; };
    switch (nom) {
      case 'v_mes_ecoles': return [ECOLE_DEMO];
      case 'v_domaines_publics': return R.domaines;
      case 'v_types_publics': return R.types_demande;
      case 'demandes': return DEMANDES.filter(visible);
      case 'v_demandes_delais': return DEMANDES.filter(visible).map(delais);
      case 'demande_notes': return parDemande(NOTES).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
      case 'demande_historique': return parDemande(HISTO);
      case 'demande_photos': return [];
      default: return R[nom] || [];
    }
  }

  var fetchReel = window.fetch.bind(window);
  window.fetch = function (url, options) {
    var u = String(url && url.url || url);
    if (u.indexOf(API) !== 0) return fetchReel(url, options);
    options = options || {};
    var methode = (options.method || 'GET').toUpperCase(), chemin = u.slice(API.length);
    return attendre(150).then(function () {
      if (chemin.indexOf('/auth/v1/token') === 0)
        return rep({ access_token: jeton(page === 'ecole' ? MAIL_ECOLE : vuPar),
                     refresh_token: 'apercu', expires_in: 28800 });
      if (chemin.indexOf('/auth/v1/') === 0) return rep({});
      if (chemin.indexOf('/storage/v1/') === 0) return rep({ Key: 'apercu', signedURL: '' });
      var m = chemin.match(/^\/rest\/v1\/rpc\/([a-z_]+)/);
      if (m) return RPC[m[1]] ? rep(RPC[m[1]](corps(options))) : rep({ ok: true });
      m = chemin.match(/^\/rest\/v1\/([a-z_]+)/);
      if (!m) return rep({}, 404);
      if (methode === 'PATCH' && m[1] === 'demandes') {
        var d = trouver((chemin.match(/id=eq\.([0-9a-f-]+)/) || [])[1]);
        if (!d || !visible(d)) return rep({ message: 'row-level security' }, 403);
        Object.assign(d, corps(options), { updated_at: new Date().toISOString() });
        return rep(null, 204);
      }
      if (methode === 'POST' && m[1] === 'demande_notes') {
        NOTES.unshift(Object.assign(corps(options), { created_at: new Date().toISOString() }));
        return rep(null, 201);
      }
      return rep(table(m[1], chemin));
    });
  };

  // ─── Le bandeau de l'aperçu (n'existe pas dans les vraies pages) ─────────
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('div');
    b.setAttribute('role', 'note');
    b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:999;display:flex;gap:8px;'
      + 'align-items:center;flex-wrap:wrap;padding:9px 14px;background:rgba(14,30,40,.88);'
      + '-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#fff;'
      + 'font:600 13px/1.4 "Source Sans 3",system-ui,sans-serif;box-shadow:0 -4px 18px rgba(0,0,0,.18)';
    var pastille = function (lien, texte, actif) {
      return '<a href="' + lien + '" style="color:' + (actif ? '#0e1e28' : '#fff') + ';background:'
        + (actif ? '#fff' : 'transparent') + ';border:1px solid ' + (actif ? '#fff' : 'rgba(255,255,255,.45)')
        + ';padding:4px 11px;border-radius:999px;text-decoration:none">' + texte + '</a>';
    };
    var html = '<span style="background:#aa0b56;padding:2px 9px;border-radius:6px;letter-spacing:.04em">APERÇU</span>'
      + '<span style="opacity:.85;font-weight:400">Données d’exemple : rien n’est enregistré ni envoyé.</span>';
    if (page !== 'ecole') {
      html += '<span style="opacity:.75;margin-left:6px">Voir en tant que :</span>'
        + CASQUETTES.map(function (f) {
          var a = agentPour(f);
          if (!a || (page === 'tableau' && f === 'technicien')) return '';
          return pastille('?agent=' + encodeURIComponent(a.email), f.replace('_', ' '),
                          a.email.toLowerCase() === vuPar);
        }).join('');
    }
    html += '<a href="demonstration.html" style="margin-left:auto;color:#fff">← Démonstration</a>';
    b.innerHTML = html;
    document.body.appendChild(b);
    //  La casquette suit quand on passe du poste de travail au tableau de bord.
    if (params.get('agent')) document.querySelectorAll('a[href*="-APERCU.html"]').forEach(function (a) {
      var h = a.getAttribute('href'), i = h.indexOf('#');
      var base = i > -1 ? h.slice(0, i) : h, ancre = i > -1 ? h.slice(i) : '';
      a.setAttribute('href', base + (base.indexOf('?') > -1 ? '&' : '?') + 'agent='
        + encodeURIComponent(params.get('agent')) + ancre);
    });
    document.body.style.paddingBottom = '60px';
  });
})();
