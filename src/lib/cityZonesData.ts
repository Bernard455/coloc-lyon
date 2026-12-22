/**
 * Grandes villes proposées dans la recherche, avec leurs communes voisines
 * classées par population. Source : API officielle geo.api.gouv.fr (relevé du
 * 2026-12-22) : communes de la même intercommunalité (2 000 habitants et plus) ;
 * pour Paris, communes d'Île-de-France de 20 000 habitants et plus.
 * "Oullins" est conservé en plus de "Oullins-Pierre-Bénite" (fusion de 2024)
 * pour retrouver les annonces déjà enregistrées sous l'ancien nom.
 */
export const CITY_ZONES: Record<string, string[]> = {
  "Paris": [
    "Saint-Denis", "Boulogne-Billancourt", "Montreuil", "Argenteuil", "Nanterre",
    "Vitry-sur-Seine", "Asnières-sur-Seine", "Créteil", "Colombes", "Aubervilliers",
    "Aulnay-sous-Bois", "Versailles", "Courbevoie", "Rueil-Malmaison", "Champigny-sur-Marne",
    "Saint-Maur-des-Fossés", "Noisy-le-Grand", "Drancy", "Cergy", "Levallois-Perret",
    "Issy-les-Moulineaux", "Évry-Courcouronnes", "Ivry-sur-Seine", "Clichy", "Antony",
    "Le Blanc-Mesnil", "Pantin", "Villejuif", "Neuilly-sur-Seine", "Sarcelles",
    "Clamart", "Bobigny", "Meaux", "Maisons-Alfort", "Chelles",
    "Corbeil-Essonnes", "Fontenay-sous-Bois", "Saint-Ouen-sur-Seine", "Épinay-sur-Seine", "Sartrouville",
    "Sevran", "Massy", "Gennevilliers", "Bondy", "Suresnes",
    "Vincennes", "Livry-Gargan", "Rosny-sous-Bois", "La Courneuve", "Meudon",
    "Montrouge", "Melun", "Choisy-le-Roi", "Saint-Germain-en-Laye", "Alfortville",
    "Noisy-le-Sec", "Bagneux", "Puteaux", "Mantes-la-Jolie", "Bagnolet",
    "Gagny", "Garges-lès-Gonesse", "Villepinte", "Stains", "Poissy",
    "Neuilly-sur-Marne", "Pontault-Combault", "Tremblay-en-France", "Franconville", "Savigny-sur-Orge",
    "Palaiseau", "Romainville", "Conflans-Sainte-Honorine", "Châtillon", "Athis-Mons",
    "Bezons", "Villeneuve-Saint-Georges", "Châtenay-Malabry", "Sainte-Geneviève-des-Bois", "Le Perreux-sur-Marne",
    "Trappes", "Les Mureaux", "Houilles", "Villiers-sur-Marne", "Thiais",
    "Montigny-le-Bretonneux", "Nogent-sur-Marne", "Pontoise", "Plaisir", "Herblay-sur-Seine",
    "Vigneux-sur-Seine", "Goussainville", "Ris-Orangis", "L'Haÿ-les-Roses", "Savigny-le-Temple",
    "Cachan", "Viry-Châtillon", "Le Chesnay-Rocquencourt", "Chatou", "Malakoff",
    "La Garenne-Colombes", "Draveil", "Villiers-le-Bel", "Saint-Cloud", "Villemomble",
    "Guyancourt", "Fresnes", "Ermont", "Clichy-sous-Bois", "Bois-Colombes",
    "Le Plessis-Robinson", "Charenton-le-Pont", "Montfermeil", "Vanves", "Yerres",
    "Sucy-en-Brie", "Rambouillet", "Gonesse", "Taverny", "Bussy-Saint-Georges",
    "Champs-sur-Marne", "Limeil-Brévannes", "Cormeilles-en-Parisis", "Villeparisis", "Sannois",
    "Étampes", "Grigny", "Brétigny-sur-Orge", "Élancourt", "Eaubonne",
    "Villeneuve-la-Garenne", "Les Ulis", "Les Pavillons-sous-Bois", "Brunoy", "Saint-Ouen-l'Aumône",
    "Orly", "Le Kremlin-Bicêtre", "Fontenay-aux-Roses", "Montgeron", "Les Lilas",
    "Dammarie-les-Lys", "Combs-la-Ville", "Roissy-en-Brie", "Deuil-la-Barre", "Maisons-Laffitte",
    "Vélizy-Villacoublay", "Torcy", "Gif-sur-Yvette", "Montigny-lès-Cormeilles", "Mantes-la-Ville",
    "Sèvres", "Montereau-Fault-Yonne", "Achères", "Arcueil", "Longjumeau",
    "Neuilly-Plaisance", "Saint-Michel-sur-Orge", "Montmorency", "Morsang-sur-Orge", "Lagny-sur-Marne",
    "Saint-Gratien", "Saint-Cyr-l'École", "Ozoir-la-Ferrière", "Le Plessis-Trévise", "Saint-Mandé",
    "Bourg-la-Reine", "Villeneuve-le-Roi", "Sceaux", "Carrières-sous-Poissy", "Maurepas",
    "Chaville", "Joinville-le-Pont", "La Celle-Saint-Cloud", "Mitry-Mory", "Chilly-Mazarin"
  ],
  "Marseille": [
    "Martigues", "Aubagne", "Istres", "Salon-de-Provence", "La Ciotat",
    "Vitrolles", "Marignane", "Miramas", "Les Pennes-Mirabeau", "Gardanne",
    "Allauch", "Pertuis", "Châteauneuf-les-Martigues", "Fos-sur-Mer", "Port-de-Bouc",
    "Bouc-Bel-Air", "Berre-l'Étang", "Auriol", "Rognac", "Septèmes-les-Vallons",
    "Plan-de-Cuques", "Pélissanne", "Trets", "Gignac-la-Nerthe", "Fuveau",
    "Cabriès", "Lambesc", "Lançon-Provence", "La Fare-les-Oliviers", "Velaux",
    "Roquevaire", "Saint-Chamas", "Port-Saint-Louis-du-Rhône", "Éguilles", "Venelles",
    "Sausset-les-Pins", "Eyguières", "Sénas", "Carnoux-en-Provence", "Meyreuil",
    "Saint-Victoret", "Cassis", "La Penne-sur-Huveaune", "Gémenos", "La Bouilladisse",
    "Cuges-les-Pins", "Saint-Mitre-les-Remparts", "Mallemort", "Saint-Cannat", "Le Puy-Sainte-Réparade",
    "Saint-Zacharie", "Ventabren", "Roquefort-la-Bédoule", "Simiane-Collongue", "Peypin",
    "Ensuès-la-Redonne", "Carry-le-Rouet", "Grans", "La Roque-d'Anthéron", "Rousset",
    "Peyrolles-en-Provence", "Le Rove", "Ceyreste", "Rognes", "Gréasque",
    "Jouques", "Mimet", "La Destrousse", "Meyrargues", "Coudoux",
    "Peynier", "Saint-Savournin", "Alleins", "Charleval", "Le Tholonet",
    "Châteauneuf-le-Rouge", "Cadolive", "Vernègues", "Lamanon", "Belcodène"
  ],
  "Lyon": [
    "Villeurbanne", "Vénissieux", "Vaulx-en-Velin", "Saint-Priest", "Caluire-et-Cuire",
    "Bron", "Oullins-Pierre-Bénite", "Meyzieu", "Rillieux-la-Pape", "Décines-Charpieu",
    "Tassin-la-Demi-Lune", "Sainte-Foy-lès-Lyon", "Givors", "Saint-Genis-Laval", "Saint-Fons",
    "Écully", "Francheville", "Mions", "Craponne", "Corbas",
    "Chassieu", "Feyzin", "Grigny-sur-Rhône", "Dardilly", "Irigny",
    "Neuville-sur-Saône", "Saint-Didier-au-Mont-d'Or", "Sathonay-Camp", "Fontaines-sur-Saône", "La Mulatière",
    "Saint-Cyr-au-Mont-d'Or", "Champagne-au-Mont-d'Or", "Jonage", "Genay", "Saint-Genis-les-Ollières",
    "Charbonnières-les-Bains", "Vernaison", "Charly", "Collonges-au-Mont-d'Or", "La Tour-de-Salvagny",
    "Limonest", "Marcy-l'Étoile", "Quincieux", "Montanay", "Lissieu",
    "Solaize", "Saint-Germain-au-Mont-d'Or", "Fontaines-Saint-Martin", "Albigny-sur-Saône", "Cailloux-sur-Fontaines",
    "Couzon-au-Mont-d'Or", "Sathonay-Village", "Oullins"
  ],
  "Toulouse": [
    "Colomiers", "Tournefeuille", "Blagnac", "Cugnaux", "Balma",
    "Saint-Orens-de-Gameville", "L'Union", "Castelginest", "Saint-Jean", "Villeneuve-Tolosane",
    "Aucamville", "Launaguet", "Cornebarrieu", "Pibrac", "Beauzelle",
    "Saint-Jory", "Aussonne", "Saint-Alban", "Bruguières", "Quint-Fonsegrives",
    "Mondonville", "Fenouillet", "Gratentour", "Montrabé", "Seilh",
    "Lespinasse", "Fonbeauzard", "Gagnac-sur-Garonne", "Brax", "Drémil-Lafage",
    "Flourens"
  ],
  "Nice": [
    "Cagnes-sur-Mer", "Saint-Laurent-du-Var", "Vence", "Carros", "La Trinité",
    "La Gaude", "Saint-André-de-la-Roche", "Drap", "Levens", "Villefranche-sur-Mer",
    "Tourrette-Levens", "Cap-d'Ail", "Saint-Jeannet", "Gattières", "Beaulieu-sur-Mer",
    "Saint-Martin-du-Var", "Colomars", "Aspremont", "Falicon", "Èze"
  ],
  "Nantes": [
    "Saint-Herblain", "Rezé", "Saint-Sébastien-sur-Loire", "Orvault", "Vertou",
    "Couëron", "Carquefou", "La Chapelle-sur-Erdre", "Bouguenais", "Sainte-Luce-sur-Loire",
    "Thouaré-sur-Loire", "Basse-Goulaine", "Les Sorinières", "Sautron", "Bouaye",
    "La Montagne", "Saint-Jean-de-Boiseau", "Le Pellerin", "Indre", "Saint-Aignan-Grandlieu",
    "Mauves-sur-Loire", "Brains", "Saint-Léger-les-Vignes"
  ],
  "Montpellier": [
    "Castelnau-le-Lez", "Lattes", "Juvignac", "Saint-Jean-de-Védas", "Villeneuve-lès-Maguelone",
    "Pérols", "Le Crès", "Grabels", "Pignan", "Baillargues",
    "Fabrègues", "Cournonterral", "Vendargues", "Jacou", "Castries",
    "Prades-le-Lez", "Clapiers", "Saint-Georges-d'Orques", "Montferrier-sur-Lez", "Saint-Brès",
    "Cournonsec", "Lavérune", "Saint-Drézéry", "Sussargues", "Restinclières",
    "Beaulieu", "Saint-Geniès-des-Mourgues", "Murviel-lès-Montpellier", "Saussan"
  ],
  "Strasbourg": [
    "Schiltigheim", "Illkirch-Graffenstaden", "Lingolsheim", "Bischheim", "Ostwald",
    "Hœnheim", "Souffelweyersheim", "Geispolsheim", "Eckbolsheim", "Vendenheim",
    "Eschau", "La Wantzenau", "Oberhausbergen", "Fegersheim", "Mundolsheim",
    "Reichstett", "Plobsheim", "Wolfisheim", "Holtzheim", "Lampertheim",
    "Lipsheim", "Achenheim", "Oberschaeffolsheim", "Entzheim", "Mittelhausbergen"
  ],
  "Bordeaux": [
    "Mérignac", "Pessac", "Talence", "Villenave-d'Ornon", "Saint-Médard-en-Jalles",
    "Bègles", "Gradignan", "Cenon", "Lormont", "Le Bouscat",
    "Eysines", "Bruges", "Floirac", "Ambarès-et-Lagrave", "Blanquefort",
    "Le Haillan", "Le Taillan-Médoc", "Parempuyre", "Artigues-près-Bordeaux", "Bassens",
    "Carbon-Blanc", "Martignas-sur-Jalle", "Saint-Aubin-de-Médoc", "Bouliac", "Ambès",
    "Saint-Louis-de-Montferrand"
  ],
  "Lille": [
    "Tourcoing", "Roubaix", "Villeneuve-d'Ascq", "Wattrelos", "Marcq-en-Barœul",
    "Lambersart", "Armentières", "Loos", "La Madeleine", "Mons-en-Barœul",
    "Wasquehal", "Halluin", "Croix", "Ronchin", "Faches-Thumesnil",
    "Hem", "Wattignies", "Haubourdin", "Roncq", "Lys-lez-Lannoy",
    "Mouvaux", "Seclin", "Saint-André-lez-Lille", "Comines", "Marquette-lez-Lille",
    "Wambrechies", "Annœullin", "Neuville-en-Ferrain", "Bondues", "Lesquin",
    "Leers", "La Chapelle-d'Armentières", "Pérenchies", "Linselles", "Houplines",
    "Wavrin", "Quesnoy-sur-Deûle", "La Bassée", "Santes", "Sainghin-en-Weppes",
    "Baisieux", "Wervicq-Sud", "Erquinghem-Lys", "Bauvin", "Bousbecque",
    "Hallennes-lez-Haubourdin", "Sequedin", "Provin", "Toufflers", "Templemars",
    "Allennes-les-Marais", "Houplin-Ancoisne", "Fretin", "Salomé", "Chéreng",
    "Emmerin", "Lezennes", "Willems", "Sainghin-en-Mélantois", "Capinghem",
    "Verlinghem", "Frelinghien", "Herlies", "Fournes-en-Weppes", "Lompret",
    "Prémesques"
  ],
  "Rennes": [
    "Bruz", "Cesson-Sévigné", "Saint-Jacques-de-la-Lande", "Betton", "Pacé",
    "Chantepie", "Saint-Grégoire", "Le Rheu", "Chartres-de-Bretagne", "Thorigné-Fouillard",
    "Noyal-Châtillon-sur-Seiche", "Vern-sur-Seiche", "Mordelles", "Acigné", "Vezin-le-Coquet",
    "Gévezé", "Orgères", "Saint-Gilles", "Laillé", "Bourgbarré",
    "La Chapelle-des-Fougeretz", "L'Hermitage", "Chavagne", "Pont-Péan", "Romillé",
    "Nouvoitou", "Montgermont", "Saint-Erblon", "Corps-Nuds", "Cintré",
    "Saint-Armel", "Chevaigné", "La Chapelle-Thouarault", "Brécé"
  ],
  "Toulon": [
    "La Seyne-sur-Mer", "Hyères", "Six-Fours-les-Plages", "La Garde", "La Valette-du-Var",
    "La Crau", "Ollioules", "Le Pradet", "Carqueiranne", "Saint-Mandrier-sur-Mer",
    "Le Revest-les-Eaux"
  ],
  "Reims": [
    "Tinqueux", "Bétheny", "Cormontreuil", "Fismes", "Bezannes",
    "Witry-lès-Reims", "Saint-Brice-Courcelles", "Warmeriville", "Bazancourt", "Taissy",
    "Muizon"
  ],
  "Saint-Étienne": [
    "Saint-Chamond", "Firminy", "Rive-de-Gier", "Le Chambon-Feugerolles", "Andrézieux-Bouthéon",
    "Roche-la-Molière", "Unieux", "Sorbiers", "La Ricamarie", "Villars",
    "La Talaudière", "Saint-Jean-Bonnefonds", "Saint-Priest-en-Jarez", "Saint-Genest-Lerpt", "Saint-Galmier",
    "Lorette", "La Grand-Croix", "L'Horme", "Saint-Paul-en-Jarez", "La Fouillouse",
    "Fraisses", "Genilac", "Saint-Martin-la-Plaine", "Saint-Héand", "L'Étrat"
  ],
  "Le Havre": [
    "Montivilliers", "Gonfreville-l'Orcher", "Harfleur", "Sainte-Adresse", "Octeville-sur-Mer",
    "Saint-Romain-de-Colbosc", "Fontaine-la-Mallet", "Criquetot-l'Esneval", "Épouville", "Gainneville"
  ],
  "Dijon": [
    "Chenôve", "Talant", "Chevigny-Saint-Sauveur", "Fontaine-lès-Dijon", "Quetigny",
    "Longvic", "Saint-Apollinaire", "Marsannay-la-Côte", "Neuilly-Crimolois", "Plombières-lès-Dijon",
    "Perrigny-lès-Dijon", "Sennecey-lès-Dijon"
  ],
  "Angers": [
    "Loire-Authion", "Trélazé", "Avrillé", "Les Ponts-de-Cé", "Saint-Barthélemy-d'Anjou",
    "Verrières-en-Anjou", "Montreuil-Juigné", "Bouchemaine", "Longuenée-en-Anjou", "Mûrs-Erigné",
    "Beaucouzé", "Rives-du-Loir-en-Anjou", "Écouflant", "Saint-Léger-de-Linières", "Sainte-Gemmes-sur-Loire",
    "Briollay", "Saint-Lambert-la-Potherie", "Le Plessis-Grammoire", "Cantenay-Épinard", "Feneu",
    "Saint-Clément-de-la-Place"
  ],
  "Grenoble": [
    "Saint-Martin-d'Hères", "Échirolles", "Fontaine", "Meylan", "Saint-Égrève",
    "Seyssinet-Pariset", "Sassenage", "Le Pont-de-Claix", "Eybens", "Varces-Allières-et-Risset",
    "Vif", "Seyssins", "Claix", "Gières", "Vizille",
    "Domène", "La Tronche", "Saint-Martin-le-Vinoux", "Corenc", "Vaulnaveys-le-Haut",
    "Jarrie", "Fontanil-Cornillon", "Champ-sur-Drac", "Saint-Georges-de-Commiers", "Brié-et-Angonnes",
    "Noyarey", "Saint-Paul-de-Varces", "Poisat"
  ],
  "Nîmes": [
    "Saint-Gilles", "Marguerittes", "Manduel", "Milhaud", "Bouillargues",
    "Garons", "Caveirac", "Clarensac", "Poulx", "Redessan",
    "Caissargues", "Générac", "Bernis", "Saint-Geniès-de-Malgoirès", "Rodilhan",
    "La Calmette", "Bezouce", "Langlade", "Saint-Chaptes"
  ],
  "Aix-en-Provence": [
    "Martigues", "Aubagne", "Istres", "Salon-de-Provence", "La Ciotat",
    "Vitrolles", "Marignane", "Miramas", "Les Pennes-Mirabeau", "Gardanne",
    "Allauch", "Pertuis", "Châteauneuf-les-Martigues", "Fos-sur-Mer", "Port-de-Bouc",
    "Bouc-Bel-Air", "Berre-l'Étang", "Auriol", "Rognac", "Septèmes-les-Vallons",
    "Plan-de-Cuques", "Pélissanne", "Trets", "Gignac-la-Nerthe", "Fuveau",
    "Cabriès", "Lambesc", "Lançon-Provence", "La Fare-les-Oliviers", "Velaux",
    "Roquevaire", "Saint-Chamas", "Port-Saint-Louis-du-Rhône", "Éguilles", "Venelles",
    "Sausset-les-Pins", "Eyguières", "Sénas", "Carnoux-en-Provence", "Meyreuil",
    "Saint-Victoret", "Cassis", "La Penne-sur-Huveaune", "Gémenos", "La Bouilladisse",
    "Cuges-les-Pins", "Saint-Mitre-les-Remparts", "Mallemort", "Saint-Cannat", "Le Puy-Sainte-Réparade",
    "Saint-Zacharie", "Ventabren", "Roquefort-la-Bédoule", "Simiane-Collongue", "Peypin",
    "Ensuès-la-Redonne", "Carry-le-Rouet", "Grans", "La Roque-d'Anthéron", "Rousset",
    "Peyrolles-en-Provence", "Le Rove", "Ceyreste", "Rognes", "Gréasque",
    "Jouques", "Mimet", "La Destrousse", "Meyrargues", "Coudoux",
    "Peynier", "Saint-Savournin", "Alleins", "Charleval", "Le Tholonet",
    "Châteauneuf-le-Rouge", "Cadolive", "Vernègues", "Lamanon", "Belcodène"
  ],
  "Clermont-Ferrand": [
    "Cournon-d'Auvergne", "Chamalières", "Pont-du-Château", "Beaumont", "Aubière",
    "Gerzat", "Cébazat", "Lempdes", "Romagnat", "Ceyrat",
    "Le Cendre", "Royat", "Aulnat", "Saint-Genès-Champanelle", "Blanzat",
    "Orcines", "Châteaugay", "Pérignat-lès-Sarliève", "Nohanent"
  ],
  "Le Mans": [
    "Allonnes", "Coulaines", "Arnage", "Mulsanne", "Yvré-l'Évêque",
    "Sargé-lès-le-Mans", "Champagné", "Ruaudin", "Saint-Saturnin", "La Milesse",
    "Rouillon", "Saint-Georges-du-Bois", "La Chapelle-Saint-Aubin"
  ],
  "Brest": [
    "Guipavas", "Plouzané", "Plougastel-Daoulas", "Le Relecq-Kerhuon", "Guilers",
    "Gouesnou", "Bohars"
  ],
  "Tours": [
    "Joué-lès-Tours", "Saint-Cyr-sur-Loire", "Saint-Pierre-des-Corps", "Saint-Avertin", "Chambray-lès-Tours",
    "Fondettes", "La Riche", "Ballan-Miré", "Luynes", "Notre-Dame-d'Oé",
    "Chanceaux-sur-Choisille", "Savonnières", "La Membrolle-sur-Choisille", "Rochecorbon", "Parçay-Meslay",
    "Mettray"
  ],
  "Amiens": [
    "Longueau", "Camon", "Salouël", "Rivery", "Boves",
    "Saleux", "Pont-de-Metz"
  ],
  "Annecy": [
    "Fillière", "Poisy", "Epagny Metz-Tessy", "Saint-Jorioz", "Sevrier",
    "Groisy", "Argonay", "Villaz", "Chavanod", "Alby-sur-Chéran",
    "Saint-Félix", "Veyrier-du-Lac"
  ],
  "Limoges": [
    "Panazol", "Couzeix", "Isle", "Feytiat", "Le Palais-sur-Vienne",
    "Condat-sur-Vienne", "Verneuil-sur-Vienne", "Rilhac-Rancon", "Boisseuil", "Saint-Just-le-Martel",
    "Le Vigen", "Saint-Gence", "Veyrac", "Chaptelat"
  ],
  "Metz": [
    "Montigny-lès-Metz", "Woippy", "Marly", "Moulins-lès-Metz", "Le Ban-Saint-Martin",
    "Ars-sur-Moselle", "Longeville-lès-Metz", "Saint-Julien-lès-Metz", "Scy-Chazelles", "Augny",
    "Amanvillers", "Plappeville"
  ],
  "Besançon": [
    "Saint-Vit", "Saône", "Thise", "Miserey-Salines", "École-Valentin",
    "Les Auxons", "Franois", "Avanne-Aveney", "Pouilley-les-Vignes", "Montferrand-le-Château",
    "Roche-lez-Beaupré", "Pirey", "Chemaudin et Vaux", "Châtillon-le-Duc", "Serre-les-Sapins"
  ],
  "Perpignan": [
    "Canet-en-Roussillon", "Saint-Estève", "Cabestany", "Saint-Laurent-de-la-Salanque", "Rivesaltes",
    "Le Soler", "Bompas", "Toulouges", "Canohès", "Le Barcarès",
    "Saleilles", "Pollestres", "Sainte-Marie-la-Mer", "Villeneuve-de-la-Raho", "Pézilla-la-Rivière",
    "Torreilles", "Espira-de-l'Agly", "Villelongue-de-la-Salanque", "Baho", "Saint-Hippolyte",
    "Ponteilla", "Saint-Féliu-d'Avall", "Saint-Nazaire", "Baixas", "Llupia",
    "Estagel", "Corneilla-la-Rivière"
  ],
  "Orléans": [
    "Olivet", "Saint-Jean-de-Braye", "Fleury-les-Aubrais", "Saran", "Saint-Jean-de-la-Ruelle",
    "La Chapelle-Saint-Mesmin", "Ingré", "Saint-Jean-le-Blanc", "Chécy", "Saint-Denis-en-Val",
    "Saint-Pryvé-Saint-Mesmin", "Ormes", "Saint-Cyr-en-Val", "Semoy", "Saint-Hilaire-Saint-Mesmin",
    "Mardié", "Boigny-sur-Bionne"
  ],
  "Rouen": [
    "Saint-Étienne-du-Rouvray", "Sotteville-lès-Rouen", "Le Grand-Quevilly", "Le Petit-Quevilly", "Mont-Saint-Aignan",
    "Elbeuf", "Bois-Guillaume", "Canteleu", "Oissel-sur-Seine", "Maromme",
    "Déville-lès-Rouen", "Caudebec-lès-Elbeuf", "Grand-Couronne", "Darnétal", "Petit-Couronne",
    "Saint-Aubin-lès-Elbeuf", "Bihorel", "Saint-Pierre-lès-Elbeuf", "Le Mesnil-Esnard", "Notre-Dame-de-Bondeville",
    "Bonsecours", "Malaunay", "Franqueville-Saint-Pierre", "Cléon", "Le Trait",
    "Le Houlme", "Duclair", "Boos", "Isneauville", "Saint-Léger-du-Bourg-Denis",
    "Amfreville-la-Mi-Voie", "Saint-Jacques-sur-Darnétal", "Houppeville", "Tourville-la-Rivière", "La Neuville-Chant-d'Oisel",
    "La Londe", "Saint-Pierre-de-Varengeville", "Belbeuf", "Sainte-Marguerite-sur-Duclair"
  ],
  "Mulhouse": [
    "Wittenheim", "Illzach", "Rixheim", "Kingersheim", "Riedisheim",
    "Wittelsheim", "Pfastatt", "Brunstatt-Didenheim", "Lutterbach", "Sausheim",
    "Habsheim", "Bollwiller", "Staffelfelden", "Richwiller", "Morschwiller-le-Bas",
    "Pulversheim", "Baldersheim", "Zillisheim", "Ruelisheim", "Ungersheim",
    "Ottmarsheim"
  ],
  "Caen": [
    "Hérouville-Saint-Clair", "Ifs", "Mondeville", "Ouistreham", "Colombelles",
    "Thue et Mue", "Blainville-sur-Orne", "Fleury-sur-Orne", "Cormelles-le-Royal", "Giberville",
    "Bretteville-sur-Odon", "Verson", "Biéville-Beuville", "Troarn", "Carpiquet",
    "Hermanville-sur-Mer", "Démouville", "Bourguébus", "Louvigny", "Colleville-Montgomery",
    "Rots", "Lion-sur-Mer", "Saint-Germain-la-Blanche-Herbe", "Saint-Contest", "Mathieu",
    "Cuverville", "Soliers", "Saint-Manvieu-Norrey", "Épron", "Cairon"
  ],
  "Nancy": [
    "Vandœuvre-lès-Nancy", "Laxou", "Villers-lès-Nancy", "Maxéville", "Saint-Max",
    "Jarville-la-Malgrange", "Tomblaine", "Essey-lès-Nancy", "Malzéville", "Laneuveville-devant-Nancy",
    "Ludres", "Heillecourt", "Seichamps", "Pulnoy", "Saulxures-lès-Nancy",
    "Fléville-devant-Nancy", "Houdemont"
  ],
  "Poitiers": [
    "Buxerolles", "Jaunay-Marigny", "Saint-Benoît", "Chauvigny", "Vouneuil-sous-Biard",
    "Migné-Auxances", "Mignaloux-Beauvoir", "Chasseneuil-du-Poitou", "Saint-Georges-lès-Baillargeaux", "Fontaine-le-Comte",
    "Montamisé", "Ligugé", "Dissay", "Beaumont Saint-Cyr", "Saint-Julien-l'Ars",
    "Lusignan", "Rouillé", "Sèvres-Anxaumont"
  ],
  "Pau": [
    "Billère", "Lons", "Lescar", "Jurançon", "Gan",
    "Idron", "Bizanos", "Gelos", "Artiguelouve"
  ],
  "La Rochelle": [
    "Aytré", "Périgny", "Lagord", "Puilboreau", "Châtelaillon-Plage",
    "Dompierre-sur-Mer", "Nieul-sur-Mer", "Saint-Xandre", "Sainte-Soulle", "Angoulins",
    "La Jarrie", "Marsilly", "L'Houmeau", "La Jarne", "Salles-sur-Mer",
    "Saint-Médard-d'Aunis", "Saint-Rogatien", "Vérines", "Esnandes"
  ],
  "Avignon": [
    "Le Pontet", "Villeneuve-lès-Avignon", "Vedène", "Morières-lès-Avignon", "Entraigues-sur-la-Sorgue",
    "Les Angles", "Rochefort-du-Gard", "Caumont-sur-Durance", "Roquemaure", "Saint-Saturnin-lès-Avignon",
    "Pujaut", "Velleron", "Saze", "Sauveterre"
  ]
};
