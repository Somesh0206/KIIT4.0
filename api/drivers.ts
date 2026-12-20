import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAdminRequest } from './_lib/auth.js';
import {
  getCollections,
  getFallbackStore,
  type DriverRecord,
} from './_lib/mongodb.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');

  try {
    const { storage, driversCollection } = await getCollections();

    if (req.method === 'GET') {
      if (!verifyAdminRequest(req)) {
        return res.status(401).json({
          ok: false,
          error: 'Admin login required to view the drivers database.',
        });
      }

      if (storage === 'mongodb' && driversCollection) {
        const docs = await driversCollection
          .find({}, { projection: { _id: 0 } })
          .sort({ createdAt: -1 })
          .limit(100)
          .toArray();
        return res.status(200).json({
          ok: true,
          dataset: 'drivers',
          storage: 'mongodb',
          count: docs.length,
          records: docs,
        });
      }

      const fallback = getFallbackStore();
      return res.status(200).json({
        ok: true,
        dataset: 'drivers',
        storage: 'local-fallback',
        count: fallback.drivers.length,
        records: fallback.drivers,
      });
    }

    if (req.method === 'POST') {
      const body = (req.body ?? {}) as Partial<DriverRecord>;
      const record: DriverRecord = {
        id: body.id || `driver-${Date.now()}`,
        driverName: String(body.driverName || 'Corridor Driver').trim(),
        vehicleModel: String(body.vehicleModel || 'Tata Ace Gold').trim(),
        plateNumber: String(body.plateNumber || 'OD-02-NEW-0001')
          .trim()
          .toUpperCase(),
        departureWindow: String(body.departureWindow || '6:00 – 7:00 AM').trim(),
        corridorId:
          body.corridorId === 'khordha-bbsr' || body.corridorId === 'bbsr-khordha'
            ? body.corridorId
            : 'pipili-bbsr',
        maxCapacityKg: Number(body.maxCapacityKg) || 500,
        driverAccepted: Boolean(body.driverAccepted),
        driverExtraEarnings: Number(body.driverExtraEarnings) || 0,
        isCustomDriver: body.isCustomDriver ?? true,
        createdAt: body.createdAt || new Date().toISOString(),
      };

      if (storage === 'mongodb' && driversCollection) {
        await driversCollection.updateOne(
          { id: record.id },
          { $set: record },
          { upsert: true }
        );
        return res.status(201).json({
          ok: true,
          dataset: 'drivers',
          storage: 'mongodb',
          record,
        });
      }

      const fallback = getFallbackStore();
      const idx = fallback.drivers.findIndex((d) => d.id === record.id);
      if (idx >= 0) {
        fallback.drivers[idx] = record;
      } else {
        fallback.drivers.unshift(record);
      }

      return res.status(201).json({
        ok: true,
        dataset: 'drivers',
        storage: 'local-fallback',
        record,
      });
    }

    if (req.method === 'PATCH') {
      const body = (req.body ?? {}) as {
        id?: string;
        driverAccepted?: boolean;
        driverExtraEarnings?: number;
      };
      if (!body.id) {
        return res.status(400).json({ ok: false, error: 'Missing driver id' });
      }

      const updates: Partial<DriverRecord> = {};
      if (typeof body.driverAccepted === 'boolean') {
        updates.driverAccepted = body.driverAccepted;
      }
      if (typeof body.driverExtraEarnings === 'number') {
        updates.driverExtraEarnings = body.driverExtraEarnings;
      }

      if (storage === 'mongodb' && driversCollection) {
        await driversCollection.updateOne({ id: body.id }, { $set: updates });
        return res.status(200).json({ ok: true, dataset: 'drivers', storage });
      }

      const fallback = getFallbackStore();
      const target = fallback.drivers.find((d) => d.id === body.id);
      if (target) {
        Object.assign(target, updates);
      }
      return res.status(200).json({ ok: true, dataset: 'drivers', storage });
    }

    if (req.method === 'DELETE') {
      if (!verifyAdminRequest(req)) {
        return res.status(401).json({
          ok: false,
          error: 'Admin login required to clear the drivers database.',
        });
      }

      if (storage === 'mongodb' && driversCollection) {
        await driversCollection.deleteMany({ isCustomDriver: true });
      } else {
        const fallback = getFallbackStore();
        fallback.drivers = fallback.drivers.filter((d) => !d.isCustomDriver);
      }
      return res.status(200).json({ ok: true, dataset: 'drivers', storage });
    }

    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Database error',
    });
  }
}
