// Ten survey sites. The field camera follows a different subject on each of
// three dives. A paired photograph is a second angle on the same encounter.
export const surveys=[
  [65,[
    ['dugong',20,'Dugong','Watch the sand billow around the muzzle. Can you spot the remora riding along?',21],
    ['nurse',1,'Tawny nurse shark','From above, watch how tightly the sharks pack into the shallows.',3],
    ['tiger',18,'Tiger shark','Look for the turtle turning its shell towards the shark.',19]
  ]],
  [1250,[
    ['wrasse',9,'Humphead wrasse','Look for the lines around the eye and the ridge above the forehead.'],
    ['grouper',8,'Coral grouper','The grouper tips headfirst towards a gap in the reef.',10],
    ['moray',11,'Moray eel','Look between the rocks for a face framed by coral.']
  ]],
  [1640,[
    ['harlequin',12,'Harlequin shrimp','Follow the blue patches down to the claws gripping the sea star.',14],
    ['lionfish',13,'Lionfish','Look for the striped fins spread like a fan above the shrimp.'],
    ['leopardPup',75,'Leopard shark','First the silhouette inside its egg case, then a close look at the pup.',76]
  ]],
  [2740,[
    ['humpback',77,'Humpback whale','Follow the spiral of bubbles towards the fish gathered in the middle.',45],
    ['menhaden',44,'Menhaden','Watch the silver sides flash as the school turns together.'],
    ['bluefin',64,'Bluefin tuna','Look for the little yellow fins running back towards the tail.']
  ]],
  [3230,[
    ['hatUrchin',66,'Green sea urchin','One shell makes a hat. The next urchin is carrying a whole collection.',67],
    ['porcelain',29,'Porcelain crab','Zoom out from the tiny fans to see the colony covering the rocks.',30],
    ['eelpout',33,'Eelpout','Look for the bright orange face peering through the kelp.',35]
  ]],
  [4170,[
    ['seahorse',42,'Long-snouted seahorse','Find the narrow snout among the blades of kelp.'],
    ['lumpsucker',50,'Dwarf lumpsucker','Look through the red eggs for tiny eyes, then meet a hatchling.',52],
    ['hermit',43,'Hermit crab','Spot the two little eyes just above the sand.']
  ]],
  [4940,[
    ['blenny',38,'Blenny','Only the eyes and the striped snout break the surface.'],
    ['rockfish',34,'Rockfish','Follow the jagged row of spines along its back.'],
    ['pickerel',41,'Pickerel','The view pulls back to reveal a whole field of round nests.',40]
  ]],
  [5830,[
    ['finWhale',53,'Fin whale','Look down on the white spiral left by a feeding whale.',55],
    ['rightWhale',27,'Southern right whale','Compare the dark adult with the pale calf underwater.',28],
    ['krill',54,'Antarctic krill','Look for black eyes and coral-red markings in the transparent swarm.']
  ]],
  [7280,[
    ['seaAngel',61,'Sea angel','Watch the two delicate wings beat on either side of the orange core.'],
    ['icefish',60,'Icefish','The wide eyes sit high above a remarkably broad mouth.']
  ]],
  [10000,[
    ['spider',56,'Giant sea spider','Trace the thin gold legs against the white sponge.'],
    ['glassSponge',57,'Glass sponge','Look for the pale chimneys rising from the seafloor.'],
    ['isopod',58,'Giant Antarctic isopod','Count the overlapping plates across its back.']
  ]]
];
export const surveyPlates=Object.fromEntries(surveys.flatMap(([at,group])=>
  group.map(([key,id,name,note,second],i)=>[key,[at,id,name,note,false,second,i,group.length]])));
