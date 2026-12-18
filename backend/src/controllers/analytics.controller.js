import Item from '../models/Item.model.js';
import User from '../models/User.model.js';
import Voucher from '../models/Voucher.model.js';
import Condemnation from '../models/Condemnation.model.js';
import StockLedger from '../models/StockLedger.model.js';
import PhysicalStoreItem from '../models/PhysicalStoreItem.model.js';
import Task from '../models/Task.model.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { USER_ROLES, VOUCHER_STATUS, CONDEMNATION_STATUS } from '../utils/constants.js';

// Helper to get latest stock balances for an establishment
const getStockCounts = async (establishmentId) => {
  const [items, latestBalances] = await Promise.all([
    Item.find({ isActive: true }).select('_id minStockLevel').lean(),
    StockLedger.aggregate([
      { $match: { establishment: establishmentId } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: '$item', lastBalance: { $first: '$closingBalance' } } },
    ]),
  ]);
  const balancesByItem = new Map(latestBalances.map(({ _id, lastBalance }) => [String(_id), lastBalance]));

  return {
    stockItemsCount: latestBalances.filter(({ lastBalance }) => lastBalance > 0).length,
    lowStockCount: items.reduce((count, item) => (
      (balancesByItem.get(String(item._id)) ?? 0) < item.minStockLevel ? count + 1 : count
    ), 0),
  };
};

// Count each tagged item once. Equipment under repair or down takes precedence over location.
const byGroup = (field, model, label) => [
  { $group: {
    _id: '$' + field,
    stored: { $sum: { $cond: [{ $eq: ['$category', 'stored'] }, 1, 0] } },
    deployed: { $sum: { $cond: [{ $eq: ['$category', 'deployed'] }, 1, 0] } },
    underRepair: { $sum: { $cond: [{ $eq: ['$category', 'under_repair'] }, 1, 0] } },
    unserviceable: { $sum: { $cond: [{ $eq: ['$category', 'unserviceable'] }, 1, 0] } },
  } },
  { $lookup: { from: model.collection.name, localField: '_id', foreignField: '_id', as: 'group' } },
  { $project: {
    _id: 0, id: '$_id', name: { $ifNull: [{ $first: '$group.' + label }, 'Unknown'] },
    stored: 1, deployed: 1, underRepair: 1, unserviceable: 1,
  } },
  { $sort: { name: 1, id: 1 } },
];

const getEquipmentStats = async (scope) => {
  const [distribution] = await PhysicalStoreItem.aggregate([
    { $match: scope },
    { $project: {
      establishment: 1, item: 1,
      category: { $cond: [
        { $eq: ['$serviceability', 'serviceable'] },
        { $cond: [{ $eq: ['$status', 'stored'] }, 'stored', 'deployed'] },
        '$serviceability',
      ] },
    } },
    { $facet: {
      establishments: byGroup('establishment', User, 'establishmentName'),
      nomenclature: byGroup('item', Item, 'nomenclature'),
    } },
  ]);
  const sum = key => distribution.establishments.reduce((total, row) => total + row[key], 0);
  const storedCount = sum('stored');
  const deployedCount = sum('deployed');
  const underRepairCount = sum('underRepair');
  const unserviceableCount = sum('unserviceable');
  const serviceableCount = storedCount + deployedCount;
  return {
    distribution, storedCount, deployedCount, underRepairCount, unserviceableCount, serviceableCount,
    totalPhysicalItems: serviceableCount + underRepairCount + unserviceableCount,
  };
};

// @desc    Get Dashboard statistics depending on the user role
// @route   GET /api/v1/analytics/dashboard
// @access  Private
export const getDashboardStats = asyncHandler(async (req, res) => {
  const { role, _id } = req.user;

  if (role === USER_ROLES.MASTER) {
    // HQ Master statistics
    const [
      nomenclatureCount,
      establishmentCount,
      pendingVouchers,
      pendingCondemnations,
      equipment,
      activeTasksCount,
      recentVouchers,
      recentCondemnations,
    ] = await Promise.all([
      Item.countDocuments({ isActive: true }),
      User.countDocuments({ role: USER_ROLES.ESTABLISHMENT, isActive: true }),
      Voucher.countDocuments({ status: VOUCHER_STATUS.PENDING }),
      Condemnation.countDocuments({ status: CONDEMNATION_STATUS.PENDING }),
      getEquipmentStats({}),
      Task.countDocuments({ status: { $in: ['planned', 'active'] } }),
      Voucher.find()
        .populate('submittedBy', 'establishmentName firstName lastName')
        .sort({ createdAt: -1 })
        .limit(6),
      Condemnation.find()
        .populate('establishment', 'establishmentName')
        .sort({ createdAt: -1 })
        .limit(6),
    ]);

    res.status(200).json(
      ApiResponse.success({
        summary: {
          nomenclatureCount,
          establishmentCount,
          pendingVouchers,
          pendingCondemnations,
          ...equipment,
          activeTasksCount,
        },
        recentVouchers,
        recentCondemnations,
      })
    );
  } else {
    // Establishment Unit statistics
    const [
      pendingVouchers,
      pendingCondemnations,
      equipment,
      activeTasksCount,
      stockCounts,
      recentVouchers,
      recentCondemnations,
    ] = await Promise.all([
      Voucher.countDocuments({ submittedBy: _id, status: VOUCHER_STATUS.PENDING }),
      Condemnation.countDocuments({ establishment: _id, status: CONDEMNATION_STATUS.PENDING }),
      getEquipmentStats({ establishment: _id }),
      Task.countDocuments({ assignedEstablishment: _id, status: { $in: ['planned', 'active'] } }),
      getStockCounts(_id),
      Voucher.find({ submittedBy: _id })
        .sort({ createdAt: -1 })
        .limit(6),
      Condemnation.find({ establishment: _id })
        .sort({ createdAt: -1 })
        .limit(6),
    ]);
    const { stockItemsCount, lowStockCount } = stockCounts;

    res.status(200).json(
      ApiResponse.success({
        summary: {
          stockItemsCount,
          pendingVouchers,
          pendingCondemnations,
          lowStockCount,
          ...equipment,
          activeTasksCount,
        },
        recentVouchers,
        recentCondemnations,
      })
    );
  }
});
