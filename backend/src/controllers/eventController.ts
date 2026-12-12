import type { Request, Response } from 'express';
import {
  addSeatsToEvent,
  createEvent,
  deleteEvent,
  getEventDetails,
  listEvents,
  searchEvents,
  updateEvent,
} from '../services/eventService';
import { asyncHandler } from '../utils/asyncHandler';
import type { SearchEventsQuery } from '../validators/eventValidator';

export const create = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const event = await createEvent(req.body);
  res.status(201).json({
    success: true,
    data: { event },
  });
});

export const list = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const sort = req.query.sort as SearchEventsQuery['sort'] | undefined;
  const upcoming = req.query.upcoming === 'true';
  const events = await listEvents({ sort, upcoming });
  res.status(200).json({
    success: true,
    data: { events },
  });
});

export const search = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const events = await searchEvents(req.query as unknown as SearchEventsQuery);
  res.status(200).json({
    success: true,
    data: { events },
  });
});

export const getById = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const result = await getEventDetails(req.params.id);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const update = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const event = await updateEvent(req.params.id, req.body);
  res.status(200).json({
    success: true,
    data: { event },
  });
});

export const addSeats = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const event = await addSeatsToEvent(req.params.id, req.body.additionalSeats);
  res.status(200).json({
    success: true,
    data: { event },
  });
});

export const remove = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  await deleteEvent(req.params.id);
  res.status(200).json({
    success: true,
    data: { message: 'Event deleted successfully' },
  });
});
