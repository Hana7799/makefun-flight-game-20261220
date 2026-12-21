// SALTWIND AIR data tables: every count in the title is a real table here.
// 36 islands, 56 routes, 14 seaplanes, 30 upgrades, 18 squalls,
// 15 rival pilots, 20 harbour events, 14 cargo kinds, plus the v2
// systems in their own files (3 lightning gates, 4 photo-safari
// targets, 12 VIP passengers) and the v3 systems: 8 moving harbour
// decks, 12 airframe faults with repair/swap calls, 5 fuel-horizon
// rings per leg with ballast trim and a graded flare.
// Coral seaplanes on pontoons, buoy slaloms over a turquoise lagoon,
// storm rings to rob, a guest to delight, water landings at dusk.
// Tables are authored as compact tuples and expanded once at load, so the
// engine and renderer only ever see plain named objects.
export const TITLE = 'SALTWIND AIR: LAND ON THE MOVING HARBOUR! · 36 Islands, 56 Routes, 14 Seaplanes, 30 Upgrades, 18 Squalls, 15 Rivals';

// [name, biome, roof colour] — biome drives nothing but flavour text today;
// the colour is used for house roofs on the island and its chart dot.
export const ISLANDS = [
  ['Coral Post','lagoon','#ff7a59'],['Turtle Cay','shoal','#2ec4b6'],
  ['Palmshadow','palm','#43aa8b'],['Brine Dock','harbour','#457b9d'],
  ['Ember Atoll','volcano','#ef476f'],['Mango Shoal','orchard','#ffb703'],
  ['Gullspire','cliff','#f9c74f'],['Ternmarket','market','#f3722c'],
  ['Low Lantern','marsh','#43aa8b'],['Vesper Holm','forest','#577590'],
  ['Salt Chapel','chapel','#e9c46a'],['Rookery Nine','rookery','#6a4c93'],
  ['Amber Lagoon','lagoon','#ffb703'],['Fogmother','fog','#8ecae6'],
  ['Copperfin','mine','#bc6c25'],['Wren Hollow','hollow','#606c38'],
  ['Squallledger','ledger','#264653'],['Pearl Diver','lagoon','#00b4d8'],
  ['High Postmaster','peak','#e63946'],['Nettle Bay','bay','#74c69d'],
  ['Osprey Table','mesa','#dda15e'],['Quiet Quay','quay','#a8dadc'],
  ['Emberfall','volcano','#ef476f'],['Last Lighthouse','lighthouse','#ffd166'],
  ['Whalebone Cove','cove','#90e0c0'],['Sailmaker Isle','sail','#f4a259'],
  ['Dusk Anchor','anchor','#e76f51'],['First Buoy','buoy','#06d6a0'],
  ['Aurora Rookery','aurora','#7b5ea7'],['Copper Halo Cay','storm','#b5651d'],
  ['Gazette Shoal','photo','#e9c46a'],['Opera Steps','opera','#c9184a'],
  ['Pitching Harbour','deck','#0e7c86'],['Ballast Cay','ballast','#606c38'],
  ['Faultline Shoal','fault','#bc4749'],['Fuel Horizon','fuel','#f77f00'],
].map(([name,biome,color],i)=>({id:i,name,biome,color}));

// Cargo has real weight: heavy crates pay more but sink faster and turn slower.
// [name, pay in credits, HUD icon word, kg] — copper is the sinker, the
// Postmaster's hat is nearly weightless and pays like a joke should.
export const CARGO = [
  ['love letters',40,'MAIL',18],['seed satchels',55,'SEED',42],
  ['brass clockwork',90,'GEARS',96],['squall charts',75,'CHARTS',30],
  ['honey jars',60,'HONEY',58],['sail silk',85,'SILK',36],
  ['medicine vials',120,'MEDS',44],['copper ingots',150,'COPPER',180],
  ['fresh mangoes',70,'MANGO',74],['the Postmaster\u2019s hat',200,'HAT',6],
  ['gazette film rolls',95,'FILM',22],['opera scores, waterproofed',110,'SCORE',48],
  ['spare aileron, gift-wrapped',130,'SPARE',64],['harbourmaster\u2019s pencil case',160,'PENCIL',9],
].map(([name,pay,icon,kg],i)=>({id:i,name,pay,icon,kg}));

// 56 routes: four chapters of fourteen island-hopping legs. Generated, not
// hand-listed, but deterministic: from/to stride through the island table so
// consecutive legs hop around the archipelago, buoys cycle 4-7, squalls
// thicken by chapter, and base pay climbs 65c + 7c per route. The final
// chapter is the harbour chapter: pitching decks, fault calls on every
// leg, aurora overhead, and the Opera Singer judging every splash.
export const ROUTES = Array.from({length:56},(_,i)=>{
  const from=(i*5+Math.floor(i/6))%36;
  let to=(from+3+(i%7))%36; if(to===from) to=(to+1)%36;
  return {id:i,chapter:Math.floor(i/14)+1,from,to,cargo:i%14,
    buoys:4+(i%4),squalls:1+Math.floor(i/15),pay:65+i*7,
    name:`Route ${i+1}: ${ISLANDS[from].name} → ${ISLANDS[to].name}`};
});

// [name, cost, cruise speed, sink rate, hull, blurb] — later planes cruise
// faster, sink slower and take more squall wear, priced for a full campaign.
export const SEAPLANES = [
  ['Puddle Jumper',0,54,1.05,70,'Two pontoons and a brave little prop.'],
  ['Coral Cub',180,56,0.95,85,'The lagoon post standard. Honest spray.'],
  ['Palmshadow Special',420,58,0.86,95,'Canvas that glows faintly at dusk.'],
  ['Copperfin Dart',750,62,0.9,100,'Fast, twitchy, beloved by show-offs.'],
  ['Vesper Albatross',1150,60,0.72,120,'Skims for hours on a rumour of lift.'],
  ['Squallledger Rig',1700,64,0.78,140,'Iron-braced for squall-front work.'],
  ['Emberfall Phoenix',2500,67,0.68,150,'Warm sea-breeze seems to follow it.'],
  ['Whalebone Skimmer',3200,69,0.64,160,'Surfs whale wakes like they owe it money.'],
  ['Dusk Anchor',3900,71,0.6,175,'Lands on water so softly the fish applaud.'],
  ['The Postmaster',4700,74,0.55,190,'One pontoon is a sail. The other is a promise.'],
  ['Lightning Rod Special',5600,76,0.52,205,'Copper wingtips. The squalls know its name.'],
  ['Aurora Mail Queen',6800,79,0.48,225,'Flies the last chapter like a rumour with pontoons.'],
  ['Harbour Deck Runner',7900,81,0.46,240,'Built to kiss a pitching deck and leave smiling.'],
  ['Fuel Horizon Queen',9200,84,0.44,260,'Drinks every ring on the horizon. Thirsty royalty.'],
].map(([name,cost,cruise,sink,hull,blurb],i)=>({id:i,name,cost,cruise,sink,hull,blurb}));

// [name, cost, stat kind, amount] — kinds: sink/lift/buoy/cargo/hull/speed,
// splash (pays on touchdown), the v2 kinds charge/photo/mood, and the v3
// kinds: deck (richer harbour rendezvous grade), fault (richer repair/
// swap calls), fuel (fatter ring drink) and ballast (wider trim sweet spot).
export const UPGRADES = [
  ['Waxed Canvas I',90,'sink',-0.07],['Waxed Canvas II',200,'sink',-0.07],['Waxed Canvas III',380,'sink',-0.09],
  ['Longer Spars I',110,'lift',0.12],['Longer Spars II',240,'lift',0.12],['Longer Spars III',430,'lift',0.16],
  ['Brass Compass',80,'buoy',28],['Buoy-Sight Lens',190,'buoy',38],['Postmaster\u2019s Eye',360,'buoy',55],
  ['Padded Cargo Pod',100,'cargo',0.15],['Honeycomb Pod',230,'cargo',0.2],['Feather-Lined Vault',420,'cargo',0.3],
  ['Oak Pontoons',120,'hull',20],['Iron Pontoons',260,'hull',30],['Squallledger Frame',470,'hull',45],
  ['Tailwind Ribbons',95,'speed',2],['Dive Fins',215,'speed',3],['Phoenix Tail',400,'speed',4],
  ['Splash Skirts',150,'splash',35],['Butter Pontoons',340,'splash',70],
  ['Copper Wingtip Rod',260,'charge',0.35],['Gazette Long Lens',240,'photo',0.4],
  ['Velvet Cabin Seat',220,'mood',0.4],['Storm-Chaser Rig',520,'charge',0.45],
  ['Deck Approach Rig',280,'deck',0.3],['Harbourmaster\u2019s Pencil',540,'deck',0.35],
  ['In-Flight Tool Kit',250,'fault',0.3],['Swapmeet Spare Locker',480,'fault',0.35],
  ['Horizon Fuel Scoop',270,'fuel',0.3],['Ballast Trim Rails',230,'ballast',1],
].map(([name,cost,kind,amount],i)=>({id:i,name,cost,kind,amount}));

// 18 named squalls / sea weathers: [name, wind speed, wind bearing, blurb].
// Wind is a real drift vector in the engine, not just a label.
export const WEATHERS = [
  ['Glass Calm',0,0,'No wind. Pure sea-breeze or pure regret.'],
  ['Trade Wind',6,90,'A steady easterly gift.'],
  ['Salt Breeze',4,200,'Smells of brine and second chances.'],
  ['Kestrel Gusts',9,45,'Punchy lift near the cliffs.'],
  ['Fogmother\u2019s Veil',3,310,'Buoys glow through the murk.'],
  ['Ember Updraft',5,160,'Warm air off the volcano.'],
  ['Rookery Squall',11,260,'The birds know something.'],
  ['Lantern Drift',4,20,'Slow air, long golden light.'],
  ['Copper Crosswind',8,130,'Mind the drift on splashdown.'],
  ['Squallledger Front',13,285,'Named, priced, and coming anyway.'],
  ['Pearl Monsoon',10,70,'Rain that pays in lift.'],
  ['The Long Exhale',7,340,'The whole lagoon breathes out.'],
  ['Whalebone Blow',9,115,'Spray, song, and a free push home.'],
  ['Dusk Anchor Gale',12,300,'Last light, first regrets. Land soft.'],
  ['Copper Halo Storm',14,272,'Its lightning gates hang low and generous.'],
  ['Aurora Veil',5,355,'Green fire over the rookery. Photograph it.'],
  ['Pitching Harbour Swell',9,188,'The deck nods. Time your window.'],
  ['Faultline Crosswind',11,96,'Asymmetric air for asymmetric airframes.'],
].map(([name,wind,dir,blurb],i)=>({id:i,name,wind,dir,blurb}));

// 15 rival pilots racing every leg; skill ramps 0.80 -> 1.36 down the list,
// so Sister Vesper and below are genuinely hard to beat to the lane, and
// the harbour-runners at the bottom race the deck window, not the mail.
export const RIVALS = [
  ['Mara Kestrel','never brakes'],['Old Tam Gull','reads clouds like letters'],
  ['Ivo Copperfin','dives first, thinks later'],['Sister Vesper','silent, always ahead'],
  ['Pip Rookery','nine years old, terrifying'],['Captain Brine','retired, allegedly'],
  ['Ana Lantern','flies by lamplight'],['The Fogmother','may not exist'],
  ['Postmaster Wren','your boss. Watching.'],['Sailmaker Jo','trims canvas mid-flight'],
  ['Whalebone Rue','races the whales. Wins.'],
  ['Vera Voltage','drinks lightning gates for breakfast'],
  ['The Aurora Fox','only flies the last chapter. Somehow always there.'],
  ['Deckhand Dario','lands on moving decks for fun. Show-off.'],
  ['Captain Horizon','never lands thirsty. Every ring, every leg.'],
].map(([name,tag],i)=>({id:i,name,tag,skill:0.8+i*0.04}));

// 20 harbour events offered after a splashdown: [text, choice A, choice B].
// The engine maps each choice to a reward kind (credits/score/hull/upgrade).
export const EVENTS = [
  ['A fisher waves a spare thermos.','Take the tea (+hull)','Trade a stamp (+credits)'],
  ['Gulls have nested on a pontoon.','Shoo gently (+score)','Hire them as lookouts (+lift)'],
  ['The harbourmaster owes you a favour.','Cash it in (+credits)','Ask for repairs (+hull)'],
  ['A rival left a note: "nice splash."','Frame it (+score)','Race them tomorrow (+speed)'],
  ['Squall charts need redrawing.','Help redraw (+credits)','Study them (+buoy sight)'],
  ['Sail silk in the rigging!','Patch the wing (+hull)','Sell the silk (+credits)'],
  ['The lighthouse keeper is lonely.','Stay for supper (+hull)','Deliver early (+score)'],
  ['A sea-breeze map, half-finished.','Finish it (+lift)','Sell copies (+credits)'],
  ['Bees. So many bees.','Honey for the road (+credits)','Bee escort (+score)'],
  ['Your shadow crosses a whale.','Wave (+score)','Surf its wake (+lift)'],
  ['The Postmaster inspects your logbook.','Show the buoys (+score)','Show the receipts (+credits)'],
  ['A spare sail, sun-bleached.','Fit it (+speed)','Trade it (+hull)'],
  ['Sailmakers offer free stitching.','Stitch the wing (+hull)','Sell the thread (+credits)'],
  ['A buoy tender shares mango.','Eat (+score)','Chart the buoys (+buoy sight)'],
  ['The gazette wants your storm photos.','Sell the roll (+credits)','Keep the cover shot (+score)'],
  ['Your passenger left a glowing review.','Frame it (+score)','Cash the goodwill (+credits)'],
  ['The harbourmaster grades your deck pass.','Frame the pencil grade (+score)','Ask for deck tips (+deck rig)'],
  ['An engineer offers a mid-air swap lesson.','Learn the swap (+tool kit)','Sell the spare (+credits)'],
  ['Fuel Horizon crew waves a full jerry can.','Top up free (+fuel scoop)','Trade stamps (+credits)'],
  ['Ballast bags need re-trimming at the dock.','Fit trim rails (+ballast)','Patch the canvas (+hull)'],
].map(([text,a,b],i)=>({id:i,text,a,b}));

// Live counts, read by the title screen so the chip can never drift.
export const COUNTS = {islands:ISLANDS.length,routes:ROUTES.length,
  planes:SEAPLANES.length,upgrades:UPGRADES.length,weathers:WEATHERS.length,
  rivals:RIVALS.length,events:EVENTS.length,cargo:CARGO.length};
