import Item from '../models/Item.model.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { USER_ROLES } from '../utils/constants.js';
import { saveItemImage, deleteItemImage } from '../config/itemImages.js';

// Roll back newly stored files if any upload or the database write fails.
const withImages = async (files, persist) => {
  const results = await Promise.allSettled((files || []).map(saveItemImage));
  const images = results.filter(result => result.status === 'fulfilled').map(result => result.value);
  try {
    const failure = results.find(result => result.status === 'rejected');
    if (failure) throw failure.reason;
    return await persist(images);
  } catch (error) {
    await Promise.allSettled(images.map(image => deleteItemImage(image.publicId)));
    throw error;
  }
};

// @desc    Create new Nomenclature Item
// @route   POST /api/v1/items
// @access  Private (Master Only)
export const createItem = asyncHandler(async (req, res) => {
  if (req.user.role !== USER_ROLES.MASTER) {
    throw ApiError.forbidden('Only Master HQ can create nomenclature items');
  }

  const { nomenclature, unitOfIssue, ledgerFolio, description, minStockLevel } = req.body;

  // Check duplicates
  const existingNomenclature = await Item.findOne({ nomenclature });
  if (existingNomenclature) {
    throw ApiError.conflict('An item with this nomenclature already exists');
  }
  const existingFolio = await Item.findOne({ ledgerFolio });
  if (existingFolio) {
    throw ApiError.conflict('An item with this ledger folio already exists');
  }

  const item = await withImages(req.files, images => Item.create({
    nomenclature,
    unitOfIssue,
    ledgerFolio,
    description,
    minStockLevel,
    images,
  }));

  res.status(201).json(ApiResponse.created(item, 'Nomenclature item created successfully'));
});

// @desc    Get all Nomenclature Items
// @route   GET /api/v1/items
// @access  Private
export const getItems = asyncHandler(async (req, res) => {
  const { search, limit = 100, page = 1 } = req.query;

  const query = { isActive: true };

  if (search) {
    query.$or = [
      { nomenclature: { $regex: search, $options: 'i' } },
      { ledgerFolio: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Item.find(query)
      .sort({ nomenclature: 1 })
      .skip(skip)
      .limit(Number(limit)),
    Item.countDocuments(query),
  ]);

  res.status(200).json(
    ApiResponse.success({
      items,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / limit),
      },
    })
  );
});

// @desc    Get single item details
// @route   GET /api/v1/items/:id
// @access  Private
export const getItemById = asyncHandler(async (req, res) => {
  const item = await Item.findOne({ _id: req.params.id, isActive: true });
  if (!item) throw ApiError.notFound('Item not found');
  res.status(200).json(ApiResponse.success(item));
});

// @desc    Update nomenclature details (adds new images; does NOT delete existing ones unless removeImageIds is sent)
// @route   PUT /api/v1/items/:id
// @access  Private (Master Only)
export const updateItem = asyncHandler(async (req, res) => {
  if (req.user.role !== USER_ROLES.MASTER) {
    throw ApiError.forbidden('Only Master HQ can modify nomenclature items');
  }

  const { nomenclature, unitOfIssue, ledgerFolio, description, minStockLevel, removeImageIds } = req.body;

  const item = await Item.findById(req.params.id);
  if (!item) throw ApiError.notFound('Item not found');

  if (nomenclature && nomenclature !== item.nomenclature) {
    const existing = await Item.findOne({ nomenclature });
    if (existing) throw ApiError.conflict('An item with this nomenclature already exists');
    item.nomenclature = nomenclature;
  }
  if (ledgerFolio && ledgerFolio !== item.ledgerFolio) {
    const existing = await Item.findOne({ ledgerFolio });
    if (existing) throw ApiError.conflict('An item with this ledger folio already exists');
    item.ledgerFolio = ledgerFolio;
  }
  if (unitOfIssue) item.unitOfIssue = unitOfIssue;
  if (description !== undefined) item.description = description;
  if (minStockLevel !== undefined) item.minStockLevel = minStockLevel;

  const toRemove = new Set(Array.isArray(removeImageIds) ? removeImageIds : [removeImageIds]);
  const removed = item.images.filter(img => toRemove.has(img.publicId));
  const retained = item.images.filter(img => !toRemove.has(img.publicId));
  const slots = 5 - retained.length;
  if (req.files?.length && slots <= 0) {
    throw ApiError.badRequest('Maximum 5 images reached. Remove some before adding new ones.');
  }

  await withImages(req.files?.slice(0, slots), images => {
    item.images = [...retained, ...images];
    return item.save();
  });
  await Promise.all(removed.map(img => deleteItemImage(img.publicId)));
  res.status(200).json(ApiResponse.success(item, 'Item updated successfully'));
});

// @desc    Soft-delete Nomenclature Item (also removes all Cloudinary images)
// @route   DELETE /api/v1/items/:id
// @access  Private (Master Only)
export const deleteItem = asyncHandler(async (req, res) => {
  if (req.user.role !== USER_ROLES.MASTER) {
    throw ApiError.forbidden('Only Master HQ can remove nomenclature items');
  }

  const item = await Item.findById(req.params.id);
  if (!item) throw ApiError.notFound('Item not found');

  // Delete all Cloudinary images
  if (item.images && item.images.length > 0) {
    await Promise.all(item.images.map((img) => deleteItemImage(img.publicId)));
    item.images = [];
  }

  item.isActive = false;
  await item.save();

  res.status(200).json(ApiResponse.success(null, 'Item deleted successfully'));
});
