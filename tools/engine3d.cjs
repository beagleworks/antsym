// Identical loading order for the headless simulations and the browser.
for (const name of ['measurements','ecology','nest-plans','inclines','relief','burrows','excavation','colony','workers','foraging','walk3d']){
  require('../src/'+name+'.js');
}
module.exports={Eco:global.Eco,Colony:global.Colony,Labels:global.Labels,Measured:global.Measured,
  Architecture:global.Architecture,Terrain:global.Terrain};
