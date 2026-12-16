for (const name of ['measurements','ecology','nest-plans','nest','colony','workers','foraging']) {
  require('../src/'+name+'.js');
}
module.exports = { Eco:global.Eco, Colony:global.Colony, Labels:global.Labels, Measured:global.Measured, Architecture:global.Architecture };
