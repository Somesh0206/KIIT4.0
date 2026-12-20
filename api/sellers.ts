import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAdminRequest } from './_lib/auth.js';
import {
  getCollections,
  getFallbackStore,
  type SellerRecord,
} from './_lib/mongodb.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');

  try {
    const { storage, sellersCollection } = await getCollections();

    if (req.method === 'GET') {
      if (!verifyAdminRequest(req)) {
        return res.status(401).json({
          ok: false,
          error: 'Admin login required to view the sellers database.',
        });
      }

      if (storage === 'mongodb' && sellersCollection) {
        const docs = await sellersCollection
          .find({}, { projection: { _id: 0 } })
          .sort({ createdAt: -1 })
          .limit(100)
          .toArray();
        return res.status(200).json({
          ok: true,
          dataset: 'sellers',
          storage: 'mongodb',
          count: docs.length,
          records: docs,
        });
      }

      const fallback = getFallbackStore();
      return res.status(200).json({
        ok: true,
        dataset: 'sellers',
        storage: 'local-fallback',
        count: fallback.sellers.length,
        records: fallback.sellers,
      });
    }

    if (req.method === 'POST') {
      const body = (req.body ?? {}) as Partial<SellerRecord>;
      const record: SellerRecord = {
        id: body.id || `seller-${Date.now()}`,
        sellerName: String(body.sellerName || 'Local Farmer').trim(),
        farmOrStoreName: String(body.farmOrStoreName || 'Village Farm').trim(),
        address: String(body.address || 'Odisha Corridor').trim(),
        villageId: String(body.villageId || 'vil-pipili'),
        villageName: String(body.villageName || 'Pipili'),
        category:
          body.category === 'fruit' || body.category === 'grocery'
            ? body.category
            : 'vegetable',
        itemName: String(body.itemName || 'Fresh Produce').trim(),
        cropId: String(body.cropId || 'tomatoes'),
        weightKg: Number(body.weightKg) || 60,
        pickupWindow: String(body.pickupWindow || '6:00 AM'),
        splitFare:
          typeof body.splitFare === 'number' ? body.splitFare : undefined,
        soloAutoFare:
          typeof body.soloAutoFare === 'number' ? body.soloAutoFare : undefined,
        truckId: body.truckId,
        truckName: body.truckName,
        createdAt: body.createdAt || new Date().toISOString(),
      };

      if (storage === 'mongodb' && sellersCollection) {
        await sellersCollection.updateOne(
          { id: record.id },
          { $set: record },
          { upsert: true }
        );
        return res.status(201).json({
          ok: true,
          dataset: 'sellers',
          storage: 'mongodb',
          record,
        });
      }

      const fallback = getFallbackStore();
      fallback.sellers.unshift(record);
      return res.status(201).json({
        ok: true,
        dataset: 'sellers',
        storage: 'local-fallback',
        record,
      });
    }

    if (req.method === 'DELETE') {
      if (!verifyAdminRequest(req)) {
        return res.status(401).json({
          ok: false,
          error: 'Admin login required to clear the sellers database.',
        });
      }

      if (storage === 'mongodb' && sellersCollection) {
        await sellersCollection.deleteMany({});
      } else {
        const fallback = getFallbackStore();
        fallback.sellers.length = 0;
      }
      return res.status(200).json({ ok: true, dataset: 'sellers', storage });
    }

    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Database error',
    });
  }
}
