import type { Request, Response } from 'express';
import {
  bookEventTickets,
  cancelUserBooking,
  generateBookingPdfForUser,
  getUserBookings,
  resendBookingEmailForUser,
} from '../services/bookingService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

export const bookEvent = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const booking = await bookEventTickets(req.user.id, req.params.id, req.body.tickets);
  res.status(201).json({
    success: true,
    data: { booking },
  });
});

export const getMyBookings = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const bookings = await getUserBookings(req.user.id);
  res.status(200).json({
    success: true,
    data: { bookings },
  });
});

export const cancelBooking = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const booking = await cancelUserBooking(req.user.id, req.params.id);
  res.status(200).json({
    success: true,
    data: { booking },
  });
});

export const downloadTicketPdf = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }

    const { filename, buffer } = await generateBookingPdfForUser(req.user.id, req.params.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(buffer);
  }
);

export const resendTicketEmail = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }

    const emailDelivery = await resendBookingEmailForUser(req.user.id, req.params.id);
    res.status(200).json({
      success: true,
      data: { emailDelivery },
    });
  }
);
