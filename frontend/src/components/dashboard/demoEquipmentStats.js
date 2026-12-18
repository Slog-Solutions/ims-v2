// Example holdings for the dashboard preview only.
const establishments = [
  ['Trg Bn I', 420, 180, 95, 55, 28],
  ['HQ Coy', 210, 140, 80, 40, 20],
  ['105 Engr', 190, 160, 90, 45, 22],
  ['Depot Rk', 160, 130, 75, 35, 18],
  ['Fld Park', 175, 135, 70, 38, 19],
  ['Signals', 260, 190, 110, 50, 25],
];

const nomenclature = [
  ['Nylon Rope', 325, 170, 90, 55, 24],
  ['Tool Kit', 225, 140, 85, 38, 20],
  ['Work Gloves', 245, 195, 110, 48, 21],
  ['Safety Boots', 240, 165, 95, 52, 27],
  ['Measuring Tape', 150, 110, 55, 30, 15],
  ['Storage Box', 230, 155, 85, 40, 25],
];

function rows(groups) {
  return groups.map(([name, serviceable, stored, deployed, underRepair, transit]) =>
    ({ id: name, name, serviceable, stored, deployed, underRepair, transit }));
}

const distribution = { establishments: rows(establishments), nomenclature: rows(nomenclature) };
const sum = key => distribution.establishments.reduce((total, row) => total + row[key], 0);

export const demoEquipmentStats = {
  distribution,
  serviceableCount: sum('serviceable'),
  storedCount: sum('stored'),
  underRepairCount: sum('underRepair'),
  operationsCount: sum('deployed') + sum('transit'),
  totalPhysicalItems: ['serviceable', 'stored', 'deployed', 'underRepair', 'transit'].reduce((n, key) => n + sum(key), 0),
};
