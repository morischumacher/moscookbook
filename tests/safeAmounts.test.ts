/** Amounts and names that must never come out as something else */
import { suite, check, equal } from './harness';
import { toBase, toMetric, unitOf } from '../src/lib/units';
import { parseIngredientLine } from '../src/lib/recipeParser';
import { capitalized } from '../src/lib/ingredientParts';
import { formReadyRows } from '../src/lib/formRows';
import { convertQuantity } from '../src/lib/ingredientUnits';
import { DEFAULT_UNITS } from '../src/lib/shoppingParts';
import { dietConflicts } from '../src/lib/tags';
import { displayName, ingredientKey, sameThing } from '../src/lib/ingredientNames';
import { aisleOf, lineFromText, linesFor, mergeInto } from '../src/lib/shopping';

const cups = (quantity: number, name: string) => {
    const read = toMetric({ quantity, quantityMax: null, unit: 'cups' }, name, 'de');
    return `${read.quantity} ${read.unit}`;
};
const row = (name: string, quantity: number | null, unit: string | null) => ({ name, quantity, quantityMax: null, unit });

export default function safeAmountsTests() {
    suite('safe amounts: a cup weighs what this ingredient weighs');
    equal('cream cheese is no grated cheese', cups(2, 'cream cheese, softened'), '455 g');
    equal('nor is Frischkäse', cups(2, 'Frischkäse'), '455 g');
    equal('cottage cheese', cups(1, 'cottage cheese'), '225 g');
    equal('ricotta', cups(1, 'Ricotta'), '225 g');
    equal('almond flour is light', cups(1, 'almond flour'), '96 g');
    equal('Mandelmehl too', cups(1, 'Mandelmehl'), '96 g');
    equal('peanut butter is heavier than butter', cups(1, 'peanut butter'), '270 g');
    equal('Erdnussbutter too', cups(1, 'Erdnussbutter'), '270 g');
    equal('icing sugar', cups(1, 'powdered sugar, sifted'), '115 g');
    equal('flour in its usual words', cups(1, 'all-purpose flour'), '125 g');
    equal('unsalted butter', cups(1, 'Unsalted butter, softened'), '225 g');
    equal('grated parmesan', cups(1, 'Parmesan, gerieben'), '100 g');
    equal('dry rice', cups(1, 'Basmatireis'), '185 g');
    suite('safe amounts: what is not known is not weighed');
    for (const name of ['puffed rice', 'Puffreis', 'rice noodles', 'rice, cooked', 'gekochter Reis', 'butternut squash', 'butter beans', 'sugar snap peas', 'goats cheese', 'coconuts', 'Käsekuchenboden', 'Buttermilch', 'rice vinegar', 'feta, crumbled', 'soft breadcrumbs', 'fresh bread crumbs', 'Semmelbrösel, frisch'])
        equal(`${name} stays a volume`, cups(1, name), '240 ml');

    suite('safe amounts: t is a teaspoon, T a tablespoon');
    equal('t', unitOf('t')?.id, 'tsp');
    equal('T', unitOf('T')?.id, 'tbsp');
    equal('T.', unitOf('T.')?.id, 'tbsp');
    equal('"1 t salt"', parseIngredientLine('1 t salt'), { amount: '1 tsp', item: 'salt' });
    equal('"1 T butter"', parseIngredientLine('1 T butter'), { amount: '1 tbsp', item: 'butter' });
    equal('"2 T. sugar"', parseIngredientLine('2 T. sugar'), { amount: '2 tbsp', item: 'sugar' });
    equal('"1/2 t baking soda"', parseIngredientLine('1/2 t baking soda'), { amount: '1/2 tsp', item: 'baking soda' });
    equal('no unit where there is none', parseIngredientLine('1 thick slice'), { amount: '1', item: 'thick slice' });
    equal('"2 T-Bone-Steaks"', parseIngredientLine('2 T-Bone-Steaks'), { amount: '2', item: 'T-Bone-Steaks' });
    equal('a lone t is never made a T', capitalized('t salt'), 't salt');
    equal('typed on the list', lineFromText('1 t salt')?.amount, 5);

    suite('safe amounts: nothing is rewritten on the way in');
    const rows = [{ amount: '2 cups', item: 'Cream cheese' }, { amount: '4 oz', item: 'Parmesan' }, { amount: '1 TL', item: 'Koriander, gemahlen' }];
    equal('every amount as it was written', formReadyRows(rows).map((entry) => entry.amount), ['2 cups', '4 oz', '1 TL']);
    equal('a teaspoon is no half bunch', convertQuantity(1, 'TL', 'Bund', DEFAULT_UNITS.coriander), null);
    equal('20 g onion is no half onion', convertQuantity(20, 'g', '', DEFAULT_UNITS.onion), null);
    equal('fourteen spring onions are two bunches', convertQuantity(14, '', 'Bund', DEFAULT_UNITS['spring-onion']), 2);

    suite('diet: only what speaks against it is said');
    const against = (names: string[]) => dietConflicts(names);
    for (const name of ['Austernsauce', 'oyster sauce', 'Dashi', 'Bonitoflocken', 'Kutteln', 'Guanciale', 'Prosciutto', 'Forelle', 'Krabben', 'Oktopus', 'Kaninchen', 'Gans', 'Schmalz', 'Faschiertes', 'Beiried', 'Pancetta', 'Kabeljau', 'Hühnerbrühe', 'Worcestersauce', 'Gelatine', 'Hackfleisch', 'Rinderhack', 'Speck', 'fish sauce', 'Kalbsfond', 'Thunfisch', 'ground beef', 'Entenbrust', 'Saeujeot', 'Nduja', 'Leberkäse', 'Tatar', 'Lammkeule', 'Rindfleischbrühe', 'Rindfleischsuppe', 'Kalbfleischfond', 'Geflügelfond', 'Wildfond', 'Fond', 'Thunfischfilet', 'Thunfischsteaks', 'Weißfischfilet', 'Suppenhuhn', 'Gehacktes', 'mince', 'chickens', 'ducks', 'monkfish', 'swordfish', 'catfish', 'crayfish', 'cuttlefish', 'fishcakes', 'Geflügel', 'Geflügelbrühe', 'Meeresfrüchte', 'seafood', 'poultry', 'Schnitzel', 'Kotelett', 'Kasseler', 'Rumpsteak', 'Ossobuco', 'Frikadellen', 'Döner', 'spare ribs', 'brisket', 'nam pla', 'Heilbutt', 'Scholle', 'Marshmallows', 'Schweineschnitzel', 'Wiener Schnitzel', 'Wiener Würstchen', 'Frankfurter', 'Roastbeef', 'Rouladen', 'Cevapcici', 'Köfte', 'Entrecote', 'Ochsenschwanz', 'oxtail', 'Rehkeule', 'Wachteln', 'Serrano', 'burger patties', 'Heilbuttfilet', 'Schollenfilet', 'Seezungenfilet', 'Wolfsbarschfilet', 'Doraden', 'Räucheraal', 'Pangasius', 'Hecht', 'Gambas', 'Languste', 'Dashipulver', 'crabmeat'])
        equal(`${name} is not vegetarian`, against([name]).vegetarian, [name]);
    for (const name of ['Topfen', 'Obers', 'Halloumi', 'Gorgonzola', 'Butter', 'Ei', 'Eigelb', 'Honig', 'Schlagobers', 'Sauerrahm', 'cream cheese', 'Bergkäse', 'egg yolks', 'Joghurt', 'Mayonnaise', 'Burrata', 'Büffelmozzarella', 'Vollmilchschokolade', 'weiße Schokolade', 'weisse Schokolade', 'Vollei', 'Volleipulver', 'Eiweiss', 'Eischnee', 'Eigelbe', 'Parmesanrinde', 'Käseschnitzel']) {
        equal(`${name} is not vegan`, against([name]).vegan, [name]);
        equal(`${name} is no meat`, against([name]).vegetarian, []);
    }
    for (const name of ['Zwiebeln, gehackt', 'Tamarinde', 'Wildreis', 'Hafermilch', 'Kokosmilch', 'vegane Butter', 'Erdnussbutter', 'Eisbergsalat', 'Weizenmehl', 'Räuchertofu', 'Reis', 'Butternusskürbis', 'Austernpilze', 'eggplant', 'cream of tartar', 'peanut butter', 'coconut cream', 'Kakaobutter', 'Rinde vom Brot', 'Wildkräuter', 'Fleischtomaten', 'Entsafter', 'Gansblümchen', 'ginger', 'Sojahack', 'oyster mushrooms', 'wild mushrooms', 'Gemüsefond', 'Blumenkohlsteak', 'veganes Schnitzel', 'Muschelnudeln', 'Kohlrabischnitzel', 'Fondant', 'Wildpilze', 'Zwetschgen', 'Kichererbsen', 'Leinsamen', 'Frankfurter Kräuter', 'Frankfurter grüne Soße', 'Gyros-Gewürz', 'Kebab-Gewürz', 'Döner-Brot', 'hot dog buns', 'poultry seasoning', 'seafood seasoning', 'Auberginenschnitzel', 'Zucchinischnitzel', 'Pilzschnitzel', 'Kürbissteak', 'Auberginensteak', 'Tomatenfond', 'Selleriefond', 'Zwiebelfond', 'Wiener Zucker', 'mince pies', 'Marshmallows vegan', 'Marshmallows (vegan)', 'Sole'])
        equal(`${name}: nothing against it`, against([name]), { vegetarian: [], vegan: [] });
    equal('kimchi often has fish sauce', against(['Kimchi']).vegetarian, ['Kimchi']);
    equal('the name as written', against(['Mehl', 'Austernsauce (3 EL)']).vegan, ['Austernsauce (3 EL)']);

    suite('shopping: different things stay different lines');
    const key = ingredientKey;
    check('chicken and vegetable stock', key('Hühnerbrühe') !== key('Gemüsebrühe'));
    check('chicken stock and just stock', key('Hühnerbrühe') !== key('Brühe'));
    equal('chicken stock in both languages', key('Hühnerbrühe'), key('chicken broth'));
    equal('chicken stock is called that', displayName('Hühnerbrühe', 'de', 500, 'volume'), 'Hühnerbrühe');
    equal('and in English', displayName('Hühnerbrühe', 'en', 500, 'volume'), 'chicken stock');
    for (const [a, b] of [['Kartoffelstärke', 'Speisestärke'], ['Panko', 'Semmelbrösel'], ['Gochugaru', 'Chiliflocken'], ['Thai-Basilikum', 'Basilikum'], ['Trockenhefe', 'Frischhefe'], ['Schmand', 'saure Sahne'], ['smoked paprika', 'Paprikapulver'], ['griechischer Joghurt', 'Joghurt'], ['Rinderbrühe', 'Hühnerbrühe'], ['Koriander, gemahlen', 'Koriander'], ['Tomaten, getrocknet', 'Tomaten'], ['Basil, dried', 'Basil'], ['Paprikapulver, geräuchert', 'Paprikapulver'], ['Hefe, frisch', 'Hefe']])
        check(`${a} / ${b}`, key(a) !== key(b));
    equal('ground cinnamon is cinnamon', key('Zimt, gemahlen'), key('Zimt'));
    equal('fresh yeast as an import writes it', key('Hefe, frisch'), key('Frischhefe'));
    equal('dried paprika is paprika', key('Paprikapulver, gemahlen'), key('Paprikapulver'));
    equal('chopped coriander is coriander', key('Koriander, gehackt'), key('Koriander'));
    const list = mergeInto([], linesFor([row('Koriander, gemahlen', 1, 'TL'), row('Koriander, gehackt', 1, 'Bund'), row('Hühnerbrühe', 500, 'ml'), row('Gemüsebrühe', 500, 'ml')], 1, 'A')).creates;
    equal('four lines', list.length, 4);
    equal('the ground one says so', list[0].name, 'Koriander, gemahlen');
    equal('and is with the spices', [list[0].aisle, aisleOf('Koriander, gemahlen')], ['pantry', 'pantry']);
    equal('and is measured as written', toBase({ quantity: 1, quantityMax: null, unit: 'TL' }, 'Koriander, gemahlen')?.key, 'spoon');
    check('an old card "Brühe" does not swallow chicken stock', !sameThing('Hühnerbrühe', { de: 'Brühe', en: 'Stock' }));
    check('nor "Koriander" the ground one', !sameThing('Koriander, gemahlen', { de: 'Koriander', en: 'Coriander' }));
    check('its own names are still its', sameThing('green onions', { de: 'Frühlingszwiebeln', en: 'Spring onions' }));
    check('a name the list does not know is the card\'s', sameThing('Saeujeot', { de: 'Fermentierte Garnelen', en: '' }));
}
