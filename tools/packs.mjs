// Vertex-coloured mesh packs. Entry: {name,file,size,axis,yaw,center,maxTris}
//  file  "packdir:ModelName" (searches raw/packs/packdir recursively for .glb/.gltf/.obj) or a path relative to raw/
//  size  metres along axis (default y); yaw degrees about Y; center=true -> origin at bbox centre instead of bottom-centre
// Run: node tools/build-assets.mjs <packname>   -> assets/<packname>.glb + .json ({name:{size:[x,y,z],tris}})
const G='low-poly-guns-pack:',T='toon-shooter:',H='lowpoly-house-interior-pack:',S='lowpoly-modular-street-pack:',P='lowpoly-public-transport:';
const P0='furniture-low-poly:';
const e=(name,file,size,o={})=>({name,file,size,...o});
const gun=(n,f,s,o={})=>e(n,f,s,{axis:'z',yaw:-90,center:true,maxTris:900,...o});
export const PACKS={
 // guns: barrel points to +Z
 guns:[gun('pistol',G+'Pistol_1',.22),gun('pistol2',G+'Pistol_5',.24),gun('revolver',G+'Revolver_1',.28),gun('smg',G+'SubmachineGun_1',.5),gun('smg2',G+'SubmachineGun_3',.55),gun('rifle',G+'AssaultRifle_1',.88),gun('rifle2',G+'AssaultRifle2_1',.9),gun('shotgun',G+'Shotgun_1',.98),gun('sawed',G+'Shotgun_SawedOff',.6),gun('sniper',G+'SniperRifle_2',1.2),
  gun('knife',T+'Knife',.32,{axis:'y',yaw:0}),gun('grenade',T+'Grenade',.13,{axis:'y',yaw:0}),gun('rocket',T+'Rocket_Launcher',1.2)],
 furniture:[e('bed_king',H+'Bed_King',1.1),e('bed_single',H+'Bed_Single',.95),e('sofa',H+'Couch_Medium1',.85),e('sofa_large',H+'Couch_Large1',.85),e('sofa_l',H+'Couch_L',.85),e('armchair',H+'Couch_Small1',.85),e('chair',H+'Chair_1',.95),e('chair_office',H+'Chair_3',1),e('stool',H+'Stool',.75),e('table_round',H+'Table_RoundSmall',.75),e('table_big',H+'Table_RoundLarge',.75),e('coffeetable',P0+'CoffeeTable',.42),e('table',P0+'Table',.76),
  e('fridge',H+'Kitchen_Fridge',1.85),e('sink',H+'Kitchen_Sink',.95),e('oven',H+'Kitchen_Oven',.95),e('cabinet',H+'Kitchen_Cabinet1',.95),e('toilet',H+'Bathroom_Toilet',.8),e('bathtub',H+'Bathroom_Bathtub',.6),e('washbasin',H+'Bathroom_Sink',.9),e('shower',H+'Bathroom_Shower1',2.1),e('washer',H+'Bathroom_WashingMachine',.9),
  e('drawer',H+'Drawer_1',.9),e('drawer2',H+'Drawer_4',.8),e('nightstand',H+'NightStand_1',.55),e('bookcase',P0+'BookCaseBooks',2),e('shelf_large',H+'Shelf_Large',1.9),e('closet',P0+'Closet',2.1),e('plant1',H+'Houseplant_1',.9),e('plant2',H+'Houseplant_4',1.2),e('plant3',H+'Houseplant_7',.6),
  e('lamp_floor',H+'Light_Floor1',1.7),e('lamp_desk',H+'Light_Desk',.45),e('chandelier',H+'Light_Chandelier',.8),e('lamp_ceiling',H+'Light_Ceiling1',.5),e('fireplace',H+'Fireplace',1.3),e('trashcan',H+'Trashcan_Cylindric',.55)],
 street:[e('streetlight',S+'Streetlight_Single',7,{maxTris:260}),e('streetlight2',S+'Streetlight_Double',7,{maxTris:360}),e('trafficlight',S+'TrafficLight',5.2,{maxTris:300}),e('sign_stop',S+'Sign_Stop',2.5,{maxTris:150}),e('cone',P+'TrafficCone',.7,{maxTris:120}),e('bicycle',P+'Bicycle',1.05,{maxTris:700}),
  e('dumpster',T+'Dumpster',1.4,{maxTris:300}),e('container',T+'Shipping_Container',2.6,{maxTris:500}),e('barrel',T+'Exploding_Barrel',1.05,{maxTris:300}),e('crate',T+'Crate',1,{maxTris:200}),e('pallet',T+'Pallet',.16,{maxTris:176}),e('boxes',T+'Cardboard_Boxes_V9KbWC8Vd6',.9,{maxTris:300}),e('barrier',T+'Barrier_Single',.95,{maxTris:200}),e('tires',T+'Tires',.7,{maxTris:300}),e('gascan',T+'Gas_Can',.45,{maxTris:300}),e('watertank',T+'Water_Tank',4,{maxTris:500}),e('health',T+'Health',.35,{maxTris:300})],
};
