import type { Request, Response } from 'express';
import type { BookingStatus } from '../models/Booking';
import { getAdminOverview, listAllBookings } from '../services/adminService';
import { verifyAndCheckInTicket } from '../services/bookingService';
import { asyncHandler } from '../utils/asyncHandler';

export const overview = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  const data = await getAdminOverview();
  res.status(200).json({
    success: true,
    data: { overview: data },
  });
});

export const bookings = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const status =
    req.query.status === 'confirmed' || req.query.status === 'cancelled'
      ? (req.query.status as BookingStatus)
      : undefined;
  const eventId = typeof req.query.eventId === 'string' ? req.query.eventId : undefined;

  const list = await listAllBookings({ status, eventId });
  res.status(200).json({
    success: true,
    data: { bookings: list },
  });
});

export const verifyTicket = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const result = await verifyAndCheckInTicket(req.body.qrPayload);
  res.status(200).json({
    success: true,
    data: result,
  });
});
