/**
 * Words in an ingredient's name that speak against "vegetarian" or "vegan".
 *
 * Only ever used to say what speaks against it — never that nothing does: a
 * list of words is not a kitchen, and a guest who does not eat meat relies on
 * what is said. German names are compounds: a word that means one thing only
 * counts anywhere in one ("Rindfleischbrühe"), any other at the start or the
 * end ("Rinderhack"), never in the middle ("Tamarinde", "gehackt").
 */

/** Taken out of a name first: they contain an animal's word and are none. */
const HARMLESS =
    /austern(pilz|seitling)\p{L}*|butternu(ss|t)\p{L}*( squash)?|butter ?beans?|butterbohnen?|(erdnuss|kakao|mandel|cashew|nuss|shea|kokos)butter|(peanut|cocoa|almond|cashew|nut|coconut|vegan|plant) butter|cream of tartar|(kokos|hafer|soja|mandel|reis|cashew|dinkel|erbsen|nuss|pflanzen)-?(milch|drink|sahne|joghurt|cuisine|creme|obers)|(coconut|oat|soy|soya|almond|rice|cashew|plant|plant-based|vegan) (milk|cream|yogh?urt|cheese|butter|creamer)|cream(ed)? (corn|of coconut)|egg ?plants?|eierpflanz\p{L}*|fleischtomaten?|beefsteak tomato(es)?|beef tomato(es)?|eisbergsalat|wild ?reis|wild rice|wildkräuter\p{L}*|wild ?garlic|gans\p{L}*blümchen|gänseblümchen|(soja|tofu|vegane?s?|vegetarische?s?|veggie)[- ]?(hack\p{L}*|\p{L}*wurst|\p{L}*würst\p{L}*|speck|schnitzel|\p{L}*fleisch)|(vegane?[rs]?|vegetarische?[rs]?|vegan|vegetarian) [\p{L}-]+|milchsäure|lactic acid|buttersalat|butterkohl|butter lettuce|honigmelonen?|honeydew( melon)?|rinde vom \p{L}+|jackfruit|fruchtfleisch|(gemüse|pilz|spargel|steinpilz|tomaten|sellerie|zwiebel)fond|(gemüse|blumenkohl|sellerie|kohl|kohlrabi|tofu|auberginen|zucchini|pilz|kürbis|kartoffel|linsen|soja|rote-bete)-?(steaks?|schnitzel)|(?<=käse-?)(steaks?|schnitzel)|(frankfurter|wiener|krakauer)(?= (?!würst)\p{L})|(gyros|kebab|döner|fisch|fleisch|steak|hähnchen|hühner|geflügel)[- ]?(gewürz\p{L}*|brot|brötchen)|(poultry|seafood|meat|chicken|steak|fish) (seasoning|rub)|hot[- ]dog[- ](buns?|brötchen)|mince pies?|[\p{L}-]+,? \(?(vegan|vegetarisch|vegetarian)\)?|(cauliflower|tofu|vegetable) steaks?|(oyster|wild) mushrooms?|wild (berries|blueberries|fennel|greens|herbs|asparagus)|wildpilz\p{L}*|(muschel)nudeln?|kokosfleisch|entsafter/giu;

const list = (words: string) => words.split(/\s*,\s*/).filter(Boolean);

/** At the start or the end of a German compound, or a word of its own, with an ending. */
const compound = list(
    'fleisch, hähnchen, hühner, huhn, hühnchen, hendl, rinder, rinds, schwein, schweine, schweins, speck, schinken, wurst, würstchen, würstel, würste, lamm, puten, truthahn, enten, gänse, kalbs, hirsch, rehrücken, wildschwein, hasen, kaninchen, fisch, lachs, forelle, forellen, kabeljau, dorsch, seelachs, sardelle, sardellen, sardine, sardinen, anchovis, hering, matjes, makrele, saibling, zander, karpfen, garnele, garnelen, shrimps, krabbe, krabben, krebs, krebse, hummer, langusten, muschel, muscheln, auster, austern, tintenfisch, oktopus, pulpo, calamari, kutteln, leberkäse, innereien, faschiertes, gelatine, hack, gulasch, schmalz, grammeln, knochen, mark­knochen, blutwurst, salami, worcester, rehkeule, rehfilet, rehragout, heilbutt, schollen, seezunge, seezungen, rotbarsch, wolfsbarsch, dorade, doraden, räucheraal, pangasius, hecht, gambas, languste, sepia, crabmeat, dashi, roulade, rouladen, köfte, wachtelbrust'.replace(/­/g, '')
);
/** Only as a word of its own (with a plural): short, or part of too many others. */
const alone = list(
    'rind, kalb, gans, ente, pute, reh, wild, hase, aal, steak, steaks, tatar, tartar, tartare, filet mignon, beiried, tafelspitz, ribeye, entrecôte, rostbraten, guanciale, pancetta, prosciutto, bresaola, mortadella, speck, bacon, nduja, chorizo, salsiccia, sucuk, lardo, bratwurst, hackfleisch, mett, leber, herz, zunge, kutteln, tripe, liver, meat, meatball, meatballs, meatloaf, chicken, beef, pork, ham, lamb, mutton, goat meat, veal, turkey, duck, goose, venison, rabbit, boar, sausage, sausages, pepperoni, lard, tallow, suet, bone broth, bone marrow, gelatin, gelatine, fish, salmon, tuna, cod, trout, mackerel, herring, halibut, haddock, bass, sea bass, snapper, anchovy, anchovies, sardine, sardines, shrimp, shrimps, prawn, prawns, crab, lobster, scallop, scallops, mussel, mussels, clam, clams, oyster, oysters, squid, octopus, dashi, bonito, bonitoflocken, katsuobushi, saeujeot, ngapi, belacan, terasi, kimchi, caviar, kaviar, rogen, roe, surimi, worcestershire, worcestershire sauce, scampi, dorade, wolfsbarsch, thunfisch, gehacktes, mince, minced meat, kasseler, kassler, ossobuco, osso buco, frikadelle, frikadellen, bulette, buletten, döner, gyros, kebab, spare rib, sparerib, short rib, rippchen, brisket, sirloin, tenderloin, pastrami, foie gras, nam pla, nuoc mam, nước mắm, colatura, heilbutt, scholle, seezunge, seeteufel, seehecht, steinbutt, rotbarsch, eel, crayfish, crawfish, langoustine, marshmallow, gummibärchen, wiener, frankfurter, krakauer, cabanossi, merguez, andouille, hot dog, roastbeef, roast beef, cevapcici, ćevapčići, kofta, entrecote, ochsenschwanz, oxtail, hammel, wachtel, wachteln, quail, eisbein, serrano, coppa, landjäger, burger patty, burger patties, plaice, dover sole, lemon sole, sole fillet'
);
/** Mean nothing else, wherever in a word they stand. */
const anywhere = list(
    'fleisch, geflügel, fisch, meeresfrücht, hähnchen, hühner, hühnchen, suppenhuhn, brathuhn, perlhuhn, truthahn, schwein, schinken, speck, würst, garnele, muschel, sardelle, thunfisch, gelatine, seafood, poultry, chicken, sausage, shrimp'
);
/** At the end of a word: "Kalbsfond", "Rumpsteak", "monkfish". */
const ending = list(
    'fond, fonds, steak, steaks, schnitzel, kotelett, koteletts, huhn, barsch, fish, fishes, fishcakes, hackbraten, sauerbraten, schweinebraten, rinderbraten, lachs, wurst'
);
const MEAT_OR_FISH = new RegExp(`(${anywhere.join('|')})|(${ending.join('|')})(?!\\p{L})|(?<!\\p{L})(${compound.join('|')})|(${compound.filter((word) => word.length > 4).join('|')})(e|en|n|s)?(?!\\p{L})|(?<!\\p{L})(${alone.join('|')})s?(?!\\p{L})|(hack|filet vom (rind|schwein|kalb|lamm))(?!\\p{L})`, 'iu');

const DAIRY_EGG_HONEY = new RegExp(
    `(?<!\\p{L})(${list(
        'milch, milk, buttermilk, sahne, cream, creams, creme, crème, butter, butterschmalz, ghee, joghurt, yogurt, yoghurt, skyr, kefir, quark, topfen, obers, rahm, schmand, molke, whey, käse, cheese, parmesan, parmigiano, pecorino, grana, mozzarella, burrata, feta, halloumi, ricotta, mascarpone, gorgonzola, roquefort, brie, camembert, cheddar, gouda, gruyère, gruyere, emmentaler, manchego, provolone, provola, paneer, raclette, taleggio, stracciatella, ei, eier, eigelb, eiweiß, eiweiss, eischnee, vollei, eiklar, eidotter, dotter, egg, eggs, honig, honey, mayonnaise, mayo, aioli, milchschokolade, eierlikör, eiernudeln, custard, vanillepudding'
    ).join('|')})(?!\\p{L})|(käse|milch|sahne|butter|joghurt|quark|obers|rahm|honig|eier|mozzarella|milchschokolade|wei(ß|ss)e schokolade|white chocolate)(?!\\p{L})|(?<!\\p{L})(milch|sahne|butter|joghurt|käse|topfen|eier|honig|parmesan|vollei|eigelb)\\p{L}`,
    'iu'
);

const bare = (name: string) => name.replace(HARMLESS, ' ');

/** Meat, fish, seafood, or something made of them. */
export const speaksAgainstVegetarian = (name: string): boolean => MEAT_OR_FISH.test(bare(name));

/** That, or milk, eggs, honey and what is made of them. */
export const speaksAgainstVegan = (name: string): boolean => MEAT_OR_FISH.test(bare(name)) || DAIRY_EGG_HONEY.test(bare(name));
